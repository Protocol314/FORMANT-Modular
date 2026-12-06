import {createRandom} from '../random.mjs';

const TAU = 2 * Math.PI;
const MAX_GRAINS = 64;
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

function readSample(buffer, position, end) {
  const frame = Math.floor(position);
  const first = buffer[frame];
  return frame + 1 < end ? first + (buffer[frame + 1] - first) * (position - frame) : first;
}

export function createSampler({asset, rootNote, pitchConnected, gateConnected}, sampleRate) {
  const [left, right = left] = asset.channels;
  const rateScale = asset.sampleRate / sampleRate;
  const fadeFrames = Math.max(1, Math.round(.005 * sampleRate));
  let cursor = 0, age = 0, release = 0, active = false, wasGate = false;
  let lastPitch, pitchRatio = 1, lastDb, gain = 0;
  const kernel = {left:0, right:0, process};

  function process(params, pitch, gate, excite) {
    const start = Math.min(left.length - 1, params.start * left.length);
    const end = Math.min(left.length, Math.max(start + 1, params.end * left.length));
    const high = excite && (!gateConnected || gate >= .5);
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

    if ((params.loop && !high) || !excite || release) {
      release++;
      if (release > fadeFrames) {
        active = false;
        kernel.left = kernel.right = 0;
        return;
      }
    }
    if (pitchConnected && pitch !== lastPitch) {
      lastPitch = pitch;
      pitchRatio = 2 ** ((clamp(pitch, 0, 127) - rootNote) / 12);
    }
    if (params.volume !== lastDb) {
      lastDb = params.volume;
      gain = 10 ** (params.volume / 20);
    }
    const step = params.rate * pitchRatio * rateScale;
    const span = end - start;
    const overlap = Math.min(span * .25, step * fadeFrames);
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
    const loopBlend = params.loop ? clamp((cursor - end + overlap) / overlap, 0, 1) : 0;
    if (loopBlend > 0) {
      const head = start + loopBlend * overlap;
      sampleL += (readSample(left, head, end) - sampleL) * loopBlend;
      sampleR += (readSample(right, head, end) - sampleR) * loopBlend;
    }
    const boundaryFade = params.loop ? 1 : Math.min(1, (end - cursor) / overlap);
    const level = gain * Math.min(1, age / fadeFrames) * (1 - release / fadeFrames) * boundaryFade;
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

export function createGranular({asset, seconds = 4, seed, nodeId, moduleSeed}, sampleRate) {
  const length = asset ? asset.channels[0].length : Math.max(2, Math.round(clamp(seconds, .02, 4) * sampleRate));
  const left = asset ? asset.channels[0] : new Float32Array(length);
  const right = asset ? (asset.channels[1] ?? left) : new Float32Array(length);
  const sourceScale = asset ? asset.sampleRate / sampleRate : 1;
  const random = createRandom(seed, nodeId, moduleSeed);
  const age = new Uint32Array(MAX_GRAINS);
  const durations = new Uint32Array(MAX_GRAINS);
  const cursor = new Float64Array(MAX_GRAINS);
  const steps = new Float64Array(MAX_GRAINS);
  const pans = new Float64Array(MAX_GRAINS);
  let written = asset ? length : 0, filled = asset ? length : 0, toNext = 1;
  let firstVacancy = 0, activeCount = 0, lastPitch, ratio = sourceScale;
  const kernel = {left:0, right:0, process};

  function spawn(params, position) {
    if (activeCount === MAX_GRAINS || filled < 3) return false;
    if (params.pitch !== lastPitch) {
      lastPitch = params.pitch;
      ratio = sourceScale * 2 ** (params.pitch / 12);
    }
    const wanted = Math.max(3, Math.round(sampleRate * params.grainSize));
    const extent = asset ? ratio : Math.max(1, ratio);
    const span = Math.min(wanted, Math.floor((filled - 2) / extent));
    if (span < Math.min(wanted, Math.max(3, Math.round(sampleRate * .01)))) return false;
    // Long moving grains stay within the history even if Freeze is toggled mid-grain.
    const oldest = written - filled + (asset ? 0 : Math.max(0, 1 - ratio) * span);
    const latest = written - 2 - (span - 1) * ratio;
    if (latest < oldest) return false;

    let slot = firstVacancy;
    while (durations[slot]) if (++slot === MAX_GRAINS) slot = 0;
    firstVacancy = (slot + 1) % MAX_GRAINS;
    const spread = params.spread;
    const offset = (2 * random.next() - 1) * spread;
    pans[slot] = (2 * random.next() - 1) * spread;
    cursor[slot] = oldest + (latest - oldest) * clamp(position + offset * .5, 0, 1);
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
      toNext = spawn(params, position) ? toNext + sampleRate / params.density : 1;
    }
    let sumL = 0, sumR = 0, gain = 0;
    if (activeCount) {
      for (let i = 0; i < MAX_GRAINS; i++) {
        const frames = durations[i];
        if (!frames) continue;
        const frame = age[i];
        const position = cursor[i];
        const weight = .5 - .5 * Math.cos(TAU * frame / (frames - 1));
        const pan = pans[i];
        if (position >= written - filled && position < written - 1) {
          sumL += readRing(left, position, length) * weight * (1 - Math.max(0, pan));
          sumR += readRing(right, position, length) * weight * (1 + Math.min(0, pan));
          gain += weight;
        }
        cursor[i] += steps[i];
        if (++age[i] === frames) {
          durations[i] = 0;
          firstVacancy = i;
          activeCount--;
        }
      }
    }
    const wet = params.wet / Math.max(1, gain);
    kernel.left = inputL * (1 - params.wet) + sumL * wet;
    kernel.right = inputR * (1 - params.wet) + sumR * wet;
  }

  return kernel;
}
