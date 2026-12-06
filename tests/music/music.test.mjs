import assert from 'node:assert/strict';
import test from 'node:test';
import { createRandom } from '../../js/dsp/random.mjs';
import { musicKernels } from '../../js/dsp/kernels/music.mjs';

const seed = {seed:4095, nodeId:'pattern-a', bpm:75, period:.008};
const rate = 1000;
const twoInputs = [1,1];

test('seed derivation keeps full seed precision and reproduces 1,000 draws', () => {
  const rng = createRandom(seed.seed, seed.nodeId, 16777217);
  const capture = () => Array.from({length:1000}, () => rng.next());
  const sequence = capture();
  assert.ok(sequence.every(value => value >= 0 && value < 1));
  assert.equal(new Set(sequence).size, 1000);
  rng.reset();
  assert.deepEqual(capture(), sequence);
  rng.reset(16777216);
  assert.notDeepEqual(capture(), sequence);
  const other = createRandom(seed.seed, 'different', 16777217);
  assert.notEqual(other.next(), sequence[0]);
});

test('random voltage consumes one draw per rising edge and holds within its configured bounds', () => {
  const process = musicKernels.random(rate, undefined, seed);
  const out = [0];
  const params = {min:-.4, max:.8, seed:510};
  process([0], out, params);
  assert.equal(out[0], params.min);
  const rng = createRandom(seed.seed, seed.nodeId, params.seed);
  process([1], out, params);
  const first = params.min + (params.max - params.min) * rng.next();
  assert.equal(out[0], first);
  process([1], out, params);
  assert.equal(out[0], first);
  process([0], out, params);
  assert.equal(out[0], first);
  process([1], out, params);
  assert.equal(out[0], params.min + (params.max - params.min) * rng.next());
  process([1], out, {...params, min:.125, max:.125});
  assert.equal(out[0], .125);
});

test('chance uses connected probability once per edge and preserves selected pulse width', () => {
  const process = musicKernels.chance(rate, undefined, seed);
  const params = {probability:0, seed:1};
  const out = [0];
  const samples = [[0,1], [1,1], [1,0], [1,0], [0,1], [1,0], [0,0]];
  assert.deepEqual(samples.map(input => {
    process(input, out, params, twoInputs);
    return out[0];
  }), [0,1,1,1,0,0,0]);
  process([1,1], out, params, [1,0]);
  assert.equal(out[0], 0);
});

test('Bernoulli routes whole pulses exclusively and preserves their OR', () => {
  const process = musicKernels.bernoulli(rate, undefined, seed);
  const params = {probability:.5, seed:1};
  const out = [0,0];
  for (const [gate, p, expected] of [[1,0,[1,0]], [1,1,[1,0]], [0,1,[0,0]], [1,1,[0,1]], [1,0,[0,1]], [0,0,[0,0]]]) {
    process([gate,p], out, params, twoInputs);
    assert.deepEqual(out, expected);
    assert.equal(out[0] | out[1], gate);
  }
});

test('random walk reflects boundaries and stays independent of unrelated instances', () => {
  const main = musicKernels['random-walk'](rate, undefined, seed);
  const mirror = musicKernels['random-walk'](rate, undefined, seed);
  const unrelated = musicKernels['random-walk'](rate, undefined, {...seed,nodeId:'separate'});
  const params = {step:1, initial:.9, glide:0, seed:235};
  const rng = createRandom(seed.seed, seed.nodeId, params.seed);
  const a = [0], b = [0], other = [0];
  let expected = params.initial, reflected = 0;
  for (let i = 0; i < 1000; i++) {
    main([0], a, params);
    mirror([0], b, params);
    unrelated([0], other, params);
    unrelated([1], other, params);
    main([1], a, params);
    mirror([1], b, params);
    let walked = expected + 2 * rng.next() - 1;
    if (walked < 0 || walked > 1) {
      walked = walked < 0 ? -walked : 2 - walked;
      reflected++;
    }
    expected = walked;
    assert.ok(Math.abs(a[0] - expected) < 1e-12);
    assert.equal(a[0], b[0]);
    assert.ok(a[0] >= 0 && a[0] <= 1);
  }
  assert.ok(reflected > 0);
});

test('random walk advances glide per sample and reset restores trajectory', () => {
  const process = musicKernels['random-walk'](rate, undefined, seed);
  const params = {step:.25, initial:.5, glide:.004, seed:235};
  const out = [0];
  const first = .5 + .25 * (2 * createRandom(seed.seed, seed.nodeId, params.seed).next() - 1);
  const capture = () => Array.from({length:6}, () => {
    process([1], out, params);
    return out[0];
  });
  const sequence = capture();
  sequence.forEach((value, i) => assert.ok(Math.abs(value - (.5 + (first - .5) * Math.min(1, (i + 1) / 4))) < 1e-12));
  process.reset();
  assert.deepEqual(capture(), sequence);
});

