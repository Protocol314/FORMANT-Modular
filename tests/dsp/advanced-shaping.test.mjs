import assert from 'node:assert/strict';
import test from 'node:test';
import { createWavefolder, foldSample, shapingKernels } from '../../js/dsp/kernels/advanced-shaping.mjs';

const rate = 48000;
const tau = 2 * Math.PI;
const wavetable = {frequency:220, position:.3, volume:0, bank:'harmonic'};
const ladder = {frequency:19000, resonance:.2, drive:5, quality:'standard'};
const folder = {fold:3, bias:0, output:0, wet:1};

function capture(kernel, params, frequency = 0, level = 0) {
  const samples = new Float64Array(9600);
  for (let i = -samples.length; i < samples.length; i++) {
    kernel.process(level * Math.sin(tau * frequency * i / rate), 0, params);
    if (i >= 0) samples[i] = kernel.left;
  }
  return samples;
}

function binPower(samples, frequency) {
  let real = 0, imaginary = 0;
  for (let i = 0; i < samples.length; i++) {
    const phase = tau * frequency * i / rate;
    real += samples[i] * Math.cos(phase);
    imaginary += samples[i] * Math.sin(phase);
  }
  return 2 * (real * real + imaginary * imaginary) / samples.length ** 2;
}

function meanSquare(samples) {
  return samples.reduce((energy, value) => energy + value * value, 0) / samples.length;
}

test('Wavetable is deterministic, morphs each bank and wraps without a hard boundary', () => {
  const factory = shapingKernels['osc-wavetable'];
  const params = {...wavetable, frequency:140, position:0};
  const first = factory(rate, params), second = factory(rate, params);
  let previous = 0;
  for (let i = 0; i < 12000; i++) {
    params.position = Math.min(1, i / 6000);
    params.bank = i < 4000 ? 'harmonic' : i < 8000 ? 'hollow' : 'metallic';
    first.process(0, 0, params);
    second.process(0, 0, params);
    assert.equal(first.left, second.left);
    assert.ok(Number.isFinite(first.left) && Math.abs(first.left - previous) < .3, `discontinuity at frame ${i}`);
    previous = first.left;
  }
  for (const bank of ['harmonic', 'hollow', 'metallic']) {
    const low = {...wavetable, frequency:150, position:0, bank};
    const high = {...low, position:1};
    const start = capture(factory(rate, low), low);
    const end = capture(factory(rate, high), high);
    assert.ok(start.some((sample, i) => Math.abs(sample - end[i]) > .15), bank);
  }

  const input = {...wavetable, position:1};
  const retained = factory(rate, input), switched = factory(rate, input);
  for (let i = 0; i < 255; i++) {
    retained.process(0, 0, input);
    switched.process(0, 0, input);
  }
  retained.process(0, 0, input);
  switched.process(0, 0, {...input, bank:'metallic'});
  assert.ok(Math.abs(retained.left - switched.left) < .02);
});

test('Wavetable high-note band selection attenuates folded harmonics', t => {
  const params = {...wavetable, frequency:17900, position:1};
  const samples = capture(shapingKernels['osc-wavetable'](rate, params), params);
  const pointSaw = Float64Array.from(samples, (_, i) => 2 * ((i * params.frequency / rate) % 1) - 1);
  const signal = binPower(samples, params.frequency);
  const alias = meanSquare(samples) - signal;
  const comparison = meanSquare(pointSaw) - binPower(pointSaw, params.frequency);
  assert.ok(signal > .1 && alias >= 0 && alias < comparison * 1e-6, `${signal}, ${alias}, ${comparison}`);
  t.diagnostic(`17.9 kHz band-limited table vs point-sampled saw alias: ${Math.max(-140, 10 * Math.log10(alias / comparison)).toFixed(2)} dB`);
});

test('Ladder lowpasses each channel independently and rings with increasing resonance', () => {
  const factory = shapingKernels['filter-ladder'];
  const params = {...ladder, frequency:700, resonance:0, drive:1};
  const passed = capture(factory(rate, params), params, 180, .05);
  const rejected = capture(factory(rate, params), params, 4400, .05);
  assert.ok(meanSquare(rejected) < meanSquare(passed) * 1e-5);

  const energies = [];
  for (const resonance of [0, .95]) {
    const values = {...params, resonance};
    const filter = factory(rate, values);
    let power = 0;
    for (let i = 0; i < 2000; i++) {
      filter.process(i === 0 ? .04 : 0, 0, values);
      assert.equal(filter.right, 0);
      if (i > 80) power += filter.left ** 2;
    }
    energies.push(power);
  }
  assert.ok(energies[1] > energies[0] * 20);
});

test('Ladder high quality reduces folded harmonics on a driven high note', t => {
  const factory = shapingKernels['filter-ladder'];
  const high = {...ladder, quality:'high'};
  const standard = capture(factory(rate, ladder), ladder, 10800, .8);
  const oversampled = capture(factory(rate, high), high, 10800, .8);
  const originalAlias = meanSquare(standard) - binPower(standard, 10800);
  const reducedAlias = meanSquare(oversampled) - binPower(oversampled, 10800);
  assert.ok(binPower(oversampled, 10800) > .08 && reducedAlias < originalAlias * .06);
  t.diagnostic(`10.8 kHz driven ladder, high vs standard alias: ${ (10 * Math.log10(reducedAlias / originalAlias)).toFixed(2) } dB`);
});

