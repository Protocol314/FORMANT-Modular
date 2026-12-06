"""Check patch cable geometry and socket interaction in a muted browser."""
from argparse import ArgumentParser
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import json
import runpy

from playwright.sync_api import expect, sync_playwright


ROOT = Path(__file__).resolve().parents[2]
AUDIO = runpy.run_path(str(ROOT / 'tests/audio/check-browser.py'))


class RackTestServer(ThreadingHTTPServer):
    request_queue_size = 64


def port(page, node, name):
    return page.locator(f'[data-port-node="{node}"][data-port="{name}"]')


def cable(page, edge):
    return page.locator(f'#cables [data-edge="{edge}"]')


def check_geometry(page, check_hit_targets=False):
    page.wait_for_function('''() => {
      const ids = [...document.querySelectorAll('#cables [data-edge]')].map(path => path.dataset.edge);
      const edges = FormantUI.getPatch().connections;
      return ids.length === edges.length && edges.every((edge, index) => edge.id === ids[index]);
    }''')
    result = page.evaluate('''checkHitTargets => {
      const edges = FormantUI.getPatch().connections;
      const socket = (endpoint, direction) => document.querySelector(
        `[data-port-node="${CSS.escape(endpoint.node)}"][data-port="${CSS.escape(endpoint.port)}"][data-direction="${direction}"]`
      );
      const visible = element => element.getBoundingClientRect().width > 0;
      const faults = [];
      const paths = document.querySelectorAll('#cables [data-edge]');
      for (const edge of edges) {
        const path = [...paths].find(path => path.dataset.edge === edge.id);
        for (const [endpoint, direction] of [[edge.from, 'output'], [edge.to, 'input']]) {
          const button = socket(endpoint, direction);
          if (!path || !button || !visible(button)) {
            faults.push({edge:edge.id, endpoint, reason:'missing cable or socket'});
            continue;
          }
          if (checkHitTargets) button.scrollIntoView({block:'center', inline:'center', behavior:'instant'});
          const rect = button.querySelector('.port-jack').getBoundingClientRect();
          const x = rect.left + rect.width / 2, y = rect.top + rect.height / 2;
          const point = path.getPointAtLength(direction === 'output' ? 0 : path.getTotalLength()).matrixTransform(path.getScreenCTM());
          const error = Math.hypot(point.x - x, point.y - y);
          if (error > 0.1) faults.push({edge:edge.id, endpoint, error});
          if (checkHitTargets && document.elementFromPoint(x, y)?.closest('.port') !== button)
            faults.push({edge:edge.id, endpoint, reason:'jack obscured by another target'});
        }
      }
      return {edges:edges.length, rendered:paths.length, faults};
    }''', check_hit_targets)
    assert result['rendered'] == result['edges'] > 0 and not result['faults'], result
    return result['edges'] * 2


def open_preset(page, name, preset):
    page.locator('.primary-nav [data-view=library]').click()
    page.locator('#preset-search').fill(name)
    button = page.locator(f'.open-patch[data-load-preset="{preset}"]')
    assert button.count() == 1, (page.viewport_size, preset, page.locator('#library-result-count').text_content())
    button.click()
    expect(page.locator('#patch-name')).to_have_text(name)
    expect(page.locator('#cables [data-edge]').first).to_be_attached()


def check_layouts(browser, url):
    endpoints = 0
    for width in (320, 390, 1440):
        page = browser.new_page(viewport={'width':width, 'height':900}, reduced_motion='reduce')
        page.set_default_timeout(7000)
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.on('requestfailed', lambda request: errors.append(f'{request.url}: {request.failure}'))
        page.goto(url)
        assert page.evaluate('typeof FormantUI !== "undefined"'), (width, errors)
        for name, preset in (('Quiet Architecture', 'quiet-architecture'),
                             ('Clockwork Moss', 'clockwork-moss'),
                             ('Fractal Steps', 'fractal-steps')):
            open_preset(page, name, preset)
            endpoints += check_geometry(page, check_hit_targets=True)
        page.locator('#fit-rack').click()
        check_geometry(page)
        page.locator('#zoom-in').click()
        check_geometry(page)
        page.locator('.primary-nav [data-view=library]').click()
        page.locator('.primary-nav [data-view=studio]').click()
        expect(page.locator('#cables [data-edge]').first).to_be_attached()
        check_geometry(page)
        assert not errors, (width, errors)
        page.close()
    print(f'PASS {endpoints} endpoints align and accept pointer input at 320, 390 and 1440px; fit, zoom and return to Studio', flush=True)


