import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import { utilityKernels } from '../../js/dsp/kernels/utilities.mjs';

const read = path => readFileSync(new URL('../../' + path, import.meta.url), 'utf8');
const catalog = JSON.parse(read('data/modules.json'));

function setup(id, overrides, connected, sampleRate = 1000) {
  const module = catalog.find(item => item.id === id);
  const params = Object.fromEntries(module.parameters.map(item => [item.id, item.default]));
  Object.assign(params, overrides);
  const input = new Float64Array(module.inputs.length);
  const output = new Float64Array(module.outputs.length);
  const connections = connected ? Uint8Array.from(connected) : new Uint8Array(input.length).fill(1);
  const tick = utilityKernels[id](sampleRate);
  return {
    params,
    reset: tick.reset,
    sample(...values) {
      input.fill(0);
      input.set(values);
      tick(input, output, params, connections);
      return output.length === 1 ? output[0] : Array.from(output);
    }
  };
}

test('comparator holds state within the hysteresis band and resets low', () => {
  const {sample, reset} = setup('comparator', {threshold:0.5, hysteresis:0.2});
  assert.deepEqual([0.5, 0.59, 0.6, 0.5, 0.4, 0.39].map(value => sample(value)), [0, 0, 1, 1, 1, 0]);
  sample(1);
  reset();
  assert.equal(sample(0.5), 0);
  const equal = setup('comparator', {threshold:0.5, hysteresis:0});
  assert.deepEqual([0.5, 0.5, 0.5].map(value => equal.sample(value)), [1, 1, 1]);
});

test('logic truth tables preserve one-sample gate state and unpatched inputs are low', () => {
  for (const [id, expected] of [
    ['logic-and', [0, 0, 0, 1]],
    ['logic-or', [0, 1, 1, 1]],
    ['logic-xor', [0, 1, 1, 0]]
  ]) {
    const {sample} = setup(id);
    assert.deepEqual([sample(0, 0), sample(0, 1), sample(1, 0), sample(1, 1)], expected);
    assert.deepEqual([sample(0, 0), sample(1, 1), sample(0, 0)], [0, expected[3], 0]);
    assert.equal(setup(id, {threshold:0}, [0, 0]).sample(0, 0), 0);
  }
});

test('Gate Delay preserves exact pulse boundaries with a delay change during the pulse', () => {
  for (const blockFrames of [64, 128, 256]) {
    const {sample, params} = setup('gate-delay', {time:0.003});
    const high = [];
    for (let block = 0; block < 2; block++) {
      for (let sampleIndex = 0; sampleIndex < blockFrames; sampleIndex++) {
        const frame = block * blockFrames + sampleIndex;
        if (frame === blockFrames) params.time = 0.001;
        if (sample((frame >= blockFrames - 1 && frame <= blockFrames) || frame === blockFrames + 4 ? 1 : 0)) {
          high.push(frame);
        }
      }
    }
    assert.deepEqual(high, [blockFrames + 2, blockFrames + 3, blockFrames + 5], `${blockFrames}-sample blocks`);
  }
});

test('Gate Delay handles zero, maximum, overlapping and immediate delay and reset', () => {
  const zero = setup('gate-delay', {time:0});
  assert.deepEqual([zero.sample(1), zero.sample(0)], [1, 0]);

  const maximum = setup('gate-delay', {time:4});
  const high = [];
  for (let frame = 0; frame <= 4001; frame++) {
    if (maximum.sample(frame === 0 ? 1 : 0)) high.push(frame);
  }
  assert.deepEqual(high, [4000]);
  maximum.sample(1);
  maximum.reset();
  for (let frame = 0; frame <= 4000; frame++) assert.equal(maximum.sample(0), 0);

  const overlap = setup('gate-delay', {time:0.005});
  const overlapHigh = [];
  for (let frame = 0; frame < 14; frame++) {
    if (frame === 7) overlap.params.time = 0;
    if (overlap.sample((frame >= 1 && frame <= 5) || frame === 7 ? 1 : 0)) overlapHigh.push(frame);
  }
  assert.deepEqual(overlapHigh, [6, 7, 8, 9, 10]);

  const immediate = setup('gate-delay', {time:0.003, changeMode:'immediate'});
  assert.deepEqual([immediate.sample(1), immediate.sample(1)], [0, 0]);
  immediate.params.time = 0.002;
  assert.deepEqual([immediate.sample(0), immediate.sample(0), immediate.sample(0)], [1, 1, 0]);
});

test('Attenuverter handles polarity at startup and smooths later changes', () => {
  for (const amount of [-1, 0, 1]) {
    assert.equal(setup('attenuverter', {amount}).sample(10), 10 * amount);
  }
  const node = setup('attenuverter', {amount:1});
  assert.equal(node.sample(1), 1);
  node.params.amount = -1;
  const first = node.sample(1);
  assert.ok(first < 1 && first > -1);
  for (let i = 0; i < 4; i++) node.sample(1);
  assert.equal(node.sample(1), -1);
});

