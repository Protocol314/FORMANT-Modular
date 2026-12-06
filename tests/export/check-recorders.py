"""Verify actual Worker/AudioWorklet exports with the independent FFmpeg decoder."""
import argparse
from array import array
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
import math
from pathlib import Path
import shutil
import subprocess
from threading import Thread

from playwright.sync_api import sync_playwright


ROOT = Path(__file__).resolve().parents[2]
BOOT = """() => {
    const button = document.createElement('button');
    button.id = 'recording-test-start';
    button.textContent = 'Start export test';
    document.body.prepend(button);
    button.addEventListener('click', () => {
      const native = new AudioContext({sampleRate:48000});
      window.fixtureClock = () => native.currentTime;
      window.testRecorder = native.resume().then(() => {
        const bus = native.createGain();
        const stereo = native.createChannelMerger(2);
        const oscillators = [440,680].map((frequency, channel) => {
          const oscillator = native.createOscillator(), level = native.createGain();
          oscillator.frequency.value = frequency;
          level.gain.value = channel === 0 ? .35 : .13;
          oscillator.connect(level);
          level.connect(stereo, 0, channel);
          oscillator.start();
          return oscillator;
        });
        stereo.connect(bus);
        const recorder = FormantRecorder.attach(native, bus);
        window.endFixture = async () => {
          recorder.dispose();
          for (const oscillator of oscillators) oscillator.stop();
          await native.close();
        };
        return recorder;
      });
    }, {once:true});
    window.saveFixture = (blob, extension) => {
      const element = document.createElement('a');
      const href = URL.createObjectURL(blob);
      element.href = href;
      element.download = 'fixture.' + extension;
      element.click();
      setTimeout(() => URL.revokeObjectURL(href), 1000);
    };
}"""


class QuietHttp(SimpleHTTPRequestHandler):
    def log_message(self, _format, *_args):
        pass

    def do_GET(self):
        if self.path != '/recording-test':
            return super().do_GET()
        body = b'<!doctype html><meta charset="utf-8"><title>Formant recording fixture</title><body></body>'
        self.send_response(200)
        self.send_header('Content-Type', 'text/html; charset=utf-8')
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)


def probe(path):
    run = subprocess.run([
        'ffprobe', '-v', 'error', '-show_entries', 'stream=codec_name,sample_rate,channels,duration_ts',
        '-of', 'json', str(path)
    ], capture_output=True, check=True)
    return json.loads(run.stdout)['streams'][0]


def decode(path):
    run = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(path), '-f', 'f32le', '-'],
                         capture_output=True, check=True)
    output = array('f')
    output.frombytes(run.stdout)
    return output


