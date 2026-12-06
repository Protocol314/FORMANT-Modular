"""Verify Orbit of Afterglow metering and bars 9–16 delivery with muted Edge."""
from argparse import ArgumentParser
from array import array
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from struct import unpack_from
from threading import Thread
from zipfile import ZipFile
import json
import math
import runpy
import sys
import wave

from playwright.sync_api import expect, sync_playwright


ROOT = Path(__file__).resolve().parents[2]
RECOVERY = runpy.run_path(str(ROOT / 'tests/integration/check-daw5-recovery.py'))
DAW2 = RECOVERY['DAW2']
field = DAW2['set_field']
SAMPLE_RATE = 48000
START_TICK, END_TICK = 8 * 1920, 16 * 1920
TAIL_SECONDS = 2.5
MUSIC_FRAMES = round(64 * 60 / 84 * SAMPLE_RATE) - round(32 * 60 / 84 * SAMPLE_RATE)
FRAMES = MUSIC_FRAMES + round(TAIL_SECONDS * SAMPLE_RATE)
WARNING = '#song-export-warning'
RESULT = '[data-song-export-output]'
START = '#song-export-start'


WATCH_DELIVERY = """() => {
    window.qaDeliveryEncodes = [];
    window.qaDeliveryRenders = [];
    Object.defineProperty(window, 'FormantWav', {configurable:true,set(api) {
        Object.defineProperty(window,'FormantWav',{configurable:true,value:{
            ...api,
            encode(pcm, rate, format, options) {
                qaDeliveryEncodes.push({rate,format,frames:pcm.length});
                return api.encode(pcm,rate,format,options);
            },
        }});
    }});
    Object.defineProperty(window, 'FormantSongAudio', {configurable:true,set(api) {
        Object.defineProperty(window,'FormantSongAudio',{configurable:true,value:{
            ...api,
            create(options) {
                const engine = api.create(options);
                window.qaDeliveryEngine ??= engine;
                return {...engine, render(song, settings) {
                    qaDeliveryRenders.push({...settings});
                    return engine.render(song,settings);
                }};
            },
        }});
    }});
}"""


def open_orbit(browser, url, song_path, errors, boosted=False):
    page = browser.new_page(accept_downloads=True,viewport={'width':1440,'height':1000})
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.add_init_script(f'({WATCH_DELIVERY})()')
    RECOVERY['open_arrangement'](page,url)
    if boosted:
        song = json.loads(song_path.read_text(encoding='utf8'))
        song['mix']['masterDb'] = 12
        for track in song['tracks']:
            track['mix']['gainDb'] = 12
        song_path = {'name':'Orbit-over-range.song.json','mimeType':'application/json',
                     'buffer':json.dumps(song).encode()}
    RECOVERY['load_song'](page,song_path)
    return page


def verify_meters(page):
    mixer = page.locator('#song-mixer')
    if mixer.get_attribute('open') is None:
        mixer.locator('summary').click()
    DAW2['go_to_bar'](page,9)
    page.locator('#song-play').click()
    expect(page.locator('#song-pause')).to_be_enabled(timeout=15000)
    sample = page.wait_for_function("""() => {
        const m = qaDeliveryEngine.measureMixer();
        return m?.master.over && m.master.peak > 1 && m.returnA.peak > .001 &&
            ['pad','bass','lead'].every(id => m.tracks.find(track => track.id === id)?.peak > .001)
            ? {meters:m,monitor:qaDeliveryEngine.measureOutput()} : false;
    }""", timeout=15000)
    measurement = sample.json_value()
    master = page.locator('#song-mix-master-meter')
    expect(master).to_have_attribute('data-over','true')
    expect(page.locator('#song-mix-return-meter')).to_be_visible()
    expect(page.locator('[data-song-mix-track="pad"] [data-song-mix-meter]')).to_be_visible()
    assert measurement['monitor']['peak'] <= .64, measurement
    mute = page.locator('[data-song-mix-track="pad"] [data-song-mix-field="mute"]')
    mute.click()
    page.wait_for_function("""() => {
        const m = qaDeliveryEngine.measureMixer();
        return m?.tracks.find(track => track.id === 'pad')?.peak < .00001 && m.master.peak > .001;
    }""",timeout=5000)
    mute.click()
    page.locator('#song-stop').click()
    expect(page.locator('#song-pause')).to_be_disabled()
    expect(master).to_have_attribute('data-over','false')
    expect(master).to_have_attribute('data-peak','0')
    print('PASS live channel, return and master meters from audio; pre-guard over and post-guard output',
          json.dumps(measurement),flush=True)


