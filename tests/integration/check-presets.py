"""Run the factory patches through Studio, Web Audio and an independent WAV decoder."""

from argparse import ArgumentParser
from functools import partial
from hashlib import sha256
from http.server import ThreadingHTTPServer
from math import pi, sin
from pathlib import Path
from threading import Thread
import io
import json
import re
import runpy
import shutil
import struct
import subprocess
import wave

from playwright.sync_api import expect, sync_playwright


ROOT = Path(__file__).resolve().parents[2]
HELPERS = runpy.run_path(str(ROOT / 'tests/audio/check-browser.py'))


class PresetServer(ThreadingHTTPServer):
    # Allow concurrent requests for the deferred application scripts and Worklets.
    request_queue_size = 32


def fixture():
    rate, seconds = 16000, 12
    frames = bytearray(rate * seconds * 4)
    for frame in range(rate * seconds):
        time = frame / rate
        swell = .55 + .4 * sin(2 * pi * .17 * time)
        left = swell * (.35 * sin(2 * pi * 200 * time) + .18 * sin(2 * pi * 317 * time))
        right = swell * (.28 * sin(2 * pi * 293 * time) + .12 * sin(2 * pi * 439 * time))
        struct.pack_into('<hh', frames, frame * 4, round(left * 32767), round(right * 32767))
    output = io.BytesIO()
    with wave.open(output, 'wb') as out:
        out.setparams((2, 2, rate, 0, 'NONE', 'not compressed'))
        out.writeframes(frames)
    return output.getvalue()


def metrics(path, seconds, sample_rate):
    with wave.open(str(path), 'rb') as exported:
        assert (exported.getnchannels(), exported.getsampwidth(), exported.getframerate(),
                exported.getnframes()) == (2, 3, sample_rate, seconds * sample_rate)
        exported.setpos(exported.getnframes() - 1)
        assert exported.readframes(1) == bytes(6)
    report = subprocess.run([
        'ffmpeg', '-nostdin', '-hide_banner', '-i', str(path), '-af', 'ebur128=peak=true:framelog=verbose', '-f', 'null', '-'
    ], capture_output=True, check=True).stderr.decode(errors='replace')
    summary = report.rsplit('Summary:', 1)[-1]
    loudness = re.search(r'\bI:\s+(-?\d+(?:\.\d+)?) LUFS', summary)
    true_peak = re.search(r'\bPeak:\s+(-?\d+(?:\.\d+)?) dBFS', summary)
    assert loudness and true_peak, summary
    return {'lufs':float(loudness[1]), 'truePeakDbtp':float(true_peak[1])}


def save_patch(page):
    with page.expect_download() as download:
        page.locator('#export-patch').click()
    return download.value.path()


