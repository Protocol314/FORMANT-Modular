/* M7 measures the production dynamics adapters in fresh Web Audio contexts. */
window.measureFormantDynamics = async () => {
  const rate = 48000;
  const length = Math.round(1.4 * rate);

  async function render(moduleId, settings, signal) {
    const session = FormantAudioContexts.offline(length, rate);
    const {native, tone} = session;
    const node = FormantCore.createNode(moduleId, 'dynamics');
    Object.assign(node.params, settings);
    await FormantMixPreparation.prepare(native, {nodes:[node]});
    const adapter = FormantMixAdapters[moduleId](node, session);
    const source = native.createBufferSource();
    const input = native.createBuffer(2, length, rate);
    const left = input.getChannelData(0), right = input.getChannelData(1);
    for (let frame = 0; frame < length; frame++) {
      const amplitude = signal(frame / rate, frame);
      left[frame] = amplitude;
      right[frame] = -.5 * amplitude;
    }
    source.buffer = input;
    source.connect(adapter.inputs.in);
    adapter.outputs.out.connect(native.destination);
    source.start(0);
    try { return (await tone.render(false)).get(); }
    finally { source.disconnect(); adapter.dispose(); tone.dispose(); }
  }

  function rms(buffer, start, end) {
    const samples = buffer.getChannelData(0);
    let energy = 0;
    const from = Math.round(start * rate), to = Math.round(end * rate);
    for (let i = from; i < to; i++) energy += samples[i] ** 2;
    return Math.sqrt(energy / (to - from));
  }

  function probe(buffer, includePcm) {
    const left = buffer.getChannelData(0), right = buffer.getChannelData(1);
    let peak = 0, onset = -1, linkError = 0;
    const interleaved = includePcm && new Float32Array(2 * left.length);
    for (let i = 0; i < left.length; i++) {
      if (!Number.isFinite(left[i]) || !Number.isFinite(right[i])) throw new Error('Nonfinite dynamics output');
      if (onset < 0 && Math.abs(left[i]) > 1e-7) onset = i;
      peak = Math.max(peak, Math.abs(left[i]), Math.abs(right[i]));
      linkError = Math.max(linkError, Math.abs(.5 * left[i] + right[i]));
      if (includePcm) { interleaved[2 * i] = left[i]; interleaved[2 * i + 1] = right[i]; }
    }
    let pcm;
    if (includePcm) {
      const bytes = new Uint8Array(interleaved.buffer);
      let binary = '';
      for (let offset = 0; offset < bytes.length; offset += 8192) binary += String.fromCharCode(...bytes.subarray(offset, offset + 8192));
      pcm = btoa(binary);
    }
    return {peak, onset, linkError, pcm};
  }

  const step = time => Math.sin(time * Math.PI * 2 * 70) * (time > .1 && time < .55 ? .98 : .15);
  const reports = {};
  for (const [moduleId, limit, quietLimit] of [['limiter', -6, -12], ['compressor', -18, -30]]) {
    const baseline = {threshold:limit};
    if (moduleId === 'compressor') Object.assign(baseline, {ratio:8, attack:.005, knee:0});
    const fast = await render(moduleId, {...baseline, release:.02}, step);
    const slow = await render(moduleId, {...baseline, release:.8}, step);
    const reduced = await render(moduleId, {...baseline, release:.02, threshold:quietLimit}, step);
    const high = rms(fast, .30, .50), lower = rms(reduced, .30, .50);
    const fastRecovery = rms(fast, .65, .75), slowRecovery = rms(slow, .65, .75);
    if (!(high > lower * 1.2 && fastRecovery > slowRecovery * 1.1)) {
      throw new Error(`${moduleId}: threshold ${high}/${lower}, release ${fastRecovery}/${slowRecovery}`);
    }
    const impulse = await render(moduleId, baseline, (_, frame) => frame === 2400 ? .98 : 0);
    const result = probe(impulse, moduleId === 'limiter');
    if (result.onset < 2400 || result.onset >= 2800 || result.linkError > 1e-5) throw new Error(`${moduleId}: impulse latency or stereo link`);
    reports[moduleId] = {threshold:limit, high, lower, fastRecovery, slowRecovery, latencyFrames:result.onset - 2400, impulse:result};
  }
  for (const [name, hz, oscillator] of [['square', 440, Math.sign], ['sub', 55, value => value]]) {
    const result = await render('limiter', {threshold:-6, release:.1}, time => time > .05 && time < .5 ? oscillator(Math.sin(time * Math.PI * 2 * hz)) * .98 : 0);
    reports.limiter[name] = probe(result, true);
  }
  return reports;
};
