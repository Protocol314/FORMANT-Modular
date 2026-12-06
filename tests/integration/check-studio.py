"""M7 acceptance checks driven through Studio's real controls in a local browser."""
from argparse import ArgumentParser
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import json
import runpy
import wave

from playwright.sync_api import expect, sync_playwright


ROOT = Path(__file__).resolve().parents[2]
AUDIO = runpy.run_path(str(ROOT / 'tests/audio/check-browser.py'))


def patch(page):
    return page.evaluate('FormantUI.getPatch()')


def add_module(page, module):
    page.locator('#add-module').click()
    page.locator('#module-search').fill(module)
    page.locator(f'[data-add-module="{module}"]').click()
    node = patch(page)['nodes'][-1]
    assert node['moduleId'] == module
    return node['id']


def check_beginner(page, url, screenshots):
    page.goto(url)
    page.keyboard.press('Tab')
    expect(page.locator('.skip-link')).to_be_focused()
    page.keyboard.press('Enter')
    expect(page.locator('#main-content')).to_be_focused()
    page.keyboard.press('/')
    expect(page.locator('#preset-search')).to_be_focused()
    page.locator('#preset-search').fill('Quiet Architecture')
    page.locator('[data-load-preset=quiet-architecture]').press('Enter')
    expect(page.locator('#patch-name')).to_be_focused()
    before = patch(page)
    page.locator('[data-macro=brightness]').press('End')
    page.locator('[data-macro=space]').press('Home')
    assert [macro['value'] for macro in patch(page)['macros'][:2]] == [1, 0]
    assert before['nodes'] != patch(page)['nodes']
    page.locator('#audio-play').click()
    expect(page.locator('#audio-status-title')).to_have_text('재생 중')
    page.wait_for_function('qaEngine.measureOutput().rms > .0001')
    page.locator('#audio-stop').click()
    AUDIO['wait_stopped'](page)

    page.locator('#audio-export-open').press('Enter')
    assert not page.locator('#record-start').is_enabled()
    page.locator('#audio-export-close').focus()
    page.keyboard.press('Control+z')
    assert patch(page)['macros'][1]['value'] == 0
    page.keyboard.press('Escape')
    expect(page.locator('#audio-export-open')).to_be_focused()
    page.locator('#audio-export-open').click()
    page.locator('#wave-duration').fill('4')
    page.locator('#wave-tail').fill('0.25')
    page.locator('#wave-format').select_option('pcm16')
    page.locator('#wave-start').click()
    expect(page.locator('#wave-message')).to_contain_text('4.25초', timeout=30000)
    with page.expect_download() as download:
        page.locator('#audio-download').click()
    with wave.open(str(download.value.path()), 'rb') as audio:
        assert (audio.getnchannels(), audio.getframerate(), audio.getsampwidth(), audio.getnframes()) == (2,48000,2,204000)
        assert any(audio.readframes(204000))
    page.locator('#audio-export-close').click()
    for width in (320, 390, 768, 1024, 1440):
        page.set_viewport_size({'width':width,'height':800})
        for view in ('studio', 'modules', 'library'):
            page.locator(f'.primary-nav [data-view={view}]').click()
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), (width, view)
            if screenshots and width in (390, 1440):
                page.screenshot(path=str(screenshots / f'{view}-{width}.png'))

    contrast = page.evaluate(r'''() => {
      const colors = value => value.match(/[\d.]+/g).slice(0,3).map(Number);
      const luminance = value => colors(value).reduce((sum, component, i) => {
        const linear = component / 255;
        return sum + [0.2126,0.7152,0.0722][i] * (linear <= .04045 ? linear / 12.92 : ((linear + .055) / 1.055) ** 2.4);
      },0);
      return Object.fromEntries(['.side-count','.preset-specs','.preset-tags span','.library-footer','.hero-copy p','.button.primary'].map(selector => {
        const element = [...document.querySelectorAll(selector)].find(node => node.getClientRects().length);
        let backdrop = element, background = 'rgba(0, 0, 0, 0)';
        while (background === 'rgba(0, 0, 0, 0)' && backdrop) {
          background = getComputedStyle(backdrop).backgroundColor;
          backdrop = backdrop.parentElement;
        }
        const values = [luminance(getComputedStyle(element).color),luminance(background)].sort((a,b) => b-a);
        return [selector,(values[0]+.05)/(values[1]+.05)];
      }));
    }''')
    assert min(contrast.values()) >= 4.5, contrast

    page.locator('#help-button').press('Enter')
    expect(page.get_by_role('dialog', name='모듈러, 처음이어도 괜찮아요.')).to_be_visible()
    page.keyboard.press('Escape')
    expect(page.locator('#help-button')).to_be_focused()
    print(f'PASS beginner path, modal focus, 15 layouts and six text contrasts (lowest {min(contrast.values()):.2f}:1)', flush=True)


