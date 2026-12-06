import assert from 'node:assert/strict';
import test from 'node:test';
import {createSampler, createGranular} from '../../js/dsp/kernels/samples.mjs';
import {createSampleBlock, SAMPLE_SLOTS} from '../../js/dsp/sample-block.mjs';

const samplerParams = {rate:1, start:0, end:1, loop:false, volume:0};
const granularParams = {grainSize:.1, density:10, position:.5, spread:0, pitch:0, wet:1};

function data(rate, frames, build, right) {
  return {sampleRate:rate, channels:[Float32Array.from({length:frames}, (_,i) => build(i)),
    ...(right ? [Float32Array.from({length:frames}, (_,i) => right(i))] : [])]};
}

function rms(array, lower = 0, upper = array.length) {
  let sum = 0;
  for (let i = lower; i < upper; i++) sum += array[i] ** 2;
  return Math.sqrt(sum / (upper - lower));
}

test('Sampler uses the stored root note and decoded sample rate when applying pitch or speed', () => {
  const sourceRate = 16000, sampleRate = 8000, frequency = 200;
  const source = data(sourceRate, sourceRate * 2, i => .5 * Math.sin(2 * Math.PI * i * frequency / sourceRate),
    i => .25 * Math.cos(2 * Math.PI * i * frequency / sourceRate));
  for (const [pitch,rate,expected] of [[45,1,100],[57,1,200],[69,1,400],[69,.5,200]]) {
    const kernel = createSampler({asset:source, rootNote:57, pitchConnected:true, gateConnected:false}, sampleRate);
    const params = {...samplerParams, rate, volume:-6};
    const left = new Float64Array(sampleRate), right = new Float64Array(sampleRate);
    let rising = 0;
    for (let frame = 0; frame < sampleRate; frame++) {
      kernel.process(params, pitch, 0, true);
      left[frame] = kernel.left;
      right[frame] = kernel.right;
      if (frame && left[frame] > 0 && left[frame - 1] <= 0) rising++;
    }
    assert.ok(Math.abs(rising - expected) <= 1, `${pitch}/${rate}: ${rising}`);
    assert.ok(Math.abs(rms(left, 80) / rms(right, 80) - 2) < .002);
    assert.ok(Math.abs(rms(left,80) - .5 * 10 ** (-6 / 20) / Math.sqrt(2)) < .001);
  }
});

test('Sampler confines the selected slice and crossfades opposite loop endpoints', () => {
  const source = data(1000, 1000, i => i < 200 || i >= 600 ? 0 : i < 400 ? .7 : -.7);
  const kernel = createSampler({asset:source, rootNote:60, pitchConnected:false, gateConnected:false}, 1000);
  const params = {...samplerParams, start:.2, end:.6, loop:true};
  const values = new Float64Array(430);
  for (let frame = 0; frame < values.length; frame++) {
    kernel.process(params, 0, 0, true);
    values[frame] = kernel.left;
    assert.equal(kernel.right, kernel.left);
  }
  assert.ok(values[40] > .69 && values[300] < -.69 && values[430 - 1] > .69);
  for (let frame = 391; frame <= 405; frame++) assert.ok(Math.abs(values[frame] - values[frame - 1]) < .3);
});

function sampleBlock(asset, params, loopEvents = []) {
  return createSampleBlock({moduleId:'sampler', asset, params, state:{rootNote:60}, numericNames:['rate','start','end','volume'],
    connected:[false,true], nodeId:'s', revision:2, seed:1, loopEvents}, 1000);
}

function processSampler(block, frames, startFrame, params, gate, excite = [1]) {
  const result = [new Float32Array(frames), new Float32Array(frames)];
  const parameters = Object.fromEntries(['rate','start','end','volume'].map((name, i) => [SAMPLE_SLOTS[i], [params[name]]]));
  block.processBlock([[new Float32Array(frames)], [Float32Array.from({length:frames}, (_,frame) => gate(startFrame + frame))]], [result],
    {run:[1], excite, ...parameters}, startFrame);
  return result[0];
}

test('Sampler triggers at a gate edge on a render-quantum boundary and releases on source cutoff', () => {
  const sample = data(1000, 1000, () => .6);
  const block = sampleBlock(sample, samplerParams);
  const gate = frame => frame >= 128 ? 1 : 0;
  assert.ok(processSampler(block, 128, 0, samplerParams, gate).every(sample => sample === 0));
  const next = processSampler(block, 36, 128, samplerParams, gate, Array.from({length:36}, (_,i) => i < 24 ? 1 : 0));
  assert.equal(next[0], 0);
  assert.ok(next[1] > .1 && next[23] > .59 && next[25] < .5);
  assert.ok(next.subarray(29).every(sample => sample === 0));
  assert.equal(block.receive({type:'dispose', revision:2}), true);
  assert.equal(block.processBlock([], [], {}, 272), false);
});

