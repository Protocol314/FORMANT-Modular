import assert from 'node:assert/strict';
import { test } from 'node:test';
import { pitchKernels } from '../../js/dsp/kernels/advanced-pitch.mjs';

const sampleRate = 8000;
const pitchParams = { shift: 0, windowSize: .1, feedback: 0, wet: 1 };
const shimmerParams = { shift: 12, decay: 10, feedback: .25, wet: 1 };

function render(moduleId, params, seconds, source) {
  const length = Math.round(seconds * sampleRate);
  const processor = pitchKernels[moduleId](sampleRate, params);
  const left = new Float64Array(length), right = new Float64Array(length);
  for (let frame = 0; frame < length; frame++) {
    processor.process(source(frame), 0, params);
    left[frame] = processor.left;
    right[frame] = processor.right;
  }
  return {left, right};
}

function toneAmplitude(samples, frequency, from = .5, to = 1.5) {
  let real = 0, imaginary = 0;
  const step = 2 * Math.PI * frequency / sampleRate;
  const start = Math.round(from * sampleRate), end = Math.round(to * sampleRate);
  for (let frame = start; frame < end; frame++) {
    const value = samples[frame];
    real += value * Math.cos(step * frame);
    imaginary += value * Math.sin(step * frame);
  }
  return 2 * Math.hypot(real, imaginary) / (end - start);
}

function rms(samples, from, to) {
  const start = Math.round(from * sampleRate), end = Math.round(to * sampleRate);
  let squares = 0;
  for (let frame = start; frame < end; frame++) squares += samples[frame] ** 2;
  return Math.sqrt(squares / (end - start));
}

const sine = frame => .2 * Math.sin(2 * Math.PI * 200 * frame / sampleRate);
const impulse = frame => Number(frame === 0);

test('Hann-crossfaded delay heads shift 200 Hz by an octave in each direction', () => {
  for (const [shift, expected] of [[-12, 100], [12, 400]]) {
    const {left, right} = render('pitch-shift', {...pitchParams, shift}, 2, sine);
    assert.ok(toneAmplitude(left, expected) > .195, `shift ${shift}`);
    assert.ok(toneAmplitude(left, 200) < 1e-5, `dry leakage with shift ${shift}`);
    assert.ok(right.every(sample => sample === 0), 'pitch shifting preserves separate stereo histories');
  }
});

test('neutral pitch shift impulse has a known causal latency and geometric feedback tail', () => {
  const params = {...pitchParams, feedback: .7};
  const {left} = render('pitch-shift', params, 2, impulse);
  const delay = 1 + Math.round(sampleRate * params.windowSize / 2);
  assert.equal(left.findIndex(sample => sample !== 0), delay);
  for (let echo = 1; echo <= 30; echo++) {
    assert.ok(Math.abs(left[echo * delay] - .7 ** (echo - 1)) < 1e-7, `echo ${echo}`);
    assert.equal(left[echo * delay + 1], 0);
  }
});

test('pitch shift preserves a wet bypassed delay tail and slews pitch and window edits', () => {
  const params = {...pitchParams, feedback: .5, wet: 0};
  const processor = pitchKernels['pitch-shift'](sampleRate, params);
  const delay = 1 + Math.round(sampleRate * params.windowSize / 2);
  for (let frame = 0; frame <= delay; frame++) {
    processor.process(impulse(frame), 0, params);
    assert.equal(processor.left, impulse(frame));
  }
  params.wet = 1;
  let peak = 0;
  for (let frame = delay + 1; frame <= 3 * delay; frame++) {
    processor.process(0, 0, params);
    peak = Math.max(peak, processor.left);
  }
  assert.ok(peak > .48 && peak <= .5, 'a previous echo remains after leaving wet bypass');

  const edit = {...pitchParams};
  const shifted = pitchKernels['pitch-shift'](sampleRate, edit);
  let largestStep = 0, previous = 0;
  for (let frame = 0; frame < sampleRate; frame++) {
    if (frame === 4000) { edit.windowSize = .19; edit.shift = 12; }
    shifted.process(sine(frame), 0, edit);
    largestStep = Math.max(largestStep, Math.abs(shifted.left - previous));
    previous = shifted.left;
  }
  assert.ok(largestStep < .075, `resize/pitch edit jump ${largestStep}`);
});

