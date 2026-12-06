"""Verify timeline placement and one-step history with Orbit in muted Edge."""
from argparse import ArgumentParser
from base64 import b64decode
from contextlib import contextmanager
from functools import partial
from hashlib import sha256
from pathlib import Path
from threading import Thread
import runpy

from playwright.sync_api import expect, sync_playwright


ROOT = Path(__file__).resolve().parents[2]
RECOVERY = runpy.run_path(str(ROOT / 'tests/integration/check-daw5-recovery.py'))
DAW2 = RECOVERY['DAW2']
snapshot = RECOVERY['snapshot']
BAR, BAR_COUNT, GRID = 1920, 24, 120
BAR_5, BAR_6, BAR_7 = 4 * BAR, 5 * BAR, 6 * BAR


def track(song, track_id):
    return next(track for track in song['tracks'] if track['id'] == track_id)


def clips(song, track_id):
    return {clip['id']: clip for clip in track(song, track_id)['clips']}


def timeline_clip(page, clip_id):
    return page.locator(f'[data-song-clip-id="{clip_id}"]')


def timeline_lane(page, track_id):
    return page.locator(f'[data-song-track-lane="{track_id}"]')


def undo_to(page, song):
    page.locator('#song-undo').click()
    assert snapshot(page) == song, 'One Undo must restore the entire previous arrangement.'


def wav_hashes(song):
    return {asset['id']: sha256(b64decode(asset['data'], validate=True)).hexdigest()
            for asset in song['assets'] if asset['mime'] == 'audio/wav'}


@contextmanager
def drag_clip(page, source, target_id, tick, *, copy=False):
    block = timeline_clip(page, source['id'])
    block.scroll_into_view_if_needed()
    box = block.bounding_box()
    lane = timeline_lane(page, target_id).bounding_box()
    assert box and lane
    x, y = box['x'] + box['width'] / 2, box['y'] + box['height'] / 2
    dx = lane['width'] * (tick - source['startTick']) / (BAR_COUNT * BAR)
    if copy:
        page.keyboard.down('Alt')
    page.mouse.move(x, y)
    page.mouse.down()
    try:
        page.mouse.move(x + dx, lane['y'] + lane['height'] / 2, steps=8)
        yield
    finally:
        page.mouse.up()
        if copy:
            page.keyboard.up('Alt')


def preview(page, target_id, tick, target_name, mode):
    lane = timeline_lane(page, target_id)
    ghost = lane.locator('#song-drop-preview')
    expect(ghost).to_be_visible()
    expect(ghost).to_have_attribute('data-track-id', target_id)
    expect(ghost).to_have_attribute('data-start-tick', str(tick))
    expect(ghost).to_have_attribute('data-mode', mode)
    expect(ghost).to_have_attribute('data-valid', 'true')
    status = page.locator('#song-drop-status')
    expect(status).to_contain_text(target_name)
    expect(status).to_contain_text('복사' if mode == 'copy' else '이동')
    assert str(tick) in status.inner_text().replace(',', '')
    lane_box, box = lane.bounding_box(), ghost.bounding_box()
    assert abs(box['x'] - (lane_box['x'] + lane_box['width'] * tick / (BAR_COUNT * BAR))) <= 1


def verify_relocation(page, baseline, source, from_id, to_id, tick, *, copy=False):
    target_name = track(baseline, to_id)['name']
    with drag_clip(page, source, to_id, tick, copy=copy):
        preview(page, to_id, tick, target_name, 'copy' if copy else 'move')
        if copy:
            page.keyboard.up('Alt')
            preview(page, to_id, tick, target_name, 'move')
            page.keyboard.down('Alt')
            preview(page, to_id, tick, target_name, 'copy')
        assert snapshot(page) == baseline, 'Pointer movement must not commit the placement.'

    placed = snapshot(page)
    source_before = clips(baseline, from_id)
    target_before = clips(baseline, to_id)
    target_after = clips(placed, to_id)
    result_ids = target_after.keys() - target_before.keys()
    assert len(result_ids) == 1, result_ids
    result_id, = result_ids
    assert target_after == {**target_before, result_id: {**source, 'id': result_id, 'startTick': tick}}
    if copy:
        assert result_id != source['id'] and clips(placed, from_id) == source_before
    else:
        assert result_id == source['id']
        del source_before[result_id]
        assert clips(placed, from_id) == source_before
    target_clip = timeline_lane(page, to_id).locator(f'[data-song-clip-id="{result_id}"]')
    expect(target_clip).to_have_attribute('aria-pressed', 'true')
    expect(target_clip).to_be_focused()
    expect(page.locator('#song-drop-preview')).to_be_hidden()
    assert wav_hashes(placed) == wav_hashes(baseline)
    undo_to(page, baseline)


