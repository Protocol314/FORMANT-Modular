"""Measure native Fractal Steps startup underruns with the browser muted."""

from argparse import ArgumentParser
from functools import partial
from pathlib import Path
from threading import Thread
from time import monotonic
import base64
import json
import runpy

from playwright.sync_api import expect, sync_playwright


PLAYBACK = runpy.run_path(str(Path(__file__).with_name('check-fractal-playback.py')))
ROOT = PLAYBACK['ROOT']
wait_for = PLAYBACK['wait_for']


def stats_delta(after, before):
    assert after is not None, 'This browser does not expose AudioContext.playbackStats'
    before = before or dict(underrunEvents=0, underrunDuration=0, totalDuration=0)
    underruns = after['underrunEvents'] - before['underrunEvents']
    underrun_ms = (after['underrunDuration'] - before['underrunDuration']) * 1000
    observed_ms = (after['totalDuration'] - before['totalDuration']) * 1000
    assert underruns >= 0 and underrun_ms >= 0 and observed_ms >= 0, (before, after)
    return dict(underruns=underruns, underrunMs=round(underrun_ms, 1), observedMs=round(observed_ms, 1))


def start_idle_trace(browser, page):
    trace = browser.new_browser_cdp_session()
    streams = []
    trace.once('Tracing.tracingComplete', lambda event: streams.append(event['stream']))
    trace.send('Tracing.start', {
        'categories': 'audio,webaudio,disabled-by-default-audio,blink.user_timing',
        'transferMode': 'ReturnAsStream',
    })
    page.locator('#audio-play').evaluate('''button => {
      performance.mark('formant-qa-idle-trace-start');
      button.addEventListener('click', () => {
        performance.mark('formant-qa-idle-restart');
        const observe = () => {
          const state = qaSnapshot();
          if (state.signal.rms > .0001) {
            performance.mark('formant-qa-first-signal');
            window.qaRestartOnset = state;
            return;
          }
          if (state.signal.peak < 1e-7) performance.mark('formant-qa-silent-sample');
          setTimeout(observe, 4);
        };
        window.qaRestartOnset = null;
        observe();
      }, {capture: true, once: true});
    }''')
    return trace, streams


def finish_idle_trace(page, trace, streams, sample_rate):
    trace.send('Tracing.end')
    deadline = monotonic() + 10
    while not streams and monotonic() < deadline:
        page.wait_for_timeout(20)
    assert streams, 'Chromium did not finish the output trace'
    stream, = streams
    chunks = []
    while True:
        chunk = trace.send('IO.read', {'handle': stream})
        data = chunk['data']
        chunks.append(base64.b64decode(data) if chunk.get('base64Encoded') else data.encode())
        if chunk.get('eof'):
            break
    trace.send('IO.close', {'handle': stream})
    trace.detach()
    events = json.loads(b''.join(chunks))['traceEvents']
    return summarize_idle_trace(events, sample_rate)


