/* M3 modulation kernels. Each factory owns the state of one node instance. */
const TAU = 2 * Math.PI;
const CURVE_SCALE = Math.expm1(4);
const framesFor = (seconds, sampleRate) => Math.max(1, Math.round(seconds * sampleRate));
const unit = value => Math.min(1, Math.max(0, value));
const wrap = phase => phase - Math.floor(phase);

function ramp() {
  return {level: 0, from: 0, to: 0, length: 0, elapsed: 0};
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
    weight = state.to < state.from
      ? 1 - Math.expm1(4 * (1 - progress)) / CURVE_SCALE
      : Math.expm1(4 * progress) / CURVE_SCALE;
  }
  state.level = state.from + (state.to - state.from) * weight;
}

function ad(sampleRate) {
  const segment = ramp();
  let stage = 'idle';
  let high = false;

  function process(input, output, params) {
    const gate = input[0] >= .5;
    if (gate && !high) {
      beginRamp(segment, params.peak, framesFor(params.attack, sampleRate));
      stage = 'attack';
    }
    high = gate;
    advanceRamp(segment, params.curve === 'exponential');
    output[0] = segment.level;
    if (stage === 'attack' && segment.elapsed === segment.length) {
      beginRamp(segment, 0, framesFor(params.decay, sampleRate));
      stage = 'decay';
    } else if (stage === 'decay' && segment.elapsed === segment.length) stage = 'idle';
  }

  process.reset = () => {
    segment.level = 0;
    segment.elapsed = segment.length = 0;
    stage = 'idle';
    high = false;
  };
  return process;
}

function adsr(sampleRate) {
  const segment = ramp();
  let stage = 'idle';
  let high = false;

  function process(input, output, params) {
    const gate = input[0] >= .5;
    if (gate && !high) {
      beginRamp(segment, 1, framesFor(params.attack, sampleRate));
      stage = 'attack';
    } else if (!gate && high) {
      beginRamp(segment, 0, framesFor(params.release, sampleRate));
      stage = 'release';
    }
    high = gate;

    if (stage === 'sustain') segment.level = params.sustain;
    else advanceRamp(segment);
    output[0] = segment.level;
    if (segment.elapsed !== segment.length) return;
    if (stage === 'attack') {
      beginRamp(segment, params.sustain, framesFor(params.decay, sampleRate));
      stage = 'decay';
    } else if (stage === 'decay') stage = 'sustain';
    else if (stage === 'release') stage = 'idle';
  }

  process.reset = () => {
    segment.level = 0;
    segment.elapsed = segment.length = 0;
    stage = 'idle';
    high = false;
  };
  return process;
}

const defaultShape = [
  {time: 0, value: 0},
  {time: .25, value: 1},
  {time: .5, value: 1},
  {time: 1, value: 0}
];

function multi(sampleRate, state) {
  const shape = state?.shape ?? defaultShape;
  let elapsed = 0, segment = 0;
  let high = false, playing = false, finished = false;

  function process(input, output, params) {
    const gate = input[0] >= .5;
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

    const duration = framesFor(params.duration, sampleRate);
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

    // Loop while the gate is high. On gate-off, complete the current cycle and hold its endpoint.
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
    case 'triangle': return 1 - 4 * Math.abs(wrap(phase + .25) - .5);
    case 'sawtooth': return 2 * phase - 1;
    case 'square': return phase < .5 ? 1 : -1;
    default: return Math.sin(TAU * phase);
  }
}

function lfo(sampleRate, quadrature = false) {
  let phase = 0, high = false;

  function process(input, output, params) {
    const gate = input[0] >= .5;
    if (gate && !high) phase = 0;
    high = gate;
    const {frequency, offset, depth} = params;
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
    phase = wrap(phase + frequency / sampleRate);
  }

  process.reset = () => { phase = 0; high = false; };
  return process;
}

function sampleHold(sampleRate) {
  const segment = ramp();
  let high = false, latched = false;

  function process(input, output, params, connected) {
    const gate = input[1] >= .5;
    if (connected?.[0] === 0) latched = false;
    if (!latched) segment.level = params.initial;
    if (gate && !high && connected?.[0] !== 0) {
      latched = true;
      const samples = Math.round(params.glide * sampleRate);
      beginRamp(segment, input[0], samples);
      if (!samples) segment.level = input[0];
    }
    high = gate;
    if (latched) advanceRamp(segment);
    output[0] = segment.level;
  }

  process.reset = () => { high = latched = false; };
  return process;
}

function interpolator(sampleRate) {
  let rise = 0, fall = 0, up = 1, down = 1;
  return (current, target, riseTime, fallTime) => {
    if (riseTime !== rise) {
      rise = riseTime;
      up = -Math.expm1(-1 / (sampleRate * rise));
    }
    if (fallTime !== fall) {
      fall = fallTime;
      down = -Math.expm1(-1 / (sampleRate * fall));
    }
    return current + (target - current) * (target > current ? up : down);
  };
}

function slew(sampleRate) {
  const smooth = interpolator(sampleRate);
  let level = 0;
  function process(input, output, params) {
    level = smooth(level, input[0], params.rise, params.fall);
    output[0] = level;
  }
  process.reset = () => { level = 0; };
  return process;
}

function follower(sampleRate) {
  const smooth = interpolator(sampleRate);
  let level = 0;
  function process(input, output, params) {
    level = smooth(level, Math.abs(input[0]), params.attack, params.release);
    output[0] = unit(level * params.sensitivity);
  }
  process.reset = () => { level = 0; };
  return process;
}

function macro(sampleRate) {
  const smooth = interpolator(sampleRate);
  let level;
  function process(input, output, params) {
    if (level === undefined) level = params.value;
    const target = unit(params.value + input[0]);
    level = smooth(level, target, params.smoothing, params.smoothing);
    output[0] = level;
  }
  process.reset = () => { level = undefined; };
  return process;
}

export const modulationKernels = Object.freeze({
  'env-ad': ad,
  'env-adsr': adsr,
  'env-multi': multi,
  lfo: sampleRate => lfo(sampleRate),
  'lfo-quadrature': sampleRate => lfo(sampleRate, true),
  'sample-hold': sampleHold,
  slew,
  'env-follower': follower,
  macro
});
