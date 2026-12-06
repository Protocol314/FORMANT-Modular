"""Verify in-track Orbit retakes and durable adoption in a dedicated muted Edge profile."""
from argparse import ArgumentParser
from functools import partial
from hashlib import sha256
from io import BytesIO
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Thread
from time import monotonic, sleep
import base64
import json
import os
import runpy
import wave

from playwright.sync_api import expect, sync_playwright


ROOT = Path(__file__).resolve().parents[2]
RECOVERY = runpy.run_path(str(ROOT / 'tests/integration/check-daw5-recovery.py'))
DAW2 = RECOVERY['DAW2']
snapshot, wait_saved = RECOVERY['snapshot'], RECOVERY['wait_saved']
field = DAW2['set_field']
START, LENGTH, RATE = 7680, 7680, 48000
PHASE = '#song-record-phase'
PANEL = '#song-takes'
RECOVERY_STATUS = RECOVERY['RECOVERY']


WATCH_AUDIO = """() => {
    Object.defineProperty(window, 'FormantSongAudio', {configurable:true, set(api) {
        Object.defineProperty(window, 'FormantSongAudio', {configurable:true, value:{
            ...api,
            create(options) {
                const audio = api.create(options);
                window.qaTakeAudio ??= audio;
                return {...audio, play(song,settings) {
                    window.qaTakePlayback = {
                        groups:song.tracks.map(track => ({
                            id:track.id,
                            active:track.takeGroups?.[0]?.activeTakeId ?? null,
                        })),
                        settings,
                    };
                    return audio.play(song,settings);
                }};
            },
        }});
    }});
}"""


def choose_track(page, track_id):
    page.locator(f'[data-song-track-id="{track_id}"]').click()


def group(song, track_id):
    return next(track for track in song['tracks'] if track['id'] == track_id)['takeGroups'][0]


def take_row(page, take_id):
    return page.locator(f'{PANEL} [data-song-take-id="{take_id}"]')


def record_pass(page, track_id, kind, number, keys):
    choose_track(page,track_id)
    page.locator('#song-record-count-in').set_checked(number == 1)
    button = '#song-record-notes' if kind == 'notes' else '#song-record-audio'
    page.locator(button).click()
    if number == 1:
        expect(page.locator(PHASE)).to_have_attribute('data-phase','count-in',timeout=15000)
    expect(page.locator(PHASE)).to_have_attribute('data-phase','recording',timeout=20000)
    expect(page.locator('#song-record-keys')).to_be_visible()
    for key in keys:
        page.keyboard.press(key,delay=250)
    expect(page.locator(f'{PANEL} [data-song-take-id]:not([data-song-take-id=""])')).to_have_count(
        number,timeout=22000,
    )
    wait_saved(page)
    saved = snapshot(page)
    assert len(saved['tracks']) == 4
    current = group(saved,track_id)
    assert (current['startTick'],current['lengthTicks'],current['activeTakeId']) == (START,LENGTH,None),current
    latest = current['takes'][-1]
    assert latest['type'] == kind,latest
    print(f'PASS {track_id} {kind} take {number} · 4 tracks',flush=True)
    return latest


def verify_sources(song,takes):
    assets = {asset['id']:asset for asset in song['assets']}
    hashes = {}
    for asset in assets.values():
        body = base64.b64decode(asset['data'],validate=True)
        assert sha256(body).hexdigest() == asset['id']
        hashes[asset['id']] = body
    ids = [take['assetId'] for take in takes]
    assert len(set(ids)) == 3, ids
    for asset_id in ids:
        with wave.open(BytesIO(hashes[asset_id]),'rb') as stream:
            assert (stream.getframerate(),stream.getnframes(),stream.getnchannels(),stream.getsampwidth()) == (
                RATE,548572,2,2,
            )
    return {asset_id:sha256(body).hexdigest() for asset_id,body in hashes.items()}


def wait_for_meter(page, track_id):
    deadline = monotonic() + 7
    while monotonic() < deadline:
        levels = page.evaluate('qaTakeAudio.measureMixer()')
        if levels and next(track['peak'] for track in levels['tracks'] if track['id'] == track_id) > .001:
            return levels
        sleep(.04)
    raise AssertionError('Another track must remain audible while auditioning.')


