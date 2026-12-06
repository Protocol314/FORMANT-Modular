import { createSmoother } from '../delay-line.mjs';

const TABLE_SIZE = 1024;
const TABLE_MASK = TABLE_SIZE - 1;
const MIP_COUNT = 8;
const BANKS = ['harmonic', 'hollow', 'metallic'];
const TAU = 2 * Math.PI;
const DECIMATOR_DELAY = 6;
const gain = decibels => 10 ** (decibels / 20);

const fundamental = harmonic => harmonic === 1 ? 1 : 0;
const triangle = harmonic => harmonic % 2 ? (harmonic % 4 === 1 ? 1 : -1) / harmonic ** 2 : 0;
const saw = harmonic => (harmonic % 2 ? 1 : -1) / harmonic;
const pulse = width => harmonic => Math.sin(Math.PI * width * harmonic) / (harmonic * Math.sin(Math.PI * width));
const metallic = accents => harmonic => harmonic === 1 ? .65 : (accents[harmonic] ?? 0);

const bankFrames = [
  [fundamental, triangle, saw],
  [triangle, pulse(.5), pulse(.23)],
  [metallic({2:.35, 5:.58, 8:.45}), metallic({3:.44, 7:.65, 11:.53}), metallic({4:.58, 9:.67, 17:.52, 23:.23})],
];

function buildTables() {
  const sine = Float64Array.from({length:TABLE_SIZE}, (_, i) => Math.sin(TAU * i / TABLE_SIZE));
  return bankFrames.map(frames => frames.map(partial => {
    const sum = new Float64Array(TABLE_SIZE), tables = [];
    let peak = 1;
    for (let band = 0, harmonic = 1; band < MIP_COUNT; band++) {
      for (; harmonic <= 2 ** band; harmonic++) {
        const weight = partial(harmonic);
        if (Math.abs(weight) < 1e-12) continue;
        for (let i = 0; i < TABLE_SIZE; i++) sum[i] += weight * sine[(i * harmonic) & TABLE_MASK];
      }
      for (const value of sum) peak = Math.max(peak, Math.abs(value));
      tables.push(Float32Array.from(sum));
    }
    for (const table of tables) for (let i = 0; i < TABLE_SIZE; i++) table[i] /= peak;
    return tables;
  }));
}

let tables;

function phaseValue(table, index, fraction) {
  return table[index] + fraction * (table[(index + 1) & TABLE_MASK] - table[index]);
}

function bandValue(frame, index, fraction, lower, upper, blend) {
  const low = phaseValue(frame[lower], index, fraction);
  return lower === upper ? low : low + blend * (phaseValue(frame[upper], index, fraction) - low);
}

