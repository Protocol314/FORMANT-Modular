"""Run M2 audio and control checks in an actual local Playwright browser."""
from argparse import ArgumentParser
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from tempfile import TemporaryDirectory
from array import array
import json
import base64
import re
import struct
import subprocess
import wave

from playwright.sync_api import expect, sync_playwright


ROOT = Path(__file__).resolve().parents[2]
ENGINE_PROBE = """
(() => {
  let current;
  Object.defineProperty(window, 'FormantAudio', {
    configurable: true,
    get: () => current,
    set(api) {
      current = {...api, createEngine(options) {
        const engine = api.createEngine(options);
        window.qaEngine = engine;
        return engine;
      }};
    }
  });
})();
"""


class QuietServer(SimpleHTTPRequestHandler):
    def log_message(self, *_args):
        pass


def open_preview(page, preset="m2-harmonic-drift"):
    page.locator(".primary-nav [data-view=library]").click()
    page.locator("[data-collection=audio]").click()
    expect(page.locator(".preset-card")).to_have_count(2)
    page.locator(f".open-patch[data-load-preset={preset}]").click()


def wait_signal(page, audible):
    condition = "qaEngine.measure().rms > 0.0001" if audible else "qaEngine.measure().rms < 1e-7"
    page.wait_for_function(condition, timeout=2500)


def wait_stopped(page):
    expect(page.locator("#audio-status-title")).to_have_text("정지됨")
    page.wait_for_function(
        "qaEngine.measure().rms < 1e-7 && qaEngine.diagnostics().graphs === 0", timeout=2500
    )


def check_editor_offline(browser):
    context = browser.new_context(offline=True, accept_downloads=True, viewport={"width": 390, "height": 844})
    page = context.new_page()
    requests = []
    errors = []
    page.on("request", lambda req: requests.append(req.url))
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto((ROOT / "index.html").as_uri())
    expect(page.locator(".preset-card")).to_have_count(31)
    expect(page.locator("#featured-listen")).to_be_hidden()
    page.locator("#featured-load").click()
    expect(page.locator("#patch-name")).to_have_text("Quiet Architecture")
    expect(page.locator("#audio-play")).to_be_disabled()
    expect(page.locator("#audio-status-title")).to_have_text("오프라인 패치 편집")
    with page.expect_download() as download:
        page.locator("#export-patch").click()
    saved = json.loads(Path(download.value.path()).read_text(encoding="utf-8"))
    assert saved["presetId"] == "quiet-architecture"
    page.locator('#new-patch').click()
    page.locator('#patch-file-input').set_input_files(download.value.path())
    expect(page.locator('#patch-name')).to_have_text('Quiet Architecture')
    assert page.evaluate('FormantUI.getPatch()') == saved
    assert all(url.startswith(("file:", "blob:", "data:")) for url in requests), requests
    assert not errors, errors
    context.close()
    print("PASS offline file entry, 31 factory presets, editor and JSON download", flush=True)


