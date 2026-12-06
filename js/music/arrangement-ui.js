/* Song arrangement view. The model owns validation and the audio engine owns playback time. */
(function (root) {
  'use strict';

  const notes = ['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'];
  const pitchName = pitch => notes[pitch % 12] + (Math.floor(pitch / 12) - 1);
  const playingKeys = ['A','W','S','E','D','F','T','G','Y','H','U','J','K'];
  const stemSetMaxBytes = 256 * 1024 ** 2;

  function element(tag, value, className) {
    const item = root.document.createElement(tag);
    if (value !== undefined) item.textContent = value;
    if (className) item.className = className;
    return item;
  }

  function button(label, handler, className = 'button secondary compact') {
    const item = element('button', label, className);
    item.type = 'button';
    item.addEventListener('click', handler);
    return item;
  }

  function download(data, name, mime) {
    const url = URL.createObjectURL(data instanceof Blob ? data : new Blob([data], {type:mime}));
    const link = element('a');
    link.href = url;
    link.download = name;
    link.click();
    root.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function sameSong(a, b) {
    if (a.assets.length !== b.assets.length || a.assets.some((asset, i) => asset.data !== b.assets[i].data)) return false;
    const metadata = song => JSON.stringify({...song, assets:song.assets.map(({data, ...asset}) => asset)});
    return metadata(a) === metadata(b);
  }

  function mount(host, {onOpenRack, getRackPatch, onPlay} = {}) {
    const model = root.FormantSong;
    const recovery = root.FormantSongRecovery?.create();
    const PPQ = model.PPQ, gridTicks = PPQ / 4;
    const supportsAudio = root.location.protocol !== 'file:' && Boolean(root.AudioContext || root.webkitAudioContext);
    // Static markup contains no filename, project name or other imported content.
    const layout = new DOMParser().parseFromString(`
      <div class="song-workspace">
        <header class="song-header">
          <div><h1>편곡</h1><label class="song-name-label">곡 이름 <input id="song-name" type="text" maxlength="120" autocomplete="off"></label></div>
          <div class="song-controls">
            <button type="button" class="button secondary compact" id="song-undo">실행 취소</button>
            <button type="button" class="button secondary compact" id="song-redo">다시 실행</button>
            <button type="button" class="button secondary compact" id="song-new">새 곡</button>
            <button type="button" class="button secondary compact" id="song-open">곡 불러오기</button>
            <button type="button" class="button primary compact" id="song-save">곡 저장</button>
            <input type="file" id="song-open-file" accept=".json,application/json" hidden>
          </div>
          <p class="song-status song-recovery-status" id="song-recovery-status" role="status"></p>
        </header>
        <div class="song-transport" role="group" aria-label="곡 트랜스포트">
          <div class="song-controls">
            <button type="button" class="button primary compact" id="song-play">재생</button>
            <button type="button" class="button secondary compact" id="song-pause">일시 정지</button>
            <button type="button" class="button secondary compact" id="song-stop">정지</button>
            <button type="button" class="button secondary compact song-note-record" id="song-record-notes" aria-pressed="false">노트 녹음</button>
            <button type="button" class="button secondary compact song-note-record" id="song-record-audio" aria-pressed="false">랙 오디오 녹음</button>
          </div>
          <output id="song-position" class="song-position" aria-label="재생 위치">1.1</output>
          <div class="song-controls song-loop">
            <label><input type="checkbox" id="song-loop-enabled"> 루프</label>
            <label>시작 <input type="number" id="song-loop-start" min="1" value="1"></label>
            <label>끝 <input type="number" id="song-loop-end" min="1" value="32"></label>
          </div>
          <label class="song-bars-label">전체 마디 <input type="number" id="song-bars" min="1" value="32"></label>
          <div class="song-record-keys" id="song-record-keys" hidden>
            <p>건반을 누르거나 표시된 컴퓨터 키로 연주하세요.</p>
            <div class="song-record-pads" id="song-record-pads" role="group" aria-label="녹음 건반"></div>
          </div>
        </div>
        <div class="song-section" aria-label="편곡 타임라인">
          <div class="song-timeline-top">
            <h2>타임라인</h2>
            <div class="song-controls">
              <button type="button" class="button secondary compact" id="song-add-rack">+ 랙 트랙</button>
              <button type="button" class="button secondary compact" id="song-add-audio">+ 오디오 트랙</button>
            </div>
          </div>
          <div class="song-scroll" tabindex="0" aria-label="마디와 트랙">
            <div class="song-timeline" id="song-timeline"></div>
          </div>
          <p class="song-status" id="song-status" role="status"></p>
        </div>
        <details class="song-section song-map song-mixer" id="song-mixer">
          <summary>믹서</summary>
          <div class="song-mix-layout">
            <div class="song-mix-scroll" tabindex="0" aria-label="트랙 채널">
              <div class="song-mix-channels" id="song-mix-channels"></div>
            </div>
            <div class="song-mix-buses">
              <fieldset class="song-mix-strip master">
                <legend>마스터</legend>
                <label>레벨 (dB) <input type="number" id="song-mix-master-db" min="-60" max="12" step="any" required></label>
              </fieldset>
              <fieldset class="song-mix-strip return">
                <legend>리턴 A · 룸</legend>
                <label class="song-mix-check"><input type="checkbox" id="song-mix-return-enabled"> 사용</label>
                <label>레벨 (dB) <input type="number" id="song-mix-return-db" min="-60" max="12" step="any" required></label>
                <label>감쇠 시간 (초) <input type="number" id="song-mix-return-decay" min="0.1" max="8" step="any" required></label>
              </fieldset>
            </div>
          </div>
          <p class="song-mix-help">병렬 룸 리턴으로 보낼 신호의 비율을 센드 A에서 조절합니다. 랙·소스의 지연을 입력하면 인서트 지연과 함께 트랙 간 보상에 반영됩니다.</p>
          <p class="song-status" id="song-mix-status" role="status"></p>
        </details>
        <details class="song-section song-map song-export" id="song-export">
          <summary>WAV · 스템 내보내기</summary>
          <div class="song-export-body">
            <p>모든 파일은 1마디 시작에서 출발하며 잔향을 포함한 길이가 같습니다. 스템에는 트랙 믹서 설정이 반영됩니다.</p>
            <fieldset class="song-export-options" id="song-export-options" aria-label="WAV 내보내기 설정">
              <label>내보낼 파일
                <select id="song-export-mode">
                  <option value="master">마스터 WAV</option>
                  <option value="stems">마스터 + 트랙 · 리턴 스템</option>
                </select>
              </label>
              <label>샘플 레이트
                <select id="song-export-rate">
                  <option value="44100">44.1 kHz</option>
                  <option value="48000" selected>48 kHz</option>
                  <option value="96000">96 kHz</option>
                </select>
              </label>
              <label>WAV 형식
                <select id="song-export-format">
                  <option value="pcm16">PCM 16비트</option>
                  <option value="pcm24" selected>PCM 24비트</option>
                  <option value="float32">Float32</option>
                </select>
              </label>
              <label>잔향 (초) <input type="number" id="song-export-tail" min="0" max="30" step="any" value="2" required></label>
            </fieldset>
            <div class="song-controls">
              <button type="button" class="button primary compact" id="song-export-start">WAV 만들기</button>
              <button type="button" class="button secondary compact" id="song-export-cancel" hidden>취소</button>
            </div>
            <p class="song-status" id="song-export-status" role="status"></p>
            <ul class="song-export-results" id="song-export-results" aria-label="준비된 WAV 파일"></ul>
          </div>
        </details>
        <div class="song-detail">
        <div class="song-editors">
          <div class="song-section song-clip-editor">
            <div class="song-timeline-top"><h2 id="song-edit-title">클립</h2></div>
            <div id="song-track-actions" class="song-controls song-track-actions"></div>
            <p id="song-clip-empty" class="song-status"></p>
            <form id="song-clip-form" class="song-form" hidden>
              <label class="song-span">클립 이름 <input id="song-clip-name" type="text" maxlength="120" autocomplete="off"></label>
              <label>시작 (틱) <input type="number" id="song-clip-start" min="0" required></label>
              <label>길이 (틱) <input type="number" id="song-clip-length" min="1" required></label>
              <div class="song-controls song-span">
                <button class="button secondary compact" id="song-apply-clip">클립 적용</button>
                <button type="button" class="button danger-button compact" id="song-delete-clip">클립 삭제</button>
              </div>
            </form>
            <div class="song-form song-clip-tools" id="song-clip-tools" hidden>
              <label>분할 위치 (절대 틱) <input type="number" id="song-split-tick" step="1"></label>
              <label>총 반복 횟수 <input type="number" id="song-repeat-count" min="2" max="16" value="2"></label>
              <div class="song-controls song-span">
                <button type="button" class="button secondary compact" id="song-use-split-playhead">재생 위치 사용</button>
                <button type="button" class="button secondary compact" id="song-split-clip">분할</button>
                <button type="button" class="button secondary compact" id="song-repeat-clip">반복 배치</button>
              </div>
            </div>
            <form class="song-form song-clip-tools" id="song-fade-form" hidden>
              <label>페이드 인 (틱) <input type="number" id="song-fade-in" min="0" step="1" required></label>
              <label>페이드 아웃 (틱) <input type="number" id="song-fade-out" min="0" step="1" required></label>
              <div class="song-controls song-span">
                <button class="button secondary compact" id="song-apply-fades">페이드 적용</button>
                <span class="song-envelope-summary" id="song-envelope-summary" hidden>분할된 페이드가 적용되었습니다.</span>
              </div>
            </form>
          </div>
          <details class="song-section song-map">
            <summary>템포와 박자</summary>
            <div class="song-form">
              <label>기준 마디 <input type="number" id="song-map-bar" min="1" value="1"></label>
              <label>템포 (BPM) <input type="number" id="song-tempo" min="20" max="300" step="0.1"></label>
              <label>박자 분자 <input type="number" id="song-meter-numerator" min="1" max="12"></label>
              <label>박자 분모
                <select id="song-meter-denominator"><option>2</option><option>4</option><option>8</option><option>16</option></select>
              </label>
              <div class="song-controls song-span">
                <button type="button" class="button secondary compact" id="song-apply-tempo">템포 적용</button>
                <button type="button" class="button secondary compact" id="song-apply-meter">박자 적용</button>
              </div>
              <ul id="song-map-points" class="song-map-points song-span"></ul>
            </div>
          </details>
          <details class="song-section song-map" id="song-automation" hidden>
            <summary>랙 오토메이션</summary>
            <form class="song-form" id="song-automation-form">
              <label class="song-span">대상 <select id="song-automation-target"></select></label>
              <label>위치 (절대 틱) <input type="number" id="song-automation-tick" min="0" required></label>
              <label><span id="song-automation-value-label">값</span><input type="number" id="song-automation-value" step="any" required></label>
              <div class="song-controls song-span">
                <button type="button" class="button secondary compact" id="song-use-automation-playhead">재생 위치 사용</button>
                <button class="button secondary compact" id="song-apply-automation">지점 적용</button>
              </div>
              <ul id="song-automation-points" class="song-map-points song-span"></ul>
            </form>
          </details>
        </div>
        <section class="song-section song-piano" id="song-piano" hidden aria-label="피아노롤">
          <div class="song-timeline-top"><h2>피아노롤</h2><p id="song-piano-name"></p></div>
          <p class="song-status" id="song-piano-help">그리드를 눌러 노트를 추가합니다. 키보드로는 방향키와 Enter를 사용합니다.</p>
          <div class="song-piano-scroll">
            <div class="song-piano-body" id="song-piano-body">
              <div class="song-keys" id="song-piano-keys" aria-hidden="true"></div>
              <div class="song-piano-grid" id="song-piano-grid" tabindex="0" aria-label="노트 그리드" aria-describedby="song-piano-help song-note-cursor"></div>
            </div>
          </div>
          <form id="song-note-form" class="song-form song-note-form">
            <label>음높이 (MIDI) <input type="number" id="song-note-pitch" min="0" max="127" required></label>
            <label>시작 (틱) <input type="number" id="song-note-start" min="0" required></label>
            <label>길이 (틱) <input type="number" id="song-note-length" min="1" required></label>
            <label>벨로시티 <input type="number" id="song-note-velocity" min="0" max="1" step="0.01" required></label>
            <div class="song-controls song-span">
              <button type="button" class="button secondary compact" id="song-note-add">노트 추가</button>
              <button class="button secondary compact" id="song-note-apply">선택 노트 적용</button>
              <button type="button" class="button danger-button compact" id="song-note-delete">노트 삭제</button>
            </div>
          </form>
          <span id="song-note-cursor" class="song-sr" aria-live="polite"></span>
        </section>
        </div>
        <input type="file" id="song-rack-file" accept=".json,application/json" hidden>
        <input type="file" id="song-audio-file" accept=".wav,.wave,.flac,.mp3,.ogg,.oga,.opus,audio/wav,audio/flac,audio/mpeg,audio/ogg" hidden>
      </div>`, 'text/html');
    host.replaceChildren(...layout.body.childNodes);

    const $ = selector => host.querySelector(selector);
    const setValue = (selector, value) => { $(selector).value = value; };
    const number = selector => $(selector).valueAsNumber;
    let compiled = model.compile(model.create()), dirty = false;
    let done = [], undone = [], recoveryToken = null;
    let recoveryLoading = true, recoveryWritable = false, savingRecovery = false, pendingRecovery = null;
    let recoveryReady;
    let selectedTrack = null, selectedClip = null, selectedNote = null, cursorTick = 0;
    let cursor = {pitch:60, tick:0}, pianoClip = null, frame = 0, busy = '';
    let importTrack = null, fileRequest = 0, playRequest = 0, pausedLoop;
    let recording = null, exportJob = null;
    const exportStart = $('#song-export-start'), exportCancel = $('#song-export-cancel');
    const exportOptions = $('#song-export-options'), exportResults = $('#song-export-results');
    const pressedNotes = new Map();
    let audio;
    audio = root.FormantSongAudio.create({onStateChange: state => {
      if (!audio) return;
      updateTransport(state);
      if (state.state === 'ended' && recording) void finishRecording();
    }});
    const currentTrack = () => compiled.song.tracks.find(track => track.id === selectedTrack);
    const currentClip = () => currentTrack()?.clips.find(clip => clip.id === selectedClip);
    const copy = value => root.FormantCore.clone(value);
    const newId = prefix => [prefix, ...root.crypto.getRandomValues(new Uint32Array(3))].join('-');

    function report(message = '', error = false, selector = '#song-status') {
      const status = $(selector);
      status.textContent = message;
      status.classList.toggle('error', error);
    }

    function handleError(error) { report(error.message || String(error), true); }

    function recoveryStatus(state, message = '') {
      $('#song-recovery-status').dataset.state = state;
      report(message, state === 'error', '#song-recovery-status');
    }

    async function saveRecovery() {
      savingRecovery = true;
      try {
        while (pendingRecovery) {
          const latest = pendingRecovery;
          pendingRecovery = null;
          recoveryToken = await recovery.write(latest, recoveryToken);
        }
        recoveryStatus('saved', '자동 복구 저장됨');
      } catch (error) {
        pendingRecovery = null;
        if (error.name === 'ConflictError') {
          recoveryWritable = false;
          recoveryStatus('error', '다른 탭에서 자동 복구본을 갱신했습니다. 이 탭의 변경은 곡 파일로 저장할 수 있습니다.');
        } else {
          recoveryStatus('error', '자동 복구본을 저장할 수 없습니다. 곡 파일로 저장하세요.');
        }
      } finally {
        savingRecovery = false;
      }
    }

    function queueRecovery() {
      if (!recoveryWritable) return;
      pendingRecovery = {done, current:compiled.song, undone};
      recoveryStatus('saving', '자동 복구 저장 중…');
      if (!savingRecovery) void saveRecovery();
    }

    async function restoreRecovery() {
      recoveryStatus('loading', '자동 복구본 확인 중…');
      try {
        if (!recovery) throw new Error('자동 복구 저장소를 사용할 수 없습니다.');
        const saved = await recovery.read();
        recoveryLoading = false;
        if (saved) {
          loadSong(saved.current, saved);
          recoveryToken = saved.token;
          recoveryStatus('restored', '자동 복구본을 열었습니다.');
        } else {
          render();
          recoveryStatus('idle');
        }
        recoveryWritable = true;
      } catch {
        recoveryLoading = false;
        render();
        recoveryStatus('error', '자동 복구본을 읽을 수 없습니다. 곡 파일을 열거나 저장할 수 있습니다.');
      }
    }

    function takePending() {
      return Boolean(recording) || busy === 'capture' || busy === 'finish-take';
    }

    function replaceSong(next, changed, mixOnly = false) {
      if (['playing','paused','loading'].includes(audio.position().state) && !(mixOnly && audio.applyCompiledMix(next))) {
        cursorTick = audio.position().tick;
        void Promise.resolve(audio.stop()).catch(handleError);
        if (mixOnly) report('신호 경로가 바뀌어 재생을 정지했습니다. 다음 재생부터 적용됩니다.', false, '#song-mix-status');
        else report('변경된 편곡은 다음 재생부터 적용됩니다.');
      }
      if (exportJob || exportResults.childElementCount) invalidateExport('편곡이 바뀌었습니다. WAV를 다시 만드세요.');
      compiled = next;
      dirty = changed;
      if (mixOnly) {
        renderMixer();
        updateTransport();
      } else {
        normalizeSelection();
        render();
      }
    }

    function edit(mutator, mixOnly = false) {
      try {
        if (recoveryLoading) return false;
        if (takePending()) throw new Error('녹음이나 캡처가 끝난 뒤 편곡을 변경하세요.');
        const {song} = compiled;
        const draft = mixOnly
          ? {...song, mix:copy(song.mix), tracks:song.tracks.map(track => ({...track,mix:{...track.mix}}))}
          : {...copy({...song,assets:[]}), assets:song.assets.map(asset => ({...asset}))};
        mutator(draft);
        const next = model.compile(draft);
        if (mixOnly) report('', false, '#song-mix-status');
        if (sameSong(song, next.song)) return true;
        const past = [...done, song];
        done = root.FormantSongRecovery?.bound({done:past, current:next.song, undone:[]}).done ?? past.slice(-20);
        undone = [];
        replaceSong(next, true, mixOnly);
        queueRecovery();
        return true;
      } catch (error) {
        if (mixOnly) report(error.message || String(error), true, '#song-mix-status');
        else handleError(error);
        return false;
      }
    }

    function moveHistory(redo) {
      if (recoveryLoading || takePending()) return;
      const target = (redo ? undone : done).at(-1);
      if (!target) return;
      try {
        const next = model.compile(target);
        const {song} = compiled;
        done = redo ? [...done, song] : done.slice(0, -1);
        undone = redo ? undone.slice(0, -1) : [...undone, song];
        replaceSong(next, true);
        queueRecovery();
        report(redo ? '변경을 다시 적용했습니다.' : '마지막 변경을 취소했습니다.');
      } catch (error) { handleError(error); }
    }

    function normalizeSelection() {
      const track = currentTrack() || compiled.song.tracks[0];
      selectedTrack = track?.id ?? null;
      if (!currentClip()) selectedClip = track?.clips[0]?.id ?? null;
      if (!currentClip()?.notes?.[selectedNote]) selectedNote = null;
      cursorTick = Math.min(cursorTick, compiled.lengthTicks);
    }

    function timeLabel(tick) {
      const index = compiled.barStarts.findIndex((start, i) => i && start > tick);
      if (index === -1) return (compiled.song.bars + 1) + '.1';
      const barTick = compiled.barStarts[index - 1];
      const meter = compiled.song.meters.filter(point => point.bar <= index).at(-1);
      return index + '.' + (Math.floor((tick - barTick) / (PPQ * 4 / meter.denominator)) + 1);
    }

    function positionTick(state = audio.position()) {
      return ['playing','paused','loading','ended'].includes(state.state) ? state.tick : cursorTick;
    }

    function updateTransport(state = audio.position()) {
      const active = state.state === 'playing';
      const tick = positionTick(state);
      const armed = Boolean(recording);
      const lockHistory = recoveryLoading || takePending();
      $('#song-undo').disabled = lockHistory || !done.length;
      $('#song-redo').disabled = lockHistory || !undone.length;
      $('#song-position').textContent = timeLabel(Math.max(0, tick));
      $('#song-timeline').style.setProperty('--song-playhead', 100 * tick / compiled.lengthTicks + '%');
      $('#song-play').disabled = !supportsAudio || armed || active || state.state === 'loading' || Boolean(busy) || !compiled.song.tracks.some(track => track.clips.length);
      $('#song-pause').disabled = !active || armed;
      $('#song-stop').disabled = !active && !['paused','loading'].includes(state.state) && !tick;
      const record = $('#song-record-notes');
      const noteArmed = recording?.type === 'notes', audioArmed = recording?.type === 'audio';
      record.disabled = !supportsAudio || audioArmed || (!noteArmed && (Boolean(busy) || !canRecord(currentTrack())));
      record.textContent = noteArmed ? '노트 녹음 마치기' : '노트 녹음';
      record.setAttribute('aria-pressed', String(noteArmed));
      const recordAudio = $('#song-record-audio');
      recordAudio.disabled = !supportsAudio || noteArmed ||
        (!audioArmed && (Boolean(busy) || !active || currentTrack()?.type !== 'rack' || $('#song-loop-enabled').checked));
      recordAudio.textContent = audioArmed ? '오디오 녹음 마치기' : '랙 오디오 녹음';
      recordAudio.setAttribute('aria-pressed', String(audioArmed));
      $('#song-record-keys').hidden = !noteArmed || !active;
      const capture = $('#song-capture-rack');
      if (capture) capture.disabled = !supportsAudio || armed || Boolean(busy);
      exportStart.disabled = !supportsAudio || armed || Boolean(busy || exportJob) || !compiled.song.tracks.some(track => track.clips.length);
      if (state.error) report(state.error, true);
      if (!active || host.hidden) {
        root.cancelAnimationFrame(frame);
        frame = 0;
      } else if (!frame) frame = root.requestAnimationFrame(updatePlayhead);
    }

    function updatePlayhead() {
      frame = 0;
      updateTransport();
    }

    async function seek(tick) {
      if (recording) return report('노트 녹음을 마친 뒤 재생 위치를 옮길 수 있습니다.', true);
      cursorTick = Math.max(0, Math.min(compiled.lengthTicks, Math.round(tick)));
      try {
        await audio.seek(cursorTick);
        updateTransport();
      } catch (error) { handleError(error); }
    }

    function renderTimeline() {
      const {barStarts, lengthTicks, song} = compiled;
      const timeline = $('#song-timeline');
      timeline.style.setProperty('--song-lane-width', Math.max(500, song.bars * 34) + 'px');
      timeline.replaceChildren();
      const header = element('div', '트랙', 'song-track-head song-ruler-head');
      const ruler = element('div', undefined, 'song-ruler');
      const divisions = element('div', undefined, 'song-divisions');
      for (let bar = 1; bar <= song.bars; bar++) {
        const start = barStarts[bar - 1], width = 100 * (barStarts[bar] - start) / lengthTicks;
        const point = button(String(bar), () => {
          setValue('#song-map-bar', bar);
          renderMap();
          void seek(start);
        }, 'song-bar');
        point.style.flexBasis = width + '%';
        point.setAttribute('aria-label', bar + '마디로 이동');
        const tempo = song.tempos.find(item => item.tick === start);
        const meter = song.meters.find(item => item.bar === bar);
        if (tempo || meter) {
          point.classList.add('mapped');
          point.title = [tempo ? tempo.bpm + ' BPM' : '', meter ? meter.numerator + '/' + meter.denominator : ''].filter(Boolean).join(' · ');
        }
        ruler.append(point);
        const line = element('span');
        line.style.flexBasis = width + '%';
        divisions.append(line);
      }
      const body = element('div', undefined, 'song-tracks');
      const labels = element('div', undefined, 'song-track-labels');
      divisions.setAttribute('aria-hidden', 'true');
      body.append(divisions, element('span', undefined, 'song-playhead'));
      for (const track of song.tracks) {
        const color = track.type === 'rack' ? 'rack' : 'audio';
        const label = button(track.name, () => selectTrack(track.id, true), 'song-track-head song-track-select');
        label.classList.add(color);
        label.dataset.songTrackId = track.id;
        label.classList.toggle('selected', track.id === selectedTrack);
        label.setAttribute('aria-pressed', String(track.id === selectedTrack));
        label.prepend(element('small', track.type === 'rack' ? '랙' : '오디오', 'song-track-kind'));
        labels.append(label);
        const lane = element('div', undefined, 'song-track-lane ' + color);
        lane.dataset.songTrackLane = track.id;
        lane.classList.toggle('selected', track.id === selectedTrack);
        lane.addEventListener('dblclick', event => {
          if (event.target !== lane || track.type !== 'rack') return;
          const bounds = lane.getBoundingClientRect();
          const tick = (event.clientX - bounds.left) / bounds.width * lengthTicks;
          selectTrack(track.id);
          addNoteClip(Math.max(0, Math.round(tick / gridTicks) * gridTicks));
        });
        for (const clip of track.clips) {
          const block = button(clip.name, () => { if (!block.dragged) selectClip(track.id, clip.id, true); }, 'song-clip');
          block.classList.add(color);
          const chosen = track.id === selectedTrack && clip.id === selectedClip;
          block.dataset.songClipId = clip.id;
          block.classList.toggle('selected', chosen);
          block.style.left = 100 * clip.startTick / lengthTicks + '%';
          block.style.width = 100 * clip.lengthTicks / lengthTicks + '%';
          block.setAttribute('aria-pressed', String(chosen));
          block.setAttribute('aria-label', clip.name + ', ' + timeLabel(clip.startTick));
          block.title = clip.name + ' · ' + timeLabel(clip.startTick);
          if (track.type === 'rack') block.append(noteThumbnail(clip));
          else block.append(element('small', clip.gainEnvelope ? '오디오 · 페이드' : '오디오'));
          enableClipDrag(block, track, clip, lane);
          lane.append(block);
        }
        body.append(lane);
      }
      if (!song.tracks.length) body.append(element('p', '랙 또는 오디오 트랙을 추가하세요.', 'song-empty'));
      timeline.append(header, ruler, labels, body);
    }

    function noteThumbnail(clip) {
      const miniature = element('span', undefined, 'song-clip-notes');
      miniature.setAttribute('aria-hidden', 'true');
      for (const note of clip.notes.slice(0, 100)) {
        const line = element('span');
        line.style.left = 100 * note.tick / clip.lengthTicks + '%';
        line.style.width = 100 * note.durationTicks / clip.lengthTicks + '%';
        line.style.top = 100 - 100 * (note.pitch % 12) / 12 + '%';
        miniature.append(line);
      }
      return miniature;
    }

    function enableClipDrag(block, track, clip, lane) {
      let drag, moved = false;
      function cancel() {
        drag = null;
        block.style.left = 100 * clip.startTick / compiled.lengthTicks + '%';
      }
      block.addEventListener('pointerdown', event => {
        if (event.button !== 0 || !event.isPrimary) return;
        block.dragged = moved = false;
        drag = {x:event.clientX, id:event.pointerId, song:compiled.song};
        block.setPointerCapture(event.pointerId);
      });
      block.addEventListener('pointermove', event => {
        if (!drag || event.pointerId !== drag.id || drag.song !== compiled.song) return;
        if (!moved && Math.abs(event.clientX - drag.x) < 5) return;
        block.dragged = moved = true;
        const delta = (event.clientX - drag.x) / lane.clientWidth * compiled.lengthTicks;
        drag.tick = Math.max(0, Math.min(compiled.lengthTicks - clip.lengthTicks, Math.round((clip.startTick + delta) / gridTicks) * gridTicks));
        block.style.left = 100 * drag.tick / compiled.lengthTicks + '%';
      });
      block.addEventListener('pointerup', event => {
        if (!drag || event.pointerId !== drag.id) return;
        const {song, tick} = drag;
        cancel();
        root.setTimeout(() => { block.dragged = false; }, 0);
        if (!moved || tick === undefined || song !== compiled.song || tick === clip.startTick) return;
        selectedTrack = track.id;
        selectedClip = clip.id;
        edit(draft => { findClip(draft).startTick = tick; });
        focusSelection();
      });
      block.addEventListener('pointercancel', () => { cancel(); block.dragged = false; });
    }

    function focusSelection(trackOnly = false) {
      const id = trackOnly ? selectedTrack : selectedClip ?? selectedTrack;
      const selector = id === selectedClip ? '[data-song-clip-id]' : '[data-song-track-id]';
      const item = Array.from(host.querySelectorAll(selector)).find(node =>
        (node.dataset.songClipId ?? node.dataset.songTrackId) === id);
      item?.focus({preventScroll:true});
    }

    function selectTrack(id, focus = false) {
      selectedClip = selectedTrack === id ? selectedClip : null;
      selectedTrack = id;
      selectedNote = null;
      normalizeSelection();
      render();
      if (focus) focusSelection(true);
    }

    function selectClip(track, clip, focus = false) {
      selectedTrack = track;
      selectedClip = clip;
      selectedNote = null;
      render();
      if (focus) focusSelection();
    }

    function findTrack(draft, id = selectedTrack) { return draft.tracks.find(track => track.id === id); }
    function findClip(draft) { return findTrack(draft).clips.find(clip => clip.id === selectedClip); }

    function addTrack(type) {
      const id = newId('track'), name = (type === 'rack' ? '랙 ' : '오디오 ') + (compiled.song.tracks.filter(track => track.type === type).length + 1);
      const track = {id, name, type, clips:[]};
      if (type === 'rack') track.patch = model.createRack(name);
      if (edit(draft => { draft.tracks.push(track); })) selectTrack(id);
    }

    function newClipPosition(track) {
      const tick = Math.round(positionTick());
      if (tick === compiled.lengthTicks) return 0;
      const occupying = track.clips.filter(clip => clip.startTick <= tick && clip.startTick + clip.lengthTicks > tick);
      return Math.min(compiled.lengthTicks - 1, Math.max(tick, ...occupying.map(clip => clip.startTick + clip.lengthTicks)));
    }

    function addNoteClip(start = newClipPosition(currentTrack())) {
      const track = currentTrack();
      const id = newId('clip');
      const lengthTicks = Math.min(PPQ * 4, compiled.lengthTicks - start);
      if (lengthTicks < 1) return;
      if (edit(draft => {
        findTrack(draft).clips.push({id, name:'노트 ' + (track.clips.length + 1), startTick:start, lengthTicks, notes:[]});
      })) selectClip(track.id, id);
    }

    function selectFile(selector) {
      $(selector).value = '';
      $(selector).click();
    }

    function renderClipEditor() {
      const track = currentTrack(), clip = currentClip();
      $('#song-edit-title').textContent = track ? track.name : '클립';
      const actions = $('#song-track-actions');
      actions.replaceChildren();
      if (track) {
        if (track.type === 'rack') {
          const noteClip = button('+ 노트 클립', () => addNoteClip());
          noteClip.id = 'song-add-note-clip';
          actions.append(noteClip);
          if (onOpenRack) actions.append(button('랙 편집', () => openRack(track)));
          if (getRackPatch) actions.append(button('Studio 패치 가져오기', () => {
            const patch = getRackPatch();
            if (patch) edit(draft => replaceRackPatch(findTrack(draft, track.id), patch));
          }));
          actions.append(button('패치 불러오기', () => {
            importTrack = track.id;
            selectFile('#song-rack-file');
          }));
          const capture = button('랙 오디오 캡처', () => void captureRack(track));
          capture.id = 'song-capture-rack';
          actions.append(capture);
        } else {
          const importButton = button('+ 오디오 클립', () => {
            importTrack = track.id;
            selectFile('#song-audio-file');
          });
          importButton.id = 'song-add-audio-clip';
          actions.append(importButton);
        }
        actions.append(button('트랙 삭제', () => removeTrack(track), 'button danger-button compact'));
      }
      const form = $('#song-clip-form');
      form.hidden = !clip;
      $('#song-clip-tools').hidden = !clip;
      $('#song-fade-form').hidden = !clip || track.type !== 'audio';
      $('#song-clip-empty').hidden = Boolean(clip);
      $('#song-clip-empty').textContent = track ? '클립을 추가하면 여기에 길이와 시작점이 표시됩니다.' : '트랙을 선택하세요.';
      if (!clip) return;
      setValue('#song-clip-name', clip.name);
      setValue('#song-clip-start', clip.startTick);
      setValue('#song-clip-length', clip.lengthTicks);
      $('#song-clip-start').max = compiled.lengthTicks - 1;
      $('#song-clip-length').max = compiled.lengthTicks;
      const split = $('#song-split-tick');
      split.min = clip.startTick + 1;
      split.max = clip.startTick + clip.lengthTicks - 1;
      $('#song-split-clip').disabled = $('#song-use-split-playhead').disabled = clip.lengthTicks < 2;
      const position = Math.round(positionTick());
      setValue('#song-split-tick', position > clip.startTick && position < clip.startTick + clip.lengthTicks
        ? position : clip.startTick + Math.floor(clip.lengthTicks / 2));
      const repetitions = Math.floor((compiled.lengthTicks - clip.startTick) / clip.lengthTicks);
      $('#song-repeat-count').max = Math.max(2, Math.min(16, repetitions));
      $('#song-repeat-clip').disabled = repetitions < 2;
      if (number('#song-repeat-count') > Math.max(2, repetitions)) setValue('#song-repeat-count', 2);
      if (track.type === 'audio') renderFades(clip);
    }

    function renderFades(clip) {
      const points = clip.gainEnvelope;
      const firstUnity = points?.find(point => point.gain === 1);
      const lastUnity = points?.findLast(point => point.gain === 1);
      setValue('#song-fade-in', points?.[0].gain === 0 && firstUnity ? firstUnity.tick : 0);
      setValue('#song-fade-out', points?.at(-1).gain === 0 && lastUnity ? clip.lengthTicks - lastUnity.tick : 0);
      $('#song-fade-in').max = $('#song-fade-out').max = clip.lengthTicks;
      $('#song-envelope-summary').hidden = !points || (Boolean(firstUnity) &&
        [0,1].includes(points[0].gain) && [0,1].includes(points.at(-1).gain));
    }

    function requireAutomationTargets(track, patch) {
      const lanes = track.automation ?? [];
      if (!lanes.length) return;
      const check = root.FormantCore.validatePatch(patch);
      if (!check.valid) throw new Error(check.errors[0]);
      const targets = new Set(model.automationTargets(patch).map(automationKey));
      const invalid = lanes.find(lane => !targets.has(automationKey(lane)));
      if (invalid) throw new Error(invalid.nodeId + '.' + invalid.paramId +
        ' 오토메이션 대상이 바뀝니다. 랙 변경을 되돌리거나 곡에서 해당 지점을 먼저 삭제하세요.');
    }

    function replaceRackPatch(track, patch) {
      if (!track) throw new Error('편집할 트랙이 없습니다.');
      requireAutomationTargets(track, patch);
      track.patch = patch;
    }

    function openRack(track) {
      if (recording || busy) return;
      onOpenRack(copy(track.patch), patch => {
        requireAutomationTargets(currentTrack()?.id === track.id ? currentTrack() : track, patch);
        return edit(draft => replaceRackPatch(findTrack(draft, track.id), patch));
      }, track.name);
    }

    function removeTrack(track) {
      if (track.clips.length && !root.confirm(track.name + '의 클립도 함께 삭제할까요?')) return;
      edit(draft => {
        draft.tracks = draft.tracks.filter(item => item.id !== track.id);
        forgetAssets(draft);
      });
    }

    function forgetAssets(draft) {
      const used = new Set(draft.tracks.flatMap(track => track.clips.map(clip => clip.assetId)));
      draft.assets = draft.assets.filter(asset => used.has(asset.id));
    }

    function renderMap() {
      const bar = Math.max(1, Math.min(compiled.song.bars, Math.round(number('#song-map-bar') || 1)));
      setValue('#song-map-bar', bar);
      const tick = compiled.barStarts[bar - 1];
      const {tempos, meters} = compiled.song;
      const tempo = tempos.filter(point => point.tick <= tick).at(-1);
      const meter = meters.filter(point => point.bar <= bar).at(-1);
      setValue('#song-tempo', tempo.bpm);
      setValue('#song-meter-numerator', meter.numerator);
      setValue('#song-meter-denominator', meter.denominator);
      const list = $('#song-map-points');
      list.replaceChildren();
      function row(name, point, type, removable) {
        const entry = element('li', name);
        if (removable) entry.append(button('삭제', () => edit(draft => {
          draft[type] = draft[type].filter(item => item[type === 'tempos' ? 'tick' : 'bar'] !== point);
        }), 'song-text-btn'));
        list.append(entry);
      }
      for (const point of tempos) row(timeLabel(point.tick) + ' · ' + point.bpm + ' BPM', point.tick, 'tempos', point.tick > 0);
      for (const point of meters) row(point.bar + '마디 · ' + point.numerator + '/' + point.denominator, point.bar, 'meters', point.bar > 1);
    }

    const automationKey = ({nodeId,paramId}) => nodeId + ':' + paramId;
    function renderAutomation(tick = number('#song-automation-tick') || 0) {
      const track = currentTrack(), section = $('#song-automation');
      const targets = track?.type === 'rack' ? model.automationTargets(track.patch) : [];
      section.hidden = !targets.length;
      if (section.hidden) return;
      const select = $('#song-automation-target'), previous = select.value;
      select.replaceChildren(...targets.map(target => {
        const option = element('option', target.label);
        option.value = automationKey(target);
        return option;
      }));
      if (targets.some(target => automationKey(target) === previous)) select.value = previous;
      const target = targets.find(item => automationKey(item) === select.value);
      const lane = track.automation?.find(item => automationKey(item) === select.value);
      const position = Math.max(0, Math.min(compiled.lengthTicks - 1, Math.round(tick)));
      $('#song-automation-tick').max = compiled.lengthTicks - 1;
      setValue('#song-automation-tick', position);
      const field = $('#song-automation-value');
      $('#song-automation-value-label').textContent = target.unit ? '값 (' + target.unit + ')' : '값';
      field.min = target.min;
      field.max = target.max;
      setValue('#song-automation-value', lane?.points.findLast(point => point.tick <= position)?.value ?? target.value);
      const points = $('#song-automation-points');
      points.replaceChildren(...(lane?.points ?? []).map(point => {
        const entry = element('li');
        const selectPoint = button(timeLabel(point.tick) + ' · ' + point.tick + '틱 · ' + point.value,
          () => renderAutomation(point.tick), 'song-point-select');
        const remove = button('삭제', () => edit(draft => {
          const editedTrack = findTrack(draft, track.id);
          const editedLane = editedTrack.automation.find(item => automationKey(item) === automationKey(target));
          editedLane.points = editedLane.points.filter(item => item.tick !== point.tick);
          if (!editedLane.points.length) editedTrack.automation = editedTrack.automation.filter(item => item !== editedLane);
        }), 'song-text-btn');
        remove.setAttribute('aria-label', point.tick + '틱 오토메이션 지점 삭제');
        entry.append(selectPoint, remove);
        return entry;
      }));
    }

    function exportSong() {
      if (recoveryLoading) return;
      if (takePending()) {
        return report('녹음이나 캡처가 끝난 뒤 곡을 저장하세요.', true);
      }
      download(JSON.stringify(compiled.song), safeName(compiled.song.name) + '.song.json', 'application/json');
      dirty = false;
      report('곡과 오디오 자산을 저장했습니다.');
    }

    function safeName(name) { return name.replace(/[^\w가-힣.-]+/g, '-').slice(0, 100) || 'formant'; }

    function renderMixer() {
      const channels = $('#song-mix-channels');
      const focused = channels.contains(root.document.activeElement) ? root.document.activeElement : null;
      const focusedTrack = focused?.closest('[data-song-mix-track]')?.dataset.songMixTrack;
      const {song} = compiled;
      const info = root.FormantSongAudio.compiledLatencyInfo(compiled, 48000);
      const strips = song.tracks.map(track => {
        const strip = element('fieldset', undefined, 'song-mix-strip ' + track.type);
        const legend = element('legend', track.name);
        legend.title = track.name;
        strip.dataset.songMixTrack = track.id;
        strip.append(legend, element('small', track.type === 'rack' ? '랙' : '오디오'));
        const change = (field, value) => edit(draft => { findTrack(draft, track.id).mix[field] = value; }, true);
        const toggles = element('div', undefined, 'song-mix-toggles');
        for (const [field, label] of [['mute','뮤트'], ['solo','솔로'], ['limiter','리미터']]) {
          const toggle = button(label, () => change(field, !track.mix[field]));
          toggle.dataset.songMixField = field;
          toggle.setAttribute('aria-pressed', String(track.mix[field]));
          toggles.append(toggle);
        }
        strip.append(toggles);
        for (const [field, label, min, max, step] of [
          ['gainDb','레벨 (dB)',-60,12,0.1], ['pan','팬',-1,1,0.01],
          ['sendA','센드 A',0,1,0.01], ['latencyMs','소스 지연 (ms)',0,250],
        ]) {
          const row = element('div', undefined, 'song-mix-row');
          const name = element('label', label);
          const input = element('input');
          Object.assign(input, {type:'number', min, max, step:'any', required:true, value:track.mix[field]});
          input.dataset.songMixField = field;
          name.append(input);
          row.append(name);
          if (step) {
            const fader = element('input');
            Object.assign(fader, {type:'range', min, max, step, value:track.mix[field]});
            fader.dataset.songMixField = field + '-fader';
            fader.setAttribute('aria-label', label + ' 슬라이더');
            fader.addEventListener('input', () => { input.value = fader.value; });
            fader.addEventListener('change', () => {
              if (!change(field, fader.valueAsNumber)) fader.value = input.value = track.mix[field];
            });
            row.append(fader);
          }
          input.addEventListener('change', () => {
            if (!change(field, input.valueAsNumber)) input.value = track.mix[field];
          });
          strip.append(row);
        }
        const frames = info.tracks.find(item => item.id === track.id).compensationFrames;
        const compensation = element('output', '보상 +' + (1000 * frames / info.sampleRate).toFixed(2) + ' ms', 'song-mix-compensation');
        compensation.dataset.songMixCompensation = '';
        strip.append(compensation);
        return strip;
      });
      channels.replaceChildren(...(strips.length ? strips : [element('p', '트랙을 추가하면 채널이 표시됩니다.', 'song-empty')]));
      if (focusedTrack && focused.dataset.songMixField) {
        channels.querySelector(`[data-song-mix-track="${focusedTrack}"] [data-song-mix-field="${focused.dataset.songMixField}"]`)
          ?.focus({preventScroll:true});
      }
      setValue('#song-mix-master-db', song.mix.masterDb);
      $('#song-mix-return-enabled').checked = song.mix.returnA.enabled;
      setValue('#song-mix-return-db', song.mix.returnA.gainDb);
      setValue('#song-mix-return-decay', song.mix.returnA.decaySeconds);
    }

    function invalidateExport(message = '') {
      exportJob?.abort();
      exportCancel.disabled = Boolean(exportJob);
      exportResults.replaceChildren();
      report(message, false, '#song-export-status');
    }

    async function exportWav() {
      if (exportStart.disabled) return;
      invalidateExport();
      const job = new AbortController();
      exportJob = job;
      exportCancel.hidden = false;
      exportOptions.disabled = true;
      updateTransport();
      try {
        const {song, lengthTicks, tickToSeconds} = compiled;
        const tailSeconds = number('#song-export-tail');
        if (!Number.isFinite(tailSeconds) || tailSeconds < 0 || tailSeconds > 30) throw new Error('잔향 시간은 0~30초 사이로 지정하세요.');
        const sampleRate = Number($('#song-export-rate').value), format = $('#song-export-format').value;
        const files = [{key:'master',output:'master',label:'마스터',suffix:'master'}];
        if ($('#song-export-mode').value === 'stems') {
          files.push(...song.tracks.map((track, index) => ({
            key:track.id, output:{trackId:track.id}, label:track.name,
            suffix:'track-' + String(index + 1).padStart(2, '0') + '-' + safeName(track.name),
          })));
          if (song.mix.returnA.enabled) files.push({key:'returnA',output:'returnA',label:'리턴 A · 룸',suffix:'return-a'});
        }
        const frames = Math.round(tickToSeconds(lengthTicks) * sampleRate) + Math.round(tailSeconds * sampleRate);
        if (root.FormantWav.estimate(frames, sampleRate, format).outputBytes * files.length > stemSetMaxBytes) {
          throw new Error('WAV 세트가 256 MiB를 초과합니다. 샘플 레이트나 비트 깊이를 낮추거나 마스터 WAV만 선택하세요.');
        }
        const ready = [];
        for (const [index, file] of files.entries()) {
          report(`WAV 렌더링 중 (${index + 1}/${files.length}) · ${file.label}`, false, '#song-export-status');
          const pcm = await audio.render(song, {sampleRate, tailSeconds, output:file.output});
          job.signal.throwIfAborted();
          const blob = await root.FormantWav.encode(pcm, sampleRate, format, {signal:job.signal});
          job.signal.throwIfAborted();
          const name = safeName(song.name) + '-' + file.suffix + '.wav';
          const item = element('li');
          const save = button('저장', () => download(blob, name, 'audio/wav'));
          save.dataset.songExportOutput = file.key;
          save.dataset.songExportKind = typeof file.output === 'object' ? 'track' : file.output;
          save.setAttribute('aria-label', file.label + ' WAV 저장');
          item.append(element('span', name), save);
          ready.push(item);
        }
        exportResults.replaceChildren(...ready);
        report(`WAV ${files.length}개를 만들었습니다.`, false, '#song-export-status');
      } catch (error) {
        if (!job.signal.aborted) report(error.message || String(error), true, '#song-export-status');
      } finally {
        exportJob = null;
        exportOptions.disabled = false;
        exportCancel.hidden = true;
        exportCancel.disabled = false;
        updateTransport();
      }
    }

    function loadSong(song, saved = null) {
      if (recoveryLoading) return;
      const next = model.compile(song);
      done = saved?.done ?? [];
      undone = saved?.undone ?? [];
      report('', false, '#song-mix-status');
      selectedTrack = selectedClip = selectedNote = null;
      cursorTick = 0;
      pianoClip = null;
      void Promise.resolve(audio.stop()).catch(handleError);
      setValue('#song-loop-start', 1);
      setValue('#song-loop-end', next.song.bars);
      setValue('#song-map-bar', 1);
      $('#song-loop-enabled').checked = false;
      replaceSong(next, Boolean(saved && !sameSong(next.song, model.create())));
      if (!saved) {
        queueRecovery();
        report('편곡을 불러왔습니다.');
      }
    }

    function render() {
      const {song} = compiled;
      setValue('#song-name', song.name);
      setValue('#song-bars', song.bars);
      for (const selector of ['#song-new','#song-open','#song-save','#song-name','#song-bars']) $(selector).disabled = recoveryLoading;
      $('#song-bars').max = model.MAX_BARS ?? 128;
      for (const id of ['#song-map-bar','#song-loop-start','#song-loop-end']) {
        $(id).max = song.bars;
        if (number(id) > song.bars) setValue(id, song.bars);
      }
      $('#song-add-rack').disabled = $('#song-add-audio').disabled = recoveryLoading || song.tracks.length >= (model.MAX_TRACKS ?? 8);
      renderTimeline();
      renderClipEditor();
      renderMap();
      renderAutomation();
      renderPiano();
      renderMixer();
      updateTransport();
    }

    const rowHeight = 19;

    function updateNoteFields(clip) {
      const note = clip.notes[selectedNote], pitch = note?.pitch ?? cursor.pitch;
      const tick = Math.min(clip.lengthTicks - 1, note?.tick ?? cursor.tick);
      const duration = note?.durationTicks ?? Math.min(gridTicks, clip.lengthTicks - tick);
      setValue('#song-note-pitch', pitch);
      setValue('#song-note-start', tick);
      setValue('#song-note-length', duration);
      setValue('#song-note-velocity', note?.velocity ?? .8);
      $('#song-note-start').max = clip.lengthTicks - 1;
      $('#song-note-length').max = clip.lengthTicks;
      $('#song-note-apply').disabled = $('#song-note-delete').disabled = !note;
      $('#song-note-cursor').textContent = pitchName(pitch) + ' · ' + tick + '틱';
      const grid = $('#song-piano-grid');
      grid.style.setProperty('--song-note-cursor-x', 100 * tick / clip.lengthTicks + '%');
      grid.style.setProperty('--song-note-cursor-y', (127 - pitch) * rowHeight + 'px');
    }

    function renderPiano() {
      const track = currentTrack(), clip = currentClip();
      const hasNotes = track?.type === 'rack' && Boolean(clip);
      $('#song-piano').hidden = !hasNotes;
      if (!hasNotes) return;
      $('#song-piano-name').textContent = clip.name + ' · ' + clip.notes.length + '개 노트';
      const keys = $('#song-piano-keys'), grid = $('#song-piano-grid');
      const newView = pianoClip !== clip.id;
      if (newView) {
        pianoClip = clip.id;
        selectedNote = null;
        cursor = {pitch:clip.notes[0]?.pitch ?? 60, tick:clip.notes[0]?.tick ?? 0};
      }
      if (!keys.childElementCount) for (let pitch = 127; pitch >= 0; pitch--) {
        const key = element('span', pitchName(pitch));
        key.classList.toggle('black', [1,3,6,8,10].includes(pitch % 12));
        key.classList.toggle('octave', pitch % 12 === 0);
        keys.append(key);
      }
      const quarterPercent = 100 * PPQ / clip.lengthTicks;
      grid.style.setProperty('--song-quarter', Math.min(100, quarterPercent) + '%');
      grid.style.setProperty('--song-subdivision', Math.min(100, quarterPercent / 4) + '%');
      $('#song-piano-body').style.setProperty('--song-piano-width', Math.max(576, Math.min(4096, clip.lengthTicks / PPQ * 90)) + 'px');
      grid.replaceChildren();
      for (let index = 0; index < clip.notes.length; index++) {
        const note = clip.notes[index];
        const item = button('', () => {
          selectedNote = index;
          cursor = {tick:note.tick, pitch:note.pitch};
          for (const entry of grid.children) entry.setAttribute('aria-pressed', String(entry === item));
          updateNoteFields(clip);
        }, 'song-note');
        item.dataset.songNoteIndex = index;
        item.setAttribute('aria-label', pitchName(note.pitch) + ', ' + note.tick + '틱');
        item.setAttribute('aria-pressed', String(index === selectedNote));
        item.title = pitchName(note.pitch) + ' · ' + note.tick + '틱';
        item.style.top = (127 - note.pitch) * rowHeight + 'px';
        item.style.left = 100 * note.tick / clip.lengthTicks + '%';
        item.style.width = 100 * note.durationTicks / clip.lengthTicks + '%';
        grid.append(item);
      }
      updateNoteFields(clip);
      if (newView) $('.song-piano-scroll').scrollTop = Math.max(0, (123 - cursor.pitch) * rowHeight);
    }

    function addGridNote(tick, pitch) {
      const clip = currentClip();
      const durationTicks = Math.min(gridTicks, clip.lengthTicks - tick);
      const index = clip.notes.length;
      if (edit(draft => { findClip(draft).notes.push({tick,pitch,durationTicks,velocity:.8}); })) {
        selectedNote = index;
        cursor = {tick,pitch};
        renderPiano();
        $('#song-piano-grid').focus({preventScroll:true});
      }
    }

    function editNote(add) {
      const note = {tick:number('#song-note-start'), durationTicks:number('#song-note-length'),
        pitch:number('#song-note-pitch'), velocity:number('#song-note-velocity')};
      const index = add ? currentClip().notes.length : selectedNote;
      if (index === null) return;
      if (edit(draft => { findClip(draft).notes[index] = note; })) {
        selectedNote = index;
        cursor = {tick:note.tick,pitch:note.pitch};
        renderPiano();
        $('.song-piano-scroll').scrollTop = Math.max(0, (123 - note.pitch) * rowHeight);
      }
    }

    function deleteNote() {
      if (selectedNote === null) return;
      const index = selectedNote;
      if (edit(draft => { findClip(draft).notes.splice(index, 1); })) {
        selectedNote = null;
        renderPiano();
      }
    }

    function setNoteCursor(event) {
      const movements = {ArrowUp:[1,0],ArrowDown:[-1,0],ArrowLeft:[0,-gridTicks],ArrowRight:[0,gridTicks]};
      if (!Object.hasOwn(movements, event.key)) return;
      const clip = currentClip(), [pitch, tick] = movements[event.key];
      event.preventDefault();
      event.stopPropagation();
      selectedNote = null;
      cursor.pitch = Math.max(0, Math.min(127, cursor.pitch + pitch));
      cursor.tick = Math.max(0, Math.min(clip.lengthTicks - 1, cursor.tick + tick));
      const scroll = $('.song-piano-scroll');
      const top = (127 - cursor.pitch) * rowHeight;
      if (top < scroll.scrollTop) scroll.scrollTop = top;
      else if (top + rowHeight > scroll.scrollTop + scroll.clientHeight) scroll.scrollTop = top + rowHeight - scroll.clientHeight;
      for (const item of $('#song-piano-grid').children) item.setAttribute('aria-pressed', 'false');
      updateNoteFields(clip);
    }

    function canRecord(track) {
      const plan = compiled.tracks.find(item => item.id === track?.id)?.patchPlan;
      return Boolean(plan?.nodes.some(node => node.moduleId === 'note-input' && plan.activeNodeIds.includes(node.id)));
    }

    function recordKey(pitch, down, id) {
      if (down) {
        if (recording?.type !== 'notes' || pressedNotes.has(id) || !audio.note(pitch, true, .8, id)) return;
        pressedNotes.set(id, pitch);
      } else {
        if (!pressedNotes.delete(id)) return;
        audio.note(pitch, false, 0, id);
      }
      const active = [...pressedNotes.values()].includes(pitch);
      $('#song-record-pads').children[pitch - 60]?.setAttribute('aria-pressed', String(active));
    }

    function clearRecordKeys() {
      pressedNotes.clear();
      for (const pad of $('#song-record-pads').children) pad.setAttribute('aria-pressed', 'false');
    }

    function mountRecordKeys() {
      for (const [index, key] of playingKeys.entries()) {
        const pitch = 60 + index, id = 'pad-' + pitch;
        const pad = element('button', pitchName(pitch), 'song-record-pad');
        pad.type = 'button';
        pad.dataset.songRecordPitch = pitch;
        pad.setAttribute('aria-label', pitchName(pitch) + ' 연주');
        pad.setAttribute('aria-pressed', 'false');
        pad.append(element('kbd', key));
        pad.addEventListener('pointerdown', event => {
          if (event.button !== 0) return;
          pad.setPointerCapture(event.pointerId);
          recordKey(pitch, true, id);
        });
        for (const type of ['pointerup','pointercancel','lostpointercapture','blur']) {
          pad.addEventListener(type, () => recordKey(pitch, false, id));
        }
        for (const type of ['keydown','keyup']) {
          pad.addEventListener(type, event => {
            if (!['Enter',' '].includes(event.key)) return;
            event.preventDefault();
            recordKey(pitch, type === 'keydown', id);
          });
        }
        $('#song-record-pads').append(pad);
      }
      root.addEventListener('keydown', event => {
        if (host.hidden || recording?.type !== 'notes' || event.ctrlKey || event.altKey || event.metaKey ||
            event.target?.closest?.('input, textarea, select, [contenteditable=true]')) return;
        const index = playingKeys.indexOf(event.code.slice(3));
        if (!event.code.startsWith('Key') || index < 0) return;
        event.preventDefault();
        recordKey(60 + index, true, event.code);
      });
      root.addEventListener('keyup', event => {
        const pitch = pressedNotes.get(event.code);
        if (pitch === undefined) return;
        event.preventDefault();
        recordKey(pitch, false, event.code);
      });
      root.addEventListener('blur', () => {
        for (const [id,pitch] of pressedNotes) recordKey(pitch, false, id);
      });
    }

    async function recordNotes() {
      if (recording?.type === 'notes') return finishRecording();
      const track = currentTrack();
      if (recording || busy || !supportsAudio || !canRecord(track)) return;
      const armed = {type:'notes', song:compiled.song, track};
      const start = Math.round(positionTick());
      recording = armed;
      updateTransport();
      try {
        await onPlay?.();
        if (recording !== armed) return;
        const state = await audio.play(armed.song, {startTick:start === compiled.lengthTicks ? 0 : start, recordTrackId:track.id});
        if (recording === armed && state.state === 'playing') {
          report(track.name + '에서 노트를 녹음 중입니다.');
          $('#song-record-pads').firstElementChild.focus({preventScroll:true});
        }
      } catch (error) {
        if (recording === armed) {
          recording = null;
          handleError(error);
        }
      } finally { updateTransport(); }
    }

    async function recordAudio() {
      if (recording?.type === 'audio') return finishRecording();
      const track = currentTrack();
      if (recording || busy || !supportsAudio || track?.type !== 'rack' || audio.position().state !== 'playing') return;
      const armed = {type:'audio', song:compiled.song, track};
      recording = armed;
      updateTransport();
      try {
        armed.pending = audio.startAudioTake(track.id);
        await armed.pending;
        if (recording === armed) report(track.name + '의 오디오를 녹음 중입니다.');
      } catch (error) {
        if (recording === armed) {
          recording = null;
          handleError(error);
        }
      } finally { updateTransport(); }
    }

    async function finishRecording() {
      const armed = recording;
      if (!armed) return;
      recording = null;
      playRequest++;
      clearRecordKeys();
      busy = 'finish-take';
      updateTransport();
      let take;
      try {
        if (armed.type === 'audio') {
          await armed.pending;
          take = await audio.finishAudioTake();
        } else take = audio.finishNotes();
        const position = positionTick();
        await audio.stop();
        cursorTick = Math.min(compiled.lengthTicks, Math.round(position));
        if (compiled.song !== armed.song) return;
        if (!take) return report('녹음된 신호가 없습니다.');
        if (armed.type === 'audio') {
          await addAudioTake(armed.song, armed.track, take.blob, take.startTick, take.lengthTicks);
          return;
        }
        busy = '';
        const id = newId('clip');
        const {trackId,startTick,lengthTicks,notes} = take;
        if (edit(draft => {
          const target = findTrack(draft, trackId);
          target.clips.push({id,name:'노트 녹음 ' + (target.clips.length + 1),startTick,lengthTicks,notes});
        })) {
          selectClip(trackId, id);
          report(notes.length + '개 노트를 클립에 저장했습니다.');
        }
      } catch (error) {
        await Promise.resolve(audio.stop()).catch(() => {});
        handleError(error);
      } finally {
        busy = '';
        updateTransport();
      }
    }

    async function addAudioTake(source, rack, blob, startTick, lengthTicks) {
      const clipName = (rack.name + ' · 캡처').slice(0, 120);
      const asset = await model.assetFromFile(new File([blob], clipName + '.wav', {type:blob.type}));
      if (compiled.song !== source) return;
      const end = startTick + lengthTicks;
      const existing = source.tracks.find(track => track.type === 'audio' && track.clips.length < 96 &&
        track.clips.every(clip => clip.startTick >= end || clip.startTick + clip.lengthTicks <= startTick));
      const trackId = existing?.id ?? newId('track'), id = newId('clip');
      busy = '';
      if (edit(draft => {
        const target = existing ? findTrack(draft, trackId) : {id:trackId,type:'audio',name:clipName,clips:[]};
        if (!existing) draft.tracks.push(target);
        if (!draft.assets.some(item => item.id === asset.id)) draft.assets.push({...asset,origin:'rack-capture'});
        target.clips.push({id,name:clipName,startTick,lengthTicks,assetId:asset.id});
      })) {
        selectClip(trackId, id);
        report('랙 PCM을 오디오 클립에 저장했습니다.');
      }
    }

    async function captureRack(track) {
      if (recording || busy || !supportsAudio) return;
      const source = compiled.song, clip = currentClip(), position = positionTick(), sampleRate = 48000;
      const bar = Math.max(1, compiled.barStarts.findIndex(tick => tick > position));
      const startTick = clip?.startTick ?? compiled.barStarts[bar - 1];
      const endTick = clip ? clip.startTick + clip.lengthTicks : compiled.barStarts[bar];
      try {
        const duration = compiled.tickToSeconds(endTick) - compiled.tickToSeconds(startTick);
        const frames = Math.round(compiled.tickToSeconds(endTick) * sampleRate) -
          Math.round(compiled.tickToSeconds(startTick) * sampleRate);
        if (duration > 120 || root.FormantWav.estimate(frames, sampleRate, 'pcm16').outputBytes > model.MAX_AUDIO_BYTES) {
          throw new Error('캡처할 오디오 클립이 12 MiB를 초과합니다. 범위를 더 짧은 클립으로 나눠 주세요.');
        }
        busy = 'capture';
        updateTransport();
        report('랙 오디오를 렌더링 중입니다.');
        await stop();
        const pcm = await audio.captureRack(source, {trackId:track.id,startTick,endTick,sampleRate});
        const blob = await root.FormantWav.encode(pcm, sampleRate, 'pcm16');
        await addAudioTake(source, track, blob, startTick, endTick - startTick);
      } catch (error) { handleError(error); }
      finally {
        busy = '';
        updateTransport();
      }
    }

    async function play() {
      if (busy || recording) return;
      const request = ++playRequest;
      const startingSong = compiled.song;
      try {
        busy = 'play';
        updateTransport();
        const {barStarts, lengthTicks} = compiled;
        let loop;
        if ($('#song-loop-enabled').checked) {
          const first = number('#song-loop-start'), last = number('#song-loop-end');
          if (!Number.isInteger(first) || !Number.isInteger(last) || first < 1 || first > last || last > compiled.song.bars) {
            throw new Error('루프 시작과 끝 마디를 순서대로 지정하세요.');
          }
          loop = {startTick:barStarts[first - 1],endTick:barStarts[last]};
        }
        const loopKey = JSON.stringify(loop);
        await onPlay?.();
        if (request !== playRequest || compiled.song !== startingSong) return;
        const state = audio.position();
        if (state.state === 'paused' && pausedLoop === loopKey) return await audio.resume();
        const position = positionTick(state);
        const startTick = position >= lengthTicks ? 0 : position;
        pausedLoop = loopKey;
        await audio.play(compiled.song, {startTick,loop});
        report('');
      } catch (error) { handleError(error); }
      finally {
        busy = '';
        updateTransport();
      }
    }

    async function stop() {
      if (recording) return finishRecording();
      playRequest++;
      const state = audio.position();
      if (['playing','loading','paused','ended'].includes(state.state)) await audio.stop();
    }

    async function openAudio(file, trackId, source) {
      const asset = await model.assetFromFile(file);
      if (compiled.song !== source) return;
      const track = compiled.song.tracks.find(item => item.id === trackId);
      if (!track || track.type !== 'audio') return;
      const startTick = newClipPosition(track);
      const endTick = compiled.secondsToTick(compiled.tickToSeconds(startTick) + asset.duration);
      const id = newId('clip');
      const clip = {id, name:asset.name.slice(0,120), startTick,
        lengthTicks:Math.min(compiled.lengthTicks - startTick, Math.max(1, Math.ceil(endTick - startTick))), assetId:asset.id};
      if (edit(draft => {
        if (!draft.assets.some(item => item.id === asset.id)) draft.assets.push(asset);
        findTrack(draft, trackId).clips.push(clip);
      })) {
        selectClip(trackId, id);
        report('오디오 원본을 곡에 추가했습니다.');
      }
    }

    async function openRackFile(file, trackId, source) {
      if (file.size > 2 * 1024 * 1024) throw new Error('패치 파일은 2 MiB까지 불러올 수 있습니다.');
      const patch = JSON.parse(await file.text());
      if (compiled.song !== source) return;
      if (edit(draft => replaceRackPatch(findTrack(draft, trackId), patch))) report('트랙에 랙 패치를 불러왔습니다.');
    }

    async function openProjectFile(file, request, source) {
      const song = await model.readProject(file);
      if (request !== fileRequest || compiled.song !== source) return;
      if (takePending()) return report('녹음이나 캡처가 끝난 뒤 파일을 여세요.', true);
      loadSong(song);
    }

    function bindFile(selector, read, songFile = false) {
      $(selector).addEventListener('change', async event => {
        const input = event.currentTarget, file = input.files[0];
        input.value = '';
        if (!file) return;
        if (recoveryLoading) await recoveryReady;
        if (takePending()) {
          return report('녹음이나 캡처가 끝난 뒤 파일을 여세요.', true);
        }
        if (songFile && dirty && !root.confirm('저장하지 않은 편곡을 닫고 곡을 불러올까요?')) return;
        const key = songFile ? ++fileRequest : importTrack;
        try { await read(file, key, compiled.song); } catch (error) { handleError(error); }
      });
    }

    function on(selector, event, handler) { $(selector).addEventListener(event, handler); }
    function click(selector, handler) { on(selector, 'click', handler); }
    function submit(selector, handler) {
      on(selector, 'submit', event => { event.preventDefault(); handler(); });
    }

    click('#song-new', () => {
      if (recoveryLoading) return;
      if (takePending()) {
        return report('녹음이나 캡처가 끝난 뒤 새 곡을 만드세요.', true);
      }
      if (!dirty || root.confirm('저장하지 않은 편곡을 닫고 새 곡을 만들까요?')) {
        fileRequest++;
        loadSong(model.create());
        report('새 곡을 시작합니다.');
      }
    });
    click('#song-open', () => selectFile('#song-open-file'));
    click('#song-save', exportSong);
    click('#song-undo', () => moveHistory(false));
    click('#song-redo', () => moveHistory(true));
    root.addEventListener('keydown', event => {
      if (host.hidden || event.defaultPrevented || !(event.ctrlKey || event.metaKey) || event.altKey ||
          event.target?.closest?.('input, textarea, select, [contenteditable]')) return;
      const key = event.key.toLowerCase();
      if (key !== 'z' && key !== 'y') return;
      event.preventDefault();
      moveHistory(key === 'y' || event.shiftKey);
    });
    for (const [selector, setMix] of [
      ['#song-mix-master-db', (mix, value) => { mix.masterDb = value; }],
      ['#song-mix-return-enabled', (mix, value) => { mix.returnA.enabled = value; }],
      ['#song-mix-return-db', (mix, value) => { mix.returnA.gainDb = value; }],
      ['#song-mix-return-decay', (mix, value) => { mix.returnA.decaySeconds = value; }],
    ]) on(selector, 'change', event => {
      const input = event.target;
      const value = input.type === 'checkbox' ? input.checked : input.valueAsNumber;
      if (!edit(draft => setMix(draft.mix, value), true)) renderMixer();
    });
    on('#song-export-options', 'change', () => invalidateExport());
    click('#song-export-start', () => void exportWav());
    click('#song-export-cancel', () => invalidateExport('WAV 내보내기를 취소했습니다.'));
    click('#song-add-rack', () => addTrack('rack'));
    click('#song-add-audio', () => addTrack('audio'));
    click('#song-play', () => void play());
    click('#song-pause', () => {
      void Promise.resolve(audio.pause()).catch(handleError);
    });
    click('#song-stop', () => {
      if (recording) return void finishRecording();
      cursorTick = 0;
      void stop().then(() => seek(0)).catch(handleError);
    });
    click('#song-record-notes', () => void recordNotes());
    click('#song-record-audio', () => void recordAudio());
    on('#song-loop-enabled', 'change', () => updateTransport());
    on('#song-name', 'change', () => {
      if (!edit(draft => { draft.name = $('#song-name').value.trim(); })) setValue('#song-name', compiled.song.name);
    });
    on('#song-bars', 'change', () => {
      if (!edit(draft => { draft.bars = number('#song-bars'); })) setValue('#song-bars', compiled.song.bars);
    });
    on('#song-map-bar', 'change', renderMap);
    click('#song-apply-tempo', () => {
      const bar = number('#song-map-bar'), tick = compiled.barStarts[bar - 1], bpm = number('#song-tempo');
      edit(draft => {
        draft.tempos = draft.tempos.filter(point => point.tick !== tick);
        draft.tempos.push({tick,bpm});
        draft.tempos.sort((a,b) => a.tick - b.tick);
      });
    });
    click('#song-apply-meter', () => {
      const bar = number('#song-map-bar'), numerator = number('#song-meter-numerator'), denominator = Number($('#song-meter-denominator').value);
      edit(draft => {
        draft.meters = draft.meters.filter(point => point.bar !== bar);
        draft.meters.push({bar,numerator,denominator});
        draft.meters.sort((a,b) => a.bar - b.bar);
      });
    });
    submit('#song-clip-form', () => edit(draft => {
      const clip = findClip(draft), length = number('#song-clip-length');
      if (length !== clip.lengthTicks) model.resizeClip(draft, selectedTrack, selectedClip, length);
      Object.assign(clip, {name:$('#song-clip-name').value.trim(), startTick:number('#song-clip-start')});
    }));
    click('#song-use-split-playhead', () => setValue('#song-split-tick', Math.round(positionTick())));
    click('#song-split-clip', () => {
      const id = newId('clip'), trackId = selectedTrack;
      if (edit(draft => model.splitClip(draft, trackId, selectedClip, number('#song-split-tick'), id))) {
        selectClip(trackId, id);
        report('클립을 분할했습니다.');
      }
    });
    click('#song-repeat-clip', () => {
      let repeated;
      const trackId = selectedTrack;
      if (edit(draft => {
        const total = number('#song-repeat-count');
        if (!Number.isInteger(total) || total < 2 || total > 16) throw new Error('총 반복 횟수는 2–16회로 지정하세요.');
        repeated = model.repeatClip(draft, trackId, selectedClip, total - 1, () => newId('clip'));
      })) {
        selectClip(trackId, repeated[0].id);
        report('같은 클립을 타임라인에 연속 배치했습니다.');
      }
    });
    submit('#song-fade-form', () => {
      if (edit(draft => model.setClipFades(draft, selectedTrack, selectedClip,
        number('#song-fade-in'), number('#song-fade-out')))) report('클립 페이드를 적용했습니다.');
    });
    on('#song-automation-target', 'change', () => renderAutomation());
    click('#song-use-automation-playhead', () => renderAutomation(positionTick()));
    submit('#song-automation-form', () => {
      if (edit(draft => {
        const track = findTrack(draft);
        const target = model.automationTargets(track.patch)
          .find(item => automationKey(item) === $('#song-automation-target').value);
        if (!target) throw new Error('랙 오토메이션 대상을 선택하세요.');
        const {nodeId,paramId} = target;
        track.automation ??= [];
        let lane = track.automation.find(item => item.nodeId === nodeId && item.paramId === paramId);
        if (!lane) track.automation.push(lane = {nodeId,paramId,points:[]});
        const tick = number('#song-automation-tick'), value = number('#song-automation-value');
        lane.points = lane.points.filter(point => point.tick !== tick);
        lane.points.push({tick,value});
        lane.points.sort((a,b) => a.tick - b.tick);
      })) report('랙 오토메이션 지점을 적용했습니다.');
    });
    click('#song-delete-clip', () => edit(draft => {
      const track = findTrack(draft);
      track.clips = track.clips.filter(clip => clip.id !== selectedClip);
      forgetAssets(draft);
    }));
    on('#song-piano-grid', 'click', event => {
      if (event.target !== event.currentTarget) return;
      const clip = currentClip(), box = event.currentTarget.getBoundingClientRect();
      const tick = Math.min(clip.lengthTicks - 1, Math.max(0, Math.floor((event.clientX - box.left) / box.width * clip.lengthTicks / gridTicks) * gridTicks));
      const pitch = Math.max(0, Math.min(127, 127 - Math.floor((event.clientY - box.top) / rowHeight)));
      addGridNote(tick, pitch);
    });
    on('#song-piano-grid', 'keydown', event => {
      if (event.target !== event.currentTarget) {
        if (event.key === 'Delete' && event.target.dataset.songNoteIndex !== undefined) {
          event.stopPropagation();
          event.preventDefault();
          selectedNote = Number(event.target.dataset.songNoteIndex);
          deleteNote();
          $('#song-piano-grid').focus();
        }
        return;
      }
      if (event.key === 'Enter' || event.key === ' ') {
        event.stopPropagation();
        event.preventDefault();
        addGridNote(Math.min(cursor.tick, currentClip().lengthTicks - 1), cursor.pitch);
      } else setNoteCursor(event);
    });
    click('#song-note-add', () => editNote(true));
    submit('#song-note-form', () => editNote(false));
    click('#song-note-delete', deleteNote);
    bindFile('#song-open-file', openProjectFile, true);
    bindFile('#song-audio-file', openAudio);
    bindFile('#song-rack-file', openRackFile);
    mountRecordKeys();
    if (!supportsAudio) {
      exportOptions.disabled = true;
      report('곡을 편집하고 저장할 수 있습니다. 재생은 localhost 또는 HTTPS에서 실행합니다.');
      report('WAV 내보내기는 localhost 또는 HTTPS에서 실행합니다.', false, '#song-export-status');
    }
    render();
    recoveryReady = restoreRecovery();

    return Object.freeze({
      open() { render(); },
      close() {
        cursorTick = positionTick();
        root.cancelAnimationFrame(frame);
        frame = 0;
        return stop().catch(handleError);
      },
      stop,
      status() { return {...audio.position(),tick:positionTick()}; },
      getSong: () => copy(compiled.song),
      loadSong,
    });
  }

  root.FormantArrangement = Object.freeze({mount});
})(window);
