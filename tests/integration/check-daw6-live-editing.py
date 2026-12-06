"""Verify live Orbit editing on the audio clock and actual channel outputs in muted Edge."""
from argparse import ArgumentParser
from functools import partial
from pathlib import Path
from statistics import median
from threading import Thread
import json
import runpy

from playwright.sync_api import expect, sync_playwright


ROOT = Path(__file__).resolve().parents[2]
RECOVERY = runpy.run_path(str(ROOT / 'tests/integration/check-daw5-recovery.py'))
DAW2 = RECOVERY['DAW2']
field, snapshot = DAW2['set_field'], RECOVERY['snapshot']
BAR, START, END = 1920, 7680, 11520
OFF_GRID = 53


WATCH = """() => {
    const qa = window.qaLive = {blocks:[],frames:[],commands:[],edits:[],mixerCount:0,cycle:0};
    const NativeWorklet = window.AudioWorkletNode;
    const mixers = new WeakSet();
    window.AudioWorkletNode = new Proxy(NativeWorklet, {
        construct(target, args, newTarget) {
            const worklet = Reflect.construct(target, args, newTarget);
            if (args[1] === 'formant-mixer-meter') {
                mixers.add(worklet);
                qa.mixerCount++;
            }
            return worklet;
        },
    });
    const connect = AudioNode.prototype.connect;
    const sources = new Map();
    AudioNode.prototype.connect = function(destination, output, input) {
        const result = connect.apply(this, arguments);
        if (mixers.has(destination) && (input === 2 || input === 4) && !qa.probe) {
            sources.set(input, this);
            if (sources.size === 2) attachProbe(this.context);
        }
        return result;
    };

    async function attachProbe(context) {
        // Record peak PCM at the two real mixer inputs used by Orbit's pad and lead.
        const code = `registerProcessor('qa-live-edit-probe', class extends AudioWorkletProcessor {
            constructor() {
                super();
                this.batch = {frames:new Float64Array(16),lengths:new Uint16Array(16),peaks:new Float32Array(32)};
                this.index = 0;
            }
            process(inputs, outputs) {
                const {batch} = this;
                batch.frames[this.index / 2] = currentFrame;
                batch.lengths[this.index / 2] = outputs[0][0].length;
                for (let i = 0; i < inputs.length; i++) {
                    let peak = 0;
                    for (let channel = 0; channel < inputs[i].length; channel++) {
                        const samples = inputs[i][channel];
                        for (let j = 0; j < samples.length; j++) peak = Math.max(peak, Math.abs(samples[j]));
                    }
                    batch.peaks[this.index++] = peak;
                }
                if (this.index === batch.peaks.length) {
                    this.port.postMessage(batch);
                    this.index = 0;
                }
                return true;
            }
        });`;
        const url = URL.createObjectURL(new Blob([code], {type:'application/javascript'}));
        try {
            await context.audioWorklet.addModule(url);
            const probe = new NativeWorklet(context, 'qa-live-edit-probe', {
                numberOfInputs:2, numberOfOutputs:1, outputChannelCount:[1],
                channelCount:2, channelCountMode:'explicit',
            });
            qa.context = context;
            qa.probe = probe;
            probe.port.onmessage = ({data:{frames,lengths,peaks}}) => {
                for (let i = 0; i < peaks.length; i += 2) {
                    qa.blocks.push([frames[i / 2],lengths[i / 2],peaks[i],peaks[i + 1]]);
                }
            };
            connect.call(sources.get(2), probe, 0, 0);
            connect.call(sources.get(4), probe, 0, 1);
            connect.call(probe, context.destination);
        } catch (error) { qa.probeError = String(error); }
        finally { URL.revokeObjectURL(url); }
    }

    Object.defineProperty(window, 'FormantSongAudio', {configurable:true, set(api) {
        Object.defineProperty(window, 'FormantSongAudio', {value:{...api, create(options) {
            const audio = api.create(options);
            qa.audio ??= audio;
            const transport = {};
            for (const method of ['play','pause','resume','seek','stop']) {
                transport[method] = (...args) => {
                    qa.commands.push(method);
                    return audio[method](...args);
                };
            }
            return {...audio,...transport};
        }}});
    }});

    function mark(event, selector) {
        if (!qa.watching || !event.target.closest(selector)) return;
        const {tick} = qa.audio.position();
        qa.edits.push({event:event.target.id || event.type,tick,cycle:qa.cycle});
    }
    document.addEventListener('change', event => mark(event, '#song-name'), true);
    document.addEventListener('click', event =>
        mark(event, '#song-apply-clip,#song-undo,#song-redo,#song-note-quantize'), true);
    document.addEventListener('pointerup', event => mark(event, '[data-song-clip-id]'), true);

    function observe() {
        if (qa.watching) {
            const {state,tick,lengthTicks} = qa.audio.position();
            const timeline = document.querySelector('#song-timeline');
            const display = parseFloat(timeline.style.getPropertyValue('--song-playhead')) * lengthTicks / 100;
            const frame = Math.round(qa.context.currentTime * qa.context.sampleRate);
            if (qa.frames.at(-1)?.[1] - tick > 3000) qa.cycle++;
            qa.frames.push([frame,tick,state,display,qa.cycle]);
        }
        requestAnimationFrame(observe);
    }
    requestAnimationFrame(observe);
}"""