def check_editing(page, url):
    page.set_default_timeout(7000)
    page.goto(url)
    page.locator('.primary-nav [data-view=studio]').click()
    page.locator('#new-patch').click()
    fixture = page.evaluate('''() => ({
      ...FormantUI.getPatch(), name:'Cable hit areas',
      nodes:[['osc-sine','one',20,120], ['osc-sine','two',20,540],
             ['filter-lowpass','sink-b',295,120], ['filter-lowpass','sink-a',605,120]]
        .map(args => FormantCore.createNode(...args)),
      connections:[{id:'existing', from:{node:'one',port:'out'}, to:{node:'sink-a',port:'in'}, kind:'audio'}]
    })''')
    page.locator('#patch-file-input').set_input_files({
        'name':'cable-hit-areas.json', 'mimeType':'application/json',
        'buffer':json.dumps(fixture).encode(),
    })
    expect(page.locator('#patch-name')).to_have_text('Cable hit areas')
    check_geometry(page)

    free = port(page, 'sink-b', 'in')
    occupied = port(page, 'sink-a', 'in')
    expect(free).to_have_attribute('aria-description', '연결 없음')
    expect(occupied).to_have_attribute('aria-description', 'Sine VCO one · OUT에서 연결됨')
    offset = free.evaluate('''button => {
      const jack = button.querySelector('.port-jack').getBoundingClientRect();
      const path = document.querySelector('#cable-hits path');
      const map = path.getScreenCTM();
      const x = jack.left + jack.width / 2;
      let low = 0, high = path.getTotalLength();
      for (let i = 0; i < 24; i++) {
        const half = (low + high) / 2;
        if (path.getPointAtLength(half).matrixTransform(map).x < x) low = half;
        else high = half;
      }
      const y = path.getPointAtLength(low).matrixTransform(map).y;
      return (y - jack.top - jack.height / 2) / map.d;
    }''')
    free_node = next(node for node in fixture['nodes'] if node['id'] == 'sink-b')
    free_node['y'] += offset
    page.locator('#patch-file-input').set_input_files({
        'name':'cable-hit-areas.json', 'mimeType':'application/json',
        'buffer':json.dumps(fixture).encode(),
    })
    check_geometry(page)
    free.scroll_into_view_if_needed()
    assert free.evaluate('''button => {
      const rect = button.querySelector('.port-jack').getBoundingClientRect();
      const x = rect.left + rect.width / 2, y = rect.top + rect.height / 2;
      const path = document.querySelector('#cable-hits path');
      const point = new DOMPoint(x, y).matrixTransform(path.getScreenCTM().inverse());
      return path.isPointInStroke(point) && document.elementFromPoint(x,y).closest('.port') === button;
    }'''), 'fixture should place a free socket directly over an existing cable'
    free.click()
    expect(page.locator('#toast')).to_contain_text('입력이 비어 있습니다')
    port(page, 'one', 'out').click()
    free.click()
    assert len(page.evaluate('FormantUI.getPatch().connections')) == 2
    expect(free).to_have_class('port is-linked')

    port(page, 'two', 'out').click()
    occupied.click()
    expect(page.locator('#toast')).to_contain_text('Sine VCO one · OUT')
    expect(page.locator('#toast')).to_contain_text('Low-pass sink-a')
    expect(cable(page, 'existing')).to_have_attribute('aria-pressed', 'true')
    assert len(page.evaluate('FormantUI.getPatch().connections')) == 2
    page.locator('#delete-connection').click()
    expect(occupied).to_have_attribute('aria-description', '연결 없음')
    occupied.click()
    expect(occupied).to_have_attribute('aria-description', 'Sine VCO two · OUT에서 연결됨')
    page.locator('#undo').press('Enter')
    expect(occupied).to_have_attribute('aria-description', '연결 없음')
    page.locator('#redo').press('Enter')
    expect(occupied).to_have_class('port is-linked')

    edges = page.evaluate('FormantUI.getPatch().connections')
    new_edge = next(edge for edge in edges if edge['to']['node'] == 'sink-a')
    old_edge = next(edge for edge in edges if edge['to']['node'] == 'sink-b')
    cable(page, new_edge['id']).press('Delete')
    assert len(page.evaluate('FormantUI.getPatch().connections')) == 1
    page.locator('#undo').click()
    check_geometry(page)

    handle = page.locator('[data-drag-node=sink-b]')
    handle.scroll_into_view_if_needed()
    box = handle.bounding_box()
    page.mouse.move(box['x'] + box['width'] / 2, box['y'] + box['height'] / 2)
    page.mouse.down()
    page.mouse.move(box['x'] + box['width'] / 2 + 28, box['y'] + box['height'] / 2 + 46, steps=4)
    page.mouse.up()
    moved = page.evaluate("FormantUI.getPatch().nodes.find(node => node.id === 'sink-b')")
    assert moved['x'] > free_node['x'] and moved['y'] > free_node['y'], moved
    handle.press('Alt+ArrowRight')
    assert page.evaluate("FormantUI.getPatch().nodes.find(node => node.id === 'sink-b').x") == moved['x'] + 16
    check_geometry(page)

    hit = page.locator(f'#cable-hits [data-rack-cable="{old_edge["id"]}"]')
    point = hit.evaluate('''path => {
      const length = path.getTotalLength();
      for (let step = 1; step < 20; step++) {
        const {x,y} = path.getPointAtLength(step * length / 20).matrixTransform(path.getScreenCTM());
        if (document.elementFromPoint(x,y) === path) return {x,y};
      }
      return null;
    }''')
    assert point, 'cable has no clickable segment between its modules'
    page.mouse.click(point['x'], point['y'])
    expect(cable(page, old_edge['id'])).to_have_attribute('aria-pressed', 'true')
    expect(cable(page, old_edge['id'])).to_be_focused()
    print('PASS click and keyboard cable editing, occupied source status, delete/reconnect, undo/redo and drag geometry', flush=True)


