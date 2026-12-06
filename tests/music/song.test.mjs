import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createContext, runInContext } from 'node:vm';
import test from 'node:test';

const window = {crypto:globalThis.crypto, atob:globalThis.atob, btoa:globalThis.btoa};
const context = createContext({window, TextEncoder});
for (const file of [
  'js/modules-data.js', 'js/patch-schema-data.js', 'js/patch-schema.js', 'js/patch-state.js',
  'js/engine/graph-compiler.js', 'js/patch-core.js', 'js/assets/asset-store.js', 'js/music/song.js',
]) {
  runInContext(readFileSync(new URL('../../' + file, import.meta.url), 'utf8'), context, {filename:file});
}
const {FormantSong:songs} = window;
const snapshot = value => JSON.parse(JSON.stringify(value));

function score() {
  const song = songs.create();
  song.tempos.push({tick:16 * 4 * songs.PPQ, bpm:96});
  song.meters.push({bar:17, numerator:3, denominator:4});
  const patch = songs.createRack();
  song.tracks = ['bass', 'lead'].map((id, track) => ({
    id, name:id, type:'rack', patch, mix:songs.createTrackMix(),
    clips:[{id:id + '-notes', name:'노트', startTick:16 * 4 * songs.PPQ, lengthTicks:1440,
      notes:[{tick:0, durationTicks:480, pitch:48 + 12 * track, velocity:.8}]}],
  }));
  return song;
}

test('32 bars with a tempo and meter change share a reversible clock and independent patch plans', () => {
  const source = score();
  const plan = songs.compile(source);
  assert.equal(plan.barStarts.length, 33);
  assert.equal(plan.barStarts[16], 30720);
  assert.equal(plan.barStarts[17] - plan.barStarts[16], 1440);
  assert.equal(plan.lengthTicks, 53760);
  assert.equal(plan.tickToSeconds(30720), 32);
  assert.equal(plan.tickToSeconds(32160), 33.875);
  assert.equal(plan.duration, 62);
  for (const tick of [0, 15, 30719, 30720, 32160, 53760]) {
    assert.ok(Math.abs(plan.secondsToTick(plan.tickToSeconds(tick)) - tick) < 1e-8);
  }
  assert.notEqual(plan.tracks[0].patchPlan.nodes[0], plan.tracks[1].patchPlan.nodes[0]);
  assert.equal(plan.tracks[0].patchPlan.nodes[0].id, plan.tracks[1].patchPlan.nodes[0].id);
  assert.notEqual(plan.song.tracks[0].patch, source.tracks[0].patch);
  const restored = songs.compile(snapshot(plan.song));
  assert.deepEqual(snapshot(restored.song), snapshot(source));
});

test('song playback suppresses saved one-shot triggers while preserving the track patch JSON', () => {
  const source = score();
  source.tracks[0].patch.performance = {trigger:{kind:'note-on', pitch:60, velocity:1, timeSeconds:0}};
  const plan = songs.compile(source);
  assert.equal(plan.song.tracks[0].patch.performance.trigger.pitch, 60);
  assert.equal(plan.tracks[0].patchPlan.performance.trigger, undefined);
});

test('invalid edits are rejected without altering an existing arrangement', () => {
  for (const mutate of [
    song => { song.schemaVersion = '2.0.0'; },
    song => { song.meters[0].bar = 2; },
    song => { song.tempos[1].tick = 0; },
    song => { song.tempos[0].bpm = NaN; },
    song => { song.tracks[1].id = song.tracks[0].id; },
    song => { song.tracks[1].clips[0].id = song.tracks[0].clips[0].id; },
    song => { song.tracks[0].clips[0].notes[0].durationTicks = 1441; },
    song => { song.tracks[0].clips[0].startTick = 53760; },
    song => { song.tracks[0].patch.connections[0].from.port = 'broken'; },
    song => { song.tracks[0].clips[0].unexpected = true; },
  ]) {
    const valid = songs.compile(score()).song;
    const broken = snapshot(valid);
    mutate(broken);
    assert.throws(() => songs.compile(broken));
    assert.deepEqual(snapshot(songs.compile(valid).song), snapshot(valid));
  }
});