def run(browser, url):
    page = browser.new_page(accept_downloads=True)
    page.set_default_timeout(10000)
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.goto(url + 'recording-test')
    for file in ('js/export/wav-encoder.js', 'js/export/recorder.js'):
        page.add_script_tag(url=url + file)
    page.evaluate(BOOT)
    page.locator('#recording-test-start').click()
    assert page.evaluate('(async () => (await window.testRecorder).status().state)()') == 'idle'

    exact = page.evaluate("""async () => {
      const rate = 48000, context = new OfflineAudioContext(1, 384, rate);
      await context.audioWorklet.addModule('./js/audio/pcm-tap.js');
      const node = new AudioWorkletNode(context, 'formant-pcm-tap', {numberOfInputs:1, numberOfOutputs:1,
        outputChannelCount:[1], channelCount:2, channelCountMode:'explicit',
        processorOptions:{maxFrames:300,chunkFrames:32}});
      const buffer = context.createBuffer(2, 384, rate);
      for (let i = 0; i < buffer.length; i++) {
        buffer.getChannelData(0)[i] = i / 1024;
        buffer.getChannelData(1)[i] = -i / 1024;
      }
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.connect(node);
      node.connect(context.destination);
      const capture = node.parameters.get('capture');
      capture.setValueAtTime(1, 127 / rate);
      capture.setValueAtTime(0, 257 / rate);
      const result = new Promise(resolve => {
        let first, last;
        node.port.onmessage = ({data}) => {
          if (data.kind === 'pcm') {
            first ??= [...data.samples.slice(0, 2)];
            last = [...data.samples.slice(data.frames * 2 - 2, data.frames * 2)];
          } else {
            node.port.close();
            resolve({first, last, ...data});
          }
        };
      });
      source.start(0);
      await context.startRendering();
      return result;
    }""")
    assert exact['startFrame'] == 127 and exact['frames'] == 130 and exact['droppedFrames'] == 0, exact
    assert exact['first'] == [127 / 1024, -127 / 1024] and exact['last'] == [.25, -.25], exact
    print('PASS actual PCM Worklet interval [127, 257), 130 stereo frames', flush=True)

    for fmt, codec in [('pcm16', 'pcm_s16le'), ('pcm24', 'pcm_s24le'), ('float32', 'pcm_f32le')]:
        with page.expect_download() as download:
            page.evaluate("""async format => {
                const left = new Float32Array(1234).fill(.5), right = new Float32Array(left.length).fill(-.25);
                const blob = await FormantWav.encode([left, right], 48000, format);
                saveFixture(blob, 'wav');
            }""", fmt)
        data = decode(download.value.path())
        header = probe(download.value.path())
        assert header['codec_name'] == codec and header['sample_rate'] == '48000' and header['channels'] == 2, header
        assert len(data) == 1234 * 2 and data[1220:1224].tolist() == [.5, -.25, .5, -.25]

    unsupported = page.evaluate("""async () => {
        try { await (await testRecorder).start({mimeType:'audio/formant-unsupported'}); }
        catch (error) { return error.message; }
        return '';
    }""")
    assert '형식' in unsupported and page.evaluate('(async () => (await testRecorder).status().state)()') == 'idle'

    for mode in ('quick', 'pcm'):
        page.evaluate('async mode => (await testRecorder).start({mode,format:"pcm24"})', mode)
        deadline = page.evaluate('fixtureClock()') + .6
        page.wait_for_function('deadline => fixtureClock() >= deadline', arg=deadline)
        with page.expect_download() as download:
            result = page.evaluate("""async () => {
                const {blob, ...metadata} = await (await testRecorder).stop();
                saveFixture(blob, metadata.extension);
                return metadata;
            }""")
        data = decode(download.value.path())
        assert len(data) >= 48000 * 2 * .3, (mode, result, len(data))
        assert data and math.sqrt(sum(x * x for x in data[::2]) / (len(data) // 2)) > .15
        assert math.sqrt(sum(x * x for x in data[1::2]) / (len(data) // 2)) > .06
        header = probe(download.value.path())
        assert header['channels'] == 2 and not result['partial'], (header,result)
        if mode == 'pcm':
            assert result['mimeType'] == 'audio/wav' and result['droppedFrames'] == 0
            assert result['frames'] * 2 == len(data) and header['codec_name'] == 'pcm_s24le', (result, header)
        else:
            assert result['extension'] == {'audio/webm':'webm','audio/ogg':'ogg','audio/mp4':'m4a'}[result['mimeType'].split(';')[0]], result
        print(f'PASS actual {mode} capture {result}, codec {header["codec_name"]}', flush=True)

    cancelled = page.evaluate("""async () => {
      const controller = new AbortController();
      try {
        await FormantWav.encode([new Float32Array(100000)], 48000, 'pcm24',
          {signal:controller.signal, onProgress:value => { if (value > 0) controller.abort(); }});
      } catch (error) { return error.name; }
      return '';
    }""")
    assert cancelled == 'AbortError'
    page.evaluate('window.endFixture()')
    assert not errors, errors
    print('PASS independent WAV channel order and format, compressed MIME, PCM frame total and cancel', flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--browser', choices=['chrome','firefox'], default='chrome')
    parser.add_argument('--executable', type=Path)
    args = parser.parse_args()
    if not all(shutil.which(name) for name in ('ffmpeg', 'ffprobe')):
        raise RuntimeError('FFmpeg and ffprobe are both required')
    with ThreadingHTTPServer(('127.0.0.1', 0), partial(QuietHttp, directory=ROOT)) as server, sync_playwright() as p:
        server_thread = Thread(target=server.serve_forever, daemon=True)
        server_thread.start()
        try:
            launcher = p.firefox if args.browser == 'firefox' else p.chromium
            options = {'executable_path':str(args.executable)} if args.executable else {}
            if args.browser == 'chrome' and not options:
                options['channel'] = 'chrome'
            with launcher.launch(**options) as browser:
                print(args.browser, browser.version, flush=True)
                run(browser, f'http://127.0.0.1:{server.server_port}/')
        finally:
            server.shutdown()
            server_thread.join()


if __name__ == '__main__':
    main()
