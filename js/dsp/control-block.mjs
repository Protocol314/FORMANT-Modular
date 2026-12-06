import { modulationKernels } from './kernels/modulation.mjs';
import { utilityKernels } from './kernels/utilities.mjs';
import { sequencingKernels } from './kernels/sequencing.mjs';
import { musicKernels } from './kernels/music.mjs';
import { noteInput } from './kernels/note-input.mjs';

export const CONTROL_SLOTS = ['p0', 'p1', 'p2', 'p3', 'p4'];
const kernels = {...modulationKernels, ...utilityKernels, ...sequencingKernels, ...musicKernels, 'note-input': noteInput};
const COMMAND_LIMIT = 128;

function sampleAt(values, index, fallback) {
  if (!values || values.length === 0) return fallback;
  return values.length === 1 ? values[0] : values[index];
}

export function createControlBlock(options, sampleRate) {
  const {moduleId, inputKinds, outputCount, revision, numericNames} = options;
  const kernel = kernels[moduleId](sampleRate, options.state, options);
  const values = {...options.params};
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
    if (command.type === 'dispose') {
      disposed = true;
      return true;
    }
    if (!Number.isSafeInteger(command.frame) || command.frame < 0) return false;
    if (command.type === 'note') {
      if (!kernel.command || !Number.isFinite(command.pitch) || command.pitch < 0 || command.pitch > 127 ||
        !Number.isFinite(command.velocity) || command.velocity < 0 || command.velocity > 1 || typeof command.down !== 'boolean') return false;
    } else if (command.type === 'all-notes-off') {
      if (!kernel.command) return false;
    } else if (command.type !== 'reset' && (
      command.type !== 'parameter' || !Object.hasOwn(values, command.name) || numericNames.includes(command.name)
    )) return false;

    // Compact completed commands only at the message boundary, outside the sample loop.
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
    const frames = outlets[0]?.[0]?.length ?? 0;
    for (let slot = 0; slot < vectors.length; slot++) vectors[slot] = parameters[CONTROL_SLOTS[slot]];
    for (let frame = 0; frame < frames; frame++) {
      const absoluteFrame = firstFrame + frame;
      const active = sampleAt(parameters.run, frame, 0) >= .5;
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
        commands[next++] = undefined;
        if (command.type === 'reset') kernel.reset?.(values);
        else if (command.type === 'parameter') values[command.name] = command.value;
        else kernel.command?.(command, values);
      }
      if (active) {
        for (let index = 0; index < inputs.length; index++) {
          const channels = inlets[index];
          let signal = channels?.[0]?.[frame] ?? 0;
          if (!Number.isFinite(signal)) signal = 0;
          if (inputKinds[index] === 'audio') {
            signal = Math.abs(signal);
            for (let channel = 1; channel < (channels?.length ?? 0); channel++) {
              const value = channels[channel][frame];
              if (Number.isFinite(value)) signal = Math.max(signal, Math.abs(value));
            }
          }
          inputs[index] = signal;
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

  return {receive, processBlock};
}
