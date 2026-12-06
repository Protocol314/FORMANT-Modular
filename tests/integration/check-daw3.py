"""Verify DAW3 takes, fades and automation in a muted browser."""
from argparse import ArgumentParser
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import json
import runpy

from playwright.sync_api import expect, sync_playwright


ROOT = Path(__file__).resolve().parents[2]
DAW2 = runpy.run_path(str(ROOT / 'tests/integration/check-arrangement.py'))


def verify_audio(page):
    return page.evaluate("""async () => {
      const model = FormantSong, core = FormantCore;
      const engine = FormantSongAudio.create(), sampleRate = 8000;
      const compare = (actual, expected, tolerance = .001) => {
        if (Math.abs(actual - expected) > tolerance) throw new Error(actual + ' vs ' + expected);
      };
      const fixture = () => ({
        ...model.create(), bars:4,
        tempos:[{tick:0,bpm:120}, {tick:480,bpm:60}],
      });
      const rms = (samples, from, seconds = .08) => {
        const block = samples.slice(Math.round(from * sampleRate), Math.round((from + seconds) * sampleRate));
        return Math.sqrt(block.reduce((sum, value) => sum + value * value, 0) / block.length);
      };
      const difference = (a, b, offset = 0) => b.reduce((max, value, i) => Math.max(max, Math.abs(a[offset + i] - value)), 0);
      const render = async (song, options = {}) => (await engine.render(song, {sampleRate, endTick:1920, ...options})).getChannelData(0);

      try {
        const source = new AudioBuffer({numberOfChannels:2,length:4 * sampleRate,sampleRate});
        for (let c = 0; c < 2; c++) source.getChannelData(c).fill(.25);
        const wav = await FormantWav.encode(source, sampleRate, 'pcm16');
        const asset = await model.assetFromFile(new File([wav], 'fade-fixture.wav', {type:'audio/wav'}));
        const audio = fixture();
        audio.assets = [asset];
        const clip = {id:'audio-clip',name:'Faded',startTick:0,lengthTicks:1920,assetId:asset.id};
        audio.tracks = [{id:'audio',name:'Audio',type:'audio',clips:[clip]}];
        model.setClipFades(audio, 'audio', clip.id, 960, 480);

        const full = await render(audio);
        const read = seconds => full[Math.round(seconds * sampleRate)];
        const fade = [read(.25), read(.5), read(1), read(1.5), read(3)];
        [.0625,.125,.1875,.25,.125].forEach((expected,i) => compare(fade[i], expected));
        const midFadeCut = await render(audio, {endTick:721});
        const midFadeCutDelta = difference(full, midFadeCut);
        compare(midFadeCut.length, 8017, 0);
        compare(midFadeCutDelta, 0, .000001);
        const sought = await render(audio, {startTick:720});
        const seekDelta = difference(full, sought, sampleRate);
        compare(seekDelta, 0, .00004);
        model.splitClip(audio, 'audio', clip.id, 720, 'right');
        const splitDelta = difference(full, await render(audio));
        compare(splitDelta, 0, .00004);

        const rack = fixture();
        const sourceNode = core.createNode('osc-sine','osc'), output = core.createNode('output','out');
        Object.assign(sourceNode.params, {frequency:220,volume:-12});
        const patch = {...model.createRack('Automation fixture'),nodes:[sourceNode,output],connections:[
          {id:'route',from:{node:'osc',port:'out'},to:{node:'out',port:'in'},kind:'audio'},
        ]};
        rack.tracks = [{
          id:'rack',name:'Rack',type:'rack',patch,
          clips:[{id:'rack-clip',name:'Rack segment',startTick:0,lengthTicks:1920,notes:[]}],
          automation:[{nodeId:'out',paramId:'volume',points:[{tick:0,value:-24},{tick:960,value:-12}]}],
        }];
        const automated = await render(rack);
        const captured = await engine.captureRack(rack,{trackId:'rack',startTick:0,endTick:1920,sampleRate});
        compare(difference(automated, captured.getChannelData(0)), 0, .00004);
        const high = rms(automated, 1.85), low = rms(automated, 1.10);
        if (!(low > .001)) throw new Error('Missing rack PCM');
        const automationRatio = high / low;
        compare(automationRatio, Math.pow(10, 12/20), .06);
        const afterSeek = rms(await render(rack, {startTick:1100}), .16);
        compare(afterSeek, high, .0003);

        const generated = model.create();
        generated.tracks = [{id:'fractal', name:'Fractal Steps', type:'rack', clips:[],
          patch:FORMANT_PRESETS.find(preset => preset.id === 'fractal-steps').patch}];
        const printFractal = async () => (await engine.captureRack(generated, {
          trackId:'fractal',startTick:0,endTick:4 * 1920,sampleRate,
        })).getChannelData(0);
        const fractal = await printFractal();
        const fractalPeak = fractal.reduce((peak, sample) => Math.max(peak, Math.abs(sample)), 0);
        const fractalDelta = difference(fractal, await printFractal());
        if (!(fractalPeak > .00001)) throw new Error('Fractal Steps capture is silent');
        compare(fractalDelta, 0, .000001);
        return {fade, midFadeCutDelta, seekDelta, splitDelta, automationRatio, afterSeek,
            capturedFrames:captured.length,fractalPeak,fractalDelta};
      } finally { await engine.dispose(); }
    }""")


