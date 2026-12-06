/* Studio asset bindings. Filenames, origins and licenses are rendered as text. */
(function (root) {
  'use strict';
  const store = root.FormantAssets;
  const formats = '.wav,.wave,.flac,.mp3,.ogg,.oga,.opus,audio/wav,audio/flac,audio/mpeg,audio/ogg';

  function attach({getPatch, commit, changed}) {
    const document = root.document;
    const host = document.getElementById('sample-assets');
    if (!host) return {render() {}};
    function element(tag, content, className) {
      const node = document.createElement(tag);
      if (content) node.textContent = content;
      if (className) node.className = className;
      return node;
    }

    const heading = element('h3', '샘플 자산');
    const status = element('p', '', 'asset-status');
    status.id = 'sample-asset-status';
    status.setAttribute('role', 'status');
    const content = element('div', '', 'asset-list');
    const chooser = element('input');
    chooser.type = 'file';
    chooser.accept = formats;
    chooser.id = 'sample-file-input';
    chooser.hidden = true;
    host.replaceChildren(heading, status, content, chooser);
    let busy = false, selection, lastPatch, hydration;

    function button(label, handle) {
      const node = element('button', label, 'button secondary compact');
      node.type = 'button';
      node.disabled = busy || !store.supported();
      node.addEventListener('click', handle);
      return node;
    }

    function field(label, value) {
      const labelNode = element('label', label);
      const input = element('input');
      input.type = 'text';
      input.maxLength = 240;
      input.value = value;
      input.disabled = busy || !store.supported();
      labelNode.append(input);
      return {labelNode, input};
    }

    function waveform(record) {
      const canvas = element('canvas', '', 'asset-waveform');
      canvas.width = 224;
      canvas.height = 38;
      canvas.setAttribute('role', 'img');
      canvas.setAttribute('aria-label', '샘플 파형');
      const ctx = canvas.getContext('2d');
      if (!ctx) return canvas;
      ctx.strokeStyle = '#83c9ad';
      ctx.lineWidth = 1;
      ctx.beginPath();
      const middle = canvas.height * .5;
      record.waveform.forEach(([low, high], i) => {
        const x = (i + .5) * canvas.width / record.waveform.length;
        ctx.moveTo(x, middle + low * middle);
        ctx.lineTo(x, middle + high * middle);
      });
      ctx.stroke();
      return canvas;
    }

    function nextAssetId(patch) {
      let index = 1;
      while (patch.assets?.some(asset => asset.id === 'asset-local-' + index)) index++;
      return 'asset-local-' + index;
    }

    function applyBinding(patch, nodeId, assetId) {
      const node = patch.nodes.find(entry => entry.id === nodeId);
      if (!node) throw new Error('선택한 모듈을 찾을 수 없습니다.');
      node.state ??= {};
      node.state.assetRef = assetId;
      if (node.moduleId === 'granular') node.state.sourceMode = 'asset';
      else node.state.rootNote ??= 60;
    }

    async function edit(source, action) {
      if (busy) return;
      busy = true;
      status.textContent = '샘플을 처리하는 중입니다.';
      render();
      try {
        if (getPatch() !== source) throw new Error('패치가 바뀌었습니다. 파일을 다시 선택하세요.');
        status.textContent = await action();
      } catch (error) {
        status.textContent = error.message;
      } finally {
        busy = false;
        render();
      }
    }

    function saveDraft(source, mutate) {
      if (getPatch() !== source) throw new Error('패치가 바뀌었습니다. 파일을 다시 선택하세요.');
      const draft = root.FormantCore.clone(source);
      mutate(draft);
      if (commit(draft, source) === false) throw new Error('샘플 연결을 저장하지 못했습니다.');
    }

    function select(source, row, expectedHash, origin, license) {
      selection = {source, row, expectedHash, origin, license};
      chooser.value = '';
      chooser.click();
    }

    chooser.addEventListener('change', () => {
      const file = chooser.files?.[0], assignment = selection;
      chooser.value = '';
      selection = null;
      if (!file || !assignment || busy) return;
      const {source, row, expectedHash, origin, license} = assignment;
      void edit(source, async () => {
        if (row.node && (source.assets ?? []).length >= 64) throw new Error('패치당 샘플은 최대 64개까지 연결할 수 있습니다.');
        const meta = await store.ingest(file, {expectedHash, origin, license, rootNote:row.asset?.rootNote ?? row.node?.state?.rootNote ?? 60,
          isCurrent:() => getPatch() === source});
        if (expectedHash && row.asset) {
          changed();
          return '원본 샘플을 다시 연결했습니다.';
        }
        saveDraft(source, patch => {
          if (row.asset) {
            const asset = patch.assets.find(entry => entry.id === row.asset.id);
            if (!asset) throw new Error('연결할 자산을 찾을 수 없습니다.');
            Object.assign(asset, meta);
          } else {
            const id = nextAssetId(patch);
            (patch.assets ??= []).push({id, required:true, role:'sample source', ...meta});
            applyBinding(patch, row.node.id, id);
          }
        });
        changed();
        return '샘플을 브라우저에 저장하고 패치에 연결했습니다.';
      });
    });

    function noteControl(patch, node) {
      const label = element('label', node.id + ' 기준 음 (MIDI)', 'asset-root');
      const input = element('input');
      input.type = 'number';
      input.min = '0';
      input.max = '127';
      input.step = 'any';
      const initial = node.state?.rootNote ?? patch.assets?.find(asset => asset.id === node.state?.assetRef)?.rootNote ?? 60;
      input.value = initial;
      input.dataset.rootNote = node.id;
      input.disabled = busy;
      function commitNote() {
        if (!input.isConnected) return;
        const value = input.valueAsNumber;
        if (value === initial) return;
        if (!Number.isFinite(value) || value < 0 || value > 127) {
          status.textContent = '기준 음은 MIDI 0–127 범위입니다.';
          render();
          return;
        }
        try {
          saveDraft(patch, draft => {
            const target = draft.nodes.find(entry => entry.id === node.id);
            (target.state ??= {}).rootNote = value;
          });
          status.textContent = '기준 음을 변경했습니다.';
        } catch (error) { status.textContent = error.message; }
        render();
      }
      input.addEventListener('change', commitNote);
      input.addEventListener('blur', commitNote);
      input.addEventListener('keydown', event => {
        if (event.key === 'Enter') { event.preventDefault(); commitNote(); }
      });
      label.append(input);
      return label;
    }

    function assetRow(patch, asset, nodes) {
      const row = element('section', '', 'asset-row');
      row.dataset.assetId = asset.id;
      row.append(element('h4', asset.name));
      const record = store.inspect(asset);
      if (record) {
        const {duration, channels, sampleRate} = record.metadata;
        row.append(element('p', `${duration.toFixed(2)}초 · ${channels === 1 ? '모노' : '스테레오'} · ${sampleRate.toLocaleString('ko-KR')} Hz`, 'asset-meta'), waveform(record));
      } else row.append(element('p', asset.sha256 ? '원본 파일을 사용할 수 없습니다.' : '샘플 파일을 연결하세요.', 'asset-meta'));
      if (nodes.length) row.append(element('p', '사용 모듈 ' + nodes.map(node => node.id).join(', '), 'asset-meta'));
      const details = element('details');
      details.append(element('summary', '출처와 라이선스'));
      const origin = field('출처', asset.origin ?? 'user-import');
      const license = field('라이선스', asset.license ?? 'User-provided; verify permission before redistribution');
      details.append(origin.labelNode, license.labelNode, button('샘플 정보 저장', () => {
        const source = origin.input.value.trim(), permission = license.input.value.trim();
        if (!source || !permission) { status.textContent = '출처와 라이선스 정보를 입력하세요.'; return; }
        try {
          saveDraft(patch, draft => Object.assign(draft.assets.find(entry => entry.id === asset.id), {origin:source, license:permission}));
          status.textContent = '샘플 출처와 라이선스를 저장했습니다.';
        } catch (error) { status.textContent = error.message; }
        render();
      }));
      row.append(details);
      const controls = element('div', '', 'asset-actions');
      if (asset.sha256 && !record) controls.append(button('원본 재연결', () => select(patch, {asset}, asset.sha256, origin.input.value, license.input.value)));
      controls.append(button(asset.sha256 ? '다른 파일로 교체' : '샘플 연결', () => select(patch, {asset}, null, origin.input.value, license.input.value)));
      if (record) {
        controls.append(button('보관 파일 삭제', () => {
          const references = patch.nodes.filter(node => patch.assets.some(entry => entry.id === node.state?.assetRef && entry.sha256 === asset.sha256));
          const usage = references.length ? '\n현재 사용 모듈 ' + references.map(node => node.id).join(', ') : '';
          if (!root.confirm('이 브라우저에 저장된 파일을 삭제합니다. 같은 파일을 쓰는 패치는 다시 연결해야 합니다.' + usage)) return;
          void edit(patch, async () => {
            await store.remove(asset);
            changed();
            return '보관 파일을 삭제했습니다. 패치에는 원본 참조가 남아 있습니다.';
          });
        }));
      }
      row.append(controls);
      for (const node of nodes) if (node.moduleId === 'sampler') row.append(noteControl(patch, node));
      return row;
    }

    function moduleRow(patch, node) {
      const row = element('section', '', 'asset-row');
      row.dataset.assetNode = node.id;
      row.append(element('h4', (node.moduleId === 'sampler' ? 'Sampler' : 'Granular Cloud') + ' · ' + node.id));
      const controls = element('div', '', 'asset-actions');
      controls.append(button('샘플 연결', () => select(patch, {node}, null, undefined, undefined)));
      if (patch.assets?.length) {
        const label = element('label', '등록된 샘플');
        const picker = element('select');
        const placeholder = element('option', '선택');
        placeholder.value = '';
        picker.append(placeholder);
        for (const asset of patch.assets) {
          const option = element('option', asset.name);
          option.value = asset.id;
          picker.append(option);
        }
        picker.disabled = busy;
        picker.addEventListener('change', () => {
          if (!picker.value) return;
          try { saveDraft(patch, draft => applyBinding(draft, node.id, picker.value)); }
          catch (error) { status.textContent = error.message; }
          render();
        });
        label.append(picker);
        controls.append(label);
      }
      row.append(controls);
      return row;
    }

    function pianoRow() {
      const row = element('section', '', 'asset-row');
      const link = element('a', '원본과 라이선스');
      link.href = 'audio/salamander/ATTRIBUTION.txt';
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      row.append(element('h4', 'Salamander Grand Piano v3'),
        element('p', 'Alexander Holm · CC BY 3.0 · 내장 피아노 녹음', 'asset-meta'), link);
      return row;
    }

    function render() {
      const patch = getPatch();
      if (!patch) return;
      if (lastPatch !== patch && !busy) status.textContent = '';
      const assets = patch.assets ?? [];
      const nodes = patch.nodes.filter(node => node.moduleId === 'sampler' || node.moduleId === 'granular');
      host.hidden = !assets.length && !nodes.length;
      content.replaceChildren();
      if (host.hidden) { lastPatch = patch; return; }
      if (!store.supported() && (assets.length || nodes.some(node => !root.FormantPatchState.isPiano(node)))) {
        status.textContent = '샘플 보관함은 localhost 또는 HTTPS에서 사용할 수 있습니다.';
      }
      for (const asset of assets) content.append(assetRow(patch, asset, nodes.filter(node => node.state?.assetRef === asset.id)));
      for (const node of nodes) {
        if (root.FormantPatchState.isPiano(node)) content.append(pianoRow());
        else if (!node.state?.assetRef) content.append(moduleRow(patch, node));
        else if (node.moduleId === 'granular' && node.state.sourceMode === 'asset') {
          const label = element('p', 'Granular Cloud · ' + node.id, 'asset-meta');
          label.append(button('실시간 입력 사용', () => {
            try {
              saveDraft(patch, draft => {
                const target = draft.nodes.find(entry => entry.id === node.id);
                target.state.sourceMode = 'live';
                delete target.state.assetRef;
              });
            } catch (error) { status.textContent = error.message; }
            render();
          }));
          content.append(label);
        }
      }
      if (lastPatch !== patch || !hydration) {
        lastPatch = patch;
        hydration = store.hydrate(assets).catch(error => {
          if (getPatch() === patch) status.textContent = error.message;
        });
      }
    }

    store.subscribe(() => { render(); changed(); });
    return {render};
  }

  root.FormantAssetUI = Object.freeze({attach});
})(window);