test('every quantizer scale keeps signed pitches inside the rooted pitch classes', () => {
  const classes = {
    chromatic: [0,1,2,3,4,5,6,7,8,9,10,11],
    major: [0,2,4,5,7,9,11], minor: [0,2,3,5,7,8,10], dorian: [0,2,3,5,7,9,10],
    majorPentatonic: [0,2,4,7,9], minorPentatonic: [0,3,5,7,10],
  };
  const process = musicKernels.quantizer();
  const out = [0];
  for (const [scale, allowed] of Object.entries(classes)) {
    for (let root = 0; root < 12; root++) {
      for (let pitch = -48.5; pitch < 129; pitch += .25) {
        process([pitch], out, {scale, root, hysteresis:.12});
        const relative = out[0] - root;
        assert.ok(allowed.includes((relative % 12 + 12) % 12));
      }
    }
  }
});

test('quantizer chooses downward ties and suppresses jumps inside the hysteresis band', () => {
  const process = musicKernels.quantizer();
  const out = [0];
  const data = {scale:'major', root:0, hysteresis:0};
  const get = (pitch, params = data) => {
    process([pitch], out, params);
    return out[0];
  };
  assert.equal(get(61), 60);
  assert.equal(get(-.5), -1);
  const wide = {...data, hysteresis:.2};
  assert.deepEqual([60,61.1,61.21,60.9,60.79].map(pitch => get(pitch, wide)), [60,60,62,62,60]);
  assert.equal(get(60, {...wide,root:1}), 60);
  assert.equal(get(61, {...wide,root:1,scale:'minorPentatonic'}), 61);
});

test('transpose preserves fractional CV offsets and signed pitch without clipping', () => {
  const out = [0];
  const process = musicKernels.transpose();
  process([60,.25], out, {semitones:-1, octaves:1});
  assert.equal(out[0], 71.25);
  process([-15,-.5], out, {semitones:2, octaves:-1});
  assert.equal(out[0], -25.5);
});

function arpPlayback(mode, notes, octaves = 1) {
  const process = musicKernels.arpeggiator(rate, {notes}, seed);
  const params = {mode, octaves, gateLength:.5, seed:6};
  const out = [0,0];
  const pitches = [], gates = [];
  for (let frame = 0; frame < 48; frame++) {
    process([Number(frame % 8 < 2),0], out, params, twoInputs, frame);
    if (frame % 8 === 0) pitches.push(out[0]);
    gates.push(out[1]);
  }
  return {pitches, gates};
}

test('arpeggiator sorts and deduplicates expanded chords, with endpoints played once', () => {
  assert.deepEqual(arpPlayback('up', [67,60,64,60]).pitches, [60,64,67,60,64,67]);
  assert.deepEqual(arpPlayback('down', [67,60,64,60]).pitches, [67,64,60,67,64,60]);
  assert.deepEqual(arpPlayback('upDown', [67,60,64,60]).pitches, [60,64,67,64,60,64]);
  assert.deepEqual(arpPlayback('up', [60,48,61], 2).pitches, [48,60,61,72,73,48]);
  const randomA = arpPlayback('random', [67,60,64]);
  assert.deepEqual(arpPlayback('random', [64,60,67]), randomA);
  assert.ok(randomA.pitches.every(pitch => [60,64,67].includes(pitch)));
  assert.deepEqual(randomA.gates.slice(0, 8), [1,1,1,1,0,0,0,0]);
  assert.ok(arpPlayback('up', []).gates.every(value => value === 0));
});

test('arpeggiator re-arms its gate for one sample when a clock edge arrives early', () => {
  const process = musicKernels.arpeggiator(rate, {notes:[60,64,67]}, seed);
  const params = {mode:'up', octaves:1, gateLength:.95, seed:6};
  const out = [0,0];
  const pitches = [], gates = [];
  for (let frame = 0; frame < 10; frame++) {
    const tick = frame === 0 || frame === 3 || frame === 6;
    process([Number(tick),0], out, params, twoInputs, frame);
    if (tick) pitches.push(out[0]);
    gates.push(out[1]);
  }
  assert.deepEqual(pitches, [60,64,67]);
  assert.deepEqual(gates, [1,1,1,0,1,1,0,1,1,0]);
});

test('arpeggiator chord events track duplicate note identities and silence an empty live chord', () => {
  const process = musicKernels.arpeggiator(rate, {notes:[65]}, seed);
  const params = {mode:'up', octaves:1, gateLength:.5, seed:6};
  const out = [0,0];
  const step = (frame, clock, reset = 0) => {
    process([clock,reset], out, params, twoInputs, frame);
    return [...out];
  };
  assert.deepEqual(step(0, 1), [65,1]);
  process.command({type:'note', pitch:60, velocity:1, down:true, noteId:'key'});
  process.command({type:'note', pitch:60, velocity:1, down:true, noteId:'pointer'});
  assert.deepEqual(step(1, 0), [65,0]);
  process.command({type:'note', pitch:60, velocity:0, down:false, noteId:'key'});
  assert.deepEqual(step(8, 1), [60,1]);
  process.command({type:'note', pitch:60, velocity:0, down:false, noteId:'pointer'});
  assert.deepEqual(step(9, 1), [60,0]);
  process.command({type:'all-notes-off'});
  assert.deepEqual(step(10, 0), [60,0]);
  assert.deepEqual(step(16, 1), [60,0]);
  process.reset();
  assert.deepEqual(step(17, 1), [65,1]);
});