def check_live(browser, url):
    page = browser.new_page(viewport={"width": 1440, "height": 960}, reduced_motion="reduce")
    page.set_default_timeout(10000)
    page.add_init_script(ENGINE_PROBE)
    errors = []
    remote = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("request", lambda req: remote.append(req.url) if req.url.startswith(("http:", "https:")) and not req.url.startswith(url) else None)
    page.goto(url)
    assert page.evaluate("Tone.version") == "15.1.22"
    assert page.evaluate("FormantAudio.supportedModules().length") == 72
    assert page.evaluate("qaEngine.diagnostics().contexts") == 0
    expect(page.locator(".preset-card")).to_have_count(31)
    page.locator(".open-patch[data-load-preset=memory-fragments]").click()
    expect(page.locator("#audio-play")).to_be_disabled()
    expect(page.locator("#audio-status-title")).to_have_text("샘플 파일 필요")

    for preset in ("m2-harmonic-drift", "m2-low-ember"):
        open_preview(page, preset)
        page.locator("#audio-play").click()
        expect(page.locator("#audio-status-title")).to_have_text("재생 중")
        wait_signal(page, audible=True)
        assert page.evaluate("qaEngine.diagnostics().contexts") == 1
        page.locator("#audio-stop").click()
        wait_stopped(page)
    print("PASS real preset play and stop for both previews; unsupported preset blocked", flush=True)

    open_preview(page)
    page.locator("#audio-play").click()
    wait_signal(page, audible=True)
    page.wait_for_function("""() => {
      const modules = qaEngine.measure().modules;
      return modules.some(m => m.moduleId === 'scope' && m.reading.samples.some(x => Math.abs(x) > 0.001)) &&
        modules.some(m => m.moduleId === 'spectrum' && m.reading.bins.some(x => x > -90));
    }""", timeout=2500)
    builds = page.evaluate("qaEngine.diagnostics().graphBuilds")
    page.locator("[data-macro=level]").press("Home")
    assert page.evaluate("qaEngine.diagnostics().graphBuilds") == builds

    patch = page.evaluate("FormantUI.getPatch()")
    cable = next(edge for edge in patch["connections"] if edge["to"]["node"] == "main")
    page.locator(f"#cables [data-edge='{cable['id']}']").press("Delete")
    wait_signal(page, audible=False)
    for direction, endpoint in (("output", cable["from"]), ("input", cable["to"])):
        page.locator(f"[data-direction={direction}][data-port-node='{endpoint['node']}'][data-port='{endpoint['port']}']").press("Enter")
    wait_signal(page, audible=True)
    page.locator("#audio-panic").click()
    wait_stopped(page)
    print("PASS real observations, live parameter change without rebuild, cable removal/reconnect and panic", flush=True)

    page.locator("#audio-play").click()
    wait_signal(page, audible=True)
    swaps = page.evaluate("""async () => {
      const patch = FormantUI.getPatch();
      const revision = qaEngine.status().revision;
      const initial = qaEngine.diagnostics().graphBuilds;
      let maxGraphs = 0;
      for (let i = 1; i <= 100; i++) {
        const plan = FormantCore.compilePatch(patch, revision+i).plan;
        await qaEngine.loadPatch(plan);
        const d = qaEngine.diagnostics();
        if (d.contexts !== 1 || d.listeners !== 1 || d.graphs > 2) throw Error(JSON.stringify(d));
        maxGraphs = Math.max(maxGraphs, d.graphs);
      }
      return {built:qaEngine.diagnostics().graphBuilds - initial, maxGraphs};
    }""")
    assert swaps["built"] == 100, swaps
    page.wait_for_function("qaEngine.diagnostics().graphs === 1")
    page.locator("#audio-stop").click()
    wait_stopped(page)
    print(f"PASS 100 actual graph swaps {swaps}", flush=True)

    page.add_script_tag(url=url + "tests/audio/basic-render.js")
    print("PASS PCM", json.dumps(page.evaluate("runFormantPCMTests(qaEngine)"), ensure_ascii=False), flush=True)
    page.evaluate("qaEngine.dispose()")
    final = page.evaluate("qaEngine.diagnostics()")
    assert [final[key] for key in ("contexts", "listeners", "graphs", "adapters", "channelAdapters")] == [0] * 5, final
    assert not errors and not remote, (errors, remote)
    page.close()


def check_activation_error(browser, url):
    page = browser.new_page()
    page.add_init_script("""
      const NativeContext = window.AudioContext;
      window.AudioContext = class extends NativeContext {
        constructor() { throw new DOMException('AudioContext activation blocked in test', 'NotAllowedError'); }
      };
    """)
    page.goto(url)
    open_preview(page)
    page.locator("#audio-play").click()
    expect(page.locator("#audio-status-title")).to_have_text("오디오 오류")
    expect(page.locator("#audio-status-detail")).to_contain_text("blocked in test")
    page.close()
    print("PASS denied context startup is reported to the user", flush=True)