def summarize_idle_trace(events, sample_rate):
    fake_names = ('SilentSinkSuspender::TransitionSinks - fake_sink_.Start()',
                  'SilentSinkSuspender::TransitionSinks - fake_sink_.Stop()')
    fifo_names = ('PushPullFIFO::PullAndUpdateEarmarkedFrames underrun',
                  'PushPullFIFO::Pull underrun')
    glitch_names = ('OsGlitchDetected', 'Glitch!', *fifo_names)
    names = ('formant-qa-idle-trace-start', 'formant-qa-idle-restart', 'formant-qa-silent-sample',
             'formant-qa-first-signal', 'WASAPIAudioOutputStream::Start', 'WASAPIAudioOutputStream::Stop',
             *glitch_names, *fake_names)
    event_times = {name: [] for name in names}
    callbacks = {}
    fifo_underruns = []
    for event in events:
        name = event.get('name')
        if event.get('ph') == 'E':
            continue
        if name in event_times:
            event_times[name].append(event['ts'])
            if name in fifo_names:
                fifo_underruns.append((event['ts'], event.get('args', {}).get('missing frames')))
        elif name == 'RenderAudioFromSource':
            thread = (event['pid'], event['tid'])
            callbacks.setdefault(thread, []).append(event['ts'])
    trace_start, = event_times['formant-qa-idle-trace-start']
    clicked, = event_times['formant-qa-idle-restart']
    onset, = event_times['formant-qa-first-signal']

    def ms(timestamp):
        return round((timestamp - clicked) / 1000, 2)

    # Guard the last silent read by one analyser window plus the poll interval.
    silent = max(t for t in event_times['formant-qa-silent-sample'] if clicked <= t < onset)
    margin_ms = 1024 * 1000 / sample_rate + 4
    before_signal = silent - margin_ms * 1000
    starts = [t for t in event_times['WASAPIAudioOutputStream::Start'] if t >= clicked]
    glitches = [t for name in glitch_names for t in event_times[name] if t >= clicked]
    starts_in_trace = [t for t in event_times['WASAPIAudioOutputStream::Start'] if t >= trace_start]
    stops_in_trace = [t for t in event_times['WASAPIAudioOutputStream::Stop'] if t >= trace_start]
    fake_in_trace = sorted(t for name in fake_names for t in event_times[name] if t >= trace_start)
    glitches_in_trace = [t for name in glitch_names for t in event_times[name] if t >= trace_start]
    fifo_losses = [frames for t, frames in fifo_underruns if t >= clicked]
    # Real WASAPI callbacks on one thread must cover the quiet interval and continue through playback.
    continuous = []
    for times in callbacks.values():
        quiet = sorted(set(t for t in times if trace_start <= t < onset))
        if not any(before_signal - 100000 <= t < before_signal for t in quiet):
            continue
        if not any(onset <= t <= onset + 100000 for t in times):
            continue
        points = [trace_start, *quiet, onset]
        max_gap = max(right - left for left, right in zip(points, points[1:]))
        if max_gap < 100000:
            continuous.append((max_gap, len(quiet)))

    running_throughout = bool(continuous) and not (starts_in_trace or stops_in_trace or fake_in_trace)
    wake_ready = bool(starts) and all(t < before_signal for t in starts + glitches)
    prior_park = (any(t < clicked for t in stops_in_trace) and
                  any(trace_start <= t < clicked for t in event_times[fake_names[0]]))
    single_wake = (prior_park and wake_ready and len(starts_in_trace) == 1 and
                   not any(t >= clicked for t in stops_in_trace) and
                   any(starts[0] <= t < before_signal for times in callbacks.values() for t in times))
    max_gap, quiet_callbacks = min(continuous, default=(None, 0))
    return dict(wasapiStartMs=[ms(t) for t in starts],
                wasapiStartsInTrace=len(starts_in_trace), wasapiStopsInTrace=len(stops_in_trace),
                fakeSinkTransitionsMs=[ms(t) for t in fake_in_trace],
                idleTraceMs=round((clicked - trace_start) / 1000, 2),
                quietHardwareCallbacks=quiet_callbacks,
                maxHardwareCallbackGapMs=round(max_gap / 1000, 2) if max_gap is not None else None,
                windowsGlitchMs=[ms(t) for t in event_times['OsGlitchDetected'] if t >= clicked],
                fifoUnderrunMs=[ms(t) for t, _ in fifo_underruns if t >= clicked],
                fifoLostFrames=sum(fifo_losses) if all(frames is not None for frames in fifo_losses) else None,
                deviceParkedBeforeRestart=prior_park, singleDeviceWakeBeforeSignal=single_wake,
                lastGlitchMs=ms(max(glitches)) if glitches else None,
                lastSilentSampleMs=ms(silent), safetyMarginMs=round(margin_ms, 2), firstSignalMs=ms(onset),
                outputMode='continuous' if running_throughout else 'wake' if starts else 'unverified',
                outputReadyBeforeSignal=wake_ready or (running_throughout and not glitches_in_trace))