test('scalar arithmetic keeps signed CV, ignores nonfinite values and respects unpatched B', () => {
  assert.equal(setup('offset', {value:-5}).sample(2), -3);
  const add = setup('add');
  assert.equal(add.sample(1e-4, -2e-4), -1e-4);
  assert.equal(add.sample(Infinity, 0.01), 0.01);
  assert.equal(add.sample(Number.MAX_VALUE, Number.MAX_VALUE), 0);
  assert.equal(setup('multiply', {gain:-2}, [1, 0]).sample(0.6, 0), -1.2);
  assert.equal(setup('multiply', {gain:-2}).sample(0.6, 0), 0);
  assert.equal(setup('multiply').sample(-3, -4), 12);
  assert.deepEqual(setup('minmax').sample(2, -3), [-3, 2]);
  assert.deepEqual(setup('minmax').sample(2, 2), [2, 2]);
});

test('Clamp and Range Map respect endpoints, reversal, and the exponential midpoint', () => {
  const limit = setup('clamp', {min:-1, max:2});
  assert.deepEqual([limit.sample(-3), limit.sample(1), limit.sample(3)], [-1, 1, 2]);
  assert.equal(setup('clamp', {min:-0.5, max:-0.5}).sample(3), -0.5);
  const from = {inMin:-1, inMax:1, outMin:1600, outMax:100};
  const reverse = setup('map', from);
  assert.deepEqual([reverse.sample(-10), reverse.sample(0), reverse.sample(10)], [1600, 850, 100]);
  assert.ok(Math.abs(setup('map', {...from, curve:'exponential'}).sample(0) - 400) < 1e-10);
  assert.equal(setup('map', {inMin:0, inMax:0}).sample(0), 0);
  assert.equal(setup('map', {outMin:0, curve:'exponential'}).sample(0.5), 0);
});

test('Switch defaults when unpatched and retargets fades from the current mix', () => {
  assert.equal(setup('switch', {default:'b'}, [1, 1, 0]).sample(2, 10, 0), 10);
  const hard = setup('switch', {fade:0});
  assert.deepEqual([hard.sample(2, 10, 0), hard.sample(2, 10, 0.5)], [2, 10]);
  const soft = setup('switch', {fade:0.004});
  assert.deepEqual([soft.sample(2, 10, 0), soft.sample(2, 10, 1), soft.sample(2, 10, 1)], [2, 2, 4]);
  assert.deepEqual([soft.sample(2, 10, 0), soft.sample(2, 10, 0), soft.sample(2, 10, 0)], [6, 5, 4]);
  assert.deepEqual([soft.sample(2, 10, 0), soft.sample(2, 10, 0)], [3, 2]);
});

test('project import, individual and macro edits enforce cross-parameter bounds atomically', () => {
  const context = vm.createContext({window:{}});
  for (const path of [
    'js/modules-data.js', 'js/patch-schema-data.js', 'js/patch-schema.js',
    'js/patch-state.js', 'js/engine/graph-compiler.js', 'js/patch-core.js'
  ]) vm.runInContext(read(path), context, {filename:path});
  const {FormantCore: core} = context.window;
  const clamp = core.createNode('clamp', 'clamp', 0, 0);
  const map = core.createNode('map', 'map', 0, 0);
  const patch = {
    schemaVersion:core.VERSION, id:'bounds', name:'Bounds', presetId:null,
    bpm:80, key:'C major', seed:1, nodes:[clamp, map], connections:[], macros:[]
  };
  map.params.outMin = 440;
  map.params.outMax = 100;
  map.params.curve = 'exponential';
  assert.equal(core.compilePatch(patch).valid, true);
  assert.equal(core.commands.setParameter(patch, 'map', 'outMax', 0).valid, false);
  assert.equal(map.params.outMax, 100);
  assert.equal(core.commands.setParameter(patch, 'clamp', 'max', -1).valid, false);
  assert.equal(clamp.params.max, 1);

  map.params.inMax = map.params.inMin;
  assert.equal(core.validatePatch(patch).valid, false);
  map.params.inMax = 1;
  clamp.params.min = 2;
  assert.equal(core.validatePatch(patch).valid, false);
  clamp.params.min = 0;

  const macro = {
    id:'macro', name:'Bounds', value:0,
    targets:[
      {node:'clamp', param:'min', min:0, max:2, curve:'linear'},
      {node:'clamp', param:'max', min:1, max:3, curve:'linear'}
    ]
  };
  patch.macros.push(macro);
  assert.equal(core.commands.applyMacro(patch, macro.id, 1), true);
  assert.deepEqual([clamp.params.min, clamp.params.max], [2, 3]);
  macro.targets[1].max = 1;
  assert.equal(core.commands.applyMacro(patch, macro.id, 0.75), false);
  assert.deepEqual([macro.value, clamp.params.min, clamp.params.max], [1, 2, 3]);
});
