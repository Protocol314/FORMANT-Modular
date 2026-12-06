import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import test from 'node:test';
import { sequencingKernels } from '../../js/dsp/kernels/sequencing.mjs';

const rate = 1000;
const timing = {bpm: 120, period: .01, seed: 281126, nodeId: 'test-sequence'};
const on = {enabled: true, velocity: 1, tie: false};

function observe(process, params, count, inputAt, outputIndex = 0) {
  const input = new Float64Array(2);
  const output = new Float64Array(2);
  const connected = new Uint8Array([1, 1]);
  const rising = [], samples = new Float64Array(count), pitches = new Float64Array(count);
  let high = false;
  for (let frame = 0; frame < count; frame++) {
    inputAt(input, frame, params);
    process(input, output, params, connected, frame);
    const sample = output[outputIndex];
    samples[frame] = sample;
    pitches[frame] = output[0];
    if (sample >= .5 && !high) rising.push(frame);
    high = sample >= .5;
  }
  return {rising, samples, pitches};
}

function pulses(interval, resetFrame = -1) {
  return (input, frame) => {
    input[0] = Number(frame % interval === 0);
    input[1] = Number(frame === resetFrame);
  };
}

test('Clock emits its first tick at start, follows division and alternates swing intervals', () => {
  const clock = sequencingKernels.clock(rate);
  const render = swing => observe(clock, {bpm: 60, division: 4, width: .01, swing}, 1050, () => {});
  assert.deepEqual(render(0).rising, [0, 250, 500, 750, 1000]);
  clock.reset();
  assert.deepEqual(render(.2).rising, [0, 300, 500, 800, 1000]);
});

test('Clock phase survives BPM changes, and reset restarts its swing pair', () => {
  const clock = sequencingKernels.clock(rate);
  const tempo = observe(clock, {bpm: 60, division: 4, width: .007, swing: 0}, 500, (_input, frame, params) => {
    if (frame === 125) params.bpm = 120;
  });
  assert.deepEqual(tempo.rising, [0, 188, 313, 438]);
  clock.reset();
  const reset = observe(clock, {bpm: 60, division: 4, width: .01, swing: .2}, 920, (input, frame) => {
    input[0] = Number(frame === 420);
  });
  assert.deepEqual(reset.rising, [0, 300, 420, 720]);
});

test('Clock shortens pulse width for high BPM and fractional sample intervals', () => {
  const clock = sequencingKernels.clock(rate);
  const result = observe(clock, {bpm: 300, division: 16, width: .1, swing: 0}, 61, () => {});
  assert.deepEqual(result.rising, [0, 13, 25, 38, 50]);
  for (const frame of result.rising.slice(1)) assert.equal(result.samples[frame - 1], 0);
});

test('Clock preserves fractional timing over 1,000 ticks at an inexact tempo', () => {
  const sampleRate = 8000;
  const clock = sequencingKernels.clock(sampleRate);
  const params = {bpm: 287.4, division: 16, width: .002, swing: 0};
  const period = sampleRate * 60 / (params.bpm * params.division);
  const expected = Array.from({length: 1000}, (_, index) => Math.ceil(index * period));
  const result = observe(clock, params, expected.at(-1) + 1, () => {});
  assert.deepEqual(result.rising, expected);
});

test('Divider handles modulo offset, division one and coincident reset before clock', () => {
  const divider = sequencingKernels['clock-divider'](rate, null, timing);
  const render = (division, offset, reset = -1) => observe(divider, {division, offset, width: .002}, 160, pulses(10, reset));
  assert.deepEqual(render(4, 7).rising, [30, 70, 110, 150]);
  divider.reset();
  assert.deepEqual(render(1, 31).rising, Array.from({length: 16}, (_, i) => 10 * i));
  divider.reset();
  assert.deepEqual(render(4, 0, 30).rising, [0, 30, 70, 110, 150]);
});