def check_presets(browser, url, wave_dir):
    page = browser.new_page(accept_downloads=True, viewport={'width':1440,'height':950}, reduced_motion='reduce')
    page.add_init_script(HELPERS['ENGINE_PROBE'])
    errors, external = [], []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.on('request', lambda req: external.append(req.url) if req.url.startswith(('http:', 'https:')) and not req.url.startswith(url) else None)
    page.goto(url, wait_until='domcontentloaded', timeout=90000)
    page.add_script_tag(url=url + 'tests/integration/preset-render.js')
    presets = page.evaluate('FORMANT_PRESETS.map(({id,name,genre,assetsRequired}) => ({id,name,genre,assetsRequired}))')
    assert len(presets) == 31 and len({preset['id'] for preset in presets}) == 31
    sample = fixture()
    digest = sha256(sample).hexdigest()
    rows = []
    for preset in presets:
        identifier = preset['id']
        page.locator('.primary-nav [data-view=library]').click()
        page.locator(f'.open-patch[data-load-preset={identifier}]').click()
        expect(page.locator('#patch-name')).to_have_text(preset['name'])
        expect(page.locator('#macro-controls input[data-macro]')).to_have_count(4)
        if preset['assetsRequired']:
            expect(page.locator('#audio-status-title')).to_have_text('샘플 파일 필요')
            expect(page.locator('#audio-play')).to_be_disabled()
            with page.expect_file_chooser() as chooser:
                page.locator('#sample-assets [data-asset-id]').get_by_role('button', name='샘플 연결').click()
            chooser.value.set_files({'name':'formant-m7-synthetic.wav','mimeType':'audio/wav','buffer':sample})
            expect(page.locator('#audio-play')).to_be_enabled(timeout=15000)
            assert page.evaluate('FormantUI.getPatch().assets[0].sha256') == digest
        else:
            expect(page.locator('#audio-play')).to_be_enabled()
        patch = page.evaluate('FormantUI.getPatch()')
        saved = save_patch(page)
        assert json.loads(saved.read_text(encoding='utf-8')) == patch
        probe = page.evaluate('patch => formantPresetProbe.probe(patch)', patch)
        page.locator('#new-patch').click()
        page.locator('#patch-file-input').set_input_files(saved)
        expect(page.locator('#patch-name')).to_have_text(preset['name'])
        restored = page.evaluate('FormantUI.getPatch()')
        assert restored == patch
        expect(page.locator('#audio-play')).to_be_enabled(timeout=15000)
        replay = page.evaluate('patch => formantPresetProbe.replay(patch)', restored)
        with page.expect_download() as download:
            page.evaluate('name => formantPresetProbe.download(name)', identifier)
        file = download.value.path()
        decoded = metrics(file, 14, 24000)
        if wave_dir:
            download.value.save_as(wave_dir / (identifier + '.wav'))
        row = {**preset, **probe, **replay, **decoded}
        rows.append(row)
        print(identifier, f"{row['lufs']:.1f} LUFS", f"{row['truePeakDbtp']:.1f} dBTP",
              'repeat', f"{row['replayDelta']:.3g}", 'macro change', f"{row['macroDelta']:.3g}", flush=True)

    page.locator('.primary-nav [data-view=library]').click()
    page.locator('#preset-search').fill('Quiet Architecture')
    expect(page.locator('.preset-card')).to_have_count(2)
    page.locator('.open-patch[data-load-preset=quiet-architecture]').click()
    for name in ('brightness', 'space'):
        page.locator(f'[data-macro={name}]').press('End')
        expect(page.locator(f'#macro-value-{name}')).to_have_text('100%')
    edited = page.evaluate('FormantUI.getPatch()')
    assert [macro['value'] for macro in edited['macros'][:2]] == [1, 1]
    page.locator('#audio-play').click()
    expect(page.locator('#audio-status-title')).to_have_text('재생 중')
    page.wait_for_function('qaEngine.measureOutput().rms > .0001')
    page.locator('#audio-stop').click()
    HELPERS['wait_stopped'](page)
    page.locator('#audio-export-open').click()
    page.locator('#wave-duration').fill('16')
    page.locator('#wave-tail').fill('2')
    page.locator('#wave-format').select_option('pcm24')
    page.locator('#wave-start').click()
    expect(page.locator('#wave-message')).to_contain_text('18.00초', timeout=30000)
    with page.expect_download() as download:
        page.locator('#audio-download').click()
    assert metrics(download.value.path(), 18, 48000)['truePeakDbtp'] < 0
    assert page.evaluate('FormantUI.getPatch()') == edited
    page.locator('#audio-export-close').click()
    page.evaluate('qaEngine.dispose()')
    assert not errors and not external, (errors, external)
    page.close()
    print('PASS Studio preset search, two keyboard macros, live playback/stop and independent WAV decode', flush=True)
    return rows


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('--browser', choices=('chrome','firefox'), default='chrome')
    parser.add_argument('--executable', type=Path)
    parser.add_argument('--report', type=Path, help='JSON report with per-preset metrics')
    parser.add_argument('--wav-dir', type=Path, help='retain the preset renders for listening review')
    args = parser.parse_args()
    if not shutil.which('ffmpeg'):
        raise RuntimeError('FFmpeg is required to decode each WAV and measure loudness')
    if args.wav_dir:
        args.wav_dir.mkdir(parents=True, exist_ok=True)
    handler = partial(HELPERS['QuietServer'], directory=ROOT)
    with PresetServer(('127.0.0.1', 0), handler) as server, sync_playwright() as playwright:
        thread = Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            browser_type = playwright.firefox if args.browser == 'firefox' else playwright.chromium
            options = {'executable_path':args.executable} if args.executable else {}
            if not options and args.browser == 'chrome':
                options['channel'] = 'chrome'
            if args.browser == 'firefox':
                options['firefox_user_prefs'] = {'network.proxy.type':0}  # This test connects only to its loopback server.
            with browser_type.launch(**options) as browser:
                label = args.browser + ' ' + browser.version
                print(label, flush=True)
                rows = check_presets(browser, f'http://localhost:{server.server_port}/', args.wav_dir)
        finally:
            server.shutdown()
            thread.join()
    if args.report:
        args.report.write_text(json.dumps({'browser':label,'presets':rows}, indent=2) + '\n', encoding='utf-8')
    failures = {row['id']:{
        'peak':row['peak'], 'dc':row['dc'], 'truePeakDbtp':row['truePeakDbtp'],
        'replayDelta':row['replayDelta'], 'macroDelta':row['macroDelta'], 'finalFrame':row['lastFrame'],
    } for row in rows if not 1e-5 < row['peak'] < 1 or row['dc'] > .01 or row['truePeakDbtp'] >= 0 or
                         row['replayDelta'] > 1e-6 or row['macroDelta'] < 1e-5 or row['lastFrame'] != 0}
    assert not failures, failures
    print(f'PASS {len(rows)} factory presets, JSON round trips, repeated PCM, {4 * len(rows)} macro contracts and decoded WAV files', flush=True)


if __name__ == '__main__':
    main()
