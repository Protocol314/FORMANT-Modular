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
    id, name:id, type:'rack', patch,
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

function wav() {
  const bytes = Buffer.alloc(44 + 96);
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
  bytes.writeUInt32LE(96, 40);
  return bytes;
}

test('the project carries and validates actual embedded audio bytes on reopen', async () => {
  const source = score(), bytes = wav();
  const asset = await songs.assetFromFile(new File([bytes], 'Pulse.wav', {type:'application/octet-stream'}));
  assert.equal(asset.mime, 'audio/wav');
  assert.equal(asset.duration, .001);
  assert.deepEqual(Buffer.from(songs.assetBytes(asset)), bytes);
  source.assets.push(asset);
  source.tracks.push({id:'audio', name:'오디오', type:'audio', clips:[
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
