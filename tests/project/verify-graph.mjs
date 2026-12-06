import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const read = path => readFileSync(new URL('../../' + path, import.meta.url), 'utf8');
const presets = JSON.parse(read('data/presets.json'));
const context = vm.createContext({ window: {} });
for (const path of [
  'js/modules-data.js',
  'js/patch-schema-data.js',
  'js/patch-schema.js',
  'js/patch-state.js',
  'js/engine/graph-compiler.js',
  'js/patch-core.js'
]) {
  vm.runInContext(read(path), context, { filename: path });
}
const core = context.window.FormantCore;
const copy = value => JSON.parse(JSON.stringify(value));
const preset = id => presets.find(item => item.id === id);
const quiet = preset('quiet-architecture');
const sample = preset('memory-fragments');

function compile(patch, revision = 1) {
  const result = core.compilePatch(patch, revision);
  assert.ok(result.valid, result.errors.join('\n'));
  return result;
}

function deepFrozen(value) {
  return !value || typeof value !== 'object' ||
    (Object.isFrozen(value) && Object.values(value).every(deepFrozen));
}

for (const { id, patch } of presets) {
  test(id + ' compiles to an immutable, detached, deterministic plan', () => {
    const { plan, patch: snapshot } = compile(patch, 7);
    assert.equal(plan.revision, 7);
    assert.equal(plan.schemaVersion, patch.schemaVersion);
    assert.deepEqual(copy(snapshot), patch);
    assert.notEqual(snapshot, patch);
    assert.equal(plan.nodes.length, patch.nodes.length);
    assert.equal(plan.connections.length, patch.connections.length);
    assert.ok(deepFrozen(plan));
    assert.deepEqual(copy(plan), copy(compile(copy(patch), 7).plan));
    const order = new Map(plan.order.map((id, position) => [id, position]));
    assert.equal(order.size, patch.nodes.length);
    for (const edge of patch.connections) {
      assert.ok(order.get(edge.from.node) < order.get(edge.to.node), edge.id);
      assert.ok(plan.upstream[edge.to.node].includes(edge.from.node), edge.id);
      assert.ok(plan.downstream[edge.from.node].includes(edge.to.node), edge.id);
    }
    for (const node of patch.nodes) {
      const compiled = plan.nodes.find(item => item.id === node.id);
      assert.ok(compiled, node.id);
      assert.notEqual(compiled.params, snapshot.nodes.find(item => item.id === node.id).params);
      assert.equal(Object.hasOwn(compiled, 'x') || Object.hasOwn(compiled, 'y'), false);
    }
  });
}

function graph(nodes) {
  return {
    schemaVersion: core.VERSION, id: 'fixture', name: 'Graph fixture', presetId: null,
    bpm: 80, key: 'C major', seed: 1,
    nodes: nodes.map(([id, moduleId]) => core.createNode(moduleId, id)),
    connections: [], macros: []
  };
}

test('Eurorack voltage paths round-trip through schema 1.0.0 with fixed endpoint conversions', () => {
  const patch = graph([
    ['voltage','constant'], ['carrier','osc-sine'], ['modulator','osc-triangle'],
    ['envelope','env-adsr'], ['clock','clock-divider'], ['vca','vca'],
  ]);
  patch.nodes[0].params.unit = 'volts';
  const paths = [
    ['pitch','voltage','out','carrier','pitch',{scale:12,offset:60}],
    ['fm','modulator','out','carrier','fm',{scale:5,offset:0}],
    ['gate','voltage','out','envelope','gate',{scale:1,offset:0,high:2,low:.5}],
    ['clock','voltage','out','clock','clock',{scale:1,offset:0,high:2,low:.5}],
    ['gain','voltage','out','vca','gain',{scale:.2,offset:0}],
  ];
  for (const [id, fromNode, fromPort, toNode, toPort] of paths) {
    const from = {node:fromNode,port:fromPort}, to = {node:toNode,port:toPort};
    const check = core.connectionCheck(patch, from, to);
    assert.ok(check.valid, check.error);
    assert.equal(check.adapter, undefined);
    patch.connections.push({id,from,to,kind:check.kind});
  }
  const {plan, patch:saved} = compile(copy(patch));
  assert.deepEqual(copy(saved), copy(patch));
  for (const [id,,,,,expected] of paths) {
    assert.deepEqual(copy(plan.connections.find(edge => edge.id === id).voltage), expected);
  }
  assert.equal(core.commands.setParameter(patch, 'voltage', 'unit', 'Hz').valid, false);
  assert.equal(patch.nodes[0].params.unit, 'volts');
  const tampered = copy(patch);
  tampered.connections[0].adapter = 'cv-to-pitch';
  tampered.connections[0].mapping = {inMin:0,inMax:1,outMin:0,outMax:12,curve:'linear',clamp:true};
  assert.equal(core.compilePatch(tampered).valid, false);
});

