"""Verify the real browser monitor Worklet and independently read its true peaks."""
from argparse import ArgumentParser
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import re
import subprocess
from tempfile import TemporaryDirectory

from playwright.sync_api import sync_playwright


ROOT = Path(__file__).resolve().parents[2]
RENDER = """async (name) => {
  const rate = 48000, length = 48000;
  const context = new OfflineAudioContext(2,length,rate);
  await context.audioWorklet.addModule('js/audio/compressor-processor.js');
  const guard = new AudioWorkletNode(context,'formant-monitor-guard',{
    numberOfInputs:1, numberOfOutputs:1, outputChannelCount:[2], channelCount:2, channelCountMode:'explicit',
  });
  const source = context.createBufferSource();
  const audio = context.createBuffer(2,length,rate), channels = [audio.getChannelData(0),audio.getChannelData(1)];
  for (let frame=0; frame<length; frame++) {
    const carrier = Math.sin(frame * 2 * Math.PI * 1000 / rate);
    if (name === 'sine') channels[0][frame] = 4 * carrier;
    if (name === 'intersample') channels[0][frame] = frame % 4 < 2 ? 12 : -12;
    if (name === 'impulse') channels[0][frame] = frame === 24000 ? 24 : .2 * carrier;
    channels[1][frame] = -.5 * channels[0][frame];
  }
  source.buffer = audio;
  source.connect(guard).connect(context.destination);
  source.start();
  const output = await context.startRendering();
  let peak = 0, stereoError = 0;
  const left = output.getChannelData(0), right = output.getChannelData(1);
  for (let frame=0; frame<left.length; frame++) {
    if (!Number.isFinite(left[frame]) || !Number.isFinite(right[frame])) throw Error('Nonfinite PCM');
    peak = Math.max(peak,Math.abs(left[frame]),Math.abs(right[frame]));
    stereoError = Math.max(stereoError,Math.abs(right[frame]+.5*left[frame]));
  }
  if (name === 'sine') {
    for (let frame=1000; frame<left.length; frame++) {
      const expected = .6309573 * Math.sin((frame - 240) * 2 * Math.PI * 1000 / rate);
      if (Math.abs(left[frame] - expected) > 1e-5) throw Error('Sine crest changed shape');
    }
  }
  const file = await FormantWav.encode(output,rate,'pcm24');
  const link = document.createElement('a');
  link.href = URL.createObjectURL(file);
  link.download = name + '.wav';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href),1000);
  return {peak,stereoError};
}"""


class QuietServer(SimpleHTTPRequestHandler):
    def log_message(self, *_args):
        pass


def check(browser, url):
    page = browser.new_page(accept_downloads=True)
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.goto(url)
    with TemporaryDirectory() as folder:
        for fixture in ('sine','intersample','impulse'):
            with page.expect_download() as output:
                report = page.evaluate(RENDER, fixture)
            assert .6308 < report['peak'] < .6311 and report['stereoError'] < 1e-7, report
            file = Path(folder) / (fixture + '.wav')
            output.value.save_as(file)
            raw = subprocess.run(['ffmpeg','-nostdin','-hide_banner','-i',str(file),'-af',
                'ebur128=peak=true:framelog=verbose','-f','null','-'], capture_output=True, check=True).stderr.decode(errors='replace')
            value = float(re.search(r'Peak:\s+(-?\d+(?:\.\d+)?) dBFS',raw.rsplit('Summary:', 1)[-1])[1])
            assert value < 0, value
            print(f'{browser.version} {fixture}: {report["peak"]:.6f} sample peak, {value:.1f} dBTP', flush=True)
    assert not errors, errors
    page.close()


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('--browser',choices=('msedge','chrome','firefox'),default='msedge')
    parser.add_argument('--executable',type=Path)
    args = parser.parse_args()
    handler = partial(QuietServer,directory=ROOT)
    with ThreadingHTTPServer(('127.0.0.1',0),handler) as server, sync_playwright() as pw:
        thread = Thread(target=server.serve_forever,daemon=True)
        thread.start()
        options = {'executable_path':args.executable} if args.executable else {}
        try:
            if args.browser == 'firefox':
                options['firefox_user_prefs'] = {'media.volume_scale':'0.0','network.proxy.type':0}
                launch = pw.firefox.launch(headless=True, **options)
            else:
                launch = pw.chromium.launch(channel=args.browser,headless=True,args=['--mute-audio'], **options)
            with launch as browser:
                if args.browser != 'firefox':
                    flags = browser.new_browser_cdp_session().send('Browser.getBrowserCommandLine')['arguments']
                    assert '--mute-audio' in flags
                check(browser, f'http://127.0.0.1:{server.server_port}/')
        finally:
            server.shutdown()
            thread.join()


if __name__ == '__main__':
    main()
