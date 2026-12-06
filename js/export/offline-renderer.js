/* Export a single native OfflineAudioContext with scheduled sources and a finite tail. */
(function (root) {
  'use strict';

  const QUANTUM = 128;
  const MAX_EVENTS = 4096;

  function settings({compositionSeconds, tailSeconds = 0, sampleRate = 48000, format = 'pcm24'}) {
    if (!Number.isFinite(compositionSeconds) || compositionSeconds <= 0 ||
        !Number.isFinite(tailSeconds) || tailSeconds < 0 ||
        !Number.isInteger(sampleRate) || sampleRate < 8000 || sampleRate > 96000) {
      throw new Error('렌더 길이, 잔향 길이 및 샘플 레이트를 확인하세요.');
    }
    const compositionFrames = Math.round(compositionSeconds * sampleRate);
    const tailFrames = Math.round(tailSeconds * sampleRate);
    if (compositionFrames < 1) throw new Error('오디오 한 프레임 이상을 지정하세요.');
    if (compositionSeconds + tailSeconds > 600) throw new Error('곡과 잔향을 합쳐 최대 600초까지 렌더할 수 있습니다.');
    const estimate = root.FormantWav.estimate(compositionFrames + tailFrames, sampleRate, format);
    return {...estimate, compositionFrames, tailFrames};
  }

  function replay(plan, capture, sampleRate, compositionFrames) {
    const notes = [], parameters = new Map();
    if (!capture) return {notes, parameters};
    if (capture.version !== 1 || capture.plan?.patchId !== plan.patchId || capture.truncated ||
        !Number.isInteger(capture.sampleRate) || capture.sampleRate < 8000 || capture.sampleRate > 192000 ||
        !Array.isArray(capture.events) || capture.events.length > MAX_EVENTS) {
      throw new Error('최근 연주 기록의 시작 패치와 이벤트 범위를 확인하세요.');
    }
    const nodes = new Map(plan.nodes.map(node => [node.id, node]));
    const specs = new Map(root.FORMANT_MODULES.map(module => [module.id, module.parameters]));
    for (const event of capture.events) {
      if (!event || !Number.isSafeInteger(event.frame) || event.frame < 0) throw new Error('연주 프레임이 올바르지 않습니다.');
      const frame = Math.round(event.frame * sampleRate / capture.sampleRate);
      if (frame >= compositionFrames) continue;
      if (event.type === 'note' || event.type === 'all-notes-off') {
        notes.push({...event, frame});
        continue;
      }
      const node = nodes.get(event.nodeId);
      const definition = node && specs.get(node.moduleId).find(param => param.id === event.name);
      const {value} = event;
      const valid = definition?.type === 'number' ? Number.isFinite(value) && value >= definition.min && value <= definition.max
        : definition?.type === 'boolean' ? typeof value === 'boolean'
        : definition?.options?.some(option => option.value === value);
      if (event.type !== 'parameter' || !valid || (event.name === 'wet' && value !== 1 &&
          plan.islands?.some(island => island.delays.includes(event.nodeId)))) {
        throw new Error('연주 기록의 모듈 파라미터가 올바르지 않습니다.');
      }
      if (!parameters.has(node.id)) parameters.set(node.id, []);
      parameters.get(node.id).push({name:event.name, value, frame});
    }
    for (const events of parameters.values()) events.sort((a,b) => a.frame - b.frame);
    return {notes, parameters};
  }

  function requiresCheckpoint(moduleId, parameter) {
    if (moduleId.startsWith('osc-')) return parameter === 'phase';
    if (moduleId === 'reverb') return parameter === 'decay';
    if (moduleId === 'noise') return parameter !== 'volume';
    if (moduleId === 'phaser' || moduleId === 'distortion') return !['wet','rate','output'].includes(parameter);
    return false;
  }

  async function render(session, graph, calculation, edits, {signal, onProgress} = {}) {
    const {native, tone} = session;
    const {frames, sampleRate} = calculation;
    signal?.throwIfAborted();
    const canSuspend = typeof native.suspend === 'function' && typeof native.resume === 'function';
    if (!canSuspend && edits.some(edit => edit.frame >= QUANTUM)) {
      throw new Error('이 브라우저에서는 연주 중 바뀐 파형·노이즈·일부 이펙트 설정을 오프라인으로 재현할 수 없습니다. 지원 브라우저에서 이 연주를 렌더하거나 다음 연주를 실시간 PCM으로 녹음하세요.');
    }
    const checkpoints = new Map();
    function checkpoint(frame, edit) {
      const boundary = Math.floor(frame / QUANTUM) * QUANTUM;
      if (!boundary || boundary >= frames) return;
      if (!checkpoints.has(boundary)) checkpoints.set(boundary, []);
      if (edit) checkpoints.get(boundary).push(edit);
    }
    if (canSuspend) {
      for (let step = 1; step < 16; step++) checkpoint(Math.floor(frames * step / 16));
    }
    for (const edit of edits) {
      if (edit.frame < QUANTUM) graph.setParameter(edit.nodeId, edit.name, edit.value, 0);
      else checkpoint(edit.frame, edit);
    }
    if (!canSuspend) {
      // Firefox renders the full context continuously. Its promise still owns the buffer after cancellation.
      const abort = () => graph.dispose();
      signal?.addEventListener('abort', abort, {once:true});
      try {
        onProgress?.(null);
        signal?.throwIfAborted();
        const pcm = (await tone.render(false)).get();
        signal?.throwIfAborted();
        onProgress?.(1);
        return pcm;
      } finally { signal?.removeEventListener('abort', abort); }
    }
    const ordered = [...checkpoints].sort(([a],[b]) => a - b);
    const suspend = index => native.suspend((ordered[index][0] + .5) / sampleRate);
    let paused = ordered.length ? suspend(0) : null;
    const rendering = tone.render(false).then(buffer => buffer.get());
    // Observe failures even when a suspended checkpoint is our current waiter.
    const completed = rendering.then(() => false);
    void completed.catch(() => {});
    try {
      for (let index = 0; index < ordered.length; index++) {
        const reached = await Promise.race([paused.then(() => true), completed]);
        if (!reached) break;
        signal?.throwIfAborted();
        const [frame, events] = ordered[index];
        onProgress?.(frame / frames);
        signal?.throwIfAborted();
        for (const {nodeId, name, value} of events) graph.setParameter(nodeId, name, value, native.currentTime);
        paused = index + 1 < ordered.length ? suspend(index + 1) : null;
        if (paused) void paused.catch(() => {});
        await native.resume();
      }
      const pcm = await rendering;
      signal?.throwIfAborted();
      onProgress?.(1);
      return pcm;
    } catch (error) {
      // OfflineAudioContext has no close method. Remove the graph and drain zeros.
      graph.dispose();
      if (native.state === 'suspended') await native.resume().catch(() => {});
      await rendering.catch(() => {});
      throw error;
    }
  }

  root.FormantOffline = Object.freeze({settings, replay, requiresCheckpoint, render});
})(typeof window !== 'undefined' ? window : globalThis);
