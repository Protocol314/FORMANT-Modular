/* Separate audio rendering and live recording from patch JSON actions. */
(function (root) {
  'use strict';

  function attach(engine, getPlan, enabled) {
    const byId = id => root.document.getElementById(id);
    const open = byId('audio-export-open'), dialog = byId('audio-export-dialog');
    const duration = byId('wave-duration'), tail = byId('wave-tail'), rate = byId('wave-rate');
    const format = byId('wave-format'), take = byId('wave-take'), recordMode = byId('record-mode');
    const start = byId('wave-start'), cancel = byId('wave-cancel'), progress = byId('wave-progress');
    const record = byId('record-start'), recordStop = byId('record-stop'), recordCancel = byId('record-cancel');
    const estimate = byId('wave-estimate'), message = byId('wave-message'), download = byId('audio-download');
    let active = null, result = null;
    open.hidden = !enabled;

    function options() {
      return {compositionSeconds:duration.valueAsNumber, tailSeconds:tail.valueAsNumber,
        sampleRate:Number(rate.value), format:format.value};
    }

    function currentCapture(plan) {
      if (!plan) return null;
      const capture = engine.eventLog();
      return capture?.plan.patchId === plan.patchId && capture.events.length && !capture.truncated
        ? capture : root.FormantTimeline.loadTake(plan?.patchId);
    }

    function size(bytes) { return (bytes / 1024 ** 2).toFixed(1) + ' MiB'; }

    function sync() {
      const recording = engine.recordingStatus();
      const state = recording.state;
      const working = state !== 'idle';
      open.disabled = !enabled;
      open.textContent = state === 'recording' ? '오디오 저장 · 녹음 중' : '오디오 저장';
      if (!dialog.open) return;
      const plan = getPlan();
      const valid = plan && !root.FormantAudio.unsupported(plan).length && !root.FormantAudio.missingAssets(plan).length &&
        plan.connections.some(edge => edge.kind === 'audio' && plan.outputs.includes(edge.to.node));
      take.disabled = Boolean(active) || !currentCapture(plan);
      if (take.disabled && !active) take.checked = false;
      let calculation = null;
      try { calculation = root.FormantOffline.settings(options()); }
      catch (error) { estimate.textContent = error.message; }
      if (calculation) estimate.textContent = valid
        ? `예상 파일 ${size(calculation.outputBytes)} · 작업 메모리 ${size(calculation.workingBytes)}`
        : 'Audio Out 연결과 샘플 자산을 확인하세요.';
      start.disabled = Boolean(active) || working || !valid || !calculation;
      cancel.disabled = !active;
      record.disabled = Boolean(active) || working || engine.status().state !== 'playing';
      recordStop.disabled = state !== 'recording' && state !== 'ready';
      recordCancel.disabled = !working;
      if (recording.error) message.textContent = recording.error;
      else if (state === 'ready') message.textContent = '녹음이 끝났습니다. 녹음 저장을 눌러 파일을 준비하세요.';
    }

    function publish(blob, extension, label, name) {
      result = {blob, name:(name.replace(/[^a-zA-Z0-9가-힣_-]+/g, '-').slice(0, 64) || 'formant') + '.' + extension};
      download.disabled = false;
      message.textContent = `${label} · ${size(blob.size)}`;
    }

    open.addEventListener('click', () => {
      const performance = getPlan()?.performance;
      if (!active && open.dataset.patch !== getPlan()?.patchId) {
        const release = Math.min(60, performance?.tailSeconds ?? 4);
        duration.value = Math.min(600 - release, performance?.renderSeconds ?? 60);
        tail.value = release;
        open.dataset.patch = getPlan()?.patchId ?? '';
      }
      dialog.showModal();
      sync();
    });
    byId('audio-export-close').addEventListener('click', () => dialog.close());
    for (const input of [duration, tail, rate, format]) input.addEventListener('input', sync);
    start.addEventListener('click', async () => {
      if (start.disabled) return;
      const plan = getPlan(), capture = take.checked ? currentCapture(plan) : null;
      const pending = new AbortController();
      const {signal} = pending;
      active = pending;
      progress.value = 0;
      progress.hidden = false;
      message.textContent = '렌더링 중입니다.';
      sync();
      try {
        const config = options();
        const pcm = await engine.render(capture?.plan ?? plan, {...config, capture, signal,
          onProgress:value => {
            if (value === null) progress.removeAttribute('value');
            else progress.value = value * .8;
          }});
        message.textContent = 'WAV를 인코딩하는 중입니다.';
        const blob = await root.FormantWav.encode(pcm, pcm.sampleRate, config.format, {signal,
          onProgress:value => { progress.value = .8 + value * .2; }});
        const label = `${pcm.duration.toFixed(2)}초 · ${pcm.sampleRate} Hz · 스테레오 · WAV`;
        publish(blob, 'wav', label, plan.patchId);
      } catch (error) {
        message.textContent = signal.aborted ? '렌더링을 취소했습니다.' : error.message;
      } finally {
        active = null;
        progress.hidden = true;
        sync();
      }
    });
    cancel.addEventListener('click', () => active?.abort());
    record.addEventListener('click', async () => {
      try {
        await engine.startRecording({mode:recordMode.value, format:format.value});
        if (engine.recordingStatus().state === 'recording') message.textContent = '녹음 중입니다. 창을 닫고 계속 연주할 수 있습니다.';
      } catch (error) { message.textContent = error.message; }
      sync();
    });
    recordStop.addEventListener('click', async () => {
      try {
        const saved = await engine.stopRecording();
        if (!saved) return;
        const status = saved.partial ? ' · 부분 녹음' : '';
        const loss = saved.droppedFrames === undefined ? '' : ` · 누락 ${saved.droppedFrames}프레임`;
        publish(saved.blob, saved.extension, `${saved.durationSeconds.toFixed(2)}초 · ${saved.mimeType}${loss}${status}`, 'formant-recording');
      } catch (error) { message.textContent = error.message; }
      sync();
    });
    recordCancel.addEventListener('click', () => {
      engine.cancelRecording();
      message.textContent = '녹음을 취소했습니다.';
      sync();
    });
    download.addEventListener('click', () => {
      if (!result) return;
      const url = URL.createObjectURL(result.blob);
      const anchor = root.document.createElement('a');
      anchor.href = url;
      anchor.download = result.name;
      anchor.click();
      root.setTimeout(() => URL.revokeObjectURL(url), 2000);
    });
    return {sync};
  }

  root.FormantExportUI = Object.freeze({attach});
})(window);
