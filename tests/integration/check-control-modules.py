"""Exercise the M3/M4 control adapters and Studio analyser display in a real browser."""
from argparse import ArgumentParser
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import json
import re

from playwright.sync_api import expect, sync_playwright


class QuietServer(SimpleHTTPRequestHandler):
    def log_message(self, *_args):
        pass


def check_analysers(browser, url):
    page = browser.new_page(viewport={'width':390,'height':844})
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.add_init_script('''
      window.analyserPolls = 0;
      let storedAudio;
      Object.defineProperty(window, 'FormantAudio', {
        get: () => storedAudio,
        set(api) {
          storedAudio = {...api, createEngine(options) {
            const engine = window.fixtureEngine = api.createEngine(options);
            return {...engine, measureModule(id) { window.analyserPolls++; return engine.measureModule(id); }};
          }};
        },
      });
    ''')
    page.goto(url, wait_until='domcontentloaded', timeout=60000)
    patch = page.evaluate('''() => {
      const core = FormantCore;
      const nodes = [
        core.createNode('osc-sine','carrier',40,40), core.createNode('output','main',300,40),
        core.createNode('scope','trace',560,40), core.createNode('spectrum','bands',820,40),
      ];
      nodes[0].params.frequency = 440;
      nodes[0].params.volume = -6;
      nodes[3].params.fftSize = '4096';
      nodes[3].params.smoothing = 0;
      const connections = ['main','trace','bands'].map(id=>({id,kind:'audio',
        from:{node:'carrier',port:'out'},to:{node:id,port:'in'}}));
      return {schemaVersion:core.VERSION,id:'test-analyser',name:'Analyser Test',presetId:null,bpm:120,
        key:'C major',seed:1,nodes,connections,macros:[]};
    }''')
    page.locator('#patch-file-input').set_input_files({'name':'analyser.json','mimeType':'application/json',
        'buffer':json.dumps(patch).encode()})
    expect(page.locator('#patch-name')).to_have_text('Analyser Test')
    page.locator('[data-drag-node=trace]').press('Enter')
    expect(page.locator('#analyser-summary')).to_contain_text('재생하면')
    expect(page.locator('.analyser-monitor canvas')).to_be_hidden()
    assert page.evaluate('analyserPolls') == 0
    page.locator('#audio-play').click()
    expect(page.get_by_role('img',name='입력 파형')).to_be_visible()
    page.wait_for_function('''() => {
      const reading = fixtureEngine.measureModule('trace');
      let crossings = 0;
      for (let i=1; i<reading.samples.length; i++) {
        if (reading.samples[i-1] <= 0 && reading.samples[i] > 0) crossings++;
      }
      return Math.abs(crossings * reading.sampleRate / reading.samples.length - 440) < 30;
    }''')
    expect(page.locator('#analyser-summary')).to_contain_text('40.0 ms')
    page.wait_for_function('''() => {
      const canvas = document.querySelector('.analyser-monitor canvas');
      const pixels = canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data;
      return pixels.some((value,i) => i % 4 === 1 && value > 170 && pixels[i-1] > 100);
    }''')

    page.locator('[data-drag-node=bands]').press('Enter')
    expect(page.get_by_role('img',name='주파수 스펙트럼')).to_be_visible()
    peaks = []
    for frequency in (440,1000):
        if frequency == 1000:
            assert page.evaluate("fixtureEngine.setParameter('carrier','frequency',1000)")
        expect(page.locator('#analyser-summary')).to_have_text(re.compile(r'^피크 [0-9]+ Hz'), timeout=5000)
        page.wait_for_function('''(target) => {
          const reading = fixtureEngine.measureModule('bands');
          const text = document.querySelector('#analyser-summary').textContent;
          const visualPeak = Number(text.match(/^피크 ([0-9]+) Hz/)?.[1]);
          return Math.abs(visualPeak - target) <= reading.binWidthHz + .5;
        }''', arg=frequency)
        peaks.append(int(re.match(r'^피크 ([0-9]+) Hz', page.locator('#analyser-summary').inner_text())[1]))

    page.locator('.primary-nav [data-view=library]').click()
    expect(page.locator('.analyser-monitor canvas')).to_be_hidden()
    polls = page.evaluate('analyserPolls')
    assert page.evaluate('new Promise(resolve => setTimeout(() => resolve(analyserPolls),250))') == polls
    page.locator('.primary-nav [data-view=studio]').click()
    expect(page.get_by_role('img',name='주파수 스펙트럼')).to_be_visible()
    page.locator('#audio-pause').click()
    expect(page.locator('#analyser-summary')).to_contain_text('재생하면')
    polls = page.evaluate('analyserPolls')
    assert page.evaluate('new Promise(resolve => setTimeout(() => resolve(analyserPolls),250))') == polls
    page.locator('#audio-stop').click()
    expect(page.locator('.analyser-monitor canvas')).to_be_hidden()
    page.evaluate('fixtureEngine.dispose()')
    assert not errors, errors
    page.close()
    print(f'PASS Studio real scope, spectrum peaks {peaks} Hz, no analyser polling outside Studio or when paused', flush=True)


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('--browser', choices=('chrome', 'firefox', 'webkit'), default='chrome')
    parser.add_argument('--executable', type=Path)
    args = parser.parse_args()
    directory = Path(__file__).resolve().parents[2]
    with ThreadingHTTPServer(('127.0.0.1', 0), partial(QuietServer, directory=directory)) as server, sync_playwright() as playwright:
        worker = Thread(target=server.serve_forever, daemon=True)
        worker.start()
        try:
            launcher = playwright.chromium if args.browser == 'chrome' else getattr(playwright, args.browser)
            options = {'executable_path': args.executable} if args.executable else {}
            if args.browser == 'chrome' and not args.executable:
                options['channel'] = 'chrome'
            with launcher.launch(**options) as browser:
                url = f'http://127.0.0.1:{server.server_port}/'
                page = browser.new_page()
                errors = []
                page.on('pageerror', lambda error: errors.append(str(error)))
                page.goto(url, wait_until='domcontentloaded', timeout=60000)
                page.add_script_tag(url='tests/integration/control-modules.js')
                result = page.evaluate('runFormantControlModuleChecks()')
                assert not errors, errors
                print(f'{args.browser} {browser.version} PASS {json.dumps(result)}', flush=True)
                page.close()
                check_analysers(browser, url)
        finally:
            server.shutdown()
            worker.join()


if __name__ == '__main__':
    main()
