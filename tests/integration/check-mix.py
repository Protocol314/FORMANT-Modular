"""Verify mix routing, latency compensation and delivered WAVs in a muted browser."""
from argparse import ArgumentParser
from array import array
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import json
import runpy
import wave

from playwright.sync_api import expect, sync_playwright


ROOT = Path(__file__).resolve().parents[2]
DAW2 = runpy.run_path(str(ROOT / 'tests/integration/check-arrangement.py'))
RATE = 48000
ONSET = 300013
FRAMES = 360000


def fixture(page):
    return page.evaluate("""async () => {
      const sampleRate = 48000, model = FormantSong;
      async function impulse(name, offset) {
        const buffer = new AudioBuffer({numberOfChannels:2,length:2400,sampleRate});
        for (let channel = 0; channel < 2; channel++) buffer.getChannelData(channel)[13 + offset] = .25;
        const wav = await FormantWav.encode(buffer, sampleRate, 'pcm16');
        return model.assetFromFile(new File([wav],name,{type:'audio/wav'}));
      }
      const immediate = await impulse('immediate.wav', 0);
      const delayed = await impulse('declared-3ms.wav', 144);
      const song = {...model.create(), name:'DAW4 sample alignment',
        bars:2, tempos:[{tick:0,bpm:120},{tick:960,bpm:60}]};
      song.mix = {masterDb:-6,returnA:{enabled:true,gainDb:-9,decaySeconds:2}};
      song.assets = [immediate,delayed];
      song.tracks = [
        ['direct',immediate.id,{pan:-1,sendA:.6}],
        ['limiter',immediate.id,{limiter:true,pan:1}],
        ['declared',delayed.id,{latencyMs:3}],
      ].map(([id, assetId, mix]) => ({
        id,name:id,type:'audio',mix:{...model.createTrackMix(), ...mix},
        clips:[{id:id+'-clip',name:id,startTick:3480,lengthTicks:360,assetId}],
      }));
      return model.compile(song).song;
    }""")


def measure(page, song):
    report = page.evaluate("""async song => {
      const engine = FormantSongAudio.create();
      const settings = {sampleRate:48000,tailSeconds:.5};
      const onset = audio => {
        const left = audio.getChannelData(0), right = audio.getChannelData(1);
        return left.findIndex((sample,i) => Math.abs(sample) > .015 || Math.abs(right[i]) > .015);
      };
      const peak = (audio, channel = 0, from = 0) =>
        audio.getChannelData(channel).subarray(from).reduce((max,value) => Math.max(max,Math.abs(value)),0);
      try {
        const outputs = ['master','direct','limiter','declared','returnA'];
        const renders = [];
        for (const output of outputs) renders.push(await engine.render(song,{...settings,output}));
        const [master,direct,limiter,declared,returns] = renders;
        let nullError = 0;
        for (let channel=0; channel<2; channel++) {
          const [mix,a,b,c,wet] = renders.map(pcm => pcm.getChannelData(channel));
          for (let i=0;i<mix.length;i++) nullError = Math.max(nullError,Math.abs(mix[i] - a[i] - b[i] - c[i] - wet[i]));
        }
        const solo = FormantCore.clone(song);
        solo.tracks[1].mix.solo = true;
        const soloSource = await engine.render(solo,{...settings,output:'limiter'});
        const soloOther = await engine.render(solo,{...settings,output:'direct'});
        const soloReturn = await engine.render(solo,{...settings,output:'returnA'});
        solo.tracks[1].mix.mute = true;
        const muted = await engine.render(solo,{...settings,output:'master'});
        const seek = await engine.render(song,{...settings,startTick:3480});
        const latency = FormantSongAudio.latencyInfo(song,48000);
        return {frames:renders.map(pcm => pcm.length), starts:[direct,limiter,declared].map(onset), masterStart:onset(master),
          dry:[peak(direct),peak(limiter,1),peak(declared)], pannedOff:[peak(direct,1),peak(limiter)],
          wet:peak(returns),tail:peak(returns,0,336000),nullError,seekStart:onset(seek),
          solo:[peak(soloSource,1),peak(soloOther),peak(soloReturn),peak(muted)],
          latency:latency.tracks.map(t => [t.latencyFrames,t.compensationFrames])};
      } finally { await engine.dispose(); }
    }""", song)
    assert report['frames'] == [FRAMES] * 5, report
    assert report['masterStart'] == ONSET and report['starts'] == [ONSET] * 3, report
    assert report['seekStart'] == 13, report
    assert report['latency'] == [[0,240], [240,0], [144,96]], report
    assert min(report['dry']) > .05 and max(report['pannedOff']) < 1e-6, report
    assert report['wet'] > 1e-5 and report['tail'] > 1e-6, report
    assert report['nullError'] < 3e-6 and report['solo'][0] > .05 and max(report['solo'][1:]) < 1e-6, report
    return report