test('rack note capacity counts overlaps across clips and releases before touching notes', () => {
  const song = score();
  const track = song.tracks[0], [clip] = track.clips;
  const held = Array.from({length:128}, (_, pitch) => ({tick:0, durationTicks:480, pitch, velocity:1}));
  clip.notes = held;
  track.clips.push({...clip, id:'touch', startTick:clip.startTick + 480, notes:[held[0]]});
  assert.doesNotThrow(() => songs.compile(song));
  track.clips[1].startTick--;
  assert.throws(() => songs.compile(song), /128개/);
  track.clips[1].notes = [{...held[0], velocity:0}];
  assert.doesNotThrow(() => songs.compile(song));
});

function wav(frames = 48) {
  const bytes = Buffer.alloc(44 + 2 * frames);
  bytes.write('RIFF', 0);
  bytes.writeUInt32LE(bytes.length - 8, 4);
  bytes.write('WAVEfmt ', 8);
  bytes.writeUInt32LE(16, 16);
  bytes.writeUInt16LE(1, 20);
  bytes.writeUInt16LE(1, 22);
  bytes.writeUInt32LE(48000, 24);
  bytes.writeUInt32LE(96000, 28);
  bytes.writeUInt16LE(2, 32);
  bytes.writeUInt16LE(16, 34);
  bytes.write('data', 36);
  bytes.writeUInt32LE(2 * frames, 40);
  return bytes;
}

test('the project carries and validates actual embedded audio bytes on reopen', async () => {
  const source = score(), bytes = wav();
  const asset = await songs.assetFromFile(new File([bytes], 'Pulse.wav', {type:'application/octet-stream'}));
  assert.equal(asset.mime, 'audio/wav');
  assert.equal(asset.duration, .001);
  assert.deepEqual(Buffer.from(songs.assetBytes(asset)), bytes);
  source.assets.push(asset);
  source.tracks.push({id:'audio', name:'오디오', type:'audio', mix:songs.createTrackMix(), clips:[
    {id:'audio-clip', name:'클립', startTick:30720, lengthTicks:1440, assetId:asset.id, offsetSeconds:.0005},
  ]});
  const file = value => new File([JSON.stringify(value)], 'song.json');
  const restored = await songs.readProject(file(source));
  assert.deepEqual(snapshot(restored), snapshot(source));
  const changed = snapshot(source);
  changed.assets[0].id = changed.tracks[2].clips[0].assetId = '0'.repeat(64);
  await assert.rejects(() => songs.readProject(file(changed)), /해시/);
  const missing = snapshot(source);
  missing.assets = [];
  assert.throws(() => songs.compile(missing), /오디오 클립 원본/);
  const offset = snapshot(source);
  offset.tracks[2].clips[0].offsetSeconds = 5;
  assert.throws(() => songs.compile(offset), /오프셋/);
});

