import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createContext, runInContext} from 'node:vm';
import test from 'node:test';

const context = createContext({TextEncoder, FormantSong:{MAX_AUDIO_BYTES:12 * 1024 ** 2}});
const recovery = new URL('../../js/music/song-recovery.js', import.meta.url);
runInContext(readFileSync(recovery, 'utf8'), context, {filename:recovery.pathname});
const {bound, create} = context.FormantSongRecovery;

const wave = 'A'.repeat(16 * 1024 ** 2);
function snapshot(number, hash = 0) {
  return {number, assets:[{id:hash.toString(16).padStart(64, '0'), data:wave}]};
}

test('keeps the 20 nearest edit steps without charging repeated PCM per snapshot', () => {
  const done = Array.from({length:26}, (_, index) => snapshot(index));
  const current = snapshot(26);
  const retained = bound({done, current, undone:[]});
  assert.equal(retained.current, current);
  assert.deepEqual(retained.done, done.slice(6));
  const undone = [snapshot(28), snapshot(27)];
  const afterUndo = bound({done:done.slice(8), current, undone});
  assert.deepEqual(afterUndo.undone, undone);
  assert.equal(afterUndo.done.length, 18);
});

test('retains a contiguous branch within the unique-audio budget', () => {
  const done = Array.from({length:10}, (_, index) => snapshot(index, index));
  const current = snapshot(10, 10);
  const retained = bound({done, current, undone:[]});
  assert.equal(retained.current, current);
  assert.deepEqual(retained.done, done.slice(6));
});

test('a browser without IndexedDB reports recovery unavailable', async () => {
  await assert.rejects(create().read(), {name:'NotSupportedError'});
});
