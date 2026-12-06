/* Sample-frame plans for M4 transport and Note Input. */
(function (root) {
  'use strict';
  const eventLimit = 4096;
  const takeKey = 'formant:take:v1';
  const takeBytes = 2 * 1024 * 1024;
  let storedTake, restoredTake;

  function divideClock(pair, params) {
    const division = Math.round(params.division);
    const offset = Math.round(params.offset) % division;
    const fullPairs = Math.floor(division / 2) * (pair.first + pair.second);
    if (division % 2 === 0) return {first: fullPairs, second: fullPairs};
    return offset % 2 === 0
      ? {first: fullPairs + pair.first, second: fullPairs + pair.second}
      : {first: fullPairs + pair.second, second: fullPairs + pair.first};
  }

  function clockPeriods(plan) {
    const nodes = new Map(plan.nodes.map(node => [node.id, node]));
    const incoming = new Map();
    for (const edge of plan.connections) {
      if (edge.to.port === 'clock' || edge.to.port === 'gate') incoming.set(edge.to.node, edge.from.node);
    }
    const pairs = new Map(), periods = new Map();
    for (const id of plan.order) {
      const node = nodes.get(id);
      let pair = pairs.get(incoming.get(id));
      if (node.moduleId === 'clock') {
        const {bpm, division, swing} = node.params;
        const beat = 60 / bpm / Math.round(division);
        pair = {first: beat * (1 + swing), second: beat * (1 - swing)};
      } else if (pair && node.moduleId === 'clock-divider') pair = divideClock(pair, node.params);
      if (pair) {
        pairs.set(id, pair);
        periods.set(id, pair.first);
      }
    }
    return periods;
  }

  function note(pitch, down, velocity = 1, noteId) {
    if (!Number.isFinite(pitch) || pitch < 0 || pitch > 127 || typeof down !== 'boolean' ||
        !Number.isFinite(velocity) || velocity < 0 || velocity > 1 ||
        (noteId !== undefined && !(Number.isSafeInteger(noteId) || (typeof noteId === 'string' && noteId.length <= 80)))) {
      throw new Error('MIDI 음높이, 세기 또는 노트 ID를 확인하세요.');
    }
    return {type:'note', pitch, down, velocity, noteId};
  }

  function noteScore(plan, sampleRate, events = []) {
    if (!Array.isArray(events) || events.length > eventLimit) throw new Error('렌더 노트 이벤트는 최대 ' + eventLimit + '개입니다.');
    const score = [];
    const trigger = plan.performance?.trigger;
    if (trigger?.kind === 'note-on') {
      const frame = seconds => Math.min(Number.MAX_SAFE_INTEGER, Math.round(seconds * sampleRate));
      score.push({...note(trigger.pitch, true, trigger.velocity, 'preset-trigger'), frame:frame(trigger.timeSeconds)});
      score.push({...note(trigger.pitch, false, 0, 'preset-trigger'),
        frame:frame(trigger.timeSeconds + (trigger.durationSeconds ?? .125))});
    }
    for (const event of events) {
      if (!event || !Number.isSafeInteger(event.frame) || event.frame < 0) throw new Error('렌더 노트의 프레임을 확인하세요.');
      if (event.type === 'all-notes-off') score.push({type:event.type, frame:event.frame});
      else if (event.type === 'note') score.push({...note(event.pitch, event.down, event.velocity, event.noteId), frame:event.frame});
      else throw new Error('노트 이벤트만 렌더할 수 있습니다.');
    }
    return score.sort((a, b) => a.frame - b.frame);
  }

  function capture(plan, sampleRate, originFrame) {
    const events = [];
    let truncated = false;
    return {
      record(event, absoluteFrame) {
        if (events.length === eventLimit) {
          truncated = true;
          return;
        }
        events.push({...event, frame:Math.max(0, absoluteFrame - originFrame)});
      },
      snapshot() {
        return {version:1, sampleRate, plan, truncated, events:events.map(event => ({...event})).sort((a,b) => a.frame - b.frame)};
      },
    };
  }

  function saveTake(take) {
    if (!take?.events.length || take.truncated) return;
    const {plan, ...timeline} = take;
    const {schemaVersion, patchId, bpm, key, seed, macros, assets, performance} = plan;
    const patch = {schemaVersion, id:patchId, name:patchId, presetId:null, bpm, key, seed, macros, assets, performance,
      nodes:plan.nodes.map(({id,moduleId,params,state}) => ({id,moduleId,params,state,x:0,y:0})),
      connections:plan.connections.map(({channelPolicy, ...edge}) => edge),
    };
    try {
      const value = JSON.stringify({...timeline, patch});
      if (value.length <= takeBytes) root.localStorage.setItem(takeKey, value);
    } catch (_) { /* The currently loaded take can still be rendered. */ }
  }

  function loadTake(patchId) {
    try {
      const value = root.localStorage.getItem(takeKey);
      if (!value || value.length > takeBytes) return null;
      if (value !== storedTake) {
        storedTake = value;
        restoredTake = null;
        const {patch, version, sampleRate, truncated, events} = JSON.parse(value);
        if (version !== 1 || truncated || !Number.isInteger(sampleRate) || sampleRate < 8000 || sampleRate > 192000 ||
            !Array.isArray(events) || !events.length || events.length > eventLimit) return null;
        const compiled = root.FormantCore.compilePatch(patch);
        if (compiled.valid) restoredTake = {version, plan:compiled.plan, sampleRate, truncated:false, events};
      }
      return restoredTake?.plan.patchId === patchId ? restoredTake : null;
    } catch (_) { return null; }
  }

  root.FormantTimeline = Object.freeze({clockPeriods, note, noteScore, capture, saveTake, loadTake});
})(typeof window !== 'undefined' ? window : globalThis);
