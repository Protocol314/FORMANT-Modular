import { createRandom } from '../random.mjs';

const START_PATTERN = [60, 62, 64, 67, 69, 67, 64, 62];
const EDGE = 0.5;
const PHASE_EPSILON = 1e-9;

function frames(seconds, sampleRate) {
  return Math.max(1, Math.round(seconds * sampleRate));
}

function durationWithin(requested, period) {
  return Math.max(1, Math.min(requested, period - 1));
}

function pulseTimer() {
  return {
    start: 0, end: 0, high: false,
    arm(frame, duration, tied = false) {
      // An early next edge needs one low sample to re-arm downstream envelopes.
      this.start = this.high && !tied ? frame + 1 : frame;
      this.end = this.start + duration;
    },
    clear() { this.start = this.end = 0; },
    read(frame) {
      this.high = frame >= this.start && frame < this.end;
      return this.high ? 1 : 0;
    },
    reset() {
      this.clear();
      this.high = false;
    },
  };
}

function inputClock(sampleRate, options) {
  const firstPeriod = frames(options.period ?? (60 / (options.bpm ?? 120) / 4), sampleRate);
  let lastEdge = null, clockHigh = false, resetHigh = false;
  return {
    index: -1, period: firstPeriod, resetEdge: false,
    read(input, frame) {
      const reset = input[1] >= EDGE;
      this.resetEdge = reset && !resetHigh;
      resetHigh = reset;
      if (this.resetEdge) {
        this.index = -1;
        this.period = firstPeriod;
        lastEdge = null;
      }
      const gate = input[0] >= EDGE;
      const rising = gate && !clockHigh;
      clockHigh = gate;
      if (rising) {
        if (lastEdge !== null) this.period = Math.max(1, frame - lastEdge);
        lastEdge = frame;
        this.index++;
      }
      return rising;
    },
    reset() {
      this.index = -1;
      this.period = firstPeriod;
      this.resetEdge = false;
      lastEdge = null;
      clockHigh = resetHigh = false;
    },
  };
}

function clock(sampleRate) {
  const pulse = pulseTimer();
  let phase = 0, interval = 1, swingDirection = 1;
  let resetHigh = false, begin = true;

  function process(input, output, params, _connected, frame) {
    const reset = input[0] >= EDGE;
    const restart = begin || (reset && !resetHigh);
    resetHigh = reset;
    const rate = params.bpm * Math.round(params.division) / (60 * sampleRate);
    if (restart || phase >= interval - PHASE_EPSILON) {
      if (restart) {
        phase = 0;
        swingDirection = 1;
        begin = false;
      } else phase = Math.max(0, phase - interval);
      interval = 1 + swingDirection * params.swing;
      swingDirection = -swingDirection;
      const period = Math.ceil((interval - phase) / rate - PHASE_EPSILON);
      pulse.arm(frame, durationWithin(frames(params.width, sampleRate), period));
    } else if (phase + rate >= interval - PHASE_EPSILON) {
      // A tempo increase may bring the next edge earlier than the armed width.
      pulse.clear();
    }
    output[0] = pulse.read(frame);
    phase += rate;
  }

  process.reset = () => {
    phase = 0;
    interval = swingDirection = 1;
    resetHigh = false;
    begin = true;
    pulse.reset();
  };
  return process;
}

function divider(sampleRate, _state, options) {
  const source = inputClock(sampleRate, options);
  const pulse = pulseTimer();
  function process(input, output, params, _connected, frame) {
    const rising = source.read(input, frame);
    if (source.resetEdge) pulse.clear();
    if (rising) {
      const division = Math.round(params.division);
      if (source.index % division === Math.round(params.offset) % division) {
        pulse.arm(frame, durationWithin(frames(params.width, sampleRate), source.period * division));
      }
    }
    output[0] = pulse.read(frame);
  }
  process.reset = () => {
    source.reset();
    pulse.reset();
  };
  return process;
}

function sequencer(sampleRate, state, options, probabilistic) {
  const source = inputClock(sampleRate, options);
  const pulse = pulseTimer();
  const steps = state?.steps;
  const random = probabilistic ? createRandom(options.seed, options.nodeId) : null;
  let pitch = 60, tied = false, seed;

  function process(input, output, params, _connected, frame) {
    const rising = source.read(input, frame);
    if (source.resetEdge) {
      pulse.clear();
      tied = false;
      pitch = 60;
    }
    if (random && (source.resetEdge || seed !== params.seed)) {
      seed = params.seed;
      random.reset(seed);
    }
    if (rising) {
      const index = source.index % Math.round(params.length);
      const step = steps?.[index];
      const note = steps ? step?.pitch : START_PATTERN[index % START_PATTERN.length];
      const roll = random ? random.next() : 0;
      const accepted = !random || roll < params.density * (step?.probability ?? 1);
      const enabled = steps ? step?.enabled && step.velocity > 0 : true;
      if (enabled && accepted) {
        pitch = note + (params.transpose ?? 0);
        pulse.arm(frame, step?.tie ? Infinity : durationWithin(Math.round(source.period * params.gateLength), source.period), tied);
        tied = Boolean(step?.tie);
      } else {
        tied = false;
        pulse.clear();
      }
    }
    output[0] = pitch;
    output[1] = pulse.read(frame);
  }
  process.reset = () => {
    source.reset();
    pulse.reset();
    pitch = 60;
    tied = false;
    seed = undefined;
  };
  return process;
}

function euclidean(sampleRate, _state, options) {
  const source = inputClock(sampleRate, options);
  const pulse = pulseTimer();
  function process(input, output, params, _connected, frame) {
    const rising = source.read(input, frame);
    if (source.resetEdge) pulse.clear();
    if (rising) {
      const steps = Math.round(params.steps);
      const pulses = Math.min(steps, Math.round(params.pulses));
      const rotated = (source.index % steps + steps - Math.round(params.rotation) % steps) % steps;
      // A modular accumulator spaces K hits over N slots and puts the first hit at slot 0.
      if (rotated * pulses % steps < pulses) {
        pulse.arm(frame, durationWithin(Math.round(source.period * params.gateLength), source.period));
      } else pulse.clear();
    }
    output[0] = pulse.read(frame);
  }
  process.reset = () => {
    source.reset();
    pulse.reset();
  };
  return process;
}

export const sequencingKernels = Object.freeze({
  clock,
  'clock-divider': divider,
  'seq-step': (sampleRate, state, options) => sequencer(sampleRate, state, options, false),
  'seq-probability': (sampleRate, state, options) => sequencer(sampleRate, state, options, true),
  euclidean,
});
