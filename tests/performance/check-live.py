"""Measure a representative live graph in Chromium. Requires Playwright, psutil and FFmpeg."""
from argparse import ArgumentParser
from functools import partial
from hashlib import sha256
from http.server import ThreadingHTTPServer
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Thread
import json
import os
import platform
import runpy
import subprocess
import time
import wave

import psutil
from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[2]
HARNESS = runpy.run_path(str(ROOT / 'tests/audio/check-browser.py'))


def cpu_name():
    if platform.system() == 'Windows':
        import winreg
        with winreg.OpenKey(winreg.HKEY_LOCAL_MACHINE, r'HARDWARE\DESCRIPTION\System\CentralProcessor\0') as key:
            return winreg.QueryValueEx(key, 'ProcessorNameString')[0]
    return platform.processor() or platform.machine()


def process_sample(cdp):
    processes = cdp.send('SystemInfo.getProcessInfo')['processInfo']
    memory = 0
    for entry in processes:
        try:
            info = psutil.Process(entry['id']).memory_info()
            memory += getattr(info, 'private', info.rss)
        except psutil.Error:
            pass
    return {'memoryBytes': memory, 'cpu': {entry['id']: entry['cpuTime'] for entry in processes}}


def decode_recording(page, file):
    with page.expect_download() as download:
        metadata = page.evaluate("""async () => {
          const {blob, ...metadata} = await qaEngine.stopRecording();
          const link = document.createElement('a');
          link.href = URL.createObjectURL(blob);
          link.download = 'long-session-recording.wav';
          link.click();
          setTimeout(() => URL.revokeObjectURL(link.href), 500);
          return metadata;
        }""")
    download.value.save_as(file)
    with wave.open(str(file), 'rb') as recording:
        assert (recording.getnchannels(), recording.getsampwidth()) == (2, 2)
        assert recording.getframerate() == metadata['sampleRate']
        assert recording.getnframes() == metadata['frames']
    decoded = subprocess.check_output(['ffmpeg', '-v', 'error', '-i', str(file), '-f', 's16le', '-'])
    assert len(decoded) == metadata['frames'] * 4 and any(decoded)
    assert not metadata['partial'] and metadata['droppedFrames'] == 0, metadata
    return metadata


