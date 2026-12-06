"""Run four-bar retakes, quantization and waveform trimming on the actual Orbit project."""
from argparse import ArgumentParser
from array import array
from functools import partial
from hashlib import sha256
from http.server import ThreadingHTTPServer
from io import BytesIO
from pathlib import Path
from threading import Thread
import base64
import json
import runpy
import wave

from playwright.sync_api import expect, sync_playwright


ROOT = Path(__file__).resolve().parents[2]
RECOVERY = runpy.run_path(str(ROOT / 'tests/integration/check-daw5-recovery.py'))
DAW2 = RECOVERY['DAW2']
field = DAW2['set_field']
snapshot = RECOVERY['snapshot']
wait_saved = RECOVERY['wait_saved']
FIRST_BAR, LAST_BAR = 5, 8
START_TICK, LOOP_TICKS = 4 * 1920, 4 * 1920
PHASE = '#song-record-phase'
COUNT_IN = '#song-record-count-in'


WATCH_AUDIO = """() => {
    Object.defineProperty(window, 'FormantSongAudio', {
        configurable:true,
        set(api) {
            Object.defineProperty(window,'FormantSongAudio',{value:{
                ...api,
                create(options) {
                    const engine = api.create(options);
                    window.qaOrbitAudio ??= engine;
                    return engine;
                },
            }, configurable:true});
        },
    });
}"""


def select_track(page, track_id):
    page.locator(f'[data-song-track-id="{track_id}"]').click()


def select_clip(page, clip_id):
    page.locator(f'[data-song-clip-id="{clip_id}"]').click()


def set_loop(page):
    field(page, 'song-loop-start', FIRST_BAR)
    field(page, 'song-loop-end', LAST_BAR)
    page.locator('#song-loop-enabled').check()


def play_pass(page, source, kind, count_in=True):
    select_track(page, source)
    page.locator(COUNT_IN).set_checked(count_in)
    count = len(snapshot(page)['tracks'])
    button = '#song-record-notes' if kind == 'notes' else '#song-record-audio'
    page.locator(button).click()
    if count_in:
        expect(page.locator(PHASE)).to_have_attribute('data-phase', 'count-in', timeout=15000)
        page.wait_for_function(
            "qaOrbitAudio.position().state === 'count-in' && qaOrbitAudio.measureOutput().peak > .002",
            timeout=4000,
        )
        if kind == 'notes':
            page.keyboard.press('w')
    expect(page.locator(PHASE)).to_have_attribute('data-phase', 'recording', timeout=18000)
    if kind == 'notes':
        expect(page.locator('#song-record-keys')).to_be_visible()
        for key in ('a','s','g','e'):
            page.keyboard.press(key, delay=210)
    page.wait_for_function('count => FormantUI.getSong().tracks.length === count + 1', arg=count, timeout=25000)
    wait_saved(page)
    song = snapshot(page)
    take = song['tracks'][-1]
    assert len(take['clips']) == 1 and take['type'] == ('rack' if kind == 'notes' else 'audio'), take
    clip = take['clips'][0]
    assert (clip['startTick'], clip['lengthTicks']) == (START_TICK, LOOP_TICKS), clip
    if kind == 'notes':
        assert [note['pitch'] for note in clip['notes']] == [60,62,67,63], clip
    return take


def pcm_for(song, track):
    asset_id = track['clips'][0]['assetId']
    asset = next(asset for asset in song['assets'] if asset['id'] == asset_id)
    source = base64.b64decode(asset['data'],validate=True)
    assert sha256(source).hexdigest() == asset_id
    with wave.open(BytesIO(source),'rb') as handle:
        rate = handle.getframerate()
        frames = handle.getnframes()
        assert (handle.getnchannels(),handle.getsampwidth()) == (2,2)
        assert frames == round(32 * 60 / 84 * rate) - round(16 * 60 / 84 * rate)
        samples = array('h')
        samples.frombytes(handle.readframes(frames))
    return samples, rate, frames


