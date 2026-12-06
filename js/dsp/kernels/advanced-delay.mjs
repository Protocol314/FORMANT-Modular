import { createDelayLine, createSmoother, mix } from '../delay-line.mjs';

const TWO_PI = 2 * Math.PI;

function createAllpass(sampleRate, initial) {
  const capacity = Math.max(1, sampleRate * .25);
  const left = createDelayLine(capacity);
  const right = createDelayLine(capacity);
  const time = createSmoother(sampleRate, .02, initial?.time);
  const coefficient = createSmoother(sampleRate, .005, initial?.coefficient);
  const wet = createSmoother(sampleRate, .005, initial?.wet);
  const kernel = {left: 0, right: 0, process};

  function process(inputL, inputR, params) {
    const delay = time(params.time) * sampleRate;
    const gain = coefficient(params.coefficient);
    const amount = wet(params.wet);
    const outputL = left.read(delay) - gain * inputL;
    const outputR = right.read(delay) - gain * inputR;
    // Storing x + g*y in one ring implements the two-delay Schroeder equation for fixed g.
    left.write(inputL + gain * outputL);
    right.write(inputR + gain * outputR);
    kernel.left = mix(inputL, outputL, amount);
    kernel.right = mix(inputR, outputR, amount);
  }

  return kernel;
}

function createComb(sampleRate, initial) {
  const capacity = Math.max(1, sampleRate / 20);
  const left = createDelayLine(capacity);
  const right = createDelayLine(capacity);
  const frequency = createSmoother(sampleRate, .008, initial?.frequency);
  const feedback = createSmoother(sampleRate, .005, initial?.feedback);
  const damping = createSmoother(sampleRate, .005, initial?.damping);
  const wet = createSmoother(sampleRate, .005, initial?.wet);
  let dampedL = 0, dampedR = 0;
  const kernel = {left: 0, right: 0, process};

  function process(inputL, inputR, params) {
    const delay = sampleRate / frequency(params.frequency);
    const gain = feedback(params.feedback);
    const pole = .99 * damping(params.damping);
    const amount = wet(params.wet);
    const outputL = left.read(delay);
    const outputR = right.read(delay);
    dampedL = (1 - pole) * outputL + pole * dampedL;
    dampedR = (1 - pole) * outputR + pole * dampedR;
    left.write(inputL + gain * dampedL);
    right.write(inputR + gain * dampedR);
    kernel.left = mix(inputL, outputL, amount);
    kernel.right = mix(inputR, outputR, amount);
  }

  return kernel;
}

function createModulatedDelay(sampleRate, initial) {
  const capacity = Math.max(1, sampleRate * 1.05);
  const left = createDelayLine(capacity);
  const right = createDelayLine(capacity);
  const time = createSmoother(sampleRate, .02, initial?.time);
  const depth = createSmoother(sampleRate, .01, initial?.depth);
  const rate = createSmoother(sampleRate, .01, initial?.rate);
  const feedback = createSmoother(sampleRate, .005, initial?.feedback);
  const wet = createSmoother(sampleRate, .005, initial?.wet);
  const phaseStep = TWO_PI / sampleRate;
  let phase = 0, feedbackGain = 0, delayedL = 0, delayedR = 0;
  const kernel = {left: 0, right: 0, process, read, write};

  function read(params) {
    const center = time(params.time) * sampleRate;
    const offset = depth(params.depth) * sampleRate * Math.sin(phase);
    phase += phaseStep * rate(params.rate);
    if (phase >= TWO_PI) phase -= TWO_PI;
    feedbackGain = feedback(params.feedback);
    kernel.left = delayedL = left.read(center + offset);
    kernel.right = delayedR = right.read(center - offset);
  }

  function write(inputL, inputR) {
    left.write(inputL + feedbackGain * delayedL);
    right.write(inputR + feedbackGain * delayedR);
  }

  function process(inputL, inputR, params) {
    read(params);
    write(inputL, inputR);
    const amount = wet(params.wet);
    kernel.left = mix(inputL, delayedL, amount);
    kernel.right = mix(inputR, delayedR, amount);
  }

  return kernel;
}

export const delayKernels = Object.freeze({
  'allpass': createAllpass,
  'filter-comb': createComb,
  'delay-mod': createModulatedDelay,
});
