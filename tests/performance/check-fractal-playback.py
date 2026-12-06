"""Compare muted Fractal Steps playback under controlled browser load."""

from argparse import ArgumentParser
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from statistics import median
from threading import Thread
from time import monotonic
import json
import runpy

from playwright.sync_api import expect, sync_playwright


ROOT = Path(__file__).resolve().parents[2]
HARNESS = runpy.run_path(str(ROOT / 'tests/audio/check-browser.py'))


class PlaybackServer(ThreadingHTTPServer):
    request_queue_size = 64


def wait_for(page, expression, timeout=15):
    end = monotonic() + timeout
    while monotonic() < end:
        if result := page.evaluate(expression):
            return result
        page.wait_for_timeout(50)
    raise AssertionError(expression)


def summarize(label, before, after, capacity, callback):
    def delta(field):
        first, last = before['playback'], after['playback']
        return last[field] - (first or {}).get(field, 0) if last else None

    monitor = after['monitor'] or {}
    previous = before['monitor'] or {}
    return dict(phase=label, audioSeconds=round(after['time'] - before['time'], 2),
                baseMs=round(after['baseLatency'] * 1000, 2), callbackFrames=callback,
                underruns=delta('underrunEvents'), underrunSeconds=delta('underrunDuration'),
                renderCapacity=round(median(capacity), 4) if capacity else None,
                peak=monitor.get('peak', after['signal']['peak']),
                observedFrames=monitor.get('end', 0) - previous.get('end', monitor.get('start', 0)),
                gaps=monitor.get('gaps', 0) - previous.get('gaps', 0),
                silentBlocks=monitor.get('silentBlocks', 0) - previous.get('silentBlocks', 0),
                nonfinite=monitor.get('nonfiniteSamples', 0) - previous.get('nonfiniteSamples', 0))


def check(browser, url, hint, args):
    page = browser.new_page(viewport={'width': 1440, 'height': 960})
    cdp = page.context.new_cdp_session(page)
    contexts = []
    cdp.on('WebAudio.contextCreated', lambda event: contexts.append(event['context']))
    cdp.send('WebAudio.enable')
    page.add_init_script(HARNESS['ENGINE_PROBE'])
    page.add_init_script(path=ROOT / 'tests/performance/live-fixture.js')
    if hint != 'app':
        page.add_init_script('''(() => {
          const NativeContext = window.AudioContext;
          window.AudioContext = class extends NativeContext {
            constructor(options) {
              super({...options, latencyHint:LATENCY_HINT});
            }
          };
        })();'''.replace('LATENCY_HINT', json.dumps(hint)))
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.goto(url, timeout=30000)
    expect(page.locator('.open-patch[data-load-preset=fractal-steps]')).to_be_visible()
    page.locator('.open-patch[data-load-preset=fractal-steps]').click()
    expect(page.locator('#audio-monitor-gain')).to_have_value('22')
    page.locator('#audio-play').click()
    expect(page.locator('#audio-status-title')).to_have_text('재생 중', timeout=15000)
    wait_for(page, '() => qaEngine.measureOutput().rms > .0001')
    snapshot = page.evaluate('() => qaSnapshot()')
    callback, = [context for context in contexts if context['contextType'] == 'realtime']
    before = dict(snapshot, time=0, playback=None)
    reports = []
    if args.observe:
        page.evaluate('qaObserve()')
    for phase in ['startup', *args.phases.split(',')]:
        capacity = []
        if phase != 'startup':
            page.locator('#audio-monitor-gain').evaluate(
                "(input, gain) => {input.value = gain; input.dispatchEvent(new Event('input',{bubbles:true}));}",
                '42' if phase == 'maximum' else '22')
        if phase == 'render-load':
            page.evaluate('''async iterations => {
              const context = qaOutputContext();
              await context.audioWorklet.addModule('tests/performance/fractal-load.js');
              window.fractalLoad = new AudioWorkletNode(context, 'formant-qa-fractal-load',
                {numberOfInputs:0, numberOfOutputs:1, outputChannelCount:[1], processorOptions:{iterations}});
              window.fractalLoad.connect(context.destination);
            }''', args.iterations)
        if phase != 'startup':
            before = page.evaluate('() => qaSnapshot()')
        end = monotonic() + (2 if phase == 'startup' else args.seconds)
        to_library = True
        while monotonic() < end:
            if phase == 'navigation':
                view = 'library' if to_library else 'studio'
                page.locator(f'.primary-nav [data-view={view}]').click()
                to_library = not to_library
            if phase == 'main-stall':
                page.evaluate('() => { const end = performance.now() + 125; while (performance.now() < end) {} }')
            capacity.append(cdp.send('WebAudio.getRealtimeData', {'contextId': callback['contextId']})['realtimeData']['renderCapacity'])
            page.wait_for_timeout(400)
        after = page.evaluate('() => qaSnapshot()')
        assert after['state'] == 'running' and after['graph']['graphBuilds'] == 1, after
        row = summarize(phase, before, after, capacity, callback['callbackBufferSize'])
        if phase == 'startup':
            row['atFirstSignal'] = snapshot['playback']
        assert row['nonfinite'] == 0 and row['peak'] < .6311 and not after['monitorError'] and not errors, (row, errors)
        print(json.dumps(dict(hint=hint, **row)), flush=True)
        reports.append(row)
        if phase == 'navigation' and not to_library:
            page.locator('.primary-nav [data-view=studio]').click()
        if phase == 'render-load':
            page.evaluate('() => fractalLoad.disconnect()')
    page.locator('#audio-stop').click()
    expect(page.locator('#audio-status-title')).to_have_text('정지됨')
    page.close()
    return dict(hint=hint, phases=reports)


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('--url')
    parser.add_argument('--channel', default='msedge')
    parser.add_argument('--hints', default='app', help='comma-separated test order, e.g. interactive,playback,balanced; app uses the shipped context')
    parser.add_argument('--phases', default='studio,navigation,maximum,main-stall')
    parser.add_argument('--seconds', default=12, type=int)
    parser.add_argument('--iterations', default=12000000, type=int)
    parser.add_argument('--observe', action='store_true', help='add an output observer (10-second reporting); local only')
    parser.add_argument('--report', type=Path)
    args = parser.parse_args()
    with PlaybackServer(('127.0.0.1', 0), partial(HARNESS['QuietServer'], directory=ROOT)) as server, sync_playwright() as pw:
        worker = Thread(target=server.serve_forever, daemon=True)
        worker.start()
        try:
            url = args.url or f'http://localhost:{server.server_port}/'
            with pw.chromium.launch(channel=args.channel, headless=True, args=['--mute-audio']) as browser:
                flags = browser.new_browser_cdp_session().send('Browser.getBrowserCommandLine')['arguments']
                assert '--mute-audio' in flags
                report = dict(browser=browser.version, muted=True, trials=[])
                for hint in args.hints.split(','):
                    report['trials'].append(check(browser, url, hint, args))
                    if args.report:
                        args.report.write_text(json.dumps(report, indent=2), encoding='utf-8')
        finally:
            server.shutdown()
            worker.join()


if __name__ == '__main__':
    main()
