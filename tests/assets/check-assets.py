"""Run browser asset-store checks with locally generated stereo WAV and MP3 fixtures."""
from argparse import ArgumentParser
from contextlib import suppress
from functools import partial
from hashlib import sha256
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from io import BytesIO
import math
from pathlib import Path
import shutil
import struct
import subprocess
import tempfile
from threading import Thread
import wave

from playwright.sync_api import Error, expect, sync_playwright


ROOT = Path(__file__).resolve().parents[2]


class QuietServer(SimpleHTTPRequestHandler):
    def log_message(self, *_args):
        pass


def wave_fixture(frequency):
    output = BytesIO()
    rate = 44100
    with wave.open(output, "wb") as writer:
        writer.setparams((2, 2, rate, 0, "NONE", "not compressed"))
        payload = bytearray()
        for frame in range(rate):
            left = round(12000 * math.sin(2 * math.pi * frequency * frame / rate))
            right = round(6000 * math.sin(2 * math.pi * 330 * frame / rate))
            payload.extend(struct.pack("<hh", left, right))
        writer.writeframes(payload)
    return output.getvalue()


MAKE_FILE = """async ({bytes, name, type, options}) => {
  const file = new File([Uint8Array.from(bytes)], name, {type});
  try { return {meta:await FormantAssets.ingest(file, options)}; }
  catch(error) { return {error:error.message}; }
}"""


def ingest(page, data, name, mime, options=None):
    return page.evaluate(MAKE_FILE, {"bytes": list(data), "name": name, "type": mime, "options": options or {}})


def check_asset_ui(page, url, data, digest):
    page.locator('body').evaluate("body => { const panel = document.createElement('section'); panel.id = 'sample-assets'; body.append(panel); }")
    page.add_script_tag(url=url + 'js/assets/asset-ui.js')
    page.evaluate("""() => {
      window.FormantCore = {clone: value => structuredClone(value)};
      window.assetPatch = {nodes:[{id:'sampler-one', moduleId:'sampler'}]};
      const controller = FormantAssetUI.attach({
        getPatch:() => assetPatch, commit:draft => { window.assetPatch = draft; return true; }, changed() {},
      });
      controller.render();
    }""")
    name = '<img src=x onerror=alert(1)>.wav'
    with page.expect_file_chooser() as upload:
        page.get_by_role('button', name='샘플 연결', exact=True).click()
    upload.value.set_files({'name':name, 'mimeType':'audio/wav', 'buffer':data})
    expect(page.locator('.asset-waveform')).to_be_visible()
    expect(page.locator('.asset-row h4')).to_have_text(name)
    assert page.locator('#sample-assets img').count() == 0
    assert page.evaluate('assetPatch.assets[0].sha256') == digest
    note = page.locator('[data-root-note="sampler-one"]')
    note.fill('66')
    assert note.input_value() == '66'
    expect(note).to_be_focused()
    note.press('Enter')
    assert page.evaluate('assetPatch.nodes[0].state.rootNote') == 66, page.locator('#sample-asset-status').text_content()
    page.once('dialog', lambda dialog: dialog.accept())
    page.get_by_role('button', name='보관 파일 삭제').click()
    expect(page.get_by_role('button', name='원본 재연결')).to_be_visible()
    assert page.evaluate('assetPatch.assets[0].sha256') == digest
    print('PASS browser asset UI preview, root note editing, safe filename and relink state', flush=True)