def clip_for(page, clip_id):
    return next(clip for track in snapshot(page)['tracks'] for clip in track['clips'] if clip['id'] == clip_id)


def phase(page, cycle, offset):
    page.wait_for_function('([cycle,tick]) => qaLive.cycle === cycle && qaLive.audio.position().tick >= tick',
                           arg=[cycle,START + offset],timeout=18000)


def late_redo(page):
    return page.evaluate("""end => new Promise((resolve,reject) => {
        const deadline = performance.now() + 9000;
        function step() {
            const position = qaLive.audio.position();
            if (performance.now() > deadline || qaLive.cycle > 2 || position.state !== 'playing') {
                reject(new Error('Missed the final cycle edit.'));
            } else if (qaLive.cycle === 2 && position.tick >= end - 110) {
                document.querySelector('#song-redo').click();
                resolve(end - position.tick);
            } else requestAnimationFrame(step);
        }
        step();
    })""", END)


def drag_one_bar(page, clip):
    lane = page.locator('[data-song-track-lane="lead"]')
    clip.scroll_into_view_if_needed()
    box = clip.bounding_box()
    width = lane.evaluate('node => node.clientWidth')
    x, y = box['x'] + box['width'] / 2, box['y'] + box['height'] / 2
    page.mouse.move(x,y)
    page.mouse.down()
    page.mouse.move(x + width * BAR / (24 * BAR),y,steps=6)
    page.mouse.up()


def correct_stale_stamps(raw):
    # Chromium can skip the Worklet's clock update when the audio graph lock is busy.
    # https://chromium.googlesource.com/chromium/src/+/HEAD/third_party/blink/renderer/modules/webaudio/base_audio_context.cc
    blocks = list(raw)
    corrected = 0
    for index in range(2,len(raw) - 1):
        earlier, previous = blocks[index - 2:index]
        stamp = raw[index][0]
        expected = previous[0] + previous[1]
        if previous[0] != earlier[0] + earlier[1] or stamp != previous[0] or previous[1] <= 0:
            continue
        end, following = index, expected
        while end < len(raw) and raw[end][0] == stamp and raw[end][1] > 0:
            following += raw[end][1]
            end += 1
        if end == len(raw) or raw[end][0] != following:
            continue
        for position in range(index,end):
            blocks[position] = [expected,*raw[position][1:]]
            expected += raw[position][1]
        corrected += end - index
    return blocks, corrected


