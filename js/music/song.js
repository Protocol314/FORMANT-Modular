/* Portable DAW2 project state. Track patches keep their own versioned graph. */
(function (root) {
  'use strict';

  const VERSION = '1.0.0';
  const PPQ = 480;
  const MAX_BARS = 128;
  const MAX_TRACKS = 8;
  const MAX_CLIPS = 96;
  const MAX_NOTES = 2048;
  const MAX_HELD_NOTES = 128;
  const MAX_AUDIO_BYTES = 12 * 1024 ** 2;
  const MAX_ASSET_BYTES = 24 * 1024 ** 2;
  const MAX_PROJECT_BYTES = 36 * 1024 ** 2;
  const idPattern = /^[A-Za-z0-9][A-Za-z0-9_-]{0,79}$/;
  const hashPattern = /^[0-9a-f]{64}$/;
  const audioTypes = ['audio/wav', 'audio/flac', 'audio/mpeg', 'audio/ogg'];
  const metersAllowed = [2, 4, 8, 16];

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

  function create() {
    return {
      kind:'formant-song', schemaVersion:VERSION, name:'새 곡', bars:32,
      tempos:[{tick:0, bpm:120}], meters:[{bar:1, numerator:4, denominator:4}],
      tracks:[], assets:[],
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

  function copyClip(clip, rack, lengthTicks, assets, seen) {
    const keys = ['id','name','startTick','lengthTicks', rack ? 'notes' : 'assetId'];
    requireValue(fields(clip, keys, rack ? [] : ['offsetSeconds']) && id(clip.id) && name(clip.name) &&
      integer(clip.startTick, 0, lengthTicks - 1) && integer(clip.lengthTicks, 1, lengthTicks - clip.startTick),
    '클립 이름, 시작점, 길이를 확인하세요.');
    requireValue(!seen.has(clip.id), '중복된 클립 ID가 있습니다.');
    seen.add(clip.id);
    if (!rack) {
      const asset = assets.get(clip.assetId);
      const offset = clip.offsetSeconds === undefined ? 0 : clip.offsetSeconds;
      requireValue(asset && number(offset, 0, asset.duration) && offset < asset.duration, '오디오 클립 원본이나 시작 오프셋을 확인하세요.');
      return {...clip};
    }

    requireValue(list(clip.notes, 0, MAX_NOTES), '노트 클립의 노트 수를 확인하세요.');
    const notes = clip.notes.map(note => {
      requireValue(fields(note, ['tick','durationTicks','pitch','velocity']) && integer(note.tick, 0, clip.lengthTicks - 1) &&
        integer(note.durationTicks, 1, clip.lengthTicks - note.tick) && integer(note.pitch, 0, 127) && number(note.velocity, 0, 1),
      '클립 범위 안에서 노트의 위치, 길이, 음정과 벨로시티를 확인하세요.');
      return {...note};
    });
    return {...clip, notes};
  }

  function checkNoteCapacity(clips) {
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

  function compile(song) {
    requireValue(fields(song, ['kind','schemaVersion','name','bars','tempos','meters','tracks','assets']) &&
      song.kind === 'formant-song' && song.schemaVersion === VERSION && name(song.name) && integer(song.bars, 1, MAX_BARS) &&
      list(song.tracks, 0, MAX_TRACKS) && list(song.assets, 0, 32), 'FORMANT 곡 파일의 버전, 이름, 마디 또는 트랙을 확인하세요.');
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
    const trackIds = new Set(), clipIds = new Set(), tracks = [];
    const savedTracks = song.tracks.map(track => {
      const rack = track?.type === 'rack';
      requireValue(fields(track, ['id','name','type','clips', ...(rack ? ['patch'] : [])]) &&
        (rack || track.type === 'audio') && id(track.id) && name(track.name) && list(track.clips, 0, MAX_CLIPS) &&
        !trackIds.has(track.id), '트랙 유형, ID, 이름 또는 클립 수를 확인하세요.');
      trackIds.add(track.id);
      const clips = track.clips.map(clip => copyClip(clip, rack, lengthTicks, assets, clipIds));
      const saved = {id:track.id, name:track.name, type:track.type, clips};
      const playback = {...saved};
      if (rack) {
        const notes = clips.reduce((sum, clip) => sum + clip.notes.length, 0);
        requireValue(notes <= MAX_NOTES, '랙 트랙마다 최대 2,048개 노트를 배치할 수 있습니다.');
        checkNoteCapacity(clips);
        const compiled = root.FormantCore.compilePatch(track.patch);
        requireValue(compiled.valid, track.name + ' 랙의 패치를 확인하세요. ' + compiled.errors[0]);
        saved.patch = compiled.patch;
        playback.patchPlan = compiled.plan;
        if (compiled.plan.performance?.trigger) {
          const {trigger, ...performance} = compiled.plan.performance;
          playback.patchPlan = {...compiled.plan, performance};
        }
      }
      tracks.push(playback);
      return saved;
    });
    const savedSong = {...song, tempos:song.tempos.map(item => ({...item})), meters:song.meters.map(item => ({...item})),
      tracks:savedTracks, assets:[...assets.values()]};
    const metadata = {...savedSong, assets:savedSong.assets.map(asset => ({...asset, data:''}))};
    const metadataBytes = new TextEncoder().encode(JSON.stringify(metadata)).byteLength;
    requireValue(metadataBytes + encodedAudioBytes <= MAX_PROJECT_BYTES, '곡 파일의 한도는 36 MiB입니다.');
    return {
      song:savedSong,
      tracks, barStarts, lengthTicks, duration, tickToSeconds, secondsToTick,
    };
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
    create, createRack, compile, assetFromFile, assetBytes, verifyAsset, readProject,
  });
})(typeof window === 'undefined' ? globalThis : window);