def audition(page,track_id,take,before):
    choose_track(page,track_id)
    take_row(page,take['id']).locator('[data-song-take-audition]').click()
    expect(page.locator('#song-pause')).to_be_enabled(timeout=15000)
    playing = page.evaluate('qaTakePlayback')
    assert playing['settings']['loop'] == {'startTick':START,'endTick':START + LENGTH},playing
    targets = {track['id']:track['active'] for track in playing['groups']}
    assert targets[track_id] == take['id'] and len(targets) == 4
    assert snapshot(page) == before
    wait_for_meter(page,'pad')
    page.locator('#song-stop').click()


def adopt(page,track_id,take):
    choose_track(page,track_id)
    take_row(page,take['id']).locator('[data-song-take-adopt]').click()
    expect(take_row(page,take['id'])).to_have_attribute('data-active','true')
    wait_saved(page)
    assert group(snapshot(page),track_id)['activeTakeId'] == take['id']


def verify_substitution(page):
    result = page.evaluate("""async ([start,length,rate]) => {
        const song = FormantUI.getSong(), engine = FormantSongAudio.create();
        const source = {...song,tracks:song.tracks.map(track => track.takeGroups ?
            {...track,takeGroups:track.takeGroups.map(group => ({...group,activeTakeId:null}))} : track)};
        const renders = [];
        try {
            for (const trackId of ['lead','bass']) {
                const track = song.tracks.find(item => item.id === trackId);
                const group = track.takeGroups[0];
                const take = group.takes.find(take => take.id === group.activeTakeId);
                const {takeGroups, ...withoutGroups} = track;
                const clip = {id:take.id,name:take.name,startTick:start,lengthTicks:length};
                const reference = {...song,tracks:song.tracks.map(item => {
                    if (item.id !== trackId) return item;
                    if (take.type === 'notes') return {...withoutGroups,clips:[{...clip,notes:take.notes}]};
                    return {id:trackId,name:track.name,type:'audio',mix:track.mix,
                        clips:[{...clip,assetId:take.assetId}]};
                })};
                // The take and its ordinary-clip reference need the same rack start for this comparison.
                const settings = {sampleRate:rate,startTick:start,endTick:start+length,output:{trackId},fromSongStart:false};
                const actual = await engine.render(song,settings), expected = await engine.render(reference,settings);
                let difference = 0, peak = 0;
                for (let channel=0;channel<2;channel++) {
                    const a = actual.getChannelData(channel), b = expected.getChannelData(channel);
                    if (a.length !== b.length) throw new Error('Different take render lengths.');
                    for (let i=0;i<a.length;i++) {
                        difference = Math.max(difference,Math.abs(a[i]-b[i]));
                        peak = Math.max(peak,Math.abs(a[i]));
                    }
                }
                renders.push({trackId,difference,peak,frames:actual.length});
            }
            const window = {sampleRate:rate,startTick:start-1920,endTick:start+length+3840,output:{trackId:'bass'}};
            const before = await engine.render(source,window), after = await engine.render(song,window);
            const clock = FormantSong.compile(song);
            const toFrame = tick => Math.round(clock.tickToSeconds(tick)*rate);
            const from = toFrame(start)-toFrame(window.startTick), to = toFrame(start+length)-toFrame(window.startTick);
            let outside = 0, outsidePeak = 0;
            for (let channel=0;channel<2;channel++) {
                const a = before.getChannelData(channel), b = after.getChannelData(channel);
                // Keep the transition itself outside this comparison, including the track look-ahead.
                const margin = Math.round(rate * .02);
                for (let i=0;i<a.length;i++) if (i<from-margin || i>=to+margin) {
                    outside = Math.max(outside,Math.abs(a[i]-b[i]));
                    outsidePeak = Math.max(outsidePeak,Math.abs(b[i]));
                }
            }
            return {renders,outside,outsidePeak};
        } finally { await engine.dispose(); }
    }""",[START,LENGTH,RATE])
    assert all(row['difference'] <= .00001 and row['peak'] > .001 and row['frames'] == 548572
               for row in result['renders']), result
    assert result['outside'] <= .00001 and result['outsidePeak'] > .001, result
    print('PASS selected note and PCM replace their source only inside the interval',json.dumps(result),flush=True)