def check_modulation(browser, url):
    page = browser.new_page()
    page.set_default_timeout(7000)
    page.add_init_script(ENGINE_PROBE)
    errors = []
    remote = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("request", lambda req: remote.append(req.url) if req.url.startswith(("http:", "https:")) and not req.url.startswith(url) else None)
    page.goto(url)
    page.add_script_tag(url=url + "tests/dsp/worklet-timing.js")
    page.add_script_tag(url=url + "tests/audio/modulation-render.js")
    page.add_script_tag(url=url + "tests/audio/parameter-routing.js")
    print("PASS Worklet timing", json.dumps(page.evaluate("runFormantWorkletTiming()")), flush=True)
    print("PASS modulation PCM", json.dumps(page.evaluate("runFormantModulationRender(qaEngine)")), flush=True)
    print("PASS parameter bridges", json.dumps(page.evaluate("runFormantRoutingTests()")), flush=True)
    print("PASS Eurorack voltage routing", json.dumps(page.evaluate("runFormantVoltageRoutingTests(qaEngine)")), flush=True)

    page.locator(".open-patch[data-load-preset=below-the-surface]").click()
    expect(page.locator("#audio-play")).to_be_enabled()
    page.locator("#audio-play").click()
    expect(page.locator("#audio-status-title")).to_have_text("재생 중")
    wait_signal(page, audible=True)

    # A predictable square LFO gates a real oscillator while JS is deliberately busy.
    await_graph = """async () => {
      const core = FormantCore, patch = FormantUI.getPatch();
      patch.nodes = [
        ['source','osc-sine',{frequency:440,volume:-6}],
        ['lfo','lfo',{frequency:10,shape:'square',offset:.5,depth:.5}],
        ['amp','vca',{gain:.7}],
        ['trace','scope',{window:.5}],
        ['main','output',{volume:-6}]
      ].map(([id, moduleId, params]) => {
        const node = core.createNode(moduleId,id);
        Object.assign(node.params,params);
        return node;
      });
      patch.connections = [];
      patch.macros = [];
      for (const [from,to,port] of [['source','amp','in'],['lfo','amp','gain'],['amp','trace','in'],['amp','main','in']]) {
        const output = {node:from,port:'out'}, input = {node:to,port};
        const {valid,error,...contract} = core.connectionCheck(patch,output,input);
        if (!valid) throw Error(error);
        patch.connections.push({id:'e'+patch.connections.length,from:output,to:input,...contract});
      }
      const checked = core.compilePatch(patch,FormantUI.compile().plan.revision+1);
      if (!checked.valid) throw Error(checked.errors.join(' / '));
      await qaEngine.loadPatch(checked.plan);
    }"""
    page.evaluate(await_graph)
    page.wait_for_function("""qaEngine.measure().modules.some(
      item => item.moduleId === 'scope' && item.reading.samples.some(value => Math.abs(value) > .1)
    )""")
    observation = page.evaluate("""async () => {
      const context = Tone.getContext().rawContext;
      const before = context.currentTime;
      const deadline = performance.now()+250;
      while (performance.now() < deadline) {}
      await new Promise(resolve => setTimeout(resolve, 30));
      const scope = qaEngine.measure().modules.find(item => item.moduleId === 'scope').reading;
      const width = Math.round(scope.sampleRate * .01), windowCount = 16;
      const start = scope.samples.length - width * windowCount;
      let high=0, low=0;
      for (let i=0; i<windowCount; i++) {
        let energy=0;
        for (let frame=start+i*width; frame<start+(i+1)*width; frame++) energy += scope.samples[frame] ** 2;
        const rms = Math.sqrt(energy/width);
        if (rms>.1) high++;
        if (rms<.001) low++;
      }
      return {audioSeconds:context.currentTime-before, highWindows:high, silentWindows:low};
    }""")
    assert observation["audioSeconds"] >= .16 and observation["highWindows"] >= 2 and observation["silentWindows"] >= 2, observation
    print("PASS 250 ms main-thread stall", json.dumps(observation), flush=True)
    page.locator("#audio-stop").click()
    wait_stopped(page)
    page.evaluate("qaEngine.dispose()")
    assert not errors and not remote, (errors, remote)
    page.close()