test('FM inputs reject unit-mismatched, stereo and recursive patch cords', () => {
  const patch = graph([['carrier','osc-pulse'], ['stereo','mixer'], ['constant','constant']]);
  const target = {node:'carrier',port:'fm'};
  const {params} = patch.nodes[2];
  const check = (node, port = 'out') => core.connectionCheck(patch, {node,port}, target);
  assert.equal(check('constant').valid, true);
  params.unit = 'volts';
  assert.equal(check('constant').valid, true);
  params.unit = 'Hz';
  assert.equal(check('constant').valid, false);
  assert.equal(check('stereo').valid, false);
  assert.equal(check('carrier').valid, false);
});

test('catalog parameter boundaries and enum choices follow the patch model for all 72 modules', () => {
  const modules = context.window.FORMANT_MODULES;
  assert.equal(new Set(modules.map(module => module.id)).size, 72);
  for (const module of modules) {
    compile(graph([['test', module.id]]));
    for (const parameter of module.parameters) {
      const {id, type, min, max, options} = parameter;
      const values = type === 'number' ? [min,max] : type === 'boolean' ? [false,true] : options.map(option => option.value);
      for (const value of values) {
        const patch = graph([['test', module.id]]);
        const {params} = patch.nodes[0];
        if (module.id === 'clamp' || module.id === 'random') {
          if (id === 'min') params.max = max;
          if (id === 'max') params.min = min;
        }
        if (module.id === 'map' && id === 'inMin') params.inMax = max;
        if (module.id === 'map' && id === 'inMax') params.inMin = min;
        // A map cannot place both input endpoints at the same outer bound.
        const collapsesMapInput = module.id === 'map' && ((id === 'inMin' && value === max) || (id === 'inMax' && value === min));
        const result = core.commands.setParameter(patch,'test',id,value);
        assert.equal(result.valid,!collapsesMapInput,`${module.id}.${id}=${value}: ${result.error}`);
        if (result.valid) {
          assert.equal(patch.nodes[0].params[id],value);
          compile(patch);
        }
      }
      const span = max - min || 1;
      const invalid = type === 'number' ? [min - span,max + span] : type === 'boolean' ? [1] : ['__invalid__'];
      for (const value of invalid) {
        const patch = graph([['test',module.id]]);
        patch.nodes[0].params[id] = value;
        assert.equal(core.compilePatch(patch).valid,false,`${module.id}.${id} rejects ${value} on import`);
      }
    }
  }
});

function connect(patch, id, source, output, target, input) {
  const from = { node: source, port: output };
  const to = { node: target, port: input };
  const { valid, error, ...contract } = core.connectionCheck(patch, from, to);
  assert.ok(valid, error);
  patch.connections.push({ id, from, to, ...contract });
}

function feedbackGraph() {
  const patch = graph([['source','osc-sine'], ['mix','mixer'], ['diffusion','allpass'],
    ['delay','delay-mod'], ['main','output']]);
  patch.nodes.find(node => node.id === 'delay').params.wet = 1;
  connect(patch, 'excite', 'source', 'out', 'mix', 'in1');
  connect(patch, 'mix-to-diffusion', 'mix', 'out', 'diffusion', 'in');
  connect(patch, 'diffusion-to-delay', 'diffusion', 'out', 'delay', 'in');
  connect(patch, 'return', 'delay', 'out', 'mix', 'in2');
  connect(patch, 'main-signal', 'mix', 'out', 'main', 'in');
  return patch;
}

test('feeds one causal Worklet island from a native source and preserves its external fan-out', () => {
  const patch = feedbackGraph();
  const {plan} = compile(patch);
  assert.deepEqual(copy(plan.islands), [{order:['delay','mix','diffusion'], delays:['delay'],
    edges:['diffusion-to-delay','mix-to-diffusion','return']}]);
  assert.equal(plan.activeNodeIds.length, 5);
  assert.ok(plan.upstream.delay.includes('diffusion'));
  patch.nodes.reverse();
  patch.connections.reverse();
  assert.deepEqual(copy(compile(copy(patch)).plan), copy(plan));
  assert.ok(deepFrozen(plan.islands[0]));
});

test('rejects wet changes and wet macro ranges that would add same-sample feedthrough', () => {
  const patch = feedbackGraph();
  assert.equal(core.commands.setParameter(patch, 'delay', 'wet', .8).valid, false);
  assert.equal(patch.nodes.find(node => node.id === 'delay').params.wet, 1);
  patch.macros.push({id:'wet', name:'Wet', value:1,
    targets:[{node:'delay', param:'wet', min:0, max:1, curve:'linear'}]});
  assert.ok(core.compilePatch(patch).errors.some(error => error.includes('wet 100%')));
});