def inspect_capture(capture):
    rate, frames = capture['rate'], capture['frames']
    blocks, corrected = correct_stale_stamps(capture['blocks'])
    assert capture['commands'] == [] and capture['mixers'] == 1, capture['commands']
    assert len(frames) > 300 and all(frame[2] == 'playing' for frame in frames)
    tick_rate = 84 * 480 / 60
    max_tick_error, max_display_error = 0, 0

    def display_distance(display, target):
        return min(abs(display - target + wrap) for wrap in (0,END - START,START - END))

    for prev, current in zip(frames,frames[1:]):
        a, old_tick, _, _, old_cycle = prev
        b, tick, _, display, cycle = current
        assert START - 2 <= tick <= END + 2 and START - 2 <= display <= END + 2, current
        phase_delta = tick - old_tick + (cycle - old_cycle) * (END - START)
        tick_error = abs(phase_delta - (b - a) / rate * tick_rate)
        assert phase_delta >= -.02 and tick_error < 6, (
            prev,current,[(frame,pad,lead) for frame,_,pad,lead in blocks if a - 512 <= frame <= b + 512],
        )
        max_tick_error = max(max_tick_error,tick_error)
        # The probe's animation callback can run before the application's callback for that paint.
        display_error = min(display_distance(display,tick),display_distance(display,old_tick))
        assert display_error <= 20, (prev,current)
        max_display_error = max(max_display_error,display_error)

    gaps = [(a,b) for a,b in zip(blocks,blocks[1:]) if b[0] != a[0] + a[1]]
    if gaps:
        print('AudioWorklet frame discontinuities',json.dumps(gaps),flush=True)
    origins, in_cycle = {}, {}
    for cycle in (0,1,2,3):
        reference = [(frame,tick) for frame,tick,_,_,index in frames
                     if index == cycle and START + 120 < tick < END - 120]
        origin = median(frame - (tick - START) / tick_rate * rate for frame,tick in reference)
        origins[cycle] = origin
        in_cycle[cycle] = [((frame + length / 2 - origin) / rate * tick_rate,pad,lead)
                           for frame,length,pad,lead in blocks if origin <= frame < origin + (END - START) / tick_rate * rate]

    def lead_onset(cycle, lo, hi):
        return next((tick for tick,_,lead in in_cycle[cycle] if lo <= tick < hi and lead > .001),None)

    original = lead_onset(1,0,180)
    quantized = lead_onset(2,0,180)
    moved = lead_onset(3,BAR,BAR + 180)
    assert original is not None and OFF_GRID - 6 <= original <= OFF_GRID + 36, original
    assert quantized is not None and 0 <= quantized < 30, quantized
    assert moved is not None and BAR <= moved < BAR + 30, moved
    assert lead_onset(3,0,BAR - 30) is None, 'The moved lead still plays at bar 5.'

    def pad_peaks(cycle, lo, hi):
        return [pad for tick,pad,_ in in_cycle[cycle] if lo <= tick < hi]

    # In a 30-tick interval where the unedited pad is active throughout, retain signal while editing and looping.
    covered, lowest = 0, 1
    for lo in range(30,END - START - 30,30):
        baseline = pad_peaks(0,lo,lo + 30)
        if not baseline or min(baseline) <= .002:
            continue
        for cycle in (1,2,3):
            peaks = pad_peaks(cycle,lo,lo + 30)
            assert peaks and min(peaks) > .0001, (cycle,lo,peaks)
            lowest = min(lowest,min(peaks))
        covered += 1
    assert covered > 70, covered

    checked_edits = 0
    for edit in capture['edits']:
        at = edit['tick'] - START
        baseline = pad_peaks(0,at - 15,at + 15)
        if baseline and min(baseline) > .002:
            track = pad_peaks(edit['cycle'],at - 15,at + 15)
            assert track and min(track) > .0001, (edit,track)
            checked_edits += 1
    assert checked_edits >= 8, capture['edits']
    for cycle in (2,3):
        # Compare the crest at an ordinary loop wrap, including the pad's natural attack/release.
        previous = pad_peaks(cycle - 1,END - START - 45,END - START)
        following = pad_peaks(cycle,0,45)
        reference_before = pad_peaks(0,END - START - 45,END - START)
        reference_after = pad_peaks(1,0,45)
        assert max(previous) >= .8 * max(reference_before), (cycle,previous,reference_before)
        assert max(following) >= .8 * max(reference_after), (cycle,following,reference_after)

    relevant_gaps = [(a,b) for a,b in gaps
                     if origins[1] - a[1] <= a[0] and a[0] < origins[3] + (END - START) / tick_rate * rate]
    assert not relevant_gaps, ('AudioWorklet frame discontinuity during edit or verification loop',relevant_gaps)
    return {'workletBlocks':len(blocks),'playheadSamples':len(frames),'wraps':frames[-1][4] - frames[0][4],
            'maxClockErrorTicks':round(max_tick_error,3),'maxDisplayErrorTicks':round(max_display_error,3),
            'leadOnsetTicksFromBar5':[round(value,2) for value in (original,quantized,moved)],
            'padComparedWindows':covered,'padCheckedEditWindows':checked_edits,'padMinimumBlockPeak':lowest,
            'mixerInstances':capture['mixers'],'workletStaleStampsCorrected':corrected,
            'workletDiscontinuitiesOutsideEditRegion':len(gaps) - len(relevant_gaps)}


