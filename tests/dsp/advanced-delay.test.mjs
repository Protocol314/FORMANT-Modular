import assert from 'node:assert/strict';
import test from 'node:test';

import { createDelayLine, createSmoother } from '../../js/dsp/delay-line.mjs';
import { delayKernels } from '../../js/dsp/kernels/advanced-delay.mjs';

function close(actual, expected, tolerance = 2e-7) {
  assert.ok(Math.abs(actual - expected) <= tolerance, `expected ${expected} but received ${actual}`);
}

function impulse(moduleId, sampleRate, params, length) {
  const kernel = delayKernels[moduleId](sampleRate, params);
  const samples = new Float64Array(length);
  for (let frame = 0; frame < length; frame++) {
    kernel.process(frame === 0 ? 1 : 0, 0, params);
    samples[frame] = kernel.left;
    assert.equal(kernel.right, 0, 'an impulse in the left channel must not leak to the right');
  }
  return samples;
}

function magnitude(samples, radians) {
  let real = 0, imag = 0;
  for (let frame = 0; frame < samples.length; frame++) {
    real += samples[frame] * Math.cos(radians * frame);
    imag += samples[frame] * Math.sin(radians * frame);
  }
  return Math.hypot(real, imag);
}

test('fractional delay and independent channels survive repeated wraps', () => {
  const left = createDelayLine(12.75), right = createDelayLine(12.75);
  const reference = frame => frame < 0 ? 0 : frame % 223 - 111;
  const delays = [1, 1.25, 2, 7.5, 12.75, 13, 0];
  for (let frame = 0; frame < 200000; frame++) {
    const delay = delays[frame % delays.length];
    const bounded = Math.max(1, Math.min(12.75, delay));
    const whole = Math.floor(bounded);
    const fraction = bounded - whole;
    const expected = reference(frame - whole) * (1 - fraction) + reference(frame - whole - 1) * fraction;
    assert.equal(left.read(delay), expected);
    assert.ok(right.read(delay) === expected * -3);
    left.write(reference(frame));
    right.write(reference(frame) * -3);
  }
  for (const invalid of [NaN, Infinity, -Infinity, 1e45, 1e-35]) {
    left.write(invalid);
    assert.equal(left.read(1), 0);
  }
});

test('parameter smoother has the same time constant at different sample rates', () => {
  for (const sampleRate of [24000, 48000, 96000]) {
    const step = createSmoother(sampleRate, .02, 0);
    let level = 0;
    for (let frame = 0; frame < sampleRate * .02; frame++) level = step(1);
    close(level, 1 - Math.exp(-1), 1e-12);
  }
  assert.equal(createSmoother(48000, .01)(.4), .4);
});

test('allpass matches the independent Schroeder difference equation and unity magnitude', () => {
  const sampleRate = 48000, frames = 51, length = 24000;
  for (const coefficient of [-.95, -.35, 0, .6, .95]) {
    const params = {time:frames / sampleRate, coefficient, wet:1};
    const actual = impulse('allpass', sampleRate, params, length);
    const reference = new Float64Array(length);
    for (let frame = 0; frame < length; frame++) {
      const input = Number(frame === 0);
      reference[frame] = -coefficient * input + Number(frame === frames) + coefficient * (reference[frame - frames] ?? 0);
      close(actual[frame], reference[frame]);
    }
    close(actual.reduce((sum, value) => sum + value ** 2, 0), 1, 2e-6);
    for (const radians of [0, .003, .11, .47, 1.39, 2.48, Math.PI]) {
      close(magnitude(actual, radians), 1, 2e-6);
    }
  }
});

test('fractional allpass delay spreads an impulse between the adjacent taps', () => {
  const params = {time:.01025, coefficient:0, wet:1};
  const actual = impulse('allpass', 1000, params, 22);
  assert.deepEqual([...actual.entries()].filter(([, value]) => value !== 0), [[10, .75], [11, .25]]);
});

test('damped comb matches a separate direct-history implementation', () => {
  const sampleRate = 48000, frequency = 1000, frames = sampleRate / frequency, length = 8192;
  for (const feedback of [-.98, .98]) {
    const damping = .4, wet = .73, pole = .99 * damping;
    const actual = impulse('filter-comb', sampleRate, {frequency, feedback, damping, wet}, length);
    const feedbackInput = new Float64Array(length);
    let lowpass = 0;
    for (let frame = 0; frame < length; frame++) {
      const input = Number(frame === 0);
      const delayed = feedbackInput[frame - frames] ?? 0;
      lowpass = delayed + pole * (lowpass - delayed);
      feedbackInput[frame] = input + feedback * lowpass;
      close(actual[frame], (1 - wet) * input + wet * delayed);
    }
  }
});

test('comb delay creates the expected resonances and damping attenuates the upper partials', () => {
  const params = {frequency:250, feedback:.8, damping:0, wet:1};
  const full = impulse('filter-comb', 2000, params, 4096);
  const damped = impulse('filter-comb', 2000, {...params,damping:.75}, 4096);
  assert.equal(full.findIndex(value => value !== 0), 8);
  close(magnitude(full, Math.PI / 4), 5, 3e-6);
  close(magnitude(full, Math.PI / 8), 1 / 1.8, 3e-6);
  assert.ok(magnitude(damped, Math.PI) < magnitude(full, Math.PI) * .35);
});

