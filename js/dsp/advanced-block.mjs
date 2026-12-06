import { delayKernels } from './kernels/advanced-delay.mjs';
import { pitchKernels } from './kernels/advanced-pitch.mjs';
import { shapingKernels } from './kernels/advanced-shaping.mjs';

const kernels = {...delayKernels, ...pitchKernels, ...shapingKernels};
const COMMAND_LIMIT = 128;
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const finite = value => Number.isFinite(value) ? value : 0;

function samples(input, channel, frame) {
  return finite((input?.[channel] ?? input?.[0])?.[frame]);
}

function controlledValue(input, value) {
  if (input.transform === 'midi-to-hz') value = 440 * 2 ** ((clamp(value, -200, 200) - 69) / 12);
  if (input.transform === 'normalized-range') value = input.min + clamp(value, 0, 1) * (input.max - input.min);
  return clamp(value, input.min, input.max);
}

export function createAdvancedBlock({records, revision}, sampleRate) {
  const nodes = records.map(record => ({
    ...record,
    base: {...record.params},
    params: {...record.params},
    kernel: record.moduleId === 'mixer' ? {left:0, right:0} : kernels[record.moduleId](sampleRate, record.params),
  }));
  const readers = nodes.filter(node => node.delayed);
  const work = nodes.filter(node => !node.delayed);
  const edits = nodes.flatMap((node, index) => (node.edits ?? []).map(edit => ({...edit, index})))
    .sort((a,b) => a.frame - b.frame);
  const commands = new Array(COMMAND_LIMIT);
  const toFloat = value => finite(Math.fround(value));
  let next = 0, count = 0, disposed = false, editIndex = 0;

  function receive(command) {
    if (!command || command.revision !== revision) return false;
    if (command.type === 'dispose') {
      disposed = true;
      return true;
    }
    const node = nodes[command.node];
    if (command.type !== 'parameter' || !node || !Object.hasOwn(node.base, command.name) ||
        !Number.isSafeInteger(command.frame) || command.frame < 0 ||
        typeof command.value !== typeof node.base[command.name] ||
        (typeof command.value === 'number' && !Number.isFinite(command.value)) ||
        (node.delayed && command.name === 'wet' && command.value !== 1)) return false;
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
    if (count === COMMAND_LIMIT) return false;
    let index = count++;
    while (index > 0 && commands[index - 1].frame > command.frame) {
      commands[index] = commands[index - 1];
      index--;
    }
    commands[index] = command;
    return true;
  }

  function inputSample(input, inputs, channel, frame) {
    if (input.source !== undefined) {
      const source = nodes[input.source].kernel;
      return channel ? source.right : source.left;
    }
    return samples(inputs[input.index], channel, frame);
  }

  function updateControls(node, inputs, frame) {
    for (let i = 0; i < node.controls.length; i++) {
      const input = node.controls[i];
      const channels = inputs[input.index];
      node.params[input.parameter] = channels?.length
        ? controlledValue(input, samples(channels, 0, frame))
        : node.base[input.parameter];
    }
  }

  function processNode(node, inputs, frame) {
    const {audio, kernel, params} = node;
    if (node.moduleId === 'mixer') {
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

  function processBlock(inputs, outputs, {run}, firstFrame) {
    if (disposed) return false;
    const frames = outputs[0]?.[0]?.length ?? 0;
    for (let frame = 0; frame < frames; frame++) {
      const absoluteFrame = firstFrame + frame;
      while (editIndex < edits.length && edits[editIndex].frame <= absoluteFrame) {
        const {index, name, value} = edits[editIndex++];
        nodes[index].params[name] = nodes[index].base[name] = value;
      }
      while (next < count && commands[next].frame <= absoluteFrame) {
        const command = commands[next];
        commands[next++] = undefined;
        const {base, params} = nodes[command.node];
        params[command.name] = base[command.name] = command.value;
      }
      const running = run[run.length === 1 ? 0 : frame] >= .5;
      if (running) {
        for (let i = 0; i < nodes.length; i++) updateControls(nodes[i], inputs, frame);
        for (let i = 0; i < readers.length; i++) readers[i].kernel.read(readers[i].params);
        for (let i = 0; i < work.length; i++) processNode(work[i], inputs, frame);
        for (let i = 0; i < readers.length; i++) {
          const node = readers[i];
          const input = node.audio[0];
          // Bound excitation at the feedback write so a user patch cannot accumulate unlimited energy.
          node.kernel.write(clamp(inputSample(input, inputs, 0, frame), -1, 1),
            clamp(inputSample(input, inputs, 1, frame), -1, 1));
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

  return {receive, processBlock};
}
