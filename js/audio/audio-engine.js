/* Build and run the same compiled graph in live and offline Tone contexts. */
(function (root) {
  'use strict';

  const registry = root.FormantAudioRegistry;
  const contexts = root.FormantAudioContexts;
  const timeline = root.FormantTimeline;
  const FADE_SECONDS = 0.015;
  const START_LEAD_SECONDS = 0.012;
  const OUTPUT_IDLE_MS = 29900;
  const OUTPUT_IDLE_REFRESH_SECONDS = 12;
  const OUTPUT_IDLE_PULSE_SECONDS = 0.05;
  const OUTPUT_WAKE_SECONDS = 0.15;
  const NOTE_LEAD_SECONDS = 0.02;
  const limiterLatencyFrames = rate => Math.max(1, Math.ceil(rate * .005));

  function assertPlan(plan) {
    if (!plan || plan.schemaVersion !== root.FormantCore.VERSION || !Array.isArray(plan.nodes) || !Array.isArray(plan.connections)) {
      throw new Error('검증된 패치 실행 계획이 필요합니다.');
    }
    const missing = registry.unsupported(plan);
    if (missing.length) {
      const types = [...new Set(missing.map(node => node.moduleId))];
      throw new Error('재생에 필요한 후속 모듈: ' + types.join(', '));
    }
  }

  function includedNodes(plan) {
    const included = new Set(plan.activeNodeIds);
    const pending = plan.nodes.filter(node => ['scope', 'spectrum'].includes(node.moduleId)).map(node => node.id);
    while (pending.length) {
      const id = pending.pop();
      if (included.has(id)) continue;
      included.add(id);
      pending.push(...plan.upstream[id]);
    }
    return included;
  }

  function mappedValue(value, mapping) {
    if (!mapping) return value;
    const {inMin, inMax, outMin, outMax} = mapping;
    if (value <= inMin) return outMin;
    if (value >= inMax) return outMax;
    const span = inMax - inMin;
    const unit = Number.isFinite(span)
      ? (value - inMin) / span
      : (value / 2 - inMin / 2) / (inMax / 2 - inMin / 2);
    if (mapping.curve === 'log') return Math.exp((1 - unit) * Math.log(outMin) + unit * Math.log(outMax));
    return (1 - unit) * outMin + unit * outMax;
  }

  function stereoGain(native) {
    const gain = native.createGain();
    gain.channelCount = 2;
    gain.channelCountMode = 'explicit';
    gain.channelInterpretation = 'speakers';
    return gain;
  }

  function connectAudio(native, output, input, policy) {
    if (policy.mode === 'direct') {
      output.connect(input);
      return null;
    }
    const channelAdapter = native.createGain();
    channelAdapter.channelCount = policy.targetChannels;
    channelAdapter.channelCountMode = 'explicit';
    channelAdapter.channelInterpretation = 'speakers';
    output.connect(channelAdapter);
    channelAdapter.connect(input);
    return channelAdapter;
  }

  function buildGraph(plan, session, destination, {offline = false, notes, assets, exportPlan, parameters, arrangement = false} = {}) {
    const {native, tone} = session;
    const fader = stereoGain(native);
    fader.gain.value = offline || arrangement ? 1 : 0;
    const built = new Map(), channelAdapters = [], controlsBySource = new Map(), controlBridges = [];
    const included = includedNodes(plan);
    const nodesById = new Map(plan.nodes.map(node => [node.id, node]));
    const edgesById = new Map(plan.connections.map(edge => [edge.id, edge]));
    const definitions = new Map(root.FORMANT_MODULES.map(module => [module.id, module]));
    const internal = new Set();
    const excitation = [];
    const connectedPorts = new Map(plan.nodes.map(node => [node.id, new Set()]));
    for (const edge of plan.connections) connectedPorts.get(edge.to.node).add(edge.to.port);
    const periods = timeline.clockPeriods(plan);
    const hasNoteInput = plan.nodes.some(node => node.moduleId === 'note-input');
    const noteEvents = timeline.noteScore(plan, native.sampleRate, notes);
    let recording = null, originFrame = 0;
    let disposed = false;
    let envelope = {from: fader.gain.value, to: fader.gain.value, start: 0, end: 0};

    function dispose() {
      if (disposed) return;
      disposed = true;
      fader.disconnect();
      for (const channelAdapter of channelAdapters) channelAdapter.disconnect();
      for (const bridge of controlBridges) bridge.dispose();
      for (const gate of excitation) gate.node.disconnect();
      for (const {adapter} of built.values()) adapter.dispose();
      built.clear();
      controlsBySource.clear();
    }

    function routeControl(edge, source, target, time) {
      target.adapter.setControl(edge.to.port, mappedValue(source.params.value, edge.mapping), time);
    }

    function limitExcitation(output, edge, source) {
      const audioSource = edge.kind === 'audio' && definitions.get(source.node.moduleId).category === 'source';
      if (!exportPlan || !(audioSource || edge.kind === 'gate' || edge.kind === 'clock' || edge.voltage?.high !== undefined)) return output;
      const node = native.createGain();
      node.channelCount = edge.channelPolicy.sourceChannels;
      node.channelCountMode = 'explicit';
      output.connect(node);
      excitation.push({node, audioSource});
      return node;
    }

    try {
      for (const island of plan.islands ?? []) {
        if (!included.has(island.order[0])) continue;
        const nodes = island.order.map(id => nodesById.get(id));
        const edges = island.edges.map(id => edgesById.get(id));
        const adapters = root.FormantAdvanced.build(nodes, {native, tone, revision:plan.revision, parameters}, connectedPorts, island.delays, edges);
        for (const node of nodes) built.set(node.id, {node, adapter:adapters.get(node.id), params:{...node.params}});
        for (const id of island.edges) internal.add(id);
      }
      for (const node of plan.nodes) {
        if (!included.has(node.id) || built.has(node.id)) continue;
        const adapter = registry.factory(node.moduleId)(node, {
          native, tone, assets, offline, seed: plan.seed, bpm: plan.bpm, period: periods.get(node.id), destination: fader,
          compositionSeconds:exportPlan && exportPlan.compositionFrames / native.sampleRate,
          parameterEvents: parameters?.get(node.id),
          revision: plan.revision, connectedPorts: connectedPorts.get(node.id),
          noteEvents: node.moduleId === 'note-input' || (hasNoteInput && node.moduleId === 'arpeggiator') ? noteEvents : undefined,
        });
        built.set(node.id, {node, adapter, params: {...node.params}});
      }
      for (const edge of plan.connections) {
        if (internal.has(edge.id)) continue;
        const target = built.get(edge.to.node);
        if (!target) continue;
        const source = built.get(edge.from.node);
        if (edge.kind === 'audio' && !edge.voltage) {
          const output = source?.adapter.outputs?.[edge.from.port];
          const input = target.adapter.inputs?.[edge.to.port];
          if (!output || !input) throw new Error('오디오 포트를 연결할 수 없습니다: ' + edge.id);
          const channelAdapter = connectAudio(native, limitExcitation(output, edge, source), input, edge.channelPolicy);
          if (channelAdapter) channelAdapters.push(channelAdapter);
        } else if (!edge.voltage && source?.node.moduleId === 'constant' && edge.kind === 'cv' && target.adapter.setControl) {
          routeControl(edge, source, target);
          if (!controlsBySource.has(edge.from.node)) controlsBySource.set(edge.from.node, []);
          controlsBySource.get(edge.from.node).push({edge, target});
        } else {
          const output = source?.adapter.outputs?.[edge.from.port];
          const input = target.adapter.inputs?.[edge.to.port];
          if (!output || (!input && !target.adapter.connectControl)) {
            throw new Error('제어 포트를 연결할 수 없습니다: ' + edge.id);
          }
          const bridge = root.FormantParameterRouter.map(session, limitExcitation(output, edge, source), edge);
          controlBridges.push(bridge);
          if (input) bridge.output.connect(input);
          else target.adapter.connectControl(edge.to.port, bridge.output);
        }
      }
      fader.connect(destination);
    } catch (error) {
      dispose();
      throw error;
    }

    function fadeAt(value, time, duration) {
      const {from, to, start, end} = envelope;
      const current = time >= end ? to : time <= start ? from : from + (to - from) * ((time - start) / (end - start));
      fader.gain.cancelScheduledValues(time);
      fader.gain.setValueAtTime(duration ? current : value, time);
      if (duration) fader.gain.linearRampToValueAtTime(value, time + duration);
      envelope = {from: duration ? current : value, to: value, start: time, end: time + duration};
    }

    function setParameter(nodeId, name, value, time) {
      const item = built.get(nodeId);
      if (!item || Object.is(item.params[name], value)) return false;
      if (name === 'wet' && value !== 1 && plan.islands?.some(island => island.delays.includes(nodeId))) {
        throw new Error('피드백 안의 Modulated Delay는 wet 100%를 유지해야 합니다.');
      }
      const spec = definitions.get(item.node.moduleId).parameters.find(param => param.id === name);
      if (!spec || (spec.type === 'number' && (!Number.isFinite(value) || value < spec.min || value > spec.max)) ||
          (spec.type === 'boolean' && typeof value !== 'boolean') ||
          (spec.type === 'select' && !spec.options.some(option => option.value === value))) {
        throw new Error('모듈 파라미터 범위를 확인하세요: ' + nodeId + '.' + name);
      }
      item.adapter.setParameter?.(name, value, time);
      item.params[name] = value;
      if (name === 'value') {
        for (const {edge, target} of controlsBySource.get(nodeId) ?? []) routeControl(edge, item, target, time);
      }
      recording?.record({type:'parameter', nodeId, name, value}, Math.ceil(time * native.sampleRate));
      return true;
    }

    return {
      plan,
      adapterCount: built.size,
      channelAdapterCount: channelAdapters.length,
      setParameter,
      note(command, time) {
        if (!hasNoteInput) return false;
        const frame = Math.max(originFrame, Math.ceil(time * native.sampleRate));
        let delivered = false;
        for (const {node, adapter} of built.values()) {
          if (node.moduleId === 'note-input' || node.moduleId === 'arpeggiator') {
            adapter.note(command, frame);
            delivered = true;
          }
        }
        if (delivered) recording?.record(command, frame);
        return delivered;
      },
      eventLog: () => recording?.snapshot() ?? null,
      start(time) {
        originFrame = Math.ceil(time * native.sampleRate);
        if (!offline && !arrangement) recording = timeline.capture(plan, native.sampleRate, originFrame);
        for (const {adapter} of built.values()) adapter.start?.(time);
        if (exportPlan) {
          const end = exportPlan.compositionFrames / native.sampleRate;
          for (const {node, audioSource} of excitation) {
            if (audioSource) node.gain.setValueAtTime(1, Math.max(0, end - .005)).linearRampToValueAtTime(0, end);
            else node.gain.setValueAtTime(0, end);
          }
          for (const {adapter} of built.values()) adapter.stopSource?.(end);
          const final = (exportPlan.frames - 1) / native.sampleRate;
          fadeAt(0, Math.max(0, final - .015), Math.min(.015, final));
        }
        if (!offline && !arrangement) fadeAt(1, time, FADE_SECONDS);
      },
      stop(time) {
        for (const {adapter} of built.values()) adapter.stop?.(time);
      },
      fadeOut: (time, duration) => fadeAt(0, time, duration),
      measure() {
        const readings = [];
        for (const {node, adapter} of built.values()) {
          if (adapter.measure) readings.push({id: node.id, moduleId: node.moduleId, reading: adapter.measure()});
        }
        return readings;
      },
      measureModule: nodeId => built.get(nodeId)?.adapter.measure?.() ?? null,
      dispose,
    };
  }

  function stereoWorklet({tone}, name, processorOptions) {
    return tone.createAudioWorkletNode(name, {
      numberOfInputs:1, numberOfOutputs:1, outputChannelCount:[2],
      channelCount:2, channelCountMode:'explicit', processorOptions,
    });
  }

  function createLimiter(session) {
    return stereoWorklet(session, 'formant-monitor-guard', {delayFrames:limiterLatencyFrames(session.native.sampleRate)});
  }

  function createMeter(session, monitorDecibels) {
    const {native} = session;
    const bus = stereoGain(native);
    const monitor = stereoGain(native);
    monitor.gain.value = 10 ** (monitorDecibels / 20);
    const guard = createLimiter(session);
    const splitter = native.createChannelSplitter(2);
    const analysers = [native.createAnalyser(), native.createAnalyser()];
    for (const analyser of analysers) analyser.fftSize = 1024;
    const samples = new Float32Array(analysers[0].fftSize);
    bus.connect(monitor);
    monitor.connect(guard);
    guard.connect(native.destination);
    guard.connect(splitter);
    analysers.forEach((analyser, channel) => splitter.connect(analyser, channel));
    return {
      bus,
      clear() { guard.port.postMessage('clear'); },
      setLevel(decibels) { monitor.gain.setTargetAtTime(10 ** (decibels / 20), native.currentTime, .01); },
      measure() {
        let peak = 0, sum = 0;
        for (const analyser of analysers) {
          analyser.getFloatTimeDomainData(samples);
          for (const sample of samples) {
            peak = Math.max(peak, Math.abs(sample));
            sum += sample * sample;
          }
        }
        return {peak, rms: Math.sqrt(sum / (samples.length * analysers.length)), sampleRate: native.sampleRate};
      },
      dispose() {
        bus.disconnect();
        monitor.disconnect();
        guard.disconnect();
        guard.port.close();
        splitter.disconnect();
        for (const analyser of analysers) analyser.disconnect();
      },
    };
  }

  function topologyKey(plan) {
    const included = includedNodes(plan);
    const nodes = plan.nodes.filter(node => included.has(node.id));
    const references = new Set(nodes.map(node => node.state?.assetRef));
    return JSON.stringify([plan.patchId, plan.seed, plan.performance?.trigger,
      nodes.some(root.FormantPatchState.isPiano) ? plan.bpm : null,
      plan.nodes.some(node => node.moduleId === 'note-input'),
      plan.islands?.filter(island => included.has(island.order[0])),
      plan.connections.filter(edge => included.has(edge.to.node)),
      plan.assets?.filter(asset => references.has(asset.id)).map(asset => [asset.id, asset.sha256, asset.rootNote]),
      nodes.map(({id, moduleId, inputs, outputs, state}) => [id, moduleId, inputs, outputs, state]),
    ]);
  }

  function sameTopology(before, after) {
    return topologyKey(before) === topologyKey(after);
  }

  function createEngine({onStateChange, onRecordingChange} = {}) {
    let state = 'idle', error = null, loaded = null, session = null, meter = null;
    let active = null, retiring = null, starting = null, epoch = 0, graphBuilds = 0, disposed = false;
    let previous = null;
    let monitorDecibels = 0;
    let recorder = null;
    let stoppedSince = null, cancelOutputWake = null, cancelIdlePulse = null;
    const manager = contexts.create(() => {
      if (manager.state() !== 'running') {
        releaseRetired();
        if (active && !['paused','pausing','initializing'].includes(state)) transition('interrupted');
      } else if (active && state === 'interrupted') transition('playing');
    });

    function status() {
      return {state, revision: loaded?.revision ?? null, patchId: loaded?.patchId ?? null, contextState: manager.state(), error};
    }

    function transition(next, message = null) {
      state = next;
      error = message;
      const snapshot = status();
      onStateChange?.(snapshot);
      return snapshot;
    }

    function releaseRetired() {
      if (!retiring) return;
      const task = retiring;
      retiring = null;
      session.tone.clearTimeout(task.timeout);
      try { task.graph.dispose(); }
      finally { task.resolve(); }
    }

    function retire(graph, time) {
      releaseRetired();
      if (!graph) return Promise.resolve();
      const running = session.native.state === 'running';
      const length = running ? FADE_SECONDS : 0;
      graph.fadeOut(time, length);
      graph.stop(time + length);
      if (!running) {
        graph.dispose();
        return Promise.resolve();
      }
      return new Promise(resolve => {
        const timeout = session.tone.setTimeout(releaseRetired, time + length - session.native.currentTime);
        retiring = {graph, timeout, resolve};
      });
    }

    function activate(plan, assets) {
      const candidate = buildGraph(plan, session, meter.bus, {assets});
      const time = session.native.currentTime + START_LEAD_SECONDS;
      try {
        candidate.start(time);
      } catch (error) {
        candidate.dispose();
        throw error;
      }
      const previous = active;
      active = candidate;
      loaded = plan;
      stoppedSince = null;
      graphBuilds++;
      retire(previous, time);
      return transition(session.native.state === 'running' ? 'playing' : 'interrupted');
    }

    async function loadPatch(plan) {
      if (disposed) throw new Error('오디오 엔진이 종료되었습니다.');
      assertPlan(plan);
      if (!active) {
        cancelStart();
        loaded = plan;
        return transition('ready');
      }
      const request = ++epoch;
      try {
        const included = includedNodes(plan);
        const [{assets}] = await Promise.all([registry.loadAssets(plan, included, session.native.sampleRate), registry.prepare(session, plan, included)]);
        if (request !== epoch) return status();
        return activate(plan, assets);
      } catch (error) {
        if (request !== epoch) return status();
        throw error;
      }
    }

    function outputPulse(native) {
      const source = native.createConstantSource();
      // Nonzero PCM resets Chromium's silence timer. Keep it below output quantization and outside the recording bus.
      source.offset.value = 1e-12;
      source.connect(native.destination);
      return source;
    }

    function retainOutputBriefly(native) {
      // Refresh once so the normal 30-second silence timeout can still expire.
      let source;
      try {
        source = outputPulse(native);
        const time = native.currentTime + OUTPUT_IDLE_REFRESH_SECONDS;
        source.start(time);
        source.stop(time + OUTPUT_IDLE_PULSE_SECONDS);
      } catch {
        source?.disconnect();
        return;
      }
      function release() {
        source.onended = null;
        source.disconnect();
        cancelIdlePulse = null;
      }
      source.onended = release;
      cancelIdlePulse = () => {
        release();
        source.stop();
      };
    }

    function wakeOutput(native) {
      const source = outputPulse(native);
      return new Promise((resolve, reject) => {
        function finish(error) {
          root.clearTimeout(timeout);
          source.onended = null;
          source.disconnect();
          cancelOutputWake = null;
          if (error) reject(error);
          else resolve();
        }
        const timeout = root.setTimeout(() => finish(new Error('오디오 출력 준비가 지연되었습니다. 재생을 다시 눌러 주세요.')), 2500);
        cancelOutputWake = () => finish();
        source.onended = cancelOutputWake;
        try {
          const time = native.currentTime;
          source.start(time);
          source.stop(time + OUTPUT_WAKE_SECONDS);
        } catch (error) {
          finish(error);
        }
      });
    }

    async function beginStart(plan, request) {
      try {
        if (disposed) throw new Error('오디오 엔진이 종료되었습니다.');
        assertPlan(plan);
        transition('initializing');
        const ready = await manager.resume();
        if (request !== epoch) return status();
        if (!session) {
          await root.FormantMixPreparation.loadDynamics(ready.native);
          if (request !== epoch) return status();
          await manager.openOutput(ready);
          if (request !== epoch) return status();
          meter = createMeter(ready, monitorDecibels);
          session = ready;
          recorder = root.FormantRecorder?.attach(session.native, meter.bus, {
            createWorkletNode:(name, options) => session.tone.createAudioWorkletNode(name, options), onStateChange:onRecordingChange,
          });
        }
        if (active && sameTopology(active.plan, plan)) {
          applyParameters(plan);
          return transition('playing');
        }
        const included = includedNodes(plan);
        const [{assets}] = await Promise.all([registry.loadAssets(plan, included, session.native.sampleRate), registry.prepare(session, plan, included)]);
        if (request !== epoch) return status();
        if (stoppedSince !== null && root.performance.now() - stoppedSince >= OUTPUT_IDLE_MS && ready.native.sinkId === '') {
          await wakeOutput(ready.native);
          if (request !== epoch) return status();
        }
        return activate(plan, assets);
      } catch (error) {
        if (request !== epoch) return status();
        if (active) transition(session.native.state === 'running' ? 'playing' : 'interrupted');
        else transition('error', error.message);
        throw error;
      }
    }

    function start(plan = loaded) {
      if (starting) return starting;
      if (active && state === 'playing') return plan === loaded ? Promise.resolve(status()) : loadPatch(plan);
      cancelIdlePulse?.();
      const request = ++epoch;
      const operation = beginStart(plan, request).finally(() => {
        if (starting === operation) starting = null;
      });
      starting = operation;
      return operation;
    }

    function cancelStart() {
      epoch++;
      starting = null;
      cancelOutputWake?.();
      cancelIdlePulse?.();
    }

    function stop() {
      cancelStart();
      const graph = active;
      const native = session?.native;
      if (graph) {
        stoppedSince = root.performance.now();
        previous = graph.eventLog();
        timeline.saveTake(previous);
        if (native.state === 'running' && native.sinkId === '' && meter.measure().peak > 1e-7) retainOutputBriefly(native);
      }
      active = null;
      const finished = retire(graph, native?.currentTime);
      transition('stopped');
      return finished.then(status);
    }

    function panic() {
      cancelStart();
      releaseRetired();
      if (active) {
        stoppedSince = root.performance.now();
        previous = active.eventLog();
        timeline.saveTake(previous);
        active.fadeOut(session.native.currentTime, 0);
        active.dispose();
        active = null;
      }
      meter?.clear();
      return transition('stopped');
    }

    async function pause() {
      if (!active || state !== 'playing') return status();
      const request = ++epoch;
      transition('pausing');
      try {
        await manager.suspend();
      } catch (error) {
        if (request === epoch) transition('playing', error.message);
        throw error;
      }
      return request === epoch ? transition('paused') : status();
    }

    function note(pitch, down, velocity, noteId) {
      if (!active || (down && state !== 'playing')) return false;
      return active.note(timeline.note(pitch, down, velocity, noteId), session.native.currentTime + NOTE_LEAD_SECONDS);
    }

    function setParameter(nodeId, id, value) {
      return active?.setParameter(nodeId, id, value, session.native.currentTime) ?? false;
    }

    function applyParameters(plan) {
      assertPlan(plan);
      if (!active || !sameTopology(active.plan, plan)) return false;
      const time = session.native.currentTime;
      for (const node of plan.nodes) {
        for (const [name, value] of Object.entries(node.params)) active.setParameter(node.id, name, value, time);
      }
      active.plan = plan;
      loaded = plan;
      transition(state);
      return true;
    }

    async function render(plan, options = {}) {
      if (disposed) throw new Error('오디오 엔진이 종료되었습니다.');
      const {duration = 1, sampleRate = 48000, capture, signal, onProgress} = options;
      assertPlan(plan);
      const exportPlan = options.compositionSeconds === undefined ? null : root.FormantOffline.settings(options);
      if (!exportPlan && (!Number.isFinite(duration) || duration <= 0 || duration > 30 ||
          !Number.isInteger(sampleRate) || sampleRate < 8000 || sampleRate > 96000)) {
        throw new Error('PCM 검증 렌더는 최대 30초, 8–96 kHz를 지원합니다.');
      }
      if (exportPlan && !plan.connections.some(edge => edge.kind === 'audio' && plan.outputs.includes(edge.to.node))) {
        throw new Error('Audio Out에 신호를 연결한 뒤 WAV를 내보내세요.');
      }
      signal?.throwIfAborted();
      const included = includedNodes(plan);
      const {assets, bytes} = await registry.loadAssets(plan, included, sampleRate);
      signal?.throwIfAborted();
      if (exportPlan && exportPlan.workingBytes + 2 * bytes > root.FormantWav.maxWorkingBytes) {
        throw new Error('샘플과 WAV 작업 메모리가 한도를 초과합니다. 길이 또는 샘플 레이트를 줄이세요.');
      }
      const offline = contexts.offline(exportPlan?.frames ?? Math.max(1, Math.round(duration * sampleRate)), sampleRate, Boolean(exportPlan));
      let graph;
      try {
        await registry.prepare(offline, plan, included);
        signal?.throwIfAborted();
        const replay = exportPlan && root.FormantOffline.replay(plan, capture, sampleRate, exportPlan.compositionFrames);
        const notes = replay ? [...(options.notes ?? []), ...replay.notes] : options.notes;
        graph = buildGraph(plan, offline, offline.native.destination, {offline:true, notes, assets, exportPlan, parameters:replay?.parameters});
        graph.start(0);
        if (exportPlan) {
          const checkpoints = [];
          const types = new Map(root.FORMANT_MODULES.map(module => [module.id, module.milestone]));
          const islandMembers = new Set((plan.islands ?? []).flatMap(island => island.order));
          for (const node of plan.nodes) {
            if (types.get(node.moduleId) !== 'M2' || islandMembers.has(node.id)) continue;
            for (const event of replay.parameters.get(node.id) ?? []) {
              if (root.FormantOffline.requiresCheckpoint(node.moduleId, event.name)) checkpoints.push({...event, nodeId:node.id});
              else graph.setParameter(node.id, event.name, event.value, event.frame / sampleRate);
            }
          }
          checkpoints.sort((a,b) => a.frame - b.frame);
          return await root.FormantOffline.render(offline, graph, exportPlan, checkpoints, {signal, onProgress});
        }
        return (await offline.tone.render(false)).get();
      } finally {
        try { graph?.dispose(); }
        finally { offline.tone.dispose(); }
      }
    }

    function startRecording(options) {
      if (!recorder || state !== 'playing') throw new Error('패치를 재생한 뒤 녹음을 시작하세요.');
      return recorder.start(options);
    }

    function setMonitorLevel(decibels) {
      if (!Number.isFinite(decibels) || decibels < -36 || decibels > 42 || decibels === monitorDecibels) return;
      monitorDecibels = decibels;
      meter?.setLevel(decibels);
    }

    function measureOutput() {
      return meter?.measure() ?? {peak: 0, rms: 0, sampleRate: null};
    }

    function measure() {
      return {
        ...measureOutput(),
        modules: active?.measure() ?? [],
      };
    }

    function diagnostics() {
      const graphs = [active, retiring?.graph].filter(Boolean);
      const contextCount = Number(manager.state() !== null);
      return {
        contexts: contextCount,
        listeners: contextCount,
        graphs: graphs.length,
        adapters: graphs.reduce((total, graph) => total + graph.adapterCount, 0),
        channelAdapters: graphs.reduce((total, graph) => total + graph.channelAdapterCount, 0),
        graphBuilds,
      };
    }

    async function dispose() {
      if (disposed) return;
      disposed = true;
      panic();
      recorder?.dispose();
      recorder = null;
      meter?.dispose();
      meter = null;
      session = null;
      loaded = null;
      previous = null;
      await manager.dispose();
      transition('idle');
    }

    return Object.freeze({
      status, loadPatch, start, pause, stop, panic, note, setParameter, applyParameters, render,
      eventLog: () => active?.eventLog() ?? previous, setMonitorLevel, measureOutput, measure, diagnostics, dispose,
      measureModule: nodeId => active?.measureModule(nodeId) ?? null,
      recordingStatus: () => recorder?.status() ?? {state:'idle'}, startRecording,
      stopRecording: () => recorder?.stop(), cancelRecording: () => recorder?.cancel(),
    });
  }

  root.FormantAudio = Object.freeze({
    createEngine,
    rack:Object.freeze({
      async prepare(plan, session) {
        assertPlan(plan);
        const included = includedNodes(plan);
        const [loaded] = await Promise.all([
          registry.loadAssets(plan, included, session.native.sampleRate),
          registry.prepare(session, plan, included),
        ]);
        return loaded;
      },
      build: (plan, session, destination, options) => buildGraph(plan, session, destination, {...options, arrangement:true}),
      prepareMonitor: ({native}) => root.FormantMixPreparation.loadDynamics(native),
      createLimiter,
      limiterLatencyFrames,
      delayTrack: (session, delayFrames) => stereoWorklet(session, 'formant-track-compensation', {delayFrames}),
      monitor: session => createMeter(session, 0),
    }),
    unsupported: registry.unsupported,
    missingAssets: plan => registry.missingAssets(plan, includedNodes(plan)),
    supportedModules: registry.supportedModules,
    topologyKey,
    TONE_VERSION: contexts.TONE_VERSION,
  });
})(typeof window !== 'undefined' ? window : globalThis);
