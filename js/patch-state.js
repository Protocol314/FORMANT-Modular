/* Semantic checks for stored extensions to the FORMANT v1 patch schema. */
(function (root) {
  'use strict';

  const id = value => typeof value === 'string' && /^[A-Za-z0-9][A-Za-z0-9_-]{0,79}$/.test(value);
  const text = value => typeof value === 'string' && value.length <= 2048;
  const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);
  const between = (value, min, max) => Number.isFinite(value) && value >= min && value <= max;
  const level = value => between(value, 0, 1);
  const note = value => between(value, 0, 127);
  const boolean = value => typeof value === 'boolean';
  const seed = value => Number.isInteger(value) && between(value, 0, 0xffffffff);
  const seconds = value => between(value, 0, Number.MAX_SAFE_INTEGER);
  const positiveSeconds = value => seconds(value) && value > 0;
  const positiveInteger = value => Number.isSafeInteger(value) && value > 0;
  const has = (object, key) => Object.hasOwn(object, key);

  function checkFields(object, rules, required, path, error) {
    if (!record(object)) {
      error(path + ': 객체여야 합니다.');
      return;
    }
    for (const field of required) {
      if (!has(object, field)) error(path + '.' + field + ': 필수 값이 없습니다.');
    }
    for (const [field, value] of Object.entries(object)) {
      if (!has(rules, field)) error(path + '.' + field.slice(0, 80) + ': 지원하지 않는 필드입니다.');
      else if (!rules[field](value)) error(path + '.' + field + ': 값의 형식 또는 범위가 올바르지 않습니다.');
    }
  }

  const assetFields = {
    id, name: value => text(value) && value.trim().length > 0, required: boolean,
    role: text, license: text, origin: text,
    sha256: value => value === null || (typeof value === 'string' && /^[0-9a-f]{64}$/i.test(value)),
    mimeType: text, sampleRate: positiveInteger, channels: positiveInteger,
    duration: positiveSeconds, rootNote: note,
    storageKey: value => text(value) && value.trim().length > 0 && !/^blob:/i.test(value.trim())
  };

  const triggerFields = {
    kind: value => value === 'note-on', pitch: note, velocity: level,
    timeSeconds: seconds, durationSeconds: positiveSeconds
  };
  const performanceFields = {
    strategy: text, renderSeconds: positiveSeconds, tailSeconds: seconds,
    notePolicy: text, voicePolicy: text, audioStatus: text, trigger: record,
    triggerPolicy: text, percussion: text
  };

  function checkPerformance(performance, error) {
    checkFields(performance, performanceFields, [], 'performance', error);
    if (!has(performance, 'trigger') || !record(performance.trigger)) return;
    const trigger = performance.trigger;
    checkFields(trigger, triggerFields, ['kind', 'pitch', 'velocity', 'timeSeconds'], 'performance.trigger', error);
    if (positiveSeconds(performance.renderSeconds) && seconds(trigger.timeSeconds) && trigger.timeSeconds > performance.renderSeconds) {
      error('performance.trigger.timeSeconds: 트리거가 렌더 구간을 벗어났습니다.');
    }
  }

  const stepFields = { pitch: note, enabled: boolean, velocity: level, tie: boolean };
  const probabilityStepFields = { ...stepFields, probability: level };
  const stepKeys = Object.keys(stepFields);

  function checkSteps(node, path, error, warn) {
    checkFields(node.state, { steps: Array.isArray }, [], path, error);
    const steps = node.state.steps;
    if (!Array.isArray(steps)) return;
    if (steps.length < 1 || steps.length > 32) {
      error(path + '.steps: 스텝은 1~32개여야 합니다.');
      return;
    }
    const fields = node.moduleId === 'seq-probability' ? probabilityStepFields : stepFields;
    for (let index = 0; index < steps.length; index++) {
      checkFields(steps[index], fields, stepKeys, path + '.steps[' + index + ']', error);
    }
    // M0 edited the length control independently of the saved pattern.
    if (steps.length !== node.params.length) warn(path + '.steps: 저장된 스텝 수와 length가 다릅니다.');
  }

  function checkEnvelope(state, path, error) {
    checkFields(state, { shape: Array.isArray }, [], path, error);
    if (!Array.isArray(state.shape)) return;
    if (state.shape.length < 2 || state.shape.length > 128) {
      error(path + '.shape: 엔벌로프 점은 2~128개여야 합니다.');
      return;
    }
    let previousTime = -1;
    for (let index = 0; index < state.shape.length; index++) {
      const point = state.shape[index];
      const location = path + '.shape[' + index + ']';
      checkFields(point, { time: level, value: level, curve: Number.isFinite }, ['time', 'value'], location, error);
      if (!record(point) || !level(point.time)) continue;
      if (point.time <= previousTime) error(location + '.time: 시간은 엄격하게 증가해야 합니다.');
      previousTime = point.time;
    }
  }

  function checkNotes(state, path, error) {
    checkFields(state, { notes: Array.isArray }, [], path, error);
    const notes = state.notes;
    if (Array.isArray(notes) && (notes.length < 1 || notes.length > 128 || !Array.from(notes).every(note))) {
      error(path + '.notes: MIDI 음높이(0~127)는 1~128개여야 합니다.');
    }
  }

  const samplerFields = { assetRef: id, rootNote: note };
  const pianoId = 'salamander-grand-v3';
  const isPiano = node => node.moduleId === 'sampler' && node.state?.instrument === pianoId;
  const pianoFixed = { rate:1, start:0, end:1, loop:false };
  const granularFields = {
    assetRef: id, sourceMode: value => value === 'live' || value === 'asset',
    bufferSeconds: positiveSeconds, seed
  };

  function checkPiano(state, path, error) {
    checkFields(state, {instrument:value => value === pianoId, pattern:record}, ['instrument', 'pattern'], path, error);
    if (!record(state.pattern)) return;
    const notes = state.pattern.notes;
    const beats = state.pattern.beats;
    checkFields(state.pattern, {beats:value => Number.isInteger(value) && between(value, 4, 128),
      notes:value => Array.isArray(value) && between(value.length, 1, 128)}, ['beats', 'notes'], path + '.pattern', error);
    if (!Array.isArray(notes) || notes.length > 128) return;
    const count = new Map();
    for (let i = 0; i < notes.length; i++) {
      const item = notes[i];
      checkFields(item, {beat:value => between(value, 0, 128) && value < beats,
        pitch:value => Number.isInteger(value) && between(value, 24, 96), velocity:value => between(value, .01, 1),
        duration:value => between(value, .125, 12)}, ['beat', 'pitch', 'velocity', 'duration'], path + '.pattern.notes[' + i + ']', error);
      if (!record(item) || !between(item.beat, 0, 128)) continue;
      const beat = Math.floor(item.beat);
      count.set(beat, (count.get(beat) ?? 0) + 1);
      if (count.get(beat) === 9) error(path + '.pattern: 한 박 안에 음표를 최대 8개까지 놓을 수 있습니다.');
    }
  }

  function pianoParameterError(moduleId, state, params) {
    if (!isPiano({moduleId, state})) return null;
    return Object.entries(pianoFixed).some(([key, value]) => params[key] !== value)
      ? '내장 피아노 악보에서는 샘플 자르기, 속도와 루프를 고정합니다.' : null;
  }

  function checkNode(node, assets, error, warn) {
    const state = node.state || {};
    const path = node.id + '.state';
    switch (node.moduleId) {
      case 'seq-step':
      case 'seq-probability':
        if (node.state) checkSteps(node, path, error, warn);
        return;
      case 'env-multi':
        checkEnvelope(state, path, error);
        return;
      case 'arpeggiator':
        checkNotes(state, path, error);
        return;
      case 'sampler':
        if (has(state, 'instrument')) { checkPiano(state, path, error); return; }
        checkFields(state, samplerFields, [], path, error);
        if (!has(state, 'assetRef')) warn(path + ': 샘플 자산이 아직 연결되지 않았습니다.');
        break;
      case 'granular':
        checkFields(state, granularFields, [], path, error);
        if (state.sourceMode === 'asset' && !has(state, 'assetRef')) error(path + '.assetRef: 자산 모드에 참조가 필요합니다.');
        break;
      case 'osc-wavetable':
        checkFields(state, { assetRef: id }, [], path, error);
        break;
      default:
        checkFields(state, {}, [], path, error);
        return;
    }
    if (!has(state, 'assetRef') || !id(state.assetRef)) return;
    const asset = assets.get(state.assetRef);
    if (!asset) error(path + '.assetRef: 등록되지 않은 자산 ' + state.assetRef);
    else if (!asset.required && asset.sha256 == null) warn(path + '.assetRef: 자산이 아직 연결되지 않았습니다.');
  }

  function validate(patch, error, warn) {
    if (patch.nodes.filter(isPiano).length > 4) error('한 패치에 내장 피아노는 최대 4개까지 추가할 수 있습니다.');
    const assets = new Map();
    for (const asset of patch.assets || []) {
      checkFields(asset, assetFields, ['id', 'name', 'required'], 'assets.' + asset.id, error);
      if (assets.has(asset.id)) error('assets.' + asset.id + ': 중복 자산 ID입니다.');
      assets.set(asset.id, asset);
      if (asset.required && asset.sha256 == null) warn('assets.' + asset.id + ': 필요한 자산이 아직 연결되지 않았습니다.');
    }
    for (const node of patch.nodes) checkNode(node, assets, error, warn);
    if (patch.performance !== undefined) checkPerformance(patch.performance, error);
  }

  root.FormantPatchState = Object.freeze({ validate, isPiano, pianoParameterError });
})(typeof window !== 'undefined' ? window : globalThis);
