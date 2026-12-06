"""Measure Chrome's audio render capacity and exercise preset swaps and editor cycles."""
from argparse import ArgumentParser
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import json
import runpy
import time

from playwright.sync_api import expect, sync_playwright

LIVE = runpy.run_path(str(Path(__file__).with_name('check-live.py')))
ROOT, HARNESS, process_sample = (LIVE[name] for name in ('ROOT', 'HARNESS', 'process_sample'))


def capacity(browser, url):
    page = browser.new_page()
    page.add_init_script(HARNESS['ENGINE_PROBE'])
    # Separate fixture page because its monitor instrumentation deliberately retains the monitor node.
    page.add_init_script(path=ROOT / 'tests/performance/live-fixture.js')
    cdp = page.context.new_cdp_session(page)
    contexts = {}
    def remember_context(event):
        context = event['context']
        if context['contextType'] == 'realtime':
            contexts[context['contextId']] = context
    cdp.on('WebAudio.contextCreated', remember_context)
    cdp.on('WebAudio.contextChanged', remember_context)
    cdp.send('WebAudio.enable')
    page.goto(url)
    patch = page.evaluate('qaLongPatch()')
    page.locator('#patch-file-input').set_input_files({'name':'m7-long-patch.json',
        'mimeType':'application/json', 'buffer':json.dumps(patch).encode()})
    page.locator('#audio-play').click()
    expect(page.locator('#audio-status-title')).to_have_text('재생 중')
    page.wait_for_function('qaEngine.measureOutput().rms > .0001')
    context, = [context for context in contexts.values() if context['contextState'] == 'running']
    measurements = []
    for _ in range(20):
        page.wait_for_timeout(500)
        sample = cdp.send('WebAudio.getRealtimeData', {'contextId':context['contextId']})['realtimeData']
        measurements.append(sample)
    assert all(sample['renderCapacity'] >= 0 for sample in measurements), measurements
    offline_profiles = page.evaluate('qaOfflineProfiles(qaEngine)')
    page.evaluate('qaEngine.dispose()')
    page.close()
    return {'context':context, 'samples':measurements, 'offlineProfiles':offline_profiles}


def exercise(browser, url, swaps, pairs):
    page = browser.new_page()
    page.add_init_script(HARNESS['ENGINE_PROBE'])
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    cdp = browser.new_browser_cdp_session()
    page.goto(url)
    page.add_script_tag(url=url + 'tests/performance/patch-cycles.js')
    page.locator('.open-patch[data-load-preset=quiet-architecture]').click()
    page.locator('#audio-play').click()
    expect(page.locator('#audio-status-title')).to_have_text('재생 중')
    initial = page.evaluate('qaEngine.diagnostics()')
    sample_rate = page.evaluate('Tone.getContext().rawContext.sampleRate')
    baseline = process_sample(cdp)
    started = time.monotonic()
    presets = page.evaluate("FORMANT_PRESETS.filter(preset=>!preset.assetsRequired).map(preset=>preset.id)")
    assert len(presets) == 28
    # The first patch is already active. Switch to a different recipe on every turn.
    ids = [presets[(i + 1) % len(presets)] for i in range(swaps)]
    stats = []
    for index in range(0, swaps, 10):
        batch = ids[index:index+10]
        graphs = page.evaluate('ids => qaSwap(ids)', batch)
        stats.append({'presetSwaps':index + len(batch), 'maxGraphs':graphs,
            'privateBytes':process_sample(cdp)['memoryBytes']})
    for index in range(0, pairs, 25):
        count = min(pairs - index, 25)
        graphs = page.evaluate('count => qaEdit(count)', count)
        stats.append({'moduleAddRemovePairs':index + count, 'maxGraphs':graphs,
            'privateBytes':process_sample(cdp)['memoryBytes']})
    after = page.evaluate('qaEngine.diagnostics()')
    assert after['graphBuilds'] - initial['graphBuilds'] == swaps, (initial, after)
    page.locator('#audio-stop').click()
    HARNESS['wait_stopped'](page)
    page.evaluate('qaEngine.dispose()')
    disposed = page.evaluate('qaEngine.diagnostics()')
    assert all(disposed[key] == 0 for key in ['contexts','listeners','graphs','adapters','channelAdapters'])
    assert not errors, errors
    page.close()
    cdp.detach()
    return {'sampleRate':sample_rate, 'presetSwaps':swaps, 'distinctPresetIds':sorted(set(ids)), 'moduleAddRemovePairs':pairs,
        'unconnectedEditRebuilds':after['graphBuilds'] - initial['graphBuilds'] - swaps,
        'wallSeconds':round(time.monotonic() - started, 3), 'baselinePrivateBytes':baseline['memoryBytes'],
        'initial':initial, 'after':after, 'disposed':disposed, 'samples':stats}


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('--swaps', type=int, default=100)
    parser.add_argument('--pairs', type=int, default=500)
    parser.add_argument('--out', type=Path, default=ROOT / '.wrangler/m7-cycle-result.json')
    args = parser.parse_args()
    if args.swaps < 1 or args.pairs < 1:
        parser.error('swaps and pairs must be positive')
    args.out.parent.mkdir(parents=True, exist_ok=True)
    handler = partial(HARNESS['QuietServer'], directory=ROOT)
    with ThreadingHTTPServer(('127.0.0.1', 0), handler) as server, sync_playwright() as playwright:
        worker = Thread(target=server.serve_forever, daemon=True)
        worker.start()
        try:
            with playwright.chromium.launch(channel='chrome') as browser:
                url = f'http://127.0.0.1:{server.server_port}/'
                report = {'browser':browser.version, 'cpu':LIVE['cpu_name'](), 'capacity':capacity(browser, url)}
                max_capacity = max(sample['renderCapacity'] for sample in report['capacity']['samples'])
                print(f"MEASURED 20 callback-capacity samples, maximum {max_capacity:.2f}", flush=True)
                report['cycles'] = exercise(browser, url, args.swaps, args.pairs)
                args.out.write_text(json.dumps(report, indent=2) + '\n', encoding='utf-8')
                print(f"PASS {args.swaps} swaps, {args.pairs} add/remove pairs in {report['cycles']['wallSeconds']}s", flush=True)
        finally:
            server.shutdown()
            worker.join()


if __name__ == '__main__':
    main()