def run(page, url, path):
    errors = []
    page.on('pageerror',lambda error: errors.append(str(error)))
    page.add_init_script(f'({WATCH})()')
    RECOVERY['open_arrangement'](page,url)
    RECOVERY['load_song'](page,path)
    song = snapshot(page)
    assert song['name'] == 'Orbit of Afterglow' and len(song['tracks']) == 4
    lead = next(track for track in song['tracks'] if track['id'] == 'lead')
    original = next(clip for clip in lead['clips'] if clip['startTick'] == START)
    clip_id = original['id']
    clip = page.locator(f'[data-song-clip-id="{clip_id}"]')
    clip.click()
    page.locator('[data-song-note-index="0"]').click()
    field(page,'song-note-start',OFF_GRID)
    page.locator('#song-note-apply').click()
    assert clip_for(page,clip_id)['notes'][0]['tick'] == OFF_GRID
    field(page,'song-loop-start',5)
    field(page,'song-loop-end',6)
    page.locator('#song-loop-enabled').check()
    page.locator('#song-play').click()
    expect(page.locator('#song-pause')).to_be_enabled(timeout=15000)
    page.wait_for_function('qaLive.blocks.length > 30 || qaLive.probeError',timeout=6000)
    assert not page.evaluate('qaLive.probeError'), page.evaluate('qaLive.probeError')
    page.evaluate('qaLive.watching = true; qaLive.commands.length = 0')

    phase(page,1,180)
    field(page,'song-name','Orbit during playback')
    assert snapshot(page)['name'] == 'Orbit during playback'
    page.locator('#song-undo').click()
    assert snapshot(page)['name'] == song['name']
    page.locator('#song-redo').click()
    assert snapshot(page)['name'] == 'Orbit during playback'
    name = 'Recovered reflections'
    field(page,'song-clip-name',name)
    page.locator('#song-apply-clip').click()
    assert clip_for(page,clip_id)['name'] == name
    page.locator('#song-undo').click()
    assert clip_for(page,clip_id)['name'] == original['name']
    page.locator('#song-redo').click()
    assert clip_for(page,clip_id)['name'] == name
    print('PASS live song and clip rename, undo and redo',flush=True)

    page.locator('#song-note-select-all').click()
    page.locator('#song-note-quantize').click()
    assert clip_for(page,clip_id)['notes'] == original['notes']
    page.locator('#song-undo').click()
    assert clip_for(page,clip_id)['notes'][0]['tick'] == OFF_GRID
    page.locator('#song-redo').click()
    assert clip_for(page,clip_id)['notes'] == original['notes']
    assert page.evaluate('qaLive.cycle') == 1
    print('PASS live note quantization and timing history before the next loop',flush=True)

    phase(page,2,200)
    drag_one_bar(page,clip)
    assert clip_for(page,clip_id)['startTick'] == START + BAR
    page.locator('#song-undo').click()
    assert clip_for(page,clip_id)['startTick'] == START
    time_before_wrap = late_redo(page) * 60 * 1000 / (84 * 480)
    assert clip_for(page,clip_id)['startTick'] == START + BAR
    assert 65 <= time_before_wrap <= 180, time_before_wrap
    print(f'PASS live 5-to-6-bar drag, undo and redo {time_before_wrap:.1f} ms before the loop',flush=True)

    phase(page,4,150)
    capture = page.evaluate("""() => {
        qaLive.watching = false;
        return {rate:qaLive.context.sampleRate,frames:qaLive.frames,blocks:qaLive.blocks,edits:qaLive.edits,
            commands:qaLive.commands,mixers:qaLive.mixerCount};
    }""")
    page.locator('#song-stop').click()
    result = inspect_capture(capture)
    assert not errors, errors
    print('PASS continuous transport and pad PCM with edits audible on each next loop',json.dumps(result),flush=True)


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('--song',type=Path,default=RECOVERY['ORBIT'])
    parser.add_argument('--channel',default='msedge')
    parser.add_argument('--url', help='verify a deployed Worker instead of a loopback server')
    args = parser.parse_args()
    if not args.song.is_file():
        parser.error('Expected the local Orbit of Afterglow project.')
    with sync_playwright() as playwright, playwright.chromium.launch(
        channel=args.channel, headless=True, args=['--mute-audio'],
    ) as browser:
        page = browser.new_page(accept_downloads=True, viewport={'width':1440,'height':1000})
        if args.url:
            run(page, args.url.rstrip('/') + '/', args.song)
        else:
            handler = partial(DAW2['AUDIO']['QuietServer'], directory=ROOT)
            with RECOVERY['RestartServer'](('127.0.0.1',0), handler) as server:
                thread = Thread(target=server.serve_forever, daemon=True)
                thread.start()
                try:
                    run(page, f'http://localhost:{server.server_port}/', args.song)
                finally:
                    server.shutdown()
                    thread.join()


if __name__ == '__main__':
    main()
