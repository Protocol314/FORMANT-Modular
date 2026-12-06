/* One audio clock for the song's native clips and independent rack graphs. */
(function (root) {
  'use strict';
  const PCM_LIMIT = 96 * 1024 ** 2;
  const LEAD_SECONDS = .04;
  const NOTE_LEAD_SECONDS = .02;
  const NOTE_LIMIT = 2048;
  const LOOP_LOOKAHEAD_SECONDS = .25;
  const REPLAN_LEAD_SECONDS = .01;
  const EDIT_FADE_SECONDS = .005;
  const RECORD_LEAD_SECONDS = .1;
  const abortRecording = () => new DOMException('녹음을 취소했습니다.', 'AbortError');
  const rackAudio = () => root.FormantAudio.rack;
  const hasNoteInput = plan => plan.nodes.some(node => node.moduleId === 'note-input' && plan.activeNodeIds.includes(node.id));
  const dbToGain = db => 10 ** (db / 20);
  const silentLevel = Object.freeze({left:0, right:0, peak:0, over:false});

  function activeTakes(track, recordTrackId) {
    if (track.id === recordTrackId) return [];
    return (track.takeGroups ?? []).flatMap(group => {
      const take = group.takes.find(item => item.id === group.activeTakeId);
      return take ? [{...take,startTick:group.startTick,lengthTicks:group.lengthTicks}] : [];
    });
  }

  function trackLatency(compiled, sampleRate, recordTrackId) {
    let maxFrames = 0;
    const tracks = compiled.tracks.map(track => {
      const declared = Math.round(track.mix.latencyMs * sampleRate / 1000);
      const insert = track.mix.limiter ? rackAudio().limiterLatencyFrames(sampleRate) : 0;
      const latencyFrames = declared + insert;
      if (track.clips.length || track.id === recordTrackId || activeTakes(track).length) {
        maxFrames = Math.max(maxFrames, latencyFrames);
      }
      return {id:track.id, latencyFrames};
    });
    for (const track of tracks) track.compensationFrames = Math.max(0, maxFrames - track.latencyFrames);
    return {sampleRate, maxFrames, tracks};
  }

  function compiledLatencyInfo(compiled, sampleRate = 48000) {
    if (!Number.isInteger(sampleRate) || sampleRate < 8000 || sampleRate > 192000) {
      throw new Error('지연 보상 샘플 레이트가 올바르지 않습니다.');
    }
    return trackLatency(compiled, sampleRate);
  }

  function createMixer(compiled, session, destination, latency, offline, output = 'master') {
    const {native} = session;
    const {mix} = compiled.song;
    const nodes = [], worklets = [], channels = new Map();
    let effect, wet, levels, usedReturn = false;

    function gain(stereo = false) {
      const node = native.createGain();
      if (stereo) {
        node.channelCount = 2;
        node.channelCountMode = 'explicit';
      }
      nodes.push(node);
      return node;
    }

    const master = gain(true);
    function dispose() {
      for (const node of nodes) node.disconnect();
      for (const node of worklets) node.port.close();
      effect?.dispose();
    }

    function set(param, value, time) {
      if (time === undefined) param.value = value;
      else {
        param.cancelScheduledValues(time);
        param.setTargetAtTime(value, time, .004);
      }
    }

    function update(next, time) {
      const anySolo = next.tracks.some(track => track.mix.solo);
      set(master.gain, dbToGain(next.song.mix.masterDb), time);
      if (wet) set(wet.gain, dbToGain(next.song.mix.returnA.gainDb), time);
      for (const track of next.tracks) {
        const channel = channels.get(track.id);
        if (!channel) continue;
        const {gainDb, pan, mute, solo, sendA} = track.mix;
        const audible = !mute && (!anySolo || solo);
        set(channel.fader.gain, audible ? dbToGain(gainDb) : 0, time);
        set(channel.panner.pan, pan, time);
        if (channel.send) {
          set(channel.send.gain, sendA, time);
          usedReturn ||= audible && sendA > 0;
        }
      }
    }

    function tapLevels() {
      const sources = [master, wet, ...Array.from(channels.values(), channel => channel.fader)];
      const tap = session.tone.createAudioWorkletNode('formant-mixer-meter', {
        numberOfInputs:sources.length, numberOfOutputs:1, outputChannelCount:[1],
        channelCount:2, channelCountMode:'explicit', channelInterpretation:'discrete',
        processorOptions:{busCount:sources.length},
      });
      nodes.push(tap);
      worklets.push(tap);
      tap.port.onmessage = ({data}) => { levels = data; };
      for (const [index, source] of sources.entries()) source?.connect(tap, 0, index);
      tap.connect(native.destination);
    }

    function level(bus) {
      if (!levels) return silentLevel;
      const left = levels[bus * 3], right = levels[bus * 3 + 1];
      return {left,right,peak:Math.max(left, right),over:Boolean(levels[bus * 3 + 2])};
    }

    function measure() {
      return {master:level(0),returnA:level(1),
        tracks:Array.from(channels.keys(), (id, index) => ({id, ...level(index + 2)}))};
    }

    try {
      master.connect(destination);
      let sendBus;
      if (mix.returnA.enabled && (output === 'master' || output === 'returnA')) {
        sendBus = gain(true);
        wet = gain(true);
        effect = root.FormantSourceEffects.reverb({id:'song-return-a',
          params:{wet:1, preDelay:0, decay:mix.returnA.decaySeconds}}, {native, seed:1, offline});
        sendBus.connect(effect.inputs.in);
        effect.outputs.out.connect(wet).connect(master);
      }
      for (const [index, track] of compiled.tracks.entries()) {
        if (typeof output === 'object' && track.id !== output.trackId) continue;
        const input = gain(true), fader = gain();
        const panner = native.createStereoPanner();
        nodes.push(panner);
        let signal = input;
        const delay = latency.tracks[index].compensationFrames;
        if (track.mix.limiter) {
          const limiter = rackAudio().createLimiter(session);
          worklets.push(limiter);
          nodes.push(limiter);
          signal = signal.connect(limiter);
        }
        if (delay > 0) {
          const compensation = rackAudio().delayTrack(session, delay);
          worklets.push(compensation);
          nodes.push(compensation);
          signal = signal.connect(compensation);
        }
        signal.connect(panner).connect(fader);
        if (output !== 'returnA') fader.connect(master);
        const send = sendBus && gain();
        if (send) fader.connect(send).connect(sendBus);
        channels.set(track.id, {input,fader,panner,send});
      }
      if (!offline) tapLevels();
      update(compiled);
      return {channels, update, dispose, measure,
        tailFrames:() => usedReturn ? Math.round(mix.returnA.decaySeconds * native.sampleRate) : 0};
    } catch (error) {
      dispose();
      throw error;
    }
  }

  function noteEvents(regions, toFrame, startFrame, offset = 0) {
    const notes = [];
    let noteId = 0;
    for (const {start,end,clip} of regions) {
      for (const note of clip.notes) {
        const onset = Math.max(start, toFrame(clip.startTick + note.tick) - startFrame);
        const release = Math.min(end, toFrame(clip.startTick + note.tick + note.durationTicks) - startFrame);
        if (onset >= release) continue;
        notes.push({type:'note', frame:onset - offset, pitch:note.pitch, velocity:note.velocity, down:true, noteId});
        notes.push({type:'note', frame:release - offset, pitch:note.pitch, velocity:0, down:false, noteId});
        noteId++;
      }
    }
    return notes.sort((a,b) => a.frame - b.frame || Number(a.down) - Number(b.down));
  }

  function segmentPlan(compiled, startTick, endTick, sampleRate, {recordTrackId, trackIds, fromSongStart = false} = {}) {
    const toFrame = tick => Math.round(compiled.tickToSeconds(tick) * sampleRate);
    const start = toFrame(startTick), end = toFrame(endTick);
    if (start >= end) throw new Error('재생 구간이 한 샘플보다 짧습니다.');
    const window = {startTick, endTick, start, end, frames:end - start, fromSongStart, tracks:[]};
    function asRegion(clip) {
      const first = Math.max(start, toFrame(clip.startTick));
      const last = Math.min(end, toFrame(clip.startTick + clip.lengthTicks));
      return first < last ? {start:first - start, end:last - start, clip} : null;
    }
    for (const track of compiled.tracks) {
      if (trackIds && !trackIds.has(track.id)) continue;
      const regions = track.clips.map(asRegion).filter(Boolean);
      const takes = activeTakes(track, recordTrackId).map(asRegion).filter(Boolean).sort((a,b) => a.start - b.start);
      const usesNotes = track.type === 'rack' && hasNoteInput(track.patchPlan);
      // A note rack starts with the song even when its first clip lies past the cutoff.
      const playRack = regions.length > 0 || track.id === recordTrackId ||
        (fromSongStart && usesNotes && track.clips.length > 0);
      if (!playRack && !takes.length) continue;
      const notes = usesNotes ? noteEvents(regions, toFrame, start) : [];
      if (usesNotes) for (const take of takes) {
        if (take.clip.type === 'notes') take.notes = noteEvents([take], toFrame, start, take.start);
      }
      window.tracks.push({track, regions, takes, notes, usesNotes, playRack});
    }
    return window;
  }

  async function prepare(session, compiled, recordTrackId) {
    const {native} = session;
    const racks = new Map(), buffers = new Map();
    const used = new Set();
    const neededRacks = [];
    for (const track of compiled.tracks) {
      if (track.type === 'audio') {
        for (const clip of track.clips) used.add(clip.assetId);
        continue;
      }
      const takes = activeTakes(track, recordTrackId);
      for (const take of takes) if (take.type === 'audio') used.add(take.assetId);
      if (track.clips.length || track.id === recordTrackId ||
          (takes.some(take => take.type === 'notes') && hasNoteInput(track.patchPlan))) {
        neededRacks.push(track);
      }
    }
    let bytes = 0;
    function reserve(additional) {
      bytes += additional;
      if (bytes > PCM_LIMIT) throw new Error('곡의 샘플 PCM이 96 MiB 메모리 한도를 초과합니다.');
    }
    for (const track of neededRacks) {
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
    const from = Math.max(window.startTick, clip.startTick);
    const clipEnd = clip.startTick + clip.lengthTicks;
    // A range cutoff shortens the source, but must not change the slope of its original sample-rounded fade.
    const until = window.fromSongStart ? clipEnd : Math.min(window.endTick, clipEnd);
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

  function uncoveredSpans(regions, takes) {
    const spans = [];
    for (const {start,end} of regions.slice().sort((a,b) => a.start - b.start)) {
      const last = spans.at(-1);
      if (last && start <= last.end) last.end = Math.max(last.end, end);
      else spans.push({start,end});
    }
    if (!takes.length) return spans;
    const uncovered = [];
    for (const span of spans) {
      let start = span.start;
      for (const take of takes) {
        if (take.end <= start) continue;
        if (take.start >= span.end) break;
        if (start < take.start) uncovered.push({start,end:take.start});
        start = take.end;
      }
      if (start < span.end) uncovered.push({start,end:span.end});
    }
    return uncovered;
  }

  function arrange(compiled, session, mixer, prepared, window, requestedOrigin, offline,
      {leadFrames = 0, fixedOrigin = false, fadeFrames = 0} = {}) {
    const {native} = session;
    const rate = native.sampleRate;
    const branches = new Map(), retired = [];
    let disposed = false;

    function disposeBranch({output, racks, sources}) {
      output?.disconnect();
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

    function dispose() {
      if (disposed) return;
      disposed = true;
      for (const branch of branches.values()) disposeBranch(branch);
      for (const {branch} of retired) disposeBranch(branch);
      branches.clear();
      retired.length = 0;
    }

    function collect(frame) {
      while (retired.length && retired[0].end <= frame) disposeBranch(retired.shift().branch);
    }

    function replace(replacement, ids, fade = 0) {
      const start = replacement.origin, end = start + fade;
      for (const id of ids) {
        const previous = branches.get(id);
        if (previous && fade) {
          previous.output.gain.setValueAtTime(1, start / rate).linearRampToValueAtTime(0, end / rate);
          retired.push({branch:previous, end});
        } else if (previous) disposeBranch(previous);
        const next = replacement.branches.get(id);
        if (next) branches.set(id, next);
        else branches.delete(id);
      }
      replacement.branches.clear();
    }

    function addAudio(region, input, sources) {
      const buffer = prepared.buffers.get(region.clip.assetId);
      const sourceOrigin = compiled.tickToSeconds(region.clip.startTick) - (region.clip.offsetSeconds ?? 0);
      const offset = Math.max(0, window.start + region.start - Math.round(sourceOrigin * rate));
      const length = Math.min(region.end - region.start, buffer.length - offset);
      if (length <= 0) return;
      const source = native.createBufferSource();
      source.buffer = buffer;
      const points = clipLevelPoints(compiled, region, window, rate);
      const gain = points ? native.createGain() : null;
      source.connect(gain ?? input);
      gain?.connect(input);
      sources.push({source,gain,points,start:region.start,offset,length,started:false});
    }

    function addRack(track, input, racks, range, offset, spans, notes) {
      const tempos = compiled.song.tempos;
      const tempo = tempos.findLast(item => item.tick <= range.startTick).bpm;
      const {plan,events} = automateTrack(track, range, tempo, tempos);
      const bus = native.createGain();
      bus.connect(input);
      bus.gain.value = 0;
      let graph;
      try {
        graph = rackAudio().build(plan, session, bus, {offline, notes, assets:prepared.racks.get(track.id)});
      } catch (error) {
        bus.disconnect();
        throw error;
      }
      racks.push({graph,bus,events,offset,spans});
    }

    try {
      for (const {track, regions, takes, notes, usesNotes, playRack} of window.tracks) {
        const channel = mixer.channels.get(track.id);
        if (!channel) continue;
        const output = offline ? null : native.createGain();
        const input = output ?? channel.input;
        const racks = [], sources = [];
        branches.set(track.id, {output, racks, sources});
        if (output) {
          output.gain.value = fadeFrames ? 0 : 1;
          output.connect(channel.input);
        }
        if (track.type === 'audio') {
          for (const region of regions) addAudio(region, input, sources);
          continue;
        }

        if (playRack) {
          const original = usesNotes || !regions.length ? [{start:0,end:window.frames}] : regions;
          const spans = uncoveredSpans(original, takes);
          // The original graph keeps its state while only its output is gated across the selected take.
          if (spans.length) addRack(track, input, racks, window, 0, spans, notes);
        }
        for (const region of takes) {
          if (region.clip.type === 'audio') addAudio(region, input, sources);
          else if (usesNotes) {
            const {startTick,lengthTicks} = region.clip;
            const range = {startTick:Math.max(window.startTick, startTick),
              endTick:Math.min(window.endTick, startTick + lengthTicks)};
            addRack(track, input, racks, range, region.start, [region], region.notes);
          }
        }
      }

      // Expensive graph construction finishes before assigning the common sample-clock origin.
      if (fixedOrigin && requestedOrigin < Math.ceil((native.currentTime + REPLAN_LEAD_SECONDS) * rate)) {
        dispose();
        return null;
      }
      const origin = offline || fixedOrigin ? requestedOrigin
        : Math.max(requestedOrigin, Math.ceil((native.currentTime + LEAD_SECONDS) * rate) + leadFrames);
      const timeAt = frame => (origin + frame) / rate;
      for (const {output, racks, sources} of branches.values()) {
        if (fadeFrames) output.gain.setValueAtTime(0, timeAt(0)).linearRampToValueAtTime(1, timeAt(fadeFrames));
        for (const {graph,bus,events,offset,spans} of racks) {
          for (const {start,end} of spans) {
            bus.gain.setValueAtTime(1, timeAt(start));
            bus.gain.setValueAtTime(0, timeAt(end));
          }
          graph.start(timeAt(offset));
          for (const {nodeId,paramId,tick,value} of events) {
            const frame = Math.round(compiled.tickToSeconds(tick) * rate) - window.start;
            if (frame >= offset && frame < window.frames) graph.setParameter(nodeId, paramId, value, timeAt(frame));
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
      }
      return {origin, window, end:origin + window.frames, branches, replace, collect, dispose};
    } catch (error) {
      dispose();
      throw error;
    }
  }

  function countInOffsets(compiled, startBar, rate) {
    const tick = compiled.barStarts[startBar];
    const {bpm} = compiled.song.tempos.findLast(tempo => tempo.tick <= tick);
    const {numerator,denominator} = compiled.song.meters.findLast(meter => meter.bar <= startBar + 1);
    const beatSeconds = 60 / bpm * 4 / denominator;
    return Array.from({length:numerator}, (_, i) => Math.round((i - numerator) * beatSeconds * rate));
  }

  function cueCountIn(native, monitor, frames, sources) {
    const rate = native.sampleRate;
    for (const [i, frame] of frames.entries()) {
      const time = frame / rate;
      const oscillator = native.createOscillator(), envelope = native.createGain();
      oscillator.frequency.value = i ? 1050 : 1600;
      envelope.gain.value = 0;
      envelope.gain.setValueAtTime(0, time);
      envelope.gain.linearRampToValueAtTime(i ? .09 : .14, time + .003);
      envelope.gain.linearRampToValueAtTime(0, time + .035);
      oscillator.connect(envelope).connect(monitor);
      oscillator.start(time);
      oscillator.stop(time + .036);
      sources.push({oscillator,envelope});
    }
  }

  function create({onStateChange} = {}) {
    let status = 'stopped', error = null, tick = 0, lengthTicks = 0, revision = 0;
    let session, meter, current, take, audioTake, loopTake, disposed = false;
    const manager = root.FormantAudioContexts.create(() => {
      if (loopTake?.segment && session.native.state !== 'running') {
        loopTake.reject(new Error('오디오가 중단되어 녹음 테이크를 저장하지 못했습니다.'));
      }
    });

    function position() {
      let countInBeats = 0;
      if (current) {
        const frame = Math.floor(session.native.currentTime * session.native.sampleRate);
        if (status === 'count-in') {
          const clicks = loopTake?.clicks ?? [];
          countInBeats = Math.max(1, clicks.length - Math.max(0, clicks.findLastIndex(value => value <= frame)));
        }
        const aligned = frame - current.latency.maxFrames;
        const segment = current.segments.findLast(part => part.origin <= aligned) ?? current.segments[0];
        if (segment) {
          const offset = Math.max(0, Math.min(segment.window.frames, aligned - segment.origin));
          tick = Math.max(segment.window.startTick,
            current.compiled.secondsToTick((segment.window.start + offset) / session.native.sampleRate));
        }
      }
      return {state:status, tick, lengthTicks, error, countInBeats,
        recording:Boolean(take && !take.sealed), recordingAudio:Boolean(audioTake || loopTake?.kind === 'audio')};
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
      for (const {oscillator,envelope} of current.cues ?? []) {
        oscillator.stop();
        oscillator.disconnect();
        envelope.disconnect();
      }
      for (const segment of current.segments) segment.dispose();
      current.mixer.dispose();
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
      const endTick = take.endTick ?? tickAtFrame(take, Math.max(frame, take.lastRelease ?? frame));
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
      take.result = result.length || take.endTick !== undefined
        ? {trackId:take.trackId,startTick,lengthTicks:endTick-startTick,notes:result} : null;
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
      if (audioTake || take || loopTake) throw new Error('이미 녹음 중입니다.');
      if (!current || status !== 'playing' || current.loop) throw new Error('루프를 끈 뒤 곡을 재생하고 오디오 녹음을 시작하세요.');
      const segment = current.segments[0];
      const track = current.compiled.tracks.find(item => item.id === trackId);
      if (track?.type !== 'rack' || !segment.branches.has(trackId)) throw new Error('재생 중인 랙 트랙을 선택하세요.');
      const channel = current.mixer.channels.get(trackId);
      const {native,tone} = session;
      const recorder = root.FormantRecorder.attach(native, channel.input, {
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

    function spliceLinearEdit(segment, rate) {
      const {compiled, linearEdit, mixer, prepared} = current;
      const {native} = session;
      const now = native.currentTime;
      const origin = Math.max(segment.origin, segment.editEnd ?? 0, Math.ceil((now + linearEdit.lead) * rate));
      if (origin >= segment.end) {
        current.linearEdit = null;
        return;
      }
      const startTick = compiled.secondsToTick((segment.window.start + origin - segment.origin) / rate);
      const window = segmentPlan(compiled, startTick, segment.window.endTick, rate, {trackIds:linearEdit.ids});
      const fadeFrames = Math.min(Math.ceil(EDIT_FADE_SECONDS * rate), window.frames);
      const replacement = arrange(compiled, session, mixer, prepared, window, origin, false, {fixedOrigin:true, fadeFrames});
      if (!replacement) {
        // The graph took longer than the current scheduling window. Keep playing and allow more preparation time.
        linearEdit.lead = native.currentTime - now + LEAD_SECONDS;
        return;
      }
      segment.replace(replacement, linearEdit.ids, fadeFrames);
      segment.editEnd = origin + fadeFrames;
      current.linearEdit = null;
    }

    function pump() {
      if (!current || session.native.state !== 'running') return;
      const rate = session.native.sampleRate;
      const frame = Math.floor(session.native.currentTime * rate);
      const active = loopTake;
      if (active?.segment) {
        const {origin,end} = active.segment;
        if (frame < origin) return;
        if (status === 'count-in' || status === 'loading') change('playing');
        if (loopTake === active && frame >= end && active.kind === 'notes') {
          sealTake(end);
          active.resolve(take.result);
        }
        return;
      }
      if (status !== 'playing') return;
      const segments = current.segments;
      position();
      while (segments.length > 1 && segments[0].end + current.latency.maxFrames <= frame) segments.shift().dispose();
      const last = segments.at(-1);
      last.collect(frame);
      if (!current.loop) {
        if (current.linearEdit) {
          try { spliceLinearEdit(last, rate); }
          catch (failure) {
            current.linearEdit = null;
            change('playing', failure.message);
          }
        }
        if (last.end + current.latency.maxFrames + current.mixer.tailFrames() > frame) return;
        sealTake(last.end);
        release();
        tick = lengthTicks;
        change('ended');
        return;
      }
      if (segments.length === 1 && last.end <= frame + rate * LOOP_LOOKAHEAD_SECONDS) {
        try {
          // Queues work ahead of the deadline; the audio clock fixes all cycle boundaries.
          segments.push(arrange(current.compiled, session, current.mixer, current.prepared, current.loopWindow, last.end, false));
        } catch (failure) {
          release();
          change('error', failure.message);
        }
      }
    }

    async function preparePlayback(compiled, trackId, request, pcm = false) {
      const ready = await manager.resume();
      if (revision !== request) return null;
      const prepared = await prepare(ready, compiled, trackId);
      if (revision !== request) return null;
      if (pcm) {
        await root.FormantRecorder.preparePcm(ready.native);
        if (revision !== request) return null;
      }
      if (!meter) {
        await rackAudio().prepareMonitor(ready);
        if (revision !== request) return null;
        await manager.openOutput(ready);
        if (revision !== request) return null;
        meter = rackAudio().monitor(ready);
        session = ready;
      }
      return prepared;
    }

    function cancelLoop() {
      if (!loopTake) return;
      const active = loopTake;
      loopTake = null;
      active.recorder?.dispose();
      active.reject(abortRecording());
    }

    async function recordLoop(song, {startTick, endTick, trackId, kind, countIn = false} = {}) {
      if (disposed) throw new Error('곡 엔진이 종료되었습니다.');
      if (take || audioTake || loopTake) throw new Error('이미 녹음 중입니다.');
      const compiled = root.FormantSong.compile(song);
      const track = compiled.tracks.find(item => item.id === trackId && item.type === 'rack');
      if (!track?.patchPlan.activeNodeIds.length) throw new Error('Audio Out에 연결된 랙을 선택하세요.');
      if (!['notes','audio'].includes(kind) || typeof countIn !== 'boolean') throw new Error('녹음 방식을 확인하세요.');
      const notes = hasNoteInput(track.patchPlan);
      const startBar = compiled.barStarts.indexOf(startTick);
      if (startBar < 0 || endTick !== compiled.barStarts[startBar + 4] || endTick === undefined) {
        throw new Error('4마디를 포함하는 루프의 시작과 끝을 선택하세요.');
      }
      if (kind === 'notes' && !notes) throw new Error('Note Input이 출력에 연결된 랙을 선택하세요.');

      const request = ++revision;
      const active = {kind, clicks:[]};
      const completion = new Promise((resolve, reject) => { active.resolve = resolve; active.reject = reject; });
      completion.catch(() => {});
      loopTake = active;
      release();
      tick = startTick;
      lengthTicks = compiled.lengthTicks;
      change('loading');
      try {
        const pcm = kind === 'audio';
        const prepared = await preparePlayback(compiled, trackId, request, pcm);
        if (loopTake !== active || !prepared) throw abortRecording();
        const {native,tone} = session;
        const rate = native.sampleRate;
        const window = segmentPlan(compiled, startTick, endTick, rate, {recordTrackId:trackId});
        const frameLimit = Math.floor((root.FormantSong.MAX_AUDIO_BYTES - 44) / 4);
        if (pcm && (window.frames > frameLimit || window.frames > root.FormantRecorder.pcmSeconds * rate)) {
          throw new Error('녹음할 랙 오디오가 12 MiB 또는 PCM 녹음 시간 한도를 초과합니다.');
        }
        if (!pcm) window.tracks.find(item => item.track.id === trackId).notes = [];
        const offsets = countIn ? countInOffsets(compiled, startBar, rate) : [];
        const leadFrames = -(offsets[0] ?? 0) + (pcm ? Math.ceil(RECORD_LEAD_SECONDS * rate) : 0);
        const latency = trackLatency(compiled, rate, trackId);
        const mixer = createMixer(compiled, session, meter.bus, latency, false);
        let segment;
        try { segment = arrange(compiled, session, mixer, prepared, window, 0, false, {leadFrames}); }
        catch (failure) { mixer.dispose(); throw failure; }
        active.segment = segment;
        const cues = [];
        current = {compiled, prepared, segments:[segment], latency, mixer, cues};
        const rack = segment.branches.get(trackId).racks[0];
        if (notes) take = {trackId,compiled,rate,segment,startTick,endTick,graph:rack.graph,
          budget:NOTE_LIMIT, recorded:[],held:new Map(),sealed:false};
        active.clicks = offsets.map(frame => frame + segment.origin);
        cueCountIn(native, meter.bus, active.clicks, cues);
        if (pcm) {
          const recorder = root.FormantRecorder.attach(native, rack.bus, {
            createWorkletNode:(name, options) => tone.createAudioWorkletNode(name, options),
          });
          active.recorder = recorder;
          await recorder.start({mode:'pcm',format:'pcm16',frameLimit,
            notBeforeFrame:segment.origin,endFrame:segment.end,exactRange:true});
          if (loopTake !== active) throw abortRecording();
          recorder.wait().then(report => {
            const {blob,startFrame,frames,droppedFrames,partial,reason} = report;
            if (droppedFrames || startFrame !== segment.origin || frames !== window.frames || (partial && reason !== 'limit')) {
              throw new Error('4마디의 PCM 프레임이 모두 녹음되지 않았습니다. 다시 녹음하세요.');
            }
            active.resolve({blob,startTick,lengthTicks:endTick-startTick,trackId});
          }).catch(active.reject);
        }
        tone.on('tick', pump);
        if (countIn) change('count-in');
        pump();
        const result = await completion;
        tick = endTick;
        return result;
      } finally {
        if (loopTake === active) {
          loopTake = null;
          active.recorder?.dispose();
          take = null;
          release();
          change('stopped');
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
      const window = segmentPlan(compiled, start, end, rate, {recordTrackId:armed?.trackId});
      const loopWindow = loop && segmentPlan(compiled, loop.startTick, loop.endTick, rate);
      const latency = trackLatency(compiled, rate, armed?.trackId);
      const mixer = createMixer(compiled, session, meter.bus, latency, false);
      let first;
      try { first = arrange(compiled, session, mixer, prepared, window, 0, false); }
      catch (failure) { mixer.dispose(); throw failure; }
      release();
      tick = start;
      lengthTicks = compiled.lengthTicks;
      current = {compiled, prepared, loop, loopWindow, segments:[first], latency, mixer};
      if (armed) {
        take = {...armed,compiled,rate,segment:first,startTick:start,
          graph:first.branches.get(armed.trackId).racks[0].graph,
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
        const budget = NOTE_LIMIT - track.clips.reduce((total, clip) => total + clip.notes.length, 0);
        if (budget < 1 || track.clips.length >= 96) throw new Error('노트를 녹음할 클립이나 이벤트 공간이 부족합니다.');
        startTick = Math.round(startTick);
        armed = {trackId:recordTrackId,budget};
      }
      range(compiled, startTick, loop);
      const request = ++revision;
      cancelLoop();
      take = null;
      discardAudioTake();
      release();
      tick = startTick;
      lengthTicks = compiled.lengthTicks;
      change('loading');
      try {
        const prepared = await preparePlayback(compiled, recordTrackId, request);
        if (!prepared) return position();
        return run(compiled, prepared, startTick, loop, 'playing', armed);
      } catch (failure) {
        if (revision !== request) return position();
        release();
        change('error', failure.message);
        throw failure;
      }
    }

    async function pause() {
      if ((take && !take.sealed) || audioTake || loopTake) throw new Error('일시 정지하기 전에 녹음 테이크를 적용하세요.');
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
      cancelLoop();
      take = null;
      discardAudioTake();
      release();
      tick = 0;
      return change('stopped');
    }

    async function seek(nextTick) {
      if ((take && !take.sealed) || audioTake || loopTake) throw new Error('탐색하기 전에 녹음 테이크를 적용하세요.');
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

    function applyCompiledArrangement(next, trackIds) {
      if (!current) return status !== 'loading';
      if ((take && !take.sealed) || audioTake || loopTake) return false;
      const {compiled, loop, segments, mixer, prepared} = current;
      const {native} = session;
      const rate = native.sampleRate;
      const last = segments.at(-1);
      // A comparison can temporarily choose a different take than the saved song.
      const clips = new Map(next.tracks.filter(track => trackIds.includes(track.id)).map(track => [track.id, track.clips]));
      const updateTracks = tracks => tracks.map(track => clips.has(track.id) ? {...track,clips:clips.get(track.id)} : track);
      const updated = {...compiled, tracks:updateTracks(compiled.tracks),
        song:{...compiled.song, tracks:updateTracks(compiled.song.tracks)}};

      if (loop) {
        const window = segmentPlan(updated, loop.startTick, loop.endTick, rate);
        const deadline = Math.ceil((native.currentTime + REPLAN_LEAD_SECONDS) * rate);
        // Leave the committed loop in place if its audio-clock deadline has passed.
        if (segments.length > 1 && last.origin >= deadline) {
          const partial = {...window, tracks:window.tracks.filter(({track}) => clips.has(track.id))};
          const replacement = arrange(updated, session, mixer, prepared, partial, last.origin, false, {fixedOrigin:true});
          if (replacement) last.replace(replacement, clips.keys());
        }
        current.loopWindow = window;
      } else {
        current.linearEdit ??= {ids:new Set(), lead:2 * LEAD_SECONDS};
        for (const id of clips.keys()) current.linearEdit.ids.add(id);
      }
      current.compiled = updated;
      return true;
    }

    function applyCompiledMix(next) {
      if (!current) return status !== 'loading';
      const {compiled, mixer} = current;
      const before = compiled.song.mix.returnA, after = next.song.mix.returnA;
      if (before.enabled !== after.enabled || before.decaySeconds !== after.decaySeconds ||
          compiled.tracks.length !== next.tracks.length || next.tracks.some((track, index) => {
            const prior = compiled.tracks[index];
            return prior.id !== track.id || prior.mix.limiter !== track.mix.limiter || prior.mix.latencyMs !== track.mix.latencyMs;
          })) return false;
      const mixes = new Map(next.tracks.map(track => [track.id, track.mix]));
      current.compiled = {...compiled, song:{...compiled.song,mix:next.song.mix},
        tracks:compiled.tracks.map(track => ({...track,mix:mixes.get(track.id)}))};
      mixer.update(current.compiled, session.native.currentTime);
      return true;
    }

    async function render(song, {
      sampleRate = 48000, startTick = 0, endTick, tailSeconds = 0, output = 'master', fromSongStart = true,
    } = {}) {
      if (disposed) throw new Error('곡 엔진이 종료되었습니다.');
      const compiled = root.FormantSong.compile(song);
      if (output !== 'master' && output !== 'returnA') {
        const trackId = typeof output === 'string' ? output : output?.trackId;
        if (!compiled.tracks.some(track => track.id === trackId)) throw new Error('내보낼 트랙을 확인하세요.');
        output = {trackId};
      }
      endTick ??= compiled.lengthTicks;
      if (!Number.isFinite(startTick) || !Number.isFinite(endTick) ||
          startTick < 0 || startTick >= endTick || endTick > compiled.lengthTicks) {
        throw new Error('곡의 렌더 구간을 확인하세요.');
      }
      const firstFrame = Math.round(compiled.tickToSeconds(startTick) * sampleRate);
      const lastFrame = Math.round(compiled.tickToSeconds(endTick) * sampleRate);
      const compositionSeconds = (lastFrame - firstFrame) / sampleRate;
      const budget = root.FormantOffline.settings({compositionSeconds, tailSeconds, sampleRate, format:'float32'});
      const window = segmentPlan(compiled, fromSongStart ? 0 : startTick, endTick, sampleRate, {fromSongStart});
      const latency = trackLatency(compiled, sampleRate);
      const firstOutput = firstFrame - window.start + latency.maxFrames;
      const renderFrames = firstOutput + budget.frames;
      const extraBytes = firstOutput ? renderFrames * 2 * Float32Array.BYTES_PER_ELEMENT : 0;
      const workingBytes = budget.workingBytes + extraBytes;
      const memoryError = '곡의 작업 메모리 한도를 초과합니다. 샘플 레이트나 내보내기 끝 마디를 낮춰 주세요.';
      if (workingBytes > root.FormantWav.maxWorkingBytes) throw new Error(memoryError);
      const offline = root.FormantAudioContexts.offline(renderFrames, sampleRate, true);
      let segment, mixer;
      try {
        const assets = await prepare(offline, compiled);
        if (workingBytes + 2 * assets.bytes > root.FormantWav.maxWorkingBytes) throw new Error(memoryError);
        if (compiled.tracks.some(track => track.mix.limiter) || latency.tracks.some(track => track.compensationFrames)) {
          await rackAudio().prepareMonitor(offline);
        }
        mixer = createMixer(compiled, offline, offline.native.destination, latency, true, output);
        segment = arrange(compiled, offline, mixer, assets, window, 0, true);
        const rendered = (await offline.tone.render(false)).get();
        if (!firstOutput) return rendered;
        const aligned = offline.native.createBuffer(2, budget.frames, sampleRate);
        for (let channel = 0; channel < 2; channel++) {
          aligned.copyToChannel(rendered.getChannelData(channel).subarray(firstOutput, renderFrames), channel);
        }
        return aligned;
      } finally {
        try { segment?.dispose(); mixer?.dispose(); }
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
      const rack = {...compiled.song.tracks.find(item => item.id === trackId)};
      delete rack.takeGroups;
      if (hasNoteInput(track.patchPlan)) {
        const hasNotes = rack.clips.some(clip => overlaps(clip) && clip.notes.some(note =>
          note.velocity > 0 && clip.startTick + note.tick < endTick && clip.startTick + note.tick + note.durationTicks > startTick));
        if (!hasNotes) throw new Error('캡처 구간에 랙을 구동하는 노트가 없습니다.');
      } else if (!rack.clips.some(overlaps)) {
        if (rack.clips.length) throw new Error('캡처 구간에 랙 클립이 없습니다.');
        rack.clips.push({id:'capture-source',name:'랙 캡처',startTick,lengthTicks:endTick-startTick,notes:[]});
      }
      return render({...compiled.song, mix:root.FormantSong.createSongMix(),
        tracks:[{...rack,mix:root.FormantSong.createTrackMix()}], assets:[]},
      {sampleRate,startTick,endTick,output:{trackId},fromSongStart:false});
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
      play, pause, resume, stop, seek, position, render, dispose, note, finishNotes, captureRack, startAudioTake, finishAudioTake, recordLoop,
      applyCompiledArrangement, applyCompiledMix, applyMix: song => applyCompiledMix(root.FormantSong.compile(song)),
      measureOutput: () => meter?.measure() ?? {peak:0,rms:0,sampleRate:null},
      measureMixer: () => current && session.native.state === 'running' ? current.mixer.measure() : null,
    });
  }

  root.FormantSongAudio = Object.freeze({create, compiledLatencyInfo,
    latencyInfo:(song, sampleRate) => compiledLatencyInfo(root.FormantSong.compile(song), sampleRate)});
})(typeof window !== 'undefined' ? window : globalThis);