def check_piano_ports(page):
    open_preset(page, 'Quiet Architecture · Piano', 'quiet-architecture-piano')
    node = page.evaluate("FormantUI.getPatch().nodes.find(node => node.moduleId === 'sampler').id")
    for name in ('pitch', 'gate'):
        control = port(page, node, name)
        expect(control).to_be_disabled()
        expect(control).to_have_attribute('aria-description', '내장 피아노는 패치의 악보로 연주합니다.')
    expect(port(page, node, 'out')).to_be_enabled()
    page.locator(f'[data-drag-node="{node}"]').press('Enter')
    parameters = page.locator('#inspector [data-inspector-node]')
    expect(parameters).to_have_count(1)
    expect(parameters).to_have_attribute('data-param', 'volume')
    check_geometry(page, check_hit_targets=True)
    print('PASS piano score inputs unavailable, output cable selectable, volume editable', flush=True)


def check_offline_panels(browser):
    page = browser.new_page(offline=True, viewport={'width':1440, 'height':900})
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.goto((ROOT / 'index.html').as_uri())
    page.locator('.primary-nav [data-view=studio]').click()
    page.locator('#new-patch').click()
    fixture = page.evaluate('''() => {
      const patch = FormantUI.getPatch();
      patch.nodes = [
        ['osc-sine','vco',40,40], ['env-adsr','eg',290,40], ['mixer','mix',540,40],
        ['seq-step','seq',790,40], ['constant','cv',40,445], ['output','master',290,445]
      ].map(spec => FormantCore.createNode(...spec));
      const sequence = patch.nodes.find(node => node.id === 'seq');
      sequence.params.length = 2;
      sequence.state = {steps:[{pitch:60,velocity:.8,enabled:true,tie:false},
                               {pitch:67,velocity:.7,enabled:false,tie:false}]};
      return patch;
    }''')
    page.locator('#patch-file-input').set_input_files({
        'name':'rack-panels.json', 'mimeType':'application/json', 'buffer':json.dumps(fixture).encode()
    })
    expect(page.locator('[data-node=vco] .panel-wave')).to_be_visible()
    expect(page.locator('[data-node=eg] .node-knob')).to_have_count(4)
    expect(page.locator('[data-node=mix] .channel-fader')).to_have_count(4)
    expect(page.locator('[data-node=seq] .panel-steps span')).to_have_text(['60', '–'])

    def parameters(node):
        return page.evaluate('(id) => FormantUI.getPatch().nodes.find(node => node.id === id).params', node)

    dial = page.locator('[data-node=vco] [data-param=frequency]')
    dial.press('Home')
    dial.press('ArrowRight')
    assert 20 < parameters('vco')['frequency'] < 21
    default_frequency = fixture['nodes'][0]['params']['frequency']
    dial.dblclick()
    assert parameters('vco')['frequency'] == default_frequency
    dial.click(position={'x':3,'y':4})
    drag_control(page, dial, 2, 0)
    assert parameters('vco')['frequency'] == default_frequency
    for _ in range(2):
        start = float(dial.input_value())
        drag_control(page, dial, 0, -12)
        moved = parameters('vco')['frequency']
        assert moved > default_frequency
        assert .048 < float(dial.input_value()) - start < .052, moved
        dial.dblclick(position={'x':4,'y':5})
        assert parameters('vco')['frequency'] == default_frequency
        page.locator('#undo').click()
        assert parameters('vco')['frequency'] == moved
        page.locator('#redo').click()
        assert parameters('vco')['frequency'] == default_frequency
        page.locator('#zoom-out').click()
    page.locator('[data-drag-node=vco]').click()
    inspector = page.locator('#inspector input[type=range][data-param=frequency]')
    inspector.press('End')
    assert parameters('vco')['frequency'] > default_frequency
    inspector.dblclick()
    expect(page.locator('#param-vco-frequency')).to_have_value(str(default_frequency))
    assert parameters('vco')['frequency'] == default_frequency
    fader = page.locator('[data-node=mix] [data-param=level1]')
    default_level = fixture['nodes'][2]['params']['level1']
    drag_control(page, fader, 0, -12)
    span = float(fader.get_attribute('max')) - float(fader.get_attribute('min'))
    assert .08 < (parameters('mix')['level1'] - default_level) / span < .09
    fader.dblclick()
    assert parameters('mix')['level1'] == default_level
    page.locator('[data-node=master] [data-param=muted]').check()
    assert parameters('master')['muted'] is True
    page.locator('[data-node=cv] [data-param=unit]').select_option('volts')
    expect(port(page, 'cv', 'out').locator('small')).to_contain_text('V')
    cv = page.locator('[data-node=cv] [data-param=value]')
    cv.fill('1')
    cv.press('Tab')
    assert parameters('cv')['value'] == 1
    page.locator('#undo').click()
    assert parameters('cv')['value'] == fixture['nodes'][4]['params']['value']
    assert not errors, errors
    page.close()
    print('PASS offline knob and fader drags, reset, single-step undo/redo, inspector sync and keyboard tuning', flush=True)