def verify_retakes(page):
    set_loop(page)
    initial = snapshot(page)
    select_track(page,'lead')
    field(page,'song-loop-end',LAST_BAR - 1)
    page.locator('#song-record-notes').click()
    expect(page.locator('#song-status')).to_contain_text('4마디')
    assert snapshot(page) == initial
    field(page,'song-loop-end',LAST_BAR)
    page.locator(COUNT_IN).check()
    page.locator('#song-record-notes').click()
    expect(page.locator(PHASE)).to_have_attribute('data-phase','count-in',timeout=15000)
    page.locator('#song-stop').click()
    expect(page.locator(PHASE)).to_have_attribute('data-phase','idle')
    assert snapshot(page) == initial
    note_one = play_pass(page,'lead','notes')
    note_two = play_pass(page,'lead','notes',count_in=False)
    audio_one = play_pass(page,'bass','audio')
    audio_two = play_pass(page,'bass','audio',count_in=False)
    song = snapshot(page)
    for first,second in [(note_one,note_two),(audio_one,audio_two)]:
        previous = next(track for track in song['tracks'] if track['id'] == first['id'])
        latest = next(track for track in song['tracks'] if track['id'] == second['id'])
        assert previous['mix']['mute'] and not latest['mix']['mute']
        assert previous['clips'][0] == first['clips'][0]

    one, rate, frames = pcm_for(song,audio_one)
    two, second_rate, second_frames = pcm_for(song,audio_two)
    assert (rate,frames) == (second_rate,second_frames)
    assert max(map(abs,one)) > 100 and max(map(abs,two)) > 100
    difference = max(abs(a-b) for a,b in zip(one,two,strict=True))
    page.locator('#song-undo').click()
    previous = next(track for track in snapshot(page)['tracks'] if track['id'] == audio_one['id'])
    assert not previous['mix']['mute'] and len(snapshot(page)['tracks']) == len(song['tracks']) - 1
    page.locator('#song-redo').click()
    assert snapshot(page) == song
    print(f'PASS monitored count-in and two four-bar note & PCM passes; {frames} frames at {rate} Hz, '
          f'live retake max difference {difference} LSB', flush=True)
    return note_two['clips'][0]['id'], rate, frames, difference


def verify_isolated_click(page):
    page.evaluate("""([startTick,endTick]) => {
        const current = FormantUI.getSong();
        const source = current.tracks.find(track => track.id === 'lead');
        const song = {...current, assets:[], tracks:[{...source,clips:[]}]};
        window.qaClickTake = qaOrbitAudio.recordLoop(song,
            {startTick,endTick,trackId:source.id,kind:'audio',countIn:true});
        qaClickTake.catch(() => {});
    }""", [START_TICK, START_TICK + LOOP_TICKS])
    page.wait_for_function(
        "qaOrbitAudio.position().state === 'count-in' && qaOrbitAudio.measureOutput().peak > .002",
        timeout=15000,
    )
    recording = page.evaluate("""async () => {
        const {blob,startTick,lengthTicks} = await qaClickTake;
        const bytes = await blob.arrayBuffer();
        const pcm = new Int16Array(bytes,44);
        return {startTick,lengthTicks,frames:pcm.length/2,
            peak:pcm.reduce((max,sample) => Math.max(max,Math.abs(sample)),0)};
    }""")
    assert recording['startTick'] == START_TICK and recording['lengthTicks'] == LOOP_TICKS
    assert recording['frames'] > 0 and recording['peak'] == 0, recording
    print('PASS click audible on monitor while actual gated rack WAV is digital silence', json.dumps(recording), flush=True)


def verify_quantize(page, clip_id):
    select_clip(page,clip_id)
    original = snapshot(page)
    previous = next(clip for track in original['tracks'] for clip in track['clips'] if clip['id'] == clip_id)
    assert any(note['tick'] % 120 for note in previous['notes'])
    page.locator('#song-note-select-all').click()
    page.locator('#song-note-quantize').click()
    quantized = snapshot(page)
    adjusted = next(clip for track in quantized['tracks'] for clip in track['clips'] if clip['id'] == clip_id)
    assert len(adjusted['notes']) == 4 and all(note['tick'] % 120 == 0 for note in adjusted['notes'])
    assert {note['pitch']:note['velocity'] for note in previous['notes']} == {
        note['pitch']:note['velocity'] for note in adjusted['notes']
    }
    page.locator('#song-undo').click()
    assert snapshot(page) == original
    page.locator('#song-redo').click()
    assert snapshot(page) == quantized
    print('PASS one action quantized four performed notes to 120-tick grid; Undo restored raw timing', flush=True)


def verify_rename(page, clip_id):
    page.locator('#song-loop-enabled').uncheck()
    select_clip(page,clip_id)
    DAW2['go_to_bar'](page,7)
    page.locator('#song-play').click()
    expect(page.locator('#song-pause')).to_be_enabled(timeout=15000)
    before = page.evaluate('qaOrbitAudio.position().tick')
    field(page,'song-clip-name','Recovered reflections')
    page.locator('#song-apply-clip').click()
    page.wait_for_function("before => qaOrbitAudio.position().state === 'playing' && qaOrbitAudio.position().tick > before",
                           arg=before,timeout=5000)
    page.locator('#song-stop').click()
    print('PASS renaming an audio clip keeps audible transport running', flush=True)