test('rejects a native-node loop and an algebraic loop inside an otherwise delayed island', () => {
  const patch = feedbackGraph();
  const native = core.createNode('delay','native');
  patch.nodes.push(native);
  connect(patch, 'native-in', 'mix', 'out', 'native', 'in');
  const nativeReturn = core.connectionCheck(patch, {node:'native',port:'out'}, {node:'mix',port:'in3'});
  assert.match(nativeReturn.error, /DSP 영역/);
  patch.nodes.push(core.createNode('mixer','branch'));
  connect(patch, 'branch-in', 'mix', 'out', 'branch', 'in1');
  const algebraic = core.connectionCheck(patch, {node:'branch',port:'out'}, {node:'mix',port:'in3'});
  assert.match(algebraic.error, /0 지연/);
});

test('graph plan resolves fan-out, channel adaptation, units and output reachability', () => {
  const patch = graph([
    ['source', 'osc-sine'], ['filter', 'filter-lowpass'], ['tap', 'delay'],
    ['master', 'output'], ['mod', 'constant'], ['idle', 'constant']
  ]);
  patch.nodes.find(node => node.id === 'mod').params.unit = 'Hz';
  connect(patch, 'first', 'source', 'out', 'filter', 'in');
  connect(patch, 'second', 'source', 'out', 'tap', 'in');
  connect(patch, 'third', 'filter', 'out', 'master', 'in');
  connect(patch, 'cutoff', 'mod', 'out', 'filter', 'cutoff');
  const { plan } = compile(patch);
  assert.deepEqual(copy(plan.order), ['idle', 'mod', 'source', 'filter', 'master', 'tap']);
  assert.deepEqual(copy(plan.outputs), ['master']);
  assert.deepEqual(copy(plan.activeNodeIds), ['mod', 'source', 'filter', 'master']);
  assert.deepEqual(copy(plan.downstream.source), ['filter', 'tap']);
  assert.deepEqual(copy(plan.upstream.filter), ['mod', 'source']);
  const policy = id => copy(plan.connections.find(edge => edge.id === id).channelPolicy);
  assert.deepEqual(policy('first'), { sourceChannels: 1, targetChannels: 2, mode: 'mono-to-stereo' });
  assert.deepEqual(policy('third'), { sourceChannels: 2, targetChannels: 2, mode: 'direct' });
  assert.deepEqual(policy('cutoff'), { sourceChannels: 1, targetChannels: 1, mode: 'direct' });
  assert.equal(plan.nodes.find(node => node.id === 'mod').outputs[0].unit.toLowerCase(), 'hz');
  const cutoff = plan.nodes.find(node => node.id === 'filter').inputs.find(port => port.id === 'cutoff');
  assert.equal(cutoff.unit, 'hz');
  assert.equal(cutoff.mode, 'absolute');
  patch.nodes.reverse();
  patch.connections.reverse();
  assert.deepEqual(copy(compile(patch).plan), copy(plan), 'graph array order is irrelevant to execution');
});

test('JSON round-trip preserves steps, assets, performance, macros, and edit coordinates', () => {
  const result = compile(sample.patch);
  assert.ok(result.warnings.some(message => message.includes(sample.patch.assets[0].id)));
  const roundTrip = compile(copy(result.patch));
  assert.deepEqual(copy(roundTrip.patch), sample.patch);
  assert.deepEqual(copy(roundTrip.plan), copy(result.plan));
  const stepNode = sample.patch.nodes.find(node => node.state?.steps);
  assert.deepEqual(copy(result.plan.nodes.find(node => node.id === stepNode.id).state), stepNode.state);
  assert.deepEqual(copy(result.plan.macros), sample.patch.macros);
  assert.deepEqual(copy(result.plan.assets), sample.patch.assets);
  assert.deepEqual(copy(result.plan.performance), sample.patch.performance);
});

function rejects(name, mutate, path, fixture = quiet.patch) {
  test('rejects ' + name, () => {
    const patch = copy(fixture);
    mutate(patch);
    const original = structuredClone(patch);
    const result = core.compilePatch(patch);
    assert.equal(result.valid, false);
    assert.ok(result.errors.some(message => message.includes(path)), result.errors.join('\n'));
    assert.equal(result.patch, undefined);
    assert.equal(result.plan, undefined);
    assert.deepEqual(patch, original);
  });
}