def drag_control(page, control, dx, dy):
    control.scroll_into_view_if_needed()
    box = control.bounding_box()
    x, y = box['x'] + box['width'] / 2, box['y'] + box['height'] / 2
    page.mouse.move(x, y)
    page.mouse.down()
    page.mouse.move(x + dx, y + dy, steps=3)
    page.mouse.up()


def check_preset_defaults(page, url):
    page.goto(url)
    preset = page.evaluate("""() => {
      const preset = FORMANT_PRESETS.find(item => item.id === 'quiet-architecture');
      FormantUI.loadPreset(preset.id);
      const {id,params} = preset.patch.nodes.find(node => node.moduleId === 'osc-triangle');
      return {id, frequency:params.frequency, macro:preset.patch.macros[0], monitor:preset.monitorGainDb};
    }""")
    dial = page.locator(f'[data-node="{preset["id"]}"] input[data-param=frequency]')
    dial.press('Home')
    dial.dblclick()
    current = page.evaluate('id => FormantUI.getPatch().nodes.find(node => node.id === id).params.frequency', preset['id'])
    assert current == preset['frequency']
    macro = page.locator(f'[data-macro="{preset["macro"]["id"]}"]')
    macro.press('End')
    macro.dblclick()
    expect(macro).to_have_value(str(preset['macro']['value']))
    monitor = page.locator('#audio-monitor-gain')
    monitor.press('End')
    monitor.dblclick()
    expect(monitor).to_have_value(str(preset['monitor']))
    print('PASS factory preset knob, macro and monitor restore the original preset values', flush=True)


def jack_position(button):
    box = button.locator('.port-jack').bounding_box()
    return box['x'] + box['width'] / 2, box['y'] + box['height'] / 2


def drag_jacks(page, source, target, valid=True, cancel=False):
    source.scroll_into_view_if_needed()
    target.scroll_into_view_if_needed()
    page.mouse.move(*jack_position(source))
    page.mouse.down()
    page.mouse.move(*jack_position(target), steps=6)
    state = 'cable-snap' if valid else 'cable-rejected'
    expect(target.locator(f'xpath=self::*[contains(@class, "{state}")]')).to_be_visible()
    preview = page.locator('#cables .cable-preview')
    expect(preview).to_have_count(1)
    if cancel:
        page.keyboard.press('Escape')
        expect(preview).to_have_count(0)
    page.mouse.up()
    expect(preview).to_have_count(0)


