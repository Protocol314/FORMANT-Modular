/* M4 acceptance checks against the shipped Worklet and public offline engine. */
(function (root) {
  'use strict';

  const playableIds = [
    'quiet-architecture', 'glass-garden', 'below-the-surface', 'lunar-signals',
    'still-current', 'fifth-horizon', 'chance-garden', 'clockwork-moss',
    'neon-afterglow', 'midnight-drive', 'pulse-engine', 'airlock'
  ];

  function assert(condition, message) {
    if (!condition) throw new Error('M4 PCM: ' + message);
  }

  function summarize(pcm) {
    let squareSum = 0, peak = 0, onsetFrame = pcm.length;
    for (let channel = 0; channel < pcm.numberOfChannels; channel++) {
      const data = pcm.getChannelData(channel);
      for (let frame = 0; frame < data.length; frame++) {
        const value = data[frame];
        if (!Number.isFinite(value)) throw new Error('M4 PCM: nonfinite sample at frame ' + frame);
        squareSum += value * value;
        peak = Math.max(peak, Math.abs(value));
        if (Math.abs(value) > 1e-6 && frame < onsetFrame) onsetFrame = frame;
      }
    }
    return {rms:Math.sqrt(squareSum / (pcm.length * pcm.numberOfChannels)), peak,
      onsetFrame:onsetFrame === pcm.length ? null : onsetFrame};
  }

  function difference(a, b) {
    let result = 0;
    for (let channel = 0; channel < a.numberOfChannels; channel++) {
      const left = a.getChannelData(channel), right = b.getChannelData(channel);
      for (let i = 0; i < left.length; i++) result = Math.max(result, Math.abs(left[i] - right[i]));
    }
    return result;
  }

  async function captureEvents(projectSeed) {
    const sampleRate = 8000, count = 1000, period = 100;
    const native = root.Tone.createOfflineAudioContext(3, period * count, sampleRate);
    const tone = new root.Tone.OfflineContext(native);
    const processors = [];
    let merger, attenuator;
    try {
      await native.audioWorklet.addModule(new URL('js/audio/control-worklet.js', root.document.baseURI).href);
      function processor(moduleId, nodeId, settings, connected, state) {
        const desc = root.FORMANT_MODULES.find(module => module.id === moduleId);
        const params = {...root.FormantCore.createNode(moduleId, nodeId).params, ...settings};
        const numericNames = Object.keys(params).filter(key => key !== 'seed' && typeof params[key] === 'number');
        const parameterData = Object.fromEntries(numericNames.map((key, i) => ['p' + i, params[key]]));
        const node = tone.createAudioWorkletNode('formant-m3-control', {
          numberOfInputs:desc.inputs.length, numberOfOutputs:desc.outputs.length,
          outputChannelCount:desc.outputs.map(port => port.channels), parameterData,
          processorOptions:{
            moduleId, nodeId, seed:projectSeed, revision:1, params, state, numericNames,
            inputKinds:desc.inputs.map(port => port.type), outputCount:desc.outputs.length,
            connected, bpm:300, period:period / sampleRate,
          },
        });
        processors.push(node);
        node.parameters.get('run').setValueAtTime(1, 0);
        return node;
      }
      const clock = processor('clock', 'tick', {bpm:300, division:16, width:.001, swing:0}, [false]);
      const sequence = processor('seq-probability', 'probability-sequence', {
        length:4, density:.63, gateLength:.5, seed:16777217
      }, [true,false], {
        steps:[60,62,67,69].map(pitch => ({pitch, velocity:.7, enabled:true, tie:false}))
      });
      merger = native.createChannelMerger(3);
      attenuator = native.createGain();
      attenuator.gain.value = 1 / 128;
      clock.connect(sequence, 0, 0);
      clock.connect(merger, 0, 0);
      sequence.connect(attenuator, 0);
      attenuator.connect(merger, 0, 1);
      sequence.connect(merger, 1, 2);
      merger.connect(native.destination);
      const pcm = await native.startRendering();
      const ticks = pcm.getChannelData(0), pitches = pcm.getChannelData(1), gates = pcm.getChannelData(2);
      const events = [];
      for (let frame = 0; frame < ticks.length; frame++) {
        if (ticks[frame] < .5 || (frame && ticks[frame - 1] >= .5)) continue;
        assert(frame === events.length * period, 'clock phase at frame ' + frame);
        const pitch = pitches[frame] * 128, gate = Number(gates[frame] >= .5);
        assert([60,62,67,69].includes(pitch), 'sequencer pitch at frame ' + frame);
        assert(gates[frame + 49] === gate && gates[frame + 50] === 0, 'probability gate width at frame ' + frame);
        events.push([frame,pitch,gate]);
      }
      assert(events.length === count, '1,000 worklet ticks');
      assert(events.some(event => event[2]) && events.some(event => !event[2]), 'seeded steps include hits and rests');
      return events;
    } finally {
      for (const node of processors) {
        node.port.close();
        node.disconnect();
      }
      attenuator?.disconnect();
      merger?.disconnect();
      tone.dispose();
    }
  }

  root.runFormantGenerativeRender = async function (engine) {
    const core = root.FormantCore;
    const modules = new Map(root.FORMANT_MODULES.map(module => [module.id, module]));
    const presets = new Map(root.FORMANT_PRESETS.map(preset => [preset.id, preset]));
    let renders = 0;
    function plan(patch) {
      const compiled = core.compilePatch(patch, 1);
      assert(compiled.valid, patch.id + ': ' + compiled.errors.join(' / '));
      return compiled.plan;
    }

    async function render(compiled, duration, notes) {
      const sampleRate = 24000;
      const pcm = await engine.render(compiled, {duration,sampleRate,notes});
      assert(pcm.sampleRate === sampleRate && pcm.length === Math.round(duration * sampleRate) &&
        pcm.numberOfChannels === 2, compiled.patchId + ' stereo PCM shape');
      renders++;
      return pcm;
    }

    // The refreshed factory recipes retain their M4 timing paths and add an M5 resonator.
    const revoiced = new Set(['quiet-architecture', 'clockwork-moss']);
    const playable = root.FORMANT_PRESETS.filter(preset => preset.patch.nodes.every(node =>
      Number(modules.get(node.moduleId).milestone.slice(1)) <= 4 ||
      (revoiced.has(preset.id) && node.moduleId === 'filter-comb')));
    assert(playable.map(preset => preset.id).sort().join() === playableIds.slice().sort().join(), 'M4 timing fixture availability');
    const original = {};
    for (const id of playableIds) {
      const compiled = plan(presets.get(id).patch);
      const pcm = await render(compiled, id === 'airlock' ? 3 : 12);
      const stats = summarize(pcm);
      assert(stats.peak > 1e-5 && stats.peak <= 1, id + ' audible bounded PCM: ' + stats.peak);
      original[id] = stats;
      if (id === 'airlock') {
        const at = Math.round(compiled.performance.trigger.timeSeconds * pcm.sampleRate);
        const onset = pcm.getChannelData(0).findIndex(sample => Math.abs(sample) > 1e-8);
        assert(onset >= at && onset <= at + Math.round(.035 * pcm.sampleRate), 'Airlock saved trigger frame ' + onset);
        stats.triggerFrame = at;
      }
    }

    const manualPatch = core.clone(presets.get('airlock').patch);
    delete manualPatch.performance.trigger;
    const manual = plan(manualPatch);
    const empty = summarize(await render(manual, .5));
    const notes = [
      {type:'note', frame:2049, pitch:60, velocity:.8, down:true, noteId:'replay'},
      {type:'note', frame:4097, pitch:60, velocity:0, down:false, noteId:'replay'},
    ];
    const replay = summarize(await render(manual, .5, notes));
    assert(empty.peak === 0 && replay.onsetFrame >= notes[0].frame && replay.onsetFrame < notes[1].frame &&
      replay.peak > 1e-5, 'recorded note frames drive real PCM');

    const macroPaths = {};
    for (const id of ['quiet-architecture','chance-garden','neon-afterglow','pulse-engine']) {
      const patch = presets.get(id).patch;
      const endpoints = [];
      let previous;
      for (const value of [0,.5,1]) {
        const edited = core.clone(patch);
        for (const macro of edited.macros) {
          assert(macro.targets.every(target => edited.nodes.some(node =>
            node.id === target.node && Object.hasOwn(node.params, target.param))), id + ' macro target existence');
          assert(core.commands.applyMacro(edited, macro.id, value), id + ' macro application');
        }
        const pcm = await render(plan(edited), id === 'chance-garden' ? 16 : 6);
        const stats = summarize(pcm);
        assert(stats.peak > 1e-5 && stats.peak <= 1, id + ' macro ' + value + ' bounded audio');
        if (previous) assert(difference(previous, pcm) > 1e-5, id + ' macro ' + value + ' produces a different take');
        previous = pcm;
        endpoints.push({value,...stats});
      }
      macroPaths[id] = endpoints;
    }

    const chance = presets.get('chance-garden').patch;
    const compiled = plan(chance);
    const first = await render(compiled, 12);
    const repeat = await render(compiled, 12);
    const changed = await render(plan({...chance, seed:chance.seed + 1}), 12);
    const sameSeedDelta = difference(first, repeat), otherSeedDelta = difference(first, changed);
    assert(sameSeedDelta <= 1e-7 && otherSeedDelta > 1e-5, 'generative PCM repeat/difference: ' + sameSeedDelta + '/' + otherSeedDelta);

    const events = await captureEvents(4095);
    assert(JSON.stringify(events) === JSON.stringify(await captureEvents(4095)), 'same-seed 1,000 worklet frame/pitch/gate tuples');
    const differentEvents = await captureEvents(4096);
    assert(events.some((event, i) => event[2] !== differentEvents[i][2]), 'changed-seed worklet hits');
    return {renders, original, macroPaths, replayOnsetFrame:replay.onsetFrame, sameSeedDelta, otherSeedDelta,
      eventCount:events.length, eventPrefix:events.slice(0,8), lastEvent:events.at(-1)};
  };
})(window);