def run(page, url, song_file):
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    RECOVERY['open_arrangement'](page, url)
    RECOVERY['load_song'](page, song_file)
    baseline = snapshot(page)
    assert baseline['name'] == 'Orbit of Afterglow' and baseline['bars'] == BAR_COUNT
    assert len(baseline['tracks']) == 4 and page.viewport_size['width'] == 1440
    audio_id = next(track['id'] for track in baseline['tracks'] if track['type'] == 'audio')
    lead = next(clip for clip in clips(baseline, 'lead').values() if clip['startTick'] == BAR_5)
    audio = min(clips(baseline, audio_id).values(), key=lambda clip: clip['startTick'])
    step_width = timeline_lane(page, 'lead').bounding_box()['width'] * GRID / (BAR_COUNT * BAR)

    verify_relocation(page, baseline, lead, 'lead', 'bass', BAR_6)
    print(f'PASS Glass lead {BAR_5} → Tidal bass {BAR_6}: preview, move and one Undo', flush=True)
    verify_relocation(page, baseline, lead, 'lead', 'bass', BAR_7, copy=True)
    print(f'PASS Alt-copy to Tidal bass {BAR_7}: live preview toggle, distinct ID, source preserved and one Undo', flush=True)

    lead_block = timeline_clip(page, lead['id'])
    lead_block.click()
    expect(lead_block).to_be_focused()
    page.keyboard.press('ArrowRight')
    right = snapshot(page)
    assert clips(right, 'lead')[lead['id']] == {**lead, 'startTick': BAR_5 + GRID}
    expect(lead_block).to_be_focused()
    page.keyboard.press('ArrowLeft')
    assert snapshot(page) == baseline
    expect(lead_block).to_be_focused()
    undo_to(page, right)
    undo_to(page, baseline)
    print(f'PASS one key per {GRID}-tick step in both directions at 1440 px ({step_width:.3f} CSS px/step)', flush=True)

    with drag_clip(page, lead, audio_id, BAR_5):
        rejected = timeline_lane(page, audio_id).locator('#song-drop-preview')
        expect(rejected).to_be_visible()
        expect(rejected).to_have_attribute('data-valid', 'false')
        assert snapshot(page) == baseline
    assert snapshot(page) == baseline
    expect(page.locator('#song-drop-preview')).to_be_hidden()
    expect(page.locator('#song-undo')).to_be_disabled()
    print('PASS incompatible rack → audio placement adds no history entry', flush=True)

    with drag_clip(page, lead, 'bass', BAR_6):
        preview(page, 'bass', BAR_6, track(baseline, 'bass')['name'], 'move')
        page.keyboard.press('Escape')
        expect(page.locator('#song-drop-preview')).to_be_hidden()
    assert snapshot(page) == baseline
    expect(page.locator('#song-undo')).to_be_disabled()
    print('PASS Escape cancels the drop without changing the song', flush=True)

    page.locator('#song-add-audio').click()
    with_destination = snapshot(page)
    existing = {track['id'] for track in baseline['tracks']}
    new_audio_id, = {track['id'] for track in with_destination['tracks']} - existing
    verify_relocation(page, with_destination, audio, audio_id, new_audio_id, audio['startTick'], copy=True)
    undo_to(page, baseline)
    hashes = wav_hashes(baseline)
    assert hashes and all(asset_id == digest for asset_id, digest in hashes.items())
    assert not errors, errors
    print('PASS audio → audio vertical copy shares the original WAV and Undo restores the project', hashes, flush=True)


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('--song', type=Path, default=RECOVERY['ORBIT'])
    parser.add_argument('--channel', default='msedge')
    parser.add_argument('--url', help='verify a deployed Worker instead of a loopback server')
    args = parser.parse_args()
    if not args.song.is_file():
        parser.error('Expected the local Orbit of Afterglow project.')
    before = sha256(args.song.read_bytes()).digest()
    with sync_playwright() as playwright, playwright.chromium.launch(
        channel=args.channel, headless=True, args=['--mute-audio'],
    ) as browser:
        page = browser.new_page(accept_downloads=True, viewport={'width': 1440, 'height': 1000})
        if args.url:
            run(page, args.url.rstrip('/') + '/', args.song)
        else:
            handler = partial(DAW2['AUDIO']['QuietServer'], directory=ROOT)
            with RECOVERY['RestartServer'](('127.0.0.1', 0), handler) as server:
                thread = Thread(target=server.serve_forever, daemon=True)
                thread.start()
                try:
                    run(page, f'http://localhost:{server.server_port}/', args.song)
                finally:
                    server.shutdown()
                    thread.join()
    assert sha256(args.song.read_bytes()).digest() == before, 'The source Orbit file must be preserved.'


if __name__ == '__main__':
    main()