rejects('a malformed ID', p => { p.nodes[0].id = '-invalid'; }, '$.nodes[0].id');
rejects('another schema version', p => { p.schemaVersion = '2.0.0'; }, '$.schemaVersion');
rejects('an extra property', p => { p.nodes[0].extra = true; }, '$.nodes[0].extra');
rejects('an unknown module', p => { p.nodes[0].moduleId = 'missing'; }, 'n01');
rejects('an unknown port', p => { p.connections[0].from.port = 'missing'; }, 'c01');
rejects('a duplicate node ID', p => { p.nodes[1].id = p.nodes[0].id; }, 'n01');
rejects('a non-finite value', p => { p.nodes[0].params.frequency = NaN; }, '$.nodes[0].params.frequency');
rejects('an out-of-range parameter', p => { p.nodes[0].params.frequency = 999999; }, 'n01.frequency');
rejects('a second cable at an occupied input', p => {
  p.connections.push({ id: 'occupied', kind: 'audio', from: { node: 'n01', port: 'out' }, to: { node: 'n03', port: 'in' } });
}, 'occupied');
rejects('a cycle', p => {
  p.connections.shift();
  p.connections.push({ id: 'cycle', kind: 'audio', from: { node: 'n03', port: 'out' }, to: { node: 'n02', port: 'in' } });
}, 'cycle');
rejects('a missing adapter mapping', p => { delete p.connections.find(edge => edge.adapter === 'cv-range').mapping; }, '.mapping');
rejects('an invalid mapping range', p => {
  const { mapping } = p.connections.find(edge => edge.adapter === 'cv-range');
  mapping.inMax = mapping.inMin;
}, 'CV');
rejects('a duplicate macro target', p => {
  p.macros.push({ ...p.macros[0], id: 'duplicate-target' });
}, 'duplicate-target');
rejects('malformed sequencer state', p => {
  p.nodes.find(node => node.state?.steps).state.steps[0].velocity = 2;
}, '.state.steps[0].velocity');
rejects('a malformed asset hash', p => { p.assets[0].sha256 = 'invalid'; }, '.sha256', sample.patch);
rejects('a reversed sampler region', p => {
  const sampler = p.nodes.find(node => node.moduleId === 'sampler');
  Object.assign(sampler.params, {start:.9, end:.2});
}, '시작 위치', sample.patch);
rejects('a dangling asset reference', p => {
  p.nodes.find(node => node.state?.assetRef).state.assetRef = 'missing';
}, '.assetRef', sample.patch);
rejects('invalid performance metadata', p => { p.performance.renderSeconds = -1; }, 'performance.renderSeconds');
rejects('too many nodes', p => { p.nodes.length = 257; }, '$.nodes');
rejects('too many connections', p => { p.connections.length = 1025; }, '$.connections');

test('commands clone presets, duplicate state by value, and delete only affected nodes and links', () => {
  const { patch } = core.commands.clonePreset(quiet, 2);
  const source = patch.nodes.find(node => node.state?.steps);
  const duplicate = core.commands.duplicateNode(patch, source.id, 'duplicate', 950, 870);
  assert.ok(duplicate);
  assert.deepEqual(copy(duplicate.state), copy(source.state));
  duplicate.state.steps[0].velocity = 0;
  assert.notEqual(source.state.steps[0].velocity, 0);
  assert.equal(core.commands.duplicateNode(patch, source.id, 'duplicate', 0, 0), null);
  assert.ok(core.commands.applyMacro(patch, patch.macros[0].id, 0.82));
  const removed = new Set(['n03', 'n04']);
  const remainingConnections = patch.connections.filter(edge => !removed.has(edge.from.node) && !removed.has(edge.to.node));
  const remainingMacros = copy(patch.macros.map(macro => ({
    ...macro, targets: macro.targets.filter(target => !removed.has(target.node))
  })).filter(macro => macro.targets.length > 0));
  assert.equal(core.commands.deleteNodes(patch, removed), true);
  assert.ok(patch.nodes.every(node => !removed.has(node.id)));
  assert.deepEqual(patch.connections, remainingConnections);
  assert.deepEqual(copy(patch.macros), remainingMacros);
  assert.notEqual(quiet.patch.macros[0].value, 0.82);
  compile(patch);
});

test('parameter edits that would invalidate a connected unit are atomic', () => {
  const patch = graph([['mod', 'constant'], ['filter', 'filter-lowpass']]);
  const { mod } = Object.fromEntries(patch.nodes.map(node => [node.id, node]));
  mod.params.unit = 'Hz';
  connect(patch, 'cutoff', 'mod', 'out', 'filter', 'cutoff');
  const original = copy(patch);
  assert.equal(core.commands.setParameter(patch, 'mod', 'unit', 'normalized').valid, false);
  assert.deepEqual(copy(patch), original);
  patch.connections = [];
  assert.equal(core.commands.setParameter(patch, 'mod', 'unit', 'normalized').valid, true);
  assert.equal(mod.params.unit, 'normalized');
});

test('invalid revision fails without producing a plan', () => {
  const result = core.compilePatch(quiet.patch, -1);
  assert.equal(result.valid, false);
  assert.equal(result.plan, undefined);
  assert.ok(result.errors.some(error => error.includes('revision')));
});
