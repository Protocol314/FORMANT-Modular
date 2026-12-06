/* Studio plots read only the selected live analyser. */
(function (root) {
  'use strict';

  function mount(inspector, node) {
    if (node.moduleId !== 'scope' && node.moduleId !== 'spectrum') return;
    const document = root.document;
    const panel = document.createElement('section');
    panel.className = 'analyser-monitor';
    panel.dataset.analyserNode = node.id;
    const title = document.createElement('h3');
    title.id = 'analyser-title';
    title.textContent = node.moduleId === 'scope' ? '입력 파형' : '주파수 스펙트럼';
    panel.setAttribute('aria-labelledby', title.id);
    const canvas = document.createElement('canvas');
    canvas.width = 480;
    canvas.height = 192;
    canvas.setAttribute('role','img');
    canvas.setAttribute('aria-label',title.textContent);
    canvas.setAttribute('aria-describedby','analyser-summary');
    canvas.hidden = true;
    const summary = document.createElement('p');
    summary.id = 'analyser-summary';
    summary.textContent = '재생하면 입력 신호를 표시합니다.';
    panel.append(title, canvas, summary);
    inspector.insertBefore(panel, inspector.querySelector('.parameter-field'));
  }

  function plot(canvas, reading) {
    const context = canvas.getContext('2d');
    const {width,height} = canvas;
    const inset = 6, columns = width - inset * 2, rows = height - inset * 2;
    const scope = reading.kind === 'scope';
    const buffer = scope ? reading.samples : reading.bins;
    let peak = scope ? 0 : reading.floor, peakBin = 0;
    for (let i = 0; i < buffer.length; i++) {
      const value = scope ? Math.abs(buffer[i]) : buffer[i];
      if (value > peak) { peak = value; peakBin = i; }
    }
    const scale = scope ? Math.max(1,peak) : Math.max(0,Math.ceil(peak / 6) * 6);
    const y = scope ? sample => inset + rows * (1 - sample / scale) / 2
      : sample => inset + rows * (scale - sample) / (scale - reading.floor);
    const logWidth = Math.log(buffer.length);
    const index = scope ? column => Math.floor(column * buffer.length / columns)
      : column => Math.floor(Math.exp(column * logWidth / columns));
    if (context) {
      context.clearRect(0,0,width,height);
      context.strokeStyle = '#394644';
      context.beginPath();
      for (let line = 1; line < 4; line++) {
        const gridY = Math.round(inset + rows * line / 4) + .5;
        context.moveTo(inset,gridY);
        context.lineTo(width-inset,gridY);
      }
      context.stroke();
      context.strokeStyle = '#92d3b9';
      context.lineWidth = 1.5;
      context.beginPath();
      let previous = null;
      for (let column = 0; column < columns; column++) {
        const start = Math.min(buffer.length - 1,index(column));
        const end = Math.min(buffer.length,Math.max(start + 1,index(column + 1)));
        let lo = buffer[start], hi = lo;
        for (let i = start + 1; i < end; i++) {
          lo = Math.min(lo,buffer[i]);
          hi = Math.max(hi,buffer[i]);
        }
        const x = inset + column;
        const sampleY = scope ? (y(lo) + y(hi)) / 2 : y(hi);
        if (previous !== null) { context.moveTo(x - 1,previous); context.lineTo(x,sampleY); }
        if (scope && lo !== hi) { context.moveTo(x,y(lo)); context.lineTo(x,y(hi)); }
        previous = sampleY;
      }
      context.stroke();
    }
    if (scope) {
      const channels = {left:'왼쪽',right:'오른쪽',mono:'모노'};
      const duration = (1000 * buffer.length / reading.sampleRate).toFixed(1);
      return `${channels[reading.channel]} · ${duration} ms · 표시 피크 ${peak.toFixed(3)} · 범위 ±${scale.toFixed(2)}`;
    }
    const bounds = `${reading.floor}~${scale} dBFS · ${reading.binWidthHz.toFixed(1)} Hz~${Math.round(reading.sampleRate / 2)} Hz`;
    if (peak <= reading.floor) return `표시 범위 아래의 신호 · ${bounds}`;
    return `피크 ${Math.round(peakBin * reading.binWidthHz)} Hz · ${peak.toFixed(1)} dBFS · ${bounds}`;
  }

  function attach(engine, studio, inspector) {
    let timer = null;
    const document = root.document;
    const selected = () => inspector.querySelector('[data-analyser-node]');
    const isActive = panel => Boolean(panel && !studio.hidden && !document.hidden && engine.status().state === 'playing');

    function display(panel, text, visible = false) {
      const summary = panel.querySelector('#analyser-summary');
      if (summary.textContent !== text) summary.textContent = text;
      panel.querySelector('canvas').hidden = !visible;
    }

    function tick() {
      const panel = selected();
      if (!isActive(panel)) { sync(); return; }
      const reading = engine.measureModule(panel.dataset.analyserNode);
      if (!reading) { display(panel,'입력 신호를 확인하는 중입니다.'); return; }
      display(panel,plot(panel.querySelector('canvas'),reading),true);
    }

    function sync() {
      const panel = selected();
      if (isActive(panel)) {
        if (timer === null) {
          timer = root.setInterval(tick,100);
          tick();
        }
        return;
      }
      root.clearInterval(timer);
      timer = null;
      if (panel) display(panel,'재생하면 입력 신호를 표시합니다.');
    }

    const observer = new root.MutationObserver(sync);
    observer.observe(inspector,{childList:true});
    observer.observe(studio,{attributes:true,attributeFilter:['hidden']});
    document.addEventListener('visibilitychange',sync);
    return {sync};
  }

  root.FormantAnalyserUI = Object.freeze({attach,mount});
})(window);