def managed_muted_edge(playwright, executable, profile):
    return playwright.chromium.launch_persistent_context(
        profile, executable_path=executable, headless=True,
        args=['--mute-audio', '--disable-background-mode'],
    )


def run(playwright, executable, profile, url, song_path, open_edge=RECOVERY['muted_edge']):
    errors = []
    def page_at(context):
        page = context.new_page()
        page.on('pageerror',lambda error: errors.append(str(error)))
        page.add_init_script(f'({WATCH_AUDIO})()')
        RECOVERY['open_arrangement'](page,url)
        return page

    with open_edge(playwright,executable,profile) as context:
        page = page_at(context)
        RECOVERY['load_song'](page,song_path)
        initial = snapshot(page)
        assert initial['schemaVersion'] == '1.3.0' and len(initial['tracks']) == 4
        field(page,'song-loop-start',5)
        field(page,'song-loop-end',8)
        page.locator('#song-loop-enabled').check()
        note_passes = [record_pass(page,'lead','notes',i,keys) for i,keys in enumerate(
            [('u','g','e','a'),('a','e','g','u'),('g','e','a','s')],1,
        )]
        pcm_passes = [record_pass(page,'bass','audio',i,[key]) for i,key in enumerate(('a','e','g'),1)]
        saved = snapshot(page)
        assert len({tuple(note['pitch'] for note in take['notes']) for take in note_passes}) == 3
        hashes = verify_sources(saved,pcm_passes)
        audition(page,'lead',note_passes[1],saved)
        audition(page,'bass',pcm_passes[2],saved)
        adopt(page,'lead',note_passes[0])
        adopt(page,'bass',pcm_passes[1])
        adopted = snapshot(page)
        assert [track['name'] for track in adopted['tracks']] == [track['name'] for track in initial['tracks']]
        page.locator(RECOVERY['UNDO']).click()
        wait_saved(page)
        assert group(snapshot(page),'bass')['activeTakeId'] is None
        assert group(snapshot(page),'lead')['activeTakeId'] == note_passes[0]['id']
        page.locator(RECOVERY['REDO']).click()
        wait_saved(page)
        assert snapshot(page) == adopted
        verify_substitution(page)

    with open_edge(playwright,executable,profile) as context:
        page = page_at(context)
        expect(page.locator(RECOVERY_STATUS)).to_have_attribute('data-state','restored')
        assert snapshot(page) == adopted and verify_sources(snapshot(page),pcm_passes) == hashes
        choose_track(page,'bass')
        expect(take_row(page,pcm_passes[1]['id'])).to_have_attribute('data-active','true')
        page.locator(RECOVERY['UNDO']).click()
        wait_saved(page)
        assert group(snapshot(page),'bass')['activeTakeId'] is None
        page.locator(RECOVERY['REDO']).click()
        wait_saved(page)
        assert snapshot(page) == adopted
        print(f'PASS Edge restart restored both adoptions, durable Undo/Redo, and {len(hashes)} embedded WAV hashes',flush=True)
    assert not errors,errors


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('--song',type=Path,default=RECOVERY['ORBIT'])
    parser.add_argument('--edge',type=Path,default=Path(os.environ.get('ProgramFiles(x86)','C:/Program Files (x86)')) /
                        'Microsoft/Edge/Application/msedge.exe')
    parser.add_argument('--url', help='verify a deployed Worker instead of a loopback server')
    args = parser.parse_args()
    if not args.song.is_file() or not args.edge.is_file():
        parser.error('Expected the local Orbit of Afterglow project and Edge executable.')
    with sync_playwright() as playwright, TemporaryDirectory(prefix='formant-daw6-edge-') as profile:
        if args.url:
            run(playwright, args.edge, Path(profile), args.url.rstrip('/') + '/', args.song, managed_muted_edge)
        else:
            handler = partial(DAW2['AUDIO']['QuietServer'], directory=ROOT)
            with RECOVERY['RestartServer'](('127.0.0.1',0), handler) as server:
                thread = Thread(target=server.serve_forever, daemon=True)
                thread.start()
                try:
                    run(playwright, args.edge, Path(profile), f'http://localhost:{server.server_port}/', args.song)
                finally:
                    server.shutdown()
                    thread.join()


if __name__ == '__main__':
    main()
