/* Keep instrumentation in the test page. Observe the real post-monitor bus. */
(() => {
  let monitorOutput, observedContext;
  window.AudioWorkletNode = class extends window.AudioWorkletNode {
    constructor(context, name, options) {
      super(context, name, options);
      if (name === 'formant-monitor-guard') monitorOutput = this;
    }
  };

  window.qaLongPatch = () => {
    const patch = structuredClone(FORMANT_PRESETS.find(preset => preset.id === 'orbital-bloom').patch);
    patch.id = 'm7-orbital-grains';
    patch.name = 'M7 Orbital Grains';
    patch.presetId = null;
    const grain = FormantCore.createNode('granular', 'long-grains');
    Object.assign(grain.params, {density:24, grainSize:.25, wet:.35});
    grain.state = {sourceMode:'live', bufferSeconds:4};
    patch.nodes.push(grain);
    const edge = patch.connections.find(connection => connection.id === 'c10');
    const target = edge.to;
    edge.to = {node:grain.id, port:'in'};
    patch.connections.push({id:'c14', from:{node:grain.id, port:'out'}, to:target, kind:'audio'});
    return patch;
  };

  window.qaOutputContext = () => monitorOutput?.context;

  window.qaObserve = async () => {
    const source = monitorOutput;
    if (!source) throw new Error('Live monitor guard was not found');
    const context = source.context;
    observedContext = context;
    await context.audioWorklet.addModule('tests/performance/observe-output.js');
    const node = new AudioWorkletNode(context, 'formant-qa-output-observer',
      {numberOfInputs:1, numberOfOutputs:1, outputChannelCount:[1]});
    node.port.onmessage = ({data}) => { window.qaOutputStats = data; };
    node.onprocessorerror = () => { window.qaMonitorError = true; };
    source.connect(node);
    node.connect(context.destination);
  };

  window.qaSnapshot = () => {
    const context = Tone.getContext().rawContext;
    const endpoint = observedContext ?? monitorOutput?.context;
    return {time:context.currentTime, state:context.state, sampleRate:context.sampleRate,
      baseLatency:context.baseLatency, outputLatency:endpoint?.outputLatency ?? null,
      playback:endpoint?.playbackStats?.toJSON() ?? null,
      graph:qaEngine.diagnostics(), signal:qaEngine.measureOutput(), monitor:window.qaOutputStats,
      monitorError:Boolean(window.qaMonitorError)};
  };

  window.qaOfflineProfiles = async (engine) => {
    const results = [];
    const patch = window.qaLongPatch();
    const original = patch.nodes.find(node => node.id === 'n02');
    const ladder = FormantCore.createNode('filter-ladder', original.id, original.x, original.y);
    patch.nodes[patch.nodes.indexOf(original)] = ladder;
    for (const sampleRate of [32000, 44100, 48000, 96000]) {
      for (const quality of ['standard', 'high']) {
        ladder.params.quality = quality;
        const compiled = FormantCore.compilePatch(patch);
        if (!compiled.valid) throw new Error(compiled.errors.join(' / '));
        const milliseconds = [];
        let peak = 0;
        for (let attempt = 0; attempt < 3; attempt++) {
          const before = performance.now();
          const pcm = await engine.render(compiled.plan, {duration:2, sampleRate});
          milliseconds.push(performance.now() - before);
          if (pcm.length !== sampleRate * 2 || pcm.numberOfChannels !== 2) throw new Error('Performance render shape');
          for (let channel = 0; channel < pcm.numberOfChannels; channel++) {
            for (const value of pcm.getChannelData(channel)) {
              if (!Number.isFinite(value)) throw new Error('Performance render produced a nonfinite sample');
              peak = Math.max(peak, Math.abs(value));
            }
          }
        }
        if (peak < 1e-4) throw new Error('Performance render is silent');
        results.push({sampleRate, quality, milliseconds, peak});
      }
    }
    return results;
  };
})();