def check_listening(browser, url):
    page = browser.new_page(viewport={"width": 390, "height": 844})
    page.add_init_script(ENGINE_PROBE)
    page.goto(url)
    expect(page.locator(".preset-card .playback-ready")).to_have_count(28)
    expect(page.locator('[data-preset-card="memory-fragments"] .preset-tags')).to_contain_text("샘플 필요")
    page.locator("#featured-listen").click()
    expect(page.locator("#patch-name")).to_have_text("Quiet Architecture")
    expect(page.locator("#audio-status-title")).to_have_text("재생 중")
    calibrated = page.evaluate("FORMANT_PRESETS.find(preset => preset.id === 'quiet-architecture').monitorGainDb ?? 18")
    expect(page.locator("#audio-monitor-value")).to_have_text(f"{calibrated:+g} dB")
    page.wait_for_function("qaEngine.measureOutput().rms >= .02", timeout=5500)
    expect(page.locator("#audio-level")).to_contain_text("dBFS")
    assert page.evaluate("document.documentElement.scrollWidth === innerWidth")
    patch = page.evaluate("FormantUI.getPatch()")
    builds = page.evaluate("qaEngine.diagnostics().graphBuilds")
    page.locator("#audio-monitor-gain").press("Home")
    expect(page.locator("#audio-monitor-value")).to_have_text("-36 dB")
    page.wait_for_function("qaEngine.measureOutput().peak < .001")
    page.locator("#audio-monitor-gain").press("End")
    page.wait_for_function("qaEngine.measureOutput().rms >= .02", timeout=5500)
    assert page.evaluate("qaEngine.diagnostics().graphBuilds") == builds
    assert page.evaluate("FormantUI.getPatch()") == patch
    page.locator("#audio-stop").click()
    wait_stopped(page)
    expect(page.locator("#audio-level")).to_have_text("신호 대기")

    peak = page.evaluate("""async () => {
      const patch = FormantUI.getPatch();
      patch.macros = [];
      const source = FormantCore.createNode('osc-sine', 'test-source');
      const out = FormantCore.createNode('output', 'test-output');
      source.params.volume = 0;
      out.params.volume = 0;
      patch.nodes = [source, out];
      patch.connections = [{id:'test-audio', kind:'audio', from:{node:source.id,port:'out'}, to:{node:out.id,port:'in'}}];
      const {plan, valid, errors} = FormantCore.compilePatch(patch, 1);
      if (!valid) throw Error(errors.join(' / '));
      await qaEngine.start(plan);
      await new Promise(resolve => setTimeout(resolve, 180));
      return qaEngine.measureOutput().peak;
    }""")
    assert .60 <= peak <= .632, peak
    page.evaluate("qaEngine.dispose()")
    page.close()
    print("PASS one-click playback, factory output level, gain control, output ceiling and narrow layout", flush=True)


def check_now_playing(browser, url):
    page = browser.new_page(viewport={'width':320, 'height':740})
    page.add_init_script(ENGINE_PROBE)
    page.goto(url)
    page.locator('#featured-listen').click()
    expect(page.locator('#audio-status-title')).to_have_text('재생 중')
    expect(page.locator('#now-playing')).to_be_hidden()
    graph = page.evaluate('() => qaEngine.diagnostics().graphBuilds')
    page.locator('.primary-nav [data-view=library]').click()
    expect(page.locator('#now-playing-name')).to_have_text('Quiet Architecture')
    expect(page.locator('#now-playing-status')).to_have_text('재생 중')
    assert page.evaluate('document.documentElement.scrollWidth === innerWidth')
    page.locator('#now-playing-pause').click()
    expect(page.locator('#now-playing-status')).to_have_text('일시 정지됨')
    page.locator('#now-playing-resume').click()
    expect(page.locator('#now-playing-status')).to_have_text('재생 중')
    assert page.evaluate('() => qaEngine.diagnostics().graphBuilds') == graph
    page.locator('#now-playing [data-view=studio]').click()
    expect(page.locator('#now-playing')).to_be_hidden()
    expect(page.locator('#patch-name')).to_be_focused()
    expect(page.locator('#audio-status-title')).to_have_text('재생 중')
    page.locator('.primary-nav [data-view=modules]').click()
    expect(page.locator('#now-playing-name')).to_have_text('Quiet Architecture')
    page.locator('#now-playing-stop').click()
    expect(page.locator('#now-playing')).to_be_hidden()
    page.locator('.primary-nav [data-view=studio]').click()
    wait_stopped(page)
    page.close()
    print('PASS global player keeps a single graph through navigation and pause/resume', flush=True)


