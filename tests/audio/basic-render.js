/* Browser PCM acceptance tests for the public M2 graph/engine APIs. */
(function (root) {
  'use strict';
  const sampleRate = 48000;

  function check(result, message) {
    if (!result) throw new Error('M2 PCM: ' + message);
  }

  function near(actual, expected, tolerance, label) {
    check(Math.abs(actual - expected) <= tolerance, label + ': ' + actual + ', expected ' + expected);
  }

  function rms(samples, start = 0, end = samples.length) {
    let energy = 0;
    for (let i = start; i < end; i++) energy += samples[i] ** 2;
    return Math.sqrt(energy / (end - start));
  }

  function frequency(samples) {
    let first = null, last = 0, count = 0;
    for (let i = sampleRate / 10; i < 9 * sampleRate / 10; i++) {
      if (samples[i - 1] > 0 || samples[i] <= 0) continue;
      const crossing = i - 1 - samples[i - 1] / (samples[i] - samples[i - 1]);
      if (first === null) first = crossing;
      last = crossing;
      count++;
    }
    return sampleRate * (count - 1) / (last - first);
  }

  function difference(first, second) {
    let peak = 0;
    for (let i = 0; i < first.length; i++) peak = Math.max(peak, Math.abs(first[i] - second[i]));
    return peak;
  }

  root.runFormantPCMTests = async function (engine) {
    const core = root.FormantCore;
    const modules = root.FORMANT_MODULES;
    const source = ['source', 'osc-sine', {frequency: 440, volume: 0}];
    const output = ['main', 'output', {volume: 0}];
    const direct = ['source', 'out', 'main', 'in'];
    let renders = 0;

    function fixture(id, modules, connections, seed = 629) {
      const nodes = modules.map(([id, moduleId, params = {}]) => {
        const node = core.createNode(moduleId, id);
        Object.assign(node.params, params);
        return node;
      });
      const patch = {
        schemaVersion: core.VERSION, id, name: id, presetId: null,
        bpm: 60, key: 'A minor', seed, nodes, connections: [], macros: []
      };
      for (const [source, port, target, input] of connections) {
        const from = {node: source, port}, to = {node: target, port: input};
        const {valid, error, ...contract} = core.connectionCheck(patch, from, to);
        check(valid, id + ': ' + error);
        patch.connections.push({id: 'c' + patch.connections.length, from, to, ...contract});
      }
      return patch;
    }

    async function render(patch, duration = 1) {
      const result = core.compilePatch(patch, renders + 1);
      check(result.valid, patch.id + ': ' + result.errors.join(' / '));
      const pcm = await engine.render(result.plan, {duration, sampleRate});
      check(pcm.sampleRate === sampleRate && pcm.numberOfChannels === 2 &&
        pcm.length === Math.round(duration * sampleRate), patch.id + ': stereo PCM shape');
      for (let channel = 0; channel < pcm.numberOfChannels; channel++) {
        const samples = pcm.getChannelData(channel);
        check(samples instanceof Float32Array && samples.every(Number.isFinite), patch.id + ': finite Float32 samples');
      }
      renders++;
      return pcm;
    }

    async function sine(gain, control) {
      const nodes = [source, ['amp', 'vca', {gain}], output];
      const edges = [['source', 'out', 'amp', 'in'], ['amp', 'out', 'main', 'in']];
      if (control !== undefined) {
        nodes.push(['control', 'constant', {value: control}]);
        edges.push(['control', 'out', 'amp', 'gain']);
      }
      return render(fixture('sine', nodes, edges));
    }

    const muted = await sine(0);
    check(muted.getChannelData(0).every(value => value === 0) && muted.getChannelData(1).every(value => value === 0), 'VCA gain 0');
    const half = await sine(.5);
    const sineData = half.getChannelData(0);
    const sineRms = rms(sineData);
    const sineHz = frequency(sineData);
    near(sineRms, .5 / Math.sqrt(2), .002, 'VCA gain .5');
    near(sineHz, 440, .1, 'sine 440 Hz');
    near(difference(sineData, half.getChannelData(1)), 0, 1e-7, 'mono-to-stereo expansion');
    const controlRms = rms((await sine(.5, .4)).getChannelData(0));
    near(controlRms, .2 / Math.sqrt(2), .002, 'VCA .5×.4');

    async function saw(cutoff) {
      const filters = [['source', 'osc-saw', {frequency: 1000, volume: -6}], ['filter', 'filter-lowpass', {frequency: cutoff}], output];
      const edges = [['source', 'out', 'filter', 'in'], ['filter', 'out', 'main', 'in']];
      return rms((await render(fixture('saw-lowpass', filters, edges))).getChannelData(0), 4800);
    }

    const lowpassLowRms = await saw(20), lowpassHighRms = await saw(18000);
    check(lowpassHighRms > .1 && lowpassLowRms < lowpassHighRms / 20, 'lowpass cutoff extremes');
    const disconnected = await render(fixture('disconnected', [source, output], []));
    check(disconnected.getChannelData(0).every(value => value === 0) &&
      disconnected.getChannelData(1).every(value => value === 0), 'disconnected output must be silent');
    const tiny = await render(fixture('exact-frames', [source, output], [direct]), 27 / sampleRate);
    check(tiny.length === 27, 'exact frame count at a fractional-second boundary');

    const previewRms = {}, previewSamples = [];
    for (const preset of root.FORMANT_AUDIO_PRESETS) {
      const pcm = await render(preset.patch);
      const samples = pcm.getChannelData(0);
      previewRms[preset.id] = rms(samples);
      check(previewRms[preset.id] > .0001, preset.id + ': audible PCM');
      for (const previous of previewSamples) {
        check(difference(samples, previous) > .001, preset.id + ': distinct waveform');
      }
      previewSamples.push(samples);
    }
    check(previewSamples.length >= 2, 'two playable M2 preview patches');

    const noiseReverb = fixture('seeded-noise-and-ir', [
      ['source', 'noise', {seed: 398, volume: -19, color: 'white'}],
      ['space', 'reverb', {decay: .3, preDelay: .01, wet: 1}], output
    ], [
      ['source', 'out', 'space', 'in'], ['space', 'out', 'main', 'in']
    ]);
    const firstNoise = (await render(noiseReverb)).getChannelData(0);
    const repeatNoise = (await render(noiseReverb)).getChannelData(0);
    const otherNoise = (await render({...noiseReverb, seed: noiseReverb.seed + 1})).getChannelData(0);
    const seedRepeatError = difference(firstNoise, repeatNoise);
    const otherSeedDifference = difference(firstNoise, otherNoise);
    check(rms(firstNoise) > .001 && seedRepeatError < 1e-6 && otherSeedDifference > .001, 'seeded noise and impulse-response rendering');

    async function compressorRelease(release) {
      const patch = fixture('compressor-release', [
        ['source', 'osc-sine', {frequency: 440, volume: 0}],
        ['other', 'osc-sine', {frequency: 442, volume: 0}],
        ['sum', 'mixer', {level1: .5, level2: .5, master: 1}],
        ['chip', 'compressor', {release, threshold: -18, attack: .001, ratio: 6, knee: 0}],
        output
      ], [
        ['source', 'out', 'sum', 'in1'], ['other', 'out', 'sum', 'in2'],
        ['sum', 'out', 'chip', 'in'], ['chip', 'out', 'main', 'in']
      ]);
      return rms((await render(patch)).getChannelData(0), 11424, 12576);
    }

    const fastReleaseRms = await compressorRelease(.005);
    const slowReleaseRms = await compressorRelease(2);
    check(fastReleaseRms > slowReleaseRms * 2 && slowReleaseRms > 0, 'compressor 5 ms versus 2 s release');

    const covered = [];
    for (const module of modules.filter(item => item.milestone === 'M2')) {
      const {id} = module;
      const audioInput = module.inputs.find(port => port.type === 'audio');
      const audioOutput = module.outputs.find(port => port.type === 'audio');
      if (id === 'constant') {
        await sine(.5, .4);
      } else {
        let nodes = [source, ['test', id], output], edges;
        if (id === 'output') {
          nodes = [source, output];
          edges = [direct];
        } else if (!audioInput) {
          nodes = [['test', id], output];
          edges = [['test', audioOutput.id, 'main', 'in']];
        } else if (!audioOutput) {
          edges = [direct, ['source', 'out', 'test', audioInput.id]];
        } else {
          edges = [['source', 'out', 'test', audioInput.id], ['test', audioOutput.id, 'main', 'in']];
        }
        const pcm = await render(fixture('smoke-' + id, nodes, edges), .4);
        check(rms(pcm.getChannelData(0), 4800) > .0001, id + ': emitted or observed real signal');
      }
      covered.push(id);
    }
    check(covered.length === 27, '27 M2 adapters in catalog coverage');
    return {
      renders, coverageCount: covered.length, covered, frames: half.length, tinyFrames: tiny.length,
      sampleRate, channels: half.numberOfChannels,
      sineHz, sineRms, controlRms, lowpassLowRms, lowpassHighRms, previewRms,
      seedRepeatError, otherSeedDifference, fastReleaseRms, slowReleaseRms
    };
  };
})(globalThis);
