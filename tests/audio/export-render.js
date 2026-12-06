/* M6 browser fixtures use the public engine and real Worklets/Worker. */
(function (root) {
  'use strict';
  const core = root.FormantCore;
  const edge = (id, from, to, {port = 'in', kind = 'audio'} = {}) => ({id, kind, from:{node:from,port:'out'}, to:{node:to,port}});
  function patch(nodes, connections) {
    return {schemaVersion:core.VERSION, id:'m6-wave-test', name:'M6 Wave Test', presetId:null, bpm:80, key:'C', seed:42,
      nodes, connections, macros:[], performance:{renderSeconds:60, tailSeconds:1.25}};
  }
  function node(type, id, values) {
    const created = core.createNode(type, id);
    Object.assign(created.params, values);
    return created;
  }
  function assert(value, label) { if (!value) throw new Error('M6 export: ' + label); }
  function plan(patch) {
    const compiled = core.compilePatch(patch, 1);
    assert(compiled.valid, compiled.errors.join(' / '));
    return compiled.plan;
  }
  function peak(buffer, from, to) {
    let max = 0;
    for (let i = from; i < to; i++) max = Math.max(max, Math.abs(buffer[i]));
    return max;
  }

  root.formantExportPatch = () => patch([
    node('osc-sine','osc',{frequency:220,volume:-18}), node('delay','delay',{time:.3,feedback:.5,wet:.6}),
    node('pan','pan',{pan:-1}), node('output','master',{volume:0}),
  ], [edge('one','osc','delay'), edge('two','delay','pan'), edge('three','pan','master')]);

  root.runFormantExportChecks = async function (engine) {
    const p = patch([
      node('osc-sine','osc',{frequency:220,volume:-18}), node('vca','vca',{gain:1}),
      node('macro','macro',{value:1,smoothing:.01}), node('output','master',{volume:0}),
    ], [edge('signal','osc','vca'), edge('modulation','macro','vca',{port:'gain',kind:'cv'}), edge('out','vca','master')]);
    const compiled = plan(p);
    const sampleRate = 24000, frame = 3841;
    const canSuspend = typeof OfflineAudioContext.prototype.suspend === 'function';
    const capture = {version:1, plan:compiled, sampleRate, truncated:false, events:[
      {type:'parameter', nodeId:'macro', name:'value', value:0, frame},
    ]};
    const config = {compositionSeconds:.7, tailSeconds:.15, sampleRate, capture};
    const withoutPhase = await engine.render(compiled, config);
    const phase = {type:'parameter', nodeId:'osc', name:'phase', value:90, frame:1003};
    if (canSuspend) capture.events.push(phase);
    else {
      let rejected = false;
      try { await engine.render(compiled, {...config, capture:{...capture, events:[...capture.events, phase]}}); }
      catch (error) { rejected = error.message.includes('재현할 수 없습니다'); }
      assert(rejected, 'browser with no native suspend explicitly rejects a timed waveform change');
    }
    const pcm = await engine.render(compiled, config);
    const again = await engine.render(compiled, config);
    const raw = pcm.getChannelData(0);
    assert(pcm.length === 20400 && peak(raw, 100, frame) > .1, 'scheduled render shape/initial gain');
    assert(peak(raw, sampleRate * .35, sampleRate * .65) < 1e-5, 'recorded a-rate macro edit changes output');
    const compare = again.getChannelData(0);
    let repeatDelta = 0;
    for (let i = 0; i < raw.length; i++) repeatDelta = Math.max(repeatDelta, Math.abs(raw[i] - compare[i]));
    assert(repeatDelta <= 1e-6, `recorded replay ${repeatDelta}`);
    assert(raw.at(-1) === 0, 'end fade');
    if (canSuspend) {
      const original = withoutPhase.getChannelData(0);
      let phaseDelta = 0;
      for (let i = 1800; i < 2200; i++) phaseDelta = Math.max(phaseDelta, Math.abs(raw[i] - original[i]));
      assert(phaseDelta > .05, `phase checkpoint changes PCM (${phaseDelta})`);
    }

    const cancel = new AbortController();
    let canceled = false;
    try {
      await engine.render(compiled, {compositionSeconds:5, tailSeconds:.5, sampleRate, signal:cancel.signal,
        onProgress:fraction => {
          if (fraction === null) setTimeout(() => cancel.abort(), 0);
          else if (fraction > 0) cancel.abort();
        }});
    } catch (error) { canceled = error.name === 'AbortError'; }
    assert(canceled, 'offline cancellation');
    let budgetRejected = false;
    try { await engine.render(compiled, {compositionSeconds:600, sampleRate:96000, format:'float32'}); }
    catch (error) { budgetRejected = error.message.includes('메모리'); }
    assert(budgetRejected, 'memory guard before context creation');

    const samples = [Float32Array.of(-.5,.125,.75,0), Float32Array.of(.25,-.875,-.125,0)];
    const encodings = [];
    for (const format of ['pcm16','pcm24','float32']) {
      const file = await root.FormantWav.encode(samples, sampleRate, format);
      encodings.push({format, mime:file.type, bytes:[...new Uint8Array(await file.arrayBuffer())]});
    }
    return {repeatDelta, canceled, budgetRejected, canSuspend, encodings};
  };
})(window);
