/* Fractional reads use the history before this frame's write. */

const MAX_FLOAT32 = 3.4028234663852886e38;

export function createDelayLine(maxDelaySamples) {
  if (!Number.isFinite(maxDelaySamples) || maxDelaySamples < 1) {
    throw new RangeError('Delay line capacity must be at least one frame.');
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
    },
  };
}

export function createSmoother(sampleRate, timeSeconds, initialValue) {
  const amount = -Math.expm1(-1 / (sampleRate * timeSeconds));
  let value = initialValue;
  return target => {
    if (value === undefined || Math.abs(target - value) <= 1e-10 * (1 + Math.abs(target))) value = target;
    else value += amount * (target - value);
    return value;
  };
}

export function mix(dry, wet, amount) {
  return (1 - amount) * dry + amount * wet;
}