test('shimmer has a stereo diffuse tail with decay-controlled energy and independent instances', () => {
  const short = render('reverb-shimmer', {...shimmerParams, decay: .5, feedback: 0}, 3, impulse);
  const longParams = {...shimmerParams, decay: 12, feedback: 0};
  const long = render('reverb-shimmer', longParams, 3, impulse);
  assert.equal(long.left.findIndex(sample => sample !== 0), Math.round(.0297 * sampleRate));
  assert.ok(rms(long.left, 1, 2) > 100 * rms(short.left, 1, 2));
  assert.ok(rms(long.right, .07, .8) > 1e-5, 'the FDN diffuses a left-side impulse across stereo');
  assert.deepEqual(long, render('reverb-shimmer', longParams, 3, impulse));
  assert.ok(render('reverb-shimmer', {...longParams, wet: 0}, 1, impulse)
    .left.every((sample, frame) => sample === impulse(frame)), 'wet zero is the dry signal');
});

test('shimmer adds octave energy to the diffuse return through pitched feedback', () => {
  const settings = {...shimmerParams, feedback: .75};
  const pitched = render('reverb-shimmer', settings, 2, sine).left;
  const unpitched = render('reverb-shimmer', {...settings, shift: 0}, 2, sine).left;
  assert.ok(toneAmplitude(pitched, 400, 1, 2) > .003);
  assert.ok(toneAmplitude(pitched, 400, 1, 2) > 100 * toneAmplitude(unpitched, 400, 1, 2));
});

const extendedStress = process.env.FORMANT_LONG_DSP === '1';
const stressSampleRate = extendedStress ? 48000 : sampleRate;
const stressSeconds = extendedStress ? 600 : 30;

test(`pitch and shimmer maximum feedback stay bounded for ${stressSeconds}s at ${stressSampleRate} Hz`, t => {
  const pitch = {...pitchParams, feedback: .7, shift: 24, windowSize: .02};
  const shimmer = {...shimmerParams, feedback: .75, shift: 24, decay: 30};
  const first = pitchKernels['pitch-shift'](stressSampleRate, pitch);
  const second = pitchKernels['reverb-shimmer'](stressSampleRate, shimmer);
  const totalFrames = stressSampleRate * stressSeconds;
  const activeFrames = totalFrames - 20 * stressSampleRate;
  const checkTailFrom = totalFrames - stressSampleRate;
  const leftPhaseStep = 2 * Math.PI * 200 / stressSampleRate;
  const rightPhaseStep = 2 * Math.PI * 293 / stressSampleRate;
  let pitchPeak = 0, shimmerPeak = 0, pitchTail = 0, shimmerTail = 0;
  for (let frame = 0; frame < totalFrames; frame++) {
    const active = frame < activeFrames;
    const left = active ? .2 * Math.sin(leftPhaseStep * frame) : 0;
    const right = active ? .15 * Math.cos(rightPhaseStep * frame) : 0;
    first.process(left, right, pitch);
    second.process(left, right, shimmer);
    pitchPeak = Math.max(pitchPeak, Math.abs(first.left), Math.abs(first.right));
    shimmerPeak = Math.max(shimmerPeak, Math.abs(second.left), Math.abs(second.right));
    if (frame >= checkTailFrom) {
      pitchTail = Math.max(pitchTail, Math.abs(first.left), Math.abs(first.right));
      shimmerTail = Math.max(shimmerTail, Math.abs(second.left), Math.abs(second.right));
    }
  }
  assert.ok(pitchPeak > .1 && pitchPeak < .67, `pitch peak ${pitchPeak}`);
  assert.ok(shimmerPeak > .005 && shimmerPeak < 1, `shimmer peak ${shimmerPeak}`);
  assert.ok(pitchTail < 1e-6 && shimmerTail < .002, `tail peaks ${pitchTail}/${shimmerTail}`);
  if (extendedStress) t.diagnostic(JSON.stringify({totalFrames, pitchPeak, shimmerPeak, pitchTail, shimmerTail}));
});
