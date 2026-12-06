/* One audio clock for the song's native clips and independent rack graphs. */
(function (root) {
  'use strict';
  const PCM_LIMIT = 96 * 1024 ** 2;
  const LEAD_SECONDS = .04;
  const NOTE_LEAD_SECONDS = .02;
  const LOOP_LOOKAHEAD_SECONDS = .25;
  const rackAudio = () => root.FormantAudio.rack;
  const hasNoteInput = plan => plan.nodes.some(node => node.moduleId === 'note-input' && plan.activeNodeIds.includes(node.id));

  function segmentPlan(compiled, startTick, endTick, sampleRate, recordTrackId) {
    const toFrame = tick => Math.round(compiled.tickToSeconds(tick) * sampleRate);
    const start = toFrame(startTick), end = toFrame(endTick);
    if (start >= end) throw new Error('재생 구간이 한 샘플보다 짧습니다.');
    const window = {startTick, endTick, start, end, frames:end - start, tracks:[]};
    for (const track of compiled.tracks) {
      const regions = [];
      const notes = [];
      let noteId = 0;
      const usesNotes = track.type === 'rack' && hasNoteInput(track.patchPlan);
      for (const clip of track.clips) {
        const clipStart = toFrame(clip.startTick), clipEnd = toFrame(clip.startTick + clip.lengthTicks);
        const from = Math.max(start, clipStart), until = Math.min(end, clipEnd);
        if (from >= until) continue;
        regions.push({start:from - start, end:until - start, clip});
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
      if (regions.length || track.id === recordTrackId) {
        notes.sort((a,b) => a.frame - b.frame || Number(a.down) - Number(b.down));
        window.tracks.push({track, regions, notes, usesNotes});
      }
    }
    return window;
  }

  async function prepare(session, compiled, recordTrackId) {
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
      if (track.type !== 'rack' || (!track.clips.length && track.id !== recordTrackId)) continue;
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

  function automateTrack(track, window, tempo, songTempo) {
    const original = track.patchPlan;
    const initial = new Map(), events = [];
    const clockIds = original.nodes.filter(node => node.moduleId === 'clock' && node.params.bpm === original.bpm)
      .map(node => node.id);
    for (const nodeId of clockIds) initial.set(nodeId, {bpm:tempo});
    for (const {nodeId, paramId, points} of track.automation ?? []) {
      const previous = points.findLast(point => point.tick <= window.startTick);
      if (previous) initial.set(nodeId, {...initial.get(nodeId), [paramId]:previous.value});
      for (const {tick,value} of points) {
        if (tick > window.startTick && tick < window.endTick) events.push({nodeId,paramId,tick,value});
      }
    }
    for (const {tick,bpm} of songTempo) {
      if (tick <= window.startTick || tick >= window.endTick) continue;
      for (const nodeId of clockIds) events.push({nodeId,paramId:'bpm',tick,value:bpm});
    }
    const plan = {...original, bpm:tempo, nodes:original.nodes.map(node =>
      initial.has(node.id) ? {...node,params:{...node.params,...initial.get(node.id)}} : node)};
    events.sort((a,b) => a.tick - b.tick);
    return {plan, events};
  }

  function clipLevelPoints(compiled, region, window, rate) {
    const {clip} = region;
    if (!clip.gainEnvelope) return null;
    const from = Math.max(window.startTick, clip.startTick), until = Math.min(window.endTick, clip.startTick + clip.lengthTicks);
    // Add the tempo knots so a straight fade in musical ticks remains straight across a tempo change.
    const ticks = new Set([from, until]);
    for (const {tick} of clip.gainEnvelope) {
      const absolute = clip.startTick + tick;
      if (absolute > from && absolute < until) ticks.add(absolute);
    }
    for (const {tick} of compiled.song.tempos) if (tick > from && tick < until) ticks.add(tick);
    const points = new Map();
    for (const tick of [...ticks].sort((a,b) => a - b)) {
      const frame = Math.round(compiled.tickToSeconds(tick) * rate) - window.start;
      points.set(frame, root.FormantSong.gainAt(clip.gainEnvelope, tick - clip.startTick));
    }
    return [...points.entries()];
  }

  function arrange(compiled, session, destination, prepared, window, requestedOrigin, offline) {
    const {native} = session;
    const rate = native.sampleRate;
    const master = native.createGain();
    const level = 1 / Math.max(1, compiled.tracks.filter(track => track.clips.length).length, window.tracks.length);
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
      for (const {source, gain, started} of sources) {
        source.disconnect();
        gain?.disconnect();
        if (started) source.stop();
      }
    }

    try {
      const tempo = compiled.song.tempos.findLast(item => item.tick <= window.startTick).bpm;
      for (const {track, regions, notes, usesNotes} of window.tracks) {
        if (track.type === 'audio') {
          for (const region of regions) {
            const buffer = prepared.buffers.get(region.clip.assetId);
            const sourceOrigin = compiled.tickToSeconds(region.clip.startTick) - (region.clip.offsetSeconds ?? 0);
            const offset = Math.max(0, window.start + region.start - Math.round(sourceOrigin * rate));
            const length = Math.min(region.end - region.start, buffer.length - offset);
            if (length <= 0) continue;
            const source = native.createBufferSource();
            source.buffer = buffer;
            const points = clipLevelPoints(compiled, region, window, rate);
            const gain = points ? native.createGain() : null;
            source.connect(gain ?? master);
            gain?.connect(master);
            sources.push({source,gain,points,start:region.start,offset,length,started:false});
          }
          continue;
        }

        const {plan,events} = automateTrack(track, window, tempo, compiled.song.tempos);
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
        racks.push({trackId:track.id, graph,bus,events,regions,usesNotes});
      }

      // Expensive graph construction finishes before assigning the common sample-clock origin.
      const origin = offline ? requestedOrigin
        : Math.max(requestedOrigin, Math.ceil((native.currentTime + LEAD_SECONDS) * rate));
      const timeAt = frame => (origin + frame) / rate;
      master.gain.setValueAtTime(level, timeAt(0));
      master.gain.setValueAtTime(0, timeAt(window.frames));
      for (const {graph,bus,events,regions,usesNotes} of racks) {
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
        for (const {nodeId,paramId,tick,value} of events) {
          const frame = Math.round(compiled.tickToSeconds(tick) * rate) - window.start;
          if (frame >= 0 && frame < window.frames) graph.setParameter(nodeId, paramId, value, timeAt(frame));
        }
      }
      for (const item of sources) {
        if (item.gain) {
          const [[frame,value],...rest] = item.points;
          item.gain.gain.setValueAtTime(value, timeAt(frame));
          for (const [point,gain] of rest) item.gain.gain.linearRampToValueAtTime(gain, timeAt(point));
        }
        item.source.start(timeAt(item.start), item.offset / rate, item.length / rate);
        item.started = true;
      }
      return {origin, window, end:origin + window.frames, racks, dispose};
    } catch (error) {
      dispose();
      throw error;
    }
  }

  function create({onStateChange} = {}) {
    let status = 'stopped', error = null, tick = 0, lengthTicks = 0, revision = 0;
    let session, meter, current, take, audioTake, disposed = false;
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
      return {state:status, tick, lengthTicks, error, recording:Boolean(take && !take.sealed), recordingAudio:Boolean(audioTake)};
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

    function tickAtFrame({compiled, segment, rate}, frame) {
      const offset = Math.max(0, Math.min(segment.window.frames, frame - segment.origin));
      return Math.round(compiled.secondsToTick((segment.window.start + offset) / rate));
    }

    function sealTake(frame) {
      if (!take || take.sealed) return;
      const {segment, startTick, held, recorded, graph} = take;
      const endTick = tickAtFrame(take, Math.max(frame, take.lastRelease ?? frame));
      const result = [];
      function close(note, endFrame) {
        if (note.frame >= endFrame) return;
        const tick = Math.max(startTick, tickAtFrame(take, note.frame));
        const end = Math.min(endTick, Math.max(tick + 1, tickAtFrame(take, endFrame)));
        if (end > tick) result.push({tick:tick - startTick, durationTicks:end - tick, pitch:note.pitch, velocity:note.velocity});
      }
      for (const note of recorded) close(note, note.release);
      for (const [noteId, note] of held) {
        close(note, Math.min(segment.end, frame));
        if (current && frame < segment.end) {
          const release = Math.max(frame, note.frame + 1);
          if (release < segment.end) graph.note(root.FormantTimeline.note(note.pitch, false, 0, noteId), release / take.rate);
        }
      }
      result.sort((a,b) => a.tick - b.tick);
      take.sealed = true;
      take.result = result.length ? {trackId:take.trackId,startTick,lengthTicks:endTick-startTick,notes:result} : null;
    }

    function note(pitch, down, velocity = .8, id = pitch) {
      if (!take || take.sealed || status !== 'playing' || !Number.isInteger(pitch) || pitch < 0 || pitch > 127 ||
          (typeof id !== 'string' && !Number.isSafeInteger(id)) || String(id).length > 72) return false;
      const noteId = 'take:' + id;
      const command = root.FormantTimeline.note(pitch, down, velocity, noteId);
      const {held, recorded, graph, rate, segment, budget} = take;
      const time = Math.max(segment.origin / rate, session.native.currentTime + NOTE_LEAD_SECONDS);
      const frame = Math.ceil(time * rate);
      if (frame >= segment.end) return false;
      const prior = held.get(noteId);
      if (down && velocity > 0) {
        if (prior || held.size >= 128 || held.size + recorded.length >= budget) return false;
        if (!graph.note(command, time)) return false;
        held.set(noteId, {pitch,velocity,frame});
      } else {
        if (!prior || prior.pitch !== pitch || !graph.note(command, time)) return false;
        held.delete(noteId);
        recorded.push({...prior,release:frame});
        take.lastRelease = Math.max(take.lastRelease ?? frame, frame);
      }
      return true;
    }

    function finishNotes() {
      if (!take) return null;
      sealTake(Math.min(take.segment.end, Math.ceil(session.native.currentTime * take.rate)));
      const result = take.result;
      take = null;
      return result;
    }

    function discardAudioTake() {
      if (!audioTake) return;
      const operation = audioTake;
      audioTake = null;
      operation.recorder.dispose();
    }

    async function startAudioTake(trackId) {
      if (audioTake || take) throw new Error('이미 녹음 중입니다.');
      if (!current || status !== 'playing' || current.loop) throw new Error('루프를 끈 뒤 곡을 재생하고 오디오 녹음을 시작하세요.');
      const segment = current.segments[0];
      const rack = segment.racks.find(item => item.trackId === trackId);
      if (!rack) throw new Error('재생 중인 랙 트랙을 선택하세요.');
      const {native,tone} = session;
      const recorder = root.FormantRecorder.attach(native, rack.bus, {
        createWorkletNode:(name, options) => tone.createAudioWorkletNode(name, options),
      });
      const operation = {trackId,segment,rate:native.sampleRate,compiled:current.compiled,recorder};
      audioTake = operation;
      const frameLimit = Math.floor((root.FormantSong.MAX_AUDIO_BYTES - 44) / 4);
      operation.ready = recorder.start({mode:'pcm',format:'pcm16',frameLimit,notBeforeFrame:segment.origin,endFrame:segment.end});
      try {
        await operation.ready;
        if (audioTake !== operation) throw new DOMException('녹음을 취소했습니다.', 'AbortError');
        return change(status, error);
      } catch (failure) {
        if (audioTake === operation) discardAudioTake();
        throw failure;
      }
    }

    async function finishAudioTake() {
      const operation = audioTake;
      if (!operation) throw new Error('저장할 오디오 테이크가 없습니다.');
      if (operation.finishing) throw new Error('오디오 테이크를 저장하는 중입니다.');
      operation.finishing = true;
      try {
        await operation.ready;
        if (audioTake !== operation) throw new DOMException('녹음을 취소했습니다.', 'AbortError');
        const {blob,startFrame,frames,droppedFrames,partial,reason} = await operation.recorder.stop();
        if (droppedFrames > 0 || (partial && reason !== 'limit')) {
          throw new Error('오디오 녹음에 누락된 프레임이 있어 클립에 추가할 수 없습니다.');
        }
        const startTick = Math.min(operation.segment.window.endTick - 1, tickAtFrame(operation, startFrame));
        const endTick = Math.max(startTick + 1, tickAtFrame(operation, startFrame + frames));
        return {blob,startTick,lengthTicks:endTick-startTick,trackId:operation.trackId};
      } finally {
        if (audioTake === operation) {
          discardAudioTake();
          change(status, error);
        }
      }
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
        sealTake(last.end);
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

    function run(compiled, prepared, startTick, loop, next = 'playing', armed = null) {
      const [start, end] = range(compiled, startTick, loop);
      const rate = session.native.sampleRate;
      const window = segmentPlan(compiled, start, end, rate, armed?.trackId);
      const loopWindow = loop && segmentPlan(compiled, loop.startTick, loop.endTick, rate);
      const first = arrange(compiled, session, meter.bus, prepared, window, 0, false);
      release();
      tick = start;
      lengthTicks = compiled.lengthTicks;
      current = {compiled, prepared, loop, loopWindow, segments:[first]};
      if (armed) {
        take = {...armed,compiled,rate,segment:first,startTick:start,
          graph:first.racks.find(rack => rack.trackId === armed.trackId).graph,
          recorded:[],held:new Map(),sealed:false};
      }
      session.tone.on('tick', pump);
      const snapshot = change(next);
      pump();
      return snapshot;
    }

    async function play(song, {startTick = tick, loop = null, recordTrackId} = {}) {
      if (disposed) throw new Error('곡 엔진이 종료되었습니다.');
      const compiled = root.FormantSong.compile(song);
      if (!Number.isFinite(startTick) || startTick < 0) throw new Error('곡의 재생 위치가 올바르지 않습니다.');
      startTick = Math.min(startTick, compiled.lengthTicks);
      let armed = null;
      if (recordTrackId !== undefined) {
        const track = compiled.tracks.find(track => track.id === recordTrackId && track.type === 'rack');
        if (!track || !hasNoteInput(track.patchPlan)) throw new Error('Note Input이 출력에 연결된 랙을 선택하세요.');
        if (loop) throw new Error('노트 녹음 중에는 루프를 끄세요.');
        const budget = 2048 - track.clips.reduce((total, clip) => total + clip.notes.length, 0);
        if (budget < 1 || track.clips.length >= 96) throw new Error('노트를 녹음할 클립이나 이벤트 공간이 부족합니다.');
        startTick = Math.round(startTick);
        armed = {trackId:recordTrackId,budget};
      }
      range(compiled, startTick, loop);
      const request = ++revision;
      take = null;
      discardAudioTake();
      release();
      tick = startTick;
      lengthTicks = compiled.lengthTicks;
      change('loading');
      try {
        const ready = await manager.resume();
        if (revision !== request) return position();
        const prepared = await prepare(ready, compiled, recordTrackId);
        if (revision !== request) return position();
        if (!meter) {
          await rackAudio().prepareMonitor(ready);
          if (revision !== request) return position();
          await manager.openOutput(ready);
          if (revision !== request) return position();
          meter = rackAudio().monitor(ready);
          session = ready;
        }
        return run(compiled, prepared, startTick, loop, 'playing', armed);
      } catch (failure) {
        if (revision !== request) return position();
        release();
        change('error', failure.message);
        throw failure;
      }
    }

    async function pause() {
      if ((take && !take.sealed) || audioTake) throw new Error('일시 정지하기 전에 녹음 테이크를 적용하세요.');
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
      take = null;
      discardAudioTake();
      release();
      tick = 0;
      return change('stopped');
    }

    async function seek(nextTick) {
      if ((take && !take.sealed) || audioTake) throw new Error('탐색하기 전에 녹음 테이크를 적용하세요.');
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

    async function captureRack(song, {trackId,startTick,endTick,sampleRate = 48000}) {
      const compiled = root.FormantSong.compile(song);
      const track = compiled.tracks.find(item => item.id === trackId && item.type === 'rack');
      if (!track || !track.patchPlan.activeNodeIds.length) throw new Error('Audio Out에 연결된 랙을 선택하세요.');
      if (!Number.isSafeInteger(startTick) || !Number.isSafeInteger(endTick) ||
          startTick < 0 || startTick >= endTick || endTick > compiled.lengthTicks) throw new Error('랙 캡처 구간을 확인하세요.');
      const start = compiled.tickToSeconds(startTick), end = compiled.tickToSeconds(endTick);
      const frames = Math.round(end * sampleRate) - Math.round(start * sampleRate);
      if (end - start > 120 || root.FormantWav.estimate(frames, sampleRate, 'pcm16').outputBytes > root.FormantSong.MAX_AUDIO_BYTES) {
        throw new Error('랙 캡처는 120초와 12 MiB 이하 구간을 선택하세요.');
      }
      const overlaps = clip => clip.startTick < endTick && clip.startTick + clip.lengthTicks > startTick;
      const rack = compiled.song.tracks.find(item => item.id === trackId);
      if (hasNoteInput(track.patchPlan)) {
        const hasNotes = rack.clips.some(clip => overlaps(clip) && clip.notes.some(note =>
          note.velocity > 0 && clip.startTick + note.tick < endTick && clip.startTick + note.tick + note.durationTicks > startTick));
        if (!hasNotes) throw new Error('캡처 구간에 랙을 구동하는 노트가 없습니다.');
      } else if (!rack.clips.some(overlaps)) {
        if (rack.clips.length) throw new Error('캡처 구간에 랙 클립이 없습니다.');
        rack.clips.push({id:'capture-source',name:'랙 캡처',startTick,lengthTicks:endTick-startTick,notes:[]});
      }
      return render({...compiled.song, tracks:[rack], assets:[]}, {sampleRate,startTick,endTick});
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
      play, pause, resume, stop, seek, position, render, dispose, note, finishNotes, captureRack, startAudioTake, finishAudioTake,
      measureOutput: () => meter?.measure() ?? {peak:0,rms:0,sampleRate:null},
    });
  }

  root.FormantSongAudio = Object.freeze({create});
})(typeof window !== 'undefined' ? window : globalThis);
