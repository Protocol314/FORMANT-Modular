"""Compare Orbit's context-aware arrangement WAVs and stem ZIP in muted Edge."""
from argparse import ArgumentParser
from array import array
from copy import deepcopy
from fractions import Fraction
from functools import partial
from hashlib import sha256
from http.server import ThreadingHTTPServer
from pathlib import Path
from struct import unpack_from
from threading import Thread
from zipfile import ZipFile
import json
import math
import runpy
import sys

from playwright.sync_api import expect, sync_playwright


ROOT = Path(__file__).resolve().parents[2]
RECOVERY = runpy.run_path(str(ROOT / 'tests/integration/check-daw5-recovery.py'))
DAW2 = RECOVERY['DAW2']
RATE, TICKS_PER_BAR, FIRST, LAST = 48000, 1920, 9, 16
TAIL_SECONDS, TAIL_FRAMES, TOLERANCE = 2.5, 120000, 1e-6
ROLES = {'master', 'track-01', 'track-02', 'track-03', 'track-04', 'return-a'}


def frame_after(bar):
    return round(Fraction(bar * 4 * 60 * RATE, 84))


START_FRAME, END_FRAME = frame_after(FIRST - 1), frame_after(LAST)
MUSIC_FRAMES = END_FRAME - START_FRAME


def float_pcm(wav, frames, start, end):
    assert wav[:4] == b'RIFF' and wav[8:12] == b'WAVE'
    assert unpack_from('<I', wav, 4)[0] + 8 == len(wav)
    chunks, offset = {}, 12
    while offset + 8 <= len(wav):
        key, size = unpack_from('<4sI', wav, offset)
        payload = offset + 8
        assert key not in chunks and payload + size <= len(wav)
        chunks[key] = memoryview(wav)[payload:payload + size]
        offset = payload + size + size % 2
    assert offset == len(wav)
    assert unpack_from('<HHIIHH', chunks[b'fmt ']) == (3, 2, RATE, RATE * 8, 8, 32)
    assert unpack_from('<I', chunks[b'fact'])[0] == frames
    assert len(chunks[b'data']) == frames * 8 and 0 <= start < end <= frames
    samples = array('f')
    samples.frombytes(chunks[b'data'][start * 8:end * 8])
    if sys.byteorder != 'little':
        samples.byteswap()
    assert all(map(math.isfinite, samples))
    return samples


def read_archive(path, prefix, frames, start, end):
    with ZipFile(path) as archive:
        names = archive.namelist()
        signals = {}
        for name in names:
            assert name.startswith(prefix + '-') and name.endswith('.wav'), names
            assert '/' not in name and '\\' not in name, name
            suffix = name[len(prefix) + 1:-4]
            role = suffix[:8] if suffix.startswith('track-') else suffix
            assert role not in signals, name
            signals[role] = float_pcm(archive.read(name), frames, start, end)
    assert signals.keys() == ROLES, names
    return signals


def export_zip(browser, url, song_file, errors, prefix, *, bars=None, tail=0, frames, start, end):
    page = browser.new_page(accept_downloads=True, viewport={'width':1440, 'height':1000})
    page.on('pageerror', lambda error: errors.append(str(error)))
    try:
        RECOVERY['open_arrangement'](page, url)
        RECOVERY['load_song'](page, song_file)
        page.locator('#song-export > summary').click()
        page.locator('#song-export-mode').select_option('stems')
        page.locator('#song-export-rate').select_option(str(RATE))
        page.locator('#song-export-format').select_option('float32')
        if bars:
            page.locator('#song-export-range').select_option('bars')
            DAW2['set_field'](page, 'song-export-first-bar', bars[0])
            DAW2['set_field'](page, 'song-export-last-bar', bars[1])
        else:
            page.locator('#song-export-range').select_option('song')
        DAW2['set_field'](page, 'song-export-tail', tail)
        fields = page.locator('#song-export-tracks input')
        expect(fields).to_have_count(4)
        for field in fields.all():
            field.check()
        page.locator('#song-export-start').click()
        button = page.locator('#song-export-zip')
        expect(button).to_be_visible(timeout=150000)
        expect(button).to_be_enabled()
        with page.expect_download() as download:
            button.click()
        file = download.value
        assert file.suggested_filename == f'{prefix}-stems.zip', file.suggested_filename
        return read_archive(file.path(), prefix, frames, start, end)
    finally:
        page.close()