def set_range(page, format, stems):
    panel = page.locator('#song-export')
    if panel.get_attribute('open') is None:
        panel.locator('summary').click()
    page.locator('#song-export-mode').select_option('stems' if stems else 'master')
    page.locator('#song-export-range').select_option('bars')
    field(page,'song-export-first-bar',9)
    field(page,'song-export-last-bar',16)
    page.locator('#song-export-rate').select_option(str(SAMPLE_RATE))
    page.locator('#song-export-format').select_option(format)
    field(page,'song-export-tail',TAIL_SECONDS)


def assert_render_range(calls):
    assert all((item['startTick'],item['endTick'],item['sampleRate'],item['tailSeconds']) ==
               (START_TICK,END_TICK,SAMPLE_RATE,TAIL_SECONDS) for item in calls), calls


def verify_warning(page):
    set_range(page,'pcm16',False)
    page.locator(START).click()
    expect(page.locator(WARNING)).to_be_visible(timeout=40000)
    expect(page.locator('#song-export-continue')).to_be_enabled()
    expect(page.locator(RESULT)).to_have_count(0)
    assert page.evaluate('qaDeliveryEncodes.length') == 0
    calls = page.evaluate('qaDeliveryRenders')
    assert len(calls) == 1
    assert_render_range(calls)
    warning = page.locator(WARNING).inner_text()
    clipped = int(page.locator(WARNING).get_attribute('data-clipped-samples'))
    peak = float(page.locator(WARNING).get_attribute('data-peak'))
    assert clipped > 0 and peak > 1
    page.locator('#song-export-cancel').click()
    expect(page.locator(WARNING)).to_be_hidden()
    expect(page.locator(START)).to_be_enabled()
    expect(page.locator(RESULT)).to_have_count(0)
    assert page.evaluate('qaDeliveryEncodes.length') == 0
    page.locator(START).click()
    expect(page.locator(WARNING)).to_be_visible(timeout=40000)
    assert page.evaluate('qaDeliveryEncodes.length') == 0
    page.locator('#song-export-continue').click()
    master = page.locator('[data-song-export-output="master"]')
    expect(master).to_be_visible(timeout=40000)
    with page.expect_download() as download:
        master.click()
    with wave.open(str(download.value.path()),'rb') as wav:
        assert (wav.getnchannels(),wav.getsampwidth(),wav.getframerate(),wav.getnframes()) == (2,2,SAMPLE_RATE,FRAMES)
        samples = array('h')
        samples.frombytes(wav.readframes(FRAMES))
    if sys.byteorder != 'little':
        samples.byteswap()
    assert sum(value in (-32768,32767) for value in samples) >= clipped
    assert page.evaluate('qaDeliveryEncodes.length') == 1
    print('PASS over-range master warns before encoding; cancel yields no file, explicit continue makes PCM16',
          json.dumps({'warning':warning,'peak':peak,'clippedSamples':clipped},ensure_ascii=False),flush=True)


