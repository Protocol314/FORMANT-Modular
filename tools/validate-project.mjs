#!/usr/bin/env node
/**
 * FORMANT design-package verifier. No network, npm packages, DOM, or audio DSP.
 * Run from any directory: node /path/to/formant-modular/tools/validate-project.mjs
 * The small independent schema interpreter implements this project's used
 * keywords; it is deliberately not advertised as a general JSON Schema engine.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const json = file => JSON.parse(read(file));
const clone = value => JSON.parse(JSON.stringify(value));
const canonical = value => JSON.stringify(value);
const catalog = json('data/modules.json');
const presets = json('data/presets.json');
const schema = json('schemas/patch.schema.json');
const moduleById = new Map(catalog.map(m => [m.id, m]));
const sandbox = { console, TextEncoder, TextDecoder };
sandbox.window = sandbox;
vm.createContext(sandbox);
const coreScripts = [
  'js/modules-data.js',
  'js/presets-data.js',
  'js/patch-schema-data.js',
  'js/patch-schema.js',
  'js/patch-state.js',
  'js/engine/graph-compiler.js',
  'js/patch-core.js',
];
for (const file of coreScripts) {
  vm.runInContext(read(file), sandbox, { filename: file, timeout: 3000 });
}
const core = sandbox.window.FormantCore;
const audioScripts = [
  'vendor/tone/Tone.js',
  'js/audio/parameter-router.js',
  'js/audio/source-effect-adapters.js',
  'js/audio/mix-adapters.js',
  'js/assets/asset-store.js',
  'js/assets/asset-ui.js',
  'js/audio/worklet-adapter.js',
  'js/audio/advanced-adapter.js',
  'js/audio/piano-adapter.js',
  'js/audio/sample-adapters.js',
  'js/music/timeline.js',
  'js/audio/context-manager.js',
  'js/audio/registry.js',
  'js/export/wav-encoder.js',
  'js/export/wav-zip.js',
  'js/export/recorder.js',
  'js/export/offline-renderer.js',
  'js/audio/audio-engine.js',
  'js/audio/preview-presets.js',
  'js/audio/note-controls.js',
  'js/export/export-ui.js',
  'js/audio/analyser-ui.js',
  'js/audio/audio-ui.js',
];
const arrangementScripts = ['js/music/song.js','js/music/song-recovery.js','js/music/song-audio.js','js/music/arrangement-ui.js'];
let passed = 0;
const failures = [];
function test(name, fn) {
  try { fn(); passed++; }
  catch (error) { failures.push({ name, message: String(error.message || error) }); }
}
function equalJSON(actual, expected, message) {
  assert.deepEqual(clone(actual), clone(expected), message);
}
function unique(values, label) {
  assert.equal(new Set(values).size, values.length, `${label}: duplicate ID`);
}
function assertValid(patch) {
  const result = core.validatePatch(patch);
  assert.equal(result.valid, true, (result.errors || []).join('\n'));
}
function assertInvalid(patch) {
  const result = core.validatePatch(patch);
  assert.equal(result.valid, false, 'semantic validator accepted an invalid patch');
  assert.ok(result.errors.length > 0, 'rejection must explain the error');
}

// Independent, intentionally bounded validation of the keywords used in schema.
const supported = new Set([
  '$schema', '$id', 'title', 'description', 'type', 'required', 'properties',
  'additionalProperties', 'items', 'minItems', 'maxItems', 'uniqueItems',
  'minLength', 'maxLength', 'pattern', 'minimum', 'maximum', 'enum', 'const',
  'allOf', 'if', 'then', 'else',
]);
function inspectSchema(spec, location = '$') {
  if (typeof spec === 'boolean') return;
  assert.ok(spec && typeof spec === 'object' && !Array.isArray(spec), `invalid schema at ${location}`);
  for (const key of Object.keys(spec)) {
    assert.ok(supported.has(key), `unsupported schema keyword ${location}.${key}; extend the verifier explicitly`);
  }
  for (const [key, child] of Object.entries(spec.properties || {})) inspectSchema(child, `${location}.${key}`);
  for (const key of ['items', 'additionalProperties', 'if', 'then', 'else']) {
    if (spec[key] !== undefined) inspectSchema(spec[key], `${location}.${key}`);
  }
  for (const child of spec.allOf || []) inspectSchema(child, `${location}.allOf`);
}
function isType(value, type) {
  if (type === 'null') return value === null;
  if (type === 'array') return Array.isArray(value);
  if (type === 'object') return value !== null && typeof value === 'object' && !Array.isArray(value);
  if (type === 'integer') return Number.isInteger(value);
  if (type === 'number') return typeof value === 'number' && Number.isFinite(value);
  return typeof value === type;
}
function schemaErrors(value, spec = schema, location = '$') {
  if (spec === true) return [];
  if (spec === false) return [`${location}: forbidden value`];
  const errors = [];
  const bad = message => errors.push(`${location}: ${message}`);
  if (spec.type !== undefined && ![].concat(spec.type).some(type => isType(value, type))) {
    bad(`expected ${[].concat(spec.type).join('|')}`);
    return errors;
  }
  if (Object.hasOwn(spec, 'const') && canonical(value) !== canonical(spec.const)) bad('const mismatch');
  if (spec.enum && !spec.enum.some(item => canonical(item) === canonical(value))) bad('enum mismatch');
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) bad('number must be finite');
    if (spec.minimum !== undefined && value < spec.minimum) bad('below minimum');
    if (spec.maximum !== undefined && value > spec.maximum) bad('above maximum');
  }
  if (typeof value === 'string') {
    const length = [...value].length;
    if (spec.minLength !== undefined && length < spec.minLength) bad('string too short');
    if (spec.maxLength !== undefined && length > spec.maxLength) bad('string too long');
    if (spec.pattern !== undefined && !new RegExp(spec.pattern, 'u').test(value)) bad('pattern mismatch');
  }
  if (Array.isArray(value)) {
    if (spec.minItems !== undefined && value.length < spec.minItems) bad('too few items');
    if (spec.maxItems !== undefined && value.length > spec.maxItems) bad('too many items');
    if (spec.uniqueItems && new Set(value.map(canonical)).size !== value.length) bad('duplicate items');
    if (spec.items !== undefined) value.forEach((item, index) => errors.push(...schemaErrors(item, spec.items, `${location}[${index}]`)));
  } else if (value !== null && typeof value === 'object') {
    for (const key of spec.required || []) if (!Object.hasOwn(value, key)) bad(`missing ${key}`);
    for (const [key, item] of Object.entries(value)) {
      if (Object.hasOwn(spec.properties || {}, key)) errors.push(...schemaErrors(item, spec.properties[key], `${location}.${key}`));
      else if (spec.additionalProperties !== undefined) errors.push(...schemaErrors(item, spec.additionalProperties, `${location}.${key}`));
    }
  }
  for (const child of spec.allOf || []) errors.push(...schemaErrors(value, child, location));
  if (spec.if !== undefined) {
    const branch = schemaErrors(value, spec.if, location).length === 0 ? spec.then : spec.else;
    if (branch !== undefined) errors.push(...schemaErrors(value, branch, location));
  }
  return errors;
}
function assertSchema(value) {
  const errors = schemaErrors(value);
  assert.equal(errors.length, 0, errors.slice(0, 12).join('\n'));
}

test('core API is available without browser/audio globals', () => {
  for (const name of ['clone', 'createNode', 'connectionCheck', 'validatePatch', 'compilePatch', 'applyMacro']) assert.equal(typeof core[name], 'function');
  assert.equal(core.VERSION, '1.0.0');
});
test('independent schema uses only supported keywords', () => inspectSchema(schema));
test('offline browser schema matches the versioned contract', () => equalJSON(sandbox.window.FORMANT_PATCH_SCHEMA, schema));
test('catalog is exactly 72 unique module types in the agreed categories', () => {
  assert.equal(catalog.length, 72);
  unique(catalog.map(m => m.id), 'module');
  unique(catalog.map(m => m.code), 'module code');
  const counts = Object.fromEntries(['source', 'filter', 'modulation', 'random', 'sequencer', 'effects', 'utility', 'output'].map(c => [c, catalog.filter(m => m.category === c).length]));
  assert.deepEqual(counts, { source: 8, filter: 6, modulation: 9, random: 10, sequencer: 8, effects: 12, utility: 10, output: 9 });
});
test('module JSON and browser registry contain identical data', () => equalJSON(sandbox.window.FORMANT_MODULES, catalog));
test('preset JSON and browser registry contain identical data', () => equalJSON(sandbox.window.FORMANT_PRESETS, presets));
test('31 unique preset definitions and matching example filenames exist', () => {
  assert.equal(presets.length, 31);
  unique(presets.map(p => p.id), 'preset');
  const monitorLevels = json('tools/preset-monitor-levels.json');
  assert.deepEqual(Object.keys(monitorLevels).sort(), presets.map(p => p.id).sort());
  for (const preset of presets) {
    assert.equal(preset.monitorGainDb, monitorLevels[preset.id], preset.id);
    assert.ok(Number.isInteger(preset.monitorGainDb) && preset.monitorGainDb >= -36 && preset.monitorGainDb <= 42, preset.id);
  }
  const names = fs.readdirSync(path.join(root, 'examples')).filter(f => f.endsWith('.patch.json')).sort();
  assert.deepEqual(names, presets.map(p => `${p.id}.patch.json`).sort());
});

for (const mod of catalog) {
  test(`module contract: ${mod.id}`, () => {
    assert.equal(mod.status, 'specified', 'M0 must not claim DSP implementation');
    assert.ok(['M2','M3','M4','M5','M6'].includes(mod.milestone));
    assert.ok(mod.description && mod.beginner && mod.engine && mod.algorithm);
    assert.ok(mod.acceptance.length >= 3);
    unique(mod.parameters.map(p => p.id), `${mod.id} parameter`);
    for (const p of mod.parameters) {
      if (p.type === 'number') {
        assert.ok(Number.isFinite(p.default) && p.default >= p.min && p.default <= p.max, `${p.id}: invalid default`);
        assert.ok(p.step > 0 && p.min <= p.max);
        if (p.scale === 'log') assert.ok(p.min > 0, `${p.id}: invalid logarithmic domain`);
      } else if (p.type === 'select') {
        assert.ok(p.options.some(o => o.value === p.default), `${p.id}: enum default not in options`);
        unique(p.options.map(o => o.value), `${mod.id}.${p.id} options`);
      } else if (p.type === 'boolean') assert.equal(typeof p.default, 'boolean');
      else assert.fail(`${p.id}: unknown parameter type`);
    }
    for (const direction of ['inputs', 'outputs']) {
      unique(mod[direction].map(p => p.id), `${mod.id} ${direction}`);
      for (const p of mod[direction]) {
        assert.ok(['audio','cv','pitch','gate','clock'].includes(p.type));
        assert.ok(p.unit && Number.isInteger(p.channels) && p.channels > 0);
        if (direction === 'inputs') {
          assert.ok(['absolute','offset','multiply','signal'].includes(p.mode));
          assert.ok(p.parameter === null || mod.parameters.some(x => x.id === p.parameter));
        }
        if (p.range) assert.ok(Number.isFinite(p.range.min) && Number.isFinite(p.range.max) && p.range.min <= p.range.max);
        if (p.unitFromParameter) assert.ok(mod.parameters.some(x => x.id === p.unitFromParameter));
      }
    }
    const node = core.createNode(mod.id, 'test-node', 10, 20);
    equalJSON(node.params, Object.fromEntries(mod.parameters.map(p => [p.id, p.default])));
    assert.ok(fs.existsSync(path.join(root, `docs/modules/${mod.category}.md`)));
  });
}

const originalBrowserPresets = canonical(sandbox.window.FORMANT_PRESETS);
let macroCount = 0;
for (const preset of presets) {
  test(`preset schema and graph: ${preset.id}`, () => {
    assert.equal(preset.patch.presetId, preset.id);
    assert.equal(preset.patch.name, preset.name);
    assertSchema(preset.patch);
    assertValid(preset.patch);
  });
  test(`example JSON equality: ${preset.id}`, () => equalJSON(json(`examples/${preset.id}.patch.json`), preset.patch));
  for (const macro of preset.patch.macros) {
    macroCount++;
    test(`macro endpoints and restoration: ${preset.id}/${macro.id}`, () => {
      const patch = clone(preset.patch);
      const baseline = clone(patch);
      for (const value of [0, 1]) {
        assert.equal(core.applyMacro(patch, macro.id, value), true);
        const applied = patch.macros.find(m => m.id === macro.id);
        assert.equal(applied.value, value);
        for (const t of applied.targets) {
          const node = patch.nodes.find(n => n.id === t.node);
          const spec = moduleById.get(node.moduleId).parameters.find(p => p.id === t.param);
          const output = node.params[t.param];
          const expected = value === 0 ? t.min : t.max;
          assert.ok(output >= spec.min && output <= spec.max, `${t.node}.${t.param}: out of bounds`);
          assert.ok(Math.abs(output - expected) <= (spec.step / 2) + 1e-7, `${t.node}.${t.param}: endpoint mapping differs from declared range`);
        }
        assertSchema(patch);
        assertValid(patch);
      }
      assert.equal(core.applyMacro(patch, macro.id, macro.value), true);
      equalJSON(patch, baseline, 'returning to the saved macro value must restore its saved targets');
    });
  }
}
test('preset library is not mutated by cloned macro edits', () => assert.equal(canonical(sandbox.window.FORMANT_PRESETS), originalBrowserPresets));

function blank() {
  return { schemaVersion: '1.0.0', id: 'fixture', name: 'Validation fixture', presetId: null, bpm: 90, key: 'C major', seed: 1, nodes: [], connections: [], macros: [], assets: [] };
}
function node(patch, moduleId, id) {
  const n = clone(core.createNode(moduleId, id, 30, 30));
  patch.nodes.push(n);
  return n;
}
function connect(patch, id, source, output, destination, input) {
  const from = { node: source, port: output }, to = { node: destination, port: input };
  const { valid, error, ...contract } = core.connectionCheck(patch, from, to);
  assert.equal(valid, true, error);
  const e = { id, from, to, ...clone(contract) };
  patch.connections.push(e);
  return e;
}
function basic() {
  const p = blank();
  node(p, 'osc-sine', 'osc'); node(p, 'filter-lowpass', 'filter'); node(p, 'output', 'output');
  connect(p, 'e1', 'osc', 'out', 'filter', 'in');
  connect(p, 'e2', 'filter', 'out', 'output', 'in');
  return p;
}
function invalidFixture(label, mutate) {
  test(`reject ${label}`, () => { const p = basic(); mutate(p); assertInvalid(p); });
}
test('minimal valid audio graph is accepted', () => { const p = basic(); assertSchema(p); assertValid(p); });
test('invalid version is rejected by schema and semantic validator', () => {
  const p = basic(); p.schemaVersion = '9.0.0';
  assert.ok(schemaErrors(p).length > 0); assertInvalid(p);
});
test('independent schema rejects additional keys and missing required values', () => {
  const p = basic(); p.unknownExecutable = 'ignored?';
  assert.ok(schemaErrors(p).length > 0);
  delete p.unknownExecutable; delete p.presetId;
  assert.ok(schemaErrors(p).length > 0);
});
invalidFixture('unknown module', p => { p.nodes[0].moduleId = 'missing-module'; });
invalidFixture('duplicate node ID', p => { p.nodes[1].id = p.nodes[0].id; });
invalidFixture('duplicate connection ID', p => { p.connections[1].id = p.connections[0].id; });
invalidFixture('missing source node', p => { p.connections[0].from.node = 'missing'; });
invalidFixture('unknown output port', p => { p.connections[0].from.port = 'not-an-output'; });
invalidFixture('unknown input port', p => { p.connections[0].to.port = 'not-an-input'; });
invalidFixture('reversed port directions', p => {
  p.connections[0] = { id: 'reverse', from: { node: 'filter', port: 'in' }, to: { node: 'osc', port: 'out' }, kind: 'audio' };
});
invalidFixture('incorrect signal kind tag', p => { p.connections[0].kind = 'cv'; });
invalidFixture('audio into a gate input', p => {
  node(p, 'env-ad', 'env');
  p.connections.push({ id: 'bad-kind', from: { node: 'osc', port: 'out' }, to: { node: 'env', port: 'gate' }, kind: 'audio' });
});
invalidFixture('second cable at one input', p => {
  node(p, 'osc-triangle', 'osc2');
  p.connections.push({ id: 'second-input', from: { node: 'osc2', port: 'out' }, to: { node: 'filter', port: 'in' }, kind: 'audio' });
});
test('external cycle and self-cycle are rejected', () => {
  const p = blank(); node(p, 'filter-lowpass', 'a'); node(p, 'filter-highpass', 'b');
  connect(p, 'ab', 'a', 'out', 'b', 'in');
  p.connections.push({ id: 'ba', from: { node: 'b', port: 'out' }, to: { node: 'a', port: 'in' }, kind: 'audio' });
  assertInvalid(p);
  p.connections = [{ id: 'aa', from: { node: 'a', port: 'out' }, to: { node: 'a', port: 'in' }, kind: 'audio' }];
  assertInvalid(p);
});
invalidFixture('numeric parameter outside range', p => { p.nodes[0].params.frequency = 999999; });
invalidFixture('non-finite numeric parameter', p => { p.nodes[0].params.frequency = Infinity; });
invalidFixture('wrong parameter enum', p => { p.nodes[1].params.rolloff = 'impossible'; });
invalidFixture('missing required module parameter', p => { delete p.nodes[0].params.frequency; });
invalidFixture('unknown module parameter', p => { p.nodes[0].params.unknown = 1; });
invalidFixture('malformed node state', p => { p.nodes[0].state = []; });
test('negative rack coordinates are rejected by schema and model', () => {
  const p = basic(); p.nodes[0].x = -1;
  assert.ok(schemaErrors(p).length > 0); assertInvalid(p);
  p.nodes[0].x = 0; p.nodes[0].y = -1;
  assert.ok(schemaErrors(p).length > 0); assertInvalid(p);
});
test('normalized CV needs explicit unit mapping', () => {
  const p = basic(); node(p, 'lfo', 'lfo');
  const edge = connect(p, 'cv-edge', 'lfo', 'out', 'filter', 'cutoff');
  assert.equal(edge.adapter, 'cv-range');
  assert.ok([edge.mapping.inMin, edge.mapping.inMax, edge.mapping.outMin, edge.mapping.outMax].every(Number.isFinite));
  assertValid(p);
  delete edge.mapping;
  assert.ok(schemaErrors(p).length > 0); assertInvalid(p);
});
test('LFO CV mapping uses current instance range, not a fixed bipolar assumption', () => {
  const p = basic(); const lfo = node(p, 'lfo', 'lfo'); lfo.params.offset = .4; lfo.params.depth = .2;
  const edge = connect(p, 'cv-edge', 'lfo', 'out', 'filter', 'cutoff');
  assert.ok(Math.abs(edge.mapping.inMin - .2) < 1e-9);
  assert.ok(Math.abs(edge.mapping.inMax - .6) < 1e-9);
});
test('invalid CV mapping domain is rejected', () => {
  const p = basic(); node(p, 'lfo', 'lfo');
  const edge = connect(p, 'cv-edge', 'lfo', 'out', 'filter', 'cutoff');
  edge.mapping.inMax = edge.mapping.inMin; assertInvalid(p);
  edge.mapping.inMax = edge.mapping.inMin + 1; edge.mapping.curve = 'log'; edge.mapping.outMin = 0; assertInvalid(p);
});
test('clock/gate conversion is explicit and schema-compatible', () => {
  const p = blank(); node(p, 'clock', 'clock'); node(p, 'env-ad', 'env');
  const e = connect(p, 'clock-gate', 'clock', 'out', 'env', 'gate');
  assert.equal(e.adapter, 'clock-to-gate'); assertSchema(p); assertValid(p);
  delete e.adapter; assertInvalid(p);
});
test('Map in MIDI units connects to Quantizer by identity mapping', () => {
  const p = blank(); const map = node(p, 'map', 'map'); node(p, 'quantizer', 'quantizer');
  map.params.outputUnit = 'semitones'; map.params.outMin = 36; map.params.outMax = 96;
  const e = connect(p, 'mapped-pitch', 'map', 'out', 'quantizer', 'in');
  assert.equal(e.adapter, 'cv-to-pitch');
  assert.equal(e.mapping.inMin, 36); assert.equal(e.mapping.inMax, 96);
  assert.equal(e.mapping.outMin, 36); assert.equal(e.mapping.outMax, 96);
  assertSchema(p); assertValid(p);
  e.mapping.outMin = 48; e.mapping.outMax = 72;
  assertInvalid(p);
});
test('Constant unit resolves before connection validation and is revalidated after edits', () => {
  const p = basic(); const constant = node(p, 'constant', 'constant'); constant.params.unit = 'Hz'; constant.params.value = 800;
  const e = connect(p, 'constant-cutoff', 'constant', 'out', 'filter', 'cutoff');
  assert.equal(e.adapter, undefined, 'Hz → Hz requires no normalized remapping'); assertValid(p);
  constant.params.unit = 'normalized'; assertInvalid(p);
});
test('Hz CV is not silently interpreted as MIDI pitch', () => {
  const p = blank(); const constant = node(p, 'constant', 'constant'); node(p, 'quantizer', 'quantizer'); constant.params.unit = 'Hz';
  assert.equal(core.connectionCheck(p, { node: 'constant', port: 'out' }, { node: 'quantizer', port: 'in' }).valid, false);
});
test('multiple macros controlling one absolute target are rejected', () => {
  const p = basic();
  const target = { node: 'filter', param: 'frequency', min: 200, max: 2000, curve: 'log' };
  p.macros = [{ id: 'm1', name: 'A', value: .5, targets: [clone(target)] }, { id: 'm2', name: 'B', value: .5, targets: [clone(target)] }];
  assertInvalid(p);
});
test('unknown macro and non-finite macro input do not mutate a patch', () => {
  const p = clone(presets[0].patch); const before = canonical(p);
  assert.equal(core.applyMacro(p, 'unknown-macro', .5), false);
  assert.equal(core.applyMacro(p, p.macros[0].id, NaN), false);
  assert.equal(canonical(p), before);
});

function localAsset(reference, origin = 'index.html') {
  assert.ok(!/^(?:https?:)?\/\//i.test(reference), `external dependency: ${reference}`);
  assert.ok(!/^[a-z][a-z\d+.-]*:/i.test(reference), `non-local dependency: ${reference}`);
  const pathname = decodeURIComponent(reference.split(/[?#]/, 1)[0]);
  const resolved = path.resolve(root, path.dirname(origin), pathname);
  assert.ok(resolved.startsWith(root + path.sep), `asset escapes project root: ${reference}`);
  assert.ok(fs.existsSync(resolved) && fs.statSync(resolved).isFile(), `missing asset: ${reference}`);
  return path.relative(root, resolved).split(path.sep).join('/');
}
test('index entry loads only existing local classic JS/CSS in dependency order', () => {
  const html = read('index.html');
  assert.match(html, /<html\s+[^>]*lang=["']ko["']/i);
  const scripts = [...html.matchAll(/<script\b[^>]*\bsrc=["']([^"']+)["'][^>]*>/gi)].map(m => localAsset(m[1]));
  assert.deepEqual(scripts, [...coreScripts, ...audioScripts, ...arrangementScripts, 'js/app.js']);
  for (const tag of html.matchAll(/<script\b[^>]*>/gi)) assert.doesNotMatch(tag[0], /type=["']module["']/i, 'M0 must still work as file:// classic scripts');
  const styles = [...html.matchAll(/<link\b[^>]*>/gi)].filter(m => /rel=["']stylesheet["']/i.test(m[0]));
  assert.ok(styles.length > 0);
  for (const [tag] of styles) {
    const match = /href=["']([^"']+)["']/i.exec(tag); assert.ok(match); localAsset(match[1]);
  }
});
test('all shipped UI scripts parse and contain no remote module imports', () => {
  for (const file of [...coreScripts, ...audioScripts, ...arrangementScripts, 'js/audio/compressor-processor.js', 'js/audio/parameter-processor.js',
    'js/audio/control-worklet.js', 'js/audio/pcm-tap.js', 'js/export/wav-worker.js', 'js/app.js']) {
    const code = read(file); new vm.Script(code, { filename: file });
    assert.doesNotMatch(code, /\b(?:import|require)\s*\(\s*['"](?:https?:)?\/\//i);
  }
});
test('runtime registry covers the catalog and the two preview patches compile', () => {
  for (const file of audioScripts.slice(1, -1)) vm.runInContext(read(file), sandbox, { filename: file });
  const audio = sandbox.window.FormantAudio;
  equalJSON(audio.supportedModules(), catalog.map(module => module.id));
  assert.equal(sandbox.window.FORMANT_AUDIO_PRESETS.length, 2);
  for (const preset of sandbox.window.FORMANT_AUDIO_PRESETS) {
    const compiled = core.compilePatch(preset.patch);
    assert.ok(compiled.valid, compiled.errors.join(' / '));
    assert.equal(audio.unsupported(compiled.plan).length, 0);
  }
  assert.equal(json('package.json').dependencies.tone, audio.TONE_VERSION);
  assert.equal(json('package-lock.json').packages['node_modules/tone'].version, audio.TONE_VERSION);
  localAsset('vendor/tone/LICENSES.txt');
  localAsset('js/audio/control-processor.mjs');
  localAsset('js/audio/control-worklet.js');
});
test('CSS does not depend on a remote font, import, or image', () => {
  for (const name of fs.readdirSync(path.join(root, 'css')).filter(f => f.endsWith('.css'))) {
    const file = `css/${name}`; const css = read(file);
    for (const match of css.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/gi)) {
      const reference = match[1].trim();
      if (!reference.startsWith('data:') && !reference.startsWith('#')) localAsset(reference, file);
    }
    for (const match of css.matchAll(/@import\s+["']([^"']+)["']/gi)) localAsset(match[1], file);
  }
});

if (failures.length) {
  console.error(`FAIL: ${failures.length} / ${passed + failures.length} design-package cases failed.`);
  for (const { name, message } of failures) console.error(`\n[${name}]\n${message}`);
  process.exitCode = 1;
} else {
  console.log(`PASS: ${passed} design-package cases · 72 modules · ${presets.length} presets · ${macroCount} macro boundary/restore cases · ${presets.length} examples.`);
  console.log('Validated data/schema/graph/macro/local-entry contracts. No audio DSP, sound quality, or browser rendering was tested by this command.');
}
