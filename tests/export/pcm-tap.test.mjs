import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../../js/audio/pcm-tap.js', import.meta.url), 'utf8');

function fixture(maxFrames, chunkFrames) {
  const messages = [];
  let Tap;
  class Processor {
    constructor() { this.port = {postMessage: (data, transfer = []) => messages.push(structuredClone(data, {transfer}))}; }
  }
  const vmScope = vm.createContext({AudioWorkletProcessor:Processor, ArrayBuffer, Float32Array, currentFrame:0,
    registerProcessor(name, constructor) {
      assert.equal(name, 'formant-pcm-tap');
      Tap = constructor;
    }});
  vm.runInContext(source, vmScope);
  const tap = new Tap({processorOptions:{maxFrames, chunkFrames}});
  return {messages, run(offset, length, start, end) {
    vmScope.currentFrame = offset;
    const l = Float32Array.from({length}, (_, i) => (i + offset) / 512);
    const r = Float32Array.from(l, value => -value);
    const capture = Float32Array.from({length}, (_, i) => Number(i + offset >= start && i + offset < end));
    const output = new Float32Array(length);
    const running = tap.process([[l,r]], [[output]], {capture});
    assert.ok(output.every(value => value === 0));
    return running;
  }};
}

test('PCM capture starts and stops at exact scheduled frames over unequal block lengths', () => {
  const tap = fixture(300, 32);
  assert.equal(tap.run(0, 64, 9, 209), true);
  assert.equal(tap.run(64, 128, 9, 209), true);
  assert.equal(tap.run(192, 71, 9, 209), false);
  const end = tap.messages.pop();
  assert.deepEqual({...end}, {kind:'end', frames:200, droppedFrames:0, startFrame:9, reason:null});
  assert.equal(tap.run(263, 42, 9, 209), false);
  assert.deepEqual(tap.messages.map(chunk => chunk.offset), [0,32,64,96,128,160,192]);
  const samples = tap.messages.flatMap(block => [...block.samples.slice(0, block.frames * 2)]);
  for (let frame = 0; frame < 200; frame++) {
    assert.equal(samples[2 * frame], (frame + 9) / 512);
    assert.equal(samples[2 * frame + 1], -(frame + 9) / 512);
  }
});

test('bounded pool reports dropped frames and stops exactly at the recording cap', () => {
  const tap = fixture(21, 2);
  assert.equal(tap.run(0, 32, 10, 100), false);
  const end = tap.messages.pop();
  assert.equal(tap.messages.length, 8);
  assert.equal(end.frames, 21);
  assert.equal(end.droppedFrames, 5);
  assert.equal(end.startFrame, 10);
  assert.equal(end.reason, 'limit');
});
