/* Real factory-preset PCM and macro probes, loaded only by the browser test. */
(function (root) {
  'use strict';

  const core = root.FormantCore;
  const sampleRate = 24000;
  const compositionSeconds = 12;
  const tailSeconds = 2;
  const compositionFrames = compositionSeconds * sampleRate;
  const format = 'pcm24';
  const renderOptions = {compositionSeconds, tailSeconds, sampleRate, format};
  let first;

  function compile(patch) {
    const result = core.compilePatch(patch);
    if (!result.valid) throw new Error(result.errors.join(' / '));
    const missing = root.FormantAudio.missingAssets(result.plan);
    const unsupported = root.FormantAudio.unsupported(result.plan);
    if (missing.length || unsupported.length) throw new Error(JSON.stringify({missing, unsupported}));
    return result.plan;
  }

  function measure(buffer) {
    let peak = 0, sumSquares = 0, dc = 0, onset = buffer.length, tailSquares = 0;
    for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
      let sum = 0;
      const samples = buffer.getChannelData(channel);
      for (let frame = 0; frame < samples.length; frame++) {
        const sample = samples[frame];
        if (!Number.isFinite(sample)) throw new Error('Non-finite master PCM at ' + frame);
        peak = Math.max(peak, Math.abs(sample));
        if (Math.abs(sample) > 1e-5) onset = Math.min(onset, frame);
        sum += sample;
        const squared = sample ** 2;
        sumSquares += squared;
        if (frame >= compositionFrames) tailSquares += squared;
      }
      dc = Math.max(dc, Math.abs(sum / buffer.length));
    }
    return {peak, rms:Math.sqrt(sumSquares / (buffer.length * buffer.numberOfChannels)), dc,
      onsetSeconds:onset / buffer.sampleRate, tailRms:Math.sqrt(tailSquares / (tailSeconds * sampleRate * 2)),
      lastFrame:Math.max(...[0,1].map(channel => Math.abs(buffer.getChannelData(channel).at(-1))))};
  }

  function difference(a, b, frames) {
    let delta = 0;
    for (let channel = 0; channel < 2; channel++) {
      const left = a.getChannelData(channel), right = b.getChannelData(channel);
      for (let i = 0; i < frames; i++) delta = Math.max(delta, Math.abs(left[i] - right[i]));
    }
    return delta;
  }

  async function probe(patch) {
    const plan = compile(patch);
    const activeIds = new Set(plan.activeNodeIds);
    const wired = plan.nodes.filter(node => activeIds.has(node.id));
    const activeModules = [...new Set(wired.map(node => node.moduleId))].sort();
    const modules = [...new Set(plan.nodes.map(node => node.moduleId))].sort();
    first = await root.qaEngine.render(plan, renderOptions);
    return {modules, activeModules, nodes:wired.length, seed:plan.seed, ...measure(first)};
  }

  async function replay(patch) {
    const same = await root.qaEngine.render(compile(patch), renderOptions);
    const replayDelta = difference(first, same, same.length);
    const macros = [];
    const candidate = core.clone(patch);
    for (const macro of patch.macros) {
      const endpoint = macro.value >= .5 ? 0 : 1;
      const low = core.clone(patch), high = core.clone(patch);
      for (const [draft, value] of [[candidate,endpoint], [low,0], [high,1]]) {
        if (!core.commands.applyMacro(draft, macro.id, value)) throw new Error('Macro could not apply: ' + macro.id);
      }
      for (const target of macro.targets) {
        const value = draft => draft.nodes.find(node => node.id === target.node)?.params[target.param];
        if (!Number.isFinite(value(low)) || !Number.isFinite(value(high)) || value(low) === value(high)) {
          throw new Error('Macro range has no distinct endpoints: ' + macro.id + ' ' + target.param);
        }
      }
      macros.push({id:macro.id, endpoint, targets:macro.targets.length});
    }
    const variant = await root.qaEngine.render(compile(candidate), renderOptions);
    measure(variant);
    return {replayDelta, macros, macroDelta:difference(first, variant, first.length)};
  }

  async function download(name) {
    const wav = await root.FormantWav.encode(first, sampleRate, format);
    first = null;
    const url = URL.createObjectURL(wav);
    const link = document.createElement('a');
    link.download = name + '.wav';
    link.href = url;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 3000);
  }

  root.formantPresetProbe = {probe, replay, download};
})(window);