def check_expert(page):
    page.locator('.primary-nav [data-view=studio]').click()
    page.locator('#new-patch').click()
    lfo = add_module(page, 'lfo')
    target = add_module(page, 'filter-lowpass')
    page.locator(f'[data-port-node="{lfo}"][data-direction=output]').press('Enter')
    page.locator(f'[data-port-node="{target}"][data-port=cutoff]').press('Enter')
    route = patch(page)['connections'][0]
    assert route['adapter'] == 'cv-range', route
    page.locator('#mapping-outMin').fill('110')
    page.locator('#mapping-outMax').fill('1800')
    page.locator('#mapping-curve').select_option('log')
    page.locator('#apply-mapping').press('Enter')
    saved = patch(page)
    assert saved['connections'][0]['mapping'] == {**route['mapping'], 'outMin':110, 'outMax':1800, 'curve':'log'}
    page.locator('#mapping-outMin').fill('2000')
    page.locator('#apply-mapping').click()
    assert patch(page) == saved
    expect(page.locator('#toast')).to_have_class('toast visible error')
    page.locator('#delete-connection').press('Enter')
    assert not patch(page)['connections']
    page.locator('#undo').press('Enter')
    assert patch(page) == saved
    page.locator(f'[data-drag-node="{lfo}"]').press('Enter')
    page.locator(f'[data-drag-node="{lfo}"]').press('Alt+ArrowRight')
    moved = patch(page)['nodes'][0]['x']
    assert moved == saved['nodes'][0]['x'] + 16
    page.locator('#patch-seed').fill('4294967295')
    page.locator('#patch-seed').press('Tab')
    assert patch(page)['seed'] == 4294967295
    page.locator('#patch-seed').fill('4294967296')
    page.locator('#patch-seed').press('Tab')
    expect(page.locator('#patch-seed')).to_have_value('4294967295')
    final = patch(page)
    with page.expect_download() as download:
        page.locator('#export-patch').click()
    page.locator('#new-patch').click()
    page.locator('#patch-file-input').set_input_files(download.value.path())
    expect(page.locator('#patch-seed')).to_have_value('4294967295')
    assert patch(page) == final
    page.reload()
    page.locator('.primary-nav [data-view=studio]').click()
    assert patch(page) == final
    print('PASS CV range edit/rejection, remove and undo, keyboard coordinates, uint32 seed and JSON/autosave round trip', flush=True)


def check_generative_project(page):
    page.locator('.primary-nav [data-view=library]').click()
    page.locator('#preset-search').fill('Chance Garden')
    page.locator('[data-load-preset=chance-garden]').click()
    signature = '''async () => {
      const audio = await qaEngine.render(FormantUI.compile().plan, {duration:8,sampleRate:16000});
      const samples = audio.getChannelData(0), windows = [];
      for (let start = 0; start < samples.length; start += 800) {
        let sum = 0;
        for (let i = start; i < start + 800; i++) sum += samples[i] ** 2;
        windows.push(Math.sqrt(sum / 800));
      }
      return windows;
    }'''
    baseline = page.evaluate(signature)
    quantizer = next(node for node in patch(page)['nodes'] if node['moduleId'] == 'quantizer')
    page.locator(f'[data-drag-node="{quantizer["id"]}"]').press('Enter')
    page.locator('#inspector [data-param=scale]').select_option('chromatic')
    page.locator('#patch-seed').fill('321')
    page.locator('#patch-seed').press('Tab')
    page.locator('[data-macro=density]').press('End')
    changed = page.evaluate(signature)
    assert max(abs(a-b) for a,b in zip(baseline, changed)) > 1e-5
    with page.expect_download() as download:
        page.locator('#export-patch').click()
    page.locator('#new-patch').click()
    page.locator('#patch-file-input').set_input_files(download.value.path())
    expect(page.locator('#patch-seed')).to_have_value('321')
    restored = page.evaluate(signature)
    assert max(abs(a-b) for a,b in zip(changed, restored)) <= 1e-6
    print('PASS generative project scale, seed, density and repeat audio after JSON restore', flush=True)