test('DAW2 and DAW3 files retain their content and playback level when migrating to the mixer', async () => {
  for (const version of ['1.0.0', '1.1.0']) {
    const source = score();
    source.schemaVersion = version;
    delete source.mix;
    source.tracks.forEach(track => { delete track.mix; });
    source.tracks.push({id:'silent', name:'빈 트랙', type:'audio', clips:[]});
    const automation = [{nodeId:'osc', paramId:'volume', points:[{tick:0,value:-18}]}];
    if (version === '1.1.0') source.tracks[0].automation = automation;
    const original = snapshot(source);
    const file = new File([JSON.stringify(source)], 'legacy.song.json');
    const migrated = await songs.readProject(file);
    const expectedMix = {...songs.createSongMix(), masterDb:-20 * Math.log10(2)};
    assert.deepEqual(snapshot(migrated), snapshot({...original, schemaVersion:'1.3.0', mix:expectedMix,
      tracks:original.tracks.map(track => ({...track, mix:songs.createTrackMix()}))}));
    assert.equal(migrated.tracks[0].patch.schemaVersion, '1.0.0');
    assert.deepEqual(snapshot(source), original);
    assert.deepEqual(snapshot(songs.compile(migrated).song), snapshot(migrated));
    assert.throws(() => songs.compile({...source, mix:songs.createSongMix()}), /버전/);
    source.tracks[0].mix = songs.createTrackMix();
    assert.throws(() => songs.compile(source), /트랙/);
    delete source.tracks[0].mix;
    source.tracks.length = 1;
    assert.equal(songs.compile(source).song.mix.masterDb, 0);
    if (version === '1.0.0') {
      source.tracks[0].automation = automation;
      assert.throws(() => songs.compile(source), /트랙/);
    }
  }
});

test('DAW5 files migrate with the same mixer values, rack graph, and embedded audio', async () => {
  const source = score();
  source.schemaVersion = '1.2.0';
  source.mix.masterDb = -7.25;
  source.tracks[1].mix.mute = true;
  source.tracks[0].automation = [{nodeId:'osc',paramId:'volume',points:[{tick:0,value:-24}]}];
  const asset = await songs.assetFromFile(new File([wav()], 'Legacy.wav'));
  source.assets.push(asset);
  source.tracks.push({id:'printed',name:'DAW5 테이크',type:'audio',mix:songs.createTrackMix(),clips:[
    {id:'printed-clip', name:'랙 오디오', startTick:30720, lengthTicks:1440, assetId:asset.id},
  ]});
  const before = snapshot(source);
  const restored = await songs.readProject(new File([JSON.stringify(source)], 'daw5.song.json'));
  assert.deepEqual(snapshot(restored), {...before, schemaVersion:'1.3.0'});
  assert.deepEqual(snapshot(source), before);
  source.tracks[0].takeGroups = [];
  assert.throws(() => songs.compile(source), /트랙/);
});

test('retakes share a rack range and project round-trip preserves all options and the adopted take', async () => {
  const source = score();
  const range = {startTick:7680,lengthTicks:7680};
  const notes = source.tracks[0].clips[0].notes;
  for (let i = 0; i < 3; i++) {
    const asset = await songs.assetFromFile(new File([wav(48 + i)], 'Take ' + i + '.wav'));
    source.assets.push(asset);
    songs.addTake(source, 'bass', {...range,groupId:'bass-range-' + i,
      take:{id:'bass-take-' + i,name:'오디오 테이크 ' + i,type:'audio',assetId:asset.id}});
    songs.addTake(source, 'lead', {...range,groupId:'lead-range-' + i,
      take:{id:'lead-take-' + i,name:'노트 테이크 ' + i,type:'notes',notes}});
  }
  assert.equal(source.tracks.length, 2);
  assert.equal(source.tracks[0].takeGroups.length, 1);
  assert.equal(source.tracks[1].takeGroups.length, 1);
  assert.equal(source.tracks[0].takeGroups[0].takes.length, 3);
  assert.equal(source.tracks[1].takeGroups[0].takes.length, 3);
  assert.equal(source.tracks[0].takeGroups[0].activeTakeId, null);
  assert.notEqual(source.tracks[1].takeGroups[0].takes[0].notes[0], notes[0]);
  songs.selectTake(source, 'bass', 'bass-range-0', 'bass-take-1');
  songs.selectTake(source, 'lead', 'lead-range-0', 'lead-take-2');
  const before = snapshot(source);

  const compiled = songs.compile(source);
  assert.deepEqual(snapshot(compiled.tracks.map(track => track.takeGroups)), before.tracks.map(track => track.takeGroups));
  assert.deepEqual(snapshot(compiled.tracks[0].clips), before.tracks[0].clips);
  assert.deepEqual([...songs.referencedAssetIds(compiled.song)], before.assets.map(asset => asset.id));
  const restore = input => songs.readProject(new File([JSON.stringify(input)], 'takes.song.json'));
  assert.deepEqual(snapshot(await restore(compiled.song)), before);

  const corrupted = snapshot(source);
  corrupted.assets[0].data = wav(48).fill(1,44).toString('base64');
  await assert.rejects(() => restore(corrupted), /해시/);
  songs.selectTake(source, 'bass', 'bass-range-0', null);
  assert.equal(songs.compile(source).song.tracks[0].takeGroups[0].activeTakeId, null);
  assert.deepEqual(snapshot(source.assets), before.assets);
});