def check_generative(browser, url):
    page = browser.new_page(viewport={"width": 1440, "height": 960})
    page.set_default_timeout(10000)
    page.add_init_script(ENGINE_PROBE)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(url)
    page.add_script_tag(url=url + "tests/audio/generative-render.js")
    report = page.evaluate("runFormantGenerativeRender(qaEngine)")
    print("PASS generative PCM", json.dumps(report), flush=True)

    def open_factory(preset):
        page.locator(".primary-nav [data-view=library]").click()
        page.locator("[data-collection=all]").click()
        page.locator(f".open-patch[data-load-preset={preset}]").click()

    open_factory("quiet-architecture")
    page.locator("#audio-play").click()
    expect(page.locator("#audio-status-title")).to_have_text("재생 중")
    wait_signal(page, audible=True)
    builds = page.evaluate("qaEngine.diagnostics().graphBuilds")
    tempo = page.locator("#patch-tempo")
    tempo.fill("96")
    tempo.press("Tab")
    assert page.evaluate("FormantUI.getPatch().bpm") == 96
    assert page.evaluate("FormantUI.getPatch().nodes.filter(n=>n.moduleId==='clock').every(n=>n.params.bpm===96)")
    expected = page.evaluate("""() => FormantUI.eventLog().events.some(
      event => event.type==='parameter' && event.name==='bpm' && event.value===96 && Number.isInteger(event.frame)
    )""")
    assert expected
    page.set_viewport_size({"width": 390, "height": 844})
    page.set_viewport_size({"width": 1440, "height": 960})
    assert page.evaluate("qaEngine.diagnostics().graphBuilds") == builds

    page.locator("#audio-pause").click()
    expect(page.locator("#audio-status-title")).to_have_text("일시 정지됨")
    paused_at = page.evaluate("Tone.getContext().rawContext.currentTime")
    page.wait_for_timeout(120)
    assert page.evaluate("Tone.getContext().rawContext.currentTime") == paused_at
    page.locator("#audio-play").click()
    expect(page.locator("#audio-status-title")).to_have_text("재생 중")
    page.wait_for_function("(previous) => Tone.getContext().rawContext.currentTime > previous", arg=paused_at)
    assert page.evaluate("qaEngine.diagnostics().graphBuilds") == builds
    page.locator("#audio-stop").click()
    wait_stopped(page)
    page.locator("#audio-play").click()
    wait_signal(page, audible=True)
    assert page.evaluate("FormantUI.eventLog().plan.bpm") == 96
    assert page.evaluate("FormantUI.eventLog().events.length") == 0
    page.locator("#audio-stop").click()
    wait_stopped(page)
    print("PASS tempo event log, resize without restart, sample-clock pause/resume, and stop/restart", flush=True)

    open_factory("airlock")
    expect(page.locator("#note-controls")).to_be_visible()
    expect(page.locator(".note-key")).to_have_count(13)
    page.locator("#audio-play").click()
    expect(page.locator("#audio-status-title")).to_have_text("재생 중")
    wait_signal(page, audible=True)
    page.locator("#patch-name").focus()
    page.keyboard.down("a")
    expect(page.locator(".note-key[data-note='60']")).to_have_attribute("aria-pressed", "true")
    page.keyboard.up("a")
    expect(page.locator(".note-key[data-note='60']")).to_have_attribute("aria-pressed", "false")
    page.locator(".note-key[data-note='64']").click()
    captured = page.evaluate("FormantUI.eventLog()")
    page.set_viewport_size({"width": 390, "height": 844})
    expect(page.locator(".note-key[data-note='64']")).to_be_visible()
    assert page.evaluate("FormantUI.eventLog()") == captured
    notes = [event for event in captured["events"] if event["type"] == "note"]
    assert [(event["pitch"], event["down"]) for event in notes] == [(60, True),(60, False),(64, True),(64, False)], notes
    assert all(isinstance(event["frame"], int) and event["frame"] >= 0 for event in notes)
    assert captured["plan"]["performance"]["trigger"]["timeSeconds"] == .1
    assert json.loads(json.dumps(captured)) == captured
    page.locator("#audio-stop").click()
    wait_stopped(page)
    page.evaluate("qaEngine.dispose()")
    assert not errors, errors
    page.close()
    print("PASS Note Input keyboard/pointer events and serialized frame log", flush=True)


