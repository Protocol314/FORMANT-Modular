import assert from 'node:assert/strict';
import test from 'node:test';
import { createControlBlock } from '../../js/dsp/control-block.mjs';

function block(moduleId, params, inputKinds, connected, outputCount = 1) {
  return createControlBlock({
    moduleId, params, inputKinds, connected, outputCount, revision: 3,
    numericNames: Object.keys(params).filter(key => typeof params[key] === 'number'),
  }, 48000);
}

for (const size of [64, 128, 256]) {
  test(`processes ${size} frames with scalar and per-frame AudioParams`, () => {
    const processor = block('offset', {value:.25}, ['cv'], [1]);
    const input = Float32Array.from({length:size}, () => .125);
    const parameters = {run:new Float32Array([1]), p0:new Float32Array([.25])};
    const out = new Float32Array(size);
    assert.equal(processor.processBlock([[input]], [[out]], parameters, 0), true);
    assert.ok(out.every(value => value === .375));
    const values = Float32Array.from({length:size}, (_, index) => index / size);
    const run = new Float32Array(size).fill(1, 1);
    processor.processBlock([[input]], [[out]], {run, p0:values}, size);
    assert.equal(out[0], 0);
    assert.equal(out[1], .125 + 1 / size);
    assert.equal(out.at(-1), .125 + (size - 1) / size);
  });
}

test('frame-stamped discrete edits reject stale revisions and persist across blocks', () => {
  const processor = block('switch', {default:'a', fade:0}, ['cv','cv','gate'], [1,1,0]);
  const event = {type:'parameter', name:'default', value:'b', frame:128};
  assert.equal(processor.receive({...event, revision:2}), false);
  assert.equal(processor.receive({...event, revision:3}), true);
  const render = firstFrame => {
    const out = new Float32Array(2);
    processor.processBlock(
      [[new Float32Array([.25,.25])], [new Float32Array([.75,.75])], []],
      [[out]], {run:new Float32Array([1]), p0:new Float32Array([0])}, firstFrame
    );
    return [...out];
  };
  assert.deepEqual(render(126), [.25,.25]);
  assert.deepEqual(render(128), [.75,.75]);
  assert.deepEqual(render(130), [.75,.75]);
  assert.equal(processor.receive({type:'dispose', revision:3}), true);
  assert.equal(processor.processBlock([], [], {}, 132), false);
});

test('empty channels and overflowing Float32 results produce safe silence', () => {
  const processor = block('multiply', {gain:1}, ['cv','cv'], [1,1]);
  const out = new Float32Array(2);
  processor.processBlock(
    [[new Float32Array([3e38, .5])], [new Float32Array([3e38, .5])]],
    [[out]], {run:new Float32Array([1]), p0:new Float32Array([1])}, 0
  );
  assert.deepEqual([...out], [0,.25]);
  processor.processBlock([[],[]], [[out]], {run:new Float32Array([1])}, 2);
  assert.deepEqual([...out], [0,0]);
});