test('take validation rejects overlapping ranges, malformed groups, and invalid adoption before mutation', () => {
  const source = score(), track = source.tracks[0];
  const range = {startTick:7680,lengthTicks:7680};
  const take = {id:'original-take', name:'노트 테이크', type:'notes', notes:track.clips[0].notes};
  const group = songs.addTake(source,'bass',{...range,groupId:'original-range',take});
  assert.equal(songs.checkTakeRange(source,'bass',range),group);
  assert.equal(songs.checkTakeRange(source,'bass',{startTick:15360,lengthTicks:7680}),undefined);
  const before = snapshot(source);
  assert.throws(() => songs.checkTakeRange(source,'bass',{...range,startTick:7800}), /겹칩니다/);
  assert.throws(() => songs.addTake(source,'bass',{...range,groupId:'another',take}), /테이크/);
  assert.throws(() => songs.selectTake(source,'bass',group.id,'absent'), /채택/);
  assert.deepEqual(snapshot(source),before);

  for (const edit of [
    song => { song.tracks[0].takeGroups[0].activeTakeId = 'missing'; },
    song => { song.tracks[0].takeGroups[0].takes[0].notes[0].tick = range.lengthTicks; },
    song => { song.tracks[0].takeGroups[0].takes.push({...take}); },
    song => { song.tracks[0].takeGroups[0].lengthTicks = 479; },
    song => { song.tracks[0].takeGroups[0].takes = []; },
    song => { song.tracks[1].takeGroups = [{...group,takes:[{...take,id:'disjoint-id'}]}]; },
    song => { song.tracks[0].takeGroups.push({...group,id:'overlap-range',startTick:7800,takes:[{...take,id:'overlap-take'}]}); },
    song => { song.tracks[0].takeGroups[0].takes[0] = {id:'missing-wave',name:'오디오',type:'audio',assetId:'0'.repeat(64)}; },
    song => { song.tracks.push({id:'audio',name:'오디오',type:'audio',clips:[],takeGroups:[]}); },
  ]) {
    const malformed = snapshot(source);
    edit(malformed);
    assert.throws(() => songs.compile(malformed), /테이크|트랙|노트/);
  }
});

test('new tracks default to unity and explicit mixer settings survive a project round trip', async () => {
  const source = score();
  source.mix = {masterDb:-4, returnA:{enabled:false, gainDb:-8.5, decaySeconds:2.25}};
  source.tracks[0].mix = {gainDb:3, pan:-.45, mute:true, solo:true, sendA:.27, limiter:true, latencyMs:13.75};
  delete source.tracks[1].mix;
  const expectedTrackMix = {gainDb:0, pan:0, mute:false, solo:false, sendA:0, limiter:false, latencyMs:0};
  assert.deepEqual(snapshot(songs.create().mix), {masterDb:0, returnA:{enabled:true, gainDb:-12, decaySeconds:1.5}});
  const compiled = songs.compile(source);
  assert.deepEqual(snapshot(compiled.tracks[0].mix), source.tracks[0].mix);
  assert.deepEqual(snapshot(compiled.tracks[1].mix), expectedTrackMix);
  assert.equal(source.tracks[1].mix, undefined);
  const reopened = await songs.readProject(new File([JSON.stringify(compiled.song)], 'mixed.song.json'));
  assert.deepEqual(snapshot(reopened.mix), source.mix);
  assert.deepEqual(snapshot(reopened), snapshot(compiled.song));
});

