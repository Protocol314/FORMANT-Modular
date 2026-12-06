/* A fixed, licensed piano bank played by Tone.Sampler in either audio context. */
(function (root) {
  'use strict';

  const script = root.document?.currentScript?.src;
  const samples = [
    [36, 'C2', '9975147f99b3e1c432ff69760004f3ae70931a37ce2bffebe2a14a7c64657144'],
    [42, 'Fs2', '91343411ad5498b8fa2415214a557b796f4c0ac24cf583b27de8f24cc6f436e3'],
    [48, 'C3', '03720ae27da4e75240f565e7c891b7a2a3d632d6db00688af8fd88b4ec211626'],
    [54, 'Fs3', '427c020a42677db3b405f56927c05818a8940b82577aacc1bd9ed66ddefd155b'],
    [60, 'C4', '74092989730ba0dacd94e0e14b15ffacb64b43ff368407008a94f5ccefc3da88'],
    [66, 'Fs4', '4d88c7370a1dc7329ca32e230d65a2ebd6bef61f584ccced892c3094064bc393'],
    [72, 'C5', '577a876f1b1a4824f1ef963fd7ea7dbef4f2fb1123c41de6ea31c85d5dff00b6'],
    [78, 'Fs5', '9ae852eb4c2e10248e7f62a3e1a357cd8c49dea56ac1f3551dbee3785b95d327'],
  ];
  const candidates = new WeakMap();
  const banks = new WeakMap();
  const sampleSeconds = 9;
  const releaseSeconds = .65;
  const horizonSeconds = .25;
  const amplitude = decibels => Math.pow(10, decibels / 20);
  let downloads;

  async function download() {
    if (!downloads) {
      const source = script || new URL('js/audio/piano-adapter.js', root.document.baseURI);
      downloads = Promise.all(samples.map(async ([note, file, checksum]) => {
        const url = new URL('../../audio/salamander/' + file + '.mp3', source);
        let response;
        try { response = await root.fetch(url, {mode:'same-origin', redirect:'error'}); }
        catch { throw new Error('내장 피아노 녹음을 불러올 수 없습니다.'); }
        if (!response.ok || Number(response.headers.get('content-length')) > 1024 * 1024) {
          throw new Error('내장 피아노 녹음을 불러올 수 없습니다.');
        }
        const bytes = await response.arrayBuffer();
        if (bytes.byteLength > 1024 * 1024) throw new Error('내장 피아노 녹음이 파일 크기 제한을 초과합니다.');
        const digest = await root.crypto.subtle.digest('SHA-256', bytes);
        const hash = [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, '0')).join('');
        if (hash !== checksum) throw new Error('내장 피아노 녹음의 무결성을 확인할 수 없습니다.');
        return [note, bytes];
      })).catch(error => {
        downloads = null;
        throw error;
      });
    }
    return downloads;
  }

  function prepare({native}, plan, included) {
    if (!plan.nodes.some(node => included.has(node.id) && root.FormantPatchState.isPiano(node))) return;
    if (!candidates.has(native)) {
      const candidate = download().then(recordings => Promise.all(recordings.map(async ([note, bytes]) => {
        let buffer;
        try { buffer = await native.decodeAudioData(bytes.slice(0)); }
        catch { throw new Error('이 브라우저에서 내장 피아노 녹음을 디코딩할 수 없습니다.'); }
        if (buffer.numberOfChannels !== 2 || buffer.duration > sampleSeconds + .02) {
          throw new Error('내장 피아노의 채널 또는 길이가 올바르지 않습니다.');
        }
        return [note, buffer];
      }))).then(buffers => { banks.set(native, Object.freeze(Object.fromEntries(buffers))); }).catch(error => {
        candidates.delete(native);
        throw error;
      });
      candidates.set(native, candidate);
    }
    return candidates.get(native);
  }

  function create(node, {native, tone, offline, compositionSeconds, bpm, parameterEvents = []}) {
    const bank = banks.get(native);
    if (!bank) throw new Error('내장 피아노 녹음이 아직 준비되지 않았습니다.');
    const secondsPerBeat = 60 / bpm;
    const {beats, notes} = node.state.pattern;
    const phraseDuration = beats * secondsPerBeat;
    const score = notes.slice().sort((a,b) => a.beat - b.beat);
    const end = offline ? compositionSeconds ?? native.length / native.sampleRate : Infinity;
    if (offline && (!Number.isFinite(end) || end <= 0)) throw new Error('내장 피아노의 렌더 길이가 올바르지 않습니다.');
    const output = native.createGain();
    output.channelCount = 2;
    output.channelCountMode = 'explicit';
    output.gain.value = amplitude(node.params.volume);
    const sampler = new root.Tone.Sampler({urls:bank, context:tone, attack:.004, release:releaseSeconds, curve:'exponential'});
    if (!sampler.loaded) { sampler.dispose(); throw new Error('내장 피아노 녹음이 로드되지 않았습니다.'); }
    sampler.connect(output);
    for (const {name,value,frame} of parameterEvents) setParameter(name,value,frame / native.sampleRate);

    let startTime = 0, cursor = 0, listening = false;

    function setParameter(name, value, time = native.currentTime) {
      if (name !== 'volume') return;
      output.gain.cancelScheduledValues(time);
      output.gain.setTargetAtTime(amplitude(value), time, .012);
    }

    function schedule(from, to, now) {
      for (let cycle = Math.floor((from - startTime) / phraseDuration); ; cycle++) {
        const bar = startTime + cycle * phraseDuration;
        if (bar >= to) return;
        for (const note of score) {
          const onset = bar + note.beat * secondsPerBeat;
          if (onset < from || onset >= to) continue;
          const time = Math.max(now, onset);
          const duration = Math.min(note.duration * secondsPerBeat, end - time);
          if (duration > 0) sampler.triggerAttackRelease(440 * Math.pow(2, (note.pitch - 69) / 12), duration, time, note.velocity);
        }
      }
    }

    function tick() {
      if (native.state !== 'running') return;
      const now = native.currentTime;
      const to = now + horizonSeconds;
      const from = Math.max(cursor, now - .04, startTime);
      if (from < to) schedule(from, to, now);
      cursor = to;
    }

    function stop() {
      if (listening) tone.off('tick', tick);
      listening = false;
    }

    return {
      inputs:{}, outputs:{out:output}, setParameter, stop,
      start(time) {
        startTime = cursor = time;
        if (offline) {
          if (Math.ceil((end - time) / phraseDuration) * score.length > 4096) {
            throw new Error('내장 피아노 렌더링에 예약할 음표가 너무 많습니다.');
          }
          schedule(time, end, time);
        } else {
          listening = true;
          tone.on('tick', tick);
          tick();
        }
      },
      dispose() {
        stop();
        output.disconnect();
        sampler.dispose();
      },
    };
  }

  root.FormantPiano = Object.freeze({prepare, create, pcmBytes:rate => samples.length * sampleSeconds * rate * 8});
})(window);
