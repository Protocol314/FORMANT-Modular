/* Studio controls for the audio engine. Patch data stays in FormantCore. */
(function (root) {
  'use strict';

  function attach(compile, moduleName, getPreset, getPatchName) {
    const document = root.document;
    const title = document.getElementById('audio-status-title');
    const detail = document.getElementById('audio-status-detail');
    const play = document.getElementById('audio-play');
    const pause = document.getElementById('audio-pause');
    const stop = document.getElementById('audio-stop');
    const panic = document.getElementById('audio-panic');
    const monitorControls = document.getElementById('audio-monitor');
    const monitor = document.getElementById('audio-monitor-gain');
    const monitorValue = document.getElementById('audio-monitor-value');
    const levelReading = document.getElementById('audio-level');
    const studio = document.getElementById('view-studio');
    const mini = document.getElementById('now-playing');
    const miniName = document.getElementById('now-playing-name');
    const miniStatus = document.getElementById('now-playing-status');
    const miniLevel = document.getElementById('now-playing-level');
    const miniPause = document.getElementById('now-playing-pause');
    const miniResume = document.getElementById('now-playing-resume');
    const miniStop = document.getElementById('now-playing-stop');
    const {protocol, hostname} = root.location;
    const secureOrigin = protocol === 'https:' || (protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(hostname));
    const audioAvailable = typeof root.AudioContext === 'function';
    const canPlayHere = secureOrigin && audioAvailable;
    let plan = null, graphKey = '', blocked = [], missing = [], wantsPlayback = false, failure = '';
    let operation = 0;
    let keyboard, exportUI, analyser;
    const monitorEdits = new Map();
    let meterTimer = null, playingName = '';

    const labels = {
      idle:'재생 준비', initializing:'오디오 시작 중', ready:'재생 준비',
      playing:'재생 중', pausing:'일시 정지 중', paused:'일시 정지됨',
      stopped:'정지됨', interrupted:'재개 필요', error:'오디오 오류'
    };
    const isActive = phase => ['playing','initializing','interrupted','pausing','paused'].includes(phase);

    function renderPlayer(phase) {
      const hide = !studio.hidden || !isActive(phase);
      const restoreFocus = hide && !mini.hidden && mini.contains(document.activeElement);
      mini.hidden = hide;
      if (restoreFocus) document.querySelector('.primary-nav [aria-current="page"]')?.focus();
      if (hide) return;
      if (miniName.textContent !== playingName) miniName.textContent = playingName;
      if (miniStatus.textContent !== labels[phase]) miniStatus.textContent = labels[phase];
      miniPause.hidden = pause.disabled;
      miniResume.hidden = play.disabled || !['paused','interrupted'].includes(phase);
      miniStop.disabled = stop.disabled;
      miniLevel.textContent = phase === 'playing' ? levelReading.textContent : '';
    }
    function setMonitorLevel(decibels) {
      monitor.value = decibels;
      monitorValue.textContent = (decibels > 0 ? '+' : '') + decibels + ' dB';
      monitor.setAttribute('aria-valuetext', monitorValue.textContent);
      engine.setMonitorLevel(decibels);
    }

    function defaultMonitorLevel() {
      const preset = getPreset();
      return preset?.monitorGainDb ?? (preset ? 18 : 0);
    }

    function updateMeter() {
      const {peak} = engine.measureOutput();
      levelReading.textContent = peak > .0001 ? Math.round(20 * Math.log10(peak)) + ' dBFS' : '신호 대기';
      if (!mini.hidden) miniLevel.textContent = levelReading.textContent;
    }

    function render(status) {
      const phase = status.state;
      const canPlay = canPlayHere && !blocked.length && !missing.length && Boolean(plan?.outputs.length);
      const active = isActive(phase);
      play.disabled = !canPlay || ['playing','pausing','initializing'].includes(phase);
      play.textContent = phase === 'paused' || phase === 'interrupted' ? '재개' : '재생';
      pause.disabled = phase !== 'playing';
      stop.disabled = !active;
      panic.disabled = !active;
      monitorControls.hidden = !canPlay;
      if (phase === 'playing') {
        meterTimer ??= root.setInterval(updateMeter, 100);
      } else if (meterTimer !== null) {
        root.clearInterval(meterTimer);
        meterTimer = null;
        levelReading.textContent = '신호 대기';
      }
      const hasNotes = canPlay && plan.nodes.some(node => node.moduleId === 'note-input');
      keyboard?.update(hasNotes && phase === 'playing', hasNotes);
      if (!secureOrigin) {
        title.textContent = '오프라인 패치 편집';
        detail.textContent = '오디오를 재생하려면 localhost에서 이 프로젝트를 열어 주세요.';
      } else if (!audioAvailable) {
        title.textContent = '이 환경에서는 오디오를 사용할 수 없음';
        detail.textContent = '이 브라우저의 Web Audio를 사용할 수 없습니다. 패치 편집과 JSON 저장은 사용할 수 있습니다.';
      } else if (blocked.length) {
        title.textContent = '후속 모듈이 필요한 패치';
        detail.textContent = '재생에 필요한 후속 모듈: ' + blocked.map(id => moduleName(id) + ' (' + id + ')').join(', ');
      } else if (missing.length) {
        title.textContent = '샘플 파일 필요';
        detail.textContent = '샘플 자산에서 파일을 연결하세요. ' + [...new Set(missing.map(asset => asset.name))].join(', ');
      } else if (!plan?.outputs.length) {
        title.textContent = '출력 연결 준비';
        detail.textContent = 'Audio Out 모듈을 추가하고 신호를 연결하세요.';
      } else {
        title.textContent = failure ? labels.error : labels[phase] || labels.idle;
        const wired = plan.connections.some(edge => edge.kind === 'audio' && plan.outputs.includes(edge.to.node));
        detail.textContent = failure || status.error || (phase === 'interrupted'
          ? '재개를 눌러 오디오 컨텍스트를 다시 시작하세요.'
          : !wired ? 'Audio Out의 입력에 오디오 케이블을 연결하세요.'
          : hasNotes ? '화면 건반이나 컴퓨터 키보드로 연주할 수 있습니다.'
          : phase === 'playing' ? '프리셋에 따라 첫 소리가 나오기까지 몇 초 걸릴 수 있습니다.' : '재생을 눌러 들어보세요.');
      }
      exportUI?.sync();
      analyser?.sync();
      renderPlayer(phase);
    }
    const engine = root.FormantAudio.createEngine({onStateChange:render, onRecordingChange:() => exportUI?.sync()});
    exportUI = root.FormantExportUI?.attach(engine, () => plan, canPlayHere);
    analyser = root.FormantAnalyserUI?.attach(engine, studio, document.getElementById('inspector'));
    keyboard = root.FormantNoteControls.attach(document.getElementById('note-controls'), (pitch, down, velocity, id) => {
      engine.note(pitch, down, velocity, id);
    });

    function report(error, request) {
      if (request !== operation) return;
      failure = error.message;
      wantsPlayback = false;
      void Promise.resolve(engine.panic()).catch(() => {});
      render(engine.status());
    }
    function halt(immediate = false) {
      const request = ++operation;
      keyboard.release();
      wantsPlayback = false;
      if (['idle', 'ready', 'stopped'].includes(engine.status().state)) return Promise.resolve();
      return Promise.resolve(immediate ? engine.panic() : engine.stop())
        .catch(error => report(error, request))
        .then(() => render(engine.status()));
    }

    function sync() {
      const compiled = compile();
      const key = compiled.valid ? root.FormantAudio.topologyKey(compiled.plan) : '';
      const topologyChanged = graphKey !== key;
      graphKey = key;
      plan = compiled.plan ?? null;
      blocked = plan ? [...new Set(root.FormantAudio.unsupported(plan).map(node => node.moduleId))] : [];
      missing = plan ? root.FormantAudio.missingAssets(plan) : [];
      setMonitorLevel(monitorEdits.get(plan?.patchId) ?? defaultMonitorLevel());
      if (wantsPlayback && (!plan || blocked.length || missing.length)) void halt(true);
      else if (wantsPlayback && engine.status().state === 'playing') {
        const request = ++operation;
        try {
          if (topologyChanged || !engine.applyParameters(plan)) {
            keyboard.release();
            void engine.loadPatch(plan).catch(error => report(error, request));
          }
        } catch (error) {
          report(error, request);
        }
      }
      render(engine.status());
    }

    function start() {
      sync();
      if (play.disabled) return;
      const request = ++operation;
      wantsPlayback = true;
      failure = '';
      playingName = getPatchName();
      try {
        const start = engine.start(plan);
        void Promise.resolve(start).then(() => {
          if (request === operation && wantsPlayback) sync();
        }).catch(error => report(error, request));
      } catch (error) {
        report(error, request);
      }
    }
    play.addEventListener('click', start);
    miniResume.addEventListener('click', start);
    monitor.addEventListener('input', () => {
      const value = Number(monitor.value);
      if (plan) monitorEdits.set(plan.patchId, value);
      setMonitorLevel(value);
    });
    monitor.addEventListener('dblclick', () => {
      if (plan) monitorEdits.delete(plan.patchId);
      setMonitorLevel(defaultMonitorLevel());
    });
    stop.addEventListener('click', () => { void halt(); });
    miniStop.addEventListener('click', () => { void halt(); });
    panic.addEventListener('click', () => { void halt(true); });
    function pausePlayback() {
      keyboard.release();
      const request = ++operation;
      void engine.pause().catch(error => report(error, request));
    }
    pause.addEventListener('click', pausePlayback);
    miniPause.addEventListener('click', pausePlayback);
    return {
      sync,
      syncPlayer: () => renderPlayer(engine.status().state),
      start,
      canPlayHere,
      stop: () => halt(),
      releaseNotes: () => keyboard.release(),
      eventLog: () => engine.eventLog(),
      setParameter(nodeId, id, value) {
        if (!wantsPlayback) return;
        try {
          engine.setParameter(nodeId, id, value);
        } catch (error) {
          report(error, operation);
        }
      }
    };
  }

  root.FormantPlayback = Object.freeze({attach});
})(window);