test('mixer validation rejects unknown keys, wrong types and values outside their bounds', () => {
  const sample = songs.compile(score()).song;
  for (const mutate of [
    song => { delete song.mix; },
    song => { song.mix.masterDb = -60.01; },
    song => { song.mix.returnA.gainDb = 12.01; },
    song => { song.mix.returnA.enabled = 0; },
    song => { song.mix.returnA.decaySeconds = 8.01; },
    song => { song.mix.returnA.unexpected = true; },
    song => { song.tracks[0].mix.gainDb = Infinity; },
    song => { song.tracks[0].mix.pan = -1.01; },
    song => { song.tracks[0].mix.mute = 'false'; },
    song => { delete song.tracks[0].mix.solo; },
    song => { song.tracks[0].mix.sendA = 1.01; },
    song => { song.tracks[0].mix.limiter = null; },
    song => { song.tracks[0].mix.latencyMs = 250.01; },
    song => { song.tracks[0].mix.unexpected = true; },
  ]) {
    const malformed = snapshot(sample);
    mutate(malformed);
    assert.throws(() => songs.compile(malformed), /버전|믹서|리턴/);
  }
  assert.doesNotThrow(() => {
    const {mix, tracks} = snapshot(sample);
    mix.masterDb = -60;
    Object.assign(mix.returnA, {gainDb:12, decaySeconds:.1});
    Object.assign(tracks[0].mix, {gainDb:12, pan:1, sendA:1, latencyMs:250});
    songs.compile({...sample, mix, tracks});
  });
});

test('rack automation retains step points across migration round trips and enforces its target', () => {
  const source = score(), track = source.tracks[0];
  assert.equal(songs.automationTargets(track.patch).some(target => target.nodeId === 'osc' && target.paramId === 'frequency'), false);
  assert.equal(songs.automationTargets(track.patch).some(target => target.nodeId === 'osc' && target.paramId === 'volume'), true);
  track.automation = [{nodeId:'osc', paramId:'volume', points:[{tick:0,value:-24},{tick:30720,value:-12}]}];
  const plan = songs.compile(source);
  assert.deepEqual(snapshot(plan.tracks[0].automation), track.automation);
  assert.deepEqual(snapshot(songs.compile(snapshot(plan.song)).song), snapshot(source));
  for (const mutate of [
    edit => { edit[0].paramId = 'frequency'; },
    edit => { edit[0].nodeId = 'missing'; },
    edit => { edit[0].points[0].value = 100; },
    edit => { edit[0].points[1].tick = 0; },
    edit => { edit[0].points[1].tick = 53760; },
    edit => { edit.push(snapshot(edit[0])); },
  ]) {
    const invalid = snapshot(source);
    mutate(invalid.tracks[0].automation);
    assert.throws(() => songs.compile(invalid), /오토메이션/);
  }
});

test('splitting notes preserves held lengths and repeating makes independent adjacent clips', () => {
  const source = score(), track = source.tracks[0], clip = track.clips[0];
  const recording = [
    {tick:120, durationTicks:700, pitch:57, velocity:.8},
    {tick:520, durationTicks:120, pitch:60, velocity:.6},
  ];
  clip.notes = recording;
  const migrated = songs.splitClip(source, track.id, clip.id, clip.startTick + 480, 'split');
  assert.deepEqual(snapshot(track.clips[0].notes), [{...recording[0],durationTicks:360}]);
  assert.deepEqual(snapshot(migrated.notes), [
    {...recording[0],tick:0,durationTicks:340}, {...recording[1],tick:40},
  ]);
  let sequence = 0;
  const repeated = songs.repeatClip(source, track.id, migrated.id, 2, () => 'repeat-' + ++sequence);
  assert.deepEqual(snapshot(repeated.map(item => item.startTick)), [32160, 33120]);
  assert.deepEqual(snapshot(repeated[0].notes), snapshot(migrated.notes));
  assert.notEqual(repeated[0].notes[0], migrated.notes[0]);
  assert.doesNotThrow(() => songs.compile(source));
  const original = snapshot(source);
  assert.throws(() => songs.repeatClip(source, track.id, migrated.id, 2, () => repeated[0].id), /ID/);
  assert.deepEqual(snapshot(source), original);
});

