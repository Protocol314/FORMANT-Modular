/* Browser-local source bytes keyed by SHA-256, with a bounded cache of decoded samples. */
(function (root) {
  'use strict';
  const MAX_FILE = 24 * 1024 * 1024;
  const MAX_SECONDS = 120;
  const CACHE_BYTES = 96 * 1024 * 1024;
  const HASH = /^[0-9a-f]{64}$/i;
  const LIMIT = '샘플은 24 MiB, 120초, 모노 또는 스테레오, 8–96 kHz 이내여야 합니다.';
  const FORMAT = '지원하는 오디오 파일을 선택하세요. WAV, FLAC, MP3 또는 Ogg가 필요합니다.';
  const known = new Map(), decoded = new Map(), missing = new Set(), loading = new Map();
  const generations = new Map(), listeners = new Set();
  let database, used = 0;

  function supported() {
    return Boolean(root.indexedDB && root.crypto?.subtle && (root.OfflineAudioContext || root.webkitOfflineAudioContext));
  }

  function magic(bytes, offset, marker) {
    if (offset + marker.length > bytes.length) return false;
    for (let i = 0; i < marker.length; i++) if (bytes[offset + i] !== marker.charCodeAt(i)) return false;
    return true;
  }

  function limits(sampleRate, channels, frames, mimeType) {
    if (!Number.isInteger(sampleRate) || sampleRate < 8000 || sampleRate > 96000 || ![1, 2].includes(channels) ||
        !Number.isSafeInteger(frames) || frames <= 0 || frames > sampleRate * MAX_SECONDS) throw new Error(LIMIT);
    return {sampleRate, channels, frames, mimeType};
  }

  function waveHeader(bytes, view) {
    if (!magic(bytes, 8, 'WAVE') || bytes.length < 44) throw new Error(FORMAT);
    const end = view.getUint32(4, true) + 8;
    if (end > bytes.length) throw new Error(FORMAT);
    let sampleRate, channels, alignment, size;
    for (let offset = 12; offset + 8 <= end;) {
      const length = view.getUint32(offset + 4, true), payload = offset + 8;
      if (payload + length > end) throw new Error(FORMAT);
      if (magic(bytes, offset, 'fmt ') && sampleRate === undefined) {
        if (length < 16) throw new Error(FORMAT);
        let format = view.getUint16(payload, true);
        if (format === 0xfffe && length >= 40) format = view.getUint16(payload + 24, true);
        const bits = view.getUint16(payload + 14, true);
        if (!(format === 1 && [8,16,24,32].includes(bits)) && !(format === 3 && [32,64].includes(bits))) throw new Error(FORMAT);
        channels = view.getUint16(payload + 2, true);
        sampleRate = view.getUint32(payload + 4, true);
        alignment = view.getUint16(payload + 12, true);
        if (alignment !== channels * bits / 8) throw new Error(FORMAT);
      } else if (magic(bytes, offset, 'data') && size === undefined) size = length;
      offset = payload + length + (length & 1);
    }
    return limits(sampleRate, channels, size / alignment, 'audio/wav');
  }

  function flacHeader(bytes, view) {
    if (bytes.length < 42 || (view.getUint32(4) & 0x7fffffff) !== 34) throw new Error(FORMAT);
    const info = view.getUint32(18);
    return limits(info >>> 12, 1 + ((info >>> 9) & 7), (info & 15) * 0x100000000 + view.getUint32(22), 'audio/flac');
  }

  function mp3Header(bytes) {
    const rateTable = [44100, 48000, 32000];
    const v1Bitrates = [0,32,40,48,56,64,80,96,112,128,160,192,224,256,320];
    const v2Bitrates = [0,8,16,24,32,40,48,56,64,80,96,112,128,144,160];
    let offset = 0, sampleRate, channels, frames = 0;
    if (magic(bytes, 0, 'ID3') && bytes.length >= 10) {
      const size = bytes.subarray(6, 10);
      if (size.some(byte => byte > 127)) throw new Error(FORMAT);
      offset = 10 + size.reduce((length, byte) => length * 128 + byte, 0);
      if (bytes[3] === 4 && (bytes[5] & 16)) offset += 10;
    }
    while (offset + 4 <= bytes.length) {
      if (offset + 128 === bytes.length && magic(bytes, offset, 'TAG')) break;
      const [a,b,c,d] = bytes.subarray(offset, offset + 4);
      const version = (b >>> 3) & 3, rate = rateTable[(c >>> 2) & 3];
      if (a !== 0xff || (b & 0xe0) !== 0xe0 || version === 1 || ((b >>> 1) & 3) !== 1 || !rate) throw new Error(FORMAT);
      const frameRate = rate / (version === 3 ? 1 : version === 2 ? 2 : 4);
      const count = (d >>> 6) === 3 ? 1 : 2;
      const bitrate = (version === 3 ? v1Bitrates : v2Bitrates)[c >>> 4];
      const frameBytes = Math.floor((version === 3 ? 144000 : 72000) * bitrate / frameRate) + ((c >>> 1) & 1);
      if (!bitrate || frameBytes < 4 || frameBytes + offset > bytes.length) throw new Error(FORMAT);
      sampleRate ??= frameRate;
      channels ??= count;
      if (frameRate !== sampleRate || count !== channels) throw new Error(FORMAT);
      frames += version === 3 ? 1152 : 576;
      if (frames > sampleRate * MAX_SECONDS) throw new Error(LIMIT);
      offset += frameBytes;
    }
    return limits(sampleRate, channels, frames, 'audio/mpeg');
  }

  function oggHeader(bytes, view) {
    let offset = 0, sampleRate, channels, serial, granule = 0, skip = 0, end = false;
    while (offset + 27 <= bytes.length) {
      const pageEnd = offset + 27 + bytes[offset + 26];
      if (!magic(bytes, offset, 'OggS') || bytes[offset + 4] !== 0 || pageEnd > bytes.length) throw new Error(FORMAT);
      let size = 0;
      for (let i = offset + 27; i < pageEnd; i++) size += bytes[i];
      if (pageEnd + size > bytes.length) throw new Error(FORMAT);
      const pageSerial = view.getUint32(offset + 14, true);
      if (offset === 0) {
        serial = pageSerial;
        if (size >= 19 && magic(bytes, pageEnd, 'OpusHead')) {
          channels = bytes[pageEnd + 9];
          sampleRate = 48000;
          skip = view.getUint16(pageEnd + 10, true);
        } else if (size >= 30 && bytes[pageEnd] === 1 && magic(bytes, pageEnd + 1, 'vorbis')) {
          channels = bytes[pageEnd + 11];
          sampleRate = view.getUint32(pageEnd + 12, true);
        } else throw new Error(FORMAT);
      }
      if (pageSerial !== serial || end) throw new Error(FORMAT);
      const high = view.getUint32(offset + 10, true), low = view.getUint32(offset + 6, true);
      if (high !== 0xffffffff || low !== 0xffffffff) {
        const position = high * 0x100000000 + low;
        if (position < granule) throw new Error(FORMAT);
        granule = position;
      }
      end = Boolean(bytes[offset + 5] & 4);
      offset = pageEnd + size;
    }
    if (!end || offset !== bytes.length) throw new Error(FORMAT);
    return limits(sampleRate, channels, granule - skip, 'audio/ogg');
  }

  function audioHeader(buffer) {
    if (buffer.byteLength < 4 || buffer.byteLength > MAX_FILE) throw new Error(LIMIT);
    const bytes = new Uint8Array(buffer), view = new DataView(buffer);
    if (magic(bytes, 0, 'RIFF')) return waveHeader(bytes, view);
    if (magic(bytes, 0, 'fLaC')) return flacHeader(bytes, view);
    if (magic(bytes, 0, 'OggS')) return oggHeader(bytes, view);
    if (magic(bytes, 0, 'ID3') || (bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0)) return mp3Header(bytes);
    throw new Error(FORMAT);
  }

  async function hashBytes(bytes) {
    const digest = new Uint8Array(await root.crypto.subtle.digest('SHA-256', bytes));
    return Array.from(digest, byte => byte.toString(16).padStart(2, '0')).join('');
  }

  async function decode(bytes, header) {
    const Context = root.OfflineAudioContext || root.webkitOfflineAudioContext;
    let buffer;
    try { buffer = await new Context(1, 1, header.sampleRate).decodeAudioData(bytes); }
    catch { throw new Error('이 브라우저가 파일의 오디오를 디코딩하지 못했습니다. 다른 클립을 선택하세요.'); }
    limits(buffer.sampleRate, buffer.numberOfChannels, buffer.length, header.mimeType);
    if (buffer.sampleRate !== header.sampleRate || buffer.numberOfChannels !== header.channels) throw new Error(FORMAT);
    const channels = Array.from({length:buffer.numberOfChannels}, (_, i) => buffer.getChannelData(i));
    return {channels, sampleRate:buffer.sampleRate, duration:buffer.duration};
  }

  function peaks(channels) {
    const length = channels[0].length, count = Math.min(112, length), result = [];
    for (let bin = 0; bin < count; bin++) {
      const start = Math.floor(bin * length / count), end = Math.floor((bin + 1) * length / count);
      let low = 0, high = 0;
      for (const channel of channels) {
        for (let i = start; i < end; i++) {
          const value = channel[i];
          if (!Number.isFinite(value)) { channel[i] = 0; continue; }
          low = Math.min(low, value);
          high = Math.max(high, value);
        }
      }
      result.push([Math.max(-1, low), Math.min(1, high)]);
    }
    return result;
  }

  function openDatabase() {
    if (!supported()) return Promise.reject(new Error('샘플 보관함을 사용할 수 없습니다. localhost 또는 HTTPS에서 열어 주세요.'));
    if (!database) database = new Promise((resolve, reject) => {
      const request = root.indexedDB.open('formant-audio-assets', 1);
      request.onupgradeneeded = () => request.result.createObjectStore('assets');
      request.onsuccess = () => {
        const db = request.result;
        db.onversionchange = () => { db.close(); database = undefined; };
        resolve(db);
      };
      request.onerror = () => reject(request.error);
    }).catch(() => { database = undefined; throw new Error('브라우저 샘플 보관함을 열지 못했습니다.'); });
    return database;
  }

  async function transaction(mode, act) {
    const db = await openDatabase();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('assets', mode);
      const request = act(tx.objectStore('assets'));
      tx.oncomplete = () => resolve(request.result);
      tx.onabort = () => reject(new Error('브라우저 샘플 보관함을 변경하지 못했습니다. 저장 공간과 권한을 확인하세요.'));
    });
  }

  function hashOf(asset) {
    return typeof asset?.sha256 === 'string' && HASH.test(asset.sha256) ? asset.sha256.toLowerCase() : null;
  }

  function bump(hash) { generations.set(hash, (generations.get(hash) ?? 0) + 1); }
  function notify() { for (const listener of listeners) listener(); }

  function forgetDecoded(hash) {
    if (!decoded.has(hash)) return;
    used -= decoded.get(hash).size;
    decoded.delete(hash);
  }

  function remember(hash, metadata, audio, waveform) {
    const size = audio.channels.reduce((total, channel) => total + channel.byteLength, 0);
    forgetDecoded(hash);
    while (used + size > CACHE_BYTES) forgetDecoded(decoded.keys().next().value);
    const record = {metadata, channels:audio.channels, sampleRate:audio.sampleRate};
    decoded.set(hash, {record, size});
    used += size;
    const isNew = !known.has(hash);
    known.set(hash, {metadata, waveform});
    missing.delete(hash);
    if (isNew) notify();
    return record;
  }

  function current(hash) {
    const entry = decoded.get(hash);
    if (!entry) return null;
    decoded.delete(hash);
    decoded.set(hash, entry);
    return entry.record;
  }

  async function restore(hash) {
    const generation = generations.get(hash) ?? 0;
    const stored = await transaction('readonly', store => store.get(hash));
    if (stored?.blob?.size > 0 && stored.blob.size <= MAX_FILE) {
      const bytes = await stored.blob.arrayBuffer();
      try {
        const header = audioHeader(bytes);
        if ((await hashBytes(bytes)) === hash) {
          const audio = await decode(bytes, header);
          if ((generations.get(hash) ?? 0) !== generation) return current(hash);
          const metadata = {...stored.metadata, sha256:hash, storageKey:hash, mimeType:header.mimeType,
            sampleRate:audio.sampleRate, channels:audio.channels.length, duration:audio.duration};
          return remember(hash, metadata, audio, peaks(audio.channels));
        }
      } catch { /* Keep the patch reference available for re-linking. */ }
    }
    if ((generations.get(hash) ?? 0) !== generation) return current(hash);
    missing.add(hash);
    if (known.delete(hash)) notify();
    return null;
  }

  async function load(asset) {
    const hash = hashOf(asset);
    if (!hash || !supported() || missing.has(hash)) return null;
    let record = current(hash);
    if (!record) {
      if (!loading.has(hash)) loading.set(hash, restore(hash).finally(() => loading.delete(hash)));
      record = await loading.get(hash);
    }
    if (!record) return null;
    const {rootNote} = asset;
    const metadata = {...record.metadata};
    if (Number.isFinite(rootNote) && rootNote >= 0 && rootNote <= 127) metadata.rootNote = rootNote;
    return {...record, metadata};
  }

  async function hydrate(assets) {
    for (const entry of assets) {
      if (!known.has(hashOf(entry))) await load(entry);
    }
  }

  function shortText(value, fallback) {
    return typeof value === 'string' && value.trim() ? value.trim().slice(0, 240) : fallback;
  }

  async function ingest(file, {expectedHash = null, origin, license, rootNote = 60, isCurrent = () => true} = {}) {
    if (!supported()) throw new Error('샘플 보관함을 사용할 수 없습니다. localhost 또는 HTTPS에서 열어 주세요.');
    if (!file || !Number.isSafeInteger(file.size) || file.size <= 0 || file.size > MAX_FILE) throw new Error(LIMIT);
    if (!Number.isFinite(rootNote) || rootNote < 0 || rootNote > 127) throw new Error('기준 음은 MIDI 0–127 범위입니다.');
    if (expectedHash !== null && !HASH.test(expectedHash)) throw new Error('저장된 샘플 해시를 확인하세요.');
    const bytes = await file.arrayBuffer();
    const header = audioHeader(bytes);
    const sha256 = await hashBytes(bytes);
    if (expectedHash && expectedHash.toLowerCase() !== sha256) throw new Error('선택한 파일의 SHA-256이 일치하지 않습니다. 원본 파일을 골라 주세요.');
    const audio = await decode(bytes, header);
    if (!isCurrent()) throw new Error('패치가 바뀌었습니다. 파일을 다시 선택하세요.');
    const metadata = {name:shortText(file.name, 'Sample'), sha256, storageKey:sha256,
      origin:shortText(origin, 'user-import'), license:shortText(license, 'User-provided; verify permission before redistribution'),
      mimeType:header.mimeType, sampleRate:audio.sampleRate, channels:audio.channels.length, duration:audio.duration, rootNote};
    const waveform = peaks(audio.channels);
    await transaction('readwrite', store => store.put({metadata, blob:file}, sha256));
    bump(sha256);
    remember(sha256, metadata, audio, waveform);
    return {...metadata};
  }

  async function remove(asset) {
    const hash = hashOf(asset);
    if (!hash) return false;
    await transaction('readwrite', store => store.delete(hash));
    bump(hash);
    forgetDecoded(hash);
    missing.add(hash);
    if (known.delete(hash)) notify();
    return true;
  }

  root.FormantAssets = Object.freeze({supported, available:asset => known.has(hashOf(asset)),
    inspect:asset => known.get(hashOf(asset)) ?? null, load, hydrate, ingest, remove, audioHeader, hashBytes,
    subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener); }});
})(window);
