import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { noteInput } from '../../js/dsp/kernels/note-input.mjs';

const defaults = {octave:0, priority:'last', legato:true};

function rig(params = {}) {
  const kernel = noteInput(48000);
  const values = {...defaults, ...params};
  const output = new Float64Array(3);
  return {
    kernel,
    values,
    on: (pitch, velocity, noteId) => kernel.command({type:'note', pitch, velocity, noteId, down:true}),
    off: (pitch, noteId) => kernel.command({type:'note', pitch, noteId, down:false}),
    sample() {
      kernel([], output, values, []);
      return Array.from(output);
    }
  };
}

test('a note-on is audible on its command sample and note-off holds pitch', () => {
  const input = rig({octave:1});
  assert.deepEqual(input.sample(), [72, 0, 0]);
  assert.equal(input.on(57.5, .625), true);
  assert.deepEqual(input.sample(), [69.5, 1, .625]);
  assert.equal(input.off(57.5), true);
  assert.deepEqual(input.sample(), [69.5, 0, 0]);
});

test('last priority is legato when returning to an earlier held note', () => {
  const input = rig();
  input.on(60, .5);
  input.on(72, .375);
  input.on(64, .75);
  assert.deepEqual(input.sample(), [64, 1, .75]);
  input.off(64);
  assert.deepEqual(input.sample(), [72, 1, .375]);
  input.off(72);
  assert.deepEqual(input.sample(), [60, 1, .5]);
});

test('low and high priority can retarget held notes without a note event', () => {
  const input = rig({priority:'low'});
  input.on(40, .375);
  input.on(64, .5);
  input.on(52, .625);
  assert.deepEqual(input.sample(), [40, 1, .375]);
  input.values.priority = 'high';
  assert.deepEqual(input.sample(), [64, 1, .5]);
  input.values.priority = 'last';
  assert.deepEqual(input.sample(), [52, 1, .625]);
});

test('non-legato changes use exactly one low sample before retriggering', () => {
  const input = rig({legato:false});
  input.on(60, .5);
  assert.deepEqual(input.sample(), [60, 1, .5]);
  input.on(62, .75);
  assert.deepEqual(input.sample(), [62, 0, .75]);
  assert.deepEqual(input.sample(), [62, 1, .75]);
  input.off(62);
  assert.deepEqual(input.sample(), [60, 0, .5]);
  assert.deepEqual(input.sample(), [60, 1, .5]);
});

test('separate identities for the same pitch can be released independently', () => {
  const input = rig({priority:'low'});
  input.on(60, .25, 'key:KeyA');
  input.on(60, .75, 'pointer:1');
  assert.deepEqual(input.sample(), [60, 1, .75]);
  assert.equal(input.off(60, 'pointer:2'), false);
  input.off(60, 'pointer:1');
  assert.deepEqual(input.sample(), [60, 1, .25]);
  input.off(60, 'key:KeyA');
  assert.deepEqual(input.sample(), [60, 0, 0]);
});

test('zero velocity and all-notes-off release notes, reset restores the default pitch', () => {
  const input = rig();
  input.on(50, .75);
  input.on(62, .5);
  assert.deepEqual(input.sample(), [62, 1, .5]);
  input.on(62, 0);
  assert.deepEqual(input.sample(), [50, 1, .75]);
  input.kernel.command({type:'all-notes-off'});
  assert.deepEqual(input.sample(), [50, 0, 0]);
  input.kernel.reset();
  assert.deepEqual(input.sample(), [60, 0, 0]);
});

test('malformed events fail silently and a full note buffer keeps existing voices', () => {
  const input = rig();
  assert.equal(input.on(Number.NaN, .75), false);
  assert.equal(input.on(128, .75), false);
  assert.equal(input.on(60, 1.1), false);
  assert.equal(input.on(60, .75, {}), false);
  for (let pitch = 0; pitch < 128; pitch++) assert.equal(input.on(pitch, .5), true);
  assert.equal(input.on(60, .75, 'overflow'), false);
  assert.deepEqual(input.sample(), [127, 1, .5]);
  input.off(127);
  assert.equal(input.on(60, .75, 'overflow'), true);
  assert.deepEqual(input.sample(), [60, 1, .75]);
});
