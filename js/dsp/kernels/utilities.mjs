/* M3 gate and scalar DSP. The caller reuses all sample and parameter storage. */

const finiteOrZero = value => Number.isFinite(value) ? value : 0;

function createComparator() {
  let high = false;
  const tick = (input, output, {threshold, hysteresis}) => {
    const value = finiteOrZero(input[0]);
    const halfBand = hysteresis / 2;
    high = high ? value >= threshold - halfBand : value >= threshold + halfBand;
    output[0] = Number(high);
  };
  tick.reset = () => { high = false; };
  return tick;
}

function createLogic(operation) {
  return () => (input, output, {threshold}, connected) => {
    const a = connected[0] !== 0 && Number.isFinite(input[0]) && input[0] >= threshold;
    const b = connected[1] !== 0 && Number.isFinite(input[1]) && input[1] >= threshold;
    output[0] = Number(operation(a, b));
  };
}

function createGateDelay(sampleRate) {
  const maximum = Math.round(sampleRate * 4);
  const size = maximum + 1;
  const history = new Uint8Array(size);
  // Signed edge counts allow differently delayed pulses to overlap.
  const pending = new Int32Array(size);
  let cursor = 0, previousGate = 0, pulseDelay = 0, activePulses = 0;
  const tick = (input, output, {time, changeMode}) => {
    const gate = Number(finiteOrZero(input[0]) >= 0.5);
    const delay = Math.max(0, Math.min(maximum, Math.round(time * sampleRate)));
    history[cursor] = gate;
    if (gate !== previousGate) {
      if (gate) pulseDelay = delay;
      pending[(cursor + pulseDelay) % size] += gate ? 1 : -1;
      previousGate = gate;
    }
    activePulses += pending[cursor];
    pending[cursor] = 0;
    output[0] = changeMode === 'immediate'
      ? history[(cursor + size - delay) % size]
      : Number(activePulses > 0);
    if (++cursor === size) cursor = 0;
  };
  tick.reset = () => {
    history.fill(0);
    pending.fill(0);
    cursor = 0;
    previousGate = 0;
    pulseDelay = 0;
    activePulses = 0;
  };
  return tick;
}

function createAttenuverter(sampleRate) {
  const rampFrames = Math.max(1, Math.round(sampleRate * 0.005));
  let amount = 0, target, increment = 0, remaining = 0;
  const tick = (input, output, params) => {
    if (target === undefined) {
      amount = target = params.amount;
    } else if (target !== params.amount) {
      target = params.amount;
      remaining = rampFrames;
      increment = (target - amount) / remaining;
    }
    if (remaining > 0) amount = --remaining ? amount + increment : target;
    output[0] = finiteOrZero(finiteOrZero(input[0]) * amount);
  };
  tick.reset = () => { target = undefined; remaining = 0; };
  return tick;
}

function createMap() {
  let previousMin, previousMax, logMin, logMax;
  return (input, output, {inMin, inMax, outMin, outMax, curve}) => {
    if (inMin === inMax || (curve === 'exponential' && (outMin <= 0 || outMax <= 0))) {
      output[0] = 0;
      return;
    }
    const position = (finiteOrZero(input[0]) - inMin) / (inMax - inMin);
    if (position <= 0) output[0] = outMin;
    else if (position >= 1) output[0] = outMax;
    else if (curve === 'exponential') {
      if (outMin !== previousMin) {
        previousMin = outMin;
        logMin = Math.log(outMin);
      }
      if (outMax !== previousMax) {
        previousMax = outMax;
        logMax = Math.log(outMax);
      }
      output[0] = Math.exp(logMin * (1 - position) + logMax * position);
    } else output[0] = outMin + position * (outMax - outMin);
  };
}

function createSwitch(sampleRate) {
  let mix = 0, target, increment = 0, remaining = 0;
  const tick = (input, output, params, connected) => {
    const selected = Number(connected[2] ? finiteOrZero(input[2]) >= 0.5 : params.default === 'b');
    const frames = Math.round(params.fade * sampleRate);
    if (target === undefined || frames === 0) {
      mix = target = selected;
      remaining = 0;
    } else {
      if (remaining > 0) mix = --remaining ? mix + increment : target;
      if (target !== selected) {
        target = selected;
        remaining = frames;
        increment = (target - mix) / remaining;
      }
    }
    const a = finiteOrZero(input[0]), b = finiteOrZero(input[1]);
    output[0] = finiteOrZero(a * (1 - mix) + b * mix);
  };
  tick.reset = () => { target = undefined; remaining = 0; };
  return tick;
}

export const utilityKernels = Object.freeze({
  comparator: createComparator,
  'logic-and': createLogic((a, b) => a && b),
  'logic-or': createLogic((a, b) => a || b),
  'logic-xor': createLogic((a, b) => a !== b),
  'gate-delay': createGateDelay,
  attenuverter: createAttenuverter,
  offset: () => (input, output, {value}) => {
    output[0] = finiteOrZero(finiteOrZero(input[0]) + value);
  },
  add: () => (input, output) => {
    output[0] = finiteOrZero(finiteOrZero(input[0]) + finiteOrZero(input[1]));
  },
  multiply: () => (input, output, {gain}, connected) => {
    output[0] = finiteOrZero(finiteOrZero(input[0]) * (connected[1] ? finiteOrZero(input[1]) : gain));
  },
  minmax: () => (input, output) => {
    const a = finiteOrZero(input[0]), b = finiteOrZero(input[1]);
    output[0] = Math.min(a, b);
    output[1] = Math.max(a, b);
  },
  clamp: () => (input, output, {min, max}) => {
    output[0] = min <= max ? Math.min(max, Math.max(min, finiteOrZero(input[0]))) : 0;
  },
  map: createMap,
  switch: createSwitch
});
