/* Native Web Audio adapters for M2 routing, dynamics, and observation. */
(function (root) {
  'use strict';

  const noop = () => {};
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const decibelsToGain = db => 10 ** (db / 20);
  const compressorName = 'formant-m2-compressor';
  const mixerScriptUrl = root.document?.currentScript?.src;
  const compressorModules = new WeakMap();

  function prepare(native, plan) {
    if (!plan.nodes.some(node => node.moduleId === 'compressor')) return;
    return loadDynamics(native);
  }

  function loadDynamics(native) {
    if (!native.audioWorklet) throw new Error('안전한 오디오 재생에는 AudioWorklet이 필요합니다.');
    if (compressorModules.has(native)) return compressorModules.get(native);
    const base = mixerScriptUrl || new URL('js/audio/mix-adapters.js', root.document.baseURI);
    const module = native.audioWorklet.addModule(new URL('compressor-processor.js', base).href).catch(error => {
      compressorModules.delete(native);
      throw error;
    });
    compressorModules.set(native, module);
    return module;
  }

  function setAudioParam(param, value, time, rampSeconds = .008) {
    if (time === undefined) {
      param.value = value;
      return;
    }
    if (typeof param.cancelAndHoldAtTime === 'function') {
      param.cancelAndHoldAtTime(time);
    } else {
      const current = param.value;
      param.cancelScheduledValues(time);
      param.setValueAtTime(current, time);
    }
    if (rampSeconds > 0) param.setTargetAtTime(value, time, rampSeconds / 8);
    param.setValueAtTime(value, time + rampSeconds);
  }

  function stereoGain(native, gain = 1) {
    const bus = native.createGain();
    bus.channelCount = 2;
    bus.channelCountMode = 'explicit';
    bus.gain.value = gain;
    return bus;
  }

  function adapter(inputs, outputs, nodes, setParameter, methods = {}) {
    return {
      inputs, outputs, setParameter, setControl: noop, start: noop, stop: noop,
      dispose: () => nodes.forEach(node => node.disconnect()), ...methods
    };
  }

  function constant(node, {native}) {
    const source = native.createConstantSource();
    source.offset.value = node.params.value;
    let started = false, stopped = false;
    function stop(time = native.currentTime) {
      if (!started || stopped) return;
      source.stop(time);
      stopped = true;
    }
    return adapter({}, {out: source}, [source], (id, value, time) => {
      if (id === 'value') setAudioParam(source.offset, value, time);
    }, {
      start(time) {
        if (started) return;
        source.start(time);
        started = true;
      },
      stop,
      dispose() { stop(); source.disconnect(); }
    });
  }

  function vca(node, session) {
    const {native} = session;
    const gain = stereoGain(native, node.params.gain);
    let base = node.params.gain, smoothing = node.params.smoothing, control = 1;
    let bridge;
    function update(time) {
      if (bridge) setAudioParam(bridge.node.parameters.get('base'), base, time, smoothing);
      else setAudioParam(gain.gain, clamp(base * control, 0, 2), time, smoothing);
    }
    return adapter({in: gain}, {out: gain}, [gain], (id, value, time) => {
      if (id === 'gain') {
        base = value;
        update(time);
      }
      if (id === 'smoothing') smoothing = value;
    }, {
      setControl(port, value, time) {
        if (port !== 'gain') return;
        control = value ?? 1;
        update(time);
      },
      connectControl(port, source) {
        if (port !== 'gain') return;
        const router = root.FormantParameterRouter;
        bridge = router.transform(session, source, {kind:'vca'}, [1], {base});
        router.bind(bridge.node, gain.gain);
      },
      dispose() { bridge?.dispose(); gain.disconnect(); }
    });
  }

  function mixer(node, {native}) {
    const master = stereoGain(native, node.params.master);
    const inputs = {}, levels = {master: master.gain};
    for (let i = 1; i <= 4; i++) {
      const id = 'level' + i;
      const channel = stereoGain(native, node.params[id]);
      channel.connect(master);
      inputs['in' + i] = channel;
      levels[id] = channel.gain;
    }
    return adapter(inputs, {out: master}, [...Object.values(inputs), master], (id, value, time) => {
      if (Object.hasOwn(levels, id)) setAudioParam(levels[id], value, time);
    });
  }

  function output(node, {native, destination}) {
    const volume = stereoGain(native, node.params.muted ? 0 : decibelsToGain(node.params.volume));
    volume.connect(destination);
    let level = node.params.volume, muted = node.params.muted;
    return adapter({in: volume}, {}, [volume], (id, value, time) => {
      if (id === 'volume') level = value;
      if (id === 'muted') muted = value;
      setAudioParam(volume.gain, muted ? 0 : decibelsToGain(level), time);
    });
  }

  function crossfade(node, session) {
    const {native} = session;
    const a = stereoGain(native), b = stereoGain(native), out = stereoGain(native);
    a.connect(out);
    b.connect(out);
    let mix = node.params.mix, curve = node.params.curve, control = null;
    let bridge;
    function update(time) {
      if (bridge) {
        setAudioParam(bridge.node.parameters.get('law'), Number(curve === 'equalPower'), time, 0);
        return;
      }
      const amount = clamp(control ?? mix, 0, 1);
      const angle = amount * Math.PI / 2;
      setAudioParam(a.gain, curve === 'linear' ? 1 - amount : Math.cos(angle), time);
      setAudioParam(b.gain, curve === 'linear' ? amount : Math.sin(angle), time);
    }
    update();
    return adapter({a, b}, {out}, [a, b, out], (id, value, time) => {
      if (id === 'mix') mix = value;
      if (id === 'curve') curve = value;
      update(time);
    }, {
      setControl(port, value, time) {
        if (port !== 'mix') return;
        control = value;
        update(time);
      },
      connectControl(port, source) {
        if (port !== 'mix') return;
        const router = root.FormantParameterRouter;
        bridge = router.transform(session, source, {kind:'crossfade'}, [1, 1], {law:Number(curve === 'equalPower')});
        router.bind(bridge.node, a.gain);
        router.bind(bridge.node, b.gain, 1);
      },
      dispose() { bridge?.dispose(); a.disconnect(); b.disconnect(); out.disconnect(); }
    });
  }

  function pan(node, session) {
    const {native} = session;
    const panner = native.createStereoPanner();
    let base = node.params.pan, control = null;
    let bridge;
    panner.pan.value = base;
    function update(time) {
      if (!bridge) setAudioParam(panner.pan, clamp(control ?? base, -1, 1), time);
    }
    return adapter({in: panner}, {out: panner}, [panner], (id, value, time) => {
      if (id !== 'pan') return;
      base = value;
      update(time);
    }, {
      setControl(port, value, time) {
        if (port !== 'pan') return;
        control = value;
        update(time);
      },
      connectControl(port, source) {
        if (port !== 'pan') return;
        const router = root.FormantParameterRouter;
        bridge = router.transform(session, source, {kind:'affine', min:-1, max:1, scale:1, offset:0});
        router.bind(bridge.node, panner.pan);
      },
      dispose() { bridge?.dispose(); panner.disconnect(); }
    });
  }

  function width(node, session) {
    const {native} = session;
    const input = stereoGain(native);
    const split = native.createChannelSplitter(2);
    const merge = native.createChannelMerger(2);
    input.connect(split);
    const direct = [0, 1].map(channel => {
      const gain = native.createGain();
      split.connect(gain, channel);
      gain.connect(merge, 0, channel);
      return gain;
    });
    const cross = [0, 1].map(channel => {
      const gain = native.createGain();
      split.connect(gain, channel);
      gain.connect(merge, 0, 1 - channel);
      return gain;
    });
    let base = node.params.width, control = null;
    let bridge;
    function update(time) {
      if (bridge) return;
      // Convert UI 0..1 to side multiplier 0..2, with identity at .5.
      const side = 2 * clamp(control ?? base, 0, 1);
      for (const gain of direct) setAudioParam(gain.gain, (1 + side) / 2, time);
      for (const gain of cross) setAudioParam(gain.gain, (1 - side) / 2, time);
    }
    update();
    return adapter({in: input}, {out: merge}, [input, split, ...direct, ...cross, merge], (id, value, time) => {
      if (id !== 'width') return;
      base = value;
      update(time);
    }, {
      setControl(port, value, time) {
        if (port !== 'width') return;
        control = value;
        update(time);
      },
      connectControl(port, source) {
        if (port !== 'width') return;
        const router = root.FormantParameterRouter;
        bridge = router.transform(session, source, {kind:'width'}, [1, 1]);
        for (const gain of direct) router.bind(bridge.node, gain.gain);
        for (const gain of cross) router.bind(bridge.node, gain.gain, 1);
      },
      dispose() {
        bridge?.dispose();
        for (const audio of [input, split, ...direct, ...cross, merge]) audio.disconnect();
      }
    });
  }

  function compressor(node, {native, tone}) {
    const options = {
      numberOfInputs: 1, numberOfOutputs: 2, outputChannelCount: [2, 1],
      channelCount: 2, channelCountMode: 'explicit', parameterData: node.params
    };
    const processor = tone ? tone.createAudioWorkletNode(compressorName, options)
      : new AudioWorkletNode(native, compressorName, options);
    const meter = native.createAnalyser();
    meter.fftSize = 32;
    const samples = new Float32Array(meter.fftSize);
    processor.connect(meter, 1);
    return adapter({in: processor}, {out: processor}, [processor, meter], (id, value, time) => {
      const parameter = processor.parameters.get(id);
      if (parameter) setAudioParam(parameter, value, time);
    }, {
      measure() {
        meter.getFloatTimeDomainData(samples);
        const gain = samples[samples.length - 1];
        return {kind: 'compressor', reductionDb: gain > 0 ? 20 * Math.log10(gain) : 0};
      },
      dispose() {
        processor.port.postMessage(false);
        processor.port.close();
        processor.disconnect();
        meter.disconnect();
      }
    });
  }

  function limiter(node, {native}) {
    const processor = native.createDynamicsCompressor();
    // shortcut: high-ratio dynamics without a true-peak ceiling, until M7 measurement.
    processor.ratio.value = 20;
    processor.knee.value = 0;
    processor.attack.value = .001;
    for (const [id, value] of Object.entries(node.params)) processor[id].value = value;
    return adapter({in: processor}, {out: processor}, [processor], (id, value, time) => {
      if (Object.hasOwn(node.params, id)) setAudioParam(processor[id], value, time);
    }, {
      measure: () => ({kind: 'limiter', reductionDb: processor.reduction})
    });
  }

  function scope(node, {native}) {
    const input = stereoGain(native);
    const split = native.createChannelSplitter(2);
    const analyzers = {
      left: native.createAnalyser(), right: native.createAnalyser(), mono: native.createAnalyser()
    };
    input.connect(split);
    input.connect(analyzers.mono);
    split.connect(analyzers.left, 0);
    split.connect(analyzers.right, 1);
    const params = {...node.params};
    let count, samples;
    function resize() {
      count = clamp(Math.round(params.window * native.sampleRate), 1, 32768);
      const fftSize = 2 ** Math.ceil(Math.log2(Math.max(32, count)));
      for (const analyzer of Object.values(analyzers)) analyzer.fftSize = fftSize;
      samples = new Float32Array(fftSize);
    }
    resize();
    return adapter({in: input}, {}, [input, split, ...Object.values(analyzers)], (id, value) => {
      params[id] = value;
      if (id === 'window') resize();
    }, {
      measure() {
        analyzers[params.channel].getFloatTimeDomainData(samples);
        const waveform = samples.slice(-count);
        for (let i = 0; i < waveform.length; i++) waveform[i] *= params.gain;
        return {kind: 'scope', channel: params.channel, sampleRate: native.sampleRate, samples: waveform};
      }
    });
  }

  function spectrum(node, {native}) {
    const analyzer = native.createAnalyser();
    const params = {...node.params};
    analyzer.fftSize = Number(params.fftSize);
    analyzer.smoothingTimeConstant = params.smoothing;
    return adapter({in: analyzer}, {}, [analyzer], (id, value) => {
      params[id] = value;
      if (id === 'fftSize') analyzer.fftSize = Number(value);
      if (id === 'smoothing') analyzer.smoothingTimeConstant = value;
    }, {
      measure() {
        const bins = new Float32Array(analyzer.frequencyBinCount);
        analyzer.getFloatFrequencyData(bins);
        for (let i = 0; i < bins.length; i++) bins[i] = Math.max(params.floor, bins[i]);
        return {kind: 'spectrum', sampleRate: native.sampleRate, binWidthHz: native.sampleRate / analyzer.fftSize, floor:params.floor, bins};
      }
    });
  }

  root.FormantMixAdapters = Object.freeze({
    constant, crossfade, vca, mixer, pan, width, compressor, limiter, output, scope, spectrum
  });
  root.FormantMixPreparation = Object.freeze({prepare, loadDynamics});
})(globalThis);