def prefix_song(song):
    """Build a 1–16-bar reference with the fixture's original pre-cut material."""
    prefix = deepcopy(song)
    prefix['bars'] = LAST
    cut = LAST * TICKS_PER_BAR
    for track in prefix['tracks']:
        assert not track.get('takeGroups'), 'Expected the original Orbit fixture.'
        track['clips'] = [clip for clip in track['clips'] if clip['startTick'] < cut]
        assert all(clip['startTick'] + clip['lengthTicks'] <= cut for clip in track['clips'])
        for lane in track.get('automation', []):
            lane['points'] = [point for point in lane['points'] if point['tick'] < cut]
    return {'name':'Orbit-through-bar-16.song.json', 'mimeType':'application/json',
            'buffer':json.dumps(prefix).encode('utf-8')}


def preceding_audio_probe(browser, url, song, errors):
    # Leave only audio clips that already ended at the exported start frame.
    source = deepcopy(song)
    start = (FIRST - 1) * TICKS_PER_BAR
    source['tracks'] = [track for track in source['tracks'] if track['type'] == 'audio']
    for track in source['tracks']:
        track['clips'] = [clip for clip in track['clips'] if clip['startTick'] + clip['lengthTicks'] <= start]
    assert any(track['clips'] for track in source['tracks'])
    page = browser.new_page()
    page.on('pageerror', lambda error: errors.append(str(error)))
    try:
        RECOVERY['open_arrangement'](page, url)
        peaks = page.evaluate("""async ({song,sampleRate,startTick,endTick}) => {
            const engine = FormantSongAudio.create();
            try {
                const wet = await engine.render(song, {sampleRate,startTick,endTick,output:'returnA'});
                const dry = await engine.render(song, {sampleRate,startTick,endTick,output:{trackId:song.tracks[0].id}});
                const left = wet.getChannelData(0), right = wet.getChannelData(1);
                let wetPeak = 0, dryPeak = 0;
                for (let frame = 0; frame < sampleRate; frame++) {
                    wetPeak = Math.max(wetPeak,Math.abs(left[frame]),Math.abs(right[frame]));
                }
                for (let channel = 0; channel < dry.numberOfChannels; channel++) {
                    const samples = dry.getChannelData(channel);
                    for (let frame = 0; frame < samples.length; frame++) dryPeak = Math.max(dryPeak,Math.abs(samples[frame]));
                }
                return {firstFrame:Math.max(Math.abs(left[0]),Math.abs(right[0])),wetPeak,dryPeak};
            } finally { await engine.dispose(); }
        }""", {'song':source,'sampleRate':RATE,'startTick':start,'endTick':LAST * TICKS_PER_BAR})
    finally:
        page.close()
    assert peaks['firstFrame'] > TOLERANCE and peaks['wetPeak'] > TOLERANCE, peaks
    assert peaks['dryPeak'] <= TOLERANCE, peaks
    return peaks


def errors_by_role(reference, actual, start, end):
    return {role:max(abs(a - b) for a,b in zip(expected[start * 2:end * 2],
                actual[role][start * 2:end * 2], strict=True)) for role,expected in reference.items()}