def read_float_wav(wav):
    assert wav[:4] == b'RIFF' and wav[8:12] == b'WAVE'
    assert unpack_from('<I',wav,4)[0] + 8 == len(wav)
    pieces = {}
    offset = 12
    while offset + 8 <= len(wav):
        code = wav[offset:offset + 4]
        size = unpack_from('<I',wav,offset + 4)[0]
        start = offset + 8
        assert start + size <= len(wav) and code not in pieces
        pieces[code] = memoryview(wav)[start:start + size]
        offset = start + size + size % 2
    assert offset == len(wav)
    assert unpack_from('<HHIIHH',pieces[b'fmt ']) == (3,2,SAMPLE_RATE,SAMPLE_RATE * 8,8,32)
    assert unpack_from('<I',pieces[b'fact'])[0] == FRAMES
    data = array('f')
    data.frombytes(pieces[b'data'])
    if sys.byteorder != 'little':
        data.byteswap()
    assert len(data) == 2 * FRAMES and all(math.isfinite(sample) for sample in data)
    return data


def verify_archive(page):
    track = next(track for track in RECOVERY['snapshot'](page)['tracks'] if track['type'] == 'audio')
    set_range(page,'float32',True)
    fields = page.locator('#song-export-tracks [data-export-track]')
    expect(fields).to_have_count(4)
    page.locator(f'#song-export-tracks [data-export-track="{track["id"]}"]').uncheck()
    page.locator(START).click()
    save = page.locator('#song-export-zip')
    expect(save).to_be_visible(timeout=120000)
    expect(save).to_be_enabled(timeout=30000)
    with page.expect_download() as download:
        save.click()
    file = download.value
    assert file.suggested_filename.endswith('.zip')
    with ZipFile(file.path()) as archive:
        entries = archive.namelist()
        assert len(entries) == 5 and archive.testzip() is None, entries
        assert all('/' not in name and '\\' not in name and '-bars-9-16-' in name and name.endswith('.wav')
                   for name in entries), entries
        roles = {key: next(name for name in entries if key in name) for key in (
            'master.wav','Horizon-pad','Tidal-bass','Glass-lead','return-a.wav',
        )}
        master,pad,bass,lead,wet = [read_float_wav(archive.read(name)) for name in roles.values()]
    calls = page.evaluate('qaDeliveryRenders')
    assert len(calls) == 5
    assert_render_range(calls)
    assert {item['output']['trackId'] if isinstance(item['output'],dict) else item['output'] for item in calls} == {
        'master','pad','bass','lead','returnA',
    }
    assert all(.001 < max(map(abs,signal)) < 1 for signal in (master,pad,bass,lead,wet))
    error = max(abs(m - (a + b + c + r)) for m,a,b,c,r in zip(master,pad,bass,lead,wet,strict=True))
    tail_peak = max(map(abs,wet[MUSIC_FRAMES*2:]))
    assert error <= 1e-6 and tail_peak > 1e-6, (error,tail_peak)
    print(f'PASS one ZIP with aligned 48 kHz Float32 master, selected dry stems and return; {FRAMES} frames',
          json.dumps({'maxSumError':error,'returnTailPeak':tail_peak,'members':entries},ensure_ascii=False),flush=True)


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('--song',type=Path,default=RECOVERY['ORBIT'])
    parser.add_argument('--channel',default='msedge')
    args = parser.parse_args()
    if not args.song.is_file():
        parser.error('Expected the local Orbit of Afterglow project.')
    handler = partial(DAW2['AUDIO']['QuietServer'],directory=ROOT)
    with ThreadingHTTPServer(('127.0.0.1',0),handler) as server, sync_playwright() as playwright:
        thread = Thread(target=server.serve_forever,daemon=True)
        thread.start()
        try:
            url = f'http://localhost:{server.server_port}/'
            with playwright.chromium.launch(channel=args.channel,headless=True,args=['--mute-audio']) as browser:
                errors = []
                stress = open_orbit(browser,url,args.song,errors,boosted=True)
                verify_meters(stress)
                verify_warning(stress)
                stress.close()
                clean = open_orbit(browser,url,args.song,errors)
                verify_archive(clean)
                assert not errors, errors
        finally:
            server.shutdown()
            thread.join()


if __name__ == '__main__':
    main()
