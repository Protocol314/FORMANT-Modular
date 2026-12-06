/* Real Worklet rendering and the compiled feedback path in an OfflineAudioContext. */
(function (root) {
  'use strict';

  const core = root.FormantCore;
  const modules = new Map(root.FORMANT_MODULES.map(module => [module.id, module]));
  const presets = new Map(root.FORMANT_PRESETS.map(preset => [preset.id, preset]));

  function assert(condition, label) {
    if (!condition) throw new Error('M5 PCM: ' + label);
  }

  function plan(patch) {
    const result = core.compilePatch(patch, 1);
    assert(result.valid, result.errors.join(' / '));
    return result.plan;
  }

  function stats(pcm) {
    let sum = 0, lowSum = 0, peak = 0, start = pcm.length;
    const pole = Math.exp(-2 * Math.PI * 120 / pcm.sampleRate);
    for (let channel = 0; channel < pcm.numberOfChannels; channel++) {
      const data = pcm.getChannelData(channel);
      let low = 0;
      for (let i = 0; i < data.length; i++) {
        const value = data[i];
        if (!Number.isFinite(value)) throw new Error('M5 PCM: nonfinite sample at ' + i);
        const absolute = Math.abs(value);
        peak = Math.max(peak, absolute);
        sum += value * value;
        low = pole * low + (1 - pole) * value;
        lowSum += low * low;
        if (absolute > 1e-6 && i < start) start = i;
      }
    }
    return {peak, rms:Math.sqrt(sum / (pcm.length * pcm.numberOfChannels)),
      lowBandEnergyRatio:sum ? lowSum / sum : 0, onsetSeconds:start / pcm.sampleRate};
  }

  function delta(a, b) {
    let max = 0;
    for (let channel = 0; channel < a.numberOfChannels; channel++) {
      const input = a.getChannelData(channel), output = b.getChannelData(channel);
      for (let i = 0; i < a.length; i++) max = Math.max(max, Math.abs(input[i] - output[i]));
    }
    return max;
  }

  async function verifyIsland(engine) {
    const sampleRate = 8000, duration = .1, delayFrames = 40, feedback = .5;
    const source = core.createNode('osc-sine','source');
    const output = core.createNode('output','main');
    const mixer = core.createNode('mixer','mix');
    const delay = core.createNode('delay-mod','echo');
    Object.assign(mixer.params, {level1:1, level2:feedback, master:1});
    Object.assign(delay.params, {time:delayFrames / sampleRate, depth:0, feedback:0, wet:1});
    output.params.volume = 0;
    const cable = (id, origin, target, port) => ({id, kind:'audio', from:{node:origin,port:'out'}, to:{node:target,port}});
    const direct = {schemaVersion:core.VERSION, id:'island-check', name:'Island check',
      presetId:null, bpm:120, key:'C', seed:1, macros:[],
      nodes:[source,output], connections:[cable('dry','source','main','in')]};
    const loop = {...direct, nodes:[source,mixer,delay,output], connections:[
      cable('send','source','mix','in1'), cable('feedback','echo','mix','in2'),
      cable('capture','mix','echo','in'), cable('out','mix','main','in'),
    ]};
    const compiled = plan(loop);
    assert(compiled.islands.length === 1, 'one feedback island');
    const baseline = await engine.render(plan(direct), {sampleRate,duration});
    const withLoop = await engine.render(compiled, {sampleRate,duration});
    let error = 0, firstEcho = -1;
    for (let channel = 0; channel < 2; channel++) {
      const dry = baseline.getChannelData(channel), output = withLoop.getChannelData(channel);
      const expected = new Float64Array(output.length);
      for (let i = 0; i < output.length; i++) {
        expected[i] = dry[i] + (i >= delayFrames ? feedback * expected[i - delayFrames] : 0);
        error = Math.max(error, Math.abs(output[i] - expected[i]));
        if (channel === 0 && firstEcho < 0 && Math.abs(output[i] - dry[i]) > 1e-5) firstEcho = i;
      }
    }
    assert(error < 3e-6 && firstEcho === delayFrames + 1, `sample feedback ${firstEcho} / ${error}`);
    return {firstEcho, delayFrames, sampleRate, maxError:error};
  }

  root.runFormantAdvancedRender = async function (engine) {
    const sampleRate = 24000;
    let renders = 0;
    async function render(patch, duration) {
      const pcm = await engine.render(plan(patch), {sampleRate,duration});
      renders++;
      assert(pcm.numberOfChannels === 2 && pcm.sampleRate === sampleRate && pcm.length === duration * sampleRate, 'stereo PCM shape');
      return pcm;
    }
    const newlyPlayable = [...presets.values()].filter(preset =>
      preset.patch.nodes.some(node => modules.get(node.moduleId).milestone === 'M5') &&
      preset.patch.nodes.every(node => modules.get(node.moduleId).milestone !== 'M6'));
    assert(newlyPlayable.length === 17, '17 factory paths using M5 modules without samples');
    const covered = new Set(), original = {};
    for (const preset of newlyPlayable) {
      const duration = preset.genre === 'sfx' ? 4 : 16;
      const pcm = await render(preset.patch, duration);
      const report = stats(pcm);
      assert(report.peak > 1e-5 && report.peak < 1, `${preset.id} output ${report.peak}`);
      original[preset.id] = report;
      for (const node of preset.patch.nodes) if (modules.get(node.moduleId).milestone === 'M5') covered.add(node.moduleId);
    }
    const shimmer = presets.get('orbital-bloom').patch;
    const endpoints = [];
    let prior;
    for (const value of [0,.5,1]) {
      const patch = core.clone(shimmer);
      for (const macro of patch.macros) assert(core.commands.applyMacro(patch, macro.id, value), 'shimmer macro');
      const pcm = await render(patch, 16);
      const report = stats(pcm);
      assert(report.peak > 1e-5 && report.peak < 1, 'shimmer macro output');
      if (prior) assert(delta(prior, pcm) > 1e-5, 'shimmer macro changes PCM');
      endpoints.push({value,...report});
      prior = pcm;
    }
    const first = await render(shimmer, 8), second = await render(shimmer, 8);
    const repeatError = delta(first, second);
    assert(repeatError <= 1e-6, 'shimmer determinism ' + repeatError);
    const feedback = await verifyIsland(engine);
    renders += 2;
    assert(covered.size === 8, 'all eight M5 adapters');
    return {renders, covered:[...covered].sort(), original, endpoints, feedback, repeatError};
  };
})(window);