def wav_data(path):
    with wave.open(str(path), 'rb') as file:
        assert file.getparams()[:4] == (2, 2, RATE, FRAMES), file.getparams()
        samples = array('h')
        samples.frombytes(file.readframes(file.getnframes()))
    first = next((index // 2 for index, sample in enumerate(samples) if abs(sample) > 480), None)
    peak = max(abs(sample) for sample in samples)
    return first, peak


def verify_export(page, song):
    page.locator('.primary-nav [data-view=arrangement]').click()
    page.locator('#song-open-file').set_input_files({
        'name':'mix.song.json', 'mimeType':'application/json', 'buffer':json.dumps(song).encode(),
    })
    expect(page.locator('#song-name')).to_have_value(song['name'])
    mixer = page.locator('#song-mixer')
    if mixer.locator('summary').count() and mixer.get_attribute('open') is None:
        mixer.locator('summary').click()
    direct = page.locator('[data-song-mix-track="direct"]')
    expect(direct).to_be_visible()
    send = direct.locator('[data-song-mix-field="sendA"]')
    send.fill('0.4')
    send.blur()
    with page.expect_download() as download:
        page.locator('#song-save').click()
    contents = download.value.path().read_bytes()
    saved = json.loads(contents)
    assert saved['schemaVersion'] == page.evaluate('FormantSong.VERSION')
    assert saved['tracks'][0]['mix']['sendA'] == .4 and saved['tracks'][2]['mix']['latencyMs'] == 3
    assert saved['mix'] == song['mix']
    page.locator('#song-open-file').set_input_files({
        'name':'round-trip.song.json', 'mimeType':'application/json', 'buffer':contents,
    })
    expect(direct.locator('[data-song-mix-field="sendA"]')).to_have_value('0.4')

    export = page.locator('#song-export')
    if export.locator('summary').count() and export.get_attribute('open') is None:
        export.locator('summary').click()
    page.locator('#song-export-mode').select_option('stems')
    page.locator('#song-export-rate').select_option(str(RATE))
    page.locator('#song-export-format').select_option('pcm16')
    page.locator('#song-export-tail').fill('0.5')
    page.locator('#song-export-start').click()

    output_ids = ['master','direct','limiter','declared','returnA']
    files = {}
    for output in output_ids:
        button = page.locator(f'[data-song-export-output="{output}"]')
        expect(button).to_be_visible(timeout=45000)
        with page.expect_download() as download:
            button.click()
        saved = download.value
        assert saved.suggested_filename.lower().endswith('.wav')
        files[output] = wav_data(saved.path())
    assert [files[output][0] for output in output_ids[:-1]] == [ONSET] * 4, files
    assert files['returnA'][1] > 2, files
    print('PASS downloaded master, three dry stems and return WAV share sample rate and length', json.dumps(files), flush=True)


def check(browser, url):
    page = browser.new_page(accept_downloads=True, viewport={'width':1440,'height':960})
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.goto(url)
    song = fixture(page)
    print('PASS PCM compensation, mix and return tail', json.dumps(measure(page, song)), flush=True)
    verify_export(page, song)
    assert not errors, errors
    page.close()


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('--channel', default='msedge')
    parser.add_argument('--firefox', action='store_true')
    parser.add_argument('--firefox-executable', type=Path)
    parser.add_argument('--url', help='verify a deployed Worker instead of a loopback server')
    args = parser.parse_args()
    with sync_playwright() as playwright:
        if args.firefox or args.firefox_executable:
            browser = playwright.firefox.launch(headless=True, executable_path=args.firefox_executable,
                firefox_user_prefs={'media.volume_scale':'0.0'})
        else:
            browser = playwright.chromium.launch(channel=args.channel, headless=True, args=['--mute-audio'])
        with browser:
            run(browser, args.url)


def run(browser, url):
    if url:
        check(browser, url.rstrip('/') + '/')
        return
    handler = partial(DAW2['AUDIO']['QuietServer'], directory=ROOT)
    with ThreadingHTTPServer(('127.0.0.1', 0), handler) as server:
        serving = Thread(target=server.serve_forever, daemon=True)
        serving.start()
        try:
            check(browser, f'http://localhost:{server.server_port}/')
        finally:
            server.shutdown()
            serving.join()


if __name__ == '__main__':
    main()
