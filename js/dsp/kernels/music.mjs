import { createRandom } from '../random.mjs';

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const probability = value => clamp(value, 0, 1);

function seededDraw({seed = 0, nodeId = ''}) {
  const rng = createRandom(seed, nodeId);
  let previousSeed;
  function draw(moduleSeed) {
    if (previousSeed !== moduleSeed) {
      rng.reset(moduleSeed);
      previousSeed = moduleSeed;
    }
    return rng.next();
  }
  draw.reset = () => { previousSeed = undefined; };
  return draw;
}

function random(_rate, _state, options) {
  const draw = seededDraw(options);
  let high = false, held;
  function process(input, output, params) {
    const gate = input[0] >= .5;
    const min = Math.min(params.min, params.max), max = Math.max(params.min, params.max);
    if (gate && !high) held = min + (max - min) * draw(params.seed);
    high = gate;
    output[0] = clamp(held ?? min, min, max);
  }
  process.reset = () => {
    draw.reset();
    high = false;
    held = undefined;
  };
  return process;
}

function routeGate(options, partition) {
  const draw = seededDraw(options);
  let high = false, selected = false;
  function process(input, output, params, connected) {
    const gate = input[0] >= .5;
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

function randomWalk(sampleRate, _state, options) {
  const draw = seededDraw(options);
  let high = false, target, level, delta = 0, remaining = 0;
  function process(input, output, params) {
    if (level === undefined) target = level = params.initial;
    const gate = input[0] >= .5;
    if (gate && !high) {
      const nextTarget = target + (2 * draw(params.seed) - 1) * params.step;
      target = nextTarget < 0 ? -nextTarget : nextTarget > 1 ? 2 - nextTarget : nextTarget;
      remaining = Math.round(params.glide * sampleRate);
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
    target = level = undefined;
    remaining = 0;
  };
  return process;
}

const scales = {
  chromatic: [0,1,2,3,4,5,6,7,8,9,10,11],
  major: [0,2,4,5,7,9,11],
  minor: [0,2,3,5,7,8,10],
  majorPentatonic: [0,2,4,7,9],
  minorPentatonic: [0,3,5,7,10],
  dorian: [0,2,3,5,7,9,10]
};

function quantizer() {
  let previous, lastRoot, lastScale;
  function process(input, output, params) {
    const pitch = input[0], root = Math.round(params.root);
    const scale = scales[params.scale];
    const relative = pitch - root;
    const octave = Math.floor(relative / 12) * 12;
    const withinOctave = relative - octave;
    let lower = scale[scale.length - 1] - 12, upper = 12;
    for (let i = 0; i < scale.length; i++) {
      const note = scale[i];
      if (note >= withinOctave) {
        upper = note;
        break;
      }
      lower = note;
    }
    const nearest = root + octave + (withinOctave - lower <= upper - withinOctave ? lower : upper);
    if (previous === undefined || root !== lastRoot || scale !== lastScale || !params.hysteresis ||
      Math.abs(pitch - previous) - Math.abs(pitch - nearest) > 2 * params.hysteresis) {
      previous = nearest;
    }
    lastRoot = root;
    lastScale = scale;
    output[0] = previous;
  }
  process.reset = () => { previous = undefined; };
  return process;
}

function transpose() {
  return (input, output, params) => {
    output[0] = input[0] + params.semitones + 12 * params.octaves + input[1];
  };
}

function arpeggiator(sampleRate, state, options) {
  const draw = seededDraw(options);
  const stored = [...new Set(state?.notes ?? [])].sort((a, b) => a - b);
  const heldIds = new Array(128).fill(undefined), heldPitches = new Float64Array(128);
  const liveNotes = new Float64Array(128), heldCounts = new Uint8Array(128);
  const expanded = new Float64Array(512), indices = new Uint16Array(4);
  const initialInterval = Math.max(1, Math.round(sampleRate * (options.period ?? 15 / (options.bpm ?? 120))));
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
      let pitch = Infinity, chosenOctave = 0;
      for (let octave = 0; octave < octaves; octave++) {
        if (indices[octave] === length) continue;
        const candidate = notes[indices[octave]] + 12 * octave;
        if (candidate < pitch) {
          pitch = candidate;
          chosenOctave = octave;
        }
      }
      if (pitch === Infinity) break;
      indices[chosenOctave]++;
      if (pitch === previous) continue;
      expanded[count++] = pitch;
      previous = pitch;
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

  function updateChord(pitch, change) {
    let index = 0;
    while (index < liveCount && liveNotes[index] < pitch) index++;
    if (index < liveCount && liveNotes[index] === pitch) {
      heldCounts[index] += change;
      if (heldCounts[index]) return;
      liveNotes.copyWithin(index, index + 1, liveCount);
      heldCounts.copyWithin(index, index + 1, liveCount);
      liveCount--;
    } else {
      liveNotes.copyWithin(index + 1, index, liveCount);
      heldCounts.copyWithin(index + 1, index, liveCount);
      liveNotes[index] = pitch;
      heldCounts[index] = 1;
      liveCount++;
    }
    chordChanged = true;
  }

  function process(input, output, params, _connected, frame) {
    const clock = input[0] >= .5, reset = input[1] >= .5;
    if (reset && !resetHigh) restart();
    resetHigh = reset;
    if (clock && !clockHigh) {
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
        if (mode === 'down') index = count - 1 - cursor;
        if (mode === 'upDown' && count > 1) {
          cycle = 2 * (count - 1);
          index = Math.min(cursor, cycle - cursor);
        }
        if (mode === 'random') index = Math.floor(draw(params.seed) * count);
        pitch = expanded[index];
        cursor = (cursor + 1) % cycle;
        const duration = Math.max(1, Math.min(Math.round(interval * params.gateLength), interval - 1));
        // A premature clock edge still needs one low sample to re-arm downstream envelopes.
        gateStart = gateHigh ? frame + 1 : frame;
        gateEnd = gateStart + duration;
      }
    }
    clockHigh = clock;
    output[0] = pitch;
    gateHigh = frame >= gateStart && frame < gateEnd;
    output[1] = Number(gateHigh);
  }

  process.reset = () => {
    restart();
    heldIds.fill(undefined);
    liveCount = 0;
    clockHigh = resetHigh = liveChord = gateHigh = false;
    chordChanged = true;
  };
  process.command = command => {
    if (command.type === 'all-notes-off') {
      if (!liveChord) return;
      heldIds.fill(undefined);
      liveCount = 0;
      gateEnd = 0;
      chordChanged = true;
    } else {
      const {pitch, down, noteId = pitch} = command;
      if (command.type !== 'note' || !Number.isFinite(pitch) || pitch < 0 || pitch > 127) return;
      let slot = heldIds.indexOf(noteId);
      if (slot >= 0) {
        if (down && heldPitches[slot] === pitch) return;
        updateChord(heldPitches[slot], -1);
        heldIds[slot] = undefined;
      }
      if (down) {
        if (slot < 0) slot = heldIds.indexOf(undefined);
        if (slot < 0) return;
        if (!liveChord) {
          liveChord = true;
          gateEnd = 0;
        }
        heldIds[slot] = noteId;
        heldPitches[slot] = pitch;
        updateChord(pitch, 1);
      }
      if (!liveChord) return;
      if (!liveCount) gateEnd = 0;
    }
  };
  return process;
}

export const musicKernels = Object.freeze({
  random,
  chance: (_rate, _state, options) => routeGate(options, false),
  'random-walk': randomWalk,
  bernoulli: (_rate, _state, options) => routeGate(options, true),
  quantizer,
  transpose,
  arpeggiator,
});