def verify_trim(page):
    initial = snapshot(page)
    track = next(t for t in initial['tracks'] if t['type'] == 'audio')
    clip = track['clips'][0]
    verify_rename(page,clip['id'])
    original = snapshot(page)
    select_clip(page,clip['id'])
    waveform = page.locator('#song-trim-waveform')
    expect(waveform).to_be_visible()
    expect(waveform).to_have_attribute('data-state','ready',timeout=15000)
    first, last = 240, clip['lengthTicks'] - 240
    waveform.scroll_into_view_if_needed()
    box = waveform.bounding_box()
    y = box['y'] + box['height'] / 2
    page.mouse.move(box['x'] + 2,y)
    page.mouse.down()
    page.mouse.move(box['x'] + box['width'] * first / clip['lengthTicks'],y,steps=8)
    page.mouse.up()
    dragged = int(page.locator('#song-trim-start').input_value())
    assert abs(dragged - first) <= 8, dragged
    for selector, value in [('#song-trim-start', first),('#song-trim-end', last)]:
        page.locator(selector).fill(str(value))
    page.locator('#song-apply-trim').click()
    wait_saved(page)
    trimmed = snapshot(page)
    cropped = next(c for t in trimmed['tracks'] for c in t['clips'] if c['id'] == clip['id'])
    assert trimmed['assets'] == original['assets']
    assert (cropped['assetId'],cropped['startTick'],cropped['lengthTicks']) == (
        clip['assetId'],clip['startTick'] + first,last - first,
    ), cropped
    assert abs(cropped['offsetSeconds'] - (clip.get('offsetSeconds',0) + first / 480 * 60 / 84)) < 1e-8
    error = page.evaluate("""async ({original,trimmed,trackId,clipId}) => {
        const engine = FormantSongAudio.create(), sampleRate = 8000;
        const find = song => song.tracks.find(t => t.id === trackId).clips.find(c => c.id === clipId);
        const old = find(original), next = find(trimmed), clock = FormantSong.compile(original);
        const toFrame = tick => Math.round(clock.tickToSeconds(tick) * sampleRate);
        const start = toFrame(next.startTick) - toFrame(old.startTick);
        const end = toFrame(next.startTick + next.lengthTicks) - toFrame(old.startTick);
        const opts = {sampleRate,startTick:old.startTick,endTick:old.startTick+old.lengthTicks,output:{trackId}};
        try {
            const before = await engine.render(original,opts), after = await engine.render(trimmed,opts);
            let overlap = 0, removed = 0, peak = 0;
            for (let channel=0; channel<2; channel++) {
                const a = before.getChannelData(channel), b = after.getChannelData(channel);
                for (let i=0; i<a.length; i++) {
                    if (i<start || i>=end) removed = Math.max(removed,Math.abs(b[i]));
                    else {
                        overlap = Math.max(overlap,Math.abs(a[i]-b[i]));
                        peak = Math.max(peak,Math.abs(b[i]));
                    }
                }
            }
            return {overlap,removed,peak};
        } finally { await engine.dispose(); }
    }""", {'original':original,'trimmed':trimmed,'trackId':track['id'],'clipId':clip['id']})
    assert error['overlap'] < 4e-5 and error['removed'] < 1e-7 and error['peak'] > .001, error
    page.locator('#song-undo').click()
    assert snapshot(page) == original
    print('PASS non-destructive waveform trim with original WAV hash intact; PCM overlap', json.dumps(error), flush=True)


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('--song', type=Path, default=RECOVERY['ORBIT'])
    parser.add_argument('--channel', default='msedge')
    args = parser.parse_args()
    if not args.song.is_file():
        parser.error('Expected the local Orbit of Afterglow project.')
    handler = partial(DAW2['AUDIO']['QuietServer'],directory=ROOT)
    with ThreadingHTTPServer(('127.0.0.1',0),handler) as server, sync_playwright() as playwright:
        thread = Thread(target=server.serve_forever,daemon=True)
        thread.start()
        try:
            with playwright.chromium.launch(channel=args.channel,headless=True,args=['--mute-audio']) as browser:
                page = browser.new_page(accept_downloads=True,viewport={'width':1440,'height':1000})
                errors = []
                page.on('pageerror', lambda error: errors.append(str(error)))
                page.add_init_script(f'({WATCH_AUDIO})()')
                RECOVERY['open_arrangement'](page,f'http://localhost:{server.server_port}/')
                RECOVERY['load_song'](page,args.song)
                if page.evaluate("FormantSong.VERSION === '1.2.0'"):
                    note, _, _, _ = verify_retakes(page)
                else:
                    lead = next(track for track in snapshot(page)['tracks'] if track['id'] == 'lead')
                    note = next(clip['id'] for clip in lead['clips'] if clip['startTick'] == START_TICK)
                    select_clip(page,note)
                    page.locator('[data-song-note-index="0"]').click()
                    field(page,'song-note-start',17)
                    page.locator('#song-note-apply').click()
                verify_quantize(page,note)
                verify_trim(page)
                verify_isolated_click(page)
                assert not errors, errors
        finally:
            server.shutdown()
            thread.join()


if __name__ == '__main__':
    main()