test('Step Sequencer ties into the next enabled step and rests in missing stored slots', () => {
  const state = {steps: [
    {...on, pitch: 60, tie: true},
    {...on, pitch: 62},
    {...on, pitch: 72, enabled: false},
  ]};
  const process = sequencingKernels['seq-step'](rate, state, timing);
  const result = observe(process, {length: 4, gateLength: .5, transpose: 12}, 72, pulses(10, 60), 1);
  assert.deepEqual(result.rising, [0, 40, 60]);
  assert.deepEqual([result.samples[9], result.samples[10], result.samples[14], result.samples[15]], [1, 1, 1, 0]);
  assert.deepEqual([result.pitches[0], result.pitches[10], result.pitches[20], result.pitches[30]], [72, 74, 74, 74]);
  assert.equal(result.pitches[60], 72);
});

test('Step gate length tracks measured interval and supplies a low sample on an unexpectedly early retrigger', () => {
  const process = sequencingKernels['seq-step'](rate, null, {...timing, period: .02});
  const result = observe(process, {length: 4, gateLength: .8, transpose: 0}, 80, (input, frame) => {
    input[0] = Number([0, 20, 30, 50, 70].includes(frame));
  }, 1);
  assert.deepEqual(result.rising, [0, 20, 31, 50, 70]);
  assert.deepEqual([result.samples[15], result.samples[16], result.samples[30], result.samples[38], result.samples[39]], [1, 0, 0, 1, 0]);
});

test('Probability Sequencer repeats 1,000 trigger decisions and preserves their pitches', () => {
  const state = {steps: Array.from({length: 8}, (_, index) => ({
    ...on, pitch: 52 + index * 2, probability: index / 7,
  }))};
  const count = 1000 * 10, params = {length: 8, density: .73, gateLength: .4, seed: 2147483647};
  const sequencer = sequencingKernels['seq-probability'](rate, state, timing);
  const first = observe(sequencer, params, count, pulses(10), 1);
  sequencer.reset();
  const repeat = observe(sequencer, params, count, pulses(10), 1);
  const distinct = observe(sequencer, {...params, seed: params.seed - 1}, count, pulses(10), 1);
  assert.deepEqual(first, repeat);
  assert.notDeepEqual(first.rising, distinct.rising);
  assert.ok(first.rising.length > 0 && first.rising.length < 1000);
  for (const frame of first.rising) assert.equal(first.pitches[frame], state.steps[frame / 10 % 8].pitch);
  const events = Array.from({length: 1000}, (_, tick) => {
    const frame = tick * 10;
    return [frame, first.pitches[frame], first.samples[frame]];
  });
  const fingerprint = createHash('sha256').update(JSON.stringify(events)).digest('hex');
  assert.equal(fingerprint, 'eb05a5005337b9f153cbe26bb5155d9ddafecbc05f9dca19387e01e2f8787c90');
});

test('Probability Sequencer respects zero and one probabilities and density', () => {
  const state = {steps: [
    {...on, pitch: 60, probability: 0},
    {...on, pitch: 62, probability: 1},
  ]};
  const process = sequencingKernels['seq-probability'](rate, state, timing);
  const render = density => observe(process, {length: 2, density, gateLength: .5, seed: 1}, 61, pulses(10), 1);
  assert.deepEqual(render(1).rising, [10, 30, 50]);
  process.reset();
  assert.deepEqual(render(0).rising, []);
});

test('Euclidean 5/16 has a stable rotation and pulse count', () => {
  const process = sequencingKernels.euclidean(rate, null, timing);
  const render = rotation => observe(process, {steps: 16, pulses: 5, rotation, gateLength: .3}, 160, pulses(10));
  assert.deepEqual(render(0).rising, [0, 40, 70, 100, 130]);
  process.reset();
  assert.deepEqual(render(3).rising, [0, 30, 70, 100, 130]);
});

test('Euclidean no-hit, full and overfull patterns obey pulse and width bounds', () => {
  const process = sequencingKernels.euclidean(rate, null, timing);
  const render = count => observe(process, {steps: 4, pulses: count, rotation: 31, gateLength: .95}, 40, pulses(10));
  assert.deepEqual(render(0).rising, []);
  process.reset();
  const full = render(4);
  assert.deepEqual(full.rising, [0, 10, 20, 30]);
  assert.equal(full.samples[8], 1);
  assert.equal(full.samples[9], 0);
  process.reset();
  assert.deepEqual(render(32).rising, full.rising);
});
