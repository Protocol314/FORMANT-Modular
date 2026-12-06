/* Preset library, patch editor, and Studio controls. */
(function () {
  'use strict';
  const $ = (s, root = document) => root.querySelector(s);
  const $$ = (s, root = document) => Array.from(root.querySelectorAll(s));
  const esc = value => String(value == null ? '' : value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const clone = value => JSON.parse(JSON.stringify(value));
  const modules = window.FORMANT_MODULES || [];
  const presets = window.FORMANT_PRESETS || [];
  const audioPresets = window.FORMANT_AUDIO_PRESETS || [];
  const core = window.FormantCore;
  const PATCH_STORAGE_KEY = 'formant:patch:v1';
  const MAX_PATCH_BYTES = 2 * 1024 * 1024;
  const moduleById = new Map(modules.map(m => [m.id, m]));
  const presetById = new Map([...presets, ...audioPresets].map(p => [p.id, p]));
  const playableModules = new Set(window.FormantAudio?.supportedModules() ?? []);
  const colors = { audio: '#ed9a66', cv: '#82c6ad', pitch: '#c5b0e5', gate: '#dfcb72', clock: '#dfcb72' };
  const categories = { source: '음원', filter: '필터', modulation: '변조', random: '랜덤 · 논리', sequencer: '음높이 · 시퀀서', effects: '이펙트', utility: '수학 · 유틸리티', output: '믹서 · 출력' };
  const categoryColors = { source: '#e9a373', filter: '#dba379', modulation: '#94c5ab', random: '#d1c47f', sequencer: '#b7a8d8', effects: '#91b8b9', utility: '#b2bea2', output: '#c2bc94' };
  const genreNames = { ambient: 'Ambient', 'dark-ambient': 'Dark ambient', 'space-ambient': 'Space ambient', drone: 'Drone', generative: 'Generative', synthwave: 'Synthwave', edm: 'EDM', sfx: '효과음', synthetic: '합성음', sample: '샘플 기반' };
  const difficultyNames = { beginner: '입문', intermediate: '중급', advanced: '심화' };
  const iconPaths = {
    grid: '<rect x="3" y="3" width="6" height="6" rx="1"/><rect x="15" y="3" width="6" height="6" rx="1"/><rect x="3" y="15" width="6" height="6" rx="1"/><rect x="15" y="15" width="6" height="6" rx="1"/>',
    sliders: '<path d="M5 3v7m0 4v7M12 3v12m0 4v2M19 3v2m0 4v12"/><path d="M2 10h6v4H2zm7 5h6v4H9zm7-10h6v4h-6z"/>',
    module: '<rect x="4" y="3" width="16" height="18" rx="2"/><circle cx="12" cy="9" r="3"/><circle cx="8" cy="17" r="1"/><circle cx="16" cy="17" r="1"/>',
    search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',
    plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>',
    close: '<path d="m6 6 12 12M18 6 6 18"/>',
    help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 8a2.5 2.5 0 0 1 5 .5c0 2-2.5 2-2.5 4M12 16v1"/>',
    patch: '<circle cx="5" cy="5" r="2"/><circle cx="19" cy="19" r="2"/><path d="M7 5h7a5 5 0 0 1 0 10h-4a2 2 0 0 0 0 4h7"/>',
    heart: '<path d="M20.8 4.6a5.4 5.4 0 0 0-7.6 0L12 5.8l-1.2-1.2a5.4 5.4 0 0 0-7.6 7.6L12 21l8.8-8.8a5.4 5.4 0 0 0 0-7.6Z"/>',
    bookmark: '<path d="M6 3h12v18l-6-4-6 4z"/>',
    undo: '<path d="M9 4 4 9l5 5M4 9h10a6 6 0 0 1 0 12"/>', redo: '<path d="m15 4 5 5-5 5M20 9H10a6 6 0 0 0 0 12"/>',
    reset: '<path d="M4 10a8 8 0 1 1 1 7M4 4v6h6"/>',
    download: '<path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/>',
    upload: '<path d="M12 16V4M7 9l5-5 5 5M4 16v5h16v-5"/>',
    'volume-off': '<path d="m11 4-6 5H2v6h3l6 5zM16 9l6 6m0-6-6 6"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7v1"/>',
    trash: '<path d="M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7"/>',
    check: '<path d="m4 12 5 5L20 6"/>',
    cursor: '<path d="m5 3 14 11-7 1-3 7z"/>',
    expand: '<path d="M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5"/>',
    layers: '<path d="m12 3 10 6-10 6L2 9zm-9 10 9 5 9-5m-18 5 9 5 9-5"/>'
  };
  const icon = name => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (iconPaths[name] || iconPaths.module) + '</svg>';
  const fillIcons = root => $$('[data-icon]', root || document).forEach(el => { el.innerHTML = icon(el.dataset.icon); }); // vsf-ignore: icon markup comes from the bundled lookup table.
  let storageAvailable = true;
  function readStorage(key, fallback) { try { const item = localStorage.getItem(key); return item ? JSON.parse(item) : fallback; } catch (_) { storageAvailable = false; return fallback; } }
  const storedFavorites = readStorage('formant:favorites:v1', []);
  const favoriteIds = Array.isArray(storedFavorites) ? storedFavorites.filter(id => typeof id === 'string' && presetById.has(id)).slice(0, presetById.size) : [];
  let idCounter = 0;
  const uid = prefix => prefix + '-' + Date.now().toString(36) + '-' + (++idCounter).toString(36);
  const state = { view: 'library', genre: 'all', collection: 'all', presetSearch: '', difficulty: 'all', moduleSearch: '', moduleCategory: 'all', favorites: new Set(favoriteIds), patch: null, revision: 0, selected: null, selectedEdge: null, pendingPort: null, zoom: .8, undo: [], redo: [], transaction: null };
  let arrangement, trackEdit;
  const storedPatch = readStorage(PATCH_STORAGE_KEY, null);
  const restored = storedPatch && core.compilePatch(storedPatch);
  state.patch = restored?.patch ?? core.compilePatch(presets[0]?.patch ?? emptyPatch()).patch ?? emptyPatch();
  const playback = window.FormantPlayback?.attach(
    () => core.compilePatch(state.patch, state.revision),
    id => moduleById.get(id)?.name || id,
    currentPreset,
    () => state.patch.name
  );
  let assetSource, assetRevision, assetSnapshot;
  function patchSnapshot() {
    const serialized = JSON.stringify(state.patch);
    if (assetSource !== state.patch || assetRevision !== serialized) {
      assetSource = state.patch;
      assetRevision = serialized;
      assetSnapshot = JSON.parse(serialized);
    }
    return assetSnapshot;
  }
  const assetsUI = window.FormantAssetUI?.attach({
    getPatch:patchSnapshot,
    commit(draft, source) {
      if (source !== patchSnapshot()) return false;
      const prepared = core.compilePatch(draft, state.revision + 1);
      if (!prepared.valid) { toast(prepared.errors[0], true); return false; }
      commitBefore();
      installPatch(prepared);
      renderStudio();
      save();
      return true;
    },
    changed() { if (state.view === 'studio') playback?.sync(); },
  });
  function emptyPatch() { return { schemaVersion: core.VERSION, id: 'patch-' + Date.now(), name: 'Untitled Patch', presetId: null, bpm: 80, key: 'C minor', seed: 3201, nodes: [], connections: [], macros: [] }; }
  function save() {
    try { localStorage.setItem(PATCH_STORAGE_KEY, JSON.stringify(trackEdit?.standalone.patch ?? state.patch)); localStorage.setItem('formant:favorites:v1', JSON.stringify([...state.favorites])); storageAvailable = true; } catch (_) { storageAvailable = false; }
    $('#save-state').textContent = trackEdit ? '편곡으로 돌아갈 때 트랙 랙에 적용됩니다.'
      : storageAvailable ? '이 브라우저에 자동 저장됨' : '자동 저장 불가 · 패치 저장으로 보관';
  }
  let toastTimer;
  function toast(message, error) { const el = $('#toast'); el.textContent = message; el.classList.toggle('error', !!error); el.classList.add('visible'); clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('visible'), error ? 5500 : 3200); }
  function pushUndo(snapshot) { state.undo.push(snapshot); if (state.undo.length > 50) state.undo.shift(); state.redo = []; state.revision++; }
  function commitBefore() { pushUndo(clone(state.patch)); }
  function beginTransaction() { if (!state.transaction) state.transaction = clone(state.patch); }
  function endTransaction() {
    const changed = state.transaction && JSON.stringify(state.transaction) !== JSON.stringify(state.patch);
    if (changed) pushUndo(state.transaction);
    state.transaction = null;
    save();
    renderHistory();
    if (changed) playback?.sync();
  }
  function installPatch(prepared) {
    state.patch = prepared.patch;
    state.revision = prepared.plan.revision;
    state.selected = null;
    state.selectedEdge = null;
    state.pendingPort = null;
    state.transaction = null;
  }
  function history(direction) {
    const from = direction === 'undo' ? state.undo : state.redo;
    const to = direction === 'undo' ? state.redo : state.undo;
    if (!from.length) return;
    const prepared = core.compilePatch(from.at(-1), state.revision + 1);
    if (!prepared.valid) return toast(prepared.errors[0], true);
    to.push(clone(state.patch));
    from.pop();
    installPatch(prepared);
    renderStudio();
    save();
  }
  function renderHistory() { $('#undo').disabled = !state.undo.length; $('#redo').disabled = !state.redo.length; }
  function currentPreset() { return presetById.get(state.patch.presetId); }
  function openTrackRack(patch, commit, trackName) {
    const prepared = core.compilePatch(patch, state.revision + 1);
    if (!prepared.valid) return toast(prepared.errors[0], true);
    const {patch:standalonePatch, undo, redo, zoom, selected, selectedEdge} = state;
    trackEdit = {
      standalone:{patch:standalonePatch, undo, redo, zoom, selected, selectedEdge},
      commit, initial:JSON.stringify(prepared.patch),
    };
    void playback?.stop();
    state.undo = [];
    state.redo = [];
    state.zoom = .8;
    installPatch(prepared);
    $('#song-rack-return').hidden = false;
    $('#studio-patch-context').textContent = (trackName || '트랙') + ' · 트랙 랙';
    setView('studio');
    $('#patch-name').focus({preventScroll:true});
  }
  function closeTrackRack() {
    try {
      if (JSON.stringify(state.patch) !== trackEdit.initial && trackEdit.commit(clone(state.patch)) === false) {
        throw new Error('트랙 랙을 적용할 수 없습니다. 패치를 저장하거나 변경을 확인하세요.');
      }
    } catch (error) {
      toast(error.message, true);
      return false;
    }
    void playback?.stop();
    Object.assign(state, trackEdit.standalone, {pendingPort:null, transaction:null});
    state.revision++;
    trackEdit = null;
    $('#song-rack-return').hidden = true;
    $('#studio-patch-context').textContent = 'CURRENT PATCH';
    save();
    return true;
  }
  function setView(view) {
    if (trackEdit && view !== 'studio' && view !== 'modules' && !closeTrackRack()) return false;
    if (view !== 'studio') playback?.releaseNotes();
    if (state.view === 'arrangement' && view !== 'arrangement') void arrangement?.close();
    state.view = view;
    for (const name of ['library','studio','arrangement','modules']) {
      const section = $('#view-' + name);
      section.hidden = name !== view;
      section.classList.toggle('active', name === view);
    }
    for (const button of $$('.primary-nav [data-view]')) {
      const active = button.dataset.view === view;
      button.classList.toggle('active', active);
      if (active) button.setAttribute('aria-current', 'page');
      else button.removeAttribute('aria-current');
    }
    if (view === 'studio') {
      renderStudio();
      requestAnimationFrame(drawCables);
    } else if (view === 'arrangement') arrangement?.open();
    else if (view === 'modules') renderModules();
    playback?.syncPlayer();
    window.scrollTo({top:0, behavior:'instant'});
    return true;
  }
  function safeColor(value, fallback) { return /^#[0-9a-f]{3,8}$/i.test(value || '') ? value : fallback || '#84a988'; }
  function art(preset, variant) {
    const index = Math.max(0, presets.indexOf(preset));
    const genre = preset.genre || 'ambient';
    const color = safeColor(preset.color, ['#a7bd8d','#798a91','#aca5c9','#9aa779','#c8bd92','#ce8aab','#a5a7cf','#c3a776','#79afad','#98ae86'][index % 10]);
    const backdrop = { ambient:'#25392d', 'dark-ambient':'#252c2e', 'space-ambient':'#272d3a', drone:'#2b3227',generative:'#32372b',synthwave:'#382738',edm:'#2b2b3e',sfx:'#392f24',synthetic:'#243735',sample:'#303729' }[genre] || '#26352b';
    let marks = '';
    if (['space-ambient','generative','sample'].includes(genre)) {
      for (let i=0;i<19;i++) { const rx=25+i*7.5; const ry=15+i*4.9; marks += '<ellipse cx="220" cy="115" rx="'+rx+'" ry="'+ry+'" transform="rotate('+(index*13+i*2-28)+' 220 115)" stroke="'+color+'" stroke-opacity="'+(.18+i*.021)+'" fill="none" stroke-width=".65"/>'; }
      for (let i=0;i<25;i++) { marks += '<circle cx="'+((i*73+index*29)%440)+'" cy="'+((i*37+index*17)%230)+'" r="'+(i%5===0?1.3:.6)+'" fill="'+color+'" opacity=".5"/>'; }
    } else if (['synthwave','edm'].includes(genre)) {
      for (let i=0;i<23;i++) marks += '<path d="M'+(i*20)+' 230L220 95" stroke="'+color+'" stroke-opacity=".18" stroke-width=".8"/>';
      for (let i=0;i<12;i++) marks += '<path d="M0 '+(105+Math.pow(i,1.7)*2)+'H440" stroke="'+color+'" stroke-opacity=".24" stroke-width=".7"/>';
      for (let i=0;i<8;i++) marks += '<path d="M'+(155+i*2)+' '+(66+i*8)+'h'+(130-i*4)+'" stroke="'+color+'" opacity="'+(.6-i*.05)+'" stroke-width="4"/>';
      marks += '<circle cx="220" cy="96" r="66" fill="none" stroke="'+color+'" stroke-opacity=".34" stroke-width="1"/>';
    } else {
      for (let j=0;j<37;j++) { let d=''; for(let i=0;i<=100;i++){ const x=i*4.4; const bump=Math.exp(-Math.pow((x-210-index%3*13)/89,2)); const noise=Math.sin(x*.038+j*.21)*Math.cos(x*.013+j*.4); const y=62+j*3.5-bump*(42+noise*25)+Math.sin(x*.013+j*.25)*13; d+=(i?'L':'M')+x.toFixed(1)+' '+y.toFixed(1); } marks+='<path d="'+d+'" stroke="'+color+'" stroke-opacity="'+(.16+(j%6)*.07)+'" fill="none" stroke-width=".8"/>'; }
    }
    return '<svg viewBox="0 0 440 230" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><rect width="440" height="230" fill="'+backdrop+'"/><g>'+marks+'</g><path d="M18 18h10M18 18v10M422 212h-10M422 212v-10" stroke="'+color+'" opacity=".4" stroke-width="1"/></svg>';
  }
  function renderGenreNav() {
    const collections = [
      {id:'all', name:'모든 프리셋', icon:'grid', count:presets.length},
      {id:'favorites', name:'즐겨찾기', icon:'heart', count:state.favorites.size}
    ];
    if (audioPresets.length) collections.push({id:'audio', name:'M2 오디오 예제', icon:'patch', count:audioPresets.length});
    // vsf-ignore: collection names and icons are bundled constants and counts are numbers.
    $('#collection-nav').innerHTML = collections.map(c => {
      const selected = state.collection === c.id && state.genre === 'all';
      return '<button class="side-item '+(selected?'active':'')+'" data-collection="'+c.id+'" aria-pressed="'+selected+'">'+icon(c.icon)+'<span>'+c.name+'</span><span class="side-count">'+c.count+'</span></button>';
    }).join('');
    // vsf-ignore: genre names and swatches are bundled constants and counts are numbers.
    $('#genre-nav').innerHTML = Object.entries(genreNames).map(([id,name],i) => '<button class="side-item '+(state.genre===id?'active':'')+'" data-genre="'+id+'" aria-pressed="'+(state.genre===id)+'"><span class="genre-dot" style="--genre-color:'+['#adc498','#9aa7af','#a4aed8','#b8be93','#c5c497','#c49db9','#b3b4df','#bfaa8b','#8cc4b3','#afb68e'][i]+'"></span><span>'+name+'</span><span class="side-count">'+presets.filter(p=>p.genre===id).length+'</span></button>').join('');
  }
  function renderPresets() {
    renderGenreNav();
    const query = state.presetSearch.trim().toLocaleLowerCase();
    const collection = state.collection;
    const pool = collection === 'audio' ? audioPresets : collection === 'favorites' ? [...presetById.values()] : presets;
    const list = pool.filter(p => (state.genre==='all'||p.genre===state.genre) && (collection!=='favorites'||state.favorites.has(p.id)) && (state.difficulty==='all'||p.difficulty===state.difficulty) && (!query||[p.name,p.subtitle,p.description,p.genre,p.genreLabel,...(p.tags||[])].join(' ').toLocaleLowerCase().includes(query)));
    $('#library-title').textContent = {audio:'M2 오디오 예제', favorites:'즐겨찾기'}[collection] || (state.genre==='all' ? '모든 프리셋' : genreNames[state.genre]);
    $('#library-result-count').textContent = list.length + '개' + (collection === 'audio' ? ' 오디오 예제' : ' 프리셋 · 청취 검토 중');
    $('#preset-empty').hidden = list.length>0;
    // vsf-ignore: the preset template uses bundled records with escaped text and attributes.
    $('#preset-grid').innerHTML = list.map(p => '<article class="preset-card" data-preset-card="'+esc(p.id)+'"><div class="preset-art"><button class="art-button" data-preset-detail="'+esc(p.id)+'" aria-label="'+esc(p.name)+' 자세히 보기">'+art(p)+'</button><span class="genre-tag">'+esc(p.genreLabel || genreNames[p.genre] || p.genre)+'</span><button class="favorite-button '+(state.favorites.has(p.id)?'active':'')+'" data-favorite="'+esc(p.id)+'" aria-pressed="'+state.favorites.has(p.id)+'" aria-label="'+esc(p.name)+' 즐겨찾기">'+icon('heart')+'</button></div><div class="preset-body"><div class="preset-card-header"><h3>'+esc(p.name)+'</h3><span class="difficulty '+esc(p.difficulty)+'">'+(difficultyNames[p.difficulty]||'입문')+'</span></div><p class="preset-description">'+esc(p.subtitle||p.description)+'</p><div class="preset-tags">'+(p.tags||[]).slice(0,3).map(t=>'<span>'+esc(t)+'</span>').join('')+(p.assetsRequired?'<span class="asset-badge">샘플 필요</span>':'')+playbackBadge(p)+'</div><div class="preset-card-footer"><div class="preset-specs">'+(p.patch?.nodes?.length||0)+' MODULES · '+esc(p.bpm)+' BPM<br>'+esc(p.key)+'</div><button class="open-patch" data-load-preset="'+esc(p.id)+'">패치 열기 '+icon('patch')+'</button></div></div></article>').join('');
  }

  function playbackBadge(preset) {
    if (!playback?.canPlayHere || preset.assetsRequired) return '';
    return preset.patch.nodes.every(node => playableModules.has(node.moduleId))
      ? '<span class="playback-ready">재생 가능</span>'
      : '<span>후속 모듈 필요</span>';
  }
  // vsf-ignore: only the bundled detail and help templates call this function, with record text escaped.
  function showDialog(html) { $('#dialog-content').innerHTML=html; fillIcons($('#detail-dialog')); const dialog=$('#detail-dialog'); const heading=$('#dialog-content h2'); if(heading){heading.id='dialog-heading';dialog.setAttribute('aria-labelledby','dialog-heading');} if(!dialog.open)dialog.showModal(); }
  function presetDetail(id) { const p=presetById.get(id); if(!p)return; showDialog('<div class="dialog-art">'+art(p)+'</div><div class="dialog-body"><span class="eyebrow orange">'+esc(p.genreLabel||genreNames[p.genre])+'</span><h2>'+esc(p.name)+'</h2><p>'+esc(p.description)+'</p><div class="detail-meta"><span>'+esc(difficultyNames[p.difficulty])+'</span><span>'+esc(p.bpm)+' BPM</span><span>'+esc(p.key)+'</span><span>'+(p.patch?.nodes?.length||0)+' 모듈</span></div><h3>이 프리셋으로 시작하면</h3><ol>'+(p.guide||[]).map(g=>'<li>'+esc(g)+'</li>').join('')+'</ol><h3>패치에 들어 있는 모듈</h3><div class="detail-module-list">'+[...new Set((p.patch?.nodes||[]).map(n=>moduleById.get(n.moduleId)?.name||n.moduleId))].map(n=>'<span>'+esc(n)+'</span>').join('')+'</div>'+(p.assetsRequired?'<div class="notice-box">패치를 열고 샘플 자산에서 원본 파일을 연결하세요. 파일은 이 브라우저에 보관됩니다.</div>':'')+'<div class="dialog-actions"><button class="button primary" data-load-preset="'+esc(p.id)+'">이 패치 열기 '+icon('patch')+'</button><button class="button secondary" data-close-dialog>계속 둘러보기</button></div></div>'); }
  function openPatch(prepared, message) {
    void playback?.stop();
    commitBefore();
    installPatch(prepared);
    $('#detail-dialog').close();
    state.zoom = 1;
    setView('studio');
    save();
    $('#rack-viewport').scrollTo(0,0);
    $('#patch-name').focus({preventScroll:true});
    toast(message);
  }
  function loadPreset(id) {
    const preset = presetById.get(id);
    if (!preset) return;
    const prepared = core.commands.clonePreset(preset, state.revision + 1);
    if (!prepared.valid) return toast('프리셋을 열 수 없습니다. ' + prepared.errors[0], true);
    openPatch(prepared, preset.name + ' 패치를 열었습니다.');
    return true;
  }
  function formatValue(value,p) { if(typeof value!=='number')return String(value); const digits = p?.step && p.step<1 ? Math.min(4,Math.ceil(-Math.log10(p.step))) : 0; return value.toLocaleString('en-US',{maximumFractionDigits:digits})+(p?.unit?' '+p.unit:''); }
  function knobPosition(value,p) { const fraction=p.scale==='log'&&p.min>0?Math.log(value/p.min)/Math.log(p.max/p.min):(value-p.min)/(p.max-p.min||1);return -135+Math.min(1,Math.max(0,fraction))*270; }
  function setSelection(nodeId, edgeId) {
    state.selected = nodeId || null;
    state.selectedEdge = edgeId || null;
    $$('.rack-node').forEach(el => {
      const selected = el.dataset.node === nodeId;
      el.classList.toggle('selected', selected);
      $('.node-handle', el).setAttribute('aria-pressed', String(selected));
    });
    $$('#cables [data-edge]').forEach(el => {
      const selected = el.dataset.edge === edgeId;
      el.classList.toggle('selected', selected);
      el.setAttribute('aria-pressed', String(selected));
    });
    renderInspector();
  }
  function renderStudio() {
    const p=currentPreset();$('#patch-name').textContent=state.patch.name;$('#patch-description').textContent=p?.subtitle||p?.description||'연결을 직접 구성하며 나만의 사운드 구조를 만드세요.';
    // vsf-ignore: imported metadata is interpolated as escaped text.
    $('#patch-meta').innerHTML='<span>'+esc(state.patch.key)+'</span>';
    $('#patch-tempo').value = state.patch.bpm;
    $('#patch-seed').value = state.patch.seed;
    // vsf-ignore: macro strings are escaped and values and target counts are numeric.
    $('#macro-controls').innerHTML=state.patch.macros.length?state.patch.macros.map(m=>'<div class="macro-control"><label class="macro-label" for="macro-'+esc(m.id)+'">'+esc(m.name)+'<output id="macro-value-'+esc(m.id)+'">'+Math.round(m.value*100)+'%</output></label><input id="macro-'+esc(m.id)+'" type="range" min="0" max="1" step="0.01" value="'+m.value+'" data-macro="'+esc(m.id)+'"><span class="macro-targets">'+m.targets.length+'개 파라미터에 연결</span></div>').join(''):'<p class="muted">프리셋에는 여러 파라미터를 함께 조절하는 매크로가 준비되어 있습니다.</p>';
    // vsf-ignore: the bundled guides are inserted as escaped text.
    $('#patch-guide-list').innerHTML=(p?.guide||['모듈 추가에서 음원, 필터, 출력 모듈을 골라보세요.','출력 포트와 입력 포트를 순서대로 클릭해 연결하세요.','모듈을 선택하면 세부 파라미터와 설명을 볼 수 있습니다.']).map(g=>'<li>'+esc(g)+'</li>').join('');
    $('#reset-patch').disabled=!p;renderNodes();renderInspector();renderHistory();updatePatchCounts();fillIcons();requestAnimationFrame(drawCables);
    playback?.sync();
    assetsUI?.render();
  }
  function updatePatchCounts() { $('#patch-counts').textContent=state.patch.nodes.length+' MODULES / '+state.patch.connections.length+' CABLES'; }
  const usesPianoScore = node => node.moduleId === 'sampler' && node.state?.instrument === 'salamander-grand-v3';
  const editableParameters = (node, spec) => usesPianoScore(node) ? spec.parameters.filter(param => param.id === 'volume') : spec.parameters;
  const pianoPortHelp = '내장 피아노는 패치의 악보로 연주합니다.';

  const oscillatorTraces = {
    'osc-sine': 'M1 15Q13-9 25 15T49 15T73 15T97 15',
    'osc-triangle': 'M1 15 13 3 37 27 61 3 85 27 97 15',
    'osc-saw': 'M1 15 24 3V27L72 3V27L97 15',
    'osc-pulse': 'M1 24H13V6H37V24H61V6H85V24H97',
  };

  function panelLayout(spec) {
    if (spec.id.startsWith('osc-')) return 'oscillator';
    if (spec.id.startsWith('env-') && spec.id !== 'env-follower') return 'envelope';
    if (spec.id.startsWith('seq-')) return 'sequencer';
    if (spec.id === 'mixer') return 'mixer';
    if (spec.id === 'output' || spec.id === 'vca') return 'level';
    return spec.category;
  }

  const dialFraction = (value, param) => (knobPosition(value, param) + 135) / 270;

  function panelParameter(node, spec, param, fader) {
    const value = node.params[param.id];
    const key = esc(node.id + ':' + param.id);
    const id = `panel-${key}`;
    const name = esc(spec.name + ' ' + param.label);
    const label = `<label for="${id}" title="${esc(param.label)}">${esc(param.label)}</label>`;
    const discrete = `id="${id}" data-inspector-node="${esc(node.id)}" data-param="${esc(param.id)}" aria-label="${name}"`;
    if (param.type === 'select') {
      const options = param.options.map(option => `<option value="${esc(option.value)}"${option.value === value ? ' selected' : ''}>${esc(option.label)}</option>`).join('');
      // vsf-ignore: HTML select element with escaped attributes and bundled options.
      return `<div class="panel-setting">${label}<select ${discrete}>${options}</select></div>`;
    }
    if (param.type === 'boolean') {
      return `<div class="panel-setting panel-switch">${label}<input type="checkbox" ${discrete}${value ? ' checked' : ''}></div>`;
    }
    if ((spec.id === 'constant' && param.id === 'value') || param.id === 'seed') {
      return `<div class="panel-setting">${label}<input type="number" ${discrete} min="${param.min}" max="${param.max}" step="${param.step}" value="${value}"></div>`;
    }
    const dial = fader ? '' : `<span class="knob-face" data-knob-face="${key}" style="--knob-angle:${knobPosition(value, param)}deg" aria-hidden="true"></span>`;
    const log = param.scale === 'log' && param.min > 0;
    const range = log ? `min="0" max="1" step="0.001" value="${dialFraction(value, param)}" data-panel-log` : `min="${param.min}" max="${param.max}" step="${param.step}" value="${value}"`;
    const display = esc(formatValue(value, param));
    return `<div class="node-knob${fader ? ' channel-fader' : ''}">${label}<div class="panel-slider">${dial}<input id="${id}" type="range" ${range} data-node-param="${esc(node.id)}" data-param="${esc(param.id)}" aria-label="${name}" aria-valuetext="${display}"></div><output data-node-output="${key}">${display}</output></div>`;
  }

  function panelControls(node, spec, layout) {
    const wave = oscillatorTraces[spec.id];
    const illustration = wave ? `<svg class="panel-wave" viewBox="0 0 98 30" aria-hidden="true"><path d="M1 15H97" class="panel-wave-axis"/><path d="${wave}"/></svg>` : '';
    const params = editableParameters(node, spec);
    const controls = params.map(param => panelParameter(node, spec, param, layout === 'mixer' && param.id.startsWith('level'))).join('');
    const storedSteps = layout === 'sequencer' && Array.isArray(node.state?.steps) ? node.state.steps : [];
    const pattern = storedSteps.length ? '<div class="panel-steps" role="group" aria-label="저장된 스텝 패턴">' + storedSteps.map((step, index) => `<span class="${step.enabled ? 'enabled' : ''}"${index >= node.params.length ? ' hidden' : ''} title="${index + 1}번 ${step.enabled ? `MIDI ${step.pitch}` : '쉼표'}">${step.enabled ? esc(step.pitch) : '–'}</span>`).join('') + '</div>' : '';
    return `${illustration}<div class="node-knobs" style="--panel-columns:${layout === 'mixer' ? 4 : Math.max(1, Math.min(3, params.length))}">${controls}</div>${pattern}`;
  }

  function renderModulePanel(node) {
    const spec = moduleById.get(node.moduleId);
    if (!spec) return '';
    const layout = panelLayout(spec);
    const selected = state.selected === node.id;
    const portColumn = (ports, direction, title) => `<div class="port-column${direction === 'output' ? ' outputs' : ' inputs'}"><span class="jack-bank-label" aria-hidden="true">${ports.length ? title : ''}</span>${ports.map(port => portHTML(node, port, direction)).join('')}</div>`;
    return `<article class="rack-node${selected ? ' selected' : ''}" data-node="${esc(node.id)}" data-panel="${layout}" style="left:${node.x}px;top:${node.y}px;--node-color:${categoryColors[spec.category]}">
      <button class="node-handle" data-drag-node="${esc(node.id)}" aria-pressed="${selected}" aria-label="${esc(spec.name)} 선택 및 이동"><strong class="node-title">${esc(spec.name)}</strong><span class="node-kind">${esc(spec.nameKo)}</span></button>
      <div class="panel-controls">${panelControls(node, spec, layout)}</div>
      <div class="node-ports">${portColumn(spec.inputs, 'input', '입력')}${portColumn(spec.outputs, 'output', '출력')}</div>
    </article>`;
  }

  function renderNodes() {
    $('#rack-empty').hidden=state.patch.nodes.length>0;
    // vsf-ignore: panel markup escapes strings; coordinates and control values come from the validated patch.
    $('#rack-nodes').innerHTML = state.patch.nodes.map(renderModulePanel).join('');
    refreshRackPorts();
    resizeCanvas();requestAnimationFrame(drawCables);
  }
  function portHTML(node,p,direction) {
    const output = direction === 'output';
    const label = `${moduleById.get(node.moduleId).name} ${node.id} · ${p.label} ${output?'출력':'입력'}`;
    const voltage = portVoltageLabel(node, p);
    const name = voltage ? `${label} · ${voltage}` : label;
    return `<button class="port${output ? ' outputs' : ''}" data-port="${esc(p.id)}" data-port-node="${esc(node.id)}" data-direction="${direction}" data-port-label="${esc(name)}" data-jack-label="${esc(label)}"${!output && usesPianoScore(node) ? ' disabled' : ''} style="--port-color:${colors[p.type]}" aria-label="${esc(name)}"><span class="port-jack" aria-hidden="true"></span><span class="port-face-label">${esc(p.label)}<small${voltage ? '' : ' hidden'}>${esc(voltage)}</small></span></button>`;
  }

  function portVoltageLabel(node, port) {
    const resolved = core.resolvePort(node, port);
    const profile = core.voltageProfile?.(resolved);
    return profile?.label || profile?.unit || '';
  }

  function refreshPanelUnits(node, outputs) {
    const buttons = $$('#rack-nodes .port.outputs').filter(button => button.dataset.portNode === node.id);
    for (const port of outputs) {
      const button = buttons.find(candidate => candidate.dataset.port === port.id);
      if (!button) continue;
      const voltage = portVoltageLabel(node, port);
      const badge = $('small', button);
      badge.textContent = voltage;
      badge.hidden = !voltage;
      button.dataset.portLabel = voltage ? `${button.dataset.jackLabel} · ${voltage}` : button.dataset.jackLabel;
      button.setAttribute('aria-label', button.dataset.portLabel);
    }
    refreshRackPorts();
  }
  const endpointKey = (node, port) => `${node}:${port}`;
  const sameEndpoint = (a, b) => a?.node === b.node && a.port === b.port;
  const jackEndpoint = button => ({node:button.dataset.portNode, port:button.dataset.port});
  let cableDrag = null;
  let suppressCableClick = false;
  const cablePath = (a, b) => {
    const bend = Math.max(36, Math.min(100, Math.abs(b.x - a.x) / 3));
    return `M${a.x} ${a.y} C${a.x + bend} ${a.y},${b.x - bend} ${b.y},${b.x} ${b.y}`;
  };
  function jackCenter(jack, matrix) {
    const rect = jack.getBoundingClientRect();
    return new DOMPoint(rect.left + rect.width / 2, rect.top + rect.height / 2).matrixTransform(matrix);
  }

  function portName(point, output) {
    const node = state.patch.nodes.find(item => item.id === point.node);
    const spec = moduleById.get(node?.moduleId);
    const port = spec?.[output ? 'outputs' : 'inputs'].find(item => item.id === point.port);
    return `${spec?.name ?? '모듈'} ${point.node} · ${port?.label ?? point.port}`;
  }

  function refreshRackPorts() {
    const incoming = new Map(), outgoing = new Map();
    for (const edge of state.patch.connections) {
      incoming.set(endpointKey(edge.to.node, edge.to.port), edge);
      const key = endpointKey(edge.from.node, edge.from.port);
      outgoing.set(key, (outgoing.get(key) ?? 0) + 1);
    }
    for (const button of $$('#rack-nodes .port')) {
      const {portNode, port, direction, portLabel} = button.dataset;
      const key = endpointKey(portNode, port);
      const output = direction === 'output';
      const linked = output ? outgoing.has(key) : incoming.has(key);
      const pending = output && sameEndpoint(state.pendingPort, {node:portNode, port});
      let description = '연결 없음';
      if (button.disabled) description = pianoPortHelp;
      else if (pending) description = '연결할 입력 선택 중';
      else if (output && linked) description = `케이블 ${outgoing.get(key)}개 연결됨`;
      else if (linked) description = `${portName(incoming.get(key).from, true)}에서 연결됨`;
      button.classList.toggle('is-linked', linked);
      button.classList.toggle('pending', pending);
      if (output) button.setAttribute('aria-pressed', String(pending));
      button.setAttribute('aria-description', description);
      button.title = `${portLabel} · ${description}`;
    }
  }
  function rackContentSize() {
    const cards = $$('.rack-node');
    return {
      width: Math.max(0, ...cards.map(card => card.offsetLeft + card.offsetWidth)),
      height: Math.max(0, ...cards.map(card => card.offsetTop + card.offsetHeight))
    };
  }
  function resizeCanvas() {
    const content = rackContentSize();
    const width = Math.max(1400, content.width + 73);
    const height = Math.max(850, content.height + 90);
    const canvas = $('#rack-canvas');
    canvas.style.width = width + 'px';
    canvas.style.height = height + 'px';
    canvas.style.transform = 'scale('+state.zoom+')';
    canvas.style.setProperty('--rack-zoom', state.zoom);
    $('#rack-size').style.width = width * state.zoom + 'px';
    $('#rack-size').style.height = height * state.zoom + 'px';
    const percentage = state.zoom * 100;
    $('#zoom-value').textContent = (percentage < 1 ? percentage.toFixed(1) : Math.round(percentage)) + '%';
    $('#zoom-out').disabled = state.zoom <= .3;
    $('#zoom-in').disabled = state.zoom >= 1.5;
  }
  function drawCables() {
    if (state.view !== 'studio') return;
    const focusedEdge = document.activeElement?.dataset?.edge;
    const layer = $('#cables');
    const matrix = layer.getScreenCTM?.()?.inverse();
    if (!matrix || !Number.isFinite(matrix.a)) return;
    const sockets = new Map($$('#rack-nodes .port').map(el => {
      const {direction, portNode, port} = el.dataset;
      return [`${direction}:${endpointKey(portNode, port)}`, $('.port-jack', el)];
    }));
    const portLocation = (endpoint, direction) => {
      const jack = sockets.get(`${direction}:${endpointKey(endpoint.node, endpoint.port)}`);
      return jack && jackCenter(jack, matrix);
    };
    const visible = document.createDocumentFragment(), hitAreas = document.createDocumentFragment();
    const svg = 'http://www.w3.org/2000/svg';
    let restoreFocus;
    for (const edge of state.patch.connections) {
      const a = portLocation(edge.from, 'output'), b = portLocation(edge.to, 'input');
      if (!a || !b) continue;
      const path = document.createElementNS(svg, 'path');
      path.setAttribute('d', cablePath(a, b));
      const hit = path.cloneNode();
      hit.dataset.rackCable = edge.id;
      hitAreas.append(hit);

      path.dataset.edge = edge.id;
      path.setAttribute('stroke', colors[edge.kind]);
      path.setAttribute('role', 'button');
      path.setAttribute('tabindex', '0');
      path.setAttribute('aria-label', `${portName(edge.from, true)} → ${portName(edge.to, false)}`);
      const selected = state.selectedEdge === edge.id;
      path.classList.toggle('selected', selected);
      path.classList.toggle('cable-moving', cableDrag?.preview != null && !cableDrag.check?.branching && cableDrag.original?.id === edge.id);
      path.setAttribute('aria-pressed', String(selected));
      visible.append(path);
      if (edge.id === focusedEdge) restoreFocus = path;
    }
    if (cableDrag?.preview) visible.append(cableDrag.preview);
    layer.replaceChildren(visible);
    $('#cable-hits').replaceChildren(hitAreas);
    restoreFocus?.focus({preventScroll:true});
  }
  const mappingFields = ['inMin', 'inMax', 'outMin', 'outMax'];

  function renderConnection(target, edge) {
    target.replaceChildren($('#connection-inspector').content.cloneNode(true));
    $('.inspector-subtitle', target).textContent = edge.kind.toUpperCase() + ' SIGNAL';
    $('.connection-detail', target).textContent = `${portName(edge.from, true)}\n↓\n${portName(edge.to, false)}`;
    if (edge.mapping) {
      for (const id of mappingFields) $('#mapping-' + id, target).value = edge.mapping[id];
      $('#mapping-curve', target).value = edge.mapping.curve;
    } else $('.mapping-fields', target).remove();
    fillIcons(target);
  }

  function applyMapping() {
    const edge = state.patch.connections.find(item => item.id === state.selectedEdge);
    if (!edge?.mapping) return;
    const mapping = {curve:$('#mapping-curve').value, clamp:true};
    for (const id of mappingFields) {
      const value = $('#mapping-' + id).value;
      mapping[id] = Number(value);
      if (!value || !Number.isFinite(mapping[id])) return toast('변환 범위에 유효한 숫자를 입력하세요.', true);
    }
    if (Object.keys(mapping).every(id => mapping[id] === edge.mapping[id])) return;
    const candidate = {...state.patch, connections:state.patch.connections.map(item => item === edge ? {...edge, mapping} : item)};
    const prepared = core.compilePatch(candidate, state.revision + 1);
    if (!prepared.valid) return toast(prepared.errors[0], true);
    commitBefore();
    state.patch = prepared.patch;
    renderHistory();
    save();
    playback?.sync();
    toast('CV 변환 범위를 적용했습니다.');
  }

  function renderInspector() {
    const target=$('#inspector');
    const edge = state.patch.connections.find(item => item.id === state.selectedEdge);
    if (edge) return renderConnection(target, edge);
    const n=state.patch.nodes.find(n=>n.id===state.selected),m=n&&moduleById.get(n.moduleId);
    // vsf-ignore: the empty inspector uses fixed copy and bundled icon markup.
    if(!n||!m){target.innerHTML='<span class="eyebrow">INSPECTOR</span><div class="inspector-placeholder">'+icon('cursor')+'<h3>모듈을 선택하세요.</h3><p>무엇을 하는 모듈인지,<br>어떤 값을 조절할 수 있는지<br>여기서 자세히 볼 수 있어요.</p></div>';return;}
    // vsf-ignore: inspector text and IDs are escaped and input values are validated numerically or from bundled options.
    target.innerHTML='<span class="eyebrow">'+esc(m.code)+' · '+esc(categories[m.category])+'</span><h2>'+esc(m.name)+'</h2><p class="inspector-subtitle">'+esc(m.nameKo)+'</p><p class="inspector-description">'+esc(usesPianoScore(n)?pianoPortHelp:(m.beginner||m.description))+'</p>'+editableParameters(n,m).map(p=>{const id='param-'+n.id+'-'+p.id;let field='';if(p.type==='number')field='<input id="'+esc(id)+'" type="number" min="'+p.min+'" max="'+p.max+'" step="'+p.step+'" value="'+n.params[p.id]+'" data-inspector-node="'+esc(n.id)+'" data-param="'+esc(p.id)+'"><input type="range" min="'+p.min+'" max="'+p.max+'" step="'+p.step+'" value="'+n.params[p.id]+'" data-node-param="'+esc(n.id)+'" data-param="'+esc(p.id)+'" aria-label="'+esc(p.label)+' 슬라이더">';else if(p.type==='select')field='<select id="'+esc(id)+'" data-inspector-node="'+esc(n.id)+'" data-param="'+esc(p.id)+'">'+(p.options||[]).map(o=>'<option value="'+esc(o.value)+'" '+(o.value===n.params[p.id]?'selected':'')+'>'+esc(o.label)+'</option>').join('')+'</select>';else field='<input id="'+esc(id)+'" type="checkbox" '+(n.params[p.id]?'checked':'')+' data-inspector-node="'+esc(n.id)+'" data-param="'+esc(p.id)+'">';return '<div class="parameter-field"><label for="'+esc(id)+'">'+esc(p.label)+'<span>'+esc(p.unit||'')+'</span></label>'+field+'</div>';}).join('')+'<hr><button class="text-button" data-module-detail="'+esc(m.id)+'">모듈 설명과 포트 보기</button><p class="port-summary">'+(usesPianoScore(n)?0:m.inputs.length)+' INPUTS · '+m.outputs.length+' OUTPUTS<br>모듈 추가 단계: '+esc(m.milestone)+'</p><hr><button class="button danger-button full" id="delete-node">'+icon('trash')+' 모듈 삭제</button>';
    window.FormantAnalyserUI?.mount(target, n);
  }
  function updateParam(nodeId, paramId, nextValue, syncFocused = false) {
    const result = core.commands.setParameter(state.patch, nodeId, paramId, nextValue);
    if (!result.valid) {
      toast(result.error, true);
      return false;
    }
    const {value, param} = result;
    const node = state.patch.nodes.find(item => item.id === nodeId);
    const outputs = moduleById.get(node.moduleId).outputs.filter(port => port.unitFromParameter === paramId);
    if (outputs.length) refreshPanelUnits(node, outputs);
    else playback?.setParameter(nodeId, paramId, value);
    const paramKey = nodeId + ':' + paramId;
    $$('[data-node-output]').filter(el => el.dataset.nodeOutput === paramKey)
      .forEach(el => el.textContent = formatValue(value, param));
    $$('[data-knob-face]').filter(el => el.dataset.knobFace === paramKey)
      .forEach(el => el.style.setProperty('--knob-angle', knobPosition(value, param) + 'deg'));
    $$('[data-node-param],[data-inspector-node]').filter(el =>
      (el.dataset.nodeParam || el.dataset.inspectorNode) === nodeId && el.dataset.param === paramId
    ).forEach(el => {
      if (el.hasAttribute('aria-valuetext')) el.setAttribute('aria-valuetext', formatValue(value, param));
      if (!syncFocused && el === document.activeElement) return;
      if (el.type === 'checkbox') el.checked = value;
      else el.value = el.hasAttribute('data-panel-log') ? dialFraction(value, param) : value;
    });
    if (paramId === 'length' && node.state?.steps) {
      $$(`[data-node="${CSS.escape(nodeId)}"] .panel-steps span`).forEach((step, index) => { step.hidden = index >= value; });
    }
    return true;
  }
  function addModule(id) {const m=moduleById.get(id);if(!m)return;if(state.patch.nodes.length>=core.MAX_NODES)return toast('한 패치에 '+core.MAX_NODES+'개 인스턴스까지 배치할 수 있습니다.',true);commitBefore();const nId=uid(id);const count=state.patch.nodes.length;let x=40+(count%5)*244,y=56+Math.floor(count/5)*405;while(state.patch.nodes.some(n=>Math.abs(n.x-x)<210&&Math.abs(n.y-y)<390)){x+=244;if(x>1300){x=40;y+=405;}}const node=core.createNode(id,nId,x,y);state.patch.nodes.push(node);state.selected=node.id;state.selectedEdge=null;$('#detail-dialog').close();setView('studio');save();requestAnimationFrame(()=>{if(state.view!=='studio')return;$('[data-drag-node="'+node.id+'"]')?.focus();$('#rack-viewport').scrollTo({left:Math.max(0,(x-30)*state.zoom),top:Math.max(0,(y-50)*state.zoom)});});toast(m.name+' 모듈을 추가했습니다.');}
  function deleteNode() {
    if (!state.selected) return;
    const before = clone(state.patch);
    if (!core.commands.deleteNodes(state.patch, [state.selected])) return;
    pushUndo(before);
    state.selected = null;
    state.pendingPort = null;
    renderStudio();
    $('#rack-viewport').focus({preventScroll:true});
    save();
    toast('모듈과 연결을 삭제했습니다.');
  }
  function deleteConnection() {if(!state.selectedEdge)return;commitBefore();state.patch.connections=state.patch.connections.filter(e=>e.id!==state.selectedEdge);state.selectedEdge=null;renderStudio();$('#rack-viewport').focus({preventScroll:true});save();toast('케이블을 삭제했습니다.');}
  function setPendingPort(point) {
    state.pendingPort = point;
    refreshRackPorts();
  }
  function choosePort(el) {
    if (el.disabled) return;
    const point = jackEndpoint(el);
    if (el.dataset.direction === 'output') {
      if (sameEndpoint(state.pendingPort, point)) {
        setPendingPort(null);
        return toast('출력 포트 선택을 취소했습니다.');
      }
      setPendingPort(point);
      return toast(`${portName(point, true)} 출력에서 연결할 입력을 선택하세요. Esc로 취소할 수 있습니다.`);
    }
    const existing = state.patch.connections.find(edge => sameEndpoint(edge.to, point));
    if (existing) {
      const conflict = state.pendingPort && !sameEndpoint(state.pendingPort, existing.from);
      const route = `${portName(existing.from, true)} → ${portName(existing.to, false)}`;
      if (!conflict) setPendingPort(null);
      setSelection(null, existing.id);
      return toast(conflict ? `${route} 연결을 먼저 삭제한 뒤 다시 연결하세요.` : `${route} 연결을 선택했습니다.`, Boolean(conflict));
    }
    if (!state.pendingPort) return toast(`${portName(point, false)} 입력이 비어 있습니다. 먼저 출력 포트를 선택하세요.`);
    connectJacks(state.pendingPort, point);
  }
  function checkJacks(from, to, original) {
    const connections = original ? state.patch.connections.filter(edge => edge !== original) : state.patch.connections;
    return core.connectionCheck({...state.patch, connections}, from, to);
  }
  function connectJacks(from, to, original) {
    if (original && sameEndpoint(original.from, from) && sameEndpoint(original.to, to)) return;
    const check = checkJacks(from, to, original);
    if (!check.valid) return toast(check.error, true);
    const edge = {id: original?.id ?? uid('c'), from, to, kind: check.kind, ...(check.adapter ? {adapter: check.adapter} : {}), ...(check.mapping ? {mapping: check.mapping} : {})};
    const connections = original ? state.patch.connections.map(item => item === original ? edge : item) : [...state.patch.connections, edge];
    const prepared = core.compilePatch({...state.patch, connections}, state.revision + 1);
    if (!prepared.valid) return toast(prepared.errors[0], true);
    commitBefore();
    state.patch = prepared.patch;
    setPendingPort(null);
    setSelection(null, edge.id);
    drawCables();
    updatePatchCounts();
    renderHistory();
    save();
    playback?.sync();
    toast(original ? '케이블을 다시 연결했습니다.' : check.adapter === 'cv-range' ? '케이블 연결 · 변조 범위 매핑을 적용했습니다.' : '케이블을 연결했습니다.');
  }

  function startCableDrag(event) {
    const button = event.target.closest('.port');
    if (!button || button.disabled || event.button !== 0 || !event.isPrimary || cableDrag) return;
    const point = jackEndpoint(button);
    const output = button.dataset.direction === 'output';
    const original = output
      ? state.patch.connections.find(edge => edge.id === state.selectedEdge && sameEndpoint(edge.from, point))
      : state.patch.connections.find(edge => sameEndpoint(edge.to, point));
    const targetIsInput = output !== Boolean(original);
    const fixed = original ? (targetIsInput ? original.from : original.to) : point;
    const fixedDirection = targetIsInput ? 'output' : 'input';
    const fixedButton = original ? $$('#rack-nodes .port').find(port => port.dataset.direction === fixedDirection && sameEndpoint(jackEndpoint(port), fixed)) : button;
    if (!fixedButton) return;
    cableDrag = {id:event.pointerId, x:event.clientX, y:event.clientY, patch:state.patch, revision:state.revision,
      original, fixed, fixedJack:$('.port-jack', fixedButton), targetIsInput, origin:button};
    button.setPointerCapture(event.pointerId);
  }
  function cableTarget(event) {
    return document.elementFromPoint(event.clientX, event.clientY)?.closest('#rack-nodes .port') ?? null;
  }
  function checkCableTarget(drag, button) {
    if (button.disabled) return {valid:false, error:button.getAttribute('aria-description')};
    const target = jackEndpoint(button);
    const branching = drag.original && drag.origin.dataset.direction === 'output' && button.dataset.direction === 'input';
    const targetIsInput = drag.targetIsInput || branching;
    if (button.dataset.direction !== (targetIsInput ? 'input' : 'output')) {
      return {valid:false, error:'놓을 잭의 입력·출력 방향을 확인하세요.'};
    }
    const fixed = branching ? jackEndpoint(drag.origin) : drag.fixed;
    const [from, to] = targetIsInput ? [fixed, target] : [target, fixed];
    const original = branching ? undefined : drag.original;
    return {...checkJacks(from, to, original), from, to, original, branching};
  }
  function moveCableDrag(event) {
    const drag = cableDrag;
    if (!drag || drag.id !== event.pointerId || drag.cancelled || drag.patch !== state.patch || drag.revision !== state.revision) return;
    if (!drag.moved && Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < 5) return;
    drag.moved = true;
    const layer = $('#cables');
    const matrix = layer.getScreenCTM()?.inverse();
    if (!matrix || !Number.isFinite(matrix.a)) return;
    if (!drag.preview) {
      drag.preview = document.createElementNS(layer.namespaceURI, 'path');
      drag.preview.classList.add('cable-preview');
      drag.preview.setAttribute('aria-hidden', 'true');
      layer.append(drag.preview);
    }
    const button = cableTarget(event);
    if (drag.target !== button) {
      drag.target?.classList.remove('cable-snap', 'cable-rejected');
      drag.target = button;
      drag.check = button && checkCableTarget(drag, button);
      button?.classList.add(drag.check.valid ? 'cable-snap' : 'cable-rejected');
      $$('#cables [data-edge]').find(path => path.dataset.edge === drag.original?.id)?.classList.toggle('cable-moving', !drag.check?.branching);
    }
    const fixed = jackCenter(drag.check?.branching ? $('.port-jack', drag.origin) : drag.fixedJack, matrix);
    const loose = drag.check?.valid ? jackCenter($('.port-jack', drag.target), matrix)
      : new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix);
    drag.preview.setAttribute('d', drag.targetIsInput || drag.check?.branching ? cablePath(fixed, loose) : cablePath(loose, fixed));
    drag.preview.classList.toggle('cable-rejected', drag.check?.valid === false);
  }
  function clearCablePreview(drag) {
    drag.preview?.remove();
    drag.preview = null;
    drag.target?.classList.remove('cable-snap', 'cable-rejected');
    $$('#cables .cable-moving').forEach(path => path.classList.remove('cable-moving'));
  }
  function endCableDrag(event) {
    const drag = cableDrag;
    if (!drag || drag.id !== event.pointerId) return;
    cableDrag = null;
    clearCablePreview(drag);
    if (!drag.moved || event.type !== 'pointerup') return;
    suppressCableClick = true;
    setTimeout(() => { suppressCableClick = false; }, 0);
    if (drag.cancelled || drag.patch !== state.patch || drag.revision !== state.revision) return;
    const button = cableTarget(event);
    if (!button) return;
    const check = checkCableTarget(drag, button);
    if (!check.valid) return toast(check.error, true);
    connectJacks(check.from, check.to, check.original);
  }
  function fitRack() {
    if (!state.patch.nodes.length) return;
    const viewport = $('#rack-viewport');
    const content = rackContentSize();
    state.zoom = Math.min(1, viewport.clientWidth / (content.width + 24), viewport.clientHeight / (content.height + 24));
    resizeCanvas();
    drawCables();
    viewport.scrollTo(0, 0);
  }
  // vsf-ignore: module filters and catalog markup come from bundled data, with descriptive text escaped.
  function renderModules() {$('#module-category-tabs').innerHTML=[['all','전체'],...Object.entries(categories)].map(([id,name])=>'<button class="category-chip '+(state.moduleCategory===id?'active':'')+'" data-module-category="'+id+'">'+name+'</button>').join('');const query=state.moduleSearch.toLocaleLowerCase().trim();const filtered=modules.filter(m=>(state.moduleCategory==='all'||m.category===state.moduleCategory)&&(!query||[m.id,m.name,m.nameKo,m.description,m.beginner].join(' ').toLocaleLowerCase().includes(query)));$('#module-count').textContent=filtered.length+'개 모듈 · 모든 항목은 v1.0 설계 명세입니다.';$('#module-grid').innerHTML=filtered.map(m=>'<article class="catalog-module" style="--node-color:'+categoryColors[m.category]+'"><span class="module-code">'+esc(m.code)+' / '+esc(categories[m.category])+'</span><h3>'+esc(m.name)+'</h3><span class="module-ko">'+esc(m.nameKo)+'</span><p>'+esc(m.beginner||m.description)+'</p><div class="catalog-ports"><span>'+m.inputs.length+' IN</span><span>'+m.outputs.length+' OUT</span><span>'+m.parameters.length+' PARAMETERS</span></div><div class="catalog-module-footer"><button class="text-button" data-module-detail="'+esc(m.id)+'">자세히 보기</button><button class="catalog-add" data-add-module="'+esc(m.id)+'">'+icon('plus')+' 패치에 추가</button></div></article>').join('')||( '<div class="empty-state"><h3>일치하는 모듈이 없습니다.</h3><p>다른 검색어나 분류를 사용하세요.</p></div>'); }
  function moduleDetail(id) {const m=moduleById.get(id);if(!m)return;showDialog('<div class="dialog-body"><span class="eyebrow orange">'+esc(m.code)+' / '+esc(categories[m.category])+'</span><h2>'+esc(m.name)+' <small style="font-size:16px;color:#92a880">'+esc(m.nameKo)+'</small></h2><p>'+esc(m.description)+'</p><h3>쉽게 이해하기</h3><p>'+esc(m.beginner)+'</p><h3>입력과 출력</h3><table class="help-table"><thead><tr><th>포트</th><th>방향</th><th>신호 / 단위</th></tr></thead><tbody>'+[...m.inputs.map(p=>({...p,direction:'입력'})),...m.outputs.map(p=>({...p,direction:'출력'}))].map(p=>'<tr><td>'+esc(p.label)+'</td><td>'+p.direction+'</td><td>'+esc(p.type)+' / '+esc(p.unit||'—')+'</td></tr>').join('')+'</tbody></table><h3>조절 가능한 값</h3><table class="help-table parameter-reference"><thead><tr><th>설정</th><th>기본값</th><th>범위 / 선택값</th></tr></thead><tbody>'+m.parameters.map(p=>'<tr><td>'+esc(p.label)+'</td><td>'+esc(p.type==='number'?formatValue(p.default,p):p.type==='boolean'?(p.default?'켜짐':'꺼짐'):p.default)+'</td><td>'+esc(p.type==='number'?p.min+' ~ '+p.max+' '+(p.unit||''):p.type==='select'?p.options.map(o=>o.label).join(', '):'켜짐 / 꺼짐')+'</td></tr>').join('')+'</tbody></table><h3>개발 명세</h3><p>'+esc(m.engine)+' · '+esc(m.milestone)+'</p>'+(m.notes?'<p>'+esc(Array.isArray(m.notes)?m.notes.join(' '):m.notes)+'</p>':'')+'<div class="dialog-actions"><button class="button primary" data-add-module="'+esc(m.id)+'">'+icon('plus')+' 패치에 추가</button><button class="button secondary" data-close-dialog>닫기</button></div></div>');}
  function help() {showDialog('<div class="dialog-body"><span class="eyebrow orange">A SMALL GUIDE TO BIG SOUNDS</span><h2>모듈러, 처음이어도 괜찮아요.</h2><p>모듈은 소리를 만들거나 바꾸는 작은 도구입니다. 케이블은 그 도구들을 연결합니다. 익숙해지기 전에는 프리셋 하나에서 시작하세요.</p><ol><li><strong>프리셋을 선택합니다.</strong> 장르와 난이도로 고른 뒤 ‘패치 열기’를 누르세요.</li><li><strong>매크로를 움직입니다.</strong> 하나의 슬라이더가 여러 파라미터를 함께 바꿉니다.</li><li><strong>모듈을 선택합니다.</strong> 오른쪽에서 모듈의 역할과 각 설정값을 읽을 수 있습니다.</li><li><strong>연결을 바꿉니다.</strong> 출력 포트와 입력 포트를 차례로 선택하세요. 케이블 속성에서 CV 변환 범위를 바꾸거나 연결을 삭제할 수 있습니다.</li><li><strong>같은 시퀀스를 재현합니다.</strong> 프로젝트 시드와 음계 모듈, 발생 밀도 설정을 조절해 보세요. 시드를 바꾸면 재생 중인 그래프가 처음부터 다시 시작합니다.</li><li><strong>패치와 음원을 저장합니다.</strong> 편집을 이어가려면 ‘패치 저장’을, 음원을 만들려면 ‘오디오 저장’을 사용하세요.</li></ol><div class="notice-box">localhost 또는 HTTPS에서 추천 패치를 재생하세요. 샘플 프리셋은 먼저 샘플 자산에서 파일을 연결합니다. 오디오 저장에서는 곡·잔향 길이를 지정해 WAV를 렌더하거나 재생 중 실시간으로 녹음할 수 있습니다.</div><h3>케이블 색상</h3><table class="help-table"><tr><td><span class="signal audio">오디오</span></td><td>소리 파형이 이동하는 경로</td></tr><tr><td><span class="signal cv">변조</span></td><td>음색이나 크기 등을 바꾸는 제어값</td></tr><tr><td><span class="signal pitch">음높이</span></td><td>멜로디의 높낮이, MIDI 반음 단위</td></tr><tr><td><span class="signal gate">게이트 / 클록</span></td><td>음을 시작하거나 리듬을 진행하는 신호</td></tr></table><h3>편집 단축키</h3><div class="help-shortcuts"><span><kbd>Ctrl / ⌘ + Z</kbd> 실행 취소</span><span><kbd>Ctrl + Shift + Z</kbd> 다시 실행</span><span><kbd>Delete</kbd> 선택 항목 삭제</span><span><kbd>Esc</kbd> 연결 / 창 닫기</span><span><kbd>Alt + 방향키</kbd> 선택 모듈 이동</span><span><kbd>/</kbd> 라이브러리 검색</span><span><kbd>Ctrl / ⌘ + S</kbd> 패치 JSON 저장</span></div><h3>개발 자료</h3><p>동봉된 README.md에서 마일스톤과 72개 모듈의 상세 명세를 확인할 수 있습니다. 이 페이지는 인터넷 연결 없이 열 수 있습니다.</p><div class="dialog-actions"><button class="button primary" data-close-dialog>시작하기</button></div></div>');}
  function downloadPatch() {const validation=core.validatePatch(state.patch);if(!validation.valid)return toast('저장할 수 없는 패치입니다: '+validation.errors[0],true);const blob=new Blob([JSON.stringify(state.patch,null,2)],{type:'application/json'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=(state.patch.name.replace(/[^a-zA-Z0-9가-힣_-]+/g,'-')||'formant-patch')+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);toast('패치 JSON을 저장했습니다. 오디오 파일은 포함하지 않습니다.');}
  let importRequest = 0;
  async function importFile(file) {
    if (!file) return;
    const request = ++importRequest;
    const previous = patchSnapshot();
    if (file.size > MAX_PATCH_BYTES) return toast('불러오기 실패: 패치 파일은 2 MB 이하여야 합니다.', true);
    let text;
    try {
      text = await file.text();
    } catch (_) {
      if (request === importRequest && patchSnapshot() === previous) toast('불러오기 실패: 파일을 읽을 수 없습니다.', true);
      return;
    }
    if (request !== importRequest) return;
    if (patchSnapshot() !== previous) return toast('파일을 읽는 동안 패치가 바뀌었습니다. 다시 불러오세요.', true);
    let candidate;
    try {
      candidate = JSON.parse(text);
    } catch (_) {
      return toast('불러오기 실패: 올바른 JSON 파일을 선택하세요.', true);
    }
    const prepared = core.compilePatch(candidate, state.revision + 1);
    if (!prepared.valid) return toast('불러오기 실패: ' + prepared.errors.slice(0, 3).join(' / '), true);
    openPatch(prepared, ['패치를 불러왔습니다.', ...prepared.warnings.slice(0, 2)].join(' '));
  }
  function newPatch() {
    const prepared = core.compilePatch(emptyPatch(), state.revision + 1);
    if (!prepared.valid) return toast(prepared.errors[0], true);
    void playback?.stop();
    commitBefore();
    installPatch(prepared);
    renderStudio();
    save();
    toast('새 패치를 만들었습니다. 이전 상태는 실행 취소로 돌아갈 수 있습니다.');
  }
  function renderAndRestoreFocus(render, button, key, fallback) {
    const focused = button === document.activeElement;
    render();
    if (!focused) return;
    const replacement = $$('button['+key+']').find(el => el.getAttribute(key) === button.getAttribute(key));
    (replacement || $(fallback)).focus();
  }
  document.addEventListener('click',event=>{const el=event.target.closest('button,[data-edge],[data-rack-cable]');if(!el)return;
    if(el.dataset.view){
      const fromView = el.closest('.view,#now-playing');
      if (setView(el.dataset.view) && fromView) {
        $({library:'#preset-search', studio:'#patch-name', arrangement:'#song-name', modules:'#module-search'}[state.view])?.focus();
      }
      return;
    }
    if(el.dataset.collection){state.collection=el.dataset.collection;state.genre='all';return renderAndRestoreFocus(renderPresets,el,'data-collection','#preset-search');}
    if(el.dataset.genre){state.genre=el.dataset.genre;state.collection='all';return renderAndRestoreFocus(renderPresets,el,'data-genre','#preset-search');}
    if(el.dataset.favorite){const id=el.dataset.favorite;state.favorites.has(id)?state.favorites.delete(id):state.favorites.add(id);save();return renderAndRestoreFocus(renderPresets,el,'data-favorite','#preset-search');}
    if(el.dataset.loadPreset)return loadPreset(el.dataset.loadPreset);
    if(el.dataset.presetDetail)return presetDetail(el.dataset.presetDetail);
    if(el.hasAttribute('data-close-dialog'))return $('#detail-dialog').close();
    if(el.dataset.moduleCategory){state.moduleCategory=el.dataset.moduleCategory;return renderAndRestoreFocus(renderModules,el,'data-module-category','#module-search');}
    if(el.dataset.addModule)return addModule(el.dataset.addModule);
    if(el.dataset.moduleDetail)return moduleDetail(el.dataset.moduleDetail);
    if(el.dataset.port)return choosePort(el);
    if(el.dataset.rackCable){
      $$('#cables [data-edge]').find(path => path.dataset.edge === el.dataset.rackCable)?.focus({preventScroll:true});
      return setSelection(null,el.dataset.rackCable);
    }
    if(el.dataset.edge)return setSelection(null,el.dataset.edge);
    if(el.dataset.dragNode)return setSelection(el.dataset.dragNode,null);
    if(el.id==='apply-mapping')return applyMapping();
    switch(el.id){case'help-button':case'beginner-guide':return help();case'featured-load':if(presets[0])return loadPreset(presets[0].id);break;case'clear-preset-filters':state.collection='all';state.genre='all';state.presetSearch='';state.difficulty='all';$('#preset-search').value='';$('#difficulty-filter').value='all';return renderPresets();case'add-module':setView('modules');$('#module-search').focus();break;case'new-patch':return newPatch();case'import-patch':$('#patch-file-input').click();break;case'export-patch':return downloadPatch();case'undo':return history('undo');case'redo':return history('redo');case'zoom-in':state.zoom=Math.min(1.5,state.zoom+.1);resizeCanvas();drawCables();break;case'zoom-out':if(state.zoom>.3)state.zoom=Math.max(.3,state.zoom-.1);resizeCanvas();drawCables();break;case'fit-rack':return fitRack();case'delete-node':return deleteNode();case'delete-connection':return deleteConnection();case'reset-patch':if(currentPreset())loadPreset(currentPreset().id);break;}
  });
  const listen = $('#featured-listen');
  listen.hidden = !playback?.canPlayHere;
  listen.addEventListener('click', () => {
    if (presets[0] && loadPreset(presets[0].id)) playback.start();
  });
  $('#preset-search').addEventListener('input',e=>{state.presetSearch=e.target.value;renderPresets();});
  $('#difficulty-filter').addEventListener('change',e=>{state.difficulty=e.target.value;renderPresets();});
  $('#module-search').addEventListener('input',e=>{state.moduleSearch=e.target.value;renderModules();});
  $('#patch-tempo').addEventListener('change', event => {
    const input = event.target, bpm = Number(input.value);
    if (bpm === state.patch.bpm) return;
    const previous = clone(state.patch);
    if (!core.commands.setTempo(state.patch, bpm)) {
      input.value = state.patch.bpm;
      return toast('템포는 20~300 BPM이어야 합니다.', true);
    }
    pushUndo(previous);
    save();
    renderStudio();
  });
  $('#patch-seed').addEventListener('change', event => {
    const input = event.target, seed = input.valueAsNumber;
    if (seed === state.patch.seed) return;
    const previous = clone(state.patch);
    if (!core.commands.setSeed(state.patch, seed)) {
      input.value = state.patch.seed;
      return toast('프로젝트 시드는 0~4294967295 사이의 정수여야 합니다.', true);
    }
    pushUndo(previous);
    save();
    renderHistory();
    playback?.sync();
  });
  $('#patch-file-input').addEventListener('change', event => {
    const file = event.target.files[0];
    event.target.value = '';
    return importFile(file);
  });
  document.addEventListener('input', event => {
    const input = event.target;
    if (input.dataset.macro) {
      beginTransaction();
      const id = input.dataset.macro;
      const value = Number(input.value);
      const macro = state.patch.macros.find(item => item.id === id);
      if (!macro) return;
      if (!core.commands.applyMacro(state.patch, id, value)) {
        input.value = macro.value;
        return toast('매크로가 모듈의 유효 범위를 벗어납니다.', true);
      }
      for (const target of macro.targets) {
        const {id: nodeId, params} = state.patch.nodes.find(node => node.id === target.node);
        playback?.setParameter(nodeId, target.param, params[target.param]);
      }
      $('#macro-value-'+id).textContent = Math.round(value * 100) + '%';
      renderNodes();
      renderInspector();
    } else if (input.dataset.nodeParam) {
      beginTransaction();
      let value = input.valueAsNumber;
      if (input.hasAttribute('data-panel-log')) {
        const node = state.patch.nodes.find(item => item.id === input.dataset.nodeParam);
        const param = moduleById.get(node.moduleId).parameters.find(item => item.id === input.dataset.param);
        value = Number((param.min * (param.max / param.min) ** value).toFixed(6));
      }
      if (!updateParam(input.dataset.nodeParam, input.dataset.param, value)) {
        const node = state.patch.nodes.find(item => item.id === input.dataset.nodeParam);
        const param = node && moduleById.get(node.moduleId).parameters.find(item => item.id === input.dataset.param);
        if (param) input.value = input.hasAttribute('data-panel-log') ? dialFraction(node.params[param.id], param) : node.params[param.id];
      }
    }
  });
  document.addEventListener('change',e=>{const el=e.target;if(el.dataset.macro||el.dataset.nodeParam)return endTransaction();if(el.dataset.inspectorNode){beginTransaction();const n=state.patch.nodes.find(n=>n.id===el.dataset.inspectorNode);const p=moduleById.get(n.moduleId).parameters.find(p=>p.id===el.dataset.param);let val=el.type==='checkbox'?el.checked:p.type==='number'?Number(el.value):el.value;if(p.type==='select')val=p.options.find(o=>String(o.value)===String(val))?.value;if(p.type==='number'&&(!Number.isFinite(val)||el.value==='')){el.value=n.params[p.id];state.transaction=null;return toast('유효한 숫자를 입력하세요.',true);}updateParam(n.id,p.id,val);el.value=n.params[p.id];endTransaction();}});

  const studio = $('#view-studio');
  const studioRange = 'input[type="range"]:is([data-node-param], [data-macro], #audio-monitor-gain)';
  let rangeDrag;
  studio.addEventListener('pointerdown', event => {
    const input = event.target.closest(studioRange);
    if (!input || input.disabled || rangeDrag || !event.isPrimary || event.button !== 0) return;
    const vertical = Boolean(input.closest('.channel-fader'));
    const knob = Boolean(input.closest('.node-knob')) && !vertical;
    const bounds = input.getBoundingClientRect();
    rangeDrag = {
      input, pointerId:event.pointerId, x:event.clientX, y:event.clientY, value:input.valueAsNumber,
      axis:knob ? null : vertical ? 'y' : 'x',
      travel:knob ? 240 : Math.max(140, vertical ? bounds.height : bounds.width),
      moved:false,
    };
    input.focus({preventScroll:true});
    input.setPointerCapture(event.pointerId);
    event.preventDefault();
  });
  studio.addEventListener('pointermove', event => {
    if (!rangeDrag || rangeDrag.pointerId !== event.pointerId) return;
    const {input, x, y, value, travel} = rangeDrag;
    const dx = event.clientX - x, dy = y - event.clientY;
    if (!rangeDrag.moved && Math.max(Math.abs(dx), Math.abs(dy)) < 3) return;
    rangeDrag.axis ??= Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y';
    const delta = rangeDrag.axis === 'x' ? dx : dy;
    const previous = input.value;
    input.value = value + delta / travel * (Number(input.max) - Number(input.min));
    if (input.value === previous) return;
    rangeDrag.moved = true;
    input.dispatchEvent(new Event('input', {bubbles:true}));
  });
  function finishRangeDrag(event) {
    if (!rangeDrag || rangeDrag.pointerId !== event.pointerId) return;
    const {input, moved} = rangeDrag;
    rangeDrag = null;
    if (!moved) return;
    if (input.isConnected) input.dispatchEvent(new Event('change', {bubbles:true}));
    else if (state.transaction) endTransaction();
  }
  studio.addEventListener('pointerup', finishRangeDrag);
  studio.addEventListener('pointercancel', finishRangeDrag);
  document.addEventListener('lostpointercapture', finishRangeDrag);
  studio.addEventListener('dblclick', event => {
    const input = event.target.closest(studioRange);
    if (!input || input.disabled || event.button !== 0) return;
    const {macro, nodeParam, param:paramId} = input.dataset;
    const presetPatch = currentPreset()?.patch;
    if (macro) {
      const initial = presetPatch?.macros.find(item => item.id === macro);
      if (!initial) return;
      input.value = initial.value;
      input.dispatchEvent(new Event('input', {bubbles:true}));
      input.dispatchEvent(new Event('change', {bubbles:true}));
    } else if (nodeParam) {
      const node = state.patch.nodes.find(item => item.id === nodeParam);
      const param = node && moduleById.get(node.moduleId).parameters.find(item => item.id === paramId);
      if (!param) return;
      const initial = presetPatch?.nodes.find(item => item.id === node.id && item.moduleId === node.moduleId);
      beginTransaction();
      updateParam(node.id, paramId, initial?.params[paramId] ?? param.default, true);
      endTransaction();
    }
  });

  const rackCoordinate = value => Math.min(100000, Math.max(0, value));
  function moveNode(node, x, y) {
    if (node.x === x && node.y === y) return;
    node.x = x;
    node.y = y;
    const card = $$('.rack-node').find(el => el.dataset.node === node.id);
    card.style.left = x + 'px';
    card.style.top = y + 'px';
    resizeCanvas();
    drawCables();
  }
  let drag = null;
  $('#rack-nodes').addEventListener('pointerdown', event => {
    const handle = event.target.closest('[data-drag-node]');
    if (!handle || drag || event.button !== 0) return;
    const node = state.patch.nodes.find(n => n.id === handle.dataset.dragNode);
    if (!node) return;
    handle.focus({preventScroll: true});
    setSelection(node.id, null);
    drag = {node, pointerId: event.pointerId, startX: event.clientX, startY: event.clientY, x: node.x, y: node.y, before: clone(state.patch), moved: false};
    handle.setPointerCapture(event.pointerId);
    event.preventDefault();
  });
  $('#rack-nodes').addEventListener('pointermove', event => {
    if (!drag || drag.pointerId !== event.pointerId) return;
    const dx = (event.clientX - drag.startX) / state.zoom;
    const dy = (event.clientY - drag.startY) / state.zoom;
    if (!drag.moved && Math.abs(dx) + Math.abs(dy) <= 3) return;
    drag.moved = true;
    const x = rackCoordinate(Math.round((drag.x + dx) / 8) * 8);
    const y = rackCoordinate(Math.round((drag.y + dy) / 8) * 8);
    moveNode(drag.node, x, y);
  });
  function endDrag(event) {
    if (!drag || drag.pointerId !== event.pointerId) return;
    const {node, x, y, before} = drag;
    drag = null;
    if (!state.patch.nodes.includes(node) || (node.x === x && node.y === y)) return;
    if (event.type !== 'pointerup') return moveNode(node, x, y);
    pushUndo(before);
    save();
    renderHistory();
  }
  $('#rack-nodes').addEventListener('pointerup', endDrag);
  $('#rack-nodes').addEventListener('pointercancel', endDrag);
  document.addEventListener('lostpointercapture', endDrag);
  const rackViewport = $('#rack-viewport');
  rackViewport.addEventListener('pointerdown', startCableDrag);
  rackViewport.addEventListener('pointermove', moveCableDrag);
  rackViewport.addEventListener('pointerup', endCableDrag);
  rackViewport.addEventListener('pointercancel', endCableDrag);
  document.addEventListener('lostpointercapture', endCableDrag);
  rackViewport.addEventListener('click', event => {
    if (suppressCableClick && event.detail !== 0) {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  }, true);
  $('#rack-viewport').addEventListener('click',event=>{if(event.target.id==='rack-canvas'||event.target.id==='rack-nodes'||event.target.id==='rack-size'||event.target.id==='cables')setSelection(null,null);});
  $('#detail-dialog').addEventListener('click',e=>{if(e.target===$('#detail-dialog')){const r=e.target.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)e.target.close();}});
  const arrowSteps = {ArrowLeft: [-16, 0], ArrowRight: [16, 0], ArrowUp: [0, -16], ArrowDown: [0, 16]};
  document.addEventListener('keydown', event => {
    if (event.defaultPrevented || event.isComposing || $('dialog[open]') || drag) return;
    if (cableDrag) {
      if (event.key === 'Escape') {
        event.preventDefault();
        cableDrag.cancelled = true;
        clearCablePreview(cableDrag);
      }
      return;
    }
    const editing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName);
    const meta = event.ctrlKey || event.metaKey;
    const key = event.key;
    if (state.view === 'arrangement') {
      if (meta && key.toLowerCase() === 's' && !event.defaultPrevented) {
        event.preventDefault();
        $('#song-save').click();
      }
      return;
    }
    if (key === 'Escape' && state.pendingPort) return setPendingPort(null);
    if (meta && key.toLowerCase() === 's') {
      event.preventDefault();
      return downloadPatch();
    }
    if (editing) return;
    const edge = event.target.dataset?.edge;
    if (edge && (key === 'Enter' || key === ' ')) {
      event.preventDefault();
      return setSelection(null, edge);
    }
    if (event.altKey && Object.hasOwn(arrowSteps, key) && state.view === 'studio' && state.selected) {
      event.preventDefault();
      const node = state.patch.nodes.find(n => n.id === state.selected);
      const [dx, dy] = arrowSteps[key];
      const x = rackCoordinate(node.x + dx), y = rackCoordinate(node.y + dy);
      if (x === node.x && y === node.y) return;
      commitBefore();
      moveNode(node, x, y);
      if (document.activeElement.dataset?.dragNode === node.id) document.activeElement.scrollIntoView({block: 'nearest', inline: 'nearest'});
      renderHistory();
      return save();
    }
    if (meta && key.toLowerCase() === 'z') {
      event.preventDefault();
      return history(event.shiftKey ? 'redo' : 'undo');
    }
    if (meta && key.toLowerCase() === 'y') {
      event.preventDefault();
      return history('redo');
    }
    if (key === '/') {
      event.preventDefault();
      if (state.view === 'modules') return $('#module-search').focus();
      setView('library');
      return $('#preset-search').focus();
    }
    if ((key === 'Delete' || key === 'Backspace') && state.view === 'studio') {
      event.preventDefault();
      if (edge) setSelection(null, edge);
      if (state.selectedEdge) return deleteConnection();
      deleteNode();
    }
  });
  window.addEventListener('resize',()=>{if(state.view==='studio'){resizeCanvas();drawCables();}});
  window.addEventListener('beforeunload', event => {
    if (trackEdit && JSON.stringify(state.patch) !== trackEdit.initial) event.preventDefault();
  });
  // vsf-ignore: the hero artwork is generated from the bundled preset and allowlisted hex colors.
  fillIcons();if(presets[0]){$('#hero-art').innerHTML=art(presets[0],'hero');$('#hero-preset-name').textContent=presets[0].name.toUpperCase();}renderPresets();renderHistory();save();
  window.FormantUI = Object.freeze({
    getPatch:()=>clone(state.patch), getView:()=>state.view, loadPreset, setView,
    getSong:()=>arrangement?.getSong(),
    validate:()=>core.validatePatch(state.patch),
    compile:()=>core.compilePatch(state.transaction ?? state.patch, state.revision),
    eventLog:()=>playback?.eventLog() ?? null
  });
  arrangement = window.FormantArrangement?.mount($('#view-arrangement'), {
    onOpenRack:openTrackRack,
    getRackPatch:()=>clone(trackEdit?.standalone.patch ?? state.patch),
    onPlay:()=>playback?.stop(),
  });
})();