function createWavetable(sampleRate, initial) {
  tables ??= buildTables();
  const smoothTilt = createSmoother(sampleRate, .001, initial.position);
  const smoothVolume = createSmoother(sampleRate, .005, gain(initial.volume));
  const selectWeight = 1 - Math.exp(-1 / (.002 * sampleRate));
  const weights = Float64Array.from(BANKS, bank => Number(bank === initial.bank));
  let phase = 0, volume, amplitude, requestedFrequency, frequency, lower = 0, upper = 0, blend = 0;

  const kernel = {left:0, right:0, process(_left, _right, params) {
    if (params.frequency !== requestedFrequency) {
      requestedFrequency = params.frequency;
      frequency = Math.min(requestedFrequency, .48 * sampleRate);
      const band = Math.max(0, Math.log2(.48 * sampleRate / frequency));
      upper = Math.min(MIP_COUNT - 1, Math.floor(band));
      lower = Math.max(0, upper - 1);
      // Interpolate the two highest safe bands and reach the last bank after one more octave.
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
    let signal = 0;
    for (let bank = 0; bank < BANKS.length; bank++) {
      const target = Number(BANKS[bank] === params.bank);
      let weight = weights[bank] + selectWeight * (target - weights[bank]);
      if (Math.abs(target - weight) < 1e-7) weight = target;
      weights[bank] = weight;
      if (weight === 0) continue;
      const first = bandValue(tables[bank][frame], index, fraction, lower, upper, blend);
      const next = bandValue(tables[bank][frame + 1], index, fraction, lower, upper, blend);
      signal += weight * (first + morph * (next - first));
    }
    phase += frequency * TABLE_SIZE / sampleRate;
    if (phase >= TABLE_SIZE) phase -= TABLE_SIZE;
    kernel.left = kernel.right = signal * smoothVolume(amplitude);
  }};
  return kernel;
}

function decimatorTaps(factor) {
  const half = DECIMATOR_DELAY * factor;
  const cutoff = .43 / factor;
  const taps = new Float64Array(2 * half + 1);
  let sum = 0;
  for (let i = -half; i <= half; i++) {
    const sinc = i === 0 ? 2 * cutoff : Math.sin(TAU * cutoff * i) / (Math.PI * i);
    const window = .42 + .5 * Math.cos(Math.PI * i / half) + .08 * Math.cos(TAU * i / half);
    sum += (taps[i + half] = sinc * window);
  }
  for (let i = 0; i < taps.length; i++) taps[i] /= sum;
  return taps;
}

const TAPS_2X = decimatorTaps(2), TAPS_4X = decimatorTaps(4);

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
    fill(a, b) { left.fill(a); right.fill(b); },
    read(target) {
      let a = 0, b = 0, index = cursor;
      // All taps are symmetric. Start with the oldest sample to walk forwards through the ring.
      for (let i = 0; i < count; i++) {
        a += taps[i] * left[index];
        b += taps[i] * right[index];
        if (++index === count) index = 0;
      }
      target.left = a;
      target.right = b;
    },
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
    // Solve u = softSat(drive*x - k*(G^4*u + S)) for softSat(v) = v/(1+|v|).
    const saturated = 2 * driveMinusFeedback /
      (1 + magnitude + loop + Math.sqrt(difference * difference + 2 * (magnitude + loop) + 1));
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

function createLadder(sampleRate, initial) {
  const cutoff = createSmoother(sampleRate, .001, initial.frequency);
  const drive = createSmoother(sampleRate, .005, initial.drive);
  const resonance = createSmoother(sampleRate, .003, initial.resonance);
  const left = createLadderChannel(), right = createLadderChannel();
  const downsample = createDecimator(TAPS_2X);
  const transition = Math.max(1, Math.round(.002 * sampleRate));
  let factor = initial.quality === 'high' ? 2 : 1, frequency, g, g2, g3, g4;
  let fromLeft = 0, fromRight = 0, previousLeft = 0, previousRight = 0, remaining = 0;

  const kernel = {left:0, right:0, process(inputLeft, inputRight, params) {
    const quality = params.quality === 'high' ? 2 : 1;
    if (quality !== factor) {
      downsample.fill(kernel.left, kernel.right);
      fromLeft = kernel.left;
      fromRight = kernel.right;
      remaining = transition;
      factor = quality;
      frequency = undefined;
    }
    const hz = Math.min(.45 * sampleRate, cutoff(params.frequency));
    if (hz !== frequency) {
      frequency = hz;
      const tangent = Math.tan(Math.PI * hz / (sampleRate * factor));
      g = tangent / (1 + tangent);
      g2 = g * g;
      g3 = g2 * g;
      g4 = g2 * g2;
    }
    const d = drive(params.drive), k = 4 * resonance(params.resonance);
    if (factor === 2) {
      downsample.push(left((inputLeft + previousLeft) * .5, g, g2, g3, g4, d, k),
        right((inputRight + previousRight) * .5, g, g2, g3, g4, d, k));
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
  }};
  return kernel;
}

export function foldSample(value) {
  // Period-four triangle: y=x over [-1,1], next segment reflects over the +1 turn.
  const phase = (value + 1) % 4;
  return phase < 0 ? 1 - Math.abs(phase + 2) : 1 - Math.abs(phase - 2);
}

export function createWavefolder(sampleRate, initial, factor = 4) {
  const downsample = factor === 4 ? createDecimator(TAPS_4X) : null;
  const smoothFold = createSmoother(sampleRate, .004, initial.fold);
  const smoothBias = createSmoother(sampleRate, .006, initial.bias);
  const smoothWet = createSmoother(sampleRate, .005, initial.wet);
  const smoothGain = createSmoother(sampleRate, .005, gain(initial.output));
  const dcPole = Math.exp(-TAU * 8 / sampleRate);
  let previousLeft = 0, previousRight = 0, previousWetLeft = 0, previousWetRight = 0;
  let dcLeft = 0, dcRight = 0, level, amplitude;

  const kernel = {left:0, right:0, process(inputLeft, inputRight, params) {
    const fold = smoothFold(params.fold), bias = smoothBias(params.bias);
    const silence = foldSample(bias);
    if (level !== params.output) {
      level = params.output;
      amplitude = gain(level);
    }
    if (downsample) {
      for (let part = 1; part <= 4; part++) {
        const step = part * .25;
        downsample.push(
          foldSample((previousLeft + step * (inputLeft - previousLeft)) * fold + bias) - silence,
          foldSample((previousRight + step * (inputRight - previousRight)) * fold + bias) - silence,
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
  }};
  return kernel;
}

export const shapingKernels = {
  'osc-wavetable': createWavetable,
  'filter-ladder': createLadder,
  wavefolder: createWavefolder,
};
