/* Browser acceptance fixtures. Generated signals have no external samples or dependencies. */
(function (root) {
  'use strict';

  function check(condition, label) {
    if (!condition) throw new Error('M6 샘플: ' + label);
  }

  function testWave() {
    const rate = 16000, frames = 32000;
    const bytes = new ArrayBuffer(44 + frames * 4);
    const view = new DataView(bytes);
    function tag(offset, text) {
      for (let i = 0; i < text.length; i++) view.setUint8(offset + i, text.charCodeAt(i));
    }
    tag(0, 'RIFF'); view.setUint32(4, bytes.byteLength - 8, true);
    tag(8, 'WAVE'); tag(12, 'fmt '); view.setUint32(16, 16, true);
    view.setUint16(20, 1, true); view.setUint16(22, 2, true);
    view.setUint32(24, rate, true); view.setUint32(28, rate * 4, true);
    view.setUint16(32, 4, true); view.setUint16(34, 16, true);
    tag(36, 'data'); view.setUint32(40, frames * 4, true);
    for (let frame = 0; frame < frames; frame++) {
      const early = frame < frames / 2;
      const left = (early ? .5 : .1) * Math.sin(2 * Math.PI * (early ? 200 : 730) * frame / rate);
      const right = (early ? .2 : .04) * Math.sin(2 * Math.PI * (early ? 310 : 570) * frame / rate);
      view.setInt16(44 + frame * 4, Math.round(left * 32767), true);
      view.setInt16(46 + frame * 4, Math.round(right * 32767), true);
    }
    return new File([bytes], 'formant-generated-fixture.wav', {type:'audio/wav'});
  }

  const core = root.FormantCore;
  const route = (id, from, out, to, input, kind) => ({id, from:{node:from, port:out}, to:{node:to, port:input}, kind});

  function testPatch(id, nodes, connections, asset) {
    return {schemaVersion:'1.0.0', id, name:id, presetId:null, bpm:120, seed:191, nodes, connections,
      macros:[], assets:[asset], key:'C major'};
  }

  function stats(buffer) {
    let peak = 0, sum = 0;
    for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
      const samples = buffer.getChannelData(channel);
      for (let frame = 0; frame < samples.length; frame++) {
        const value = samples[frame];
        if (!Number.isFinite(value)) throw new Error('M6 PCM에 비유한 값이 있습니다.');
        peak = Math.max(peak, Math.abs(value));
        sum += value ** 2;
      }
    }
    return {peak, rms:Math.sqrt(sum / (buffer.length * buffer.numberOfChannels))};
  }

  function analyze(buffer, channel, seconds, endSeconds) {
    const samples = buffer.getChannelData(channel), rate = buffer.sampleRate;
    const start = Math.round(seconds * rate), end = Math.round(endSeconds * rate);
    let rising = 0, sum = 0;
    for (let i = start; i < end; i++) {
      if (samples[i] > 0 && samples[i - 1] <= 0) rising++;
      sum += samples[i] ** 2;
    }
    return {hz:rising / (endSeconds - seconds), rms:Math.sqrt(sum / (end - start))};
  }

  root.runFormantSampleRenders = async function (engine) {
    const metadata = await root.FormantAssets.ingest(testWave(), {
      origin:'테스트에서 합성한 신호', license:'프로젝트 테스트용', rootNote:60,
    });
    const asset = {id:'m6-browser-fixture', required:true, role:'테스트 샘플', ...metadata};
    const decoded = await root.FormantAssets.load(asset);
    check(/^[a-f0-9]{64}$/.test(asset.sha256), 'SHA-256');
    check(asset.channels === 2 && decoded.channels.length === 2 && decoded.sampleRate === asset.sampleRate, '디코드 채널·샘플레이트');
    check(Math.abs(asset.duration - 2) < .001, `디코드 길이 ${asset.duration}`);

    async function render(patch, duration = .7) {
      const compiled = core.compilePatch(patch, 1);
      check(compiled.valid, compiled.errors.join(' / '));
      const buffer = await engine.render(compiled.plan, {duration,sampleRate:16000});
      check(buffer.numberOfChannels === 2 && buffer.length === Math.round(duration * 16000), '렌더 채널·길이');
      return buffer;
    }

    const output = core.createNode('output','main');
    output.params.volume = 0;
    const sampler = core.createNode('sampler','sample');
    sampler.state = {assetRef:asset.id, rootNote:60};
    sampler.params.volume = 0;
    const noteInput = core.createNode('note-input','keys');
    const keyed = testPatch('keyed-test',[noteInput,sampler,output],[
      route('pitch','keys','pitch','sample','pitch','pitch'), route('gate','keys','gate','sample','gate','gate'),
      route('output','sample','out','main','in','audio'),
    ],asset);
    keyed.performance = {renderSeconds:1, trigger:{kind:'note-on', pitch:72, velocity:1, timeSeconds:.02, durationSeconds:.25}};
    const transposed = await render(keyed);
    const left = analyze(transposed, 0, .08, .45), right = analyze(transposed, 1, .08, .45);
    check(Math.abs(left.hz - 400) < 4 && Math.abs(right.hz - 620) < 4, `루트 노트·채널 순서 ${left.hz}/${right.hz}`);
    check(left.rms > .30 && right.rms > .10 && left.rms > right.rms * 2.3, '스테레오 채널 레벨');

    const gran = core.createNode('granular','cloud');
    gran.state = {assetRef:asset.id, sourceMode:'asset', seed:730};
    Object.assign(gran.params, {grainSize:.08, density:12, position:0, spread:0, wet:1});
    const cloud = testPatch('cloud-test',[gran,output],[route('output','cloud','out','main','in','audio')],asset);
    const near = await render(cloud);
    gran.params.position = 1;
    const far = await render(cloud), repeat = await render(cloud);
    const nearStats = stats(near), farStats = stats(far);
    check(nearStats.rms > farStats.rms * 4 && farStats.peak > .05, '그레인 위치');
    for (let channel = 0; channel < 2; channel++) {
      const original = far.getChannelData(channel), repeated = repeat.getChannelData(channel);
      for (let i = 0; i < original.length; i++) {
        if (original[i] !== repeated[i]) throw new Error('M6 그레인 PCM 재현 오차 ' + i);
      }
    }

    const presets = {};
    for (const id of ['memory-fragments','granular-coast','tape-postcard']) {
      const patch = core.clone(root.FORMANT_PRESETS.find(entry => entry.id === id).patch);
      patch.assets = [asset];
      patch.nodes.find(node => node.moduleId === 'sampler').state.assetRef = asset.id;
      const buffer = await render(patch, 6);
      const level = stats(buffer);
      check(level.peak > .0001 && level.peak < 1, `${id} 피크 ${level.peak}`);
      presets[id] = level;
    }
    return {asset, transposed:{left,right}, grainPosition:{near:nearStats,far:farStats,repeatError:0}, presets};
  };
})(window);
