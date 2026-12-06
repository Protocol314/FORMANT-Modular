"""Verify the built-in piano in muted Edge using local or deployed assets."""

from argparse import ArgumentParser
from array import array
from functools import partial
from hashlib import sha256
from http.server import ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from time import monotonic
import json
import runpy
import subprocess
import wave

from playwright.sync_api import expect, sync_playwright


ROOT = Path(__file__).resolve().parents[2]
HELPERS = runpy.run_path(str(ROOT / 'tests/audio/check-browser.py'))
PRESET = 'quiet-architecture-piano'
TITLE = 'Quiet Architecture · Piano'
SAMPLES = ROOT / 'audio/salamander'


class PianoServer(ThreadingHTTPServer):
    request_queue_size = 32


def poll(page, expression, timeout=12):
    deadline = monotonic() + timeout
    while monotonic() < deadline:
        answer = page.evaluate(expression)
        if answer:
            return answer
        page.wait_for_timeout(40)
    raise AssertionError(expression)


def check_piano(browser, url):
    flags = browser.new_browser_cdp_session().send('Browser.getBrowserCommandLine')['arguments']
    assert '--mute-audio' in flags
    page = browser.new_page(accept_downloads=True, viewport={'width': 1440, 'height': 960})
    page.add_init_script(HELPERS['ENGINE_PROBE'])
    errors, requests = [], []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.on('request', lambda request: requests.append(request.url))
    page.goto(url, timeout=30000)
    expect(page.locator('.preset-card')).to_have_count(31)
    catalog = page.request.get(url + 'js/presets-data.js')
    assert catalog.ok and sha256(catalog.body()).digest() == sha256((ROOT / 'js/presets-data.js').read_bytes()).digest()
    expect(page.locator(f'.open-patch[data-load-preset={PRESET}]')).to_be_visible()
    page.locator('#preset-search').fill('Quiet Architecture')
    expect(page.locator('.preset-card')).to_have_count(2)
    page.locator(f'.open-patch[data-load-preset={PRESET}]').click()
    expect(page.locator('#patch-name')).to_have_text(TITLE)
    expect(page.locator('#audio-play')).to_be_enabled()
    expected = json.loads((ROOT / 'examples' / (PRESET + '.patch.json')).read_text(encoding='utf-8'))
    assert page.evaluate('FormantUI.getPatch()') == expected
    with page.expect_download() as saved:
        page.locator('#export-patch').click()
    assert json.loads(saved.value.path().read_text(encoding='utf-8')) == expected
    page.locator('#new-patch').click()
    page.locator('#patch-file-input').set_input_files(saved.value.path())
    expect(page.locator('#patch-name')).to_have_text(TITLE)
    assert page.evaluate('FormantUI.getPatch()') == expected

    checks = page.evaluate('''() => {
      const patch = FormantUI.getPatch();
      const piano = patch.nodes.find(FormantPatchState.isPiano);
      const changed = FormantCore.commands.setParameter(patch, piano.id, 'rate', 2);
      const clock = FormantCore.createNode('clock', 'test-clock');
      patch.nodes.push(clock);
      const cable = FormantCore.connectionCheck(patch, {node:clock.id, port:'out'}, {node:piano.id, port:'gate'});
      piano.state.src = 'https://example.invalid/piano.mp3';
      const plan = FormantCore.compilePatch(patch);
      window.pianoEvents = [];
      const play = Tone.Sampler.prototype.triggerAttackRelease;
      Tone.Sampler.prototype.triggerAttackRelease = function(frequency, duration, time, velocity) {
        pianoEvents.push({frequency, duration, time, velocity});
        return play.call(this, frequency, duration, time, velocity);
      };
      return {changed:changed.valid, cableAllowed:cable.valid, urlAllowed:plan.valid, version:Tone.version};
    }''')
    assert checks == {'changed': False, 'cableAllowed': False, 'urlAllowed': False, 'version': '15.1.22'}, checks

    page.locator('#audio-play').click()
    expect(page.locator('#audio-status-title')).to_have_text('재생 중', timeout=15000)
    live = poll(page, 'qaEngine.measureOutput().rms > .001 && qaEngine.measureOutput()')
    poll(page, 'pianoEvents.length >= 2')
    live_events = page.evaluate('pianoEvents.slice(0, 2)')
    assert 0 < live['rms'] <= live['peak'] < 1, live
    assert abs(live_events[1]['time'] - live_events[0]['time'] - .33) < 1e-9, live_events
    graphs = page.evaluate('qaEngine.diagnostics().graphBuilds')
    page.locator('.primary-nav [data-view=library]').click()
    expect(page.locator('#now-playing-name')).to_have_text(TITLE)
    expect(page.locator('#now-playing-level')).to_contain_text('dBFS')
    page.locator('#now-playing-pause').click()
    expect(page.locator('#now-playing-status')).to_have_text('일시 정지됨')
    page.locator('#now-playing-resume').click()
    expect(page.locator('#now-playing-status')).to_have_text('재생 중')
    assert page.evaluate('qaEngine.diagnostics().graphBuilds') == graphs
    page.locator('#now-playing [data-view=studio]').click()
    expect(page.locator('#now-playing')).to_be_hidden()
    page.locator('#audio-stop').click()
    expect(page.locator('#audio-status-title')).to_have_text('정지됨')
    poll(page, 'qaEngine.measureOutput().rms < 1e-7 && qaEngine.diagnostics().graphs === 0')

    page.evaluate('pianoEvents.length = 0')
    page.locator('#audio-export-open').click()
    page.locator('#wave-duration').fill('8')
    page.locator('#wave-tail').fill('1.25')
    page.locator('#wave-rate').select_option('48000')
    page.locator('#wave-format').select_option('pcm16')
    page.locator('#wave-start').click()
    expect(page.locator('#wave-message')).to_contain_text('9.25', timeout=60000)
    with page.expect_download() as download:
        page.locator('#audio-download').click()
    with wave.open(str(download.value.path()), 'rb') as wav:
        assert (wav.getnchannels(), wav.getsampwidth(), wav.getframerate(), wav.getnframes()) == (2, 2, 48000, 444000)
        payload = wav.readframes(wav.getnframes())
    decoded = subprocess.check_output(['ffmpeg', '-nostdin', '-v', 'error', '-i', str(download.value.path()),
                                       '-c:a', 'pcm_s16le', '-f', 's16le', 'pipe:1'])
    assert decoded == payload
    pcm = array('h', payload)
    peak = max(abs(sample) for sample in pcm) / 32768
    stereo_delta = max(abs(pcm[i] - pcm[i + 1]) for i in range(0, len(pcm), 2)) / 32768
    assert .01 < peak < .99 and stereo_delta > .002, (peak, stereo_delta)
    assert max(abs(sample) for sample in pcm[768000:]) > 3 and pcm[-2:] == array('h', [0, 0])
    offline_events = page.evaluate('pianoEvents')
    assert len(offline_events) == 3 and offline_events[2]['time'] == 4, offline_events
    assert [event['frequency'] for event in live_events] == [event['frequency'] for event in offline_events[:2]]
    assert offline_events[0]['time'] == 0 and offline_events[1]['time'] == .33, offline_events
    tempo_events = page.evaluate('''async () => {
      pianoEvents.length = 0;
      const faster = FormantUI.getPatch();
      FormantCore.commands.setTempo(faster, 80);
      const {plan} = FormantCore.compilePatch(faster);
      await qaEngine.render(plan, {compositionSeconds:4, tailSeconds:0, sampleRate:48000, format:'pcm16'});
      return pianoEvents.map(event => event.time);
    }''')
    assert tempo_events == [0, .2475, 3], tempo_events

    sample_requests = [request for request in requests if request.endswith('.mp3')]
    assert sorted(sample_requests) == sorted(url + 'audio/salamander/' + sample.name for sample in SAMPLES.glob('*.mp3'))
    for sample in SAMPLES.glob('*.mp3'):
        response = page.request.get(url + 'audio/salamander/' + sample.name)
        assert response.ok and sha256(response.body()).digest() == sha256(sample.read_bytes()).digest()
    assert page.request.get(url + 'audio/salamander/ATTRIBUTION.txt').ok
    assert all(not request.startswith(('http:', 'https:')) or request.startswith(url) for request in requests), requests
    assert not errors, errors
    print(json.dumps({'browser': browser.version, 'muted': True, 'url': url, 'live': live,
                      'renderPeak': peak, 'stereoDelta': stereo_delta, 'samplerNotes': offline_events,
                      'wavFrames': 444000, 'requests': len(sample_requests)}), flush=True)
    page.close()


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('--url', help='test this deployed app instead of starting a local server')
    args = parser.parse_args()
    with sync_playwright() as playwright, playwright.chromium.launch(
            channel='msedge', headless=True, args=['--mute-audio']) as browser:
        if args.url:
            check_piano(browser, args.url.rstrip('/') + '/')
            return
        handler = partial(HELPERS['QuietServer'], directory=ROOT)
        with PianoServer(('127.0.0.1', 0), handler) as server:
            thread = Thread(target=server.serve_forever, daemon=True)
            thread.start()
            try:
                check_piano(browser, f'http://localhost:{server.server_port}/')
            finally:
                server.shutdown()
                thread.join()


if __name__ == '__main__':
    main()
