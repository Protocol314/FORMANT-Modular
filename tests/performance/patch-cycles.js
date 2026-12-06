/* Exercise the editor's normal click handlers and await actual graph retirement. */
(() => {
  const click = selector => {
    const element = document.querySelector(selector);
    if (!element || element.disabled) throw new Error(`Unavailable ${selector}`);
    element.click();
  };
  const next = () => new Promise(resolve => setTimeout(resolve, 5));

  async function waitGraph() {
    const plan = FormantUI.compile().plan;
    const started = performance.now();
    let maximum = 0;
    while (performance.now() - started < 5000) {
      const debug = qaEngine.diagnostics();
      const status = qaEngine.status();
      maximum = Math.max(maximum, debug.graphs);
      if (debug.contexts !== 1 || debug.listeners !== 1 || maximum > 2 || status.error) {
        throw new Error(JSON.stringify({debug,status}));
      }
      if (debug.graphs === 1 && status.state === 'playing' &&
          status.patchId === plan.patchId && status.revision === plan.revision) return maximum;
      await next();
    }
    throw new Error(`Graph did not settle at ${plan.patchId}/${plan.revision}`);
  }

  window.qaSwap = async ids => {
    let maximum = 0;
    for (const id of ids) {
      click('.primary-nav [data-view=library]');
      click(`.open-patch[data-load-preset=${id}]`);
      click('#audio-play');
      maximum = Math.max(maximum, await waitGraph());
      if (FormantUI.getPatch().presetId !== id) throw new Error(`Unexpected preset for ${id}`);
    }
    return maximum;
  };

  window.qaEdit = async pairs => {
    const baseline = JSON.stringify(FormantUI.getPatch());
    const builds = qaEngine.diagnostics().graphBuilds;
    let maximum = 0;
    for (let index = 0; index < pairs; index++) {
      click('#add-module');
      click('#module-grid [data-add-module=filter-ladder]');
      maximum = Math.max(maximum, await waitGraph());
      if (!document.querySelector('.rack-node.selected [data-drag-node^=filter-ladder-]')) throw new Error('Ladder selection missing');
      click('#delete-node');
      maximum = Math.max(maximum, await waitGraph());
      if (JSON.stringify(FormantUI.getPatch()) !== baseline) throw new Error('Patch did not round-trip after module removal');
      if (qaEngine.diagnostics().graphBuilds !== builds) throw new Error('Unconnected editor changes rebuilt the audio graph');
    }
    return maximum;
  };
})();
