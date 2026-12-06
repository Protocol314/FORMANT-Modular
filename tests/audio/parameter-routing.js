/* Focused regressions for nonlinear M2 targets reached through audio-rate CV. */
(function (root) {
  'use strict';
  const rate = 48000, frames = 24000, change = frames / 2;

  function near(actual, expected, tolerance = 1e-6) {
    if (!Number.isFinite(actual) || Math.abs(actual - expected) > tolerance) {
      throw new Error('Audio-rate parameter routing: ' + actual + ' instead of ' + expected);
    }
  }

  function signal(native, ...channels) {
    const buffer = native.createBuffer(channels.length, frames, rate);
    channels.forEach(([first, second], index) => {
      const samples = buffer.getChannelData(index);
      samples.fill(first, 0, change);
      samples.fill(second, change);
    });
    const source = native.createBufferSource();
    source.buffer = buffer;
    source.start(0);
    return source;
  }

  async function render(moduleId, params, controlPort, control, ...inputs) {
    const {Tone, FormantCore, FormantParameterRouter: router} = root;
    const native = Tone.createOfflineAudioContext(2, frames, rate);
    const tone = new Tone.OfflineContext(native);
    const session = {native, tone};
    const registry = root.FormantSourceEffects[moduleId] ? root.FormantSourceEffects : root.FormantMixAdapters;
    const node = FormantCore.createNode(moduleId, 'routing-fixture', 0, 0);
    Object.assign(node.params, params);
    const plan = {nodes: [node], connections: [{kind:'cv', from:{node:'fixture-source'}, to:{node:node.id}}]};
    let adapter;
    try {
      await router.prepare(session, plan);
      adapter = registry[moduleId](node, session);
      for (const [port, ...channels] of inputs) signal(native, ...channels).connect(adapter.inputs[port]);
      adapter.connectControl(controlPort, signal(native, control));
      adapter.outputs.out.connect(native.destination);
      adapter.start?.(0);
      const buffer = (await tone.render(false)).get();
      return [buffer.getChannelData(0), buffer.getChannelData(1)];
    } finally {
      adapter?.dispose();
      tone.dispose();
    }
  }

  function zeroCrossingRate(samples, start, end) {
    let count = 0;
    for (let i = start; i < end; i++) if (samples[i - 1] < 0 && samples[i] >= 0) count++;
    return count * rate / (end - start);
  }

  root.runFormantRoutingTests = async function () {
    const [pulse] = await render('osc-pulse', {frequency:440, volume:0}, 'width', [.25, .75]);
    const firstDuty = pulse.slice(5000, 10500).filter(sample => sample > 0).length / 5500;
    const secondDuty = pulse.slice(17000, 22500).filter(sample => sample > 0).length / 5500;
    near(firstDuty, .25, .015);
    near(secondDuty, .75, .015);

    const [fm] = await render('osc-fm', {frequency:440, volume:0, modulationIndex:8}, 'index', [0, 3]);
    const carrierCrossings = zeroCrossingRate(fm, 5000, 11000);
    const fmCrossings = zeroCrossingRate(fm, 17000, 23000);
    near(carrierCrossings, 440, 8);
    near(fmCrossings, 1320, 8);

    const [fade] = await render('crossfade', {mix:.9, curve:'linear'}, 'mix', [.25, .75],
      ['a', [.2, .2]], ['b', [-.2, -.2]]);
    near(fade[5000], .1);
    near(fade[17000], -.1);

    const [left, right] = await render('width', {width:.6}, 'width', [0, 1], ['in', [.25, .25], [-.25, -.25]]);
    near(left[5000], 0);
    near(right[5000], 0);
    near(left[17000], .5);
    near(right[17000], -.5);

    const [drive] = await render('distortion', {drive:.2, wet:1, output:0, oversample:'none'}, 'drive', [0, 1], ['in', [.25, .25]]);
    near(drive[5000], .25);
    near(drive[17000], Math.tanh(3) / Math.tanh(12));
    return {
      pulseDuty: [firstDuty, secondDuty], fmCrossings: [carrierCrossings, fmCrossings],
      crossfade: [fade[5000], fade[17000]], stereoWidth: [left[17000], right[17000]],
      distortion: [drive[5000], drive[17000]]
    };
  };

  root.runFormantVoltageRoutingTests = async function (engine) {
    const { FormantCore: core, FormantParameterRouter: router } = root;
    const voice = ['voice', 'osc-sine', { frequency: 440, volume: 0 }];
    const speaker = ['speaker', 'output', { volume: 0 }];
    const volts = value => ['cv', 'constant', { value, unit: 'volts' }];
    const output = ['voice', 'out', 'speaker', 'in'];

    function compile(modules, connections) {
      const patch = {
        schemaVersion: core.VERSION, id: 'voltage-fixture', name: 'Voltage fixture', presetId: null,
        bpm: 60, key: 'C major', seed: 1, macros: [], connections: [],
        nodes: modules.map(([id, moduleId, params]) => {
          const node = core.createNode(moduleId, id);
          Object.assign(node.params, params);
          return node;
        })
      };
      for (const [node, port, target, input] of connections) {
        const from = { node, port }, to = { node: target, port: input };
        const { valid, error, ...edge } = core.connectionCheck(patch, from, to);
        if (!valid) throw new Error(error);
        patch.connections.push({ id: 'c' + patch.connections.length, from, to, ...edge });
      }
      const result = core.compilePatch(patch);
      if (!result.valid) throw new Error(result.errors.join(' / '));
      return result.plan;
    }

    async function pcm(modules, connections) {
      const buffer = await engine.render(compile(modules, connections), { duration: frames / rate, sampleRate: rate });
      return buffer.getChannelData(0);
    }

    function frequency(samples) {
      const crossings = [];
      for (let i = 6000; i < 18000; i++) {
        if (samples[i - 1] <= 0 && samples[i] > 0) {
          crossings.push(i - 1 - samples[i - 1] / (samples[i] - samples[i - 1]));
        }
      }
      return rate * (crossings.length - 1) / (crossings.at(-1) - crossings[0]);
    }

    function bin(samples, hz) {
      let real = 0, imaginary = 0;
      for (let i = 6000; i < 18000; i++) {
        const phase = 2 * Math.PI * hz * i / rate;
        real += samples[i] * Math.cos(phase);
        imaginary += samples[i] * Math.sin(phase);
      }
      return Math.hypot(real, imaginary) / 6000;
    }

    function rms(samples) {
      let energy = 0;
      for (let i = 6000; i < 18000; i++) energy += samples[i] ** 2;
      return Math.sqrt(energy / 12000);
    }

    const shiftedPitch = value => pcm([voice, volts(value), speaker], [output, ['cv', 'out', 'voice', 'pitch']]);
    const pitchHz = [frequency(await shiftedPitch(0)), frequency(await shiftedPitch(1))];
    near(pitchHz[0], 440 * 2 ** (-9 / 12), .1);
    near(pitchHz[1] / pitchHz[0], 2, .001);

    const dcFmHz = frequency(await pcm([voice, volts(1), speaker], [output, ['cv', 'out', 'voice', 'fm']]));
    near(dcFmHz, 540, .1);

    const audioFm = await pcm([
      ['voice', 'osc-sine', { frequency: 1200, volume: 0 }],
      ['modulator', 'osc-sine', { frequency: 200, volume: 20 * Math.log10(.2) }], speaker
    ], [output, ['modulator', 'out', 'voice', 'fm']]);
    const sidebandRatios = [bin(audioFm, 1000), bin(audioFm, 1400)].map(value => value / bin(audioFm, 1200));
    // ±100 Hz deviation at a 200 Hz modulator gives index .5 and J1(.5)/J0(.5) ≈ .258.
    sidebandRatios.forEach(value => near(value, .258, .01));

    const gainPcm = await pcm([voice, volts(2.5), ['vca', 'vca', { gain: .5, smoothing: 0 }], speaker], [
      ['voice', 'out', 'vca', 'in'], ['cv', 'out', 'vca', 'gain'], ['vca', 'out', 'speaker', 'in']
    ]);
    const normalizedRms = rms(gainPcm);
    near(normalizedRms, .25 / Math.sqrt(2), .002);

    const gatedPcm = value => pcm([
      voice, volts(value), ['env', 'env-adsr', { attack: .001, decay: .005, sustain: .5 }],
      ['vca', 'vca', { gain: .5, smoothing: 0 }], speaker
    ], [
      ['cv', 'out', 'env', 'gate'], ['env', 'out', 'vca', 'gain'],
      ['voice', 'out', 'vca', 'in'], ['vca', 'out', 'speaker', 'in']
    ]);
    const gateRms = [rms(await gatedPcm(1.99)), rms(await gatedPcm(2))];
    near(gateRms[0], 0);
    near(gateRms[1], .25 / Math.sqrt(2), .002);

    const gatePlan = compile([volts(1), ['env', 'env-adsr', {}]], [['cv', 'out', 'env', 'gate']]);
    const native = new OfflineAudioContext(1, 384, rate);
    const session = { native };
    await router.prepare(session, gatePlan);
    const source = native.createBufferSource();
    const buffer = native.createBuffer(1, 384, rate);
    const curve = buffer.getChannelData(0);
    curve.fill(1);
    curve[127] = 2;
    curve[256] = .5;
    curve[300] = 2;
    source.buffer = buffer;
    const gate = router.map(session, source, gatePlan.connections[0]);
    let gateEdges;
    try {
      gate.output.connect(native.destination);
      source.start();
      const samples = (await native.startRendering()).getChannelData(0);
      gateEdges = [];
      for (let i = 0; i < samples.length; i++) {
        const expected = (i >= 127 && i < 256) || i >= 300 ? 1 : 0;
        if (samples[i] !== expected) throw new Error('Voltage gate frame ' + i + ': ' + samples[i] + ' instead of ' + expected);
        if (i && samples[i] !== samples[i - 1]) gateEdges.push(i);
      }
    } finally {
      source.disconnect();
      gate.dispose();
    }
    return { pitchHz, dcFmHz, sidebandRatios, normalizedRms, gateRms, gateEdges };
  };
})(window);
