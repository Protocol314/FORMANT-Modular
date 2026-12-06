const NOTE_LIMIT = 128;
const CENTER_PITCH = 60;

export function noteInput() {
  const ids = new Array(NOTE_LIMIT).fill(undefined);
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
      if (ids[slot] === undefined) continue;
      if (next === -1) {
        next = slot;
        continue;
      }
      const difference = pitches[slot] - pitches[next];
      if (
        (nextPriority === 'low' && difference < 0) ||
        (nextPriority === 'high' && difference > 0) ||
        ((nextPriority === 'last' || difference === 0) && order[slot] > order[next])
      ) next = slot;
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

  tick.command = command => {
    if (command.type === 'all-notes-off') {
      ids.fill(undefined);
      selected = -1;
      dirty = false;
      return true;
    }
    const {pitch, velocity, down, noteId = pitch} = command;
    const validId = noteId === pitch || Number.isSafeInteger(noteId) ||
      (typeof noteId === 'string' && noteId.length > 0 && noteId.length <= 80);
    if (
      command.type !== 'note' || typeof down !== 'boolean' ||
      !Number.isFinite(pitch) || pitch < 0 || pitch > 127 ||
      !validId ||
      (down && (!Number.isFinite(velocity) || velocity < 0 || velocity > 1))
    ) return false;

    let slot = ids.indexOf(noteId);
    if (!down || velocity === 0) {
      if (slot === -1) return false;
      ids[slot] = undefined;
    } else {
      if (slot === -1) slot = ids.indexOf(undefined);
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
    ids.fill(undefined);
    selected = -1;
    selectedOrder = 0;
    selectedPitch = CENTER_PITCH;
    sequence = 0;
    dirty = false;
  };
  return tick;
}
