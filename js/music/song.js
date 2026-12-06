/* Portable song state. Track patches keep their own versioned graph. */
(function (root) {
  'use strict';

  const VERSION = '1.3.0';
  const DAW2_VERSION = '1.0.0';
  const DAW3_VERSION = '1.1.0';
  const DAW5_VERSION = '1.2.0';
  const PPQ = 480;
  const MAX_BARS = 128;
  const MAX_TRACKS = 8;
  const MAX_CLIPS = 96;
  const MAX_NOTES = 2048;
  const MAX_HELD_NOTES = 128;
  const MAX_TAKE_GROUPS = MAX_BARS / 4;
  const MAX_TAKES = 32;
  const MIN_TAKE_TICKS = PPQ;
  const MAX_AUDIO_BYTES = 12 * 1024 ** 2;
  const MAX_ASSET_BYTES = 24 * 1024 ** 2;
  const MAX_PROJECT_BYTES = 36 * 1024 ** 2;
  const MAX_AUTOMATION_LANES = 32;
  const MAX_AUTOMATION_POINTS = 512;
  const MAX_REPEAT_COPIES = 16;
  const idPattern = /^[A-Za-z0-9][A-Za-z0-9_-]{0,79}$/;
  const hashPattern = /^[0-9a-f]{64}$/;
  const audioTypes = ['audio/wav', 'audio/flac', 'audio/mpeg', 'audio/ogg'];
  const metersAllowed = [2, 4, 8, 16];
  const scheduledParameters = {
    'osc-sine':['frequency','volume'], 'osc-triangle':['frequency','volume'],
    'osc-saw':['frequency','volume'], 'osc-pulse':['frequency','volume','width'],
    'osc-fm':['frequency','volume','harmonicity','modulationIndex'],
    'filter-lowpass':['frequency','q'], 'filter-highpass':['frequency','q'],
    'filter-bandpass':['frequency','q'], 'filter-notch':['frequency','q'],
    vca:['gain'], mixer:['master','level1','level2','level3','level4'], output:['volume'],
  };

  const requireValue = (valid, message) => { if (!valid) throw new Error(message); };
  const integer = (value, min, max) => Number.isInteger(value) && value >= min && value <= max;
  const number = (value, min, max) => Number.isFinite(value) && value >= min && value <= max;
  const list = (value, min, max) => Array.isArray(value) && value.length >= min && value.length <= max;
  const name = (value, max = 120) => typeof value === 'string' && value.length <= max && value.trim().length > 0;
  const id = value => typeof value === 'string' && idPattern.test(value);

  function fields(value, required, optional = []) {
    return value !== null && typeof value === 'object' && !Array.isArray(value) &&
      required.every(key => Object.hasOwn(value, key)) &&
      Object.keys(value).every(key => required.includes(key) || optional.includes(key));
  }

  function createSongMix() {
    return {masterDb:0, returnA:{enabled:true, gainDb:-12, decaySeconds:1.5}};
  }

  function createTrackMix() {
    return {gainDb:0, pan:0, mute:false, solo:false, sendA:0, limiter:false, latencyMs:0};
  }

  function copySongMix(mix) {
    requireValue(fields(mix, ['masterDb','returnA']) && number(mix.masterDb, -60, 12),
      '마스터 믹서 설정과 게인 범위를 확인하세요.');
    const {returnA} = mix;
    requireValue(fields(returnA, ['enabled','gainDb','decaySeconds']) && typeof returnA.enabled === 'boolean' &&
      number(returnA.gainDb, -60, 12) && number(returnA.decaySeconds, .1, 8), '리턴 A 설정과 값 범위를 확인하세요.');
    return {...mix, returnA:{...returnA}};
  }

  function copyTrackMix(mix) {
    requireValue(fields(mix, ['gainDb','pan','mute','solo','sendA','limiter','latencyMs']) &&
      number(mix.gainDb, -60, 12) && number(mix.pan, -1, 1) && number(mix.sendA, 0, 1) && number(mix.latencyMs, 0, 250) &&
      typeof mix.mute === 'boolean' && typeof mix.solo === 'boolean' && typeof mix.limiter === 'boolean',
      '트랙 믹서 설정과 값 범위를 확인하세요.');
    return {...mix};
  }

  function create() {
    return {
      kind:'formant-song', schemaVersion:VERSION, name:'새 곡', bars:32,
      tempos:[{tick:0, bpm:120}], meters:[{bar:1, numerator:4, denominator:4}],
      tracks:[], assets:[], mix:createSongMix(),
    };
  }

  function createRack(title = '랙 악기') {
    const {FormantCore:core} = root;
    const patch = {
      schemaVersion:core.VERSION, id:'arrangement-rack', presetId:null, name:title, bpm:120, key:'C', seed:1,
      nodes:[
        core.createNode('note-input', 'notes', 40, 56),
        core.createNode('osc-saw', 'osc', 284, 56),
        core.createNode('env-adsr', 'env', 284, 461),
        core.createNode('vca', 'amp', 528, 56),
        core.createNode('output', 'out', 772, 56),
        core.createNode('sample-hold', 'velocity', 40, 461),
        core.createNode('multiply', 'level', 528, 461),
      ],
      connections:[], macros:[],
    };
    patch.nodes[1].params.volume = -18;
    Object.assign(patch.nodes[2].params, {attack:.01, decay:.16, sustain:.7, release:.15});
    const links = [
      ['notes','pitch','osc','pitch'], ['notes','gate','env','gate'],
      ['notes','velocity','velocity','in'], ['notes','gate','velocity','gate'],
      ['env','out','level','a'], ['velocity','out','level','b'],
      ['osc','out','amp','in'], ['level','out','amp','gain'], ['amp','out','out','in'],
    ];
    for (const [fromNode, fromPort, toNode, toPort] of links) {
      const from = {node:fromNode, port:fromPort}, to = {node:toNode, port:toPort};
      const {valid, kind, error} = core.connectionCheck(patch, from, to);
      requireValue(valid, error);
      patch.connections.push({id:'link-' + patch.connections.length, from, to, kind});
    }
    return patch;
  }

  function measureBars(bars, meters) {
    requireValue(list(meters, 1, bars), '곡의 박자 맵을 확인하세요.');
    let previous = 0;
    for (const meter of meters) {
      requireValue(fields(meter, ['bar','numerator','denominator']) && integer(meter.bar, previous + 1, bars) &&
        integer(meter.numerator, 1, 12) && metersAllowed.includes(meter.denominator), '박자는 마디 순서와 분자·분모 범위를 확인하세요.');
      previous = meter.bar;
    }
    requireValue(meters[0].bar === 1, '첫 박자는 1마디에 있어야 합니다.');
    const barStarts = [0];
    let index = 0;
    for (let bar = 1; bar <= bars; bar++) {
      if (meters[index + 1]?.bar === bar) index++;
      const {numerator, denominator} = meters[index];
      barStarts.push(barStarts[bar - 1] + numerator * PPQ * 4 / denominator);
    }
    return barStarts;
  }

  function tempoClock(tempos, lengthTicks) {
    requireValue(list(tempos, 1, 128), '곡의 템포 맵을 확인하세요.');
    const sections = [];
    let previous, elapsed = 0;
    for (const tempo of tempos) {
      requireValue(fields(tempo, ['tick','bpm']) && integer(tempo.tick, previous ? previous.tick + 1 : 0, lengthTicks - 1) &&
        number(tempo.bpm, 20, 300), '템포 위치는 순서대로 두고 BPM은 20–300으로 지정하세요.');
      if (previous) elapsed += (tempo.tick - previous.tick) * previous.secondsPerTick;
      sections.push(previous = {tick:tempo.tick, seconds:elapsed, secondsPerTick:60 / (tempo.bpm * PPQ)});
    }
    requireValue(sections[0].tick === 0, '첫 템포는 곡 시작점에 있어야 합니다.');

    function sectionAt(value, key) {
      let low = 0, high = sections.length;
      while (high - low > 1) {
        const middle = Math.floor((high + low) / 2);
        if (sections[middle][key] <= value) low = middle;
        else high = middle;
      }
      return sections[low];
    }

    function tickToSeconds(tick) {
      const clamped = Math.min(lengthTicks, Math.max(0, tick));
      const section = sectionAt(clamped, 'tick');
      return section.seconds + (clamped - section.tick) * section.secondsPerTick;
    }

    const duration = tickToSeconds(lengthTicks);
    function secondsToTick(seconds) {
      const clamped = Math.min(duration, Math.max(0, seconds));
      const section = sectionAt(clamped, 'seconds');
      return Math.min(lengthTicks, section.tick + (clamped - section.seconds) / section.secondsPerTick);
    }

    return {tickToSeconds, secondsToTick, duration};
  }

  function assetSize(asset) {
    requireValue(fields(asset, ['id','name','mime','data','duration'], ['origin','license']) &&
      typeof asset.id === 'string' && hashPattern.test(asset.id) && name(asset.name, 240) &&
      audioTypes.includes(asset.mime) && number(asset.duration, Number.MIN_VALUE, 120) &&
      (asset.origin === undefined || name(asset.origin, 240)) && (asset.license === undefined || name(asset.license, 240)),
    '오디오 자산의 이름, 형식 또는 해시를 확인하세요.');
    const {data} = asset;
    requireValue(typeof data === 'string' && data.length > 0 && data.length % 4 === 0 &&
      data.length <= Math.ceil(MAX_AUDIO_BYTES / 3) * 4, '오디오 클립 원본은 파일당 12 MiB까지 저장할 수 있습니다.');
    const padding = data.endsWith('==') ? 2 : data.endsWith('=') ? 1 : 0;
    requireValue(!/[^A-Za-z0-9+/]/.test(padding ? data.slice(0, -padding) : data), '저장된 오디오 원본의 Base64 형식이 올바르지 않습니다.');
    const size = data.length / 4 * 3 - padding;
    requireValue(size > 0 && size <= MAX_AUDIO_BYTES, '오디오 클립 원본은 파일당 12 MiB까지 저장할 수 있습니다.');
    return size;
  }

  function copyClip(clip, rack, lengthTicks, assets, seen, legacy) {
    const keys = ['id','name','startTick','lengthTicks', rack ? 'notes' : 'assetId'];
    const optional = rack ? [] : legacy ? ['offsetSeconds'] : ['offsetSeconds','gainEnvelope'];
    requireValue(fields(clip, keys, optional) && id(clip.id) && name(clip.name) &&
      integer(clip.startTick, 0, lengthTicks - 1) && integer(clip.lengthTicks, 1, lengthTicks - clip.startTick),
    '클립 이름, 시작점, 길이를 확인하세요.');
    requireValue(!seen.has(clip.id), '중복된 클립 ID가 있습니다.');
    seen.add(clip.id);
    if (!rack) {
      const asset = assets.get(clip.assetId);
      const offset = clip.offsetSeconds === undefined ? 0 : clip.offsetSeconds;
      requireValue(asset && number(offset, 0, asset.duration) && offset < asset.duration, '오디오 클립 원본이나 시작 오프셋을 확인하세요.');
      if (!Object.hasOwn(clip, 'gainEnvelope')) return {...clip};
      const envelope = clip.gainEnvelope;
      requireValue(list(envelope, 2, 32) && envelope[0]?.tick === 0 && envelope.at(-1)?.tick === clip.lengthTicks,
        '페이드 양 끝을 클립의 시작과 끝에 맞추세요.');
      let previous = -1;
      const gainEnvelope = envelope.map(point => {
        requireValue(fields(point, ['tick','gain']) && integer(point.tick, previous + 1, clip.lengthTicks) &&
          number(point.gain, 0, 1), '페이드 위치의 순서와 0–1 게인 범위를 확인하세요.');
        previous = point.tick;
        return {...point};
      });
      return {...clip, gainEnvelope};
    }

    return {...clip, notes:copyNotes(clip.notes, clip.lengthTicks)};
  }

  function copyNotes(notes, lengthTicks) {
    requireValue(list(notes, 0, MAX_NOTES), '노트 클립의 노트 수를 확인하세요.');
    return notes.map(note => {
      requireValue(fields(note, ['tick','durationTicks','pitch','velocity']) && integer(note.tick, 0, lengthTicks - 1) &&
        integer(note.durationTicks, 1, lengthTicks - note.tick) && integer(note.pitch, 0, 127) && number(note.velocity, 0, 1),
      '클립 범위 안에서 노트의 위치, 길이, 음정과 벨로시티를 확인하세요.');
      return {...note};
    });
  }

  function checkNoteCapacity(clips) {
    const notes = clips.reduce((sum, clip) => sum + clip.notes.length, 0);
    requireValue(notes <= MAX_NOTES, '랙 트랙마다 최대 2,048개 노트를 배치할 수 있습니다.');
    const changes = [];
    for (const clip of clips) {
      for (const note of clip.notes) {
        if (note.velocity === 0) continue;
        const tick = clip.startTick + note.tick;
        changes.push([tick, 1], [tick + note.durationTicks, -1]);
      }
    }
    changes.sort(([a, first], [b, second]) => (a - b) || (first - second));
    let held = 0;
    for (const [, direction] of changes) {
      held += direction;
      requireValue(held <= MAX_HELD_NOTES, '랙 트랙마다 동시에 유지할 수 있는 노트는 최대 128개입니다.');
    }
  }

  function validTakeRange(startTick, lengthTicks, songLength) {
    // Four bars of the shortest supported meter fit in one quarter-note.
    return integer(startTick, 0, songLength - MIN_TAKE_TICKS) &&
      integer(lengthTicks, MIN_TAKE_TICKS, songLength - startTick);
  }

  function copyTake(take, lengthTicks, assets, seen) {
    const notes = take?.type === 'notes';
    requireValue(fields(take, ['id','name','type',notes ? 'notes' : 'assetId']) &&
      (notes || take.type === 'audio') && id(take.id) && name(take.name) && !seen.has(take.id),
    '테이크 이름, 유형, ID가 올바른지 확인하세요.');
    seen.add(take.id);
    if (notes) {
      const result = copyNotes(take.notes, lengthTicks);
      requireValue(result.length > 0, '녹음된 노트가 있는 테이크를 저장하세요.');
      checkNoteCapacity([{startTick:0, notes:result}]);
      return {...take, notes:result};
    }
    requireValue(assets.get(take.assetId)?.mime === 'audio/wav', '테이크의 WAV 원본을 확인하세요.');
    return {...take};
  }

  function copyTakeGroups(groups, songLength, assets, groupIds, takeIds) {
    requireValue(list(groups, 0, MAX_TAKE_GROUPS), '랙 트랙의 테이크 구간은 최대 32개입니다.');
    const checked = groups.map(group => {
      requireValue(fields(group, ['id','startTick','lengthTicks','activeTakeId','takes']) &&
        id(group.id) && !groupIds.has(group.id) && validTakeRange(group.startTick, group.lengthTicks, songLength) &&
        list(group.takes, 1, MAX_TAKES), '테이크 구간, ID 또는 녹음 수를 확인하세요.');
      groupIds.add(group.id);
      const takes = group.takes.map(take => copyTake(take, group.lengthTicks, assets, takeIds));
      requireValue(group.activeTakeId === null || takes.some(take => take.id === group.activeTakeId),
        '이 구간 안에서 채택할 테이크를 선택하세요.');
      return {...group, takes};
    }).sort((a,b) => a.startTick - b.startTick);
    let endTick = 0;
    for (const group of checked) {
      requireValue(group.startTick >= endTick, '같은 트랙의 테이크 구간은 겹칠 수 없습니다.');
      endTick = group.startTick + group.lengthTicks;
    }
    return checked;
  }

  function automationTargets(patch) {
    const modules = new Map(root.FORMANT_MODULES.map(module => [module.id, module]));
    return patch.nodes.flatMap(node => {
      if (!Object.hasOwn(scheduledParameters, node.moduleId)) return [];
      const module = modules.get(node.moduleId);
      const connected = new Set(patch.connections.filter(edge => edge.to.node === node.id).map(edge => edge.to.port));
      const overridden = new Set(module.inputs.filter(input => input.mode === 'absolute' && connected.has(input.id))
        .map(input => input.parameter));
      return module.parameters.filter(param => param.type === 'number' && param.modulatable &&
        scheduledParameters[node.moduleId].includes(param.id) && !overridden.has(param.id))
        .map(param => ({
          nodeId:node.id, paramId:param.id, label:module.name + ' ' + node.id + ' · ' + param.label,
          min:param.min, max:param.max, step:param.step, unit:param.unit, value:node.params[param.id],
        }));
    });
  }

  function copyAutomation(lanes, patch, lengthTicks) {
    requireValue(list(lanes, 0, MAX_AUTOMATION_LANES), '랙의 오토메이션 레인은 최대 32개입니다.');
    const key = (nodeId, paramId) => nodeId + ':' + paramId;
    const targets = new Map(automationTargets(patch).map(target => [key(target.nodeId, target.paramId), target]));
    const seen = new Set();
    let count = 0;
    return lanes.map(lane => {
      requireValue(fields(lane, ['nodeId','paramId','points']) && id(lane.nodeId) && id(lane.paramId) &&
        list(lane.points, 1, MAX_AUTOMATION_POINTS), '오토메이션 대상과 제어점을 확인하세요.');
      const targetKey = key(lane.nodeId, lane.paramId), target = targets.get(targetKey);
      requireValue(target && !seen.has(targetKey), '오토메이션 대상이 없거나 중복되었습니다. 입력 CV가 연결된 대상도 확인하세요.');
      seen.add(targetKey);
      count += lane.points.length;
      requireValue(count <= MAX_AUTOMATION_POINTS, '랙마다 오토메이션 제어점을 최대 512개 저장할 수 있습니다.');
      let previous = -1;
      return {nodeId:lane.nodeId, paramId:lane.paramId, points:lane.points.map(point => {
        requireValue(fields(point, ['tick','value']) && integer(point.tick, previous + 1, lengthTicks - 1) &&
          number(point.value, target.min, target.max), '오토메이션 제어점의 순서, 위치와 값 범위를 확인하세요.');
        previous = point.tick;
        return {...point};
      })};
    });
  }

  function compile(song) {
    const version = song?.schemaVersion;
    const daw2 = version === DAW2_VERSION;
    const hasTakes = version === VERSION;
    const hasMix = hasTakes || version === DAW5_VERSION;
    requireValue(fields(song, ['kind','schemaVersion','name','bars','tempos','meters','tracks','assets', ...(hasMix ? ['mix'] : [])]) &&
      song.kind === 'formant-song' && (hasMix || daw2 || version === DAW3_VERSION) && name(song.name) && integer(song.bars, 1, MAX_BARS) &&
      list(song.tracks, 0, MAX_TRACKS) && list(song.assets, 0, 32), 'FORMANT 곡 파일의 버전, 이름, 마디 또는 트랙을 확인하세요.');
    const mix = hasMix ? copySongMix(song.mix) : createSongMix();
    const barStarts = measureBars(song.bars, song.meters);
    const lengthTicks = barStarts.at(-1);
    const {tickToSeconds, secondsToTick, duration} = tempoClock(song.tempos, lengthTicks);
    const assets = new Map();
    let bytes = 0, encodedAudioBytes = 0;
    for (const asset of song.assets) {
      bytes += assetSize(asset);
      requireValue(!assets.has(asset.id) && bytes <= MAX_ASSET_BYTES, '오디오 자산은 중복 없이 합계 24 MiB까지 저장할 수 있습니다.');
      encodedAudioBytes += asset.data.length;
      assets.set(asset.id, {...asset});
    }
    const trackIds = new Set(), clipIds = new Set(), groupIds = new Set(), takeIds = new Set(), tracks = [];
    const savedTracks = song.tracks.map(track => {
      const rack = track?.type === 'rack';
      const optional = hasMix ? ['mix'] : [];
      if (rack && !daw2) optional.push('automation');
      if (rack && hasTakes) optional.push('takeGroups');
      requireValue(fields(track, ['id','name','type','clips', ...(rack ? ['patch'] : [])], optional) &&
        (rack || track.type === 'audio') && id(track.id) && name(track.name) && list(track.clips, 0, MAX_CLIPS) &&
        !trackIds.has(track.id), '트랙 유형, ID, 이름 또는 클립 수를 확인하세요.');
      trackIds.add(track.id);
      const clips = track.clips.map(clip => copyClip(clip, rack, lengthTicks, assets, clipIds, daw2));
      const trackMix = Object.hasOwn(track, 'mix') ? copyTrackMix(track.mix) : createTrackMix();
      const saved = {id:track.id, name:track.name, type:track.type, clips, mix:trackMix};
      const playback = {...saved};
      if (rack) {
        checkNoteCapacity(clips);
        const compiled = root.FormantCore.compilePatch(track.patch);
        requireValue(compiled.valid, track.name + ' 랙의 패치를 확인하세요. ' + compiled.errors[0]);
        saved.patch = compiled.patch;
        if (Object.hasOwn(track, 'automation')) {
          saved.automation = copyAutomation(track.automation, compiled.patch, lengthTicks);
          playback.automation = saved.automation;
        }
        if (Object.hasOwn(track, 'takeGroups')) {
          saved.takeGroups = copyTakeGroups(track.takeGroups, lengthTicks, assets, groupIds, takeIds);
          playback.takeGroups = saved.takeGroups;
        }
        playback.patchPlan = compiled.plan;
        if (compiled.plan.performance?.trigger) {
          const {trigger, ...performance} = compiled.plan.performance;
          playback.patchPlan = {...compiled.plan, performance};
        }
      }
      tracks.push(playback);
      return saved;
    });
    if (!hasMix) {
      const activeTracks = savedTracks.filter(track => track.clips.length).length;
      // Older songs divided their output by the number of tracks with clips.
      if (activeTracks > 1) mix.masterDb = -20 * Math.log10(activeTracks);
    }
    const savedSong = {...song, schemaVersion:VERSION, tempos:song.tempos.map(item => ({...item})), meters:song.meters.map(item => ({...item})),
      tracks:savedTracks, assets:[...assets.values()], mix};
    const metadata = {...savedSong, assets:savedSong.assets.map(asset => ({...asset, data:''}))};
    const metadataBytes = new TextEncoder().encode(JSON.stringify(metadata)).byteLength;
    requireValue(metadataBytes + encodedAudioBytes <= MAX_PROJECT_BYTES, '곡 파일의 한도는 36 MiB입니다.');
    return {
      song:savedSong,
      tracks, barStarts, lengthTicks, duration, tickToSeconds, secondsToTick,
    };
  }

  function takeTrack(song, trackId) {
    const track = song.tracks.find(item => item.id === trackId);
    requireValue(track?.type === 'rack', '테이크를 저장할 랙 트랙을 선택하세요.');
    return track;
  }

  function checkTakeRange(song, trackId, {startTick,lengthTicks}) {
    const track = takeTrack(song, trackId);
    const songLength = measureBars(song.bars, song.meters).at(-1);
    requireValue(validTakeRange(startTick, lengthTicks, songLength), '곡 범위 안의 테이크 구간을 선택하세요.');
    const groups = track.takeGroups ?? [];
    const existing = groups.find(group => group.startTick === startTick && group.lengthTicks === lengthTicks);
    if (existing) {
      requireValue(existing.takes.length < MAX_TAKES, '한 구간의 테이크는 최대 32개입니다.');
      return existing;
    }
    requireValue(groups.length < MAX_TAKE_GROUPS, '랙 트랙의 테이크 구간은 최대 32개입니다.');
    const endTick = startTick + lengthTicks;
    requireValue(!groups.some(group => startTick < group.startTick + group.lengthTicks && group.startTick < endTick),
      '테이크 구간이 겹칩니다. 기존과 같은 시작과 끝을 선택하세요.');
    return undefined;
  }

  function addTake(song, trackId, {groupId,startTick,lengthTicks,take}) {
    const existing = checkTakeRange(song, trackId, {startTick,lengthTicks});
    const groups = song.tracks.flatMap(track => track.takeGroups ?? []);
    const takeIds = new Set(groups.flatMap(group => group.takes.map(item => item.id)));
    const assets = new Map(song.assets.map(asset => [asset.id,asset]));
    const saved = copyTake(take, lengthTicks, assets, takeIds);
    if (existing) {
      existing.takes.push(saved);
      return existing;
    }
    requireValue(id(groupId) && !groups.some(group => group.id === groupId), '테이크 구간의 ID를 확인하세요.');
    const track = takeTrack(song, trackId);
    const group = {id:groupId,startTick,lengthTicks,activeTakeId:null,takes:[saved]};
    track.takeGroups = [...(track.takeGroups ?? []), group].sort((a,b) => a.startTick - b.startTick);
    return group;
  }

  function selectTake(song, trackId, groupId, takeId) {
    const group = takeTrack(song, trackId).takeGroups?.find(item => item.id === groupId);
    requireValue(group && (takeId === null || group.takes.some(take => take.id === takeId)),
      '이 구간 안에서 채택할 테이크를 선택하세요.');
    group.activeTakeId = takeId;
    return group;
  }

  function referencedAssetIds(song) {
    const ids = new Set();
    for (const track of song.tracks) {
      for (const clip of track.clips) if (clip.assetId) ids.add(clip.assetId);
      for (const group of track.takeGroups ?? []) {
        for (const take of group.takes) if (take.type === 'audio') ids.add(take.assetId);
      }
    }
    return ids;
  }

  function gainAt(envelope, tick) {
    if (!envelope) return 1;
    const after = envelope.findIndex(point => point.tick >= tick);
    if (after === -1) return envelope.at(-1).gain;
    const right = envelope[after];
    if (after === 0 || right.tick === tick) return right.gain;
    const left = envelope[after - 1];
    const mix = (tick - left.tick) / (right.tick - left.tick);
    return left.gain * (1 - mix) + right.gain * mix;
  }

  function sliceEnvelope(envelope, from, to) {
    const middle = envelope.filter(point => point.tick > from && point.tick < to)
      .map(point => ({...point, tick:point.tick - from}));
    return [{tick:0,gain:gainAt(envelope, from)}, ...middle, {tick:to - from,gain:gainAt(envelope, to)}];
  }

  function findClip(draft, trackId, clipId) {
    const track = draft.tracks.find(item => item.id === trackId);
    const index = track?.clips.findIndex(item => item.id === clipId) ?? -1;
    requireValue(index >= 0, '편집할 클립을 찾을 수 없습니다.');
    return {track, index, clip:track.clips[index]};
  }

  function checkClipPlacement(song, sourceTrackId, clipId, {trackId, startTick, copy = false}) {
    const {track, index, clip} = findClip(song, sourceTrackId, clipId);
    const target = song.tracks.find(item => item.id === trackId);
    requireValue(target && target.type === track.type, '같은 유형의 트랙에 클립을 배치하세요.');
    const endTick = measureBars(song.bars, song.meters).at(-1);
    requireValue(integer(startTick, 0, endTick - clip.lengthTicks), '클립 전체를 곡의 범위 안에 배치하세요.');
    const replacesSource = target === track && !copy;
    requireValue(replacesSource || target.clips.length < MAX_CLIPS, '트랙의 클립 수 한도를 초과합니다.');
    if (track.type === 'rack') {
      const existing = replacesSource ? target.clips.filter((_, i) => i !== index) : target.clips;
      checkNoteCapacity([...existing, {...clip, startTick}]);
    }
    return {track,index,clip,target};
  }

  function placeClip(draft, sourceTrackId, clipId, {trackId, startTick, copyId}) {
    const copy = copyId !== undefined;
    const {track,index,clip,target} = checkClipPlacement(draft, sourceTrackId, clipId, {trackId,startTick,copy});
    if (copy) {
      requireValue(id(copyId) && !draft.tracks.some(item => item.clips.some(existing => existing.id === copyId)),
        '새 클립 ID가 올바르지 않습니다.');
      const placed = {...root.FormantCore.clone(clip), id:copyId, startTick};
      target.clips.push(placed);
      return placed;
    }
    const placed = {...clip, startTick};
    if (track === target) track.clips[index] = placed;
    else {
      track.clips.splice(index, 1);
      target.clips.push(placed);
    }
    return placed;
  }

  function quantizeNotes(draft, trackId, clipId, indices) {
    const {track, clip} = findClip(draft, trackId, clipId);
    requireValue(track.type === 'rack' && list(indices, 1, clip.notes.length) &&
      indices.every(index => integer(index, 0, clip.notes.length - 1)), '양자화할 노트를 선택하세요.');
    const grid = PPQ / 4;
    for (const index of new Set(indices)) {
      const note = clip.notes[index];
      const lastGrid = Math.floor((clip.lengthTicks - note.durationTicks) / grid);
      note.tick = Math.min(lastGrid, Math.round(note.tick / grid)) * grid;
    }
    return clip;
  }

  function trimAudioClip(draft, trackId, clipId, from, to) {
    const {track, clip} = findClip(draft, trackId, clipId);
    requireValue(track.type === 'audio' && integer(from, 0, clip.lengthTicks - 1) &&
      integer(to, from + 1, clip.lengthTicks), '클립 안에서 유지할 오디오 범위를 지정하세요.');
    if (from === 0 && to === clip.lengthTicks) return clip;
    const {tickToSeconds} = tempoClock(draft.tempos, measureBars(draft.bars, draft.meters).at(-1));
    const start = clip.startTick + from;
    const offset = (clip.offsetSeconds ?? 0) + (tickToSeconds(start) - tickToSeconds(clip.startTick));
    const asset = draft.assets.find(item => item.id === clip.assetId);
    requireValue(asset && offset < asset.duration, '원본의 소리가 끝나는 지점 이전에서 트림을 시작하세요.');
    if (from) clip.offsetSeconds = offset;
    if (clip.gainEnvelope) clip.gainEnvelope = sliceEnvelope(clip.gainEnvelope, from, to);
    clip.startTick = start;
    clip.lengthTicks = to - from;
    return clip;
  }

  function resizeClip(draft, trackId, clipId, lengthTicks) {
    const {clip} = findClip(draft, trackId, clipId);
    requireValue(integer(lengthTicks, 1, Number.MAX_SAFE_INTEGER), '클립 길이는 1틱 이상입니다.');
    if (clip.gainEnvelope && lengthTicks !== clip.lengthTicks) {
      const [first, ...rest] = clip.gainEnvelope;
      const points = new Map(rest.map(point => {
        const tick = Math.round(point.tick / clip.lengthTicks * lengthTicks);
        return [tick, {...point, tick}];
      }));
      points.set(0, first);
      clip.gainEnvelope = [...points.values()].sort((a,b) => a.tick - b.tick);
    }
    clip.lengthTicks = lengthTicks;
    return clip;
  }

  function splitClip(draft, trackId, clipId, absoluteTick, newId) {
    const {track, index, clip} = findClip(draft, trackId, clipId);
    const tick = absoluteTick - clip.startTick;
    requireValue(Number.isSafeInteger(absoluteTick) && integer(tick, 1, clip.lengthTicks - 1), '클립 내부에서 분할할 위치를 지정하세요.');
    requireValue(id(newId) && !draft.tracks.some(item => item.clips.some(existing => existing.id === newId)), '새 클립 ID가 올바르지 않습니다.');
    requireValue(track.clips.length < MAX_CLIPS, '트랙의 클립 수 한도를 초과합니다.');
    const first = {...clip, lengthTicks:tick};
    const second = {...clip, id:newId, startTick:absoluteTick, lengthTicks:clip.lengthTicks - tick};
    if (track.type === 'rack') {
      first.notes = clip.notes.filter(note => note.tick < tick).map(note => ({
        ...note, durationTicks:Math.min(note.durationTicks, tick - note.tick),
      }));
      second.notes = clip.notes.filter(note => note.tick + note.durationTicks > tick).map(note => ({
        ...note, tick:Math.max(0, note.tick - tick),
        durationTicks:note.tick + note.durationTicks - Math.max(tick, note.tick),
      }));
      requireValue(track.clips.reduce((sum, item) => sum + item.notes.length, 0) - clip.notes.length +
        first.notes.length + second.notes.length <= MAX_NOTES, '랙 트랙의 노트 수 한도를 초과합니다.');
    } else {
      const {tickToSeconds} = tempoClock(draft.tempos, measureBars(draft.bars, draft.meters).at(-1));
      second.offsetSeconds = (clip.offsetSeconds ?? 0) + (tickToSeconds(absoluteTick) - tickToSeconds(clip.startTick));
      const asset = draft.assets.find(item => item.id === clip.assetId);
      requireValue(asset && second.offsetSeconds < asset.duration, '원본의 소리가 끝나는 지점 이전에서 분할하세요.');
      if (clip.gainEnvelope) {
        first.gainEnvelope = sliceEnvelope(clip.gainEnvelope, 0, tick);
        second.gainEnvelope = sliceEnvelope(clip.gainEnvelope, tick, clip.lengthTicks);
      }
    }
    track.clips.splice(index, 1, first, second);
    return second;
  }

  function repeatClip(draft, trackId, clipId, copies, makeId) {
    const {track, index, clip} = findClip(draft, trackId, clipId);
    requireValue(integer(copies, 1, MAX_REPEAT_COPIES) && track.clips.length + copies <= MAX_CLIPS,
      '클립 반복은 한 번에 1–16개이며, 트랙의 클립 수 한도를 지켜야 합니다.');
    const lengthTicks = measureBars(draft.bars, draft.meters).at(-1);
    requireValue(clip.startTick + clip.lengthTicks * (copies + 1) <= lengthTicks, '반복한 클립이 곡의 길이를 넘습니다.');
    if (track.type === 'rack') {
      requireValue(track.clips.reduce((sum, item) => sum + item.notes.length, 0) + copies * clip.notes.length <= MAX_NOTES,
        '랙 트랙의 노트 수 한도를 초과합니다.');
    }
    const known = new Set(draft.tracks.flatMap(item => item.clips.map(existing => existing.id)));
    const repeated = Array.from({length:copies}, (_, i) => {
      const newId = makeId();
      requireValue(id(newId) && !known.has(newId), '새 클립 ID가 올바르지 않습니다.');
      known.add(newId);
      const next = root.FormantCore.clone(clip);
      return {...next, id:newId, startTick:clip.startTick + clip.lengthTicks * (i + 1)};
    });
    if (track.type === 'rack') checkNoteCapacity([...track.clips, ...repeated]);
    track.clips.splice(index + 1, 0, ...repeated);
    return repeated;
  }

  function setClipFades(draft, trackId, clipId, inTicks, outTicks) {
    const {track, clip} = findClip(draft, trackId, clipId);
    const length = clip.lengthTicks;
    requireValue(track.type === 'audio' && integer(inTicks, 0, length) && integer(outTicks, 0, length - inTicks),
      '오디오 페이드의 합계를 클립 길이 이하로 지정하세요.');
    if (inTicks || outTicks) {
      const points = [{tick:0, gain:inTicks ? 0 : 1}];
      if (inTicks && inTicks < length) points.push({tick:inTicks,gain:1});
      const fadeOutStart = length - outTicks;
      if (outTicks && fadeOutStart > inTicks) points.push({tick:fadeOutStart,gain:1});
      points.push({tick:length, gain:outTicks ? 0 : 1});
      clip.gainEnvelope = points;
    } else {
      delete clip.gainEnvelope;
    }
    return clip;
  }

  function assetBytes(asset) {
    const binary = root.atob(asset.data);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < bytes.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes.buffer;
  }

  function describedAudio(bytes) {
    const {mimeType:mime, frames, sampleRate} = root.FormantAssets.audioHeader(bytes);
    return {mime, duration:frames / sampleRate};
  }

  async function verifyAsset(asset) {
    assetSize(asset);
    requireValue(root.crypto?.subtle, '오디오 원본을 확인할 수 있는 localhost 또는 HTTPS에서 여세요.');
    const bytes = assetBytes(asset), {mime, duration} = describedAudio(bytes);
    requireValue(mime === asset.mime && Math.abs(duration - asset.duration) <= 1e-9 &&
      await root.FormantAssets.hashBytes(bytes) === asset.id, '저장된 오디오 원본의 해시나 메타데이터가 일치하지 않습니다.');
    return bytes;
  }

  async function assetFromFile(file) {
    requireValue(file && integer(file.size, 1, MAX_AUDIO_BYTES), '오디오 클립 원본은 파일당 12 MiB까지 저장할 수 있습니다.');
    requireValue(root.crypto?.subtle, '오디오 원본을 확인할 수 있는 localhost 또는 HTTPS에서 여세요.');
    const buffer = await file.arrayBuffer(), bytes = new Uint8Array(buffer);
    const description = describedAudio(buffer);
    const id = await root.FormantAssets.hashBytes(buffer);
    const chunks = [];
    for (let i = 0; i < bytes.length; i += 32768) chunks.push(String.fromCharCode(...bytes.subarray(i, i + 32768)));
    return {id, name:file.name?.trim().slice(0, 240) || '오디오 클립', ...description,
      origin:'user-import', license:'User-provided', data:root.btoa(chunks.join(''))};
  }

  async function readProject(file) {
    requireValue(file && integer(file.size, 1, MAX_PROJECT_BYTES), '곡 파일의 한도는 36 MiB입니다.');
    let song;
    try { song = JSON.parse(await file.text()); }
    catch { throw new Error('곡 파일에 올바른 JSON이 필요합니다.'); }
    const checked = compile(song).song;
    for (const asset of checked.assets) await verifyAsset(asset);
    return checked;
  }

  root.FormantSong = Object.freeze({
    VERSION, PPQ, MAX_BARS, MAX_TRACKS, MAX_PROJECT_BYTES, MAX_AUDIO_BYTES,
    create, createRack, createSongMix, createTrackMix, compile, assetFromFile, assetBytes, verifyAsset, readProject,
    addTake, checkTakeRange, selectTake, referencedAssetIds,
    checkClipPlacement, placeClip,
    automationTargets, gainAt, quantizeNotes, trimAudioClip, splitClip, repeatClip, resizeClip, setClipFades,
  });
})(typeof window === 'undefined' ? globalThis : window);