test('moving and copying clips between rack tracks preserves their content and identity rules', () => {
  const song = score(), [bass, lead] = song.tracks;
  const original = snapshot(lead.clips[0]);
  const target = {trackId:bass.id,startTick:32160};
  const before = snapshot(song);
  songs.checkClipPlacement(song, lead.id, original.id, {...target,copy:true});
  assert.deepEqual(snapshot(song), before);

  const copy = songs.placeClip(song, lead.id, original.id, {...target,copyId:'copied-lead'});
  assert.deepEqual(snapshot(copy), {...original,id:'copied-lead',startTick:target.startTick});
  assert.deepEqual(snapshot(lead.clips[0]), original);
  assert.notEqual(copy.notes[0], lead.clips[0].notes[0]);

  const moved = songs.placeClip(song, lead.id, original.id, target);
  assert.deepEqual(snapshot(moved), {...original,startTick:target.startTick});
  assert.equal(lead.clips.length, 0);
  assert.equal(bass.clips.at(-1), moved);
  const nudged = songs.placeClip(song, bass.id, moved.id, {...target,startTick:target.startTick + songs.PPQ / 4});
  assert.equal(nudged.startTick - moved.startTick, 120);
  assert.equal(bass.clips.length, 3);
  assert.doesNotThrow(() => songs.compile(song));
});

test('clip placement rejects incompatible lanes, invalid positions, duplicate IDs and capacity overruns atomically', () => {
  const song = score(), [bass, lead] = song.tracks;
  song.tracks.push({id:'audio', name:'Audio', type:'audio', clips:[]});
  const clipId = lead.clips[0].id;
  for (const destination of [
    {trackId:'audio',startTick:0}, {trackId:'missing',startTick:0},
    {trackId:bass.id,startTick:-1}, {trackId:bass.id,startTick:52321},
    {trackId:bass.id,startTick:0,copyId:bass.clips[0].id},
  ]) {
    const before = snapshot(song);
    assert.throws(() => songs.placeClip(song, lead.id, clipId, destination));
    assert.deepEqual(snapshot(song), before);
  }

  const first = bass.clips[0];
  const full = [
    {clips:Array.from({length:96}, (_, i) => ({...first,id:`full-${i}`,notes:[]})), failure:/클립 수/},
    {clips:[{...first,lengthTicks:2048,notes:Array.from({length:2048}, (_, tick) =>
      ({tick,durationTicks:1,pitch:60,velocity:1}))}], failure:/2,048개/},
    {clips:[{...first,notes:Array.from({length:128}, (_, pitch) =>
      ({tick:0,durationTicks:480,pitch,velocity:1}))}], failure:/128개/},
  ];
  for (const {clips,failure} of full) {
    bass.clips = clips;
    assert.doesNotThrow(() => songs.compile(song));
    const destination = {trackId:bass.id,startTick:first.startTick};
    const before = snapshot(song);
    assert.throws(() => songs.checkClipPlacement(song, lead.id, clipId, {...destination,copy:true}), failure);
    assert.throws(() => songs.placeClip(song, lead.id, clipId, destination), failure);
    assert.deepEqual(snapshot(song), before);
  }
});

