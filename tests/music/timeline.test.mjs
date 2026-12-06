import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const context = vm.createContext({window: {}});
for (const path of [
  'js/modules-data.js', 'js/patch-schema-data.js', 'js/patch-schema.js', 'js/patch-state.js',
  'js/engine/graph-compiler.js', 'js/patch-core.js', 'js/music/timeline.js',
]) {
  vm.runInContext(readFileSync(new URL('../../' + path, import.meta.url), 'utf8'), context, {filename: path});
}
const {FormantCore: core, FormantTimeline: timeline} = context.window;
const copy = value => JSON.parse(JSON.stringify(value));

function graph(nodes, edges = []) {
  const patch = {
    schemaVersion: core.VERSION, id: 'timeline-fixture', name: 'Timeline Fixture',
    presetId: null, bpm: 72, key: 'C major', seed: 42, macros: [], connections: [],
    nodes: nodes.map(([id, moduleId, params]) => {
      const node = core.createNode(moduleId, id);
      Object.assign(node.params, params);
      return node;
    }),
  };
  for (const [source, target, port] of edges) {
    const from = {node: source, port: 'out'}, to = {node: target, port};
    const {valid, error, ...metadata} = core.connectionCheck(patch, from, to);
    assert.ok(valid, error);
    patch.connections.push({id: 'edge-' + patch.connections.length, from, to, ...metadata});
  }
  return patch;
}

function compile(patch) {
  const compiled = core.compilePatch(patch, 6);
  assert.ok(compiled.valid, compiled.errors.join(' / '));
  return compiled.plan;
}

test('Project tempo updates only clocks that share the current tempo', () => {
  const patch = graph([
    ['sync-a', 'clock', {bpm: 72}], ['sync-b', 'clock', {bpm: 72}],
    ['local', 'clock', {bpm: 116}], ['voice', 'osc-sine', {}],
    ['seq', 'seq-step', {}],
  ], [['sync-a', 'seq', 'clock']]);
  const initial = copy(patch);
  for (const invalid of [19.9, 300.1, '120', NaN, Infinity, null]) {
    assert.equal(core.commands.setTempo(patch, invalid), false);
    assert.deepEqual(copy(patch), initial);
  }
  assert.equal(core.commands.setTempo(patch, 100.5), true);
  assert.equal(patch.bpm, 100.5);
  assert.deepEqual(Array.from(patch.nodes.slice(0, 3), node => node.params.bpm), [100.5, 100.5, 116]);
  assert.deepEqual(copy(patch.connections), initial.connections);
  assert.equal(core.commands.setTempo(patch, 300), true);
  assert.equal(core.commands.setTempo(patch, 20), true);
  const plan = compile(copy(patch));
  assert.equal(plan.schemaVersion, '1.0.0');
  assert.equal(plan.bpm, 20);
  assert.equal(plan.nodes.find(node => node.id === 'sync-a').params.bpm, 20);
  assert.equal(plan.nodes.find(node => node.id === 'local').params.bpm, 116);
});

test('Random voltage accepts equal endpoints and rejects reversed bounds in normalized patches and edits', () => {
  const patch = graph([['chance-value', 'random', {min: .3, max: .3}]]);
  compile(patch);
  assert.equal(core.commands.setParameter(patch, 'chance-value', 'min', .4).valid, false);
  assert.equal(patch.nodes[0].params.min, .3);
  patch.nodes[0].params.max = .2;
  const error = core.compilePatch(patch);
  assert.equal(error.valid, false);
  assert.match(error.errors.join(' '), /랜덤 범위/);
});

test('First-period hints follow division and swing parity through offset and nested dividers', () => {
  const patch = graph([
    ['clock', 'clock', {bpm: 120, division: 4, swing: .2}],
    ['even', 'clock-divider', {division: 2, offset: 0}],
    ['odd', 'clock-divider', {division: 3, offset: 1}],
    ['nested', 'clock-divider', {division: 3, offset: 1}],
    ['seq', 'seq-step', {}], ['rhythm', 'euclidean', {}],
    ['probability-mask', 'chance', {}], ['unpatched', 'seq-step', {}],
  ], [
    ['clock', 'even', 'clock'], ['clock', 'odd', 'clock'], ['odd', 'nested', 'clock'],
    ['even', 'seq', 'clock'], ['nested', 'rhythm', 'clock'], ['clock', 'probability-mask', 'gate'],
  ]);
  const periods = timeline.clockPeriods(compile(patch));
  for (const [id, expected] of [
    ['clock', .15], ['even', .25], ['odd', .35], ['nested', 1.15],
    ['seq', .25], ['rhythm', 1.15], ['probability-mask', .15],
  ]) assert.ok(Math.abs(periods.get(id) - expected) < 1e-12, id);
  assert.equal(periods.has('unpatched'), false);
});

test('Preset and captured input can form one sorted, JSON-serializable frame score', () => {
  const patch = graph([['keys', 'note-input', {}]]);
  patch.performance = {trigger: {kind: 'note-on', pitch: 48, velocity: .75, timeSeconds: .1}};
  const plan = compile(patch);
  const capture = timeline.capture(plan, 8000, 1200);
  const press = timeline.note(60.5, true, .3, 'c4');
  capture.record(press, 2200);
  capture.record({type: 'all-notes-off'}, 3600);
  capture.record(timeline.note(60.5, false, 0, 'c4'), 3000);
  press.velocity = .99;
  const saved = copy(capture.snapshot());
  assert.equal(saved.version, 1);
  assert.equal(saved.sampleRate, 8000);
  assert.equal(saved.truncated, false);
  assert.deepEqual(saved.plan, copy(plan));
  assert.deepEqual(saved.events.map(event => [event.type, event.frame]), [
    ['note', 1000], ['note', 1800], ['all-notes-off', 2400],
  ]);
  const score = copy(timeline.noteScore(saved.plan, saved.sampleRate, saved.events));
  assert.deepEqual(score.map(event => [event.frame, event.pitch, event.down, event.velocity]), [
    [800, 48, true, .75], [1000, 60.5, true, .3], [1800, 48, false, 0],
    [1800, 60.5, false, 0], [2400, undefined, undefined, undefined],
  ]);
});

test('Timeline rejects invalid note and render-frame inputs and marks capped capture', () => {
  const plan = compile(graph([['keys', 'note-input', {}]]));
  for (const invalid of [
    [-1, true, .5], [128, true, .5], [NaN, true, .5], [60, 1, .5],
    [60, true, 1.1], [60, true, .5, []], [60, true, .5, 'a'.repeat(81)],
  ]) assert.throws(() => timeline.note(...invalid), /MIDI/);
  for (const frame of [-1, 1.5, Infinity]) {
    assert.throws(() => timeline.noteScore(plan, 48000, [{type: 'all-notes-off', frame}]), /프레임/);
  }
  assert.throws(() => timeline.noteScore(plan, 48000, [{type: 'invalid', frame: 4}]), /이벤트/);
  assert.throws(() => timeline.noteScore(plan, 48000, new Array(4097)), /4096/);
  const capture = timeline.capture(plan, 48000, 50);
  const event = timeline.note(65, true);
  for (let frame = 50; frame < 50 + 4097; frame++) capture.record(event, frame);
  const snapshot = capture.snapshot();
  assert.equal(snapshot.truncated, true);
  assert.equal(snapshot.events.length, 4096);
  assert.equal(snapshot.events.at(-1).frame, 4095);
});
