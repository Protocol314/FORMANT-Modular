(() => {
  // js/dsp/kernels/modulation.mjs
  var TAU = 2 * Math.PI;
  var CURVE_SCALE = Math.expm1(4);
  var framesFor = (seconds, sampleRate2) => Math.max(1, Math.round(seconds * sampleRate2));
  var unit = (value) => Math.min(1, Math.max(0, value));
  var wrap = (phase) => phase - Math.floor(phase);
  function ramp() {
    return { level: 0, from: 0, to: 0, length: 0, elapsed: 0 };
  }
  function beginRamp(state, target, length) {
    state.from = state.level;
    state.to = target;
    state.length = length;
    state.elapsed = 0;
  }
  function advanceRamp(state, exponential = false) {
    if (state.elapsed >= state.length) return;
    const progress = ++state.elapsed / state.length;
    if (progress >= 1) {
      state.level = state.to;
      return;
    }
    let weight = progress;
    if (exponential) {
      weight = state.to < state.from ? 1 - Math.expm1(4 * (1 - progress)) / CURVE_SCALE : Math.expm1(4 * progress) / CURVE_SCALE;
    }
    state.level = state.from + (state.to - state.from) * weight;
  }
  function ad(sampleRate2) {
    const segment = ramp();
    let stage = "idle";
    let high = false;
    function process(input, output, params) {
      const gate = input[0] >= 0.5;
      if (gate && !high) {
        beginRamp(segment, params.peak, framesFor(params.attack, sampleRate2));
        stage = "attack";
      }
      high = gate;
      advanceRamp(segment, params.curve === "exponential");
      output[0] = segment.level;
      if (stage === "attack" && segment.elapsed === segment.length) {
        beginRamp(segment, 0, framesFor(params.decay, sampleRate2));
        stage = "decay";
      } else if (stage === "decay" && segment.elapsed === segment.length) stage = "idle";
    }
    process.reset = () => {
      segment.level = 0;
      segment.elapsed = segment.length = 0;
      stage = "idle";
      high = false;
    };
    return process;
  }
  function adsr(sampleRate2) {
    const segment = ramp();
    let stage = "idle";
    let high = false;
    function process(input, output, params) {
      const gate = input[0] >= 0.5;
      if (gate && !high) {
        beginRamp(segment, 1, framesFor(params.attack, sampleRate2));
        stage = "attack";
      } else if (!gate && high) {
        beginRamp(segment, 0, framesFor(params.release, sampleRate2));
        stage = "release";
      }
      high = gate;
      if (stage === "sustain") segment.level = params.sustain;
      else advanceRamp(segment);
      output[0] = segment.level;
      if (segment.elapsed !== segment.length) return;
      if (stage === "attack") {
        beginRamp(segment, params.sustain, framesFor(params.decay, sampleRate2));
        stage = "decay";
      } else if (stage === "decay") stage = "sustain";
      else if (stage === "release") stage = "idle";
    }
    process.reset = () => {
      segment.level = 0;
      segment.elapsed = segment.length = 0;
      stage = "idle";
      high = false;
    };
    return process;
  }
  var defaultShape = [
    { time: 0, value: 0 },
    { time: 0.25, value: 1 },
    { time: 0.5, value: 1 },
    { time: 1, value: 0 }
  ];
  function multi(sampleRate2, state) {
    const shape = state?.shape ?? defaultShape;
    let elapsed = 0, segment = 0;
    let high = false, playing = false, finished = false;
    function process(input, output, params) {
      const gate = input[0] >= 0.5;
      if (gate && !high) {
        elapsed = segment = 0;
        playing = true;
        finished = false;
      }
      high = gate;
      if (!playing) {
        output[0] = finished ? shape[shape.length - 1].value * params.depth : 0;
        return;
      }
      const duration = framesFor(params.duration, sampleRate2);
      if (elapsed >= duration && params.loop && gate) elapsed = segment = 0;
      const position = Math.min(1, elapsed / duration);
      while (segment > 0 && position < shape[segment].time) segment--;
      while (segment < shape.length - 2 && position >= shape[segment + 1].time) segment++;
      const left = shape[segment], right = shape[segment + 1];
      let weight = unit((position - left.time) / (right.time - left.time));
      const curve = left.curve ?? 0;
      if (curve > 0) weight = weight ** (1 + curve);
      else if (curve < 0) weight = 1 - (1 - weight) ** (1 - curve);
      output[0] = (left.value + (right.value - left.value) * weight) * params.depth;
      if (elapsed >= duration) {
        finished = true;
        playing = false;
      } else elapsed++;
    }
    process.reset = () => {
      elapsed = segment = 0;
      high = playing = finished = false;
    };
    return process;
  }
  function waveform(phase, shape) {
    switch (shape) {
      case "triangle":
        return 1 - 4 * Math.abs(wrap(phase + 0.25) - 0.5);
      case "sawtooth":
        return 2 * phase - 1;
      case "square":
        return phase < 0.5 ? 1 : -1;
      default:
        return Math.sin(TAU * phase);
    }
  }
  function lfo(sampleRate2, quadrature = false) {
    let phase = 0, high = false;
    function process(input, output, params) {
      const gate = input[0] >= 0.5;
      if (gate && !high) phase = 0;
      high = gate;
      const { frequency, offset, depth } = params;
      if (quadrature) {
        const sin = depth * Math.sin(TAU * phase);
        const cos = depth * Math.cos(TAU * phase);
        output[0] = offset + sin;
        output[1] = offset + cos;
        output[2] = offset - sin;
        output[3] = offset - cos;
      } else {
        output[0] = offset + depth * waveform(wrap(phase + params.phase / 360), params.shape);
      }
      phase = wrap(phase + frequency / sampleRate2);
    }
    process.reset = () => {
      phase = 0;
      high = false;
    };
    return process;
  }
  function sampleHold(sampleRate2) {
    const segment = ramp();
    let high = false, latched = false;
    function process(input, output, params, connected) {
      const gate = input[1] >= 0.5;
      if (connected?.[0] === 0) latched = false;
      if (!latched) segment.level = params.initial;
      if (gate && !high && connected?.[0] !== 0) {
        latched = true;
        const samples2 = Math.round(params.glide * sampleRate2);
        beginRamp(segment, input[0], samples2);
        if (!samples2) segment.level = input[0];
      }
      high = gate;
      if (latched) advanceRamp(segment);
      output[0] = segment.level;
    }
    process.reset = () => {
      high = latched = false;
    };
    return process;
  }
  function interpolator(sampleRate2) {
    let rise = 0, fall = 0, up = 1, down = 1;
    return (current, target, riseTime, fallTime) => {
      if (riseTime !== rise) {
        rise = riseTime;
        up = -Math.expm1(-1 / (sampleRate2 * rise));
      }
      if (fallTime !== fall) {
        fall = fallTime;
        down = -Math.expm1(-1 / (sampleRate2 * fall));
      }
      return current + (target - current) * (target > current ? up : down);
    };
  }
  function slew(sampleRate2) {
    const smooth = interpolator(sampleRate2);
    let level = 0;
    function process(input, output, params) {
      level = smooth(level, input[0], params.rise, params.fall);
      output[0] = level;
    }
    process.reset = () => {
      level = 0;
    };
    return process;
  }
  function follower(sampleRate2) {
    const smooth = interpolator(sampleRate2);
    let level = 0;
    function process(input, output, params) {
      level = smooth(level, Math.abs(input[0]), params.attack, params.release);
      output[0] = unit(level * params.sensitivity);
    }
    process.reset = () => {
      level = 0;
    };
    return process;
  }
  function macro(sampleRate2) {
    const smooth = interpolator(sampleRate2);
    let level;
    function process(input, output, params) {
      if (level === void 0) level = params.value;
      const target = unit(params.value + input[0]);
      level = smooth(level, target, params.smoothing, params.smoothing);
      output[0] = level;
    }
    process.reset = () => {
      level = void 0;
    };
    return process;
  }
  var modulationKernels = Object.freeze({
    "env-ad": ad,
    "env-adsr": adsr,
    "env-multi": multi,
    lfo: (sampleRate2) => lfo(sampleRate2),
    "lfo-quadrature": (sampleRate2) => lfo(sampleRate2, true),
    "sample-hold": sampleHold,
    slew,
    "env-follower": follower,
    macro
  });

  // js/dsp/kernels/utilities.mjs
  var finiteOrZero = (value) => Number.isFinite(value) ? value : 0;
  function createComparator() {
    let high = false;
    const tick = (input, output, { threshold, hysteresis }) => {
      const value = finiteOrZero(input[0]);
      const halfBand = hysteresis / 2;
      high = high ? value >= threshold - halfBand : value >= threshold + halfBand;
      output[0] = Number(high);
    };
    tick.reset = () => {
      high = false;
    };
    return tick;
  }
  function createLogic(operation) {
    return () => (input, output, { threshold }, connected) => {
      const a = connected[0] !== 0 && Number.isFinite(input[0]) && input[0] >= threshold;
      const b = connected[1] !== 0 && Number.isFinite(input[1]) && input[1] >= threshold;
      output[0] = Number(operation(a, b));
    };
  }
  function createGateDelay(sampleRate2) {
    const maximum = Math.round(sampleRate2 * 4);
    const size = maximum + 1;
    const history = new Uint8Array(size);
    const pending = new Int32Array(size);
    let cursor = 0, previousGate = 0, pulseDelay = 0, activePulses = 0;
    const tick = (input, output, { time, changeMode }) => {
      const gate = Number(finiteOrZero(input[0]) >= 0.5);
      const delay = Math.max(0, Math.min(maximum, Math.round(time * sampleRate2)));
      history[cursor] = gate;
      if (gate !== previousGate) {
        if (gate) pulseDelay = delay;
        pending[(cursor + pulseDelay) % size] += gate ? 1 : -1;
        previousGate = gate;
      }
      activePulses += pending[cursor];
      pending[cursor] = 0;
      output[0] = changeMode === "immediate" ? history[(cursor + size - delay) % size] : Number(activePulses > 0);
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
  function createAttenuverter(sampleRate2) {
    const rampFrames = Math.max(1, Math.round(sampleRate2 * 5e-3));
    let amount = 0, target, increment = 0, remaining = 0;
    const tick = (input, output, params) => {
      if (target === void 0) {
        amount = target = params.amount;
      } else if (target !== params.amount) {
        target = params.amount;
        remaining = rampFrames;
        increment = (target - amount) / remaining;
      }
      if (remaining > 0) amount = --remaining ? amount + increment : target;
      output[0] = finiteOrZero(finiteOrZero(input[0]) * amount);
    };
    tick.reset = () => {
      target = void 0;
      remaining = 0;
    };
    return tick;
  }
  function createMap() {
    let previousMin, previousMax, logMin, logMax;
    return (input, output, { inMin, inMax, outMin, outMax, curve }) => {
      if (inMin === inMax || curve === "exponential" && (outMin <= 0 || outMax <= 0)) {
        output[0] = 0;
        return;
      }
      const position = (finiteOrZero(input[0]) - inMin) / (inMax - inMin);
      if (position <= 0) output[0] = outMin;
      else if (position >= 1) output[0] = outMax;
      else if (curve === "exponential") {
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
  function createSwitch(sampleRate2) {
    let mix2 = 0, target, increment = 0, remaining = 0;
    const tick = (input, output, params, connected) => {
      const selected = Number(connected[2] ? finiteOrZero(input[2]) >= 0.5 : params.default === "b");
      const frames2 = Math.round(params.fade * sampleRate2);
      if (target === void 0 || frames2 === 0) {
        mix2 = target = selected;
        remaining = 0;
      } else {
        if (remaining > 0) mix2 = --remaining ? mix2 + increment : target;
        if (target !== selected) {
          target = selected;
          remaining = frames2;
          increment = (target - mix2) / remaining;
        }
      }
      const a = finiteOrZero(input[0]), b = finiteOrZero(input[1]);
      output[0] = finiteOrZero(a * (1 - mix2) + b * mix2);
    };
    tick.reset = () => {
      target = void 0;
      remaining = 0;
    };
    return tick;
  }
  var utilityKernels = Object.freeze({
    comparator: createComparator,
    "logic-and": createLogic((a, b) => a && b),
    "logic-or": createLogic((a, b) => a || b),
    "logic-xor": createLogic((a, b) => a !== b),
    "gate-delay": createGateDelay,
    attenuverter: createAttenuverter,
    offset: () => (input, output, { value }) => {
      output[0] = finiteOrZero(finiteOrZero(input[0]) + value);
    },
    add: () => (input, output) => {
      output[0] = finiteOrZero(finiteOrZero(input[0]) + finiteOrZero(input[1]));
    },
    multiply: () => (input, output, { gain: gain2 }, connected) => {
      output[0] = finiteOrZero(finiteOrZero(input[0]) * (connected[1] ? finiteOrZero(input[1]) : gain2));
    },
    minmax: () => (input, output) => {
      const a = finiteOrZero(input[0]), b = finiteOrZero(input[1]);
      output[0] = Math.min(a, b);
      output[1] = Math.max(a, b);
    },
    clamp: () => (input, output, { min, max }) => {
      output[0] = min <= max ? Math.min(max, Math.max(min, finiteOrZero(input[0]))) : 0;
    },
    map: createMap,
    switch: createSwitch
  });

  // js/dsp/random.mjs
  var UINT32_RANGE = 4294967296;
  function createRandom(projectSeed, nodeId, moduleSeed = 1) {
    let salt = Math.imul(2166136261 ^ projectSeed >>> 0, 16777619);
    for (let i = 0; i < nodeId.length; i++) {
      salt = Math.imul(salt ^ nodeId.charCodeAt(i), 16777619);
    }
    let current = moduleSeed;
    let state = 0;
    function reset(seed = current) {
      current = seed;
      let mixed = Math.imul(salt ^ seed >>> 0, 2246822507);
      mixed = Math.imul(mixed ^ mixed >>> 16, 3266489909);
      state = mixed ^ mixed >>> 13 || 1831565813;
    }
    function next() {
      state ^= state << 13;
      state ^= state >>> 17;
      state ^= state << 5;
      return (state >>> 0) / UINT32_RANGE;
    }
    reset();
    return { next, reset };
  }

  // js/dsp/kernels/sequencing.mjs
  var START_PATTERN = [60, 62, 64, 67, 69, 67, 64, 62];
  var EDGE = 0.5;
  var PHASE_EPSILON = 1e-9;
  function frames(seconds, sampleRate2) {
    return Math.max(1, Math.round(seconds * sampleRate2));
  }
  function durationWithin(requested, period) {
    return Math.max(1, Math.min(requested, period - 1));
  }
  function pulseTimer() {
    return {
      start: 0,
      end: 0,
      high: false,
      arm(frame, duration, tied = false) {
        this.start = this.high && !tied ? frame + 1 : frame;
        this.end = this.start + duration;
      },
      clear() {
        this.start = this.end = 0;
      },
      read(frame) {
        this.high = frame >= this.start && frame < this.end;
        return this.high ? 1 : 0;
      },
      reset() {
        this.clear();
        this.high = false;
      }
    };
  }
  function inputClock(sampleRate2, options) {
    const firstPeriod = frames(options.period ?? 60 / (options.bpm ?? 120) / 4, sampleRate2);
    let lastEdge = null, clockHigh = false, resetHigh = false;
    return {
      index: -1,
      period: firstPeriod,
      resetEdge: false,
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
      }
    };
  }
  function clock(sampleRate2) {
    const pulse2 = pulseTimer();
    let phase = 0, interval = 1, swingDirection = 1;
    let resetHigh = false, begin = true;
    function process(input, output, params, _connected, frame) {
      const reset = input[0] >= EDGE;
      const restart = begin || reset && !resetHigh;
      resetHigh = reset;
      const rate = params.bpm * Math.round(params.division) / (60 * sampleRate2);
      if (restart || phase >= interval - PHASE_EPSILON) {
        if (restart) {
          phase = 0;
          swingDirection = 1;
          begin = false;
        } else phase = Math.max(0, phase - interval);
        interval = 1 + swingDirection * params.swing;
        swingDirection = -swingDirection;
        const period = Math.ceil((interval - phase) / rate - PHASE_EPSILON);
        pulse2.arm(frame, durationWithin(frames(params.width, sampleRate2), period));
      } else if (phase + rate >= interval - PHASE_EPSILON) {
        pulse2.clear();
      }
      output[0] = pulse2.read(frame);
      phase += rate;
    }
    process.reset = () => {
      phase = 0;
      interval = swingDirection = 1;
      resetHigh = false;
      begin = true;
      pulse2.reset();
    };
    return process;
  }
  function divider(sampleRate2, _state, options) {
    const source = inputClock(sampleRate2, options);
    const pulse2 = pulseTimer();
    function process(input, output, params, _connected, frame) {
      const rising = source.read(input, frame);
      if (source.resetEdge) pulse2.clear();
      if (rising) {
        const division = Math.round(params.division);
        if (source.index % division === Math.round(params.offset) % division) {
          pulse2.arm(frame, durationWithin(frames(params.width, sampleRate2), source.period * division));
        }
      }
      output[0] = pulse2.read(frame);
    }
    process.reset = () => {
      source.reset();
      pulse2.reset();
    };
    return process;
  }
  function sequencer(sampleRate2, state, options, probabilistic) {
    const source = inputClock(sampleRate2, options);
    const pulse2 = pulseTimer();
    const steps = state?.steps;
    const random2 = probabilistic ? createRandom(options.seed, options.nodeId) : null;
    let pitch = 60, tied = false, seed;
    function process(input, output, params, _connected, frame) {
      const rising = source.read(input, frame);
      if (source.resetEdge) {
        pulse2.clear();
        tied = false;
        pitch = 60;
      }
      if (random2 && (source.resetEdge || seed !== params.seed)) {
        seed = params.seed;
        random2.reset(seed);
      }
      if (rising) {
        const index = source.index % Math.round(params.length);
        const step = steps?.[index];
        const note = steps ? step?.pitch : START_PATTERN[index % START_PATTERN.length];
        const roll = random2 ? random2.next() : 0;
        const accepted = !random2 || roll < params.density * (step?.probability ?? 1);
        const enabled = steps ? step?.enabled && step.velocity > 0 : true;
        if (enabled && accepted) {
          pitch = note + (params.transpose ?? 0);
          pulse2.arm(frame, step?.tie ? Infinity : durationWithin(Math.round(source.period * params.gateLength), source.period), tied);
          tied = Boolean(step?.tie);
        } else {
          tied = false;
          pulse2.clear();
        }
      }
      output[0] = pitch;
      output[1] = pulse2.read(frame);
    }
    process.reset = () => {
      source.reset();
      pulse2.reset();
      pitch = 60;
      tied = false;
      seed = void 0;
    };
    return process;
  }
  function euclidean(sampleRate2, _state, options) {
    const source = inputClock(sampleRate2, options);
    const pulse2 = pulseTimer();
    function process(input, output, params, _connected, frame) {
      const rising = source.read(input, frame);
      if (source.resetEdge) pulse2.clear();
      if (rising) {
        const steps = Math.round(params.steps);
        const pulses = Math.min(steps, Math.round(params.pulses));
        const rotated = (source.index % steps + steps - Math.round(params.rotation) % steps) % steps;
        if (rotated * pulses % steps < pulses) {
          pulse2.arm(frame, durationWithin(Math.round(source.period * params.gateLength), source.period));
        } else pulse2.clear();
      }
      output[0] = pulse2.read(frame);
    }
    process.reset = () => {
      source.reset();
      pulse2.reset();
    };
    return process;
  }
  var sequencingKernels = Object.freeze({
    clock,
    "clock-divider": divider,
    "seq-step": (sampleRate2, state, options) => sequencer(sampleRate2, state, options, false),
    "seq-probability": (sampleRate2, state, options) => sequencer(sampleRate2, state, options, true),
    euclidean
  });

  // js/dsp/kernels/music.mjs
  var clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  var probability = (value) => clamp(value, 0, 1);
  function seededDraw({ seed = 0, nodeId = "" }) {
    const rng = createRandom(seed, nodeId);
    let previousSeed;
    function draw(moduleSeed) {
      if (previousSeed !== moduleSeed) {
        rng.reset(moduleSeed);
        previousSeed = moduleSeed;
      }
      return rng.next();
    }
    draw.reset = () => {
      previousSeed = void 0;
    };
    return draw;
  }
  function random(_rate, _state, options) {
    const draw = seededDraw(options);
    let high = false, held;
    function process(input, output, params) {
      const gate = input[0] >= 0.5;
      const min = Math.min(params.min, params.max), max = Math.max(params.min, params.max);
      if (gate && !high) held = min + (max - min) * draw(params.seed);
      high = gate;
      output[0] = clamp(held ?? min, min, max);
    }
    process.reset = () => {
      draw.reset();
      high = false;
      held = void 0;
    };
    return process;
  }
  function routeGate(options, partition) {
    const draw = seededDraw(options);
    let high = false, selected = false;
    function process(input, output, params, connected) {
      const gate = input[0] >= 0.5;
      if (gate && !high) selected = draw(params.seed) < probability(connected[1] ? input[1] : params.probability);
      high = gate;
      output[0] = Number(gate && (partition ? !selected : selected));
      if (partition) output[1] = Number(gate && selected);
    }
    process.reset = () => {
      draw.reset();
      high = selected = false;
    };
    return process;
  }
  function randomWalk(sampleRate2, _state, options) {
    const draw = seededDraw(options);
    let high = false, target, level, delta = 0, remaining = 0;
    function process(input, output, params) {
      if (level === void 0) target = level = params.initial;
      const gate = input[0] >= 0.5;
      if (gate && !high) {
        const nextTarget = target + (2 * draw(params.seed) - 1) * params.step;
        target = nextTarget < 0 ? -nextTarget : nextTarget > 1 ? 2 - nextTarget : nextTarget;
        remaining = Math.round(params.glide * sampleRate2);
        if (remaining) delta = (target - level) / remaining;
        else level = target;
      }
      high = gate;
      if (remaining) level = --remaining ? level + delta : target;
      output[0] = level;
    }
    process.reset = () => {
      draw.reset();
      high = false;
      target = level = void 0;
      remaining = 0;
    };
    return process;
  }
  var scales = {
    chromatic: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
    major: [0, 2, 4, 5, 7, 9, 11],
    minor: [0, 2, 3, 5, 7, 8, 10],
    majorPentatonic: [0, 2, 4, 7, 9],
    minorPentatonic: [0, 3, 5, 7, 10],
    dorian: [0, 2, 3, 5, 7, 9, 10]
  };
  function quantizer() {
    let previous, lastRoot, lastScale;
    function process(input, output, params) {
      const pitch = input[0], root = Math.round(params.root);
      const scale = scales[params.scale];
      const relative = pitch - root;
      const octave2 = Math.floor(relative / 12) * 12;
      const withinOctave = relative - octave2;
      let lower = scale[scale.length - 1] - 12, upper = 12;
      for (let i = 0; i < scale.length; i++) {
        const note = scale[i];
        if (note >= withinOctave) {
          upper = note;
          break;
        }
        lower = note;
      }
      const nearest = root + octave2 + (withinOctave - lower <= upper - withinOctave ? lower : upper);
      if (previous === void 0 || root !== lastRoot || scale !== lastScale || !params.hysteresis || Math.abs(pitch - previous) - Math.abs(pitch - nearest) > 2 * params.hysteresis) {
        previous = nearest;
      }
      lastRoot = root;
      lastScale = scale;
      output[0] = previous;
    }
    process.reset = () => {
      previous = void 0;
    };
    return process;
  }
  function transpose() {
    return (input, output, params) => {
      output[0] = input[0] + params.semitones + 12 * params.octaves + input[1];
    };
  }
  function arpeggiator(sampleRate2, state, options) {
    const draw = seededDraw(options);
    const stored = [...new Set(state?.notes ?? [])].sort((a, b) => a - b);
    const heldIds = new Array(128).fill(void 0), heldPitches = new Float64Array(128);
    const liveNotes = new Float64Array(128), heldCounts = new Uint8Array(128);
    const expanded = new Float64Array(512), indices = new Uint16Array(4);
    const initialInterval = Math.max(1, Math.round(sampleRate2 * (options.period ?? 15 / (options.bpm ?? 120))));
    let count = 0, octaveCount = 0, cursor = 0, pitch = stored[0] ?? 0;
    let gateStart = 0, gateEnd = 0, gateHigh = false;
    let lastEdge = -1, interval = initialInterval, mode;
    let clockHigh = false, resetHigh = false, liveChord = false, chordChanged = true;
    let liveCount = 0;
    function rebuild(octaves) {
      const notes = liveChord ? liveNotes : stored;
      const length = liveChord ? liveCount : stored.length;
      let previous = -Infinity;
      indices.fill(0);
      count = 0;
      while (true) {
        let pitch2 = Infinity, chosenOctave = 0;
        for (let octave2 = 0; octave2 < octaves; octave2++) {
          if (indices[octave2] === length) continue;
          const candidate = notes[indices[octave2]] + 12 * octave2;
          if (candidate < pitch2) {
            pitch2 = candidate;
            chosenOctave = octave2;
          }
        }
        if (pitch2 === Infinity) break;
        indices[chosenOctave]++;
        if (pitch2 === previous) continue;
        expanded[count++] = pitch2;
        previous = pitch2;
      }
      cursor = 0;
      octaveCount = octaves;
      chordChanged = false;
    }
    function restart() {
      draw.reset();
      cursor = gateStart = gateEnd = 0;
      lastEdge = -1;
      interval = initialInterval;
      pitch = stored[0] ?? 0;
    }
    function updateChord(pitch2, change) {
      let index = 0;
      while (index < liveCount && liveNotes[index] < pitch2) index++;
      if (index < liveCount && liveNotes[index] === pitch2) {
        heldCounts[index] += change;
        if (heldCounts[index]) return;
        liveNotes.copyWithin(index, index + 1, liveCount);
        heldCounts.copyWithin(index, index + 1, liveCount);
        liveCount--;
      } else {
        liveNotes.copyWithin(index + 1, index, liveCount);
        heldCounts.copyWithin(index + 1, index, liveCount);
        liveNotes[index] = pitch2;
        heldCounts[index] = 1;
        liveCount++;
      }
      chordChanged = true;
    }
    function process(input, output, params, _connected, frame) {
      const clock2 = input[0] >= 0.5, reset = input[1] >= 0.5;
      if (reset && !resetHigh) restart();
      resetHigh = reset;
      if (clock2 && !clockHigh) {
        if (lastEdge >= 0) interval = frame - lastEdge;
        lastEdge = frame;
        const octaves = clamp(Math.round(params.octaves), 1, 4);
        if (chordChanged || octaveCount !== octaves) rebuild(octaves);
        if (mode !== params.mode) {
          cursor = 0;
          mode = params.mode;
        }
        if (count) {
          let index = cursor;
          let cycle = count;
          if (mode === "down") index = count - 1 - cursor;
          if (mode === "upDown" && count > 1) {
            cycle = 2 * (count - 1);
            index = Math.min(cursor, cycle - cursor);
          }
          if (mode === "random") index = Math.floor(draw(params.seed) * count);
          pitch = expanded[index];
          cursor = (cursor + 1) % cycle;
          const duration = Math.max(1, Math.min(Math.round(interval * params.gateLength), interval - 1));
          gateStart = gateHigh ? frame + 1 : frame;
          gateEnd = gateStart + duration;
        }
      }
      clockHigh = clock2;
      output[0] = pitch;
      gateHigh = frame >= gateStart && frame < gateEnd;
      output[1] = Number(gateHigh);
    }
    process.reset = () => {
      restart();
      heldIds.fill(void 0);
      liveCount = 0;
      clockHigh = resetHigh = liveChord = gateHigh = false;
      chordChanged = true;
    };
    process.command = (command) => {
      if (command.type === "all-notes-off") {
        if (!liveChord) return;
        heldIds.fill(void 0);
        liveCount = 0;
        gateEnd = 0;
        chordChanged = true;
      } else {
        const { pitch: pitch2, down, noteId = pitch2 } = command;
        if (command.type !== "note" || !Number.isFinite(pitch2) || pitch2 < 0 || pitch2 > 127) return;
        let slot = heldIds.indexOf(noteId);
        if (slot >= 0) {
          if (down && heldPitches[slot] === pitch2) return;
          updateChord(heldPitches[slot], -1);
          heldIds[slot] = void 0;
        }
        if (down) {
          if (slot < 0) slot = heldIds.indexOf(void 0);
          if (slot < 0) return;
          if (!liveChord) {
            liveChord = true;
            gateEnd = 0;
          }
          heldIds[slot] = noteId;
          heldPitches[slot] = pitch2;
          updateChord(pitch2, 1);
        }
        if (!liveChord) return;
        if (!liveCount) gateEnd = 0;
      }
    };
    return process;
  }
  var musicKernels = Object.freeze({
    random,
    chance: (_rate, _state, options) => routeGate(options, false),
    "random-walk": randomWalk,
    bernoulli: (_rate, _state, options) => routeGate(options, true),
    quantizer,
    transpose,
    arpeggiator
  });

  // js/dsp/kernels/note-input.mjs
  var NOTE_LIMIT = 128;
  var CENTER_PITCH = 60;
  function noteInput() {
    const ids = new Array(NOTE_LIMIT).fill(void 0);
    const pitches = new Float64Array(NOTE_LIMIT);
    const velocities = new Float64Array(NOTE_LIMIT);
    const order = new Float64Array(NOTE_LIMIT);
    let sequence = 0;
    let selected = -1;
    let selectedOrder = 0;
    let selectedPitch = CENTER_PITCH;
    let priority;
    let dirty = false;
    function select(nextPriority) {
      let next = -1;
      for (let slot = 0; slot < NOTE_LIMIT; slot++) {
        if (ids[slot] === void 0) continue;
        if (next === -1) {
          next = slot;
          continue;
        }
        const difference = pitches[slot] - pitches[next];
        if (nextPriority === "low" && difference < 0 || nextPriority === "high" && difference > 0 || (nextPriority === "last" || difference === 0) && order[slot] > order[next]) next = slot;
      }
      return next;
    }
    function tick(_input, output, params) {
      let retrigger = false;
      if (dirty || priority !== params.priority) {
        priority = params.priority;
        const next = select(priority);
        if (next !== -1) {
          retrigger = !params.legato && selected !== -1 && selectedOrder !== order[next];
          selectedOrder = order[next];
          selectedPitch = pitches[next];
        }
        selected = next;
        dirty = false;
      }
      output[0] = selectedPitch + 12 * params.octave;
      output[1] = selected !== -1 && !retrigger ? 1 : 0;
      output[2] = selected !== -1 ? velocities[selected] : 0;
    }
    tick.command = (command) => {
      if (command.type === "all-notes-off") {
        ids.fill(void 0);
        selected = -1;
        dirty = false;
        return true;
      }
      const { pitch, velocity, down, noteId = pitch } = command;
      const validId = noteId === pitch || Number.isSafeInteger(noteId) || typeof noteId === "string" && noteId.length > 0 && noteId.length <= 80;
      if (command.type !== "note" || typeof down !== "boolean" || !Number.isFinite(pitch) || pitch < 0 || pitch > 127 || !validId || down && (!Number.isFinite(velocity) || velocity < 0 || velocity > 1)) return false;
      let slot = ids.indexOf(noteId);
      if (!down || velocity === 0) {
        if (slot === -1) return false;
        ids[slot] = void 0;
      } else {
        if (slot === -1) slot = ids.indexOf(void 0);
        if (slot === -1) return false;
        ids[slot] = noteId;
        pitches[slot] = pitch;
        velocities[slot] = velocity;
        order[slot] = ++sequence;
      }
      dirty = true;
      return true;
    };
    tick.reset = () => {
      ids.fill(void 0);
      selected = -1;
      selectedOrder = 0;
      selectedPitch = CENTER_PITCH;
      sequence = 0;
      dirty = false;
    };
    return tick;
  }

  // js/dsp/control-block.mjs
  var CONTROL_SLOTS = ["p0", "p1", "p2", "p3", "p4"];
  var kernels = { ...modulationKernels, ...utilityKernels, ...sequencingKernels, ...musicKernels, "note-input": noteInput };
  var COMMAND_LIMIT = 128;
  function sampleAt(values, index, fallback) {
    if (!values || values.length === 0) return fallback;
    return values.length === 1 ? values[0] : values[index];
  }
  function createControlBlock(options, sampleRate2) {
    const { moduleId, inputKinds, outputCount, revision, numericNames } = options;
    const kernel = kernels[moduleId](sampleRate2, options.state, options);
    const values = { ...options.params };
    const connected = Uint8Array.from(options.connected);
    const inputs = new Float64Array(inputKinds.length);
    const outputs = new Float64Array(outputCount);
    const vectors = new Array(numericNames.length);
    const commands = new Array(COMMAND_LIMIT);
    const score = options.noteEvents ?? [];
    const edits = options.parameterEvents ?? [];
    let next = 0, size = 0, running = false, disposed = false, origin = 0, noteIndex = 0, editIndex = 0;
    function receive(command) {
      if (!command || command.revision !== revision) return false;
      if (command.type === "dispose") {
        disposed = true;
        return true;
      }
      if (!Number.isSafeInteger(command.frame) || command.frame < 0) return false;
      if (command.type === "note") {
        if (!kernel.command || !Number.isFinite(command.pitch) || command.pitch < 0 || command.pitch > 127 || !Number.isFinite(command.velocity) || command.velocity < 0 || command.velocity > 1 || typeof command.down !== "boolean") return false;
      } else if (command.type === "all-notes-off") {
        if (!kernel.command) return false;
      } else if (command.type !== "reset" && (command.type !== "parameter" || !Object.hasOwn(values, command.name) || numericNames.includes(command.name))) return false;
      if (next) {
        commands.copyWithin(0, next, size);
        size -= next;
        next = 0;
      }
      if (size === COMMAND_LIMIT) return false;
      let index = size++;
      while (index && commands[index - 1].frame > command.frame) {
        commands[index] = commands[index - 1];
        index--;
      }
      commands[index] = command;
      return true;
    }
    function processBlock(inlets, outlets, parameters, firstFrame) {
      if (disposed) return false;
      const frames2 = outlets[0]?.[0]?.length ?? 0;
      for (let slot = 0; slot < vectors.length; slot++) vectors[slot] = parameters[CONTROL_SLOTS[slot]];
      for (let frame = 0; frame < frames2; frame++) {
        const absoluteFrame = firstFrame + frame;
        const active = sampleAt(parameters.run, frame, 0) >= 0.5;
        if (active) {
          for (let slot = 0; slot < vectors.length; slot++) {
            const key = numericNames[slot];
            values[key] = sampleAt(vectors[slot], frame, values[key]);
          }
          if (!running) {
            origin = absoluteFrame;
            noteIndex = 0;
            kernel.reset?.(values);
          }
          while (editIndex < edits.length && edits[editIndex].frame <= absoluteFrame) {
            const edit = edits[editIndex++];
            values[edit.name] = edit.value;
          }
          while (noteIndex < score.length && score[noteIndex].frame <= absoluteFrame - origin) {
            kernel.command?.(score[noteIndex++], values);
          }
        }
        while (next < size && commands[next].frame <= absoluteFrame) {
          const command = commands[next];
          commands[next++] = void 0;
          if (command.type === "reset") kernel.reset?.(values);
          else if (command.type === "parameter") values[command.name] = command.value;
          else kernel.command?.(command, values);
        }
        if (active) {
          for (let index = 0; index < inputs.length; index++) {
            const channels = inlets[index];
            let signal2 = channels?.[0]?.[frame] ?? 0;
            if (!Number.isFinite(signal2)) signal2 = 0;
            if (inputKinds[index] === "audio") {
              signal2 = Math.abs(signal2);
              for (let channel = 1; channel < (channels?.length ?? 0); channel++) {
                const value = channels[channel][frame];
                if (Number.isFinite(value)) signal2 = Math.max(signal2, Math.abs(value));
              }
            }
            inputs[index] = signal2;
          }
          kernel(inputs, outputs, values, connected, absoluteFrame);
        }
        running = active;
        for (let index = 0; index < outputs.length; index++) {
          const channel = outlets[index]?.[0];
          if (channel) {
            const sample = Math.fround(outputs[index]);
            channel[frame] = active && Number.isFinite(sample) ? sample : 0;
          }
        }
      }
      return true;
    }
    return { receive, processBlock };
  }

  // js/dsp/delay-line.mjs
  var MAX_FLOAT32 = 34028234663852886e22;
  function createDelayLine(maxDelaySamples) {
    if (!Number.isFinite(maxDelaySamples) || maxDelaySamples < 1) {
      throw new RangeError("Delay line capacity must be at least one frame.");
    }
    const history = new Float32Array(Math.ceil(maxDelaySamples) + 1);
    let cursor = 0;
    return {
      read(delaySamples) {
        const delay = delaySamples >= 1 ? Math.min(delaySamples, maxDelaySamples) : 1;
        const whole = Math.floor(delay);
        let newer = cursor - whole;
        if (newer < 0) newer += history.length;
        const older = newer === 0 ? history.length - 1 : newer - 1;
        return history[newer] + (history[older] - history[newer]) * (delay - whole);
      },
      write(sample) {
        const amplitude = Math.abs(sample);
        history[cursor] = amplitude >= 1e-20 && amplitude <= MAX_FLOAT32 ? sample : 0;
        if (++cursor === history.length) cursor = 0;
      }
    };
  }
  function createSmoother(sampleRate2, timeSeconds, initialValue) {
    const amount = -Math.expm1(-1 / (sampleRate2 * timeSeconds));
    let value = initialValue;
    return (target) => {
      if (value === void 0 || Math.abs(target - value) <= 1e-10 * (1 + Math.abs(target))) value = target;
      else value += amount * (target - value);
      return value;
    };
  }
  function mix(dry, wet, amount) {
    return (1 - amount) * dry + amount * wet;
  }

  // js/dsp/kernels/advanced-delay.mjs
  var TWO_PI = 2 * Math.PI;
  function createAllpass(sampleRate2, initial) {
    const capacity = Math.max(1, sampleRate2 * 0.25);
    const left = createDelayLine(capacity);
    const right = createDelayLine(capacity);
    const time = createSmoother(sampleRate2, 0.02, initial?.time);
    const coefficient = createSmoother(sampleRate2, 5e-3, initial?.coefficient);
    const wet = createSmoother(sampleRate2, 5e-3, initial?.wet);
    const kernel = { left: 0, right: 0, process };
    function process(inputL, inputR, params) {
      const delay = time(params.time) * sampleRate2;
      const gain2 = coefficient(params.coefficient);
      const amount = wet(params.wet);
      const outputL = left.read(delay) - gain2 * inputL;
      const outputR = right.read(delay) - gain2 * inputR;
      left.write(inputL + gain2 * outputL);
      right.write(inputR + gain2 * outputR);
      kernel.left = mix(inputL, outputL, amount);
      kernel.right = mix(inputR, outputR, amount);
    }
    return kernel;
  }
  function createComb(sampleRate2, initial) {
    const capacity = Math.max(1, sampleRate2 / 20);
    const left = createDelayLine(capacity);
    const right = createDelayLine(capacity);
    const frequency = createSmoother(sampleRate2, 8e-3, initial?.frequency);
    const feedback = createSmoother(sampleRate2, 5e-3, initial?.feedback);
    const damping = createSmoother(sampleRate2, 5e-3, initial?.damping);
    const wet = createSmoother(sampleRate2, 5e-3, initial?.wet);
    let dampedL = 0, dampedR = 0;
    const kernel = { left: 0, right: 0, process };
    function process(inputL, inputR, params) {
      const delay = sampleRate2 / frequency(params.frequency);
      const gain2 = feedback(params.feedback);
      const pole = 0.99 * damping(params.damping);
      const amount = wet(params.wet);
      const outputL = left.read(delay);
      const outputR = right.read(delay);
      dampedL = (1 - pole) * outputL + pole * dampedL;
      dampedR = (1 - pole) * outputR + pole * dampedR;
      left.write(inputL + gain2 * dampedL);
      right.write(inputR + gain2 * dampedR);
      kernel.left = mix(inputL, outputL, amount);
      kernel.right = mix(inputR, outputR, amount);
    }
    return kernel;
  }
  function createModulatedDelay(sampleRate2, initial) {
    const capacity = Math.max(1, sampleRate2 * 1.05);
    const left = createDelayLine(capacity);
    const right = createDelayLine(capacity);
    const time = createSmoother(sampleRate2, 0.02, initial?.time);
    const depth = createSmoother(sampleRate2, 0.01, initial?.depth);
    const rate = createSmoother(sampleRate2, 0.01, initial?.rate);
    const feedback = createSmoother(sampleRate2, 5e-3, initial?.feedback);
    const wet = createSmoother(sampleRate2, 5e-3, initial?.wet);
    const phaseStep = TWO_PI / sampleRate2;
    let phase = 0, feedbackGain = 0, delayedL = 0, delayedR = 0;
    const kernel = { left: 0, right: 0, process, read, write };
    function read(params) {
      const center = time(params.time) * sampleRate2;
      const offset = depth(params.depth) * sampleRate2 * Math.sin(phase);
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
  var delayKernels = Object.freeze({
    "allpass": createAllpass,
    "filter-comb": createComb,
    "delay-mod": createModulatedDelay
  });

  // js/dsp/kernels/advanced-pitch.mjs
  var octave = Math.LN2 / 12;
  function transposedDelay(sampleRate2, maxWindow, initialShift, initialWindow) {
    const maxDelay = Math.ceil(sampleRate2 * maxWindow) + 1;
    const leftDelay = createDelayLine(maxDelay);
    const rightDelay = createDelayLine(maxDelay);
    let shift = initialShift;
    let ratio = Math.exp(octave * shift);
    const smoothRatio = createSmoother(sampleRate2, 0.015, ratio);
    const smoothWindow = createSmoother(sampleRate2, 0.025, initialWindow * sampleRate2);
    let phase = 0.5;
    const delay = {
      left: 0,
      right: 0,
      process(left, right, semitones, seconds, feedback) {
        if (semitones !== shift) {
          shift = semitones;
          ratio = Math.exp(octave * shift);
        }
        const window = smoothWindow(seconds * sampleRate2);
        const second = phase < 0.5 ? phase + 0.5 : phase - 0.5;
        const delayA = 1 + phase * window;
        const delayB = 1 + second * window;
        const blend = 0.5 - 0.5 * Math.cos(2 * Math.PI * phase);
        delay.left = mix(leftDelay.read(delayB), leftDelay.read(delayA), blend);
        delay.right = mix(rightDelay.read(delayB), rightDelay.read(delayA), blend);
        leftDelay.write(left + feedback * delay.left);
        rightDelay.write(right + feedback * delay.right);
        phase += (1 - smoothRatio(ratio)) / window;
        if (phase < 0) phase += 1;
        if (phase >= 1) phase -= 1;
      }
    };
    return delay;
  }
  function pitchShift(sampleRate2, initial) {
    const delay = transposedDelay(sampleRate2, 0.3, initial.shift, initial.windowSize);
    const smoothFeedback = createSmoother(sampleRate2, 0.015, initial.feedback);
    const smoothWet = createSmoother(sampleRate2, 0.01, initial.wet);
    const kernel = {
      left: 0,
      right: 0,
      process(left, right, params) {
        delay.process(left, right, params.shift, params.windowSize, smoothFeedback(params.feedback));
        const wet = smoothWet(params.wet);
        kernel.left = mix(left, delay.left, wet);
        kernel.right = mix(right, delay.right, wet);
      }
    };
    return kernel;
  }
  function diffuser(frames2, coefficient) {
    const line = createDelayLine(frames2);
    return (input) => {
      const output = line.read(frames2) - coefficient * input;
      line.write(input + coefficient * output);
      return output;
    };
  }
  function boundedFeedback(value) {
    const magnitude = Math.abs(value);
    if (magnitude < 1e-20) return 0;
    if (magnitude <= 1) return value;
    const excess = magnitude - 1;
    return Math.sign(value) * (1 + 0.5 * excess / (0.5 + excess));
  }
  function shimmer(sampleRate2, initial) {
    const frames2 = (seconds) => Math.max(1, Math.round(seconds * sampleRate2));
    const m0 = frames2(0.0297), m1 = frames2(0.0371), m2 = frames2(0.0411), m3 = frames2(0.0437);
    const line0 = createDelayLine(m0), line1 = createDelayLine(m1);
    const line2 = createDelayLine(m2), line3 = createDelayLine(m3);
    const diffuseLeft1 = diffuser(frames2(37e-4), 0.58), diffuseLeft2 = diffuser(frames2(0.0127), 0.47);
    const diffuseRight1 = diffuser(frames2(53e-4), 0.58), diffuseRight2 = diffuser(frames2(91e-4), 0.47);
    const pitchWindow = 0.08;
    const pitch = transposedDelay(sampleRate2, pitchWindow, initial.shift, pitchWindow);
    const smoothWet = createSmoother(sampleRate2, 0.01, initial.wet);
    const smoothFeedback = createSmoother(sampleRate2, 0.025, initial.feedback);
    const loss = (frames3, seconds) => Math.exp(-Math.LN10 * 3 * frames3 / (seconds * sampleRate2));
    let decay = initial.decay;
    let g0 = loss(m0, decay), g1 = loss(m1, decay), g2 = loss(m2, decay), g3 = loss(m3, decay);
    const smoothG0 = createSmoother(sampleRate2, 0.04, g0), smoothG1 = createSmoother(sampleRate2, 0.04, g1);
    const smoothG2 = createSmoother(sampleRate2, 0.04, g2), smoothG3 = createSmoother(sampleRate2, 0.04, g3);
    const damping = 1 - Math.exp(-2 * Math.PI * Math.min(5200, sampleRate2 * 0.35) / sampleRate2);
    let a = 0, b = 0, c = 0, d = 0;
    const kernel = {
      left: 0,
      right: 0,
      process(left, right, params) {
        if (params.decay !== decay) {
          decay = params.decay;
          g0 = loss(m0, decay);
          g1 = loss(m1, decay);
          g2 = loss(m2, decay);
          g3 = loss(m3, decay);
        }
        const read0 = line0.read(m0), read1 = line1.read(m1);
        const read2 = line2.read(m2), read3 = line3.read(m3);
        a += damping * (read0 - a);
        b += damping * (read1 - b);
        c += damping * (read2 - c);
        d += damping * (read3 - d);
        pitch.process((a + c) * 0.5, (b + d) * 0.5, params.shift, pitchWindow, 0);
        const feedback = smoothFeedback(params.feedback);
        const feedLeft = 0.3 * diffuseLeft2(diffuseLeft1(left));
        const feedRight = 0.3 * diffuseRight2(diffuseRight1(right));
        line0.write(feedLeft + smoothG0(g0) * boundedFeedback(mix(0.78 * a + 0.22 * b, pitch.left, feedback)));
        line1.write(feedRight + smoothG1(g1) * boundedFeedback(mix(0.78 * b - 0.22 * c, pitch.right, feedback)));
        line2.write(feedLeft + smoothG2(g2) * boundedFeedback(mix(0.78 * c + 0.22 * d, pitch.right, feedback)));
        line3.write(feedRight + smoothG3(g3) * boundedFeedback(mix(0.78 * d - 0.22 * a, -pitch.left, feedback)));
        const wet = smoothWet(params.wet);
        kernel.left = mix(left, (read0 + read2) * 0.5, wet);
        kernel.right = mix(right, (read1 + read3) * 0.5, wet);
      }
    };
    return kernel;
  }
  var pitchKernels = Object.freeze({
    "pitch-shift": pitchShift,
    "reverb-shimmer": shimmer
  });

  // js/dsp/kernels/advanced-shaping.mjs
  var TABLE_SIZE = 1024;
  var TABLE_MASK = TABLE_SIZE - 1;
  var MIP_COUNT = 8;
  var BANKS = ["harmonic", "hollow", "metallic"];
  var TAU2 = 2 * Math.PI;
  var DECIMATOR_DELAY = 6;
  var gain = (decibels) => 10 ** (decibels / 20);
  var fundamental = (harmonic) => harmonic === 1 ? 1 : 0;
  var triangle = (harmonic) => harmonic % 2 ? (harmonic % 4 === 1 ? 1 : -1) / harmonic ** 2 : 0;
  var saw = (harmonic) => (harmonic % 2 ? 1 : -1) / harmonic;
  var pulse = (width) => (harmonic) => Math.sin(Math.PI * width * harmonic) / (harmonic * Math.sin(Math.PI * width));
  var metallic = (accents) => (harmonic) => harmonic === 1 ? 0.65 : accents[harmonic] ?? 0;
  var bankFrames = [
    [fundamental, triangle, saw],
    [triangle, pulse(0.5), pulse(0.23)],
    [metallic({ 2: 0.35, 5: 0.58, 8: 0.45 }), metallic({ 3: 0.44, 7: 0.65, 11: 0.53 }), metallic({ 4: 0.58, 9: 0.67, 17: 0.52, 23: 0.23 })]
  ];
  function buildTables() {
    const sine = Float64Array.from({ length: TABLE_SIZE }, (_, i) => Math.sin(TAU2 * i / TABLE_SIZE));
    return bankFrames.map((frames2) => frames2.map((partial) => {
      const sum = new Float64Array(TABLE_SIZE), tables2 = [];
      let peak = 1;
      for (let band = 0, harmonic = 1; band < MIP_COUNT; band++) {
        for (; harmonic <= 2 ** band; harmonic++) {
          const weight = partial(harmonic);
          if (Math.abs(weight) < 1e-12) continue;
          for (let i = 0; i < TABLE_SIZE; i++) sum[i] += weight * sine[i * harmonic & TABLE_MASK];
        }
        for (const value of sum) peak = Math.max(peak, Math.abs(value));
        tables2.push(Float32Array.from(sum));
      }
      for (const table of tables2) for (let i = 0; i < TABLE_SIZE; i++) table[i] /= peak;
      return tables2;
    }));
  }
  var tables;
  function phaseValue(table, index, fraction) {
    return table[index] + fraction * (table[index + 1 & TABLE_MASK] - table[index]);
  }
  function bandValue(frame, index, fraction, lower, upper, blend) {
    const low = phaseValue(frame[lower], index, fraction);
    return lower === upper ? low : low + blend * (phaseValue(frame[upper], index, fraction) - low);
  }
  function createWavetable(sampleRate2, initial) {
    tables ?? (tables = buildTables());
    const smoothTilt = createSmoother(sampleRate2, 1e-3, initial.position);
    const smoothVolume = createSmoother(sampleRate2, 5e-3, gain(initial.volume));
    const selectWeight = 1 - Math.exp(-1 / (2e-3 * sampleRate2));
    const weights = Float64Array.from(BANKS, (bank) => Number(bank === initial.bank));
    let phase = 0, volume, amplitude, requestedFrequency, frequency, lower = 0, upper = 0, blend = 0;
    const kernel = { left: 0, right: 0, process(_left, _right, params) {
      if (params.frequency !== requestedFrequency) {
        requestedFrequency = params.frequency;
        frequency = Math.min(requestedFrequency, 0.48 * sampleRate2);
        const band = Math.max(0, Math.log2(0.48 * sampleRate2 / frequency));
        upper = Math.min(MIP_COUNT - 1, Math.floor(band));
        lower = Math.max(0, upper - 1);
        blend = Math.min(1, band - upper);
      }
      if (params.volume !== volume) {
        volume = params.volume;
        amplitude = gain(volume);
      }
      const position = smoothTilt(params.position) * (bankFrames[0].length - 1);
      const frame = Math.min(Math.floor(position), bankFrames[0].length - 2);
      const morph = position - frame;
      const index = Math.floor(phase), fraction = phase - index;
      let signal2 = 0;
      for (let bank = 0; bank < BANKS.length; bank++) {
        const target = Number(BANKS[bank] === params.bank);
        let weight = weights[bank] + selectWeight * (target - weights[bank]);
        if (Math.abs(target - weight) < 1e-7) weight = target;
        weights[bank] = weight;
        if (weight === 0) continue;
        const first = bandValue(tables[bank][frame], index, fraction, lower, upper, blend);
        const next = bandValue(tables[bank][frame + 1], index, fraction, lower, upper, blend);
        signal2 += weight * (first + morph * (next - first));
      }
      phase += frequency * TABLE_SIZE / sampleRate2;
      if (phase >= TABLE_SIZE) phase -= TABLE_SIZE;
      kernel.left = kernel.right = signal2 * smoothVolume(amplitude);
    } };
    return kernel;
  }
  function decimatorTaps(factor) {
    const half = DECIMATOR_DELAY * factor;
    const cutoff = 0.43 / factor;
    const taps = new Float64Array(2 * half + 1);
    let sum = 0;
    for (let i = -half; i <= half; i++) {
      const sinc = i === 0 ? 2 * cutoff : Math.sin(TAU2 * cutoff * i) / (Math.PI * i);
      const window = 0.42 + 0.5 * Math.cos(Math.PI * i / half) + 0.08 * Math.cos(TAU2 * i / half);
      sum += taps[i + half] = sinc * window;
    }
    for (let i = 0; i < taps.length; i++) taps[i] /= sum;
    return taps;
  }
  var TAPS_2X = decimatorTaps(2);
  var TAPS_4X = decimatorTaps(4);
  function createDecimator(taps) {
    const count = taps.length;
    const left = new Float64Array(count), right = new Float64Array(count);
    let cursor = 0;
    return {
      push(a, b) {
        left[cursor] = a;
        right[cursor] = b;
        if (++cursor === count) cursor = 0;
      },
      fill(a, b) {
        left.fill(a);
        right.fill(b);
      },
      read(target) {
        let a = 0, b = 0, index = cursor;
        for (let i = 0; i < count; i++) {
          a += taps[i] * left[index];
          b += taps[i] * right[index];
          if (++index === count) index = 0;
        }
        target.left = a;
        target.right = b;
      }
    };
  }
  function createLadderChannel() {
    let z1 = 0, z2 = 0, z3 = 0, z4 = 0;
    return (input, g, g2, g3, g4, drive, resonance) => {
      const feedback = (1 - g) * (g3 * z1 + g2 * z2 + g * z3 + z4);
      const driveMinusFeedback = input * drive - resonance * feedback;
      const magnitude = Math.abs(driveMinusFeedback);
      const loop = resonance * g4;
      const difference = magnitude - loop;
      const saturated = 2 * driveMinusFeedback / (1 + magnitude + loop + Math.sqrt(difference * difference + 2 * (magnitude + loop) + 1));
      const y1 = z1 + g * (saturated - z1);
      const y2 = z2 + g * (y1 - z2);
      const y3 = z3 + g * (y2 - z3);
      const y4 = z4 + g * (y3 - z4);
      z1 += 2 * (y1 - z1);
      z2 += 2 * (y2 - z2);
      z3 += 2 * (y3 - z3);
      z4 += 2 * (y4 - z4);
      return y4;
    };
  }
  function createLadder(sampleRate2, initial) {
    const cutoff = createSmoother(sampleRate2, 1e-3, initial.frequency);
    const drive = createSmoother(sampleRate2, 5e-3, initial.drive);
    const resonance = createSmoother(sampleRate2, 3e-3, initial.resonance);
    const left = createLadderChannel(), right = createLadderChannel();
    const downsample = createDecimator(TAPS_2X);
    const transition = Math.max(1, Math.round(2e-3 * sampleRate2));
    let factor = initial.quality === "high" ? 2 : 1, frequency, g, g2, g3, g4;
    let fromLeft = 0, fromRight = 0, previousLeft = 0, previousRight = 0, remaining = 0;
    const kernel = { left: 0, right: 0, process(inputLeft, inputRight, params) {
      const quality = params.quality === "high" ? 2 : 1;
      if (quality !== factor) {
        downsample.fill(kernel.left, kernel.right);
        fromLeft = kernel.left;
        fromRight = kernel.right;
        remaining = transition;
        factor = quality;
        frequency = void 0;
      }
      const hz = Math.min(0.45 * sampleRate2, cutoff(params.frequency));
      if (hz !== frequency) {
        frequency = hz;
        const tangent = Math.tan(Math.PI * hz / (sampleRate2 * factor));
        g = tangent / (1 + tangent);
        g2 = g * g;
        g3 = g2 * g;
        g4 = g2 * g2;
      }
      const d = drive(params.drive), k = 4 * resonance(params.resonance);
      if (factor === 2) {
        downsample.push(
          left((inputLeft + previousLeft) * 0.5, g, g2, g3, g4, d, k),
          right((inputRight + previousRight) * 0.5, g, g2, g3, g4, d, k)
        );
        downsample.push(left(inputLeft, g, g2, g3, g4, d, k), right(inputRight, g, g2, g3, g4, d, k));
        downsample.read(kernel);
      } else {
        kernel.left = left(inputLeft, g, g2, g3, g4, d, k);
        kernel.right = right(inputRight, g, g2, g3, g4, d, k);
      }
      previousLeft = inputLeft;
      previousRight = inputRight;
      if (remaining) {
        const blend = --remaining / transition;
        kernel.left += blend * (fromLeft - kernel.left);
        kernel.right += blend * (fromRight - kernel.right);
      }
    } };
    return kernel;
  }
  function foldSample(value) {
    const phase = (value + 1) % 4;
    return phase < 0 ? 1 - Math.abs(phase + 2) : 1 - Math.abs(phase - 2);
  }
  function createWavefolder(sampleRate2, initial, factor = 4) {
    const downsample = factor === 4 ? createDecimator(TAPS_4X) : null;
    const smoothFold = createSmoother(sampleRate2, 4e-3, initial.fold);
    const smoothBias = createSmoother(sampleRate2, 6e-3, initial.bias);
    const smoothWet = createSmoother(sampleRate2, 5e-3, initial.wet);
    const smoothGain = createSmoother(sampleRate2, 5e-3, gain(initial.output));
    const dcPole = Math.exp(-TAU2 * 8 / sampleRate2);
    let previousLeft = 0, previousRight = 0, previousWetLeft = 0, previousWetRight = 0;
    let dcLeft = 0, dcRight = 0, level, amplitude;
    const kernel = { left: 0, right: 0, process(inputLeft, inputRight, params) {
      const fold = smoothFold(params.fold), bias = smoothBias(params.bias);
      const silence = foldSample(bias);
      if (level !== params.output) {
        level = params.output;
        amplitude = gain(level);
      }
      if (downsample) {
        for (let part = 1; part <= 4; part++) {
          const step = part * 0.25;
          downsample.push(
            foldSample((previousLeft + step * (inputLeft - previousLeft)) * fold + bias) - silence,
            foldSample((previousRight + step * (inputRight - previousRight)) * fold + bias) - silence
          );
        }
        downsample.read(kernel);
      } else {
        kernel.left = foldSample(inputLeft * fold + bias) - silence;
        kernel.right = foldSample(inputRight * fold + bias) - silence;
      }
      previousLeft = inputLeft;
      previousRight = inputRight;
      dcLeft = kernel.left - previousWetLeft + dcPole * dcLeft;
      dcRight = kernel.right - previousWetRight + dcPole * dcRight;
      previousWetLeft = kernel.left;
      previousWetRight = kernel.right;
      const wet = smoothWet(params.wet), volume = smoothGain(amplitude);
      kernel.left = (1 - wet) * inputLeft + wet * dcLeft * volume;
      kernel.right = (1 - wet) * inputRight + wet * dcRight * volume;
    } };
    return kernel;
  }
  var shapingKernels = {
    "osc-wavetable": createWavetable,
    "filter-ladder": createLadder,
    wavefolder: createWavefolder
  };

  // js/dsp/advanced-block.mjs
  var kernels2 = { ...delayKernels, ...pitchKernels, ...shapingKernels };
  var COMMAND_LIMIT2 = 128;
  var clamp2 = (value, min, max) => Math.min(max, Math.max(min, value));
  var finite = (value) => Number.isFinite(value) ? value : 0;
  function samples(input, channel, frame) {
    return finite((input?.[channel] ?? input?.[0])?.[frame]);
  }
  function controlledValue(input, value) {
    if (input.transform === "midi-to-hz") value = 440 * 2 ** ((clamp2(value, -200, 200) - 69) / 12);
    if (input.transform === "normalized-range") value = input.min + clamp2(value, 0, 1) * (input.max - input.min);
    return clamp2(value, input.min, input.max);
  }
  function createAdvancedBlock({ records, revision }, sampleRate2) {
    const nodes = records.map((record) => ({
      ...record,
      base: { ...record.params },
      params: { ...record.params },
      kernel: record.moduleId === "mixer" ? { left: 0, right: 0 } : kernels2[record.moduleId](sampleRate2, record.params)
    }));
    const readers = nodes.filter((node) => node.delayed);
    const work = nodes.filter((node) => !node.delayed);
    const edits = nodes.flatMap((node, index) => (node.edits ?? []).map((edit) => ({ ...edit, index }))).sort((a, b) => a.frame - b.frame);
    const commands = new Array(COMMAND_LIMIT2);
    const toFloat = (value) => finite(Math.fround(value));
    let next = 0, count = 0, disposed = false, editIndex = 0;
    function receive(command) {
      if (!command || command.revision !== revision) return false;
      if (command.type === "dispose") {
        disposed = true;
        return true;
      }
      const node = nodes[command.node];
      if (command.type !== "parameter" || !node || !Object.hasOwn(node.base, command.name) || !Number.isSafeInteger(command.frame) || command.frame < 0 || typeof command.value !== typeof node.base[command.name] || typeof command.value === "number" && !Number.isFinite(command.value) || node.delayed && command.name === "wet" && command.value !== 1) return false;
      if (next) {
        commands.copyWithin(0, next, count);
        count -= next;
        next = 0;
      }
      for (let i = count - 1; i >= 0 && commands[i].frame >= command.frame; i--) {
        const pending = commands[i];
        if (pending.frame === command.frame && pending.node === command.node && pending.name === command.name) {
          commands[i] = command;
          return true;
        }
      }
      if (count === COMMAND_LIMIT2) return false;
      let index = count++;
      while (index > 0 && commands[index - 1].frame > command.frame) {
        commands[index] = commands[index - 1];
        index--;
      }
      commands[index] = command;
      return true;
    }
    function inputSample(input, inputs, channel, frame) {
      if (input.source !== void 0) {
        const source = nodes[input.source].kernel;
        return channel ? source.right : source.left;
      }
      return samples(inputs[input.index], channel, frame);
    }
    function updateControls(node, inputs, frame) {
      for (let i = 0; i < node.controls.length; i++) {
        const input = node.controls[i];
        const channels = inputs[input.index];
        node.params[input.parameter] = channels?.length ? controlledValue(input, samples(channels, 0, frame)) : node.base[input.parameter];
      }
    }
    function processNode(node, inputs, frame) {
      const { audio, kernel, params } = node;
      if (node.moduleId === "mixer") {
        let left = 0, right = 0;
        for (let i = 0; i < audio.length; i++) {
          const input = audio[i];
          const level = params[input.level];
          left += level * inputSample(input, inputs, 0, frame);
          right += level * inputSample(input, inputs, 1, frame);
        }
        kernel.left = left * params.master;
        kernel.right = right * params.master;
      } else if (audio.length) {
        const input = audio[0];
        kernel.process(inputSample(input, inputs, 0, frame), inputSample(input, inputs, 1, frame), params);
      } else {
        kernel.process(0, 0, params);
      }
      kernel.left = finite(kernel.left);
      kernel.right = finite(kernel.right);
    }
    function processBlock(inputs, outputs, { run }, firstFrame) {
      if (disposed) return false;
      const frames2 = outputs[0]?.[0]?.length ?? 0;
      for (let frame = 0; frame < frames2; frame++) {
        const absoluteFrame = firstFrame + frame;
        while (editIndex < edits.length && edits[editIndex].frame <= absoluteFrame) {
          const { index, name, value } = edits[editIndex++];
          nodes[index].params[name] = nodes[index].base[name] = value;
        }
        while (next < count && commands[next].frame <= absoluteFrame) {
          const command = commands[next];
          commands[next++] = void 0;
          const { base, params } = nodes[command.node];
          params[command.name] = base[command.name] = command.value;
        }
        const running = run[run.length === 1 ? 0 : frame] >= 0.5;
        if (running) {
          for (let i = 0; i < nodes.length; i++) updateControls(nodes[i], inputs, frame);
          for (let i = 0; i < readers.length; i++) readers[i].kernel.read(readers[i].params);
          for (let i = 0; i < work.length; i++) processNode(work[i], inputs, frame);
          for (let i = 0; i < readers.length; i++) {
            const node = readers[i];
            const input = node.audio[0];
            node.kernel.write(
              clamp2(inputSample(input, inputs, 0, frame), -1, 1),
              clamp2(inputSample(input, inputs, 1, frame), -1, 1)
            );
          }
        }
        for (let i = 0; i < nodes.length; i++) {
          const output = outputs[i];
          if (output?.[0]) output[0][frame] = running ? toFloat(nodes[i].kernel.left) : 0;
          if (output?.[1]) output[1][frame] = running ? toFloat(nodes[i].kernel.right) : 0;
        }
      }
      return true;
    }
    return { receive, processBlock };
  }

  // js/dsp/kernels/samples.mjs
  var TAU3 = 2 * Math.PI;
  var MAX_GRAINS = 64;
  var clamp3 = (value, min, max) => Math.min(max, Math.max(min, value));
  function readSample(buffer, position, end) {
    const frame = Math.floor(position);
    const first = buffer[frame];
    return frame + 1 < end ? first + (buffer[frame + 1] - first) * (position - frame) : first;
  }
  function createSampler({ asset, rootNote, pitchConnected, gateConnected }, sampleRate2) {
    const [left, right = left] = asset.channels;
    const rateScale = asset.sampleRate / sampleRate2;
    const fadeFrames = Math.max(1, Math.round(5e-3 * sampleRate2));
    let cursor = 0, age = 0, release = 0, active = false, wasGate = false;
    let lastPitch, pitchRatio = 1, lastDb, gain2 = 0;
    const kernel = { left: 0, right: 0, process };
    function process(params, pitch, gate, excite) {
      const start = Math.min(left.length - 1, params.start * left.length);
      const end = Math.min(left.length, Math.max(start + 1, params.end * left.length));
      const high = excite && (!gateConnected || gate >= 0.5);
      if (high && !wasGate) {
        cursor = start;
        age = 0;
        release = 0;
        active = true;
      }
      wasGate = high;
      if (!active) {
        kernel.left = kernel.right = 0;
        return;
      }
      if (params.loop && !high || !excite || release) {
        release++;
        if (release > fadeFrames) {
          active = false;
          kernel.left = kernel.right = 0;
          return;
        }
      }
      if (pitchConnected && pitch !== lastPitch) {
        lastPitch = pitch;
        pitchRatio = 2 ** ((clamp3(pitch, 0, 127) - rootNote) / 12);
      }
      if (params.volume !== lastDb) {
        lastDb = params.volume;
        gain2 = 10 ** (params.volume / 20);
      }
      const step = params.rate * pitchRatio * rateScale;
      const span = end - start;
      const overlap = Math.min(span * 0.25, step * fadeFrames);
      if (cursor < start) cursor = start;
      if (cursor >= end) {
        if (params.loop) cursor = start + overlap + (cursor - end) % (span - overlap);
        else {
          active = false;
          kernel.left = kernel.right = 0;
          return;
        }
      }
      let sampleL = readSample(left, cursor, end), sampleR = readSample(right, cursor, end);
      const loopBlend = params.loop ? clamp3((cursor - end + overlap) / overlap, 0, 1) : 0;
      if (loopBlend > 0) {
        const head = start + loopBlend * overlap;
        sampleL += (readSample(left, head, end) - sampleL) * loopBlend;
        sampleR += (readSample(right, head, end) - sampleR) * loopBlend;
      }
      const boundaryFade = params.loop ? 1 : Math.min(1, (end - cursor) / overlap);
      const level = gain2 * Math.min(1, age / fadeFrames) * (1 - release / fadeFrames) * boundaryFade;
      kernel.left = sampleL * level;
      kernel.right = sampleR * level;
      age++;
      cursor += step;
    }
    return kernel;
  }
  function readRing(buffer, position, length) {
    const frame = Math.floor(position);
    const index = frame % length;
    const first = buffer[index];
    const next = buffer[index + 1 === length ? 0 : index + 1];
    return first + (next - first) * (position - frame);
  }
  function createGranular({ asset, seconds = 4, seed, nodeId, moduleSeed }, sampleRate2) {
    const length = asset ? asset.channels[0].length : Math.max(2, Math.round(clamp3(seconds, 0.02, 4) * sampleRate2));
    const left = asset ? asset.channels[0] : new Float32Array(length);
    const right = asset ? asset.channels[1] ?? left : new Float32Array(length);
    const sourceScale = asset ? asset.sampleRate / sampleRate2 : 1;
    const random2 = createRandom(seed, nodeId, moduleSeed);
    const age = new Uint32Array(MAX_GRAINS);
    const durations = new Uint32Array(MAX_GRAINS);
    const cursor = new Float64Array(MAX_GRAINS);
    const steps = new Float64Array(MAX_GRAINS);
    const pans = new Float64Array(MAX_GRAINS);
    let written = asset ? length : 0, filled = asset ? length : 0, toNext = 1;
    let firstVacancy = 0, activeCount = 0, lastPitch, ratio = sourceScale;
    const kernel = { left: 0, right: 0, process };
    function spawn(params, position) {
      if (activeCount === MAX_GRAINS || filled < 3) return false;
      if (params.pitch !== lastPitch) {
        lastPitch = params.pitch;
        ratio = sourceScale * 2 ** (params.pitch / 12);
      }
      const wanted = Math.max(3, Math.round(sampleRate2 * params.grainSize));
      const extent = asset ? ratio : Math.max(1, ratio);
      const span = Math.min(wanted, Math.floor((filled - 2) / extent));
      if (span < Math.min(wanted, Math.max(3, Math.round(sampleRate2 * 0.01)))) return false;
      const oldest = written - filled + (asset ? 0 : Math.max(0, 1 - ratio) * span);
      const latest = written - 2 - (span - 1) * ratio;
      if (latest < oldest) return false;
      let slot = firstVacancy;
      while (durations[slot]) if (++slot === MAX_GRAINS) slot = 0;
      firstVacancy = (slot + 1) % MAX_GRAINS;
      const spread = params.spread;
      const offset = (2 * random2.next() - 1) * spread;
      pans[slot] = (2 * random2.next() - 1) * spread;
      cursor[slot] = oldest + (latest - oldest) * clamp3(position + offset * 0.5, 0, 1);
      steps[slot] = ratio;
      durations[slot] = span;
      age[slot] = 0;
      activeCount++;
      return true;
    }
    function process(params, inputL, inputR, position, freeze, excite) {
      if (!asset && excite && !freeze) {
        const frame = written % length;
        left[frame] = inputL;
        right[frame] = inputR;
        written++;
        if (filled < length) filled++;
      }
      if (excite && --toNext <= 0) {
        toNext = spawn(params, position) ? toNext + sampleRate2 / params.density : 1;
      }
      let sumL = 0, sumR = 0, gain2 = 0;
      if (activeCount) {
        for (let i = 0; i < MAX_GRAINS; i++) {
          const frames2 = durations[i];
          if (!frames2) continue;
          const frame = age[i];
          const position2 = cursor[i];
          const weight = 0.5 - 0.5 * Math.cos(TAU3 * frame / (frames2 - 1));
          const pan = pans[i];
          if (position2 >= written - filled && position2 < written - 1) {
            sumL += readRing(left, position2, length) * weight * (1 - Math.max(0, pan));
            sumR += readRing(right, position2, length) * weight * (1 + Math.min(0, pan));
            gain2 += weight;
          }
          cursor[i] += steps[i];
          if (++age[i] === frames2) {
            durations[i] = 0;
            firstVacancy = i;
            activeCount--;
          }
        }
      }
      const wet = params.wet / Math.max(1, gain2);
      kernel.left = inputL * (1 - params.wet) + sumL * wet;
      kernel.right = inputR * (1 - params.wet) + sumR * wet;
    }
    return kernel;
  }

  // js/dsp/sample-block.mjs
  var SAMPLE_SLOTS = ["p0", "p1", "p2", "p3", "p4", "p5"];
  var finite2 = (value) => Number.isFinite(value) ? value : 0;
  var minmax = (value, min, max) => Math.min(max, Math.max(min, value));
  function signal(inputs, input, channel, frame) {
    const channels = inputs[input];
    return finite2((channels?.[channel] ?? channels?.[0])?.[frame]);
  }
  function controlValue(values, frame) {
    return values[values.length === 1 ? 0 : frame];
  }
  function createSampleBlock({ moduleId, params, state, revision, numericNames, connected, asset, seed, nodeId, loopEvents = [] }, sampleRate2) {
    const sampler = moduleId === "sampler";
    const kernel = sampler ? createSampler({
      asset,
      rootNote: state?.rootNote ?? asset.metadata?.rootNote ?? 60,
      pitchConnected: connected[0],
      gateConnected: connected[1]
    }, sampleRate2) : createGranular({ asset, seconds: state?.bufferSeconds, seed, nodeId, moduleSeed: state?.seed ?? 1 }, sampleRate2);
    const values = { ...params };
    const vectors = new Array(numericNames.length);
    const commands = new Array(128);
    let next = 0, count = 0, offlineNext = 0, disposed = false;
    function receive(message) {
      if (!message || message.revision !== revision) return false;
      if (message.type === "dispose") {
        disposed = true;
        return true;
      }
      if (!sampler || message.type !== "parameter" || message.name !== "loop" || typeof message.value !== "boolean" || !Number.isSafeInteger(message.frame) || message.frame < 0) return false;
      if (next) {
        commands.copyWithin(0, next, count);
        count -= next;
        next = 0;
      }
      for (let i = count - 1; i >= 0 && commands[i].frame >= message.frame; i--) {
        if (commands[i].frame === message.frame) {
          commands[i] = message;
          return true;
        }
      }
      if (count >= commands.length) return false;
      let index = count++;
      while (index > 0 && commands[index - 1].frame > message.frame) {
        commands[index] = commands[index - 1];
        index--;
      }
      commands[index] = message;
      return true;
    }
    function processBlock(inputs, outputs, parameters, firstFrame) {
      if (disposed) return false;
      const left = outputs[0]?.[0];
      if (!left) return true;
      const right = outputs[0][1];
      const { run, excite } = parameters;
      for (let i = 0; i < vectors.length; i++) vectors[i] = parameters[SAMPLE_SLOTS[i]];
      for (let frame = 0; frame < left.length; frame++) {
        const currentFrame2 = firstFrame + frame;
        while (offlineNext < loopEvents.length && loopEvents[offlineNext].frame <= currentFrame2) {
          values.loop = loopEvents[offlineNext++].value;
        }
        while (next < count && commands[next].frame <= currentFrame2) {
          values.loop = commands[next].value;
          commands[next++] = void 0;
        }
        let sampleL = 0, sampleR = 0;
        if (controlValue(run, frame) >= 0.5) {
          for (let i = 0; i < vectors.length; i++) values[numericNames[i]] = controlValue(vectors[i], frame);
          const generating = controlValue(excite, frame) >= 0.5;
          if (sampler) {
            kernel.process(values, signal(inputs, 0, 0, frame), signal(inputs, 1, 0, frame), generating);
          } else {
            const position = connected[1] ? minmax(signal(inputs, 1, 0, frame), 0, 1) : values.position;
            const freeze = connected[2] && signal(inputs, 2, 0, frame) >= 0.5;
            kernel.process(values, signal(inputs, 0, 0, frame), signal(inputs, 0, 1, frame), position, freeze, generating);
          }
          sampleL = finite2(Math.fround(kernel.left));
          sampleR = finite2(Math.fround(kernel.right));
        }
        left[frame] = sampleL;
        if (right) right[frame] = sampleR;
      }
      return true;
    }
    return { receive, processBlock };
  }

  // js/audio/control-processor.mjs
  var runParameter = { name: "run", defaultValue: 0, minValue: 0, maxValue: 1, automationRate: "a-rate" };
  var FormantControlProcessor = class extends AudioWorkletProcessor {
    static get parameterDescriptors() {
      return [
        runParameter,
        ...CONTROL_SLOTS.map((name) => ({ name, defaultValue: 0, automationRate: "a-rate" }))
      ];
    }
    constructor({ processorOptions }) {
      super();
      this.control = createControlBlock(processorOptions, sampleRate);
      this.port.onmessage = (event) => this.control.receive(event.data);
    }
    process(inputs, outputs, parameters) {
      return this.control.processBlock(inputs, outputs, parameters, currentFrame);
    }
  };
  registerProcessor("formant-m3-control", FormantControlProcessor);
  var FormantAdvancedProcessor = class extends AudioWorkletProcessor {
    static get parameterDescriptors() {
      return [runParameter];
    }
    constructor({ processorOptions }) {
      super();
      this.advanced = createAdvancedBlock(processorOptions, sampleRate);
      this.port.onmessage = (event) => this.advanced.receive(event.data);
    }
    process(inputs, outputs, parameters) {
      return this.advanced.processBlock(inputs, outputs, parameters, currentFrame);
    }
  };
  registerProcessor("formant-m5-advanced", FormantAdvancedProcessor);
  var FormantSampleProcessor = class extends AudioWorkletProcessor {
    static get parameterDescriptors() {
      return [
        runParameter,
        { ...runParameter, name: "excite" },
        ...SAMPLE_SLOTS.map((name) => ({ name, defaultValue: 0, automationRate: "a-rate" }))
      ];
    }
    constructor({ processorOptions }) {
      super();
      this.sample = createSampleBlock(processorOptions, sampleRate);
      this.port.onmessage = (event) => this.sample.receive(event.data);
    }
    process(inputs, outputs, parameters) {
      return this.sample.processBlock(inputs, outputs, parameters, currentFrame);
    }
  };
  registerProcessor("formant-m6-sample", FormantSampleProcessor);
})();