def run(browser, url):
    data = wave_fixture(220)
    digest = sha256(data).hexdigest()
    context = browser.new_context()
    fixture_url = url + '__asset_test__'
    context.route(fixture_url, lambda route: route.fulfill(status=200, content_type='text/html; charset=utf-8', body='<!doctype html>'))
    page = context.new_page()

    def open_store(tab):
        tab.goto(fixture_url)
        tab.add_script_tag(url=url + "js/assets/asset-store.js")

    try:
        open_store(page)
        source = {"license":"Synthesized QA fixture", "origin":"generated locally", "rootNote":67}
        result = ingest(page, data, "stereo.wav", "audio/mp3", source)
        assert "meta" in result, result
        metadata = result["meta"]
        assert metadata["sha256"] == metadata["storageKey"] == digest
        assert (metadata["sampleRate"], metadata["channels"], metadata["duration"], metadata["mimeType"]) == (44100, 2, 1, "audio/wav")
        assert all(metadata[key] == val for key, val in source.items())
        wave = page.evaluate("asset => FormantAssets.inspect(asset).waveform", metadata)
        assert len(wave) == 112 and max(hi for _, hi in wave) > .35
        assert page.evaluate("asset => FormantAssets.available(asset)", metadata)
        channels = page.evaluate("""async asset => {
          const {channels} = await FormantAssets.load(asset);
          return channels.map(channel => channel.reduce((peak, sample) => Math.max(peak, Math.abs(sample)), 0));
        }""", metadata)
        assert abs(channels[0] - 12000 / 32768) < .0001
        assert abs(channels[1] - 6000 / 32768) < .0001
        assert page.evaluate('async asset => (await FormantAssets.load(asset)).metadata.rootNote', {**metadata, 'rootNote':71}) == 71
        assert "SHA-256" in ingest(page, wave_fixture(221), "other.wav", "audio/wav", {"expectedHash":digest})["error"]
        invalid = ingest(page, b"not a sound file", "broken.wav", "audio/wav")
        assert "WAV, FLAC, MP3 또는 Ogg" in invalid["error"], invalid
        too_large = page.evaluate("""async () => {
          try { await FormantAssets.ingest({size:24*1024*1024 + 1}); }
          catch(error) { return error.message; }
        }""")
        assert "24 MiB" in too_large
        reopened = page
        open_store(reopened)
        assert not reopened.evaluate("asset => FormantAssets.available(asset)", metadata)
        assert reopened.evaluate("async asset => {await FormantAssets.hydrate([asset]); return FormantAssets.available(asset);}", metadata)
        assert reopened.evaluate("asset => FormantAssets.remove(asset)", metadata)
        assert reopened.evaluate("asset => FormantAssets.load(asset)", metadata) is None
        reopened.reload()
        reopened.add_script_tag(url=url + "js/assets/asset-store.js")
        assert reopened.evaluate("asset => FormantAssets.load(asset)", metadata) is None
        assert ingest(reopened, data, "stereo.wav", "audio/wav", {"expectedHash":digest})["meta"]["sha256"] == digest
        print(f"PASS {browser.version} decode, signature/budget validation, waveform, reload, deletion and hash-checked re-link", flush=True)
        check_asset_ui(reopened, url, data, digest)
        ffmpeg = shutil.which("ffmpeg")
        if not ffmpeg:
            print("SKIP compressed fixture, ffmpeg unavailable", flush=True)
            return
        for encoder, extension, mime_type in [("libmp3lame", "mp3", "audio/mpeg"), ("flac", "flac", "audio/flac"),
                                               ("libopus", "ogg", "audio/ogg")]:
            args = [ffmpeg, "-v", "error", "-f", "wav", "-i", "pipe:0", "-c:a", encoder]
            # An unseekable FLAC stream cannot write its total-samples count. Produce that fixture as a real file.
            if extension == "flac":
                with tempfile.TemporaryDirectory() as folder:
                    path = Path(folder) / "fixture.flac"
                    subprocess.run([*args, str(path)], input=data, check=True)
                    compressed = path.read_bytes()
            else:
                compressed = subprocess.run([*args, "-f", extension, "pipe:1"], input=data,
                                            stdout=subprocess.PIPE, check=True).stdout
            result = ingest(reopened, compressed, "stereo." + extension, mime_type)
            assert "meta" in result, (extension, result)
            actual = result["meta"]
            assert actual["sha256"] == sha256(compressed).hexdigest()
            assert (actual["channels"], actual["sampleRate"], actual["mimeType"]) == (2, 48000 if extension == "ogg" else 44100, mime_type)
            assert .95 <= actual["duration"] <= 1.1
            print(f"PASS compressed {extension}: {actual['sampleRate']} Hz · {actual['channels']}ch · {actual['duration']:.3f}s", flush=True)
    finally:
        with suppress(Error):
            context.close()


def main():
    parser = ArgumentParser()
    parser.add_argument("--browser", choices=("chrome", "firefox"), default="chrome")
    parser.add_argument("--executable", type=Path)
    args = parser.parse_args()
    handler = partial(QuietServer, directory=ROOT)
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server, sync_playwright() as playwright:
        worker = Thread(target=server.serve_forever, daemon=True)
        worker.start()
        try:
            launcher = playwright.firefox if args.browser == "firefox" else playwright.chromium
            options = {"executable_path": args.executable} if args.executable else {}
            if not options and args.browser == "chrome":
                options["channel"] = "chrome"
            with launcher.launch(**options) as browser:
                run(browser, f"http://127.0.0.1:{server.server_port}/")
        finally:
            server.shutdown()
            worker.join()


if __name__ == "__main__":
    main()
