import assert from 'node:assert/strict';
import test from 'node:test';
import { modulationKernels } from '../../js/dsp/kernels/modulation.mjs';

function close(value, expected, tolerance = 1e-9) {
  assert.ok(Math.abs(value - expected) <= tolerance, `expected ${expected}, got ${value}`);
}

function sample(id, params, {rate = 1000, outputCount = 1, state, connected} = {}) {
  const kernel = modulationKernels[id](rate, state);
  const input = new Float64Array(2);
  const output = new Float64Array(outputCount);
  const flags = connected && new Uint8Array(connected);
  return {
    values: output,
    tick(a = 0, b = 0) {
      input[0] = a;
      input[1] = b;
      kernel(input, output, params, flags);
      return output[0];
    },
    connect(port, value) { flags[port] = value; },
    reset: kernel.reset
  };
}

test('AD starts on a one-frame pulse and retriggers from its running value at a block boundary', () => {
  for (const blockLength of [64, 128, 256]) {
    for (const edgeFrame of [blockLength - 1, blockLength]) {
      const env = sample('env-ad', {attack:.002, decay:.005, peak:1, curve:'linear'});
      const frames = new Float64Array(blockLength * 2);
      for (let block = 0; block < 2; block++) {
        for (let i = 0; i < blockLength; i++) {
          const frame = block * blockLength + i;
          const gate = Number(frame === edgeFrame || frame === edgeFrame + 3);
          frames[frame] = env.tick(gate);
        }
      }
      close(frames[edgeFrame - 1], 0);
      close(frames[edgeFrame], .5);
      close(frames[edgeFrame + 1], 1);
      close(frames[edgeFrame + 2], .8);
      close(frames[edgeFrame + 3], .9);
      close(frames[edgeFrame + 4], 1);
      close(frames[edgeFrame + 9], 0);
    }
  }
});

test('AD exponential curve reaches exact endpoints', () => {
  const env = sample('env-ad', {attack:.004, decay:.005, peak:.8, curve:'exponential'});
  assert.ok(env.tick(1) < .2);
  env.tick(); env.tick();
  close(env.tick(), .8);
  assert.ok(env.tick() < .8);
  env.tick(); env.tick(); env.tick();
  close(env.tick(), 0);
});

test('ADSR releases mid-attack and retriggers independently for each instance', () => {
  const params = {attack:.004, decay:.005, sustain:.6, release:.005};
  const voice = sample('env-adsr', params);
  const quiet = sample('env-adsr', params);
  close(voice.tick(1), .25);
  close(voice.tick(1), .5);
  close(voice.tick(), .4);
  close(quiet.tick(), 0);
  close(voice.tick(1), .55);
  voice.tick(1); voice.tick(1);
  close(voice.tick(1), 1);
  for (let i = 0; i < 5; i++) voice.tick(1);
  close(voice.tick(1), .6);
  for (let i = 0; i < 4; i++) assert.ok(voice.tick() > 0);
  close(voice.tick(), 0);
  voice.reset();
  close(voice.tick(), 0);
});

test('multi envelope honors curvature, loops on gate high, and completes after gate-off', () => {
  const state = {shape:[
    {time:0, value:.2, curve:1}, {time:.5, value:1}, {time:1, value:.4}
  ]};
  const env = sample('env-multi', {duration:.01, depth:.5, loop:true}, {state});
  close(env.tick(), 0);
  close(env.tick(1), .1);
  close(env.tick(1), .116);
  for (let i = 0; i < 4; i++) env.tick(1);
  close(env.values[0], .5);
  for (let i = 0; i < 5; i++) env.tick(1);
  close(env.values[0], .1);
  for (let i = 0; i < 10; i++) env.tick();
  close(env.values[0], .2);
  close(env.tick(), .2);
  close(env.tick(1), .1);
});

test('0.05 Hz LFO repeats after 20 seconds and resets on the precise gate frame', () => {
  const osc = sample('lfo', {frequency:.05, depth:.6, offset:.5, phase:0, shape:'sine'});
  const first = osc.tick();
  for (let i = 1; i <= 20000; i++) {
    const value = osc.tick();
    if (i === 5000) close(value, 1.1);
    if (i === 15000) close(value, -.1);
  }
  close(osc.values[0], first);
  for (let i = 0; i < 500; i++) osc.tick();
  close(osc.tick(1), first);
  assert.ok(osc.tick(1) > first);
});

test('quadrature uses one phase and resets all four signals together', () => {
  const osc = sample('lfo-quadrature', {frequency:10, depth:.5, offset:.1}, {outputCount:4});
  osc.tick();
  [.1,.6,.1,-.4].forEach((value, index) => close(osc.values[index], value));
  for (let i = 0; i < 25; i++) osc.tick();
  [.6,.1,-.4,.1].forEach((value, index) => close(osc.values[index], value));
  osc.tick(1);
  [.1,.6,.1,-.4].forEach((value, index) => close(osc.values[index], value));
});

test('sample hold captures only rising frames, distinguishes unpatched CV, and glides from the current value', () => {
  const hold = sample('sample-hold', {initial:.2, glide:0}, {connected:[0,1]});
  close(hold.tick(0, 1), .2);
  hold.connect(0, 1);
  close(hold.tick(.8, 1), .2);
  close(hold.tick(.4, 0), .2);
  close(hold.tick(0, 1), 0);
  close(hold.tick(.9, 1), 0);
  hold.tick(.1, 0);
  close(hold.tick(.65, 1), .65);

  const glide = sample('sample-hold', {initial:0, glide:.004});
  close(glide.tick(1, 1), .25);
  close(glide.tick(.8, 0), .5);
  close(glide.tick(-.5, 1), .25);
  close(glide.tick(), 0);
  close(glide.tick(), -.25);
  close(glide.tick(), -.5);
});

test('slew and envelope follower use sample-rate-consistent time constants', () => {
  for (const rate of [1000, 48000]) {
    const slew = sample('slew', {rise:.01, fall:.02}, {rate});
    for (let i = 0; i < rate / 100; i++) slew.tick(1);
    const attack = 1 - Math.exp(-1);
    close(slew.values[0], attack);
    for (let i = 0; i < rate / 50; i++) slew.tick(0);
    close(slew.values[0], attack * Math.exp(-1));

    const follower = sample('env-follower', {attack:.01, release:.02, sensitivity:2}, {rate});
    for (let i = 0; i < rate / 100; i++) follower.tick(-.4);
    close(follower.values[0], .8 * attack);
    for (let i = 0; i < rate / 50; i++) follower.tick(0);
    close(follower.values[0], .8 * attack * Math.exp(-1));
  }
});

test('macro applies CV offset once, clamps it, and smooths the result', () => {
  const macro = sample('macro', {value:.45, smoothing:.01});
  close(macro.tick(), .45);
  for (let i = 0; i < 10; i++) macro.tick(.9);
  close(macro.values[0], 1 - .55 * Math.exp(-1));
  for (let i = 0; i < 10; i++) macro.tick(-2);
  close(macro.values[0], (1 - .55 * Math.exp(-1)) * Math.exp(-1));
});