test('audio clip placement keeps the WAV reference, source offset and independent fades', async () => {
  const song = score();
  const source = {id:'source',name:'Source',type:'audio',clips:[]};
  const target = {id:'target',name:'Target',type:'audio',clips:[]};
  const asset = await songs.assetFromFile(new File([wav(48000)], 'Source.wav'));
  source.clips.push({id:'wav', name:'WAV', startTick:30720, lengthTicks:480, assetId:asset.id, offsetSeconds:.125});
  song.tracks.push(source, target);
  song.assets.push(asset);
  songs.setClipFades(song, source.id, 'wav', 120, 60);
  const before = snapshot(song);
  const copy = songs.placeClip(song, source.id, 'wav', {trackId:target.id,startTick:31200,copyId:'wav-copy'});
  const moved = songs.placeClip(song, source.id, 'wav', {trackId:target.id,startTick:31680});
  assert.equal(source.clips.length, 0);
  assert.deepEqual(snapshot(song.assets), before.assets);
  for (const clip of [copy,moved]) {
    const expected = {...before.tracks[2].clips[0],id:clip.id,startTick:clip.startTick};
    assert.deepEqual(snapshot(clip), expected);
  }
  assert.notEqual(copy.gainEnvelope[0], moved.gainEnvelope[0]);
  assert.doesNotThrow(() => songs.compile(song));
});

test('quantizing a selection uses clip-local sixteenths and preserves note values and lengths', () => {
  const source = score(), track = source.tracks[0], clip = track.clips[0];
  const notes = [
    {tick:59, durationTicks:97, pitch:57, velocity:.8},
    {tick:66, durationTicks:111, pitch:60, velocity:.6},
    {tick:181, durationTicks:120, pitch:64, velocity:.75},
    {tick:1351, durationTicks:89, pitch:69, velocity:.9},
  ];
  clip.notes = snapshot(notes);
  songs.quantizeNotes(source, track.id, clip.id, [0, 1, 3]);
  assert.deepEqual(snapshot(clip.notes), [0,120,181,1320].map((tick, index) => ({...notes[index],tick})));
  const original = snapshot(source);
  assert.throws(() => songs.quantizeNotes(source, track.id, clip.id, [0,4]), /양자화/);
  assert.deepEqual(snapshot(source), original);
  assert.doesNotThrow(() => songs.compile(source));
});

test('audio split preserves source offset and fades between tempo changes', async () => {
  const source = score();
  const asset = await songs.assetFromFile(new File([wav(144000)], 'Three seconds.wav'));
  const audio = {id:'audio',name:'오디오',type:'audio',clips:[
    {id:'audio-clip',name:'클립',startTick:30240,lengthTicks:1920,assetId:asset.id,offsetSeconds:.125},
  ]};
  source.assets.push(asset);
  source.tracks.push(audio);
  const original = songs.setClipFades(source, audio.id, audio.clips[0].id, 1440, 240);
  assert.deepEqual(snapshot(original.gainEnvelope), [
    {tick:0,gain:0},{tick:1440,gain:1},{tick:1680,gain:1},{tick:1920,gain:0},
  ]);
  const split = songs.splitClip(source, audio.id, original.id, 30960, 'clip-right');
  assert.equal(split.offsetSeconds, .9375);
  assert.equal(audio.clips[0].gainEnvelope.at(-1).gain, .5);
  assert.equal(split.gainEnvelope[0].gain, .5);
  for (const tick of [0, 117, 480, 719, 720, 850, 1440, 1919, 1920]) {
    const [clip, offset] = tick < 720 ? [audio.clips[0], 0] : [split, 720];
    assert.ok(Math.abs(songs.gainAt(original.gainEnvelope, tick) - songs.gainAt(clip.gainEnvelope, tick - offset)) < 1e-12);
  }
  songs.resizeClip(source, audio.id, split.id, 600);
  assert.equal(split.gainEnvelope.at(-1).tick, 600);
  assert.equal(split.gainEnvelope.at(-1).gain, 0);
  const saved = songs.compile(source).song;
  assert.deepEqual(snapshot(await songs.readProject(new File([JSON.stringify(saved)], 'audio.song.json'))), snapshot(saved));
  assert.throws(() => songs.setClipFades(source, audio.id, split.id, 400, 201), /페이드/);
  const invalid = snapshot(saved);
  invalid.tracks[2].clips[1].gainEnvelope.at(-1).gain = -1;
  assert.throws(() => songs.compile(invalid), /게인/);
  const padded = audio.clips[1];
  songs.resizeClip(source, audio.id, padded.id, 4000);
  const before = snapshot(source);
  assert.throws(() => songs.splitClip(source, audio.id, padded.id, padded.startTick + 3500, 'late'), /원본/);
  assert.deepEqual(snapshot(source), before);
});