def check_drag_repatch(page, url):
    page.goto(url)
    page.locator('.primary-nav [data-view=studio]').click()
    fixture = page.evaluate('''() => ({
      schemaVersion:FormantCore.VERSION, id:'rack-drag', name:'Cable drag and rewire', presetId:null,
      bpm:80, key:'C minor', seed:3201, macros:[],
      nodes:[['osc-sine','one',20,30], ['osc-sine','two',255,30],
             ['filter-lowpass','sink-a',20,410], ['filter-lowpass','sink-b',255,410],
             ['filter-lowpass','sink-c',490,410]].map(args => FormantCore.createNode(...args)),
      connections:[{id:'existing',from:{node:'one',port:'out'},to:{node:'sink-a',port:'in'},kind:'audio'}]
    })''')
    page.locator('#patch-file-input').set_input_files({
        'name':'cable-drag.json', 'mimeType':'application/json', 'buffer':json.dumps(fixture).encode(),
    })
    expect(page.locator('#patch-name')).to_have_text('Cable drag and rewire')
    page.locator('#zoom-out').click(click_count=2)
    one, two = port(page, 'one', 'out'), port(page, 'two', 'out')
    sink_a, sink_b, sink_c = (port(page, node, 'in') for node in ('sink-a', 'sink-b', 'sink-c'))

    def edges():
        return page.evaluate('FormantUI.getPatch().connections')

    drag_jacks(page, two, sink_b)
    original = edges()
    assert len(original) == 2 and original[1]['to']['node'] == 'sink-b'
    drag_jacks(page, sink_a, sink_b, valid=False)
    expect(page.locator('#toast')).to_contain_text('이 입력은 이미 연결되었습니다')
    assert edges() == original
    drag_jacks(page, sink_a, one, valid=False)
    expect(page.locator('#toast')).to_contain_text('입력·출력 방향')
    assert edges() == original

    drag_jacks(page, sink_a, sink_c)
    assert edges()[0]['id'] == 'existing' and edges()[0]['to']['node'] == 'sink-c'
    expect(sink_a).to_have_attribute('aria-description', '연결 없음')
    check_geometry(page, check_hit_targets=True)
    page.locator('#undo').click()
    assert edges() == original
    page.locator('#redo').click()
    assert edges()[0]['to']['node'] == 'sink-c'

    sink_c.click()
    drag_jacks(page, one, two)
    rewired = edges()
    assert rewired[0]['id'] == 'existing' and rewired[0]['from']['node'] == 'two'
    drag_jacks(page, sink_c, sink_a, cancel=True)
    assert edges() == rewired
    check_geometry(page, check_hit_targets=True)
    sink_c.click()
    drag_jacks(page, two, sink_a)
    assert edges()[:2] == rewired and edges()[2]['to']['node'] == 'sink-a'
    print('PASS jack drag preview, invalid drop, fan-out, atomic source/destination rewire, Undo/Redo and Escape cancel', flush=True)

    page.locator('#undo').click()
    page.set_viewport_size({'width':390, 'height':900})
    page.locator('#zoom-out').click(click_count=3)
    sink_a.scroll_into_view_if_needed()
    one.scroll_into_view_if_needed()
    cdp = page.context.new_cdp_session(page)
    cdp.send('Emulation.setTouchEmulationEnabled', {'enabled':True, 'maxTouchPoints':1})
    x, y = jack_position(sink_a)
    cdp.send('Input.dispatchTouchEvent', {'type':'touchStart', 'touchPoints':[{'x':x, 'y':y}]})
    x, y = jack_position(one)
    cdp.send('Input.dispatchTouchEvent', {'type':'touchMove', 'touchPoints':[{'x':x, 'y':y}]})
    expect(one.locator('xpath=self::*[contains(@class, "cable-snap")]')).to_be_visible()
    cdp.send('Input.dispatchTouchEvent', {'type':'touchEnd', 'touchPoints':[]})
    assert edges()[:2] == rewired and edges()[2]['from']['node'] == 'one' and edges()[2]['to']['node'] == 'sink-a'
    check_geometry(page, check_hit_targets=True)
    print('PASS 390px touch reverse drag and snapped cable geometry', flush=True)


def main():
    parser = ArgumentParser()
    parser.add_argument('--channel', default='msedge')
    args = parser.parse_args()
    with RackTestServer(('127.0.0.1', 0), partial(AUDIO['QuietServer'], directory=str(ROOT))) as server:
        Thread(target=server.serve_forever, daemon=True).start()
        try:
            url = f'http://127.0.0.1:{server.server_port}/'
            with sync_playwright() as playwright:
                browser = playwright.chromium.launch(channel=args.channel, headless=True, args=['--mute-audio'])
                check_offline_panels(browser)
                check_layouts(browser, url)
                page = browser.new_page(viewport={'width':1440, 'height':900}, reduced_motion='reduce')
                check_preset_defaults(page, url)
                check_editing(page, url)
                check_piano_ports(page)
                check_drag_repatch(page, url)
                browser.close()
        finally:
            server.shutdown()


if __name__ == '__main__':
    main()
