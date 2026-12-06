/* Browser acceptance checks for the compiled native/AudioWorklet graph. */
(function (root) {
  'use strict';

  function check(condition, message) {
    if (!condition) throw new Error('M3 PCM: ' + message);
  }

  function rms(buffer, start, end) {
    const samples = buffer.getChannelData(0);
    const from = Math.round(start * buffer.sampleRate), to = Math.round(end * buffer.sampleRate);
    let energy = 0;
    for (let i = from; i < to; i++) energy += samples[i] ** 2;
    return Math.sqrt(energy / (to - from));
  }

  function maxDifference(a, b) {
    let peak = 0;
    for (let channel = 0; channel < a.numberOfChannels; channel++) {
      const first = a.getChannelData(channel), second = b.getChannelData(channel);
      for (let i = 0; i < first.length; i++) peak = Math.max(peak, Math.abs(first[i] - second[i]));
    }
    return peak;
  }

  function frequency(buffer) {
    const samples = buffer.getChannelData(0), sampleRate = buffer.sampleRate;
    let first, last, crossings = 0;
    for (let i = Math.round(sampleRate * .1); i < samples.length; i++) {
      if (samples[i - 1] > 0 || samples[i] <= 0) continue;
      last = i - 1 - samples[i - 1] / (samples[i] - samples[i - 1]);
      if (first === undefined) first = last;
      crossings++;
    }
    return sampleRate * (crossings - 1) / (last - first);
  }

  const controlMapping = (inMin, inMax, outMin, outMax) => ({
    inMin, inMax, outMin, outMax, clamp: true, curve: 'linear'
  });
  const speaker = ['speaker', 'output', {volume: 0}];

  root.runFormantModulationRender = async function (engine) {
    const core = root.FormantCore;
    let renders = 0;

    function fixture(id, definitions, connections) {
      const patch = {
        schemaVersion: core.VERSION, id, name: id, presetId: null,
        bpm: 60, key: 'A minor', seed: 2026, nodes: [], connections: [], macros: []
      };
      for (const [id, type, params = {}] of definitions) {
        const node = core.createNode(type, id);
        Object.assign(node.params, params);
        patch.nodes.push(node);
      }
      for (const [source, port, target, input, mapping] of connections) {
        const from = {node: source, port}, to = {node: target, port: input};
        const {valid, error, ...contract} = core.connectionCheck(patch, from, to);
        check(valid, id + ': ' + error);
        if (mapping) contract.mapping = mapping;
        patch.connections.push({id: 'c' + patch.connections.length, from, to, ...contract});
      }
      return patch;
    }

    async function render(patch, duration = .5, sampleRate = 24000) {
      const result = core.compilePatch(patch, renders + 1);
      check(result.valid, patch.id + ': ' + result.errors.join(' / '));
      const pcm = await engine.render(result.plan, {duration, sampleRate});
      check(pcm.sampleRate === sampleRate && pcm.numberOfChannels === 2 &&
        pcm.length === Math.round(duration * sampleRate), patch.id + ': stereo PCM shape');
      check(pcm.getChannelData(0).every(Number.isFinite) && pcm.getChannelData(1).every(Number.isFinite),
        patch.id + ': finite PCM');
      renders++;
      return pcm;
    }

    const cutFilter = (base, control, mapping) => fixture('filter-control', [
      ['voice', 'osc-sine', {frequency: 1500, volume: 0}],
      ['filter', 'filter-lowpass', {frequency: base}],
      speaker,
      ...(control ? [control] : [])
    ], [
      ['voice', 'out', 'filter', 'in'], ['filter', 'out', 'speaker', 'in'],
      ...(control ? [[control[0], 'out', 'filter', 'cutoff', mapping]] : [])
    ]);
    const slow = cutFilter(800, ['control', 'lfo', {frequency: .05, depth: 1, offset: 0}],
      controlMapping(-1, 1, 200, 2600));
    const toneCycle = await render(slow, 22, 12000);
    const highRms = rms(toneCycle, 4.75, 5.25), lowRms = rms(toneCycle, 14.75, 15.25);
    const firstCycleRms = rms(toneCycle, 1, 1.5), secondCycleRms = rms(toneCycle, 21, 21.5);
    check(highRms > .2 && highRms > lowRms * 8, '0.05 Hz LFO changes the mapped cutoff over 20 seconds');
    check(Math.abs(firstCycleRms - secondCycleRms) < .001, 'RMS returns to the same window after 20 seconds');

    const cutoff = ['control', 'macro', {value: .4}];
    const cutoffMap = controlMapping(0, 1, 200, 2600);
    const baseLow = await render(cutFilter(50, cutoff, cutoffMap));
    const baseHigh = await render(cutFilter(9000, cutoff, cutoffMap));
    const absoluteDifference = maxDifference(baseLow, baseHigh);
    check(rms(baseLow, .1, .4) > .05 && absoluteDifference < 1e-6, 'absolute CV replaces the native base');

    const clampMap = controlMapping(.2, .6, 200, 2600);
    const below = await render(cutFilter(800, ['control', 'macro', {value: .1}], clampMap));
    const above = await render(cutFilter(800, ['control', 'macro', {value: .8}], clampMap));
    const clampedLowDifference = maxDifference(below, await render(cutFilter(200)));
    const clampedHighDifference = maxDifference(above, await render(cutFilter(2600)));
    check(clampedLowDifference < 1e-5 && clampedHighDifference < 1e-5, 'audio-rate range adapter clamps both endpoints');

    const shifted = await render(fixture('offset-cents', [
      ['voice', 'osc-sine', {frequency: 220, volume: 0}], cutoff, speaker
    ], [
      ['voice', 'out', 'speaker', 'in'], ['control', 'out', 'voice', 'detune', controlMapping(0, 1, 0, 3000)]
    ]));
    const shiftedHz = frequency(shifted);
    check(Math.abs(shiftedHz - 440) < .1, 'offset of 1200 cents doubles the 220 Hz base');

    const amplified = await render(fixture('multiply-gain', [
      ['voice', 'osc-sine', {frequency: 440, volume: 0}],
      ['amp', 'vca', {gain: .5, smoothing: 0}], cutoff, speaker
    ], [
      ['voice', 'out', 'amp', 'in'], ['control', 'out', 'amp', 'gain'], ['amp', 'out', 'speaker', 'in']
    ]));
    const multiplyRms = rms(amplified, .1, .4);
    check(Math.abs(multiplyRms - .2 / Math.sqrt(2)) < .002, 'multiply CV preserves gain .5 × .4');

    const gated = await render(fixture('worklet-gate-signal', [
      ['voice', 'osc-sine', {frequency: 440, volume: 0}],
      ['clock', 'lfo', {frequency: 5, depth: 1, offset: 0, shape: 'square'}],
      ['gate', 'comparator', {threshold: 0, hysteresis: 0}],
      ['env', 'env-adsr', {attack: .005, decay: .005, sustain: .7, release: .01}],
      ['amp', 'vca', {gain: .5, smoothing: 0}], speaker
    ], [
      ['voice', 'out', 'amp', 'in'], ['clock', 'out', 'gate', 'in'],
      ['gate', 'out', 'env', 'gate'], ['env', 'out', 'amp', 'gain'], ['amp', 'out', 'speaker', 'in']
    ]));
    const gateOnRms = rms(gated, .03, .08), gateOffRms = rms(gated, .15, .19);
    check(Math.abs(gateOnRms - .35 / Math.sqrt(2)) < .002 && gateOffRms < 1e-7,
      'signal mode passes the gate to the ADSR');

    const triggerFrames = {};
    for (const envelope of ['env-ad', 'env-adsr']) {
      triggerFrames[envelope] = [];
      for (const firstFrame of [127, 128]) {
        // At 8 kHz, 31.25 Hz advances exactly 1/256 cycle per frame.
        const phase = 360 * (1 - firstFrame / 256);
        const pcm = await render(fixture('sample-trigger', [
          ['voice', 'osc-sine', {frequency: 125, volume: 0, phase: 90}],
          ['clock', 'lfo', {frequency: 31.25, depth: 1, offset: 0, phase, shape: 'square'}],
          ['gate', 'comparator', {threshold: 0, hysteresis: 0}],
          ['env', envelope, {attack: .001, decay: .005, ...(envelope === 'env-adsr' ? {release: .005} : {})}],
          ['amp', 'vca', {gain: .5, smoothing: 0}], speaker
        ], [
          ['voice', 'out', 'amp', 'in'], ['clock', 'out', 'gate', 'in'],
          ['gate', 'out', 'env', 'gate'], ['env', 'out', 'amp', 'gain'], ['amp', 'out', 'speaker', 'in']
        ]), .064, 8000);
        const samples = pcm.getChannelData(0);
        const initial = samples.findIndex(value => Math.abs(value) > 1e-5);
        const repeated = samples.findIndex((value, frame) => frame >= 320 && Math.abs(value) > 1e-5);
        check(initial === firstFrame && repeated === firstFrame + 256,
          envelope + ' trigger/retrigger at ' + initial + '/' + repeated + ', expected ' + firstFrame + '/' + (firstFrame + 256));
        triggerFrames[envelope].push([initial, repeated]);
      }
    }

    const followed = await render(fixture('right-channel-follower', [
      ['voice', 'osc-sine', {frequency: 440, volume: 0}], ['detector', 'osc-sine', {frequency: 320, volume: 0}],
      ['right', 'pan', {pan: 1}], ['follow', 'env-follower', {attack: .004, release: .02}],
      ['amp', 'vca', {gain: .5, smoothing: 0}], speaker
    ], [
      ['voice', 'out', 'amp', 'in'], ['detector', 'out', 'right', 'in'],
      ['right', 'out', 'follow', 'in'], ['follow', 'out', 'amp', 'gain'], ['amp', 'out', 'speaker', 'in']
    ]));
    const rightFollowerRms = rms(followed, .2, .4);
    check(rightFollowerRms > .07, 'native right-channel signal reaches the stereo Worklet follower');

    const presets = {};
    for (const id of ['below-the-surface', 'still-current', 'fifth-horizon']) {
      const {patch} = root.FORMANT_PRESETS.find(preset => preset.id === id);
      presets[id] = rms(await render(patch, 2), 1, 2);
      check(presets[id] > .0001, id + ': audible original preset');
    }

    return {
      renders, lfoHz: .05, periodSeconds: 20, highRms, lowRms, firstCycleRms, secondCycleRms,
      absoluteDifference, clampedLowDifference, clampedHighDifference, shiftedHz, multiplyRms,
      gateOnRms, gateOffRms, triggerFrames, rightFollowerRms, presets
    };
  };
})(globalThis);
