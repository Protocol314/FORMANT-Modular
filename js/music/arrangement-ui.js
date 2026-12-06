/* Song arrangement view. The model owns validation and the audio engine owns playback time. */
(function (root) {
  'use strict';

  const notes = ['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'];
  const pitchName = pitch => notes[pitch % 12] + (Math.floor(pitch / 12) - 1);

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
    const url = URL.createObjectURL(new Blob([data], {type:mime}));
    const link = element('a');
    link.href = url;
    link.download = name;
    link.click();
    root.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function mount(host, {onOpenRack, getRackPatch, onPlay} = {}) {
    const model = root.FormantSong;
    const PPQ = model.PPQ, gridTicks = PPQ / 4;
    const supportsAudio = root.location.protocol !== 'file:' && Boolean(root.AudioContext || root.webkitAudioContext);
    // Static markup contains no filename, project name or other imported content.
    const layout = new DOMParser().parseFromString(`
      <div class="song-workspace">
        <header class="song-header">
          <div><h1>편곡</h1><label class="song-name-label">곡 이름 <input id="song-name" type="text" maxlength="120" autocomplete="off"></label></div>
          <div class="song-controls">
            <button type="button" class="button secondary compact" id="song-new">새 곡</button>
            <button type="button" class="button secondary compact" id="song-open">곡 불러오기</button>
            <button type="button" class="button primary compact" id="song-save">곡 저장</button>
            <input type="file" id="song-open-file" accept=".json,application/json" hidden>
          </div>
        </header>
        <div class="song-transport" role="group" aria-label="곡 트랜스포트">
          <div class="song-controls">
            <button type="button" class="button primary compact" id="song-play">재생</button>
            <button type="button" class="button secondary compact" id="song-pause">일시 정지</button>
            <button type="button" class="button secondary compact" id="song-stop">정지</button>
          </div>
          <output id="song-position" class="song-position" aria-label="재생 위치">1.1</output>
          <div class="song-controls song-loop">
            <label><input type="checkbox" id="song-loop-enabled"> 루프</label>
            <label>시작 <input type="number" id="song-loop-start" min="1" value="1"></label>
            <label>끝 <input type="number" id="song-loop-end" min="1" value="32"></label>
          </div>
          <label class="song-bars-label">전체 마디 <input type="number" id="song-bars" min="1" value="32"></label>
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
                <button type="button" class="button secondary compact" id="song-copy-clip">다음 위치에 복제</button>
                <button type="button" class="button danger-button compact" id="song-delete-clip">클립 삭제</button>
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
    let selectedTrack = null, selectedClip = null, selectedNote = null, cursorTick = 0;
    let cursor = {pitch:60, tick:0}, pianoClip = null, frame = 0, busy = '';
    let importTrack = null, fileRequest = 0, playRequest = 0, pausedLoop;
    let audio;
    audio = root.FormantSongAudio.create({onStateChange: state => {
      if (audio) updateTransport(state);
    }});
    const currentTrack = () => compiled.song.tracks.find(track => track.id === selectedTrack);
    const currentClip = () => currentTrack()?.clips.find(clip => clip.id === selectedClip);
    const copy = value => root.FormantCore.clone(value);
    const newId = prefix => [prefix, ...root.crypto.getRandomValues(new Uint32Array(3))].join('-');

    function report(message = '', error = false) {
      const status = $('#song-status');
      status.textContent = message;
      status.classList.toggle('error', error);
    }

    function handleError(error) { report(error.message || String(error), true); }

    function replaceSong(next, changed) {
      if (['playing','paused','loading'].includes(audio.position().state)) {
        cursorTick = audio.position().tick;
        void Promise.resolve(audio.stop()).catch(handleError);
        report('변경된 편곡은 다음 재생부터 적용됩니다.');
      }
      compiled = next;
      dirty = changed;
      normalizeSelection();
      render();
    }

    function edit(mutator) {
      try {
        const draft = copy(compiled.song);
        mutator(draft);
        const next = model.compile(draft);
        replaceSong(next, true);
        return true;
      } catch (error) {
        handleError(error);
        return false;
      }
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
      $('#song-position').textContent = timeLabel(Math.max(0, tick));
      $('#song-timeline').style.setProperty('--song-playhead', 100 * tick / compiled.lengthTicks + '%');
      $('#song-play').disabled = !supportsAudio || active || state.state === 'loading' || Boolean(busy) || !compiled.song.tracks.some(track => track.clips.length);
      $('#song-pause').disabled = !active;
      $('#song-stop').disabled = !active && !['paused','loading'].includes(state.state) && !tick;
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
          else block.append(element('small', '오디오'));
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
            if (patch) edit(draft => { findTrack(draft, track.id).patch = patch; });
          }));
          actions.append(button('패치 불러오기', () => {
            importTrack = track.id;
            selectFile('#song-rack-file');
          }));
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
      $('#song-clip-empty').hidden = Boolean(clip);
      $('#song-clip-empty').textContent = track ? '클립을 추가하면 여기에 길이와 시작점이 표시됩니다.' : '트랙을 선택하세요.';
      if (!clip) return;
      setValue('#song-clip-name', clip.name);
      setValue('#song-clip-start', clip.startTick);
      setValue('#song-clip-length', clip.lengthTicks);
      $('#song-clip-start').max = compiled.lengthTicks - 1;
      $('#song-clip-length').max = compiled.lengthTicks;
      $('#song-copy-clip').disabled = clip.startTick + clip.lengthTicks * 2 > compiled.lengthTicks;
    }

    function openRack(track) {
      onOpenRack(copy(track.patch), patch => edit(draft => {
        const target = findTrack(draft, track.id);
        if (!target) throw new Error('편집할 트랙이 없습니다.');
        target.patch = patch;
      }), track.name);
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

    function exportSong() {
      download(JSON.stringify(compiled.song), safeName(compiled.song.name) + '.song.json', 'application/json');
      dirty = false;
      report('곡과 오디오 자산을 저장했습니다.');
    }

    function safeName(name) { return name.replace(/[^\w가-힣.-]+/g, '-').slice(0, 100) || 'formant'; }

    function loadSong(song) {
      const next = model.compile(song);
      selectedTrack = selectedClip = selectedNote = null;
      cursorTick = 0;
      pianoClip = null;
      void Promise.resolve(audio.stop()).catch(handleError);
      setValue('#song-loop-start', 1);
      setValue('#song-loop-end', next.song.bars);
      setValue('#song-map-bar', 1);
      $('#song-loop-enabled').checked = false;
      replaceSong(next, false);
      report('편곡을 불러왔습니다.');
    }

    function render() {
      const {song} = compiled;
      setValue('#song-name', song.name);
      setValue('#song-bars', song.bars);
      $('#song-bars').max = model.MAX_BARS ?? 128;
      for (const id of ['#song-map-bar','#song-loop-start','#song-loop-end']) {
        $(id).max = song.bars;
        if (number(id) > song.bars) setValue(id, song.bars);
      }
      $('#song-add-rack').disabled = $('#song-add-audio').disabled = song.tracks.length >= (model.MAX_TRACKS ?? 8);
      renderTimeline();
      renderClipEditor();
      renderMap();
      renderPiano();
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

    async function play() {
      if (busy) return;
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
      if (edit(draft => { findTrack(draft, trackId).patch = patch; })) report('트랙에 랙 패치를 불러왔습니다.');
    }

    async function openProjectFile(file, request, source) {
      const song = await model.readProject(file);
      if (request !== fileRequest || compiled.song !== source) return;
      loadSong(song);
    }

    function bindFile(selector, read, songFile = false) {
      $(selector).addEventListener('change', async event => {
        const input = event.currentTarget, file = input.files[0];
        input.value = '';
        if (!file) return;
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
      if (!dirty || root.confirm('저장하지 않은 편곡을 닫고 새 곡을 만들까요?')) {
        fileRequest++;
        loadSong(model.create());
        report('새 곡을 시작합니다.');
      }
    });
    click('#song-open', () => selectFile('#song-open-file'));
    click('#song-save', exportSong);
    click('#song-add-rack', () => addTrack('rack'));
    click('#song-add-audio', () => addTrack('audio'));
    click('#song-play', () => void play());
    click('#song-pause', () => {
      void Promise.resolve(audio.pause()).catch(handleError);
    });
    click('#song-stop', () => {
      cursorTick = 0;
      void stop().then(() => seek(0)).catch(handleError);
    });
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
    submit('#song-clip-form', () => edit(draft => Object.assign(findClip(draft), {
      name:$('#song-clip-name').value.trim(), startTick:number('#song-clip-start'), lengthTicks:number('#song-clip-length'),
    })));
    click('#song-copy-clip', () => {
      const track = currentTrack(), clip = copy(currentClip());
      clip.id = newId('clip');
      clip.startTick += clip.lengthTicks;
      if (edit(draft => { findTrack(draft).clips.push(clip); })) selectClip(track.id, clip.id);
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
    if (!supportsAudio) report('곡을 편집하고 저장할 수 있습니다. 재생은 localhost 또는 HTTPS에서 실행합니다.');
    render();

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
