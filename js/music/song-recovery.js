/* A browser-local checkpoint and its undo branches, committed together. */
(function (root) {
  'use strict';
  const DATABASE = 'formant-song-recovery';
  const ACTIVE = 'active';
  const MAX_EDITS = 20;
  const MAX_BYTES = 96 * 1024 ** 2;
  const HASH = /^[0-9a-f]{64}$/;
  const encoder = new TextEncoder();
  const packedSongs = new WeakMap();
  let database;

  function problem(name, message) {
    const error = new Error(message);
    error.name = name;
    return error;
  }

  const invalid = () => problem('DataError', '저장된 편곡 복구본의 데이터가 올바르지 않습니다.');
  const bytesOf = value => encoder.encode(JSON.stringify(value)).byteLength;

  function pack(song) {
    let packed = packedSongs.get(song);
    if (!packed) {
      const audio = new Map();
      const snapshot = {...song, assets:song.assets.map(({data, ...asset}) => {
        audio.set(asset.id, data);
        return asset;
      })};
      packed = {snapshot, audio, bytes:bytesOf(snapshot)};
      packedSongs.set(song, packed);
    }
    return packed;
  }

  function prepare({done, current, undone}) {
    const assets = new Map();
    let bytes = 0;
    let remaining = MAX_EDITS;

    function add(song) {
      const entry = pack(song);
      let added = entry.bytes;
      for (const [hash, data] of entry.audio) {
        if (!assets.has(hash)) added += data.length;
        else if (assets.get(hash) !== data) throw invalid();
      }
      if (bytes + added > MAX_BYTES) return null;
      bytes += added;
      for (const [hash, data] of entry.audio) assets.set(hash, data);
      return entry.snapshot;
    }

    function keep(branch) {
      const snapshots = [];
      for (let i = branch.length - 1; i >= 0 && remaining > 0; i--) {
        const entry = add(branch[i]);
        if (!entry) break;
        snapshots.unshift(entry);
        remaining--;
      }
      return snapshots;
    }

    const active = add(current);
    if (!active) throw invalid();
    const past = keep(done), future = keep(undone);
    return {
      state:{done:done.slice(done.length - past.length), current, undone:undone.slice(undone.length - future.length)},
      stored:{done:past, current:active, undone:future},
      assets,
    };
  }

  function open() {
    if (!database) {
      database = new Promise((resolve, reject) => {
        const request = root.indexedDB.open(DATABASE, 1);
        let blocked = false;
        request.onupgradeneeded = () => {
          request.result.createObjectStore('history');
          request.result.createObjectStore('assets');
        };
        request.onsuccess = () => {
          const db = request.result;
          if (blocked) {
            db.close();
            return;
          }
          db.onversionchange = () => { db.close(); database = undefined; };
          db.onclose = () => { database = undefined; };
          resolve(db);
        };
        request.onerror = () => reject(request.error);
        request.onblocked = () => { blocked = true; reject(new Error()); };
      }).catch(() => {
        database = undefined;
        throw problem('NotSupportedError', '브라우저에서 편곡 복구 저장소를 열 수 없습니다.');
      });
    }
    return database;
  }

  async function transact(mode, handle) {
    const db = await open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(['history','assets'], mode, mode === 'readwrite' ? {durability:'strict'} : {});
      const history = tx.objectStore('history');
      let value, failure;
      tx.oncomplete = () => resolve(value);
      tx.onabort = () => reject(failure ?? (tx.error?.name === 'QuotaExceededError'
        ? problem('QuotaExceededError', '브라우저 저장 공간이 부족해 편곡을 자동 저장하지 못했습니다.')
        : problem('AbortError', '브라우저에서 편곡 복구본을 처리하지 못했습니다.')));
      function abort(error) {
        failure = error;
        tx.abort();
      }
      const request = history.get(ACTIVE);
      request.onsuccess = () => {
        try { value = handle(history, tx.objectStore('assets'), request.result, abort); }
        catch (error) { abort(error); }
      };
    });
  }

  function checkIndex(index) {
    if (index?.version !== 1 || typeof index.token !== 'string' || !/^\d{1,10}(?:-\d{1,10}){3}$/.test(index.token) ||
        !Array.isArray(index.done) || !Array.isArray(index.undone) || index.done.length + index.undone.length > MAX_EDITS ||
        !Array.isArray(index.assetIds) || index.assetIds.length > (MAX_EDITS + 1) * 32 ||
        index.assetIds.some(hash => typeof hash !== 'string' || !HASH.test(hash))) throw invalid();
    const references = new Set();
    const snapshots = [index.current, ...index.done, ...index.undone];
    for (const song of snapshots) {
      if (!Array.isArray(song?.assets) || song.assets.length > 32) throw invalid();
      for (const asset of song.assets) {
        if (typeof asset?.id !== 'string' || !HASH.test(asset.id) || Object.hasOwn(asset, 'data')) throw invalid();
        references.add(asset.id);
      }
    }
    if (new Set(index.assetIds).size !== references.size || index.assetIds.length !== references.size ||
        index.assetIds.some(hash => !references.has(hash))) throw invalid();
    return snapshots;
  }

  async function read() {
    const model = root.FormantSong;
    const maxAudio = Math.ceil(model.MAX_AUDIO_BYTES / 3) * 4;
    const result = await transact('readonly', (history, assets, index, abort) => {
      if (index === undefined) return null;
      let bytes = checkIndex(index).reduce((total, snapshot) => total + bytesOf(snapshot), 0);
      if (bytes > MAX_BYTES) throw invalid();
      const audio = new Map();
      function readAsset(i) {
        if (i === index.assetIds.length) return;
        const hash = index.assetIds[i];
        const request = assets.get(hash);
        request.onsuccess = () => {
          const data = request.result;
          if (typeof data !== 'string' || data.length > maxAudio || bytes + data.length > MAX_BYTES) {
            abort(invalid());
            return;
          }
          bytes += data.length;
          audio.set(hash, data);
          readAsset(i + 1);
        };
      }
      readAsset(0);
      return {index, audio};
    });
    if (!result) return null;
    const {index, audio} = result;
    const checks = new Map();
    function restore(snapshot) {
      const song = model.compile({...snapshot, assets:snapshot.assets.map(asset => ({...asset, data:audio.get(asset.id)}))}).song;
      for (const asset of song.assets) {
        const reference = checks.get(asset.id);
        if (reference && (reference.mime !== asset.mime || reference.duration !== asset.duration)) throw invalid();
        if (!reference) checks.set(asset.id, asset);
      }
      return song;
    }
    const current = restore(index.current), done = index.done.map(restore), undone = index.undone.map(restore);
    for (const asset of checks.values()) await model.verifyAsset(asset);
    return {token:index.token, current, done, undone};
  }

  async function write(state, expectedToken) {
    const {stored, assets} = prepare(state);
    const token = Array.from(root.crypto.getRandomValues(new Uint32Array(4))).join('-');
    return transact('readwrite', (history, audio, previous) => {
      if (previous !== undefined) checkIndex(previous);
      if ((previous?.token ?? null) !== expectedToken) {
        throw problem('ConflictError', '다른 탭에서 편곡 복구본을 변경했습니다.');
      }
      const previousIds = new Set(previous?.assetIds);
      for (const [hash, data] of assets) {
        if (!previousIds.has(hash)) audio.put(data, hash);
      }
      for (const hash of previousIds) {
        if (!assets.has(hash)) audio.delete(hash);
      }
      history.put({version:1, token, ...stored, assetIds:[...assets.keys()]}, ACTIVE);
      return token;
    });
  }

  root.FormantSongRecovery = Object.freeze({
    bound:history => prepare(history).state,
    create:() => Object.freeze({read, write}),
  });
})(typeof window === 'undefined' ? globalThis : window);