test('Ladder stays finite across the modulation range and keeps state across quality changes', () => {
  const params = {...ladder, quality:'high', frequency:620, resonance:.95};
  const kernel = shapingKernels['filter-ladder'](rate, params);
  for (let i = 0; i < 3000; i++) kernel.process(.2, 0, params);
  assert.ok(kernel.left > .05);
  params.quality = 'standard';
  kernel.process(0, 0, params);
  assert.ok(kernel.left > .05);
  for (let i = 0; i < 192000; i++) {
    params.frequency = 20 + 19980 * (.5 + .5 * Math.sin(i / 137));
    params.resonance = i < 96000 ? .95 : .475 * (1 + Math.sin(i / 47));
    params.drive = i % 89 ? 5 : .1;
    params.quality = i % 1421 < 790 ? 'standard' : 'high';
    kernel.process(Math.sin(i * .575), Math.sin(i * .31), params);
    assert.ok(Math.abs(kernel.left) < 2 && Math.abs(kernel.right) < 2);
  }
});

test('Ladder processes ten minutes per quality at maximum resonance and drive', {
  skip: process.env.FORMANT_LONG_DSP !== '1' && 'set FORMANT_LONG_DSP=1 to run long DSP checks',
}, t => {
  const duration = 600;
  const frames = duration * rate;
  const silence = 15 * rate;
  const waveform = Float64Array.from({length:4800}, (_, i) =>
    .65 * Math.sin(tau * 5100 * i / rate) + .35 * Math.cos(tau * 330 * i / rate));

  for (const quality of ['standard', 'high']) {
    const params = {frequency:20, resonance:.95, drive:5, quality};
    const kernel = shapingKernels['filter-ladder'](rate, params);
    const started = performance.now();
    let position = 0, peak = 0, last = 0;
    for (let frame = 0; frame < frames; frame++) {
      if (frame % 4096 === 0) params.frequency = 20 + 19980 * (.5 + .5 * Math.sin(frame / 8192));
      const sample = frame < frames - silence ? waveform[position] : 0;
      if (++position === waveform.length) position = 0;
      kernel.process(sample, -sample, params);
      last = Math.max(Math.abs(kernel.left), Math.abs(kernel.right));
      if (!Number.isFinite(last)) assert.fail(`${quality} produced a nonfinite output at frame ${frame}`);
      peak = Math.max(peak, last);
    }
    assert.ok(peak > 0 && peak < 2 && last < 1e-8, `${quality}: ${peak}, ${last}`);
    t.diagnostic(`${quality}: ${duration}s at ${rate} Hz, peak ${peak}, final ${last}, wall ${(performance.now() - started) / 1000}s`);
  }
});

test('Wavefolder transfer is continuous and odd, with no stereo bleed or persistent DC', () => {
  assert.deepEqual([0, .5, 1, 1.5, 2, 2.5, 3, 3.5, 4].map(foldSample), [0,.5,1,.5,0,-.5,-1,-.5,0]);
  for (let i = 1; i <= 500; i++) {
    const x = i * .047;
    assert.ok(Math.abs(foldSample(x) + foldSample(-x)) < 1e-13);
    assert.ok(Math.abs(foldSample(x) - foldSample(x - .0001)) < .00010000001);
  }
  const biased = {...folder,bias:.3};
  const independent = createWavefolder(rate, biased);
  for (let i = 0; i < 1024; i++) {
    independent.process(0, Math.sin(i / 11), biased);
    assert.equal(independent.left, 0);
  }

  const kernel = createWavefolder(rate, biased);
  for (let i = 0; i < rate; i++) kernel.process(.2, -.5, biased);
  assert.ok(Math.abs(kernel.left) < 1e-14 && Math.abs(kernel.right) < 1e-14);
});

test('Wavefolder wet-zero bypass is dry and keeps the oversampling and blocker state warm', () => {
  const bypass = {...folder, wet:0};
  const dry = createWavefolder(rate, bypass), wet = createWavefolder(rate, folder);
  for (let i = 0; i < 18000; i++) {
    const signal = .8 * Math.sin(i / 43);
    dry.process(signal, 0, bypass);
    wet.process(signal, 0, folder);
    assert.equal(dry.left, signal);
  }
  for (let i = 18000; i < 30000; i++) {
    const signal = .8 * Math.sin(i / 43);
    dry.process(signal, 0, folder);
    wet.process(signal, 0, folder);
  }
  assert.equal(dry.left, wet.left);
});

test('Wavefolder oversampling has a six-sample group delay in its linear region', () => {
  const params = {...folder, fold:1};
  const kernel = createWavefolder(rate, params);
  let peak = 0, location = -1;
  for (let i = 0; i < 64; i++) {
    kernel.process(i === 0 ? .05 : 0, 0, params);
    if (Math.abs(kernel.left) > peak) {
      peak = Math.abs(kernel.left);
      location = i;
    }
  }
  assert.ok(peak > .03);
  assert.equal(location, 6);
});

test('Wavefolder oversampling reduces folded harmonics and retains in-band output', t => {
  const params = {...folder, fold:6};
  const direct = capture(createWavefolder(rate, params, 1), params, 5100, .68);
  const oversampled = capture(createWavefolder(rate, params), params, 5100, .68);
  const inBand = (samples) => binPower(samples, 5100) + binPower(samples, 15300);
  const originalAlias = meanSquare(direct) - inBand(direct);
  const reducedAlias = meanSquare(oversampled) - inBand(oversampled);
  assert.ok(inBand(oversampled) > .04 && reducedAlias < originalAlias * .03);
  t.diagnostic(`5.1 kHz wavefolder fold=6, 4× vs 1× alias: ${ (10 * Math.log10(reducedAlias / originalAlias)).toFixed(2) } dB`);
});