def verify_editing(page):
    page.locator('.primary-nav [data-view=arrangement]').click()
    page.locator('#song-add-rack').click()
    page.locator('#song-record-notes').click()
    pad = page.locator('[data-song-record-pitch="60"]').first
    expect(pad).to_be_visible(timeout=15000)
    box = pad.bounding_box()
    page.mouse.move(box['x'] + box['width'] / 2, box['y'] + box['height'] / 2)
    page.mouse.down()
    page.wait_for_function("""() => {
      const [bar, beat] = document.querySelector('#song-position').textContent.split('.').map(Number);
      return bar > 1 || beat >= 3;
    }""", timeout=7000)
    page.mouse.up()
    page.locator('#song-record-notes').click()
    page.wait_for_function('FormantUI.getSong().tracks[0].clips[0]?.notes.length === 1')
    take = page.evaluate('FormantUI.getSong().tracks[0].clips[0]')
    assert take['notes'][0]['pitch'] == 60 and take['notes'][0]['durationTicks'] > 0, take
    rack_id = page.evaluate('FormantUI.getSong().tracks[0].id')
    page.locator('#song-automation summary').click()
    page.locator('#song-automation-target').select_option('out:volume')
    DAW2['set_field'](page, 'song-automation-tick', 0)
    DAW2['set_field'](page, 'song-automation-value', -12)
    page.locator('#song-apply-automation').click()
    assert page.evaluate('FormantUI.getSong().tracks[0].automation[0].points') == [{'tick':0,'value':-12}]

    page.get_by_role('button', name='랙 편집', exact=True).click()
    page.locator('[data-drag-node="out"]').click()
    page.locator('#delete-node').click()
    page.locator('#song-rack-return').click()
    expect(page.locator('#view-studio')).to_be_visible()
    expect(page.locator('#toast')).to_contain_text('out.volume')
    page.locator('#undo').click()
    page.locator('#song-rack-return').click()
    expect(page.locator('#view-arrangement')).to_be_visible()
    assert page.evaluate('FormantUI.getSong().tracks[0].automation[0].points') == [{'tick':0,'value':-12}]

    DAW2['go_to_bar'](page, 1)
    page.locator('#song-play').click()
    live_capture = page.locator('#song-record-audio')
    expect(live_capture).to_be_enabled(timeout=15000)
    live_capture.click()
    expect(page.locator('#song-status')).to_contain_text('오디오를 녹음 중')
    page.wait_for_function("document.querySelector('#song-position').textContent !== '1.1'", timeout=5000)
    live_capture.click()
    page.wait_for_function('FormantUI.getSong().assets.length === 1', timeout=15000)

    page.locator(f'[data-song-track-id="{rack_id}"]').click()
    page.locator('#song-capture-rack').click()
    page.wait_for_function('FormantUI.getSong().assets.length === 2', timeout=15000)
    song = page.evaluate('FormantUI.getSong()')
    for peak in page.evaluate("""async () => {
      const ctx = new OfflineAudioContext(2, 128, 48000);
      return await Promise.all(FormantUI.getSong().assets.map(async asset => {
        const pcm = await ctx.decodeAudioData(await FormantSong.verifyAsset(asset));
        return pcm.getChannelData(0).reduce((peak, sample) => Math.max(peak, Math.abs(sample)), 0);
      }));
    }"""):
        assert peak > .001, peak
    audio = [track for track in song['tracks'] if track['type'] == 'audio'][-1]
    clip = audio['clips'][0]
    page.locator(f'[data-song-clip-id="{clip["id"]}"]').click()
    DAW2['set_field'](page, 'song-fade-in', 24)
    DAW2['set_field'](page, 'song-fade-out', 24)
    page.locator('#song-apply-fades').click()
    DAW2['set_field'](page, 'song-split-tick', clip['startTick'] + clip['lengthTicks'] // 2)
    page.locator('#song-split-clip').click()
    page.wait_for_function("id => FormantUI.getSong().tracks.find(t => t.id === id).clips.length === 2", arg=audio['id'])
    page.locator('#song-repeat-clip').click()
    page.wait_for_function("id => FormantUI.getSong().tracks.find(t => t.id === id).clips.length > 2", arg=audio['id'])

    with page.expect_download() as download:
        page.locator('#song-save').click()
    song = page.evaluate('FormantUI.getSong()')
    saved = download.value.path()
    assert json.loads(Path(saved).read_text(encoding='utf-8')) == song
    page.locator('#song-new').click()
    page.locator('#song-open-file').set_input_files(saved)
    expect(page.locator('#song-status')).to_contain_text('불러왔습니다')
    assert page.evaluate('FormantUI.getSong()') == song

    legacy = page.evaluate("""() => {
      const {mix, ...song} = FormantSong.create();
      return {...song,schemaVersion:'1.0.0',name:'DAW2 legacy'};
    }""")
    page.locator('#song-open-file').set_input_files({
        'name':'legacy.song.json','mimeType':'application/json','buffer':json.dumps(legacy).encode(),
    })
    expect(page.locator('#song-name')).to_have_value('DAW2 legacy')
    assert page.evaluate('FormantUI.getSong().schemaVersion === FormantSong.VERSION')


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('--channel', default='msedge')
    args = parser.parse_args()
    handler = partial(DAW2['AUDIO']['QuietServer'], directory=ROOT)
    with ThreadingHTTPServer(('127.0.0.1', 0), handler) as server, sync_playwright() as playwright:
        serving = Thread(target=server.serve_forever, daemon=True)
        serving.start()
        try:
            with playwright.chromium.launch(channel=args.channel, headless=True, args=['--mute-audio']) as browser:
                page = browser.new_page(accept_downloads=True, viewport={'width':1440,'height':900})
                errors = []
                page.on('pageerror', lambda error: errors.append(str(error)))
                page.goto(f'http://localhost:{server.server_port}/')
                print(json.dumps(verify_audio(page)), flush=True)
                verify_editing(page)
                assert not errors, errors
                print('PASS muted DAW3 note and PCM takes, rack bounce, automation editor, clip edits, round-trip and DAW2 migration', flush=True)
        finally:
            server.shutdown()
            serving.join()


if __name__ == '__main__':
    main()
