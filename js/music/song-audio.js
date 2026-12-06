/* One audio clock for the song's native clips and independent rack graphs. */
(function (root) {
  'use strict';
  const PCM_LIMIT = 96 * 1024 ** 2;
  const LEAD_SECONDS = .04;
  const LOOP_LOOKAHEAD_SECONDS = .25;
  const rackAudio = () => root.FormantAudio.rack;

  function segmentPlan(compiled, startTick, endTick, sampleRate) {
    const toFrame = tick => Math.round(compiled.tickToSeconds(tick) * sampleRate);
    const start = toFrame(startTick), end = toFrame(endTick);
    if (start >= end) throw new Error('재생 구간이 한 샘플보다 짧습니다.');
    const window = {startTick, start, end, frames:end - start, tracks:[]};
    for (const track of compiled.tracks) {
      const regions = [];
      const notes = [];
      let noteId = 0;
      const usesNotes = track.patchPlan?.nodes.some(node =>
        node.moduleId === 'note-input' && track.patchPlan.activeNodeIds.includes(node.id));
      for (const clip of track.clips) {
        const clipStart = toFrame(clip.startTick), clipEnd = toFrame(clip.startTick + clip.lengthTicks);
        const from = Math.max(start, clipStart), until = Math.min(end, clipEnd);
        if (from >= until) continue;
        regions.push({start:from - start, end:until - start, offset:from - clipStart, clip});
        if (!usesNotes) continue;
        for (const note of clip.notes) {
          const onset = Math.max(from, toFrame(clip.startTick + note.tick));
          const release = Math.min(until, toFrame(clip.startTick + note.tick + note.durationTicks));
          if (onset >= release) continue;
          notes.push({type:'note', frame:onset - start, pitch:note.pitch, velocity:note.velocity, down:true, noteId});
          notes.push({type:'note', frame:release - start, pitch:note.pitch, velocity:0, down:false, noteId});
          noteId++;
        }
      }
      if (regions.length) {
        notes.sort((a,b) => a.frame - b.frame || Number(a.down) - Number(b.down));
        window.tracks.push({track, regions, notes, usesNotes});
      }
    }
    return window;
  }

  async function prepare(session, compiled) {
    const {native} = session;
    const racks = new Map(), buffers = new Map();
    const used = new Set(compiled.tracks.flatMap(track =>
      track.type === 'audio' ? track.clips.map(clip => clip.assetId) : []));
    let bytes = 0;
    function reserve(additional) {
      bytes += additional;
      if (bytes > PCM_LIMIT) throw new Error('곡의 샘플 PCM이 96 MiB 메모리 한도를 초과합니다.');
    }
    for (const track of compiled.tracks) {
      if (track.type !== 'rack' || !track.clips.length) continue;
      const loaded = await rackAudio().prepare(track.patchPlan, session);
      reserve(loaded.bytes);
      racks.set(track.id, loaded.assets);
    }
    for (const asset of compiled.song.assets) {
      if (!used.has(asset.id)) continue;
      const data = await root.FormantSong.verifyAsset(asset);
      let buffer;
      try { buffer = await native.decodeAudioData(data); }
      catch { throw new Error(asset.name + ' 오디오를 디코딩할 수 없습니다.'); }
      if (buffer.numberOfChannels < 1 || buffer.numberOfChannels > 2 ||
          Math.abs(buffer.duration - asset.duration) > .05 || buffer.duration > 120.05) {
        throw new Error(asset.name + ' 파일의 채널 또는 길이가 저장된 값과 다릅니다.');
      }
      reserve(buffer.length * buffer.numberOfChannels * Float32Array.BYTES_PER_ELEMENT);
      for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
        const samples = buffer.getChannelData(channel);
        for (let i = 0; i < samples.length; i++) if (!Number.isFinite(samples[i])) samples[i] = 0;
      }
      buffers.set(asset.id, buffer);
    }
    return {racks, buffers, bytes};
  }

  function arrange(compiled, session, destination, prepared, window, requestedOrigin, offline) {
    const {native} = session;
    const rate = native.sampleRate;
    const master = native.createGain();
    const level = 1 / Math.max(1, compiled.tracks.filter(track => track.clips.length).length);
    master.gain.value = 0;
    master.connect(destination);
    const racks = [], sources = [];
    let disposed = false;

    function dispose() {
      if (disposed) return;
      disposed = true;
      master.disconnect();
      for (const {graph, bus} of racks) {
        graph.dispose();
        bus.disconnect();
      }
      for (const {source, started} of sources) {
        source.disconnect();
        if (started) source.stop();
      }
    }

    try {
      const tempo = compiled.song.tempos.findLast(item => item.tick <= window.startTick).bpm;
      for (const {track, regions, notes, usesNotes} of window.tracks) {
        if (track.type === 'audio') {
          for (const region of regions) {
            const buffer = prepared.buffers.get(region.clip.assetId);
            const offset = Math.round((region.clip.offsetSeconds ?? 0) * rate) + region.offset;
            const length = Math.min(region.end - region.start, buffer.length - offset);
            if (length <= 0) continue;
            const source = native.createBufferSource();
            source.buffer = buffer;
            source.connect(master);
            sources.push({source, start:region.start, offset, length, started:false});
          }
          continue;
        }

        const original = track.patchPlan;
        const followsSong = original.nodes.filter(node => node.moduleId === 'clock' && node.params.bpm === original.bpm);
        const clockIds = new Set(followsSong.map(node => node.id));
        const plan = {
          ...original, bpm:tempo,
          nodes:original.nodes.map(node =>
            clockIds.has(node.id) ? {...node, params:{...node.params,bpm:tempo}} : node)
        };
        const bus = native.createGain();
        bus.connect(master);
        bus.gain.value = usesNotes ? 1 : 0;
        let graph;
        try {
          graph = rackAudio().build(plan, session, bus, {offline, notes, assets:prepared.racks.get(track.id)});
        } catch (error) {
          bus.disconnect();
          throw error;
        }
        racks.push({graph,bus,clockIds,regions,usesNotes});
      }

      // Expensive graph construction finishes before assigning the common sample-clock origin.
      const origin = offline ? requestedOrigin
        : Math.max(requestedOrigin, Math.ceil((native.currentTime + LEAD_SECONDS) * rate));
      const timeAt = frame => (origin + frame) / rate;
      master.gain.setValueAtTime(level, timeAt(0));
      master.gain.setValueAtTime(0, timeAt(window.frames));
      const tempoEdits = compiled.song.tempos.map(point => ({
        bpm:point.bpm, frame:Math.round(compiled.tickToSeconds(point.tick) * rate) - window.start
      })).filter(point => point.frame > 0 && point.frame < window.frames);

      for (const {graph,bus,clockIds,regions,usesNotes} of racks) {
        if (!usesNotes) {
          const ordered = regions.slice().sort((a,b) => a.start - b.start);
          let from = ordered[0].start, end = ordered[0].end;
          function queueRegion() {
            bus.gain.setValueAtTime(1, timeAt(from));
            bus.gain.setValueAtTime(0, timeAt(end));
          }
          for (const region of ordered.slice(1)) {
            if (region.start <= end) { end = Math.max(end, region.end); continue; }
            queueRegion();
            from = region.start;
            end = region.end;
          }
          queueRegion();
        }
        graph.start(timeAt(0));
        for (const {bpm,frame} of tempoEdits) {
          for (const id of clockIds) graph.setParameter(id, 'bpm', bpm, timeAt(frame));
        }
      }
      for (const item of sources) {
        item.source.start(timeAt(item.start), item.offset / rate, item.length / rate);
        item.started = true;
      }
      return {origin, window, end:origin + window.frames, dispose};
    } catch (error) {
      dispose();
      throw error;
    }
  }

  function create({onStateChange} = {}) {
    let status = 'stopped', error = null, tick = 0, lengthTicks = 0, revision = 0;
    let session, meter, current, disposed = false;
    const manager = root.FormantAudioContexts.create(() => {});

    function position() {
      if (current) {
        const frame = Math.floor(session.native.currentTime * session.native.sampleRate);
        const segment = current.segments.findLast(part => part.origin <= frame) ?? current.segments[0];
        if (segment) {
          const offset = Math.max(0, Math.min(segment.window.frames, frame - segment.origin));
          tick = Math.max(segment.window.startTick,
            current.compiled.secondsToTick((segment.window.start + offset) / session.native.sampleRate));
        }
      }
      return {state:status, tick, lengthTicks, error};
    }

    function change(next, message = null) {
      status = next;
      error = message;
      const snapshot = position();
      onStateChange?.(snapshot);
      return snapshot;
    }

    function release() {
      if (!current) return;
      session.tone.off('tick', pump);
      for (const segment of current.segments) segment.dispose();
      current = null;
      meter?.clear();
    }

    function pump() {
      if (status !== 'playing' || session.native.state !== 'running') return;
      const rate = session.native.sampleRate;
      const frame = Math.floor(session.native.currentTime * rate);
      const segments = current.segments;
      position();
      while (segments.length > 1 && segments[0].end <= frame) segments.shift().dispose();
      const last = segments.at(-1);
      if (!current.loop) {
        if (last.end > frame) return;
        release();
        tick = lengthTicks;
        change('ended');
        return;
      }
      if (segments.length === 1 && last.end <= frame + rate * LOOP_LOOKAHEAD_SECONDS) {
        try {
          // Queues work ahead of the deadline; the audio clock fixes all cycle boundaries.
          segments.push(arrange(current.compiled, session, meter.bus, current.prepared, current.loopWindow, last.end, false));
        } catch (failure) {
          release();
          change('error', failure.message);
        }
      }
    }

    function range(compiled, startTick, loop) {
      if (!Number.isFinite(startTick) || startTick < 0 || startTick > compiled.lengthTicks) {
        throw new Error('곡의 재생 위치가 올바르지 않습니다.');
      }
      if (!loop) return [startTick === compiled.lengthTicks ? 0 : startTick, compiled.lengthTicks];
      if (!Number.isSafeInteger(loop.startTick) || !Number.isSafeInteger(loop.endTick) ||
          loop.startTick < 0 || loop.endTick > compiled.lengthTicks || loop.startTick >= loop.endTick) {
        throw new Error('루프의 시작과 끝 위치를 확인하세요.');
      }
      return [startTick >= loop.startTick && startTick < loop.endTick ? startTick : loop.startTick, loop.endTick];
    }

    function run(compiled, prepared, startTick, loop, next = 'playing') {
      const [start, end] = range(compiled, startTick, loop);
      const rate = session.native.sampleRate;
      const window = segmentPlan(compiled, start, end, rate);
      const loopWindow = loop && segmentPlan(compiled, loop.startTick, loop.endTick, rate);
      const first = arrange(compiled, session, meter.bus, prepared, window, 0, false);
      release();
      tick = start;
      lengthTicks = compiled.lengthTicks;
      current = {compiled, prepared, loop, loopWindow, segments:[first]};
      session.tone.on('tick', pump);
      const snapshot = change(next);
      pump();
      return snapshot;
    }

    async function play(song, {startTick = tick, loop = null} = {}) {
      if (disposed) throw new Error('곡 엔진이 종료되었습니다.');
      const compiled = root.FormantSong.compile(song);
      if (!Number.isFinite(startTick)) throw new Error('곡의 재생 위치가 올바르지 않습니다.');
      startTick = Math.min(startTick, compiled.lengthTicks);
      range(compiled, startTick, loop);
      const request = ++revision;
      release();
      tick = startTick;
      lengthTicks = compiled.lengthTicks;
      change('loading');
      try {
        const ready = await manager.resume();
        if (revision !== request) return position();
        const prepared = await prepare(ready, compiled);
        if (revision !== request) return position();
        if (!meter) {
          await rackAudio().prepareMonitor(ready);
          if (revision !== request) return position();
          await manager.openOutput(ready);
          if (revision !== request) return position();
          meter = rackAudio().monitor(ready);
          session = ready;
        }
        return run(compiled, prepared, startTick, loop);
      } catch (failure) {
        if (revision !== request) return position();
        release();
        change('error', failure.message);
        throw failure;
      }
    }

    async function pause() {
      if (status !== 'playing') return position();
      const request = ++revision;
      await manager.suspend();
      return request === revision && current ? change('paused') : position();
    }

    async function resume() {
      if (status !== 'paused') return position();
      const request = ++revision;
      await manager.resume();
      if (request !== revision || !current) return position();
      const snapshot = change('playing');
      pump();
      return snapshot;
    }

    function stop() {
      revision++;
      release();
      tick = 0;
      return change('stopped');
    }

    async function seek(nextTick) {
      if (!Number.isFinite(nextTick) || nextTick < 0) throw new Error('곡의 재생 위치가 올바르지 않습니다.');
      const target = Math.min(nextTick, lengthTicks || nextTick);
      if (current && ['playing','paused'].includes(status)) {
        if (!current.loop && target === lengthTicks) {
          release();
          tick = target;
          return change('ended');
        }
        return run(current.compiled, current.prepared, target, current.loop, status);
      }
      if (status === 'loading') stop();
      tick = target;
      return change('stopped');
    }

    async function render(song, {sampleRate = 48000, startTick = 0, endTick} = {}) {
      if (disposed) throw new Error('곡 엔진이 종료되었습니다.');
      const compiled = root.FormantSong.compile(song);
      endTick ??= compiled.lengthTicks;
      if (!Number.isFinite(startTick) || !Number.isFinite(endTick) ||
          startTick < 0 || startTick >= endTick || endTick > compiled.lengthTicks) {
        throw new Error('곡의 렌더 구간을 확인하세요.');
      }
      const compositionSeconds = compiled.tickToSeconds(endTick) - compiled.tickToSeconds(startTick);
      const budget = root.FormantOffline.settings({compositionSeconds, sampleRate, format:'float32'});
      const window = segmentPlan(compiled, startTick, endTick, sampleRate);
      const offline = root.FormantAudioContexts.offline(window.frames, sampleRate, true);
      let segment;
      try {
        const assets = await prepare(offline, compiled);
        if (budget.workingBytes + 2 * assets.bytes > root.FormantWav.maxWorkingBytes) {
          throw new Error('곡의 작업 메모리 한도를 초과합니다. 샘플 레이트나 렌더 구간을 줄이세요.');
        }
        segment = arrange(compiled, offline, offline.native.destination, assets, window, 0, true);
        return (await offline.tone.render(false)).get();
      } finally {
        try { segment?.dispose(); }
        finally { offline.tone.dispose(); }
      }
    }

    async function dispose() {
      if (disposed) return;
      disposed = true;
      stop();
      meter?.dispose();
      meter = null;
      await manager.dispose();
      session = null;
    }

    return Object.freeze({
      play, pause, resume, stop, seek, position, render, dispose,
      measureOutput: () => meter?.measure() ?? {peak:0,rms:0,sampleRate:null},
    });
  }

  root.FormantSongAudio = Object.freeze({create});
})(typeof window !== 'undefined' ? window : globalThis);
