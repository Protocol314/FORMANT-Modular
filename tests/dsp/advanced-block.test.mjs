import assert from 'node:assert/strict';
import test from 'node:test';
import { createAdvancedBlock } from '../../js/dsp/advanced-block.mjs';

function feedbackBlock(sampleRate, level2 = .5, feedback = 0) {
  return createAdvancedBlock({revision:3, records:[
    {moduleId:'delay-mod', params:{time:.005, depth:0, rate:.15, wet:1, feedback},
      delayed:true, audio:[{source:1}], controls:[]},
    {moduleId:'mixer', params:{level1:1, level2, master:1},
      audio:[{index:0, level:'level1'}, {source:0, level:'level2'}], controls:[]},
  ]}, sampleRate);
}

test('reads sample-delayed feedback before mixing and writes it before the next frame', () => {
  const block = feedbackBlock(8000);
  const length = 448;
  const left = new Float32Array(length), right = left.slice();
  const mixL = left.slice(), mixR = left.slice(), delayL = left.slice(), delayR = left.slice();
  left[5] = .5;
  right[71] = -.25;
  const run = Float32Array.of(1);
  assert.equal(block.receive({type:'parameter', node:0, name:'wet', value:.8, frame:80, revision:3}), false);
  assert.equal(block.receive({type:'parameter', node:1, name:'level2', value:0, frame:90, revision:2}), false);
  for (let edit = 0; edit < 130; edit++) {
    assert.equal(block.receive({type:'parameter', node:1, name:'level2', value:.5, frame:120, revision:3}), true);
  }
  assert.equal(block.receive({type:'parameter', node:1, name:'level2', value:.25, frame:120, revision:3}), true);
  let frame = 0;
  for (const size of [64, 128, 256]) {
    const slice = (a,b) => [a.subarray(frame, frame + size), b.subarray(frame, frame + size)];
    block.processBlock([slice(left,right)], [slice(delayL,delayR), slice(mixL,mixR)], {run}, frame);
    frame += size;
  }
  assert.equal(mixL[5], .5);
  assert.equal(mixL[45], .25);
  assert.equal(mixL[85], .125);
  assert.equal(mixL[125], .03125);
  assert.equal(delayL[125], .125);
  assert.equal(mixR[111], -.125);
  assert.equal(mixR[151], -.03125);
  assert.equal(mixR[45], 0);
  assert.equal(mixL[111], 0);
});

test('holds state across stopped processing and processes the original tail on resume', () => {
  const block = feedbackBlock(8000);
  const input = new Float32Array(128);
  input[0] = .5;
  const outputs = Array.from({length:2}, () => [new Float32Array(128), new Float32Array(128)]);
  const run = Float32Array.from({length:128}, (_,i) => i < 20 || i >= 100 ? 1 : 0);
  block.processBlock([[input]], outputs, {run}, 0);
  assert.ok(outputs[1][0].subarray(20,120).every(value => value === 0));
  assert.equal(outputs[1][0][120], .25);
  assert.equal(block.receive({type:'dispose', revision:3}), true);
  assert.equal(block.processBlock([], outputs, {run}, 128), false);
});

test('limits a maximum-gain external feedback island for ten minutes at 48 kHz',
  {skip:process.env.FORMANT_LONG_DSP !== '1'}, () => {
    const block = feedbackBlock(48000, 1.5, .9);
    const length = 480, run = Float32Array.of(1);
    const inputL = new Float32Array(length).fill(.99), inputR = new Float32Array(length);
    const outputs = Array.from({length:2}, () => [new Float32Array(length), new Float32Array(length)]);
    let peak = 0;
    for (let start = 0; start < 48000 * 600; start += length) {
      block.processBlock([[inputL,inputR]], outputs, {run}, start);
      for (let frame = 0; frame < length; frame++) {
        assert.equal(outputs[1][1][frame], 0);
        peak = Math.max(peak, Math.abs(outputs[1][0][frame]));
      }
    }
    assert.ok(peak > 10 && peak < 16.01, peak);
  });
