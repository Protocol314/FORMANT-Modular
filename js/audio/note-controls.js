/* The audio engine timestamps note events from this input surface. */
(function (root) {
  'use strict';

  const notes = [
    ['KeyA', 'C4'], ['KeyW', 'C♯4'], ['KeyS', 'D4'], ['KeyE', 'D♯4'],
    ['KeyD', 'E4'], ['KeyF', 'F4'], ['KeyT', 'F♯4'], ['KeyG', 'G4'],
    ['KeyY', 'G♯4'], ['KeyH', 'A4'], ['KeyU', 'A♯4'], ['KeyJ', 'B4'], ['KeyK', 'C5']
  ];
  const VELOCITY = 0.8;

  function attach(element, send) {
    const doc = root.document;
    const byKey = new Map();
    const buttons = new Map();
    const held = new Map();
    const presses = new Map();
    let enabled = false;

    const caption = doc.createElement('p');
    caption.className = 'note-shortcuts';
    caption.textContent = '화면 건반이나 키보드 A–K와 W·E·T·Y·U로 연주하세요.';
    const keys = doc.createElement('div');
    keys.className = 'note-keys';

    function press(id, pitch) {
      if (!enabled || held.has(id)) return;
      held.set(id, pitch);
      presses.set(pitch, (presses.get(pitch) ?? 0) + 1);
      buttons.get(pitch).setAttribute('aria-pressed', 'true');
      send(pitch, true, VELOCITY, id);
    }

    function lift(id) {
      const pitch = held.get(id);
      if (pitch === undefined) return;
      held.delete(id);
      const remaining = presses.get(pitch) - 1;
      if (remaining) presses.set(pitch, remaining);
      else {
        presses.delete(pitch);
        buttons.get(pitch).setAttribute('aria-pressed', 'false');
      }
      send(pitch, false, 0, id);
    }

    function release() {
      for (const id of held.keys()) lift(id);
    }

    function visible() {
      return enabled && !element.closest('[hidden]') && !doc.querySelector('dialog[open]');
    }

    for (const [index, [code, name]] of notes.entries()) {
      const pitch = 60 + index;
      const button = doc.createElement('button');
      const key = code.at(-1);
      button.type = 'button';
      button.className = 'button secondary compact note-key';
      button.textContent = name + ' ' + key;
      button.dataset.note = String(pitch);
      button.disabled = true;
      button.setAttribute('aria-label', name + ' 노트, 키보드 ' + key);
      button.setAttribute('aria-pressed', 'false');
      button.addEventListener('pointerdown', event => {
        if (!visible() || event.button !== 0) return;
        button.setPointerCapture(event.pointerId);
        press('pointer:' + event.pointerId, pitch);
      });
      for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
        button.addEventListener(type, event => lift('pointer:' + event.pointerId));
      }
      button.addEventListener('click', event => {
        if (!visible() || event.detail) return;
        const id = 'activation:' + pitch;
        if (held.has(id)) lift(id);
        else press(id, pitch);
      });
      byKey.set(code, pitch);
      buttons.set(pitch, button);
      keys.append(button);
    }
    element.replaceChildren(caption, keys);

    root.addEventListener('keydown', event => {
      if (!visible() || event.defaultPrevented || event.isComposing ||
          event.ctrlKey || event.metaKey || event.altKey) return;
      const target = doc.activeElement;
      if (target?.matches('input, textarea, select') || target?.isContentEditable) return;
      const keyButton = element.contains(target) ? target.closest('.note-key') : null;
      const activating = event.key === ' ' || event.key === 'Enter';
      const pitch = activating && keyButton ? Number(keyButton.dataset.note) : byKey.get(event.code);
      if (pitch === undefined) return;
      event.preventDefault();
      if (!event.repeat) press('key:' + event.code, pitch);
    });
    root.addEventListener('keyup', event => {
      const id = 'key:' + event.code;
      if (!held.has(id)) return;
      event.preventDefault();
      lift(id);
    });
    root.addEventListener('blur', release);
    doc.addEventListener('visibilitychange', () => {
      if (doc.hidden) release();
    });

    return {
      update(nextEnabled, available = nextEnabled) {
        if (!nextEnabled) release();
        enabled = nextEnabled;
        element.hidden = !available;
        for (const button of buttons.values()) button.disabled = !enabled;
      },
      release
    };
  }

  root.FormantNoteControls = Object.freeze({attach});
})(window);