test('fractional comb resonances follow MIDI notes 57, 69 and 81 within two cents', () => {
  const sampleRate = 48000;
  for (const frequency of [220, 440, 880]) {
    const samples = impulse('filter-comb', sampleRate, {frequency, feedback:.9, damping:0, wet:1}, 12000);
    let strongest = 0, tuning = 0;
    for (let cents = -8; cents <= 8; cents += .5) {
      const candidate = frequency * 2 ** (cents / 1200);
      const response = magnitude(samples, 2 * Math.PI * candidate / sampleRate);
      if (response > strongest) {
        strongest = response;
        tuning = cents;
      }
    }
    assert.ok(Math.abs(tuning) <= 2 && strongest > 8, `tuning at ${frequency} Hz: ${tuning} cents`);
  }
});

test('modulated delay read/write is equivalent to fully wet processing and remains causal in feedback', () => {
  const params = {time:.005, depth:0, rate:.1, feedback:.25, wet:1};
  const split = delayKernels['delay-mod'](400, params);
  const direct = delayKernels['delay-mod'](400, params);
  for (let frame = 0; frame < 24; frame++) {
    split.read(params);
    const incoming = Number(frame === 0) + .25 * split.left;
    direct.process(incoming, 0, params);
    assert.equal(split.left, direct.left);
    assert.equal(split.right, 0);
    assert.equal(split.left, frame && frame % 2 === 0 ? .5 ** (frame / 2 - 1) : 0);
    split.write(incoming, 0);
  }
});

test('modulated stereo taps are deterministic and move in opposite directions', () => {
  const params = {time:.02, depth:.008, rate:1, feedback:0, wet:1};
  const a = delayKernels['delay-mod'](1000, params);
  const b = delayKernels['delay-mod'](1000, params);
  const left = [], right = [];
  for (let i = 0; i < 340; i++) {
    a.process(Number(i === 250), Number(i === 250), params);
    b.process(Number(i === 250), Number(i === 250), params);
    assert.equal(a.left, b.left);
    assert.equal(a.right, b.right);
    if (Math.abs(a.left) > 1e-4) left.push(i);
    if (Math.abs(a.right) > 1e-4) right.push(i);
  }
  assert.deepEqual(left, [277, 278]);
  assert.deepEqual(right, [262, 263]);
});

test('modulated delay preserves seconds across 32, 44.1, 48 and 96 kHz', () => {
  const params = {time:.01725, depth:0, rate:.5, feedback:0, wet:1};
  for (const sampleRate of [32000,44100,48000,96000]) {
    const frames = sampleRate * params.time;
    const actual = impulse('delay-mod', sampleRate, params, Math.ceil(frames) + 2);
    close(actual.reduce((sum, value) => sum + value, 0), 1);
    close(actual.reduce((sum, value, frame) => sum + frame * value, 0), frames, 1e-8);
  }
});

test('wet zero bypasses the output while preserving in-flight echoes', () => {
  const cases = [
    ['allpass', {time:.05, coefficient:.5, wet:0}, .75],
    ['filter-comb', {frequency:20, damping:0, feedback:.8, wet:0}, 1],
    ['delay-mod', {time:.05, depth:0, rate:1, feedback:.8, wet:0}, 1],
  ];
  for (const [moduleId, params, expected] of cases) {
    const kernel = delayKernels[moduleId](1000, params);
    kernel.process(1, 0, params);
    assert.equal(kernel.left, 1);
    params.wet = 1;
    for (let frame = 1; frame <= 50; frame++) kernel.process(0, 0, params);
    close(kernel.left, expected, .001);
    assert.equal(kernel.right, 0);
  }
});

test('a delay time move remains continuous on a bounded low-frequency source', () => {
  const params = {time:.06, depth:.01, rate:.2, feedback:.6, wet:1};
  const sampleRate = 48000, kernel = delayKernels['delay-mod'](sampleRate, params);
  let last = 0, peak = 0, step = 0;
  for (let frame = 0; frame < 48000; frame++) {
    const source = .2 * Math.sin(2 * Math.PI * 180 * frame / sampleRate);
    if (frame === 24000) params.time = .16;
    kernel.process(source, 0, params);
    peak = Math.max(peak, Math.abs(kernel.left));
    step = Math.max(step, Math.abs(kernel.left - last));
    last = kernel.left;
  }
  assert.ok(peak > .1 && peak < .5, `peak ${peak}`);
  assert.ok(step < .075, `maximum adjacent difference ${step}`);
});

test('delay kernels remain finite at maximal feedback for ten minutes per setting', {skip: process.env.FORMANT_LONG_DSP !== '1'}, t => {
  const sampleRate = 48000, length = sampleRate * 60 * 10;
  const cases = [
    ['allpass', {time:.25, coefficient:.95, wet:1}, 'coefficient', 1],
    ['filter-comb', {frequency:20, feedback:.98, damping:0, wet:1}, 'feedback', 10],
    ['delay-mod', {time:1, depth:.05, rate:8, feedback:.9, wet:1}, 'feedback', 2],
  ];
  for (const [moduleId, defaults, gainId, bound] of cases) {
    for (const polarity of [-1, 1]) {
      const params = {...defaults, [gainId]:defaults[gainId] * polarity};
      const instance = delayKernels[moduleId](sampleRate, params);
      let peak = 0, peakRight = 0;
      for (let frame = 0; frame < length; frame++) {
        const input = frame % 4093 === 0 ? .2 : frame % 4133 < 2066 ? .02 : -.02;
        instance.process(input, 0, params);
        peak = Math.max(peak, Math.abs(instance.left));
        peakRight = Math.max(peakRight, Math.abs(instance.right));
      }
      assert.ok(peak > .05 && peak <= bound, `${moduleId}/${polarity}: peak ${peak}`);
      assert.equal(peakRight, 0);
      t.diagnostic(`${moduleId} ${params[gainId]}: ${length} frames, peak ${peak.toFixed(6)}`);
    }
  }
});
