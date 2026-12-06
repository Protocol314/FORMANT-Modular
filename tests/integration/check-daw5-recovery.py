"""Verify song recovery and durable undo/redo using a dedicated, muted Edge profile."""
from argparse import ArgumentParser
from contextlib import contextmanager
from functools import partial
from hashlib import sha256
from http.server import ThreadingHTTPServer
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Thread
import base64
import json
import os
import runpy
import subprocess
import sys
import time

from playwright.sync_api import expect, sync_playwright


ROOT = Path(__file__).resolve().parents[2]
ORBIT = ROOT / 'exports/Orbit of Afterglow/Orbit-of-Afterglow.song.json'
DAW2 = runpy.run_path(str(ROOT / 'tests/integration/check-arrangement.py'))
RECOVERY = '#song-recovery-status'
UNDO = '#song-undo'
REDO = '#song-redo'


class RestartServer(ThreadingHTTPServer):
    def handle_error(self, request, address):
        if not isinstance(sys.exc_info()[1], (BrokenPipeError, ConnectionResetError)):
            super().handle_error(request, address)


@contextmanager
def muted_edge(playwright, executable, profile):
    port_file = profile / 'DevToolsActivePort'
    port_file.unlink(missing_ok=True)
    process = subprocess.Popen([
        str(executable), '--headless=new', '--mute-audio', '--disable-extensions',
        '--disable-background-mode', '--no-first-run', '--no-default-browser-check',
        f'--user-data-dir={profile}', '--remote-debugging-port=0', 'about:blank',
    ], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        deadline = time.monotonic() + 20
        while not port_file.exists():
            if process.poll() is not None or time.monotonic() > deadline:
                raise RuntimeError('Could not start the dedicated muted Edge process.')
            time.sleep(.05)
        port = int(port_file.read_text(encoding='utf-8').splitlines()[0])
        browser = playwright.chromium.connect_over_cdp(f'http://127.0.0.1:{port}')
        yield browser.contexts[0]
    finally:
        # End the test-owned browser without unload handlers or a graceful profile close.
        if process.poll() is None:
            process.kill()
        process.wait(timeout=10)


def open_arrangement(page, url):
    page.goto(url)
    page.locator('.primary-nav [data-view=arrangement]').click()
    expect(page.locator(RECOVERY)).not_to_have_attribute('data-state', 'loading', timeout=20000)


def snapshot(page):
    return page.evaluate('FormantUI.getSong()')


def wait_saved(page):
    expect(page.locator(RECOVERY)).to_have_attribute('data-state', 'saved', timeout=20000)


def load_song(page, song_path):
    page.locator('#song-open-file').set_input_files(song_path)
    expect(page.locator('#song-status')).to_contain_text('편곡을 불러왔습니다.', timeout=15000)
    wait_saved(page)


def record_takes(page):
    lead = next(track for track in snapshot(page)['tracks'] if track['name'] == 'Glass lead')
    page.locator(f'[data-song-track-id="{lead["id"]}"]').click()
    DAW2['go_to_bar'](page, 4)
    page.locator('#song-record-notes').click()
    expect(page.locator('#song-status')).to_contain_text('노트를 녹음 중', timeout=15000)
    page.keyboard.press('a', delay=330)
    page.locator('#song-record-notes').click()
    expect(page.locator('#song-status')).to_contain_text('1개 노트를 클립에 저장')
    take = next(clip for clip in snapshot(page)['tracks'][2]['clips'] if clip['startTick'] == 5760)
    assert len(take['notes']) == 1 and take['notes'][0]['pitch'] == 60, take
    wait_saved(page)

    DAW2['go_to_bar'](page, 5)
    page.locator('#song-play').click()
    capture = page.locator('#song-record-audio')
    expect(capture).to_be_enabled(timeout=15000)
    capture.click()
    expect(page.locator('#song-status')).to_contain_text('오디오를 녹음 중', timeout=15000)
    page.wait_for_function("""() => {
        const [bar,beat] = document.querySelector('#song-position').textContent.split('.').map(Number);
        return bar > 5 || (bar === 5 && beat >= 3);
    }""", timeout=8000)
    capture.click()
    expect(page.locator('#song-status')).to_contain_text('랙 PCM을 오디오 클립에 저장했습니다.', timeout=20000)
    wait_saved(page)
    return take


def set_master(page, value):
    details = page.locator('#song-mixer')
    if details.get_attribute('open') is None:
        details.locator('summary').click()
    DAW2['set_field'](page, 'song-mix-master-db', value)


def verify_sources(song):
    assert song['assets'], 'Expected recorded WAVs inside the song.'
    for asset in song['assets']:
        payload = base64.b64decode(asset['data'], validate=True)
        assert payload[0:4] == b'RIFF' and payload[8:12] == b'WAVE'
        assert sha256(payload).hexdigest() == asset['id']


def render_original(page, track_id):
    return page.evaluate("""async trackId => {
        const engine = FormantSongAudio.create();
        try {
            const pcm = await engine.render(FormantUI.getSong(), {
                sampleRate: 8000, startTick: 4*1920, endTick: 8*1920, output: {trackId},
            });
            const channels = new Float32Array(pcm.length * pcm.numberOfChannels);
            for (let channel = 0; channel < pcm.numberOfChannels; channel++) {
                channels.set(pcm.getChannelData(channel), channel * pcm.length);
            }
            const digest = await crypto.subtle.digest('SHA-256', channels);
            const hash = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2,'0')).join('');
            const peak = channels.reduce((max,value) => Math.max(max,Math.abs(value)),0);
            return {hash,peak,frames:pcm.length};
        } finally {
            await engine.dispose();
        }
    }""", track_id)


def verify_stale_tab(context, primary, url):
    current = snapshot(primary)
    stale = context.new_page()
    open_arrangement(stale, url)
    assert snapshot(stale) == current
    first = current['mix']['masterDb'] - 1
    second = current['mix']['masterDb'] - 2
    set_master(primary, first)
    wait_saved(primary)
    set_master(stale, second)
    expect(stale.locator(RECOVERY)).to_have_attribute('data-state', 'error', timeout=15000)
    assert snapshot(stale)['mix']['masterDb'] == second
    expect(stale.locator('#song-save')).to_be_enabled()
    stale.reload()
    stale.locator('.primary-nav [data-view=arrangement]').click()
    expect(stale.locator(RECOVERY)).to_have_attribute('data-state', 'restored', timeout=20000)
    assert snapshot(stale)['mix']['masterDb'] == first
    print('PASS another tab cannot replace a newer recovery revision', flush=True)


def verify_corrupt_draft(context, primary, url, song_path, asset_id):
    damaged = primary.evaluate("""async assetId => {
        const request = indexedDB.open('formant-song-recovery', 1);
        const db = await new Promise((resolve,reject) => {
            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
        try {
            return await new Promise((resolve,reject) => {
                const tx = db.transaction('assets', 'readwrite');
                const assets = tx.objectStore('assets');
                const read = assets.get(assetId);
                let changed;
                read.onsuccess = () => {
                    const original = read.result;
                    changed = original.slice(0,96) + (original[96] === 'A' ? 'B' : 'A') + original.slice(97);
                    assets.put(changed,assetId);
                };
                tx.oncomplete = () => resolve(changed.slice(90,100));
                tx.onabort = () => reject(tx.error);
            });
        } finally { db.close(); }
    }""", asset_id)
    damaged_tab = context.new_page()
    open_arrangement(damaged_tab, url)
    expect(damaged_tab.locator(RECOVERY)).to_have_attribute('data-state', 'error')
    assert not snapshot(damaged_tab)['tracks']
    damaged_tab.locator('#song-open-file').set_input_files(song_path)
    expect(damaged_tab.locator('#song-status')).to_contain_text('편곡을 불러왔습니다.')
    with damaged_tab.expect_download() as download:
        damaged_tab.locator('#song-save').click()
    manual = json.loads(download.value.path().read_text(encoding='utf-8'))
    assert manual == snapshot(damaged_tab) and manual['tracks']
    unchanged = damaged_tab.evaluate("""assetId => new Promise((resolve,reject) => {
        const open = indexedDB.open('formant-song-recovery',1);
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
            const db = open.result;
            const tx = db.transaction('assets');
            const read = tx.objectStore('assets').get(assetId);
            tx.oncomplete = () => { db.close(); resolve(read.result.slice(90,100)); };
            tx.onabort = () => { db.close(); reject(tx.error); };
        };
    })""", asset_id)
    assert unchanged == damaged
    print('PASS altered recovery audio is rejected and retained; manual import and save remain available', flush=True)


def verify(playwright, executable, profile, url, song_path):
    errors = []

    def new_page(context):
        page = context.new_page()
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.on('dialog', lambda dialog: dialog.accept())
        open_arrangement(page, url)
        return page

    with muted_edge(playwright, executable, profile) as context:
        page = new_page(context)
        load_song(page, song_path)
        initial = snapshot(page)
        take = record_takes(page)
        set_master(page, 8.25)
        wait_saved(page)
        expected = snapshot(page)
        assert expected['mix']['masterDb'] == 8.25
        assert take in expected['tracks'][2]['clips'] and len(expected['assets']) == len(initial['assets']) + 1
        verify_sources(expected)
        original = next(track for track in expected['tracks'] if track['type'] == 'audio')
        pcm = render_original(page, original['id'])
        assert pcm['peak'] > .001, pcm

    with muted_edge(playwright, executable, profile) as context:
        page = new_page(context)
        expect(page.locator(RECOVERY)).to_have_attribute('data-state', 'restored')
        assert snapshot(page) == expected
        verify_sources(snapshot(page))
        assert render_original(page, original['id']) == pcm
        print(f'PASS forced restart restored the complete session and {len(expected["assets"])} WAV hashes', flush=True)

        page.locator(f'[data-song-track-id="{original["id"]}"]').click()
        page.get_by_role('button',name='트랙 삭제',exact=True).click()
        wait_saved(page)
        deleted = snapshot(page)
        assert original['id'] not in [track['id'] for track in deleted['tracks']]
        assert set(asset['id'] for asset in deleted['assets']) < set(asset['id'] for asset in expected['assets'])

    with muted_edge(playwright, executable, profile) as context:
        page = new_page(context)
        assert snapshot(page) == deleted
        page.locator(UNDO).click()
        wait_saved(page)
        recovered = snapshot(page)
        assert recovered == expected
        verify_sources(recovered)
        assert render_original(page, original['id']) == pcm

    with muted_edge(playwright, executable, profile) as context:
        page = new_page(context)
        assert snapshot(page) == expected
        page.locator(REDO).click()
        wait_saved(page)
        assert snapshot(page) == deleted
        # The focused history button may become disabled, so use the timeline as the keyboard scope.
        page.locator('#song-play').focus()
        page.keyboard.press('Control+z')
        wait_saved(page)
        assert snapshot(page) == expected
        page.locator('#song-play').focus()
        page.keyboard.press('Control+Shift+z')
        wait_saved(page)
        assert snapshot(page) == deleted
        page.locator(UNDO).click()
        wait_saved(page)
        assert snapshot(page) == expected
        set_master(page, 7.5)
        wait_saved(page)
        expect(page.locator(REDO)).to_be_disabled()
        print(f'PASS deletion and Undo survived restart; audio restored {pcm}; Redo and branching passed', flush=True)
        verify_stale_tab(context, page, url)
        verify_corrupt_draft(context, page, url, song_path, expected['assets'][0]['id'])
    assert not errors, errors


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('--song', type=Path, default=ORBIT)
    parser.add_argument('--edge', type=Path, default=Path(os.environ.get('ProgramFiles(x86)', 'C:/Program Files (x86)')) /
                        'Microsoft/Edge/Application/msedge.exe')
    args = parser.parse_args()
    if not args.song.is_file() or not args.edge.is_file():
        parser.error('Expected the local Orbit of Afterglow song and a Microsoft Edge executable.')
    handler = partial(DAW2['AUDIO']['QuietServer'], directory=ROOT)
    with RestartServer(('127.0.0.1', 0), handler) as server, sync_playwright() as playwright, TemporaryDirectory(
        prefix='formant-daw5-edge-',
    ) as profile:
        thread = Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            verify(playwright, args.edge, Path(profile), f'http://localhost:{server.server_port}/', args.song)
        finally:
            server.shutdown()
            thread.join()


if __name__ == '__main__':
    main()
