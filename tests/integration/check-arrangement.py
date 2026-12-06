"""Build, render and reopen a 32-bar song in a muted browser."""
from argparse import ArgumentParser
from array import array
from functools import partial
from hashlib import sha256
from http.server import ThreadingHTTPServer
from io import BytesIO
from math import pi, sin
from pathlib import Path
from threading import Thread
import json
import runpy
import wave

from playwright.sync_api import expect, sync_playwright


ROOT = Path(__file__).resolve().parents[2]
AUDIO = runpy.run_path(str(ROOT / 'tests/audio/check-browser.py'))


def audio_fixture():
    target = BytesIO()
    with wave.open(target, 'wb') as stream:
        stream.setparams((1, 2, 8000, 0, 'NONE', 'not compressed'))
        samples = array('h', (round(9000 * sin(2 * pi * 330 * i / 8000)) for i in range(8000)))
        stream.writeframes(samples.tobytes())
    return target.getvalue()


def set_field(page, element_id, value):
    field = page.locator('#' + element_id)
    field.fill(str(value))
    field.blur()


def go_to_bar(page, bar):
    page.get_by_role('button', name=f'{bar}마디로 이동', exact=True).click()
    expect(page.locator('#song-position')).to_have_text(f'{bar}.1')


def check_arrangement(browser, url):
    page = browser.new_page(accept_downloads=True, viewport={'width':1440, 'height':900})
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.goto(url)
    standalone = page.evaluate('FormantUI.getPatch()')
    page.locator('.primary-nav [data-view=arrangement]').click()
    set_field(page, 'song-name', '32마디 검증곡')
    expect(page.locator('#song-bars')).to_have_value('32')

    page.locator('#song-add-rack').click()
    page.locator('#song-add-note-clip').click()
    grid = page.locator('#song-piano-grid')
    grid.focus()
    grid.press('ArrowUp')
    grid.press('Enter')
    assert page.evaluate('FormantUI.getSong().tracks[0].clips[0].notes[0].pitch') == 61

    page.get_by_role('button', name='랙 편집', exact=True).click()
    expect(page.locator('#song-rack-return')).to_be_visible()
    page.locator('[data-drag-node="osc"]').click()
    inspector_value = page.locator('#param-osc-volume')
    inspector_value.fill('-9')
    inspector_value.blur()
    page.locator('#song-rack-return').click()
    expect(page.locator('#view-arrangement')).to_be_visible()
    assert page.evaluate('FormantUI.getPatch()') == standalone

    go_to_bar(page, 9)
    page.locator('#song-add-rack').click()
    page.locator('#song-add-note-clip').click()
    set_field(page, 'song-note-pitch', 48)
    set_field(page, 'song-note-start', 0)
    set_field(page, 'song-note-length', 480)
    set_field(page, 'song-note-velocity', .7)
    page.locator('#song-note-add').click()
    volume = page.evaluate("FormantUI.getSong().tracks.map(t=>t.patch.nodes.find(n=>n.id==='osc').params.volume)")
    assert volume == [-9, -18], volume

    page.get_by_text('템포와 박자', exact=True).click()
    set_field(page, 'song-map-bar', 17)
    set_field(page, 'song-tempo', 96)
    page.locator('#song-apply-tempo').click()
    set_field(page, 'song-meter-numerator', 3)
    page.locator('#song-apply-meter').click()
    go_to_bar(page, 17)
    page.locator('#song-add-audio').click()
    wave_bytes = audio_fixture()
    with page.expect_file_chooser() as chooser:
        page.locator('#song-add-audio-clip').click()
    chooser.value.set_files({'name':'330-hz.wav','mimeType':'audio/wav','buffer':wave_bytes})
    expect(page.locator('#song-status')).to_contain_text('오디오 원본')

    song = page.evaluate('FormantUI.getSong()')
    assert song['tempos'] == [{'tick':0,'bpm':120}, {'tick':30720,'bpm':96}]
    assert song['meters'] == [{'bar':1,'numerator':4,'denominator':4}, {'bar':17,'numerator':3,'denominator':4}]
    assert [track['clips'][0]['startTick'] for track in song['tracks']] == [0, 15360, 30720]
    assert song['assets'][0]['id'] == sha256(wave_bytes).hexdigest()

    with page.expect_download() as download:
        page.locator('#song-save').click()
    project_file = download.value.path()
    assert json.loads(Path(project_file).read_text(encoding='utf-8')) == song
    page.locator('#song-new').click()
    assert page.evaluate('FormantUI.getSong().tracks.length') == 0
    page.locator('#song-open-file').set_input_files(project_file)
    expect(page.locator('#song-name')).to_have_value(song['name'])
    assert page.evaluate('FormantUI.getSong()') == song
    expect(page.locator('[data-song-clip-id]')).to_have_count(3)

    corrupt = json.loads(json.dumps(song))
    corrupt['assets'][0]['id'] = '1' * 64
    corrupt['tracks'][2]['clips'][0]['assetId'] = '1' * 64
    page.locator('#song-open-file').set_input_files({
        'name':'corrupt.song.json', 'mimeType':'application/json', 'buffer':json.dumps(corrupt).encode(),
    })
    expect(page.locator('#song-status')).to_contain_text('해시')
    assert page.evaluate('FormantUI.getSong()') == song

    report = page.evaluate("""async () => {
      const song = FormantUI.getSong();
      const clock = FormantSong.compile(song);
      const engine = FormantSongAudio.create();
      try {
        const pcm = await engine.render(song, {sampleRate:8000});
        const samples = pcm.getChannelData(0);
        const rms = (at, span=.12) => {
          const window = samples.subarray(Math.round(at * pcm.sampleRate), Math.round((at + span) * pcm.sampleRate));
          return Math.sqrt(window.reduce((sum, sample) => sum + sample * sample, 0) / window.length);
        };
        return {frames:pcm.length,bars:clock.barStarts.length-1,duration:pcm.duration,
          firstRack:rms(.08),secondRack:rms(16.08),audio:rms(32.08),
          silent:[rms(8),rms(24),rms(40),rms(61.8)]};
      } finally { await engine.dispose(); }
    }""")
    assert (report['bars'], report['frames'], report['duration']) == (32, 496000, 62), report
    assert min(report['firstRack'], report['secondRack'], report['audio']) > .001, report
    assert max(report['silent']) < 1e-7, report

    go_to_bar(page, 1)
    page.locator('#song-loop-enabled').check()
    set_field(page, 'song-loop-end', 1)
    page.locator('#song-play').click()
    expect(page.locator('#song-pause')).to_be_enabled(timeout=15000)
    page.wait_for_function("document.querySelector('#song-position').value !== '1.1'")
    page.locator('#song-pause').click()
    expect(page.locator('#song-play')).to_be_enabled()
    paused = page.locator('#song-position').inner_text()
    expect(page.locator('#song-position')).to_have_text(paused)
    page.locator('#song-play').click()
    expect(page.locator('#song-pause')).to_be_enabled(timeout=15000)
    page.wait_for_function("document.querySelector('#song-position').textContent === '1.1'", timeout=4000)
    page.locator('#song-stop').click()
    expect(page.locator('#song-position')).to_have_text('1.1')
    assert not errors, errors
    print('PASS 32-bar arrangement, two independent rack edits, piano roll, embedded WAV, save/reload, tamper rejection and transport', flush=True)
    print(json.dumps(report), flush=True)
    page.close()


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('--channel', default='msedge')
    args = parser.parse_args()
    handler = partial(AUDIO['QuietServer'], directory=ROOT)
    with ThreadingHTTPServer(('127.0.0.1', 0), handler) as server, sync_playwright() as playwright:
        serving = Thread(target=server.serve_forever, daemon=True)
        serving.start()
        try:
            with playwright.chromium.launch(channel=args.channel, headless=True, args=['--mute-audio']) as browser:
                AUDIO['check_editor_offline'](browser)
                check_arrangement(browser, f'http://localhost:{server.server_port}/')
        finally:
            server.shutdown()
            serving.join()


if __name__ == '__main__':
    main()