def check_advanced(browser, url):
    page = browser.new_page(viewport={"width": 1440, "height": 960})
    page.add_init_script(ENGINE_PROBE)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(url)
    page.add_script_tag(url=url + "tests/audio/advanced-render.js")
    print("PASS advanced PCM", json.dumps(page.evaluate("runFormantAdvancedRender(qaEngine)")), flush=True)
    page.locator('.open-patch[data-load-preset=event-horizon]').click()
    page.locator('#audio-play').click()
    expect(page.locator('#audio-status-title')).to_have_text('재생 중')
    page.wait_for_function('qaEngine.measureOutput().rms > .0001', timeout=12000)
    page.locator('#audio-pause').click()
    expect(page.locator('#audio-status-title')).to_have_text('일시 정지됨')
    builds = page.evaluate('qaEngine.diagnostics().graphBuilds')
    page.locator('#audio-play').click()
    expect(page.locator('#audio-status-title')).to_have_text('재생 중')
    assert page.evaluate('qaEngine.diagnostics().graphBuilds') == builds
    page.locator('#audio-stop').click()
    wait_stopped(page)
    page.evaluate("qaEngine.dispose()")
    assert not errors, errors
    page.close()
    print("PASS M5 preset play, pause, resume and stop", flush=True)


def check_assets_export(browser, url, long_export=False):
    page = browser.new_page(viewport={"width": 390, "height": 844}, accept_downloads=True)
    page.add_init_script(ENGINE_PROBE)
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.goto(url)
    page.add_script_tag(url=url + 'tests/audio/samples-render.js')
    print('PASS sample preset PCM', json.dumps(page.evaluate('runFormantSampleRenders(qaEngine)')), flush=True)
    page.add_script_tag(url=url + 'tests/audio/export-render.js')
    checks = page.evaluate('runFormantExportChecks(qaEngine)')
    with TemporaryDirectory(prefix='formant-export-') as directory:
        base = Path(directory)
        for encoded in checks.pop('encodings'):
            file = base / (encoded['format'] + '.wav')
            file.write_bytes(bytes(encoded['bytes']))
            info = json.loads(subprocess.check_output([
                'ffprobe', '-v', 'error', '-show_entries', 'stream=codec_name,channels,sample_rate', '-of', 'json', str(file)
            ]))['streams'][0]
            codec = {'pcm16':'pcm_s16le', 'pcm24':'pcm_s24le', 'float32':'pcm_f32le'}[encoded['format']]
            assert info['codec_name'] == codec and info['channels'] == 2 and info['sample_rate'] == '24000', info
            decoded = subprocess.check_output(['ffmpeg', '-v', 'error', '-i', str(file), '-f', 'f32le', '-'])
            assert struct.unpack('<8f', decoded) == (-.5,.25,.125,-.875,.75,-.125,0,0)

        patch = page.evaluate('formantExportPatch()')
        page.locator('#patch-file-input').set_input_files({'name':'test.json', 'mimeType':'application/json',
            'buffer':json.dumps(patch).encode()})
        expect(page.locator('#patch-name')).to_have_text('M6 Wave Test')
        page.locator('#audio-export-open').click()
        expect(page.locator('#audio-export-dialog')).to_be_visible()
        page.locator('#wave-format').select_option('pcm16')

        def save_render(seconds, release):
            page.locator('#wave-duration').fill(str(seconds))
            page.locator('#wave-tail').fill(str(release))
            page.locator('#wave-start').click()
            expect(page.locator('#wave-message')).to_contain_text(f'{seconds + release:.2f}초', timeout=120000)
            with page.expect_download(timeout=120000) as download:
                page.locator('#audio-download').click()
            return Path(download.value.path())

        path = save_render(60, 1.25)
        with wave.open(str(path), 'rb') as wav:
            assert (wav.getnchannels(), wav.getframerate(), wav.getsampwidth(), wav.getnframes()) == (2,48000,2,2940000)
            wav.setpos(60 * 48000 + 1000)
            data = array('h', wav.readframes(4800))
            wet_peak = max(abs(value) for value in data[::2])
            assert wet_peak > 400 and max(map(abs, data[1::2])) == 0, wet_peak
            wav.setpos(2940000 - 1)
            assert wav.readframes(1) == bytes(4)
        assert page.evaluate('FormantUI.getPatch()') == patch
        print('PASS independent WAV16/24/Float32, 60+1.25s, no new tail excitation and offline automation',
              json.dumps({'frames':2940000,'wetPeak16':wet_peak,**checks}), flush=True)

        page.locator('#audio-export-close').click()
        page.locator('#audio-play').click()
        expect(page.locator('#audio-status-title')).to_have_text('재생 중')
        page.locator('#audio-export-open').click()
        for mode in ('quick', 'pcm'):
            page.locator('#record-mode').select_option(mode)
            page.locator('#record-start').click()
            expect(page.locator('#audio-export-open')).to_contain_text('녹음 중')
            start = page.evaluate('Tone.getContext().rawContext.currentTime')
            page.wait_for_function('(time) => Tone.getContext().rawContext.currentTime >= time', arg=start + .55)
            page.locator('#record-stop').click()
            expected = 'audio/wav' if mode == 'pcm' else 'audio/'
            expect(page.locator('#wave-message')).to_contain_text(expected, timeout=15000)
            with page.expect_download() as download:
                page.locator('#audio-download').click()
            saved = download.value
            info = json.loads(subprocess.check_output([
                'ffprobe', '-v', 'error', '-show_entries', 'stream=codec_name,channels', '-of', 'json', saved.path()
            ]))['streams'][0]
            if mode == 'pcm':
                assert saved.suggested_filename.endswith('.wav') and info['codec_name'] == 'pcm_s16le'
                expect(page.locator('#wave-message')).to_contain_text('누락 0프레임')
            else:
                assert Path(saved.suggested_filename).suffix in {'.webm','.ogg','.m4a'} and info['codec_name'] in {'opus','aac'}
            assert info['channels'] == 2, info
        page.locator('#audio-export-close').click()
        page.evaluate("qaEngine.setParameter('osc','volume',-21)")
        page.locator('#audio-stop').click()
        wait_stopped(page)
        print('PASS Studio quick and PCM recording downloads and actual MIME code', flush=True)
        page.reload()
        page.locator('.primary-nav [data-view=studio]').click()
        expect(page.locator('#patch-name')).to_have_text('M6 Wave Test')
        page.locator('#audio-export-open').click()
        expect(page.locator('#wave-take')).to_be_enabled()
        assert page.evaluate("FormantTimeline.loadTake('m6-wave-test').events.some(event => event.name === 'volume' && event.value === -21)")
        page.locator('#audio-export-close').click()
        print('PASS a saved project recovers the latest stopped take from this browser', flush=True)

        if long_export:
            import psutil
            from threading import Event
            cdp = browser.new_browser_cdp_session()
            browser_pids = [entry['id'] for entry in cdp.send('SystemInfo.getProcessInfo')['processInfo']]

            def memory():
                total = 0
                for pid in browser_pids:
                    try:
                        info = psutil.Process(pid).memory_info()
                        total += getattr(info, 'private', info.rss)
                    except psutil.Error:
                        pass
                return total

            baseline = memory()
            reading = [baseline]
            finished = Event()

            def sample_memory():
                while not finished.wait(.05):
                    reading[0] = max(reading[0], memory())

            monitor = Thread(target=sample_memory)
            monitor.start()
            try:
                page.locator('#audio-export-open').click()
                page.locator('#wave-format').select_option('pcm16')
                path = save_render(599, 1)
                with wave.open(str(path), 'rb') as wav:
                    assert (wav.getnchannels(), wav.getframerate(), wav.getsampwidth(), wav.getnframes()) == (2,48000,2,28800000)
                    assert any(wav.readframes(48000))
                planned = page.evaluate("FormantOffline.settings({compositionSeconds:599,tailSeconds:1,sampleRate:48000,format:'pcm16'})")
                assert path.stat().st_size == planned['outputBytes'] == 115200044
                print('PASS 10-minute export', json.dumps({'plannedBytes':planned['workingBytes'],
                    'measuredBrowserDeltaBytes':reading[0] - baseline,'fileBytes':path.stat().st_size}), flush=True)
            finally:
                finished.set()
                monitor.join()
                cdp.detach()
    page.evaluate('qaEngine.dispose()')
    assert not errors, errors
    page.close()