test('Sampler applies offline Boolean automation beyond the bounded live command queue', () => {
  const sample = data(1000, 1000, () => .6);
  const params = {...samplerParams};
  const events = Array.from({length:150}, (_,i) => ({name:'loop',frame:i + 10,value:false}));
  events.push({name:'loop',frame:160,value:true});
  const block = sampleBlock(sample, params, events);
  const signal = processSampler(block, 190, 0, params, frame => frame < 140 ? 1 : 0);
  assert.ok(signal[140] > .59 && signal[161] < .5);
  assert.ok(signal.subarray(165).every(sample => sample === 0));
});

test('Asset-granular Position and seeded spread select different original material', () => {
  const fixture = data(8000, 8000, i => i < 4000 ? .1 : .9);
  const opts = {asset:fixture, nodeId:'cloud', seed:7, moduleSeed:19};
  const a = createGranular(opts, 8000), b = createGranular(opts, 8000);
  for (let frame = 0; frame < 400; frame++) {
    a.process(granularParams, 0, 0, 0, false, true);
    b.process(granularParams, 0, 0, 1, false, true);
  }
  assert.ok(a.left > .099 && a.left < .101);
  assert.ok(b.left > .89 && b.left < .91);
  assert.equal(a.left, a.right);

  const asset = data(8000, 8000, i => .5 * Math.sin(i / 13) * (i / 8000));
  const params = {...granularParams, spread:.9, density:23};
  const take = (moduleSeed, nodeId) => {
    const kernel = createGranular({...opts, asset, moduleSeed, nodeId}, 8000);
    return Float32Array.from({length:3300}, () => {
      kernel.process(params, 0, 0, .5, false, true);
      return kernel.left;
    });
  };
  const first = take(23,'cloud');
  assert.deepEqual(first, take(23,'cloud'));
  assert.notDeepEqual(first, take(24,'cloud'));
  assert.notDeepEqual(first, take(23,'other-cloud'));
});

test('Live granular Freeze preserves the ring and source cutoff drains its active grains', () => {
  const params = {...granularParams, grainSize:.03, density:64};
  const kernel = createGranular({seconds:.07, seed:2, nodeId:'live', moduleSeed:1}, 8000);
  for (let i = 0; i < 8000; i++) kernel.process(params, .5, -.25, .7, false, true);
  let peak = 0;
  for (let i = 0; i < 2000; i++) {
    kernel.process(params, -.8, 0, .7, true, true);
    assert.ok(kernel.left >= 0 && kernel.right <= 0);
    peak = Math.max(peak, kernel.left);
  }
  assert.ok(peak > .45);
  for (let i = 0; i < 1200; i++) kernel.process(params, -.8, .2, .7, false, true);
  let thawed = 0;
  for (let i = 0; i < 300; i++) {
    kernel.process(params, -.8, .2, .7, false, true);
    assert.ok(kernel.left <= 0 && kernel.right >= 0);
    thawed = Math.min(thawed, kernel.left);
  }
  assert.ok(thawed < -.7);
  for (let i = 0; i <= 240; i++) kernel.process(params, -.8, 0, .7, false, false);
  assert.equal(kernel.left, 0);
  assert.ok(kernel.right === 0);
});

test('Granular pitch accounts for the asset rate and the output sample clock', () => {
  const sampleRate = 16000;
  const asset = data(8000, 8000, i => .6 * Math.sin(2 * Math.PI * i * 200 / 8000));
  for (const [pitch,frequency] of [[-12,100],[0,200],[12,400]]) {
    const params = {...granularParams, pitch};
    const kernel = createGranular({asset,seed:1,nodeId:'pitch',moduleSeed:2}, sampleRate);
    const window = 800, lower = 300;
    let rising = 0, previous = 0;
    for (let frame = 0; frame < lower + window; frame++) {
      kernel.process(params, 0, 0, 0, false, true);
      if (frame >= lower && kernel.left > 0 && previous <= 0) rising++;
      previous = kernel.left;
    }
    assert.ok(Math.abs(rising - frequency * window / sampleRate) <= 1, `${pitch}: ${rising}`);
  }
});

test('Maximum grain density and overlap remain bounded independently in stereo', () => {
  const opts = {asset:data(8000, 24000, () => .3, () => -.17), seed:3, nodeId:'pool', moduleSeed:8};
  const params = {...granularParams, grainSize:1, density:64, spread:1};
  const kernel = createGranular(opts, 8000);
  let strongest = 0;
  for (let i = 0; i < 8000 * 4; i++) {
    kernel.process(params, 0, 0, .98, false, true);
    assert.ok(kernel.left >= 0 && kernel.left <= .301);
    assert.ok(kernel.right <= 0 && kernel.right >= -.171);
    strongest = Math.max(strongest, kernel.left);
  }
  assert.ok(strongest > .1);
});