def verify(browser, url, song_file):
    song = json.loads(song_file.read_text(encoding='utf-8'))
    assert song['name'] == 'Orbit of Afterglow' and song['bars'] == 24
    assert song['tempos'] == [{'tick':0,'bpm':84}] and song['meters'] == [{'bar':1,'numerator':4,'denominator':4}]
    assert song['mix']['returnA']['enabled'] and len(song['tracks']) == 4 and MUSIC_FRAMES == 1097143
    errors = []
    filename = 'Orbit-of-Afterglow'
    full = export_zip(browser, url, song_file, errors, filename,
                      frames=frame_after(song['bars']), start=START_FRAME, end=END_FRAME)
    print('PASS downloaded the 24-bar Float32 reference ZIP', flush=True)
    length = MUSIC_FRAMES + TAIL_FRAMES
    segment = export_zip(browser, url, song_file, errors, f'{filename}-bars-{FIRST}-{LAST}',
                         bars=(FIRST,LAST), tail=TAIL_SECONDS, frames=length, start=0, end=length)
    music = errors_by_role(full, segment, 0, MUSIC_FRAMES)
    assert max(music.values()) <= TOLERANCE, music
    print('PASS music-frame alignment against full-song master, dry stems, and return', json.dumps(music), flush=True)
    del full

    cutoff = export_zip(browser, url, prefix_song(song), errors, filename,
                        tail=TAIL_SECONDS, frames=END_FRAME + TAIL_FRAMES,
                        start=START_FRAME, end=END_FRAME + TAIL_FRAMES)
    tail = errors_by_role(cutoff, segment, MUSIC_FRAMES, length)
    assert max(tail.values()) <= TOLERANCE, tail
    tail_wet_peak = max(map(abs, segment['return-a'][MUSIC_FRAMES * 2:]))
    assert tail_wet_peak > TOLERANCE
    print('PASS 2.5s tail against the independent 1–16-bar cutoff reference', json.dumps(tail), flush=True)
    del cutoff

    master, first, second, third, fourth, wet = (segment[key] for key in
                                                ('master','track-01','track-02','track-03','track-04','return-a'))
    sum_error = max(abs(m - (a + b + c + d + r)) for m,a,b,c,d,r in
                    zip(master,first,second,third,fourth,wet,strict=True))
    wet_first = max(abs(wet[0]), abs(wet[1]))
    assert wet_first > TOLERANCE and sum_error <= TOLERANCE, (wet_first,sum_error)
    probe = preceding_audio_probe(browser, url, song, errors)
    assert not errors, errors
    print('PASS aligned stereo Float32 ZIP and first-frame carry', json.dumps({
        'sampleRate':RATE,'songStartFrame':START_FRAME,'musicFrames':MUSIC_FRAMES,'tailFrames':TAIL_FRAMES,
        'framesPerFile':length,'zipMembers':len(segment),'maxStemSumError':sum_error,
        'returnFirstFramePeak':wet_first,'returnTailPeak':tail_wet_peak,'precedingAudioOnly':probe,
    }), flush=True)


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('--song', type=Path, default=RECOVERY['ORBIT'])
    parser.add_argument('--channel', default='msedge')
    parser.add_argument('--url', help='verify a deployed Worker instead of a loopback server')
    args = parser.parse_args()
    if not args.song.is_file():
        parser.error('Expected the local Orbit of Afterglow project.')
    digest = sha256(args.song.read_bytes()).digest()
    with sync_playwright() as playwright, playwright.chromium.launch(
        channel=args.channel, headless=True, args=['--mute-audio'],
    ) as browser:
        if args.url:
            verify(browser, args.url.rstrip('/') + '/', args.song)
        else:
            handler = partial(DAW2['AUDIO']['QuietServer'], directory=ROOT)
            with ThreadingHTTPServer(('127.0.0.1',0), handler) as server:
                thread = Thread(target=server.serve_forever, daemon=True)
                thread.start()
                try:
                    verify(browser, f'http://localhost:{server.server_port}/', args.song)
                finally:
                    server.shutdown()
                    thread.join()
    assert sha256(args.song.read_bytes()).digest() == digest


if __name__ == '__main__':
    main()