def check(browser, url, args, trial):
    page = browser.new_page(viewport={'width': 1440, 'height': 960})
    cdp = page.context.new_cdp_session(page)
    contexts, errors, reports = [], [], []
    cdp.on('WebAudio.contextCreated', lambda event: contexts.append(event['context']))
    cdp.send('WebAudio.enable')
    page.add_init_script(PLAYBACK['HARNESS']['ENGINE_PROBE'])
    page.add_init_script(path=ROOT / 'tests/performance/live-fixture.js')
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.goto(url, timeout=30000)
    page.locator('.open-patch[data-load-preset=fractal-steps]').click()
    expect(page.locator('#audio-monitor-gain')).to_have_value('22')

    before = None
    require_wake = getattr(args, 'require_device_wake', False)
    for run in range(args.restarts + 1):
        idle = args.idle_seconds if run else 0
        trace = None
        if idle:
            if args.trace_idle:
                trace_seconds = idle if args.require_continuous_output else 5
                if require_wake:
                    trace_seconds = max(5, idle - 25)
                if idle > trace_seconds:
                    page.wait_for_timeout((idle - trace_seconds) * 1000)
                trace = start_idle_trace(browser, page)
                page.wait_for_timeout(trace_seconds * 1000)
            else:
                page.wait_for_timeout(idle * 1000)
            before = page.evaluate('() => qaSnapshot().playback')
        started = monotonic()
        page.locator('#audio-play').click()
        expect(page.locator('#audio-status-title')).to_have_text('재생 중', timeout=15000)
        first = wait_for(page, '() => window.qaRestartOnset' if trace else
                         '() => {const state = qaSnapshot(); return state.signal.rms > .0001 && state;}')
        first_signal_ms = round((monotonic() - started) * 1000)
        if run == 0:
            page.evaluate('() => {window.qaFractalContext = qaOutputContext();}')
        assert page.evaluate('() => qaFractalContext === qaOutputContext()')
        assert page.evaluate("() => qaOutputContext().sinkId === undefined || qaOutputContext().sinkId === ''")

        # Observe on the audio clock and allow the browser's stats to advance after the first signal.
        wait_for(page, f'() => qaOutputContext().currentTime >= {first["time"] + args.seconds}')
        after = page.evaluate('() => qaSnapshot()')
        callback, = [item for item in contexts if item['contextType'] == 'realtime']
        graph = after['graph']
        assert after['state'] == 'running' and graph['contexts'] == graph['graphs'] == 1, after
        assert graph['graphBuilds'] == run + 1 and not errors, (graph, errors)
        assert 0.0001 < first['signal']['rms'] <= first['signal']['peak'] < .6311, first['signal']
        delta = stats_delta(after['playback'], before)
        assert delta['observedMs'] >= args.seconds * 500, (before, after)
        at_first = stats_delta(first['playback'], before)
        wake = finish_idle_trace(page, *trace, first['signal']['sampleRate']) if trace else None

        page.locator('#audio-stop').click()
        expect(page.locator('#audio-status-title')).to_have_text('정지됨')
        stopped = wait_for(page, '''() => {
          const state = qaSnapshot();
          return state.graph.graphs === 0 && state.signal.rms < 1e-7 && state;
        }''')
        assert stopped['graph']['contexts'] == 1 and stopped['graph']['graphBuilds'] == run + 1 and not errors, (stopped, errors)
        stop = stats_delta(stopped['playback'], after['playback'])
        before = stopped['playback']
        row = dict(trial=trial, phase='first' if run == 0 else 'restart', run=run,
                   firstSignalMs=first_signal_ms, firstSignal=first['signal'], graphBuilds=graph['graphBuilds'],
                   atFirstSignal=at_first, callbackFrames=callback['callbackBufferSize'],
                   baseLatencyMs=round(after['baseLatency'] * 1000, 2), defaultSink=True,
                   idleSeconds=idle, outputWake=wake, stop=stop, **delta)
        reports.append(row)
        print(json.dumps(row), flush=True)
        if wake is not None:
            assert wake['outputReadyBeforeSignal'], wake
            if args.require_continuous_output:
                assert wake['outputMode'] == 'continuous' and delta['underruns'] == 0, (wake, delta)
            if require_wake:
                assert wake['singleDeviceWakeBeforeSignal'], wake

    page.close()
    return reports


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('--url', help='target a deployed build instead of the workspace')
    parser.add_argument('--channel', default='msedge')
    parser.add_argument('--trials', type=int, default=5, help='fresh pages with one first start each')
    parser.add_argument('--restarts', type=int, default=3, help='Stop→Play repetitions per page')
    parser.add_argument('--seconds', type=float, default=2, help='audio seconds per measurement after the first signal')
    parser.add_argument('--idle-seconds', type=float, default=0, help='additional stopped time before each restart')
    parser.add_argument('--trace-idle', action='store_true', help='verify physical Windows output before the first signal')
    output = parser.add_mutually_exclusive_group()
    output.add_argument('--require-continuous-output', action='store_true', help='trace the full idle interval and require no device restart or underruns')
    output.add_argument('--require-device-wake', action='store_true', help='require a parked Windows device to wake once before the first signal')
    parser.add_argument('--report', type=Path)
    args = parser.parse_args()
    if args.trials < 1 or args.restarts < 0 or not 1 <= args.seconds <= 10 or not 0 <= args.idle_seconds <= 60:
        parser.error('Require at least one trial, zero or more restarts, and 1–10 seconds of measurement')
    if args.trace_idle and (not args.restarts or args.idle_seconds < 30):
        parser.error('--trace-idle requires at least one restart after at least 30 seconds stopped')
    if args.require_continuous_output and not args.trace_idle:
        parser.error('--require-continuous-output requires --trace-idle')
    if args.require_device_wake and not args.trace_idle:
        parser.error('--require-device-wake requires --trace-idle')

    handler = partial(PLAYBACK['HARNESS']['QuietServer'], directory=ROOT)
    with PLAYBACK['PlaybackServer'](('127.0.0.1', 0), handler) as server, sync_playwright() as pw:
        worker = Thread(target=server.serve_forever, daemon=True)
        worker.start()
        try:
            url = args.url or f'http://localhost:{server.server_port}/'
            with pw.chromium.launch(channel=args.channel, headless=True, args=['--mute-audio']) as browser:
                flags = browser.new_browser_cdp_session().send('Browser.getBrowserCommandLine')['arguments']
                assert '--mute-audio' in flags
                report = dict(browser=browser.version, muted=True, url=url, runs=[])
                for trial in range(1, args.trials + 1):
                    report['runs'].extend(check(browser, url, args, trial))
                    if args.report:
                        args.report.write_text(json.dumps(report, indent=2), encoding='utf-8')
        finally:
            server.shutdown()
            worker.join()


if __name__ == '__main__':
    main()