test('waveform trim keeps the same source time and existing fade across a tempo change', async () => {
  const source = score();
  const asset = await songs.assetFromFile(new File([wav(144000)], 'Three seconds.wav'));
  source.assets.push(asset);
  const clip = {id:'audio-clip',name:'클립',startTick:30240,lengthTicks:1920,assetId:asset.id,offsetSeconds:.125};
  const next = {...clip,id:'next',startTick:32160};
  const audio = {id:'audio',name:'오디오',type:'audio',clips:[clip,next]};
  source.tracks.push(audio);
  songs.setClipFades(source, audio.id, clip.id, 1440, 240);
  const before = snapshot(source);
  const originalEnvelope = before.tracks.at(-1).clips[0].gainEnvelope;
  const originalClock = songs.compile(source);
  const trimmed = songs.trimAudioClip(source, audio.id, clip.id, 720, 1776);
  assert.deepEqual([trimmed.startTick,trimmed.lengthTicks,trimmed.offsetSeconds], [30960,1056,.9375]);
  assert.equal(trimmed.assetId, asset.id);
  assert.deepEqual(snapshot(source.assets), before.assets);
  assert.deepEqual(snapshot(audio.clips[1]), before.tracks.at(-1).clips[1]);
  const compiled = songs.compile(source);
  const sourceOrigin = (clock, item) => clock.tickToSeconds(item.startTick) - item.offsetSeconds;
  assert.equal(sourceOrigin(originalClock, before.tracks.at(-1).clips[0]), sourceOrigin(compiled, trimmed));
  for (const tick of [720, 851, 1440, 1680, 1776]) {
    assert.ok(Math.abs(songs.gainAt(originalEnvelope, tick) - songs.gainAt(trimmed.gainEnvelope, tick - 720)) < 1e-12);
  }
  const after = snapshot(source);
  assert.throws(() => songs.trimAudioClip(source, audio.id, clip.id, 50, 50), /범위/);
  assert.deepEqual(snapshot(source), after);
  const reopened = await songs.readProject(new File([JSON.stringify(compiled.song)], 'trimmed.song.json'));
  assert.deepEqual(snapshot(reopened), snapshot(compiled.song));
});

test('metadata plus encoded audio fits the reopen limit in UTF-8 bytes', () => {
  const song = songs.create();
  const data = 'A'.repeat(songs.MAX_AUDIO_BYTES * 4 / 3);
  song.assets = ['0', '1'].map(value => ({id:value.repeat(64), mime:'audio/wav', name:'클립', duration:1, data}));
  const patch = songs.createRack();
  const text = '한'.repeat(2048);
  patch.assets = Array.from({length:64}, (_, index) => ({id:'asset-' + index, name:text, license:text, required:false}));
  const tracks = Array.from({length:8}, (_, index) => ({id:'track-' + index, name:'랙', type:'rack', patch, clips:[]}));
  song.tracks = tracks.slice(0, 4);
  assert.doesNotThrow(() => songs.compile(song));
  song.tracks = tracks;
  assert.throws(() => songs.compile(song), /36 MiB/);
});
