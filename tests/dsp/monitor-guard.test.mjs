import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {runInNewContext} from 'node:vm';

const source = readFileSync(new URL('../../js/audio/compressor-processor.js', import.meta.url), 'utf8');
const ceiling = Float32Array.of(.6309573);

function guard(sampleRate) {
  let Guard;
  runInNewContext(source, {
    sampleRate,
    AudioWorkletProcessor:class { port = {}; },
    registerProcessor(name, type) { if (name === 'formant-monitor-guard') Guard = type; },
  });
  return new Guard();
}

function render(processor, left, right, blockSize) {
  const output = [new Float32Array(left.length), new Float32Array(left.length)];
  for (let frame = 0; frame < left.length; frame += blockSize) {
    const end = frame + blockSize;
    processor.process([[left.subarray(frame, end), right.subarray(frame, end)]],
      [output.map(channel => channel.subarray(frame, end))], {ceiling});
  }
  return output;
}

test('low-level signal is preserved with a five-millisecond delay across short and long worklet blocks', () => {
  for (const sampleRate of [44100, 48000, 96000]) {
    const pilot = guard(sampleRate);
    const quiet = Float32Array.from({length:4096}, (_, i) => .25 * Math.sin(i * .2));
    const right = Float32Array.from(quiet, value => -.6 * value);
    for (const frames of [64, 128, 255]) {
      pilot.reset();
      const output = render(pilot, quiet, right, frames);
      for (const [index, signal] of [quiet, right].entries()) {
        assert(output[index].subarray(0, pilot.lookahead).every(value => value === 0));
        assert.deepEqual(output[index].subarray(pilot.lookahead), signal.subarray(0, -pilot.lookahead));
      }
    }
  }
});

test('an isolated stereo overload has a smoothed gain attack and bounded peak', () => {
  const processor = guard(48000);
  const left = new Float32Array(960); left.fill(.25);
  const right = new Float32Array(left.length); right.fill(.1);
  const impulse = 480;
  right[impulse] = 30;
  const [l, r] = render(processor, left, right, 128);
  const peakAt = impulse + processor.lookahead;
  assert(Math.abs(r[peakAt] - ceiling[0]) < 1e-6);
  assert(l[peakAt] < .01);
  assert(Math.abs(l[peakAt - 80] / .25 - r[peakAt - 80] / .1) < 1e-7);
  for (let i = impulse + 1; i <= peakAt; i++) assert(Math.abs(l[i] - l[i - 1]) < .002);
});

test('a sustained overload gets one linked gain rather than clipped wave crests', () => {
  const processor = guard(48000);
  const left = Float32Array.from({length:4096}, (_, i) => 4 * Math.sin(i * Math.PI / 24));
  const right = Float32Array.from(left, value => .5 * value);
  const [l, r] = render(processor, left, right, 128);
  for (let i = 1000; i < l.length; i++) {
    const original = left[i - processor.lookahead];
    assert(Math.abs(l[i] - original * ceiling[0] / 4) < 1e-6);
    assert.equal(r[i], l[i] * .5);
  }
});

test('panic clears delayed audio and non-finite inputs remain silent', () => {
  const processor = guard(48000);
  const overload = new Float32Array(128).fill(20);
  render(processor, overload, overload, 128);
  processor.port.onmessage();
  const nonfinite = new Float32Array(512).fill(Infinity);
  assert(render(processor, nonfinite, nonfinite, 128).every(channel => channel.every(value => value === 0)));
});

test('the mixer tap measures isolated stereo peaks and holds transient overload on the audio clock', () => {
  let Meter;
  const reports = [];
  const clock = {
    currentFrame:0, sampleRate:48000,
    AudioWorkletProcessor:class { port = {postMessage:value => reports.push(Array.from(value))}; },
    registerProcessor(name, type) { if (name === 'formant-mixer-meter') Meter = type; },
  };
  runInNewContext(source, clock);
  const tap = new Meter({processorOptions:{busCount:3}});
  function block(inputs, length) {
    const silence = new Float32Array(length);
    tap.process(inputs, [[silence]]);
    assert(silence.every(sample => sample === 0));
    clock.currentFrame += length;
  }
  const left = Float32Array.of(-1.75,0), right = Float32Array.of(.125,0);
  block([[left,right],[],[Float32Array.of(-1),Float32Array.of(-.5)]], 47);
  assert.equal(reports.length, 0);
  block([[],[],[]], 2303);
  assert.equal(reports.length, 0);
  block([[],[],[]], 64);
  assert.deepEqual(reports.at(-1), [1.75,.125,1, 0,0,0, 1,.5,0]);
  block([[],[],[]], 2411);
  assert.deepEqual(reports.at(-1), [0,0,1, 0,0,0, 0,0,0]);
  clock.currentFrame = 72001;
  block([[],[],[]], 128);
  assert.deepEqual(reports.at(-1), [0,0,0, 0,0,0, 0,0,0]);
});
