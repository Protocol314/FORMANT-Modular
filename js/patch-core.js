/* FORMANT patch model v1.0.0. No audio side effects. Works from file://. */
(function (root) {
  'use strict';
  const VERSION = '1.0.0';
  const catalog = () => root.FORMANT_MODULES || [];
  const byId = id => catalog().find(m => m.id === id);
  const clone = value => JSON.parse(JSON.stringify(value));
  const finite = value => typeof value === 'number' && Number.isFinite(value);
  const plain = value => value !== null && typeof value === 'object' && !Array.isArray(value);
  const norm = value => String(value || '').toLowerCase().replace(/\s+/g, '');
  const key = point => point.node + ':' + point.port;
  const validId = id => typeof id === 'string' && /^[A-Za-z0-9][A-Za-z0-9_-]{0,79}$/.test(id);
  const MAX_NODES = root.FORMANT_PATCH_SCHEMA.properties.nodes.maxItems;
  const MAX_CONNECTIONS = root.FORMANT_PATCH_SCHEMA.properties.connections.maxItems;

  function resolvePort(node, port) {
    const resolved = { ...port };
    if (port.unitFromParameter) {
      const spec = byId(node.moduleId);
      const definition = spec.parameters.find(p => p.id === port.unitFromParameter);
      const value = node.params[port.unitFromParameter] ?? definition.default;
      resolved.unit = (port.unitMapping || {})[value] || port.unit;
    }
    return resolved;
  }

  function sourceRange(node, port) {
    let min, max;
    if (['lfo','lfo-quadrature'].includes(node.moduleId)) {
      min = node.params.offset - node.params.depth; max = node.params.offset + node.params.depth;
    } else if (node.moduleId === 'random') { min = node.params.min; max = node.params.max; }
    else if (node.moduleId === 'map') { min = Math.min(node.params.outMin,node.params.outMax); max = Math.max(node.params.outMin,node.params.outMax); }
    else if (port.range && port.range.basis === 'guaranteed') { min = port.range.min; max = port.range.max; }
    else if (Array.isArray(port.range)) { [min,max] = port.range; }
    if (finite(min) && finite(max) && min < max) return [min,max];
    if (norm(port.unit) === 'midi') return [0,127];
    if (port.unit === 'volts') return [-5,5];
    return [-1,1];
  }

  function createNode(moduleId, id, x, y) {
    const spec = byId(moduleId);
    if (!spec) throw new Error('알 수 없는 모듈: ' + moduleId);
    const params = Object.fromEntries(spec.parameters.map(p => [p.id, clone(p.default)]));
    return { id, moduleId, x: finite(x) ? x : 40, y: finite(y) ? y : 40, params };
  }

  function defaultMapping(sourceNode, sourcePort, targetPort, module) {
    const alias = { cutoff: 'frequency', fm: 'depth', gain: 'gain', time: 'time' };
    const param = module.parameters.find(p => p.id === targetPort.parameter) || module.parameters.find(p => p.id === targetPort.id) || module.parameters.find(p => p.id === alias[targetPort.id]);
    const unit = norm(targetPort.unit);
    let outMin = 0, outMax = 1;
    const scaledControl = (module.id === 'delay-mod' && targetPort.id === 'depth') || module.id === 'wavefolder';
    if (scaledControl) { outMin = 0; outMax = 1; }
    else if (unit === 'hz') { outMin = 200; outMax = 2400; }
    else if (unit === 'cents') { outMin = -12; outMax = 12; }
    else if (['s', 'seconds'].includes(unit)) { outMin = 0.02; outMax = 0.4; }
    else if (param && finite(param.min) && finite(param.max)) { outMin = param.min; outMax = param.max; }
    const range = sourceRange(sourceNode, sourcePort);
    return { inMin: range[0], inMax: range[1], outMin, outMax, curve: 'linear', clamp: true };
  }

  function connectionCheck(patch, from, to, checkFeedback = true) {
    const fail = error => ({ valid: false, error });
    if (!plain(from) || !plain(to)) return fail('연결 끝점이 올바르지 않습니다.');
    const source = patch.nodes.find(n => n.id === from.node);
    const target = patch.nodes.find(n => n.id === to.node);
    if (!source || !target) return fail('연결할 모듈을 찾을 수 없습니다.');
    if (root.FormantPatchState.isPiano(target)) return fail('내장 피아노는 패치의 악보로 연주합니다.');
    const sourceSpec = byId(source.moduleId), targetSpec = byId(target.moduleId);
    const rawOutput = sourceSpec && sourceSpec.outputs.find(p => p.id === from.port);
    const output = rawOutput && resolvePort(source,rawOutput);
    const input = targetSpec && targetSpec.inputs.find(p => p.id === to.port);
    if (!output || !input) return fail('출력 포트에서 입력 포트로 연결하세요.');
    const edges = patch.connections || [];
    if (edges.length >= MAX_CONNECTIONS) return fail('한 패치에 케이블을 ' + MAX_CONNECTIONS + '개까지 연결할 수 있습니다.');
    if (!root.FormantGraphCompiler.channelPolicy(output, input)) return fail('포트 채널 구성이 호환되지 않습니다.');
    if (edges.some(e => key(e.from) === key(from) && key(e.to) === key(to))) return fail('이미 연결된 포트입니다.');
    if (edges.some(e => key(e.to) === key(to))) return fail('이 입력은 이미 연결되었습니다. Mixer 또는 Add로 먼저 합쳐 주세요.');
    const result = { valid: true, kind: output.type };
    const voltage = root.FormantGraphCompiler.voltageRoute(output, input);
    if (input.id === 'fm' && input.unit === 'volts' && !voltage) {
      return fail('LINEAR FM에는 모노 오디오, 전압 또는 정규화 CV를 연결하세요.');
    }
    if (!voltage && output.type !== input.type) {
      if (output.type === 'clock' && input.type === 'gate') result.adapter = 'clock-to-gate';
      else if (output.type === 'gate' && input.type === 'clock') result.adapter = 'gate-to-clock';
      else if (output.type === 'cv' && input.type === 'pitch') {
        if (!['normalized','midi'].includes(norm(output.unit))) return fail('이 CV 단위는 MIDI 음높이로 바로 변환할 수 없습니다. Map에서 단위를 먼저 지정하세요.');
        result.adapter = 'cv-to-pitch';
        const range = sourceRange(source,output);
        const isPitch = norm(output.unit) === 'midi';
        result.mapping = { inMin: range[0], inMax: range[1], outMin: isPitch ? range[0] : 48, outMax: isPitch ? range[1] : 72, curve: 'linear', clamp: true };
      } else return fail(output.type + ' 출력을 ' + input.type + ' 입력에 직접 연결할 수 없습니다.');
    } else if (!voltage && output.type === 'cv' && norm(output.unit) !== norm(input.unit)) {
      result.adapter = 'cv-range';
      result.mapping = defaultMapping(source, output, input, targetSpec);
    } else if (output.type === 'pitch' && norm(output.unit) !== norm(input.unit)) {
      return fail('음높이 단위가 다릅니다. MIDI 반음 단위 변환이 필요합니다.');
    }
    if (checkFeedback) {
      try { root.FormantGraphCompiler.schedule(patch, [...edges, {from, to, kind:result.kind}]); }
      catch (error) { return fail(error.message); }
    }
    return result;
  }

  function parameterError(param, value) {
    if (param.type === 'number' && (!finite(value) || value < param.min || value > param.max)) return '숫자 범위를 확인하세요.';
    if (param.type === 'boolean' && typeof value !== 'boolean') return 'boolean이 필요합니다.';
    if (param.type === 'select' && !param.options.some(option => option.value === value)) return '지원하지 않는 옵션입니다.';
    return null;
  }

  function parameterRelationshipError(moduleId, params, state) {
    const pianoError = root.FormantPatchState.pianoParameterError(moduleId, state, params);
    if (pianoError) return pianoError;
    if (moduleId === 'sampler' && params.start >= params.end) return '샘플 시작 위치는 종료 위치보다 앞서야 합니다.';
    if (moduleId === 'clamp' && params.min > params.max) return '범위 제한의 최소는 최대 이하여야 합니다.';
    if (moduleId === 'random' && params.min > params.max) return '랜덤 범위의 최소는 최대 이하여야 합니다.';
    if (moduleId === 'map') {
      if (params.inMin === params.inMax) return '범위 매핑의 입력 경계는 서로 달라야 합니다.';
      if (params.curve === 'exponential' && (params.outMin <= 0 || params.outMax <= 0)) {
        return '지수 범위 매핑에는 양수 출력 경계가 필요합니다.';
      }
    }
    return null;
  }

  function validatePatch(patch) {
    const errors = root.FormantPatchSchema.errors(patch), warnings = [];
    if (errors.length) return { valid: false, errors, warnings };
    const error = msg => { if (errors.length < 80) errors.push(msg); };
    if (!patch.name.trim()) error('패치 이름에 공백 이외의 문자가 필요합니다.');
    const nodes = new Map();
    for (const n of patch.nodes) {
      if (nodes.has(n.id)) error('중복된 모듈 id: ' + n.id);
      nodes.set(n.id, n);
      const spec = byId(n.moduleId);
      if (!spec) { error(n.id + ': 등록되지 않은 모듈 ' + n.moduleId); continue; }
      for (const [id, value] of Object.entries(n.params)) {
        const p = spec.parameters.find(p => p.id === id);
        const issue = p ? parameterError(p, value) : '알 수 없는 파라미터입니다.';
        if (issue) error(n.id + '.' + id + ': ' + issue);
      }
      for (const p of spec.parameters) if (!Object.hasOwn(n.params, p.id)) error(n.id + ': 기본 파라미터 누락 ' + p.id);
      const relationship = parameterRelationshipError(n.moduleId, n.params, n.state);
      if (relationship) error(n.id + ': ' + relationship);
    }
    if (errors.length) return { valid: false, errors, warnings };
    root.FormantPatchState.validate(patch, error, message => warnings.push(message));
    const edgeIds = new Set(), checked = { nodes: patch.nodes, connections: [] };
    for (const e of patch.connections) {
      if (edgeIds.has(e.id)) error('중복된 케이블 id: ' + e.id);
      edgeIds.add(e.id);
      const check = connectionCheck(checked, e.from, e.to, false);
      if (!check.valid) { error(e.id + ': ' + check.error); continue; }
      if (e.kind !== check.kind) error(e.id + ': 신호 kind 불일치');
      if (e.adapter !== check.adapter) error(e.id + ': 필요한 변환은 ' + (check.adapter || '없음') + '입니다.');
      if (e.adapter === 'cv-range' || e.adapter === 'cv-to-pitch') {
        const m = e.mapping;
        if (m.inMin >= m.inMax || m.outMin >= m.outMax || (m.curve === 'log' && m.outMin <= 0)) error(e.id + ': CV 매핑에 증가하는 입력·출력 범위와 유효한 로그 범위가 필요합니다.');
        if (e.adapter === 'cv-to-pitch') {
          const n = nodes.get(e.from.node);
          const out = resolvePort(n,byId(n.moduleId).outputs.find(p => p.id === e.from.port));
          if (norm(out.unit) === 'midi' && (m.inMin !== m.outMin || m.inMax !== m.outMax || m.curve !== 'linear')) error(e.id + ': MIDI 값인 CV는 수치를 보존해 pitch로 연결해야 합니다.');
        }
      } else if (e.mapping !== undefined) error(e.id + ': 범위 변환에만 mapping을 지정할 수 있습니다.');
      checked.connections.push(e);
    }
    const macroIds = new Set(), macroTargets = new Set();
    for (const m of patch.macros) {
      if (macroIds.has(m.id)) error('중복된 매크로 id: ' + m.id);
      macroIds.add(m.id);
      for (const t of m.targets) {
        const n = nodes.get(t.node);
        const p = n && byId(n.moduleId).parameters.find(p => p.id === t.param);
        const targetKey = t.node + '.' + t.param;
        if (!p || p.type !== 'number' || t.min < p.min || t.max > p.max || t.min > t.max || (t.curve === 'log' && t.min <= 0) ||
            (root.FormantPatchState.isPiano(n) && t.param !== 'volume')) error(m.id + ': 매크로 대상/범위 오류 (' + targetKey + ')');
        if (macroTargets.has(targetKey)) error(m.id + ': 같은 파라미터를 여러 번 제어할 수 없습니다 (' + targetKey + ').');
        macroTargets.add(targetKey);
      }
    }
    if (!errors.length) {
      try { root.FormantGraphCompiler.schedule(patch); }
      catch (issue) { error(issue.message); }
    }
    if (!patch.nodes.some(n => n.moduleId === 'output')) warnings.push('Audio Out 모듈이 없어 출력 경로를 검토할 수 없습니다.');
    return { valid: errors.length === 0, errors, warnings };
  }

  function compilePatch(patch, revision = 0) {
    const result = validatePatch(patch);
    if (!result.valid) return result;
    if (!Number.isSafeInteger(revision) || revision < 0) return { ...result, valid: false, errors: ['revision은 음수가 아닌 안전한 정수여야 합니다.'] };
    const snapshot = clone(patch);
    const plan = root.FormantGraphCompiler.build(snapshot, byId, resolvePort, revision);
    return { ...result, patch: snapshot, plan };
  }

  function clonePreset(preset, revision) {
    return compilePatch(preset.patch, revision);
  }

  function duplicateNode(patch, sourceId, id, x, y) {
    const source = patch.nodes.find(node => node.id === sourceId);
    if (!source || !validId(id) || patch.nodes.length >= MAX_NODES || patch.nodes.some(node => node.id === id)) return null;
    if (root.FormantPatchState.isPiano(source) && patch.nodes.filter(root.FormantPatchState.isPiano).length >= 4) return null;
    if (![x, y].every(value => finite(value) && value >= 0 && value <= 100000)) return null;
    const node = { ...clone(source), id, x, y };
    patch.nodes.push(node);
    return node;
  }

  function deleteNodes(patch, nodeIds) {
    const removed = new Set(nodeIds);
    const nodes = patch.nodes.filter(node => !removed.has(node.id));
    if (nodes.length === patch.nodes.length) return false;
    patch.nodes = nodes;
    patch.connections = patch.connections.filter(edge => !removed.has(edge.from.node) && !removed.has(edge.to.node));
    patch.macros = patch.macros.map(macro => ({
      ...macro, targets: macro.targets.filter(target => !removed.has(target.node))
    })).filter(macro => macro.targets.length > 0);
    return true;
  }

  function setParameter(patch, nodeId, paramId, value) {
    const node = patch.nodes.find(item => item.id === nodeId);
    const module = node && byId(node.moduleId);
    const param = module?.parameters.find(item => item.id === paramId);
    if (!param) return { valid: false, error: '모듈 또는 파라미터를 찾을 수 없습니다.' };
    if (param.type === 'number' && finite(value)) value = Math.min(param.max, Math.max(param.min, value));
    const issue = parameterError(param, value);
    if (issue) return { valid: false, error: issue };

    const params = { ...node.params, [paramId]: value };
    const relationship = parameterRelationshipError(node.moduleId, params, node.state);
    if (relationship) return { valid: false, error: relationship };
    const changesUnit = module.outputs.some(port => port.unitFromParameter === paramId);
    const changesFeedback = node.moduleId === 'delay-mod' && paramId === 'wet';
    if (value !== node.params[paramId] && (changesUnit || changesFeedback)) {
      const edited = { ...node, params };
      const candidate = { ...patch, nodes: patch.nodes.map(item => item === node ? edited : item) };
      const checked = validatePatch(candidate);
      if (!checked.valid) return { valid: false, error: '해당 케이블을 먼저 해제하세요. ' + checked.errors[0] };
    }
    node.params[paramId] = value;
    return { valid: true, value, param };
  }

  function setTempo(patch, bpm) {
    const {minimum, maximum} = root.FORMANT_PATCH_SCHEMA.properties.bpm;
    if (!finite(bpm) || bpm < minimum || bpm > maximum) return false;
    const previous = patch.bpm;
    for (const node of patch.nodes) {
      if (node.moduleId === 'clock' && node.params.bpm === previous) node.params.bpm = bpm;
    }
    patch.bpm = bpm;
    return true;
  }

  function setSeed(patch, seed) {
    const {minimum, maximum} = root.FORMANT_PATCH_SCHEMA.properties.seed;
    if (!Number.isInteger(seed) || seed < minimum || seed > maximum) return false;
    patch.seed = seed;
    return true;
  }

  function applyMacro(patch, macroId, value) {
    const macro = patch.macros.find(m => m.id === macroId);
    if (!macro || !finite(value)) return false;
    const position = Math.max(0, Math.min(1, value));
    const updates = new Map();
    for (const t of macro.targets) {
      const node = patch.nodes.find(n => n.id === t.node);
      if (!node) continue;
      const param = byId(node.moduleId).parameters.find(p => p.id === t.param);
      if (!param || param.type !== 'number') continue;
      const mapped = t.curve === 'log' && t.min > 0 ? t.min * Math.pow(t.max / t.min, position) : t.min + (t.max - t.min) * position;
      const step = param.step || 0.001;
      if (!updates.has(node)) updates.set(node, { ...node.params });
      updates.get(node)[t.param] = Math.min(param.max, Math.max(param.min, Number((Math.round((mapped - param.min) / step) * step + param.min).toFixed(8))));
    }
    for (const [node, params] of updates) if (parameterRelationshipError(node.moduleId, params, node.state)) return false;
    for (const [node, params] of updates) Object.assign(node.params, params);
    macro.value = position;
    return true;
  }

  const commands = Object.freeze({ clonePreset, duplicateNode, deleteNodes, setParameter, setTempo, setSeed, applyMacro });
  root.FormantCore = Object.freeze({
    VERSION, MAX_NODES, clone, createNode, resolvePort, connectionCheck, validatePatch, compilePatch, applyMacro, commands,
    voltageProfile: root.FormantGraphCompiler.voltageProfile,
  });
})(typeof window !== 'undefined' ? window : globalThis);
