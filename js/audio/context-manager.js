/* Tone context ownership and user-gesture activation for the M2 engine. */
(function (root) {
  'use strict';

  const TONE_VERSION = '15.1.22';

  function library() {
    const {protocol, hostname} = root.location ?? {};
    const local = ['localhost', '127.0.0.1', '[::1]'].includes(hostname);
    if (protocol !== 'https:' && !(protocol === 'http:' && local)) {
      throw new Error('오디오를 사용하려면 localhost에서 실행하거나 HTTPS로 열어 주세요.');
    }
    const tone = root.Tone;
    if (tone?.version !== TONE_VERSION) throw new Error('Tone.js ' + TONE_VERSION + ' 로컬 번들을 불러오지 못했습니다.');
    return tone;
  }

  function create(onStateChange) {
    let live = null;
    let activation = null;
    let openingOutput = null;

    function resume() {
      if (activation) return activation;
      if (openingOutput) return openingOutput.then(() => live);
      const api = library();
      if (!live) {
        const options = {latencyHint:'playback', lookAhead:0};
        // Chromium can initialize the first Worklet without restarting a physical device.
        if (typeof root.AudioSinkInfo === 'function' && typeof root.AudioContext?.prototype.setSinkId === 'function' &&
            root.document.featurePolicy?.allowsFeature('speaker-selection') !== false) {
          options.context = new root.AudioContext({latencyHint:options.latencyHint, sinkId:{type:'none'}});
        }
        const tone = new api.Context(options);
        const native = tone.rawContext;
        if (typeof native?.addEventListener !== 'function') throw new Error('이 브라우저에서 Web Audio를 사용할 수 없습니다.');
        live = {tone, native};
        native.addEventListener('statechange', onStateChange);
      }
      // The arrangement and standalone preview each have an owned context.
      api.setContext(live.tone);
      if (live.native.state === 'running') return Promise.resolve(live);

      const session = live;
      const resumeAudio = api.start();
      let timeout;
      const deadline = new Promise((_, reject) => {
        timeout = root.setTimeout(() => reject(new Error('오디오 시작이 차단되었습니다. 브라우저 권한을 확인하고 재생 버튼을 다시 눌러 주세요.')), 2500);
      });
      const request = Promise.race([resumeAudio, deadline]).then(() => {
        if (live !== session || session.native.state !== 'running') {
          throw new Error('오디오 컨텍스트가 재개되지 않았습니다. 재생 버튼을 다시 눌러 주세요.');
        }
        return session;
      }).finally(() => {
        root.clearTimeout(timeout);
        if (activation === request) activation = null;
      });
      activation = request;
      return request;
    }

    function openOutput(session) {
      if (openingOutput) return openingOutput;
      const {native} = session;
      if (native.sinkId?.type !== 'none') return;
      openingOutput = (async () => {
        await native.suspend();
        if (live !== session) return;
        await native.setSinkId('');
        if (live === session) await native.resume();
      })().finally(() => { openingOutput = null; });
      return openingOutput;
    }

    async function dispose() {
      if (!live) return;
      const {tone, native} = live;
      live = null;
      activation = null;
      native.removeEventListener('statechange', onStateChange);
      try {
        await tone.close();
      } finally {
        tone.dispose();
      }
    }

    return {resume, openOutput, dispose, suspend: () => live?.native.suspend(), state: () => live?.native.state ?? null};
  }

  function offline(frames, sampleRate, nativeCheckpoints = false) {
    const api = library();
    const native = nativeCheckpoints ? new root.OfflineAudioContext(2, frames, sampleRate)
      : api.createOfflineAudioContext(2, frames, sampleRate);
    const tone = new api.OfflineContext(native);
    if (nativeCheckpoints && typeof native.createGain().gain.cancelAndHoldAtTime !== 'function') {
      const createGain = tone.createGain.bind(tone);
      tone.createGain = () => {
        const node = createGain();
        // Tone's Param reconstructs its held value. Firefox's native gain only needs cancellation here.
        node.gain.cancelAndHoldAtTime = time => node.gain.cancelScheduledValues(time);
        return node;
      };
    }
    return {tone, native};
  }

  root.FormantAudioContexts = Object.freeze({TONE_VERSION, create, offline});
})(typeof window !== 'undefined' ? window : globalThis);