def measure(browser, url, args):
    page = browser.new_page(accept_downloads=True)
    page.add_init_script(HARNESS['ENGINE_PROBE'])
    page.add_init_script(path=ROOT / 'tests/performance/live-fixture.js')
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    cdp = browser.new_browser_cdp_session()
    page.goto(url)
    patch = page.evaluate('qaLongPatch()')
    data = json.dumps(patch, ensure_ascii=False, separators=(',', ':'), sort_keys=True).encode()
    page.locator('#patch-file-input').set_input_files({'name':'m7-orbital-grains.json',
        'mimeType':'application/json', 'buffer':data})
    expect(page.locator('#patch-name')).to_have_text(patch['name'])
    page.locator('#audio-play').click()
    expect(page.locator('#audio-status-title')).to_have_text('재생 중')
    page.wait_for_function('qaEngine.measureOutput().rms > .0001')
    page.evaluate('qaObserve()')
    initial = page.evaluate('qaSnapshot()')
    baseline = process_sample(cdp)
    started = time.monotonic()
    report = {'state':'running', 'startedEpoch':time.time(), 'targetSeconds':args.seconds,
        'environment':{'os':platform.platform(), 'cpu':cpu_name(), 'logicalCpus':os.cpu_count(),
            'browser':browser.version, 'headed':args.headed,
            'device':'default Web Audio sink; physical device timing not observed',
            'tone':page.evaluate('Tone.version'), 'workletSha256':sha256((ROOT / 'js/audio/control-worklet.js').read_bytes()).hexdigest()},
        'patch':{'id':patch['id'], 'sha256SortedJson':sha256(data).hexdigest(), 'seed':patch['seed'],
            'nodes':len(patch['nodes']), 'voices':sum(node['moduleId'].startswith('osc-') for node in patch['nodes'])},
        'initial':initial, 'baselinePrivateBytes':baseline['memoryBytes'], 'samples':[]}

    def save():
        temporary = args.out.with_suffix('.tmp')
        temporary.write_text(json.dumps(report, indent=2, ensure_ascii=False) + '\n', encoding='utf-8')
        temporary.replace(args.out)

    save()
    print(f"RUNNING {args.seconds}s {browser.version} {initial['sampleRate']} Hz {args.out}", flush=True)
    last_process = baseline
    recording_started = edited = False
    try:
        while True:
            sample = page.evaluate('qaSnapshot()')
            elapsed = time.monotonic() - started
            estimate = process_sample(cdp)
            elapsed_interval = elapsed - (report['samples'][-1]['wallSeconds'] if report['samples'] else 0)
            cpu_delta = sum(seconds - last_process['cpu'].get(pid, seconds) for pid, seconds in estimate['cpu'].items())
            last_process = estimate
            sample.update(wallSeconds=round(elapsed, 3), privateBytes=estimate['memoryBytes'],
                cpuSecondsPerWallSecond=round(max(0, cpu_delta) / max(elapsed_interval, .001), 3))
            report['samples'].append(sample)
            save()
            assert not errors and not sample['monitorError'] and sample['state'] == 'running', (errors, sample)
            monitor = sample.get('monitor')
            if monitor:
                assert monitor['gaps'] == monitor['nonfiniteSamples'] == 0, monitor
                monitored = (monitor['end'] - monitor['start']) / sample['sampleRate']
                if elapsed >= args.seconds and monitored >= args.seconds:
                    break
            if not edited and elapsed >= args.seconds * .5:
                page.locator('[data-macro=space]').press('ArrowRight')
                assert page.evaluate('qaEngine.diagnostics().graphBuilds') == initial['graph']['graphBuilds']
                assert page.evaluate("FormantUI.getPatch().macros.find(m=>m.id==='space').value") != .55
                edited = True
            if not recording_started and elapsed >= args.seconds - 20:
                page.evaluate("qaEngine.startRecording({mode:'pcm', format:'pcm16'})")
                recording_started = True
            assert elapsed <= args.seconds + 90, sample
            upcoming = [args.seconds]
            if not edited:
                upcoming.append(args.seconds * .5)
            if not recording_started:
                upcoming.append(args.seconds - 20)
            page.wait_for_timeout(min(args.interval, max(1, min(upcoming) - elapsed)) * 1000)

        assert edited and recording_started
        assert monitor['peak'] > 1e-4 and monitor['longestSilentFrames'] < sample['sampleRate'] * .5, monitor
        with TemporaryDirectory() as folder:
            report['recording'] = decode_recording(page, Path(folder) / 'm7-live.wav')
        page.locator('#audio-stop').click()
        HARNESS['wait_stopped'](page)
        assert not errors, errors
        page.evaluate('qaEngine.dispose()')
        report['disposed'] = page.evaluate('qaEngine.diagnostics()')
        assert list(report['disposed'].values())[:-1] == [0] * 5, report['disposed']
        report['state'] = 'passed'
    except Exception as error:
        report.update(state='failed', error=repr(error))
        raise
    finally:
        save()
    print(f"PASS {elapsed:.2f}s wall, {monitored:.2f}s Worklet, {report['recording']['frames']} decoded PCM frames, 0 dropped", flush=True)


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('--seconds', type=int, default=3600)
    parser.add_argument('--interval', type=int, default=20)
    parser.add_argument('--headed', action='store_true')
    parser.add_argument('--out', type=Path, default=ROOT / '.wrangler/m7-live-result.json')
    args = parser.parse_args()
    if args.seconds < 10 or not 1 <= args.interval <= 60:
        parser.error('seconds must be at least 10; interval must be from 1 to 60')
    args.out.parent.mkdir(parents=True, exist_ok=True)
    handler = partial(HARNESS['QuietServer'], directory=ROOT)
    with ThreadingHTTPServer(('127.0.0.1', 0), handler) as server, sync_playwright() as playwright:
        worker = Thread(target=server.serve_forever, daemon=True)
        worker.start()
        try:
            with playwright.chromium.launch(channel='chrome', headless=not args.headed) as browser:
                measure(browser, f'http://127.0.0.1:{server.server_port}/', args)
        finally:
            server.shutdown()
            worker.join()


if __name__ == '__main__':
    main()