def check_dynamics(browser, url):
    page = browser.new_page()
    page.goto(url)
    page.add_script_tag(url=url + 'tests/integration/dynamics.js')
    report = page.evaluate('measureFormantDynamics()')
    for signal in ('impulse', 'square', 'sub'):
        probe = report['limiter'][signal]
        pcm = base64.b64decode(probe.pop('pcm'))
        result = subprocess.run(['ffmpeg','-hide_banner','-nostats','-f','f32le','-ar','48000','-ac','2','-i','pipe:0',
            '-af','ebur128=peak=true','-f','null','-'], input=pcm, capture_output=True, check=True)
        true_peaks = re.findall(rb'Peak:\s+(-?\d+\.\d+) dBFS', result.stderr)
        assert true_peaks, result.stderr[-1500:]
        probe['truePeakDbTP'] = float(true_peaks[-1])
    page.close()
    print('PASS dynamics threshold/release/stereo and latency; limiter measured peaks', json.dumps(report), flush=True)


def check_audio_capability(browser, url):
    page = browser.new_page(accept_downloads=True)
    try:
        page.goto(url)
        if page.evaluate("typeof AudioContext === 'function'"):
            return True
        expect(page.locator('#featured-listen')).to_be_hidden()
        page.locator('#featured-load').click()
        expect(page.locator('#audio-status-title')).to_have_text('이 환경에서는 오디오를 사용할 수 없음')
        expect(page.locator('#audio-play')).to_be_disabled()
        expect(page.locator('#audio-export-open')).to_be_hidden()
        with page.expect_download() as download:
            page.locator('#export-patch').click()
        assert json.loads(Path(download.value.path()).read_text(encoding='utf-8'))['presetId'] == 'quiet-architecture'
        print('PASS Web Audio unavailable on this build; HTTP editor and JSON export remain usable', flush=True)
        return False
    finally:
        page.close()