def check_catalog(page):
    page.locator('#new-patch').click()
    catalog = json.loads((ROOT / 'data/modules.json').read_text(encoding='utf-8'))
    for module in catalog:
        node = add_module(page, module['id'])
        params = page.locator('#inspector [data-inspector-node]')
        assert params.count() == len(module['parameters'])
        assert page.locator('#inspector [data-inspector-node]').evaluate_all('(items) => items.every(node => node.labels.length === 1)')
        if module['parameters']:
            spec = module['parameters'][0]
            control = params.first
            if spec['type'] == 'select':
                options = [option['value'] for option in spec['options'] if option['value'] != spec['default']]
                value = options[0]
                control.select_option(str(value))
            elif spec['type'] == 'boolean':
                value = not spec['default']
                control.set_checked(value)
            else:
                value = spec['min'] if spec['min'] != spec['default'] else spec['max']
                control.fill(str(value))
                control.press('Tab')
            assert patch(page)['nodes'][0]['params'][spec['id']] == value, module['id']
        page.locator('#delete-node').press('Enter')
        assert not patch(page)['nodes'], node
    print(f'PASS {len(catalog)} catalog modules added, parameter controls and labels checked, deleted', flush=True)


def check_saving_errors(browser, url):
    page = browser.new_page(accept_downloads=True)
    page.add_init_script("Storage.prototype.setItem = () => {throw new DOMException('Test quota', 'QuotaExceededError')}")
    page.goto(url)
    page.locator('#featured-load').click()
    expect(page.locator('#save-state')).to_have_text('자동 저장 불가 · 패치 저장으로 보관')
    original = patch(page)
    page.locator('#patch-file-input').set_input_files({'name':'broken.json','mimeType':'application/json','buffer':b'{broken'})
    expect(page.locator('#toast')).to_contain_text('불러오기 실패')
    assert patch(page) == original
    page.evaluate('''() => {
      File.prototype.text = () => new Promise(resolve => { window.deliverPatch = resolve; });
    }''')
    page.locator('#patch-file-input').set_input_files({'name':'delayed.json','mimeType':'application/json','buffer':b'{}'})
    page.wait_for_function('Boolean(window.deliverPatch)')
    page.locator('#patch-seed').fill('100')
    page.locator('#patch-seed').press('Tab')
    page.evaluate('(old) => window.deliverPatch(JSON.stringify(old))', original)
    expect(page.locator('#toast')).to_contain_text('파일을 읽는 동안 패치가 바뀌었습니다')
    assert patch(page)['seed'] == 100
    with page.expect_download() as download:
        page.locator('#export-patch').click()
    assert json.loads(Path(download.value.path()).read_text(encoding='utf-8'))['seed'] == 100
    page.close()
    print('PASS invalid/racing imports and full storage preserve current work and JSON export', flush=True)


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('--browser', choices=('chrome','edge','firefox','webkit'), default='chrome')
    parser.add_argument('--executable', type=Path)
    parser.add_argument('--screenshots', type=Path)
    args = parser.parse_args()
    if args.screenshots:
        args.screenshots.mkdir(parents=True, exist_ok=True)
    handler = partial(AUDIO['QuietServer'], directory=ROOT)
    with ThreadingHTTPServer(('127.0.0.1',0), handler) as server, sync_playwright() as playwright:
        worker = Thread(target=server.serve_forever, daemon=True)
        worker.start()
        try:
            browser_type = {'firefox':playwright.firefox,'webkit':playwright.webkit}.get(args.browser, playwright.chromium)
            options = {'executable_path':args.executable} if args.executable else {}
            if not options and args.browser in ('chrome','edge'):
                options['channel'] = 'chrome' if args.browser == 'chrome' else 'msedge'
            if args.browser == 'firefox':
                options['firefox_user_prefs'] = {'network.proxy.type':0}
            with browser_type.launch(**options) as browser:
                print(args.browser, browser.version, flush=True)
                url = f'http://localhost:{server.server_port}/'
                page = browser.new_page(accept_downloads=True, viewport={'width':1440,'height':900}, reduced_motion='reduce')
                page.add_init_script(AUDIO['ENGINE_PROBE'])
                errors = []
                page.on('pageerror', lambda error: errors.append(str(error)))
                check_beginner(page,url,args.screenshots)
                check_expert(page)
                check_generative_project(page)
                check_catalog(page)
                assert not errors, errors
                page.close()
                check_saving_errors(browser,url)
        finally:
            server.shutdown()
            worker.join()


if __name__ == '__main__':
    main()
