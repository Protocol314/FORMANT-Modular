/* M2 sources, filters and effects with instance-local Web Audio state. */
(function (root) {
  'use strict';

  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const dbToGain = db => 10 ** (db / 20);
  const asFrequency = (frequency, context) => clamp(frequency, 10, context.sampleRate * 0.45);

  function schedule(param, value, time) {
    if (time === undefined) {
      param.value = value;
      return;
    }
    param.cancelScheduledValues(time);
    param.setTargetAtTime(value, time, 0.005);
  }

  function controls(node, ports, apply) {
    const values = { ...node.params };
    const overrides = {};
    const read = id => overrides[id] ?? values[id];
    return {
      read,
      setParameter(id, value, time) {
        values[id] = value;
        apply(id, time);
      },
      setControl(port, value, time) {
        if (!Object.hasOwn(ports, port)) return;
        const id = ports[port];
        overrides[id] = value;
        apply(id, time);
      }
    };
  }

  function sourceOutput(native) {
    const output = native.createGain();
    output.channelCount = 1;
    output.channelCountMode = 'explicit';
    return output;
  }

  function toneSource(node, session) {
    const {native, tone} = session;
    const options = { context: tone, frequency: asFrequency(node.params.frequency, native) };
    let oscillator;
    if (node.moduleId === 'osc-pulse') {
      // Tone 15.1.22 thresholds a bipolar triangle with an offset.
      oscillator = new root.Tone.PulseOscillator({ ...options, width: 2 * node.params.width - 1 });
    } else if (node.moduleId === 'osc-fm') {
      oscillator = new root.Tone.FMOscillator({
        ...options, type: 'sine', modulationType: 'sine',
        harmonicity: node.params.harmonicity, modulationIndex: node.params.modulationIndex
      });
    } else {
      const type = { 'osc-sine': 'sine', 'osc-triangle': 'triangle', 'osc-saw': 'sawtooth' }[node.moduleId];
      oscillator = new root.Tone.Oscillator({ ...options, type, phase: node.params.phase });
    }
    const output = sourceOutput(native);
    output.gain.value = dbToGain(node.params.volume);
    oscillator.connect(output);
    let pitch = null, detune = 0, frequencyBridge;
    const bridges = [];
    const dynamic = new Set();
    function updateFrequency(time) {
      const octave = pitch === null ? Math.log2(edit.read('frequency')) : Math.log2(440) + (pitch - 69) / 12;
      if (frequencyBridge) {
        schedule(frequencyBridge.node.parameters.get('base'), 2 ** clamp(octave, -100, 100), time);
        schedule(frequencyBridge.node.parameters.get('detune'), detune, time);
      } else {
        schedule(oscillator.frequency, asFrequency(2 ** (octave + detune / 1200), native), time);
      }
    }
    const edit = controls(node, { width: 'width', index: 'modulationIndex' }, (id, time) => {
      if (dynamic.has(id)) return;
      const value = edit.read(id);
      switch (id) {
        case 'frequency': updateFrequency(time); break;
        case 'volume': schedule(output.gain, dbToGain(value), time); break;
        case 'phase': oscillator.phase = value; break;
        case 'width': schedule(oscillator.width, 2 * clamp(value, 0.05, 0.95) - 1, time); break;
        case 'modulationIndex': schedule(oscillator.modulationIndex, clamp(value, 0, 20), time); break;
        case 'harmonicity': schedule(oscillator.harmonicity, value, time); break;
      }
    });
    return {
      inputs: {}, outputs: { out: output },
      setParameter: edit.setParameter,
      setControl(port, value, time) {
        if (port === 'pitch') pitch = value;
        else if (port === 'detune') detune = value ?? 0;
        else return edit.setControl(port, value, time);
        updateFrequency(time);
      },
      connectControl(port, source) {
        const router = root.FormantParameterRouter;
        if (port === 'pitch' || port === 'detune' || port === 'fm') {
          if (!frequencyBridge) {
            frequencyBridge = router.create(session, {kind:'frequency'}, 3);
            bridges.push(frequencyBridge);
            router.bind(frequencyBridge.node, oscillator.frequency);
          }
          const input = port === 'pitch' ? 0 : port === 'detune' ? 1 : 2;
          source.connect(frequencyBridge.node, 0, input);
          updateFrequency();
          return;
        }
        const width = port === 'width';
        const id = width ? 'width' : 'modulationIndex';
        const config = width ? {kind:'affine', min:.05, max:.95, scale:2, offset:-1}
          : {kind:'affine', min:0, max:20, scale:1, offset:0};
        const bridge = router.transform(session, source, config);
        bridges.push(bridge);
        dynamic.add(id);
        // Tone.Multiply's signal input is the multiplicand, and its factor is the index.
        router.bind(bridge.node, width ? oscillator.width : oscillator.modulationIndex.factor);
      },
      start(time) { oscillator.start(time); },
      stop(time) { oscillator.stop(time); },
      dispose() { bridges.forEach(bridge => bridge.dispose()); oscillator.dispose(); output.disconnect(); }
    };
  }

  function randomStream(seed, id, salt = 0) {
    let state = (seed ^ salt ^ 2166136261) >>> 0;
    for (const character of id) state = Math.imul(state ^ character.charCodeAt(0), 16777619);
    if (state === 0) state = 1;
    return () => {
      state ^= state << 13;
      state ^= state >>> 17;
      state ^= state << 5;
      return (state >>> 0) / 2147483648 - 1;
    };
  }

  function createNoiseBuffer(native, color, sample) {
    const source = native.createBuffer(1, native.sampleRate * 4, native.sampleRate);
    const data = source.getChannelData(0);
    const seam = Math.round(native.sampleRate * 0.004);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    let sum = 0, peak = 0;
    for (let index = 0; index < data.length; index++) {
      const white = sample();
      let value = white;
      if (color === 'pink') {
        // Parallel one-pole filters approximate 1/f spectral power.
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        value = b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362;
        b6 = white * 0.115926;
      } else if (color === 'brown') {
        b0 = 0.998 * b0 + white * 0.02;
        value = b0;
      }
      data[index] = value;
      sum += value;
    }
    const mean = sum / data.length;
    for (const value of data) peak = Math.max(peak, Math.abs(value - mean));
    for (let index = 0; index < data.length; index++) {
      const fade = Math.min(1, index / seam, (data.length - 1 - index) / seam);
      data[index] = (data[index] - mean) * fade / peak;
    }
    return source;
  }

  function noiseSource(node, { native, seed }) {
    const params = { ...node.params };
    const output = sourceOutput(native);
    output.gain.value = dbToGain(params.volume);
    const voices = new Set();
    let active = null;

    function begin(time, fadeTime) {
      const source = native.createBufferSource();
      const fade = native.createGain();
      source.buffer = createNoiseBuffer(native, params.color, randomStream(seed, node.id, params.seed));
      source.loop = true;
      fade.gain.value = fadeTime ? 0 : 1;
      source.connect(fade).connect(output);
      const voice = { source, fade };
      voices.add(voice);
      source.onended = () => {
        source.disconnect();
        fade.disconnect();
        voices.delete(voice);
      };
      if (fadeTime) {
        fade.gain.setValueAtTime(0, time);
        fade.gain.linearRampToValueAtTime(1, time + fadeTime);
      }
      source.start(time);
      return voice;
    }

    return {
      inputs: {}, outputs: { out: output },
      setParameter(id, value, time) {
        if (params[id] === value) return;
        params[id] = value;
        if (id === 'volume') schedule(output.gain, dbToGain(value), time);
        else if (active) {
          const previous = active;
          const crossfade = 0.016;
          active = begin(time, crossfade);
          if (typeof previous.fade.gain.cancelAndHoldAtTime === 'function') previous.fade.gain.cancelAndHoldAtTime(time);
          else previous.fade.gain.cancelScheduledValues(time);
          previous.fade.gain.linearRampToValueAtTime(0, time + crossfade);
          previous.source.stop(time + crossfade);
        }
      },
      start(time) { active = begin(time, 0); },
      stop(time) {
        for (const voice of voices) voice.source.stop(time);
        active = null;
      },
      dispose() {
        for (const voice of voices) {
          voice.source.onended = null;
          voice.source.stop(native.currentTime);
          voice.source.disconnect();
          voice.fade.disconnect();
        }
        voices.clear();
        active = null;
        output.disconnect();
      }
    };
  }

  function biquadFilter(node, session) {
    const {native} = session;
    const type = node.moduleId.slice('filter-'.length);
    const filters = Array.from({ length: 4 }, () => {
      const filter = native.createBiquadFilter();
      filter.type = type;
      return filter;
    });
    filters.slice(1).forEach((filter, index) => filters[index].connect(filter));
    const out = native.createGain();
    const taps = [0, 1, 3].map(index => {
      const tap = native.createGain();
      filters[index].connect(tap).connect(out);
      return tap;
    });
    const slopes = ['-12', '-24', '-48'];
    const bridges = [];
    const dynamic = new Set();
    const edit = controls(node, { cutoff: 'frequency', resonance: 'q' }, update);
    function update(id, time) {
      if (dynamic.has(id)) return;
      const value = edit.read(id);
      if (id === 'rolloff') {
        taps.forEach((tap, index) => schedule(tap.gain, value === slopes[index] ? 1 : 0, time));
      } else if (id === 'frequency') {
        for (const filter of filters) schedule(filter.frequency, asFrequency(value, native), time);
      } else if (id === 'q') {
        const q = clamp(value, 0.1, 20);
        const nativeQ = type === 'lowpass' || type === 'highpass' ? 20 * Math.log10(q) : q;
        for (const filter of filters) schedule(filter.Q, nativeQ, time);
      }
    }
    Object.keys(node.params).forEach(id => update(id));
    return {
      inputs: { in: filters[0] }, outputs: { out }, setParameter: edit.setParameter, setControl: edit.setControl,
      connectControl(port, source) {
        const router = root.FormantParameterRouter;
        const cutoff = port === 'cutoff';
        const config = cutoff ? {kind:'affine', min:10, max:native.sampleRate * .45, scale:1, offset:0}
          : type === 'lowpass' || type === 'highpass' ? {kind:'q-db'}
          : {kind:'affine', min:.1, max:20, scale:1, offset:0};
        const bridge = router.transform(session, source, config);
        bridges.push(bridge);
        dynamic.add(cutoff ? 'frequency' : 'q');
        for (const filter of filters) router.bind(bridge.node, cutoff ? filter.frequency : filter.Q);
      },
      dispose() { bridges.forEach(bridge => bridge.dispose()); for (const audio of [...filters, ...taps, out]) audio.disconnect(); }
    };
  }

  function wetDry(native, wet) {
    const input = native.createGain(), out = native.createGain();
    const dry = native.createGain(), processed = native.createGain();
    input.connect(dry).connect(out);
    processed.connect(out);
    function mix(value, time) {
      schedule(dry.gain, 1 - value, time);
      schedule(processed.gain, value, time);
    }
    mix(wet);
    return { input, out, processed, mix, nodes: [input, out, dry, processed] };
  }

  function delayEffect(node, session) {
    const {native} = session;
    const pingPong = node.moduleId === 'delay-pingpong';
    const maximum = pingPong ? 4 : 8;
    const blend = wetDry(native, node.params.wet);
    const left = native.createDelay(maximum);
    const feedback = native.createGain();
    const delays = [left], gains = [feedback], nodes = [...blend.nodes, left, feedback];
    if (pingPong) {
      const right = native.createDelay(maximum);
      const returnGain = native.createGain();
      const mono = native.createGain();
      const stereo = native.createChannelMerger(2);
      mono.channelCount = 1;
      mono.channelCountMode = 'explicit';
      mono.channelInterpretation = 'speakers';
      blend.input.connect(mono).connect(left);
      left.connect(stereo, 0, 0);
      right.connect(stereo, 0, 1);
      left.connect(feedback).connect(right);
      right.connect(returnGain).connect(left);
      stereo.connect(blend.processed);
      delays.push(right);
      gains.push(returnGain);
      nodes.push(right, returnGain, mono, stereo);
    } else {
      blend.input.connect(left);
      left.connect(feedback).connect(left);
      left.connect(blend.processed);
    }
    const edit = controls(node, { time: 'time', feedback: 'feedback' }, update);
    const bridges = [];
    const dynamic = new Set();
    function update(id, time) {
      if (dynamic.has(id)) return;
      const value = edit.read(id);
      if (id === 'wet') blend.mix(value, time);
      else if (id === 'time') {
        for (const delay of delays) schedule(delay.delayTime, clamp(value, 0.01, maximum), time);
      } else if (id === 'feedback') {
        for (const gain of gains) schedule(gain.gain, clamp(value, 0, 0.95), time);
      }
    }
    Object.keys(node.params).forEach(id => update(id));
    return {
      inputs: { in: blend.input }, outputs: { out: blend.out },
      setParameter: edit.setParameter, setControl: edit.setControl,
      connectControl(port, source) {
        const router = root.FormantParameterRouter;
        const delayTime = port === 'time';
        const bridge = router.transform(session, source, {
          kind:'affine', min:delayTime ? .01 : 0, max:delayTime ? maximum : .95, scale:1, offset:0
        });
        bridges.push(bridge);
        dynamic.add(port);
        for (const audio of delayTime ? delays : gains) router.bind(bridge.node, delayTime ? audio.delayTime : audio.gain);
      },
      dispose() { bridges.forEach(bridge => bridge.dispose()); for (const audio of nodes) audio.disconnect(); }
    };
  }

  function impulseResponse(native, seconds, next) {
    const frames = Math.max(1, Math.round(seconds * native.sampleRate));
    const buffer = native.createBuffer(2, frames, native.sampleRate);
    const fade = 0.001 ** (1 / frames);
    for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
      const data = buffer.getChannelData(channel);
      let envelope = 1, energy = 0;
      for (let frame = 0; frame < frames; frame++) {
        const sample = next() * envelope;
        data[frame] = sample;
        energy += sample * sample;
        envelope *= fade;
      }
      const scale = 0.8 / Math.sqrt(energy);
      for (let frame = 0; frame < frames; frame++) data[frame] *= scale;
    }
    return buffer;
  }

  function reverbEffect(node, { native, seed, offline }) {
    const blend = wetDry(native, node.params.wet);
    const pre = native.createDelay(0.3);
    pre.delayTime.value = node.params.preDelay;
    blend.input.connect(pre);
    const responses = new Set();
    let pending, decay = node.params.decay, active;

    function response(length, level) {
      const convolver = native.createConvolver();
      const gain = native.createGain();
      convolver.normalize = false;
      convolver.buffer = impulseResponse(native, length, randomStream(seed, node.id));
      gain.gain.value = level;
      pre.connect(convolver).connect(gain).connect(blend.processed);
      const item = { convolver, gain, release: null };
      responses.add(item);
      return item;
    }

    function release(item) {
      pre.disconnect(item.convolver);
      item.convolver.disconnect();
      item.gain.disconnect();
      if (item.release) {
        item.release.onended = null;
        item.release.disconnect();
      }
      responses.delete(item);
    }

    active = response(decay, 1);
    function replaceResponse(time = native.currentTime) {
      const previous = active;
      active = response(decay, 0);
      const end = time + 0.03;
      active.gain.gain.setValueAtTime(0, time).linearRampToValueAtTime(1, end);
      if (typeof previous.gain.gain.cancelAndHoldAtTime === 'function') previous.gain.gain.cancelAndHoldAtTime(time);
      else previous.gain.gain.cancelScheduledValues(time);
      previous.gain.gain.linearRampToValueAtTime(0, end);
      // The audio clock ends the fade even if the main thread is delayed.
      const releaseClock = native.createConstantSource();
      releaseClock.offset.value = 0;
      previous.release = releaseClock;
      releaseClock.onended = () => release(previous);
      releaseClock.start(time);
      releaseClock.stop(end);
    }

    return {
      inputs: { in: blend.input }, outputs: { out: blend.out },
      setParameter(id, value, time) {
        if (id === 'wet') blend.mix(value, time);
        else if (id === 'preDelay') schedule(pre.delayTime, value, time);
        else if (id === 'decay' && value !== decay) {
          decay = value;
          clearTimeout(pending);
          // Batch CPU-heavy IR generation. The gain fade itself runs on the audio clock.
          if (offline) replaceResponse(time);
          else pending = setTimeout(replaceResponse, 80);
        }
      },
      dispose() {
        clearTimeout(pending);
        for (const item of responses) release(item);
        for (const audio of [...blend.nodes, pre]) audio.disconnect();
      }
    };
  }

  function stereoLfo(native, frequency) {
    const oscillator = native.createOscillator();
    oscillator.frequency.value = frequency;
    let started = false, stopped = false;
    return {
      oscillator,
      start(time) { oscillator.start(time); started = true; },
      stop(time) {
        if (started && !stopped) {
          oscillator.stop(time);
          stopped = true;
        }
      }
    };
  }

  function chorusEffect(node, { native }) {
    const params = { ...node.params };
    const blend = wetDry(native, params.wet);
    const split = native.createChannelSplitter(2);
    const merge = native.createChannelMerger(2);
    const lfo = stereoLfo(native, params.rate);
    const delays = [], depths = [];
    blend.input.connect(split);
    merge.connect(blend.processed);
    for (let channel = 0; channel < 2; channel++) {
      const delay = native.createDelay(0.05), depth = native.createGain();
      split.connect(delay, channel, 0);
      delay.connect(merge, 0, channel);
      lfo.oscillator.connect(depth).connect(delay.delayTime);
      delays.push(delay);
      depths.push(depth);
    }
    function delayControls(time) {
      const seconds = params.delayTime / 1000;
      for (let channel = 0; channel < 2; channel++) {
        schedule(delays[channel].delayTime, seconds, time);
        schedule(depths[channel].gain, (channel === 0 ? 1 : -1) * seconds * params.depth * 0.9, time);
      }
    }
    delayControls();
    return {
      inputs: { in: blend.input }, outputs: { out: blend.out }, start: lfo.start, stop: lfo.stop,
      setParameter(id, value, time) {
        params[id] = value;
        if (id === 'wet') blend.mix(value, time);
        else if (id === 'rate') schedule(lfo.oscillator.frequency, value, time);
        else delayControls(time);
      },
      dispose() {
        lfo.stop(native.currentTime);
        for (const audio of [...blend.nodes, split, merge, lfo.oscillator, ...delays, ...depths]) audio.disconnect();
      }
    };
  }

  function phaserEffect(node, { native }) {
    const params = { ...node.params };
    const blend = wetDry(native, params.wet);
    const split = native.createChannelSplitter(2);
    const merge = native.createChannelMerger(2);
    const lfo = stereoLfo(native, params.rate);
    const sweeps = [], stages = [];
    blend.input.connect(split);
    merge.connect(blend.processed);
    for (let channel = 0; channel < 2; channel++) {
      const sweep = native.createWaveShaper();
      const chain = Array.from({ length: 4 }, () => {
        const stage = native.createBiquadFilter();
        stage.type = 'allpass';
        stage.Q.value = 0.707;
        stage.frequency.value = 0;
        sweep.connect(stage.frequency);
        return stage;
      });
      lfo.oscillator.connect(sweep);
      split.connect(chain[0], channel, 0);
      chain.slice(1).forEach((stage, index) => chain[index].connect(stage));
      chain.at(-1).connect(merge, 0, channel);
      sweeps.push(sweep);
      stages.push(...chain);
    }
    function sweepRange() {
      for (let channel = 0; channel < sweeps.length; channel++) {
        const length = 1025;
        sweeps[channel].curve = Float32Array.from({ length }, (_, index) => {
          const position = index / (length - 1);
          const normalized = channel === 0 ? position : 1 - position;
          return asFrequency(params.baseFrequency * 2 ** (normalized * params.octaves), native);
        });
      }
    }
    sweepRange();
    return {
      inputs: { in: blend.input }, outputs: { out: blend.out }, start: lfo.start, stop: lfo.stop,
      setParameter(id, value, time) {
        params[id] = value;
        if (id === 'wet') blend.mix(value, time);
        else if (id === 'rate') schedule(lfo.oscillator.frequency, value, time);
        else sweepRange();
      },
      dispose() {
        lfo.stop(native.currentTime);
        for (const audio of [...blend.nodes, split, merge, lfo.oscillator, ...sweeps, ...stages]) audio.disconnect();
      }
    };
  }

  function distortEffect(node, session) {
    const {native} = session;
    const blend = wetDry(native, node.params.wet);
    const shape = native.createWaveShaper(), trim = native.createGain();
    const factors = { none: 1, '2x': 2, '4x': 4 };
    let driveBridge;
    blend.input.connect(shape).connect(trim).connect(blend.processed);
    const edit = controls(node, { drive: 'drive' }, update);
    function update(id, time) {
      const value = edit.read(id);
      if (id === 'wet') blend.mix(value, time);
      else if (id === 'output') schedule(trim.gain, dbToGain(value), time);
      else if (id === 'oversample') {
        if (driveBridge) schedule(driveBridge.node.parameters.get('quality'), factors[value], time);
        else shape.oversample = value;
      }
      else if (id === 'drive' && !driveBridge) {
        const amount = 12 * clamp(value, 0, 1);
        const length = 2049;
        shape.curve = amount === 0 ? null : Float32Array.from({ length }, (_, index) => {
          const input = 2 * index / (length - 1) - 1;
          return Math.tanh(amount * input) / Math.tanh(amount);
        });
      }
    }
    Object.keys(node.params).forEach(id => update(id));
    return {
      inputs: { in: blend.input }, outputs: { out: blend.out },
      setParameter: edit.setParameter, setControl: edit.setControl,
      connectControl(port, source) {
        if (port !== 'drive') return;
        const router = root.FormantParameterRouter;
        driveBridge = router.create(session, {kind:'distort'}, 2, [2], {quality:factors[edit.read('oversample')]});
        blend.input.disconnect(shape);
        shape.disconnect(trim);
        blend.input.connect(driveBridge.node, 0, 0);
        source.connect(driveBridge.node, 0, 1);
        driveBridge.node.connect(trim);
      },
      dispose() {
        driveBridge?.dispose();
        for (const audio of [...blend.nodes, shape, trim]) audio.disconnect();
      }
    };
  }

  root.FormantSourceEffects = Object.freeze({
    'osc-sine': toneSource, 'osc-triangle': toneSource, 'osc-saw': toneSource,
    'osc-pulse': toneSource, 'osc-fm': toneSource, noise: noiseSource,
    'filter-lowpass': biquadFilter, 'filter-highpass': biquadFilter,
    'filter-bandpass': biquadFilter, 'filter-notch': biquadFilter,
    delay: delayEffect, 'delay-pingpong': delayEffect, reverb: reverbEffect,
    chorus: chorusEffect, phaser: phaserEffect, distortion: distortEffect
  });
})(typeof window === 'undefined' ? globalThis : window);
