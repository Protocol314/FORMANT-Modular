import {createSampler, createGranular} from './kernels/samples.mjs';

export const SAMPLE_SLOTS = ['p0','p1','p2','p3','p4','p5'];

const finite = value => Number.isFinite(value) ? value : 0;
const minmax = (value,min,max) => Math.min(max, Math.max(min,value));

function signal(inputs, input, channel, frame) {
  const channels = inputs[input];
  return finite((channels?.[channel] ?? channels?.[0])?.[frame]);
}

function controlValue(values, frame) {
  return values[values.length === 1 ? 0 : frame];
}

export function createSampleBlock({moduleId, params, state, revision, numericNames, connected, asset, seed, nodeId, loopEvents = []}, sampleRate) {
  const sampler = moduleId === 'sampler';
  const kernel = sampler ? createSampler({asset, rootNote:state?.rootNote ?? asset.metadata?.rootNote ?? 60,
    pitchConnected:connected[0], gateConnected:connected[1]}, sampleRate)
    : createGranular({asset, seconds:state?.bufferSeconds, seed, nodeId, moduleSeed:state?.seed ?? 1}, sampleRate);
  const values = {...params};
  const vectors = new Array(numericNames.length);
  const commands = new Array(128);
  let next = 0, count = 0, offlineNext = 0, disposed = false;

  function receive(message) {
    if (!message || message.revision !== revision) return false;
    if (message.type === 'dispose') {
      disposed = true;
      return true;
    }
    if (!sampler || message.type !== 'parameter' || message.name !== 'loop' || typeof message.value !== 'boolean' ||
        !Number.isSafeInteger(message.frame) || message.frame < 0) return false;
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
    const {run, excite} = parameters;
    for (let i = 0; i < vectors.length; i++) vectors[i] = parameters[SAMPLE_SLOTS[i]];
    for (let frame = 0; frame < left.length; frame++) {
      const currentFrame = firstFrame + frame;
      while (offlineNext < loopEvents.length && loopEvents[offlineNext].frame <= currentFrame) {
        values.loop = loopEvents[offlineNext++].value;
      }
      while (next < count && commands[next].frame <= currentFrame) {
        values.loop = commands[next].value;
        commands[next++] = undefined;
      }
      let sampleL = 0, sampleR = 0;
      if (controlValue(run, frame) >= .5) {
        for (let i = 0; i < vectors.length; i++) values[numericNames[i]] = controlValue(vectors[i], frame);
        const generating = controlValue(excite, frame) >= .5;
        if (sampler) {
          kernel.process(values, signal(inputs, 0, 0, frame), signal(inputs, 1, 0, frame), generating);
        } else {
          const position = connected[1] ? minmax(signal(inputs, 1, 0, frame), 0, 1) : values.position;
          const freeze = connected[2] && signal(inputs, 2, 0, frame) >= .5;
          kernel.process(values, signal(inputs, 0, 0, frame), signal(inputs, 0, 1, frame), position, freeze, generating);
        }
        sampleL = finite(Math.fround(kernel.left));
        sampleR = finite(Math.fround(kernel.right));
      }
      left[frame] = sampleL;
      if (right) right[frame] = sampleR;
    }
    return true;
  }

  return {receive, processBlock};
}