def main():
    parser = ArgumentParser()
    parser.add_argument("--browser", choices=("chrome", "edge", "chromium", "firefox", "webkit"), default="chrome")
    parser.add_argument("--executable", type=Path)
    parser.add_argument("--modulation", action="store_true", help="run M3 modulation and trigger acceptance checks")
    parser.add_argument("--generative", action="store_true", help="run M4 transport, Note Input and generative PCM checks")
    parser.add_argument("--advanced", action="store_true", help="run M5 effects, presets and feedback-island checks")
    parser.add_argument("--assets", action="store_true", help="run M6 samples and Wave export with FFmpeg")
    parser.add_argument("--long-export", action="store_true", help="also check a ten-minute Chromium render and its private memory (psutil)")
    parser.add_argument("--dynamics", action="store_true", help="measure compressor and limiter with independent FFmpeg true peak")
    args = parser.parse_args()
    handler = partial(QuietServer, directory=ROOT)
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server, sync_playwright() as playwright:
        thread = Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            kind = {"firefox": playwright.firefox, "webkit": playwright.webkit}.get(args.browser, playwright.chromium)
            options = {"executable_path": args.executable} if args.executable else {}
            if args.browser in {"chrome", "edge"} and not args.executable:
                options["channel"] = "chrome" if args.browser == "chrome" else "msedge"
            with kind.launch(**options) as browser:
                print(f"{args.browser} {browser.version}", flush=True)
                url = f"http://127.0.0.1:{server.server_port}/"
                if args.browser == 'webkit' and not check_audio_capability(browser, url):
                    return
                check_editor_offline(browser)
                check_live(browser, url)
                check_activation_error(browser, url)
                if args.modulation:
                    check_modulation(browser, url)
                if args.generative:
                    check_listening(browser, url)
                    check_now_playing(browser, url)
                    check_generative(browser, url)
                if args.advanced:
                    check_advanced(browser, url)
                if args.assets or args.long_export:
                    check_assets_export(browser, url, args.long_export)
                if args.dynamics:
                    check_dynamics(browser, url)
        finally:
            server.shutdown()
            thread.join()


if __name__ == "__main__":
    main()
