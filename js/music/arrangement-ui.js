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

  function liveEditTracks(before, after) {
    const withoutLiveFields = song => ({
      ...song, name:'', tracks:song.tracks.map(({name, clips, ...track}) => ({
        ...track, clips:clips.map(({name, startTick, notes, ...clip}) => clip),
      })),
    });
    if (!sameSong(withoutLiveFields(before), withoutLiveFields(after))) return null;
    return after.tracks.filter((track, index) => track.clips.some((clip, clipIndex) => {
      const prior = before.tracks[index].clips[clipIndex];
      return clip.startTick !== prior.startTick || JSON.stringify(clip.notes) !== JSON.stringify(prior.notes);
    })).map(track => track.id);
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
            <label class="song-count-in"><input type="checkbox" id="song-record-count-in" checked> 1마디 카운트인</label>
          </div>
          <label class="song-bars-label">전체 마디 <input type="number" id="song-bars" min="1" value="32"></label>
          <p class="song-status song-record-phase" id="song-record-phase" role="status" data-phase="idle"></p>
          <p class="song-status song-take-preview" id="song-take-preview-status" role="status"></p>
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
          <p class="song-status" id="song-drop-status" role="status">클립에서 ←·→로 16분음표 한 칸 이동 · Alt/Option을 누른 채 드래그해 복사</p>
          <p class="song-status" id="song-status" role="status"></p>
        </div>
        <section class="song-section song-takes" id="song-takes" aria-labelledby="song-take-heading" hidden>
          <div class="song-timeline-top"><h2 id="song-take-heading">테이크</h2></div>
          <div class="song-take-groups" id="song-take-groups"></div>
        </section>
        <details class="song-section song-map song-mixer" id="song-mixer">
          <summary>믹서</summary>
          <div class="song-mix-layout">
            <div class="song-mix-scroll" tabindex="0" aria-label="트랙 채널">
              <div class="song-mix-channels" id="song-mix-channels"></div>
            </div>
            <div class="song-mix-buses">
              <fieldset class="song-mix-strip master">
                <legend>마스터</legend>
                <div id="song-mix-master-meter"></div>
                <label>레벨 (dB) <input type="number" id="song-mix-master-db" min="-60" max="12" step="any" required></label>
              </fieldset>
              <fieldset class="song-mix-strip return">
                <legend>리턴 A · 룸</legend>
                <div id="song-mix-return-meter"></div>
                <label class="song-mix-check"><input type="checkbox" id="song-mix-return-enabled"> 사용</label>
                <label>레벨 (dB) <input type="number" id="song-mix-return-db" min="-60" max="12" step="any" required></label>
                <label>감쇠 시간 (초) <input type="number" id="song-mix-return-decay" min="0.1" max="8" step="any" required></label>
              </fieldset>
            </div>
          </div>
          <p class="song-mix-help">좌·우 샘플 피크를 dBFS로 표시합니다. 마스터는 청취 리미터 전 신호를 측정합니다. 센드 A는 룸 리턴에 보낼 신호의 비율이며, 소스 지연과 인서트 지연은 트랙 간 보상에 반영됩니다.</p>
          <p class="song-status" id="song-mix-status" role="status"></p>
        </details>
        <details class="song-section song-map song-export" id="song-export">
          <summary>WAV · 스템 내보내기</summary>
          <div class="song-export-body">
            <p>마스터와 스템은 선택한 구간의 시작을 공유하며 잔향을 포함한 길이가 같습니다.</p>
            <fieldset class="song-export-options" id="song-export-options" aria-label="WAV 내보내기 설정">
              <label>내보낼 파일
                <select id="song-export-mode">
                  <option value="master">마스터 WAV</option>
                  <option value="stems">마스터 + 선택 스템</option>
                </select>
              </label>
              <label>구간
                <select id="song-export-range">
                  <option value="song">곡 전체</option>
                  <option value="bars">마디 범위</option>
                </select>
              </label>
              <label data-export-bar hidden>시작 마디 <input type="number" id="song-export-first-bar" min="1" step="1" value="1"></label>
              <label data-export-bar hidden>끝 마디 (포함) <input type="number" id="song-export-last-bar" min="1" step="1" value="32"></label>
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
              <fieldset class="song-export-stems" id="song-export-stems" hidden>
                <legend>트랙 스템</legend>
                <div id="song-export-tracks"></div>
                <p>리턴 A를 사용하면 리턴 스템도 저장합니다.</p>
              </fieldset>
            </fieldset>
            <div class="song-controls">
              <button type="button" class="button primary compact" id="song-export-start">WAV 만들기</button>
              <button type="button" class="button secondary compact" id="song-export-cancel" hidden>취소</button>
            </div>
            <p class="song-status" id="song-export-status" role="status"></p>
            <div class="song-export-warning" id="song-export-warning" hidden>
              <p id="song-export-warning-message" role="alert"></p>
              <button type="button" class="button secondary compact" id="song-export-continue" aria-describedby="song-export-warning-message">클리핑 허용하고 계속</button>
            </div>
            <button type="button" class="button primary compact" id="song-export-zip" hidden>마스터 · 스템 ZIP 저장</button>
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
            <form class="song-form song-clip-tools" id="song-trim-form" hidden aria-label="오디오 파형 트림">
              <canvas class="song-trim-waveform song-span" id="song-trim-waveform" width="720" height="112"
                role="img" aria-label="선택한 오디오 클립의 파형과 유지 범위" aria-describedby="song-trim-status"></canvas>
              <p class="song-trim-status song-span" id="song-trim-status" role="status"></p>
              <label>유지 시작 (클립 틱) <input id="song-trim-start" type="number" min="0" step="1" required></label>
              <label>유지 끝 (클립 틱) <input id="song-trim-end" type="number" min="1" step="1" required></label>
              <div class="song-controls song-span">
                <button class="button secondary compact" id="song-apply-trim">트림 적용</button>
              </div>
            </form>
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
          <p class="song-status" id="song-piano-help">그리드나 방향키와 Enter로 노트를 추가합니다. Shift 또는 Ctrl/Cmd를 누른 채 클릭해 여러 노트를 선택합니다.</p>
          <div class="song-controls song-note-tools">
            <button type="button" class="button secondary compact" id="song-note-select-all">모든 노트 선택</button>
            <button type="button" class="button secondary compact" id="song-note-quantize">16분음표 양자화</button>
          </div>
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
    const selectedNotes = new Set();
    let trimView = null, trimAsset = null, trimResult = null, trimLoading = false, trimDrag = null;
    let cursor = {pitch:60, tick:0}, pianoClip = null, frame = 0, busy = '';
    let importTrack = null, fileRequest = 0, playRequest = 0, pausedLoop;
    let recording = null, exportJob = null;
    let takePreview = null, takeRows = [], takeActionState;
    let clipDrag = null;
    const dropStatus = $('#song-drop-status'), dropHelp = dropStatus.textContent;
    const dropPreview = element('div', undefined, 'song-drop-preview');
    dropPreview.id = 'song-drop-preview';
    dropPreview.setAttribute('aria-hidden', 'true');
    const exportStart = $('#song-export-start'), exportCancel = $('#song-export-cancel');
    const exportOptions = $('#song-export-options'), exportResults = $('#song-export-results');
    const exportWarning = $('#song-export-warning'), exportContinue = $('#song-export-continue');
    const exportZip = $('#song-export-zip'), exportTracks = $('#song-export-tracks');
    let exportArchive = null;
    const pressedNotes = new Map();
    const mixerPanel = $('#song-mixer');
    const masterMeter = peakMeter($('#song-mix-master-meter'), '마스터');
    const returnMeter = peakMeter($('#song-mix-return-meter'), '리턴 A');
    const trackMeters = new Map();
    let lastMeterPaint = -Infinity;
    mixerPanel.addEventListener('toggle', () => updateMixMeters());
    let audio;
    audio = root.FormantSongAudio.create({onStateChange: state => {
      if (!audio) return;
      if (['stopped','ended','error'].includes(state.state)) takePreview = null;
      const startingLoop = recording?.loop && state.state === 'playing' && !recording.started;
      if (startingLoop) recording.started = true;
      updateTransport(state);
      if (recording?.loop) {
        if (startingLoop && hasRecordKeys()) $('#song-record-pads').firstElementChild.focus({preventScroll:true});
      } else if (state.state === 'ended' && recording) void finishRecording();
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

    function replaceSong(next, changed, {mixOnly = false, history, selection} = {}) {
      const liveTracks = mixOnly ? null : liveEditTracks(compiled.song, next.song);
      const metadataOnly = liveTracks?.length === 0;
      if (!metadataOnly && ['playing','paused','loading'].includes(audio.position().state)) {
        const applied = mixOnly ? audio.applyCompiledMix(next) : liveTracks && audio.applyCompiledArrangement(next, liveTracks);
        if (!applied) {
          cursorTick = audio.position().tick;
          audio.stop();
          if (mixOnly) report('신호 경로가 바뀌어 재생을 정지했습니다. 다음 재생부터 적용됩니다.', false, '#song-mix-status');
          else report('변경된 편곡은 다음 재생부터 적용됩니다.');
        }
      }
      if (!metadataOnly && (exportJob || exportResults.childElementCount)) invalidateExport('편곡이 바뀌었습니다. WAV를 다시 만드세요.');
      compiled = next;
      dirty = changed;
      if (history) ({done, undone} = history);
      if (selection) {
        if (selectedClip !== selection.clipId) selectNoteIndices([]);
        selectedTrack = selection.trackId;
        selectedClip = selection.clipId;
      }
      if (mixOnly) {
        renderMixer();
        updateTransport();
      } else {
        normalizeSelection();
        render();
      }
    }

    function edit(mutator, {mixOnly = false, selection} = {}) {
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
        const history = root.FormantSongRecovery?.bound({done:past, current:next.song, undone:[]}) ??
          {done:past.slice(-20), undone:[]};
        replaceSong(next, true, {mixOnly, history, selection});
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
        const history = {done:redo ? [...done, song] : done.slice(0, -1),
          undone:redo ? undone.slice(0, -1) : [...undone, song]};
        replaceSong(next, true, {history});
        queueRecovery();
        report(redo ? '변경을 다시 적용했습니다.' : '마지막 변경을 취소했습니다.');
      } catch (error) { handleError(error); }
    }

    function normalizeSelection() {
      const owner = !currentClip() && selectedClip &&
        compiled.song.tracks.find(track => track.clips.some(clip => clip.id === selectedClip));
      const track = owner || currentTrack() || compiled.song.tracks[0];
      selectedTrack = track?.id ?? null;
      if (!currentClip()) selectedClip = track?.clips[0]?.id ?? null;
      selectNoteIndices([...selectedNotes].filter(index => currentClip()?.notes?.[index]));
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
      return ['playing','count-in','paused','loading','ended'].includes(state.state) ? state.tick : cursorTick;
    }

    function loopRange(forRecording = false) {
      if (!$('#song-loop-enabled').checked) return;
      const first = number('#song-loop-start'), last = number('#song-loop-end');
      if (!Number.isInteger(first) || !Number.isInteger(last) || first < 1 || first > last || last > compiled.song.bars) {
        throw new Error('루프 시작과 끝 마디를 순서대로 지정하세요.');
      }
      if (forRecording && last - first + 1 !== 4) throw new Error('루프 녹음은 시작부터 끝까지 4마디를 지정하세요.');
      return {startTick:compiled.barStarts[first - 1], endTick:compiled.barStarts[last]};
    }

    function updateTransport(state = audio.position()) {
      const active = state.state === 'playing';
      const countIn = state.state === 'count-in';
      const tick = positionTick(state);
      const armed = Boolean(recording);
      const loop = $('#song-loop-enabled').checked;
      const hasContent = compiled.song.tracks.some(track => track.clips.length ||
        track.takeGroups?.some(group => group.activeTakeId !== null));
      const resumable = state.state === 'paused' && Boolean(takePreview);
      for (const selector of ['#song-loop-enabled','#song-loop-start','#song-loop-end']) $(selector).disabled = armed;
      $('#song-record-count-in').disabled = !supportsAudio || armed || !loop;
      const lockHistory = recoveryLoading || takePending();
      $('#song-undo').disabled = lockHistory || !done.length;
      $('#song-redo').disabled = lockHistory || !undone.length;
      $('#song-position').textContent = timeLabel(Math.max(0, tick));
      $('#song-timeline').style.setProperty('--song-playhead', 100 * tick / compiled.lengthTicks + '%');
      $('#song-play').disabled = !supportsAudio || armed || active || state.state === 'loading' || Boolean(busy) ||
        !(hasContent || resumable);
      $('#song-pause').disabled = !active || armed;
      $('#song-stop').disabled = !armed && !takePreview && !active && !['paused','loading'].includes(state.state) && !tick;
      const record = $('#song-record-notes');
      const noteArmed = recording?.type === 'notes', audioArmed = recording?.type === 'audio';
      record.disabled = !supportsAudio || recoveryLoading || audioArmed || (!noteArmed && (Boolean(busy) || !canRecord(currentTrack())));
      record.textContent = noteArmed ? (recording.loop ? '노트 테이크 취소' : '노트 녹음 마치기') : (loop ? '노트 루프 녹음' : '노트 녹음');
      record.setAttribute('aria-pressed', String(noteArmed));
      const recordAudio = $('#song-record-audio');
      recordAudio.disabled = !supportsAudio || recoveryLoading || noteArmed ||
        (!audioArmed && (Boolean(busy) || ((!active || takePreview) && !loop) || currentTrack()?.type !== 'rack'));
      recordAudio.textContent = audioArmed ? (recording.loop ? '오디오 테이크 취소' : '오디오 녹음 마치기') :
        (loop ? '랙 오디오 루프 녹음' : '랙 오디오 녹음');
      recordAudio.setAttribute('aria-pressed', String(audioArmed));
      $('#song-record-keys').hidden = !active || !hasRecordKeys() || Boolean(recording?.loop && !recording.started);
      const phase = $('#song-record-phase');
      const phaseName = !recording?.loop ? 'idle' : countIn ? 'count-in' : active && recording.started ? 'recording' :
        recording.started ? 'saving' : 'preparing';
      phase.dataset.phase = phaseName;
      const phaseText = {
        idle:loop ? '4마디를 지정해 새 테이크를 녹음하세요.' : '',
        preparing:'테이크 준비 중…',
        'count-in':'카운트인' + (state.countInBeats ? ' · ' + state.countInBeats + '박' : ''),
        recording:'4마디 테이크 녹음 중',
        saving:'테이크 저장 중…',
      }[phaseName];
      if (phase.textContent !== phaseText) phase.textContent = phaseText;
      const capture = $('#song-capture-rack');
      if (capture) capture.disabled = !supportsAudio || armed || Boolean(busy);
      exportStart.disabled = !supportsAudio || armed || Boolean(busy || exportJob) || !hasContent;
      updateTakeActions();
      if (state.error) report(state.error, true);
      if ((!active && !countIn) || host.hidden) {
        root.cancelAnimationFrame(frame);
        frame = 0;
        updateMixMeters();
      } else if (!frame) frame = root.requestAnimationFrame(updatePlayhead);
    }

    function updatePlayhead(timestamp) {
      frame = 0;
      updateTransport();
      updateMixMeters(timestamp);
    }

    async function seek(tick) {
      if (recording) return report('노트 녹음을 마친 뒤 재생 위치를 옮길 수 있습니다.', true);
      try {
        if (takePreview) await stop();
        cursorTick = Math.max(0, Math.min(compiled.lengthTicks, Math.round(tick)));
        await audio.seek(cursorTick);
        updateTransport();
      } catch (error) { handleError(error); }
    }

    function renderTimeline() {
      const {barStarts, lengthTicks, song} = compiled;
      const timeline = $('#song-timeline');
      cancelClipDrag();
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
          const block = button(clip.name, event => {
            if (!block.dragged || !event.detail) selectClip(track.id, clip.id, true);
          }, 'song-clip');
          block.classList.add(color);
          const chosen = track.id === selectedTrack && clip.id === selectedClip;
          block.dataset.songClipId = clip.id;
          block.classList.toggle('selected', chosen);
          block.style.left = 100 * clip.startTick / lengthTicks + '%';
          block.style.width = 100 * clip.lengthTicks / lengthTicks + '%';
          block.setAttribute('aria-pressed', String(chosen));
          block.setAttribute('aria-label', clip.name + ', ' + timeLabel(clip.startTick));
          block.setAttribute('aria-keyshortcuts', 'ArrowLeft ArrowRight');
          block.title = clip.name + ' · ' + timeLabel(clip.startTick);
          if (track.type === 'rack') block.append(noteThumbnail(clip));
          else block.append(element('small', clip.gainEnvelope ? '오디오 · 페이드' : '오디오'));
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

    function locateClip(target) {
      const block = target.closest('[data-song-clip-id]');
      if (!block) return null;
      const lane = block.closest('[data-song-track-lane]');
      const trackId = lane.dataset.songTrackLane;
      const clip = findTrack(compiled.song, trackId)?.clips.find(item => item.id === block.dataset.songClipId);
      return clip && {block,lane,trackId,clip};
    }

    function tickAtPointer(lane, clientX) {
      const bounds = lane.getBoundingClientRect();
      return (clientX - bounds.left) / bounds.width * compiled.lengthTicks;
    }

    function clearDropPreview(message = dropHelp, error = false) {
      dropPreview.remove();
      report(message, error, '#song-drop-status');
    }

    function cancelClipDrag(event) {
      const drag = clipDrag;
      if (!drag || (event && event.pointerId !== drag.id)) return;
      clipDrag = null;
      if (drag.block.hasPointerCapture(drag.id)) drag.block.releasePointerCapture(drag.id);
      clearDropPreview();
    }

    function startClipDrag(event) {
      if (event.button !== 0 || !event.isPrimary || clipDrag) return;
      const source = locateClip(event.target);
      if (!source) return;
      source.block.dragged = false;
      if (takePending()) return;
      const {clientX,clientY,pointerId} = event;
      clipDrag = {...source, id:pointerId, x:clientX, y:clientY,
        offset:tickAtPointer(source.lane, clientX) - source.clip.startTick};
      source.block.setPointerCapture(pointerId);
    }

    function updateClipDrop(event) {
      const drag = clipDrag;
      if (!drag || event.pointerId !== drag.id) return;
      drag.pointer = {pointerId:event.pointerId,clientX:event.clientX,clientY:event.clientY,altKey:event.altKey};
      if (!drag.block.dragged && Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < 5) return;
      drag.block.dragged = true;
      const lane = root.document.elementFromPoint(event.clientX, event.clientY)?.closest('[data-song-track-lane]');
      if (!lane || !$('#song-timeline').contains(lane)) {
        if (drag.target !== null) clearDropPreview('클립을 놓을 트랙을 가리키세요.');
        drag.target = null;
        return;
      }
      const trackId = lane.dataset.songTrackLane;
      const snapped = Math.round((tickAtPointer(lane, event.clientX) - drag.offset) / gridTicks) * gridTicks;
      const startTick = Math.max(0, Math.min(compiled.lengthTicks - drag.clip.lengthTicks, snapped));
      const copy = event.altKey;
      if (drag.target?.trackId === trackId && drag.target.startTick === startTick && drag.target.copy === copy) return;
      const target = {trackId,startTick,copy};
      let reason = '';
      try { model.checkClipPlacement(compiled.song, drag.trackId, drag.clip.id, target); }
      catch (error) { reason = error.message; }
      drag.target = {...target,reason};
      const mode = copy ? 'copy' : 'move';
      Object.assign(dropPreview.dataset, {trackId,startTick,mode,valid:String(!reason)});
      dropPreview.style.left = 100 * startTick / compiled.lengthTicks + '%';
      dropPreview.style.width = 100 * drag.clip.lengthTicks / compiled.lengthTicks + '%';
      lane.append(dropPreview);
      const location = findTrack(compiled.song, trackId).name + ' · ' + timeLabel(startTick) + ' · ' + startTick + '틱';
      const label = (copy ? '복사' : '이동') + ' · ' + location;
      report(reason ? label + ' · ' + reason : label, Boolean(reason), '#song-drop-status');
    }

    function placeTimelineClip(source, {trackId,startTick,copy = false}) {
      if (!copy && trackId === source.trackId && startTick === source.clip.startTick) return;
      const copyId = copy ? newId('clip') : undefined;
      const selection = {trackId,clipId:copyId ?? source.clip.id};
      report('');
      if (edit(draft => model.placeClip(draft, source.trackId, source.clip.id, {trackId,startTick,copyId}), {selection})) {
        focusSelection();
      }
    }

    function finishClipDrag(event) {
      const drag = clipDrag;
      if (!drag || event.pointerId !== drag.id) return;
      updateClipDrop(event);
      cancelClipDrag();
      if (!drag.block.dragged) return;
      root.setTimeout(() => { drag.block.dragged = false; }, 0);
      if (drag.target?.reason) report(drag.target.reason, true);
      else if (drag.target) placeTimelineClip(drag, drag.target);
    }

    function handleTimelineKey(event) {
      if (event.key === 'Escape' && clipDrag) {
        event.preventDefault();
        cancelClipDrag();
        return;
      }
      if (!['ArrowLeft','ArrowRight'].includes(event.key) || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      const source = locateClip(event.target);
      if (!source) return;
      event.preventDefault();
      const startTick = source.clip.startTick + (event.key === 'ArrowLeft' ? -gridTicks : gridTicks);
      placeTimelineClip(source, {trackId:source.trackId,startTick});
    }

    function updateClipModifier(event) {
      if (event.key !== 'Alt' || !clipDrag?.pointer || !clipDrag.block.dragged) return;
      event.preventDefault();
      updateClipDrop({...clipDrag.pointer, altKey:event.altKey});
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
      selectNoteIndices([]);
      normalizeSelection();
      render();
      if (focus) focusSelection(true);
    }

    function selectClip(track, clip, focus = false) {
      selectedTrack = track;
      selectedClip = clip;
      selectNoteIndices([]);
      render();
      if (focus) focusSelection();
    }

    function findTrack(draft, id = selectedTrack) { return draft.tracks.find(track => track.id === id); }
    function findClip(draft) { return findTrack(draft).clips.find(clip => clip.id === selectedClip); }

    function compareTake(track, group, take) {
      const takeId = take?.id ?? null, label = take?.name ?? '원래 편곡';
      if (takePreview?.groupId === group.id && takePreview.trackId === track.id && takePreview.takeId === takeId) {
        cursorTick = group.startTick;
        void stop().catch(handleError);
        return;
      }
      void play({
        trackId:track.id, groupId:group.id, takeId, label:track.name + ' · ' + label,
        loop:{startTick:group.startTick,endTick:group.startTick + group.lengthTicks},
      });
    }

    function adoptTake(track, group, take) {
      if (edit(draft => model.selectTake(draft, track.id, group.id, take?.id ?? null))) {
        report((take?.name ?? '원래 편곡') + '을 채택했습니다.');
        takeRows.find(row => row.groupId === group.id && row.takeId === (take?.id ?? null))
          ?.audition.focus({preventScroll:true});
      }
    }

    function updateTakeActions() {
      const locked = recoveryLoading || takePending() || Boolean(busy);
      if (takeActionState?.locked === locked && takeActionState.preview === takePreview) return;
      takeActionState = {locked,preview:takePreview};
      $('#song-take-preview-status').textContent = takePreview ? '비교 재생 · ' + takePreview.label : '';
      for (const {row, audition, adopt, trackId, groupId, takeId, active} of takeRows) {
        const preview = takePreview?.trackId === trackId && takePreview.groupId === groupId && takePreview.takeId === takeId;
        row.dataset.auditioning = String(preview);
        audition.setAttribute('aria-pressed', String(preview));
        audition.disabled = locked || !supportsAudio;
        adopt.disabled = locked || active;
      }
    }

    function renderTakeGroups() {
      const track = currentTrack();
      const groups = track?.takeGroups ?? [];
      const panel = $('#song-takes');
      const container = $('#song-take-groups');
      panel.hidden = !groups.length;
      container.replaceChildren();
      takeRows = [];
      takeActionState = null;
      if (!groups.length) return;
      $('#song-take-heading').textContent = '테이크 · ' + track.name;
      for (const group of groups) {
        const section = element('fieldset', undefined, 'song-take-group');
        section.dataset.songTakeGroup = group.id;
        const {barStarts} = compiled;
        const endTick = group.startTick + group.lengthTicks;
        const firstBar = barStarts.indexOf(group.startTick) + 1;
        const lastBar = barStarts.indexOf(endTick);
        const label = firstBar > 0 && lastBar >= firstBar
          ? firstBar + '–' + lastBar + '마디'
          : timeLabel(group.startTick) + '부터 ' + timeLabel(endTick) + ' 직전';
        section.append(element('legend', label));
        for (const take of [null, ...group.takes]) {
          const takeId = take?.id ?? null, active = group.activeTakeId === takeId;
          const label = take?.name ?? '원래 편곡';
          const row = element('div', undefined, 'song-take-row');
          row.dataset.songTakeId = takeId ?? '';
          row.dataset.active = String(active);
          const name = element('span', label, 'song-take-name');
          if (take) {
            name.append(element('small', take.type === 'notes' ? '노트 ' + take.notes.length + '개' : '랙 PCM'));
          }
          const audition = button('비교 재생', () => compareTake(track,group,take));
          audition.dataset.songTakeAudition = '';
          audition.setAttribute('aria-label', label + ' 비교 재생');
          const adopt = button(active ? '채택됨' : '채택', () => adoptTake(track,group,take));
          adopt.dataset.songTakeAdopt = '';
          adopt.setAttribute('aria-label', label + (active ? ' 채택됨' : ' 채택'));
          row.append(name, audition, adopt);
          section.append(row);
          takeRows.push({row,audition,adopt,trackId:track.id,groupId:group.id,takeId,active});
        }
        container.append(section);
      }
    }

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
      renderTrim(track?.type === 'audio' ? clip : null);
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

    function renderTrim(clip) {
      const changed = trimView?.id !== clip?.id || trimView?.assetId !== clip?.assetId ||
        trimView?.startTick !== clip?.startTick || trimView?.lengthTicks !== clip?.lengthTicks ||
        trimView?.offsetSeconds !== clip?.offsetSeconds;
      trimView = clip;
      trimAsset = clip ? compiled.song.assets.find(asset => asset.id === clip.assetId) : null;
      $('#song-trim-form').hidden = !trimAsset;
      if (changed) trimDrag = null;
      if (!trimAsset) return;
      if (changed) {
        $('#song-trim-start').max = clip.lengthTicks - 1;
        $('#song-trim-end').max = clip.lengthTicks;
        setValue('#song-trim-start', 0);
        setValue('#song-trim-end', clip.lengthTicks);
      }
      paintTrim();
      if (!trimLoading && trimResult?.id !== trimAsset.id) void readTrimWave();
    }

    async function readTrimWave() {
      trimLoading = true;
      while (trimAsset && trimResult?.id !== trimAsset.id) {
        const {id} = trimAsset;
        try {
          const bytes = await model.verifyAsset(trimAsset);
          const Context = root.OfflineAudioContext || root.webkitOfflineAudioContext;
          const header = root.FormantAssets.audioHeader(bytes);
          const audio = await new Context(1, 1, header.sampleRate).decodeAudioData(bytes);
          if (trimAsset?.id !== id) continue;
          const channels = Array.from({length:audio.numberOfChannels}, (_, channel) => audio.getChannelData(channel));
          const bins = Math.min(4096, audio.length);
          const low = new Float32Array(bins), high = new Float32Array(bins);
          for (let bin = 0; bin < bins; bin++) {
            const start = Math.floor(bin * audio.length / bins);
            const end = Math.floor((bin + 1) * audio.length / bins);
            for (const channel of channels) {
              for (let i = start; i < end; i++) {
                if (!Number.isFinite(channel[i])) continue;
                low[bin] = Math.min(low[bin], channel[i]);
                high[bin] = Math.max(high[bin], channel[i]);
              }
            }
          }
          trimResult = {id, low, high, duration:audio.duration};
        } catch {
          if (trimAsset?.id === id) trimResult = {id};
        }
      }
      trimLoading = false;
      paintTrim();
    }

    function paintTrim() {
      if (!trimView) return;
      const {startTick, lengthTicks, offsetSeconds = 0} = trimView;
      const {tickToSeconds} = compiled;
      const sourceStart = tickToSeconds(startTick) - offsetSeconds;
      const from = number('#song-trim-start'), to = number('#song-trim-end');
      const valid = Number.isInteger(from) && Number.isInteger(to) && from >= 0 && to > from && to <= lengthTicks &&
        offsetSeconds + (tickToSeconds(startTick + from) - tickToSeconds(startTick)) < trimAsset.duration;
      $('#song-apply-trim').disabled = !valid || (from === 0 && to === lengthTicks);
      const canvas = $('#song-trim-waveform');
      const wave = trimResult?.id === trimAsset.id ? trimResult : null;
      canvas.dataset.state = wave ? (wave.low ? 'ready' : 'error') : 'loading';
      $('#song-trim-status').textContent = !valid ? '원본의 소리가 남아 있는 구간 안에서 유지 범위를 지정하세요.' :
        !wave ? '파형을 읽는 중…' : wave.low ? '경계선을 끌거나 틱을 입력해 유지 범위를 지정하세요.' :
          '파형을 읽을 수 없습니다. 틱으로 범위를 지정할 수 있습니다.';
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      const {width, height} = canvas, mid = height / 2;
      const startX = (Number.isFinite(from) ? Math.max(0, Math.min(lengthTicks, from)) : 0) / lengthTicks * width;
      const endX = (Number.isFinite(to) ? Math.max(0, Math.min(lengthTicks, to)) : lengthTicks) / lengthTicks * width;
      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = '#38504a';
      ctx.fillRect(0, mid, width, 1);
      if (wave?.low) {
        const scale = wave.low.length / wave.duration;
        ctx.fillStyle = '#8edac9';
        for (let x = 0; x < width; x++) {
          const begin = Math.max(0, Math.floor((tickToSeconds(startTick + x * lengthTicks / width) - sourceStart) * scale));
          const end = Math.min(wave.low.length, Math.ceil((tickToSeconds(startTick + (x + 1) * lengthTicks / width) - sourceStart) * scale));
          let low = 0, high = 0;
          for (let bin = begin; bin < end; bin++) {
            low = Math.min(low, wave.low[bin]);
            high = Math.max(high, wave.high[bin]);
          }
          if (low || high) ctx.fillRect(x, mid - Math.min(1, high) * mid, 1, (Math.min(1, high) - Math.max(-1, low)) * mid);
        }
      }
      ctx.fillStyle = '#111a19b3';
      ctx.fillRect(0, 0, startX, height);
      ctx.fillRect(endX, 0, width - endX, height);
      ctx.fillStyle = valid ? '#ffca9a' : '#ef948e';
      ctx.fillRect(Math.min(width - 3, startX), 0, 3, height);
      ctx.fillRect(Math.max(0, endX - 3), 0, 3, height);
    }

    function trimPointerTick(event) {
      const rect = event.currentTarget.getBoundingClientRect();
      return Math.round((event.clientX - rect.left) / rect.width * trimView.lengthTicks);
    }

    function moveTrimPointer(event) {
      if (!trimView || trimDrag?.pointerId !== event.pointerId) return;
      const tick = trimPointerTick(event);
      const start = number('#song-trim-start') || 0, end = number('#song-trim-end') || trimView.lengthTicks;
      if (trimDrag.side === 'start') setValue('#song-trim-start', Math.max(0, Math.min(tick, end - 1)));
      else setValue('#song-trim-end', Math.min(trimView.lengthTicks, Math.max(tick, start + 1)));
      paintTrim();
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
      const confirmation = track.takeGroups?.length ? '의 클립과 테이크를 함께 삭제할까요?' :
        track.clips.length ? '의 클립도 함께 삭제할까요?' : '';
      if (confirmation && !root.confirm(track.name + confirmation)) return;
      edit(draft => {
        draft.tracks = draft.tracks.filter(item => item.id !== track.id);
        forgetAssets(draft);
      });
    }

    function forgetAssets(draft) {
      const used = model.referencedAssetIds(draft);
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

    function peakMeter(view, label) {
      view.className = 'song-mix-meter';
      view.dataset.songMixMeter = '';
      const value = element('span', '−∞ dBFS', 'song-mix-meter-value');
      const overload = element('span', '과입력', 'song-mix-meter-over');
      overload.hidden = true;
      const readout = element('div', undefined, 'song-mix-meter-readout');
      readout.append(value, overload);
      view.append(readout);
      const gauges = ['L','R'].map(side => {
        const row = element('div', undefined, 'song-mix-meter-row');
        const sideLabel = element('span', side);
        sideLabel.setAttribute('aria-hidden', 'true');
        const gauge = element('meter');
        Object.assign(gauge, {min:-60, max:0, value:-60});
        gauge.setAttribute('aria-label', label + ' ' + side + ' 피크 (dBFS)');
        row.append(sideLabel, gauge);
        view.append(row);
        return gauge;
      });
      const db = sample => sample > 0 ? 20 * Math.log10(sample) : -Infinity;
      function paint({left = 0, right = 0, peak = 0, over = false} = {}) {
        view.dataset.peak = String(peak);
        view.dataset.over = String(over);
        gauges[0].value = Math.max(-60, Math.min(0, db(left)));
        gauges[1].value = Math.max(-60, Math.min(0, db(right)));
        const display = peak ? db(peak).toFixed(1) + ' dBFS' : '−∞ dBFS';
        if (value.textContent !== display) value.textContent = display;
        overload.hidden = !over;
      }
      paint();
      return paint;
    }

    function updateMixMeters(timestamp) {
      if (!mixerPanel.open || host.hidden) return;
      if (timestamp !== undefined) {
        if (timestamp - lastMeterPaint < 50) return;
        lastMeterPaint = timestamp;
      }
      const levels = audio.measureMixer();
      masterMeter(levels?.master);
      returnMeter(levels?.returnA);
      if (levels) {
        for (const track of levels.tracks) trackMeters.get(track.id)?.(track);
      } else {
        for (const paint of trackMeters.values()) paint();
      }
    }

    function renderMixer() {
      const channels = $('#song-mix-channels');
      const focused = channels.contains(root.document.activeElement) ? root.document.activeElement : null;
      const focusedTrack = focused?.closest('[data-song-mix-track]')?.dataset.songMixTrack;
      const {song} = compiled;
      const info = root.FormantSongAudio.compiledLatencyInfo(compiled, 48000);
      trackMeters.clear();
      const strips = song.tracks.map(track => {
        const strip = element('fieldset', undefined, 'song-mix-strip ' + track.type);
        const legend = element('legend', track.name);
        legend.title = track.name;
        strip.dataset.songMixTrack = track.id;
        strip.append(legend, element('small', track.type === 'rack' ? '랙' : '오디오'));
        const meter = element('div');
        trackMeters.set(track.id, peakMeter(meter, track.name));
        strip.append(meter);
        const change = (field, value) => edit(draft => { findTrack(draft, track.id).mix[field] = value; }, {mixOnly:true});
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
      updateMixMeters();
    }

    function renderExportOptions() {
      const byBar = $('#song-export-range').value === 'bars';
      for (const label of exportOptions.querySelectorAll('[data-export-bar]')) {
        label.hidden = !byBar;
        const input = label.firstElementChild;
        input.disabled = !byBar;
        input.max = compiled.song.bars;
        if (input.valueAsNumber > compiled.song.bars) input.value = compiled.song.bars;
      }
      const stems = $('#song-export-stems');
      stems.hidden = stems.disabled = $('#song-export-mode').value !== 'stems';
      const prior = new Map(Array.from(exportTracks.children, label => [label.firstElementChild.dataset.exportTrack, label]));
      const labels = compiled.song.tracks.map(track => {
        const existing = prior.get(track.id);
        if (existing?.lastChild.textContent === track.name) return existing;
        const label = element('label');
        const input = element('input');
        input.type = 'checkbox';
        input.checked = existing?.firstElementChild.checked ?? true;
        input.dataset.exportTrack = track.id;
        label.append(input, element('span', track.name));
        return label;
      });
      if (labels.length !== prior.size || labels.some((label, index) => exportTracks.children[index] !== label)) {
        exportTracks.replaceChildren(...labels);
      }
    }

    function invalidateExport(message = '') {
      exportJob?.abort();
      exportCancel.disabled = Boolean(exportJob);
      exportArchive = null;
      exportZip.hidden = true;
      exportResults.replaceChildren();
      report(message, false, '#song-export-status');
    }

    function confirmClipping(file, {peak,count}, signal) {
      signal.throwIfAborted();
      const level = (20 * Math.log10(peak)).toFixed(2);
      exportWarning.dataset.peak = peak;
      exportWarning.dataset.clippedSamples = count;
      exportWarning.hidden = false;
      $('#song-export-warning-message').textContent =
        file.label + ' · 클리핑 경고 · 피크 +' + level + ' dBFS · ' + count.toLocaleString('ko-KR') +
        '개 샘플이 범위를 초과했습니다. 이대로 계속하면 정수 WAV에서 잘립니다.';
      exportContinue.focus();
      return new Promise((resolve,reject) => {
        function abort() {
          exportContinue.removeEventListener('click', approve);
          reject(signal.reason);
        }
        function approve() {
          signal.removeEventListener('abort', abort);
          resolve();
        }
        signal.addEventListener('abort', abort, {once:true});
        exportContinue.addEventListener('click', approve, {once:true});
      }).finally(() => { exportWarning.hidden = true; });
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
        const {song, barStarts, tickToSeconds} = compiled;
        const tailSeconds = number('#song-export-tail');
        if (!Number.isFinite(tailSeconds) || tailSeconds < 0 || tailSeconds > 30) throw new Error('잔향 시간은 0~30초 사이로 지정하세요.');
        const byBar = $('#song-export-range').value === 'bars';
        const first = byBar ? number('#song-export-first-bar') : 1;
        const last = byBar ? number('#song-export-last-bar') : song.bars;
        if (!Number.isInteger(first) || !Number.isInteger(last) || first < 1 || last > song.bars || first > last) {
          throw new Error('시작과 끝 마디를 곡 범위 안에서 순서대로 지정하세요.');
        }
        const startTick = barStarts[first - 1], endTick = barStarts[last];
        const sampleRate = Number($('#song-export-rate').value), format = $('#song-export-format').value;
        const filename = safeName(song.name) + (byBar ? '-bars-' + first + '-' + last : '');
        const stems = $('#song-export-mode').value === 'stems';
        const files = [{key:'master',output:'master',label:'마스터',suffix:'master'}];
        if (stems) {
          const selected = new Set(Array.from(exportTracks.querySelectorAll('input:checked'), input => input.dataset.exportTrack));
          for (const [index,track] of song.tracks.entries()) {
            if (!selected.has(track.id)) continue;
            files.push({key:track.id, output:{trackId:track.id}, label:track.name,
              suffix:'track-' + String(index + 1).padStart(2, '0') + '-' + safeName(track.name)});
          }
          if (song.mix.returnA.enabled) files.push({key:'returnA',output:'returnA',label:'리턴 A · 룸',suffix:'return-a'});
        }
        const frames = Math.round(tickToSeconds(endTick) * sampleRate) - Math.round(tickToSeconds(startTick) * sampleRate) +
          Math.round(tailSeconds * sampleRate);
        if (root.FormantWav.estimate(frames, sampleRate, format).outputBytes * files.length > stemSetMaxBytes) {
          throw new Error('WAV 세트가 256 MiB를 초과합니다. 구간, 트랙 수, 샘플 레이트 또는 비트 깊이를 줄이세요.');
        }
        const ready = [];
        const rendering = startTick > 0 ? '앞 마디부터 WAV 렌더링 중' : 'WAV 렌더링 중';
        for (const [index, file] of files.entries()) {
          report(`${rendering} (${index + 1}/${files.length}) · ${file.label}`, false, '#song-export-status');
          const pcm = await audio.render(song, {startTick, endTick, sampleRate, tailSeconds, output:file.output});
          job.signal.throwIfAborted();
          if (format !== 'float32') {
            const clipping = await root.FormantWav.scanClipping(pcm, {signal:job.signal});
            if (clipping.count) {
              report('클리핑 확인 대기 중', false, '#song-export-status');
              await confirmClipping(file, clipping, job.signal);
            }
          }
          job.signal.throwIfAborted();
          report(`WAV 인코딩 중 (${index + 1}/${files.length}) · ${file.label}`, false, '#song-export-status');
          const blob = await root.FormantWav.encode(pcm, sampleRate, format, {signal:job.signal});
          job.signal.throwIfAborted();
          ready.push({...file, name:filename + '-' + file.suffix + '.wav', blob});
        }
        if (stems) {
          report('마스터와 스템을 ZIP으로 묶는 중…', false, '#song-export-status');
          const blob = await root.FormantWavZip.create(ready, {signal:job.signal});
          job.signal.throwIfAborted();
          exportArchive = {blob, name:filename + '-stems.zip'};
          exportZip.hidden = false;
        }
        const rows = ready.map(({key,output,label,name,blob}) => {
          const item = element('li');
          const save = button('저장', () => download(blob, name, 'audio/wav'));
          save.dataset.songExportOutput = key;
          save.dataset.songExportKind = typeof output === 'object' ? 'track' : output;
          save.setAttribute('aria-label', label + ' WAV 저장');
          item.append(element('span', name), save);
          return item;
        });
        exportResults.replaceChildren(...rows);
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
      selectedTrack = selectedClip = null;
      selectNoteIndices([]);
      cursorTick = 0;
      pianoClip = null;
      void Promise.resolve(audio.stop()).catch(handleError);
      setValue('#song-loop-start', 1);
      setValue('#song-loop-end', next.song.bars);
      setValue('#song-map-bar', 1);
      $('#song-loop-enabled').checked = false;
      setValue('#song-export-first-bar', 1);
      setValue('#song-export-last-bar', next.song.bars);
      exportTracks.replaceChildren();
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
      renderTakeGroups();
      renderClipEditor();
      renderMap();
      renderAutomation();
      renderPiano();
      renderMixer();
      renderExportOptions();
      updateTransport();
    }

    const rowHeight = 19;

    function selectNoteIndices(indices) {
      selectedNotes.clear();
      for (const index of indices) selectedNotes.add(index);
      selectedNote = selectedNotes.size === 1 ? selectedNotes.values().next().value : null;
    }

    function selectAllNotes() {
      const clip = currentClip();
      selectNoteIndices(clip.notes.map((_, index) => index));
      updateNoteFields(clip);
    }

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
      $('#song-note-select-all').disabled = !clip.notes.length;
      $('#song-note-select-all').setAttribute('aria-pressed', String(Boolean(clip.notes.length) && selectedNotes.size === clip.notes.length));
      $('#song-note-quantize').disabled = selectedNotes.size === 0;
      $('#song-note-cursor').textContent = pitchName(pitch) + ' · ' + tick + '틱';
      const grid = $('#song-piano-grid');
      for (const item of grid.children) {
        item.setAttribute('aria-pressed', String(selectedNotes.has(Number(item.dataset.songNoteIndex))));
      }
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
        selectNoteIndices([]);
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
        const item = button('', event => {
          if (event.shiftKey || event.ctrlKey || event.metaKey) {
            const selection = new Set(selectedNotes);
            if (selection.has(index)) selection.delete(index);
            else selection.add(index);
            selectNoteIndices(selection);
          } else selectNoteIndices([index]);
          cursor = {tick:note.tick, pitch:note.pitch};
          updateNoteFields(clip);
        }, 'song-note');
        item.dataset.songNoteIndex = index;
        item.setAttribute('aria-label', pitchName(note.pitch) + ', ' + note.tick + '틱');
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
        selectNoteIndices([index]);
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
        selectNoteIndices([index]);
        cursor = {tick:note.tick,pitch:note.pitch};
        renderPiano();
        $('.song-piano-scroll').scrollTop = Math.max(0, (123 - note.pitch) * rowHeight);
      }
    }

    function deleteNote() {
      if (selectedNote === null) return;
      const index = selectedNote;
      if (edit(draft => { findClip(draft).notes.splice(index, 1); })) {
        selectNoteIndices([]);
        renderPiano();
      }
    }

    function setNoteCursor(event) {
      const movements = {ArrowUp:[1,0],ArrowDown:[-1,0],ArrowLeft:[0,-gridTicks],ArrowRight:[0,gridTicks]};
      if (!Object.hasOwn(movements, event.key)) return;
      const clip = currentClip(), [pitch, tick] = movements[event.key];
      event.preventDefault();
      event.stopPropagation();
      selectNoteIndices([]);
      cursor.pitch = Math.max(0, Math.min(127, cursor.pitch + pitch));
      cursor.tick = Math.max(0, Math.min(clip.lengthTicks - 1, cursor.tick + tick));
      const scroll = $('.song-piano-scroll');
      const top = (127 - cursor.pitch) * rowHeight;
      if (top < scroll.scrollTop) scroll.scrollTop = top;
      else if (top + rowHeight > scroll.scrollTop + scroll.clientHeight) scroll.scrollTop = top + rowHeight - scroll.clientHeight;
      updateNoteFields(clip);
    }

    function canRecord(track) {
      const plan = compiled.tracks.find(item => item.id === track?.id)?.patchPlan;
      return Boolean(plan?.nodes.some(node => node.moduleId === 'note-input' && plan.activeNodeIds.includes(node.id)));
    }

    function hasRecordKeys() {
      return recording?.type === 'notes' || Boolean(recording?.keyboard);
    }

    function recordKey(pitch, down, id) {
      if (down) {
        if (!hasRecordKeys() || (recording.loop && !recording.started) || pressedNotes.has(id) || !audio.note(pitch, true, .8, id)) return;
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
        if (host.hidden || !hasRecordKeys() || event.ctrlKey || event.altKey || event.metaKey ||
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

    async function recordLoop(type, track) {
      let armed;
      try {
        const range = loopRange(true);
        const song = compiled.song;
        const region = {startTick:range.startTick,lengthTicks:range.endTick - range.startTick};
        const group = model.checkTakeRange(song, track.id, region);
        const countIn = $('#song-record-count-in').checked;
        armed = {type, track, song, loop:true, started:false, keyboard:type === 'audio' && canRecord(track)};
        takePreview = null;
        recording = armed;
        updateTransport();
        await onPlay?.();
        if (recording !== armed) return;
        const recorded = await audio.recordLoop(song, {...range,trackId:track.id,kind:type,countIn});
        if (recording !== armed) return;
        if (type === 'notes' && !recorded.notes.length) return report('이 루프에는 녹음된 노트가 없습니다.');

        const alternatives = group?.takes ?? [];
        let serial = alternatives.filter(item => item.type === type).length + 1;
        const prefix = type === 'notes' ? '노트 테이크 ' : '오디오 테이크 ';
        while (alternatives.some(item => item.name === prefix + serial)) serial++;
        const name = prefix + serial;
        const asset = type === 'audio'
          ? await model.assetFromFile(new File([recorded.blob], track.name.slice(0,90) + ' · ' + name + '.wav',
            {type:recorded.blob.type}))
          : null;
        if (recording !== armed || compiled.song !== song) return;
        const take = {id:newId('take'),name,type,...(asset ? {assetId:asset.id} : {notes:recorded.notes})};
        const groupId = group?.id ?? newId('take-group');
        clearRecordKeys();
        recording = null;
        cursorTick = range.startTick;
        if (edit(draft => {
          if (asset && !draft.assets.some(item => item.id === asset.id)) draft.assets.push({...asset,origin:'rack-capture'});
          model.addTake(draft, track.id, {groupId,startTick:recorded.startTick,lengthTicks:recorded.lengthTicks,take});
        })) {
          if (selectedTrack !== track.id) selectTrack(track.id);
          report(name + ' 저장됨. 테이크에서 비교하고 채택할 수 있습니다.');
        }
      } catch (error) {
        if ((!armed || recording === armed) && error.name !== 'AbortError') handleError(error);
      } finally {
        if (recording === armed) {
          recording = null;
          clearRecordKeys();
        }
        updateTransport();
      }
    }

    async function cancelLoopRecording() {
      recording = null;
      clearRecordKeys();
      busy = 'cancel-take';
      try {
        await audio.stop();
        report('루프 테이크를 취소했습니다.');
      } finally {
        busy = '';
        updateTransport();
      }
    }

    async function recordNotes() {
      if (recording?.type === 'notes') return finishRecording();
      const track = currentTrack();
      if (recording || busy || !supportsAudio || !canRecord(track)) return;
      if ($('#song-loop-enabled').checked) return recordLoop('notes', track);
      const armed = {type:'notes', song:compiled.song, track};
      const start = Math.round(positionTick());
      takePreview = null;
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
      if (recording || busy || !supportsAudio || track?.type !== 'rack') return;
      if ($('#song-loop-enabled').checked) return recordLoop('audio', track);
      if (takePreview || audio.position().state !== 'playing') return;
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
      if (armed.loop) return cancelLoopRecording().catch(handleError);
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

    async function play(comparison = null) {
      if (busy || recording) return;
      const request = ++playRequest;
      const startingSong = compiled.song;
      const priorComparison = takePreview;
      try {
        busy = 'play';
        takePreview = comparison;
        updateTransport();
        const {lengthTicks} = compiled;
        const loop = comparison?.loop ?? loopRange();
        const loopKey = JSON.stringify(loop);
        await onPlay?.();
        if (request !== playRequest || compiled.song !== startingSong) return;
        const state = audio.position();
        if (state.state === 'paused' && comparison === priorComparison &&
            (comparison || pausedLoop === loopKey)) return await audio.resume();
        const position = positionTick(state);
        const startTick = comparison ? loop.startTick : position >= lengthTicks ? 0 : position;
        const source = comparison ? {...startingSong, tracks:startingSong.tracks.map(track => track.id === comparison.trackId
          ? {...track,takeGroups:track.takeGroups.map(group => group.id === comparison.groupId
            ? {...group,activeTakeId:comparison.takeId} : group)}
          : track)} : startingSong;
        pausedLoop = comparison ? null : loopKey;
        await audio.play(source, {startTick,loop});
        if (request === playRequest) report('');
      } catch (error) { handleError(error); }
      finally {
        busy = '';
        if (!['playing','paused'].includes(audio.position().state)) takePreview = null;
        updateTransport();
      }
    }

    async function stop() {
      if (recording) return finishRecording();
      playRequest++;
      takePreview = null;
      const state = audio.position();
      if (['playing','loading','paused','ended'].includes(state.state)) await audio.stop();
      else updateTransport();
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
    on('#song-timeline', 'pointerdown', startClipDrag);
    on('#song-timeline', 'pointermove', updateClipDrop);
    on('#song-timeline', 'pointerup', finishClipDrag);
    on('#song-timeline', 'pointercancel', cancelClipDrag);
    on('#song-timeline', 'lostpointercapture', cancelClipDrag);
    on('#song-timeline', 'keydown', handleTimelineKey);
    on('.song-scroll', 'scroll', () => { if (clipDrag?.pointer) updateClipDrop(clipDrag.pointer); });
    root.addEventListener('keydown', updateClipModifier);
    root.addEventListener('keyup', updateClipModifier);
    root.addEventListener('blur', () => cancelClipDrag());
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
      if (!edit(draft => setMix(draft.mix, value), {mixOnly:true})) renderMixer();
    });
    on('#song-export-options', 'change', () => {
      invalidateExport();
      renderExportOptions();
    });
    click('#song-export-start', () => void exportWav());
    click('#song-export-cancel', () => invalidateExport('WAV 내보내기를 취소했습니다.'));
    click('#song-export-zip', () => {
      if (exportArchive) download(exportArchive.blob, exportArchive.name, 'application/zip');
    });
    click('#song-add-rack', () => addTrack('rack'));
    click('#song-add-audio', () => addTrack('audio'));
    click('#song-play', () => void play(audio.position().state === 'paused' ? takePreview : null));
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
    submit('#song-clip-form', () => {
      const clip = currentClip(), startTick = number('#song-clip-start'), length = number('#song-clip-length');
      if (!clip) return;
      edit(draft => {
        if (length !== clip.lengthTicks) model.resizeClip(draft, selectedTrack, selectedClip, length);
        Object.assign(findClip(draft), {name:$('#song-clip-name').value.trim(), startTick});
      });
    });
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
    on('#song-trim-start', 'input', paintTrim);
    on('#song-trim-end', 'input', paintTrim);
    on('#song-trim-waveform', 'pointerdown', event => {
      if (!trimView || trimDrag || event.button !== 0) return;
      const tick = trimPointerTick(event);
      const start = number('#song-trim-start') || 0, end = number('#song-trim-end') || trimView.lengthTicks;
      const side = Math.abs(tick - start) <= Math.abs(tick - end) ? 'start' : 'end';
      trimDrag = {side, pointerId:event.pointerId};
      event.currentTarget.setPointerCapture(event.pointerId);
      moveTrimPointer(event);
    });
    on('#song-trim-waveform', 'pointermove', moveTrimPointer);
    on('#song-trim-waveform', 'lostpointercapture', event => {
      if (event.pointerId === trimDrag?.pointerId) trimDrag = null;
    });
    submit('#song-trim-form', () => {
      if (edit(draft => model.trimAudioClip(draft, selectedTrack, selectedClip,
        number('#song-trim-start'), number('#song-trim-end')))) report('오디오 원본을 보존하고 클립 범위를 적용했습니다.');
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
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'a') {
        event.stopPropagation();
        event.preventDefault();
        selectAllNotes();
        return;
      }
      if (event.target !== event.currentTarget) {
        if (event.key === 'Delete' && event.target.dataset.songNoteIndex !== undefined) {
          event.stopPropagation();
          event.preventDefault();
          selectNoteIndices([Number(event.target.dataset.songNoteIndex)]);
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
    click('#song-note-select-all', selectAllNotes);
    click('#song-note-quantize', () => {
      if (edit(draft => model.quantizeNotes(draft, selectedTrack, selectedClip, [...selectedNotes]))) {
        report('선택한 노트를 16분음표 격자에 맞췄습니다.');
      }
    });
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
        cancelClipDrag();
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
