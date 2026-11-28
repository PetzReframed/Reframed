"""Two Music Boxes: each box stops its own song, also on the same track, and the Jukebox drives one box at a time.

Original defect fixed (web/petz/native-music-box.js playSong): the sound cache replays a row with the same owner word,
effects and file name whichever sprite's mixer made it (CDxSound::PlayCachedSound 42f520), while a box stops only the
rows its own mixer made (StopMySounds 4315a0). With the original's owner word 0 a box that played a song another Music
Box had loaded, or a box since put away, could not stop it: the song looped on with the lid shut and with the box back
in the Case. Real input on the production page, an empty profile, no pets; General Options' Mouse Holes Closed keeps
the room's Mouse (which shuts boxes it runs into) away. Two boxes are taken from the Case into the Family Room. "The
mixer is silent" below means that no sound of Resource\\Songz in the game's sound cache is playing on the page.
- A plays Rock and is shut: silent. B picks Rock in the Jukebox, is shut, and opened again from its lid, which loops
  the song: exactly one song plays, from a cache row B's own mixer made; A's row stays stopped. B shut: silent.
- B opened again and dragged into the Case while it plays: silent at once and three seconds later, one box left.
- A new box C from the Case (a new sprite) plays Rock from its lid: its own row, not the gone box's; shut: silent.
- A and C both loop a song from their lids at once (A the 18.8-second TYenchbx_jingle, C Rock): two rows play. The
  Jukebox opened on C controls C only: a pick, Next and Pause change C's track and state and leave A's track, state
  and sound alone; with Repeat all the list moves on by itself on C after the 6.2-second TYhbox_tune while A plays on;
  the Jukebox then opened on A shows A's track and Pause on it stops A's song only. Repeat is one setting for both: with
  Repeat one chosen in A's panel both boxes repeat a short track past its end, and Repeat all chosen in C's panel makes
  both lists move on (A's playing song stops repeating too). Shutting A leaves C's song; shutting C leaves the mixer silent.
  .venv\\Scripts\\python.exe -X utf8 tests/petz/check_browser_music_box_two_boxes.py --runtime worker --out local/two-boxes/worker
"""
import argparse, json, sys, threading, time
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]; sys.path.insert(0, str(ROOT))
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.check_browser_native_salon_towel import activated_start as start
from tests.petz.check_browser_native_goto import travel
from tests.petz.check_browser_native_scene_soak import Session
from tests.petz.check_browser_native_garden import CASE_ROW, centre
from tests.petz.check_browser_native_flower_seeds import NAV
from tests.petz.native_application_context import native, application_worker, wait_native
from tests.petz.check_browser_native_options import open_general, DIALOG
from tests.petz.check_browser_native_family_mode_upgrade import close_game

HOLES = "R=>R.owners.heap.bytes(R.owners.world.getShlGlobals(),0x3ef,1)[0]===1"
# Every Music Box in the room (keyed by its mixer) and every Songz sound in the game's sound cache.
BOXES = r"""async R=>{const{nativeFamilyRoomToyKind}=await import('/petz/native-family-room-toy-construction.js');const{nativeSoundCacheStorage}=await import('/petz/native-sound-cache-storage.js');const{world:w,heap:h,manager:m,audio}=R.owners;
 const boxes=m.actors.slice(0,m.actorCount).filter(a=>a&&nativeFamilyRoomToyKind(a.execution?.field0)==='musicbox').map(a=>{const s=a.execution,b=h.bytes(s.field3cb4,s.field3ca8*256,256),path=String.fromCharCode(...b.subarray(0,b.indexOf(0)));
  return{mixer:h.token(s.field28)>>>0,index:s.field3ca8,song:path.slice(path.lastIndexOf('\\')+1,-4),playing:s.flag3c72,sound:s.flag3c74,open:s.flag3c71,inArea:s.field3b64===w.global66a820,lid:[s.field3c78,s.field3c7c,s.field3c80,s.field3c84],button:[s.field3c88,s.field3c8c,s.field3c90,s.field3c94],rect:[s.field140,s.field144,s.field148,s.field14c]};});
 const c=nativeSoundCacheStorage(w.getNativeSoundMixerGlobals()),songs=[];for(let i=0;i<c.count;i++){const row=c.slots[i],name=String(row.field0);if(!name.toLowerCase().includes('\\songz\\'))continue;const handle=Array.from(row.handle);songs.push({slot:i,name:name.slice(name.lastIndexOf('\\')+1,-4),owner:handle[3]>>>0,identity:handle[4]>>>0,playing:!!audio.inspect(row.field120).playing});}
 return{boxes,songs};}"""


def run(browser, origin, runtime, out):
    context = browser.new_context(viewport={'width': 1200, 'height': 900}); result = {'runtime': runtime, 'checks': []}; page = None
    try:
        page, errors, poll, tick = start(context, origin, runtime); assert ('worker' if application_worker(page) else 'main') == runtime
        session = Session.__new__(Session); session.page = page; session.context = context; session.errors = errors; session.notices = []; session.dialogs = []; session.log = print; session.limited = True; session.runtime = runtime
        if not native(page, HOLES):
            open_general(page); box = page.locator(DIALOG + ' [data-native-control-id="1019"]'); box.wait_for(state='visible'); box.click()
            page.locator(DIALOG).get_by_label('Close window', exact=True).click(); page.locator(DIALOG).wait_for(state='detached'); wait_native(page, HOLES)
        travel(page, poll, tick, 'global66aacc', 0x3c90, 'Family Room')
        panel = page.locator('[data-jukebox]'); status = lambda: panel.locator('[role=status]').inner_text()

        def case_row():
            row = native(page, CASE_ROW, 'Music Box.toy')
            for _ in range(4):
                if row: break
                nav = native(page, NAV, 'Music Box.toy'); assert nav['index'] >= 0, nav; session.move(*centre(nav['knob'])); page.mouse.down(); session.wait(3)
                for _ in range(6):
                    nav = native(page, NAV, 'Music Box.toy'); target = min(nav['max'] - .1, nav['index'] // nav['columns'] + .5); session.move(nav['start'] + (nav['end'] - nav['start']) * target / nav['max'], centre(nav['knob'])[1], 1)
                    if native(page, CASE_ROW, 'Music Box.toy'): break
                page.mouse.up(); session.wait(5); row = native(page, CASE_ROW, 'Music Box.toy')
            assert row, 'no Music Box in the Case'; return row
        def state():
            s = native(page, BOXES); assert not errors, errors; return s
        def box(mixer): return next(b for b in state()['boxes'] if b['mixer'] == mixer)
        def sounding(s=None): return sorted((x['name'], x['identity']) for x in (s or state())['songs'] if x['playing'])
        def until(predicate, what, limit=15):
            deadline = time.monotonic() + limit
            while True:
                s = state()
                if predicate(s): return s
                assert time.monotonic() < deadline, {'timeout': what, 'boxes': s['boxes'], 'songs': s['songs']}; page.wait_for_timeout(100)
        def take(x, y):
            """A box from the Case to (x, y); returns its mixer, the key of that box from here on."""
            before = {b['mixer'] for b in state()['boxes']}; row = case_row(); session.move(row['x'], row['y']); page.mouse.down(); session.wait(3); session.move(x, y, steps=12, ticks=6); page.mouse.up(); session.wait(30); session.rest()
            new = [b for b in state()['boxes'] if b['mixer'] not in before]; assert len(new) == 1 and new[0]['inArea'], new; return new[0]['mixer']
        def click(rect): session.move(*centre(rect), ticks=0); page.mouse.down(); page.wait_for_timeout(150); page.mouse.up()
        def lid(mixer):
            was = box(mixer)['open']; click(box(mixer)['lid']); until(lambda s: next(b for b in s['boxes'] if b['mixer'] == mixer)['open'] != was, 'lid'); session.wait(6); session.rest()
        def open_panel(mixer):
            click(box(mixer)['button']); panel.wait_for(state='visible', timeout=10000); page.wait_for_timeout(500)
        def close_panel(): page.keyboard.press('Escape'); panel.wait_for(state='detached')
        def pick(mixer, name):
            open_panel(mixer); panel.get_by_role('option', name=name, exact=True).click(); until(lambda s: next(b for b in s['boxes'] if b['mixer'] == mixer)['song'] == name, 'pick ' + name); close_panel()
        def loop_from_lid(mixer, name):
            """The box's lid plays name looping: pick it in the Jukebox, shut the lid, open it again (the lid plays the current song)."""
            if not box(mixer)['open']: lid(mixer)
            pick(mixer, name); lid(mixer); lid(mixer); s = until(lambda s: (name, mixer) in sounding(s), name + ' from the lid'); b = box(mixer); assert b['song'] == name and b['playing'] and b['sound'], b; return s
        def check(name, value=None): result['checks'].append(name); print('ok', name, flush=True); page.screenshot(path=str(out / f'{runtime}-{len(result["checks"]):02d}.png')); return value
        silent = lambda what: until(lambda s: not sounding(s), what)

        a = take(700, 500); b = take(880, 560); assert a != b and len(state()['boxes']) == 2; check('two Music Boxes from the Case, a mixer each')
        # The reported bug: a shut box whose song keeps playing.
        lid(a); pick(a, 'Rock'); until(lambda s: sounding(s) == [('Rock', a)], 'A plays Rock'); lid(a); silent('A shut')
        lid(b); pick(b, 'Rock'); until(lambda s: sounding(s) == [('Rock', b)], 'B plays Rock from the panel'); lid(b); silent('B shut after the panel played')
        s = loop_from_lid(b, 'Rock'); assert sounding(s) == [('Rock', b)], sounding(s)
        rows = [x for x in s['songs'] if x['name'] == 'Rock']; assert sorted((x['owner'], x['identity'], x['playing']) for x in rows) == sorted([(a, a, False), (b, b, True)]), rows
        lid(b); silent('B shut'); page.wait_for_timeout(2000); assert not sounding() and not box(b)['playing']; check('B on the song A loaded: its own cache row; shut, the mixer is silent')
        # Back into the Case while it plays (picked up by its bowl, between the lid and the button).
        lid(b); until(lambda s: sounding(s) == [('Rock', b)], 'B plays again'); r = box(b); session.move((r['rect'][0] + r['rect'][2]) / 2, (r['lid'][3] + r['button'][1]) / 2); page.mouse.down(); session.wait(3); row = case_row(); session.move(row['x'] + 60, row['y'], steps=12, ticks=6); page.mouse.up(); session.wait(30); session.rest()
        s = until(lambda s: len(s['boxes']) == 1, 'B is in the Case'); assert not sounding(s), ('a song outlived its box', sounding(s)); page.wait_for_timeout(3000); assert not sounding() and state()['boxes'][0]['mixer'] == a
        check('a playing box put back into the Case: the mixer is silent')
        # One box after another: a new sprite on the song of a box that is gone.
        c = take(880, 560); assert c not in (a, b); s = loop_from_lid(c, 'Rock'); assert sounding(s) == [('Rock', c)], sounding(s)
        assert any(x['name'] == 'Rock' and x['identity'] == c and x['owner'] == c and x['playing'] for x in s['songs']), s['songs']
        lid(c); silent('C shut'); page.wait_for_timeout(2000); assert not sounding(); check('a new box on a gone box\'s song: its own cache row; shut, the mixer is silent')
        # Both at once; the Jukebox on one of them.
        loop_from_lid(a, 'TYenchbx_jingle'); loop_from_lid(c, 'Rock'); s = until(lambda s: sounding(s) == sorted([('TYenchbx_jingle', a), ('Rock', c)]), 'both play'); before = box(a)
        open_panel(c); assert status() == 'Playing'; names = panel.locator('[role=option]').all_inner_texts(); assert panel.locator('[role=option][aria-selected=true]').inner_text() == 'Rock'
        panel.get_by_role('button', name='Next', exact=True).click(); nxt = names[(names.index('Rock') + 1) % len(names)]; until(lambda s: sounding(s) == sorted([('TYenchbx_jingle', a), (nxt, c)]), 'Next on C')
        panel.get_by_role('button', name='Pause', exact=True).click(); until(lambda s: sounding(s) == [('TYenchbx_jingle', a)], 'Pause on C'); assert status() == 'Paused' and not box(c)['playing']
        panel.get_by_role('button', name='Play', exact=True).click(); until(lambda s: sounding(s) == sorted([('TYenchbx_jingle', a), (nxt, c)]), 'Play on C')
        assert panel.get_by_role('button', name='Repeat: all', exact=True).count() == 1; last = names[-1]; panel.get_by_role('option', name=last, exact=True).click(); until(lambda s: sounding(s) == sorted([('TYenchbx_jingle', a), (last, c)]), 'last track on C')
        until(lambda s: sounding(s) == sorted([('TYenchbx_jingle', a), (names[0], c)]), 'the list moves on by itself on C', limit=25); after = box(a)
        assert (after['song'], after['playing'], after['sound'], after['open']) == (before['song'], 1, 1, 1) == ('TYenchbx_jingle', 1, 1, 1), ('C\'s panel left A alone', before, after); close_panel()
        check('the Jukebox on C (pick, Next, Pause, Play, automatic advance) leaves A\'s track, state and song alone')
        open_panel(a); assert panel.locator('[role=option][aria-selected=true]').inner_text() == 'TYenchbx_jingle' and status() == 'Playing'
        panel.get_by_role('button', name='Pause', exact=True).click(); until(lambda s: len(sounding(s)) == 1 and sounding(s)[0][1] == c, 'Pause on A'); assert status() == 'Paused' and box(c)['playing'] and not box(a)['playing']
        panel.get_by_role('button', name='Play', exact=True).click(); until(lambda s: sorted(x[1] for x in sounding(s)) == sorted([a, c]), 'Play on A'); close_panel()
        check('the Jukebox opened on A shows and pauses A only')
        # Repeat is one setting for both boxes: a change made in C's panel reaches A's playing song.
        song = lambda s, mixer: next(x for x in s['boxes'] if x['mixer'] == mixer)['song']
        open_panel(a); panel.get_by_role('button', name='Repeat: all', exact=True).click(); panel.get_by_role('button', name='Repeat: one', exact=True).wait_for()
        panel.get_by_role('option', name='LovePiano', exact=True).click(); until(lambda s: ('LovePiano', a) in sounding(s), 'A repeats LovePiano'); close_panel()
        open_panel(c); panel.get_by_role('option', name=last, exact=True).click(); until(lambda s: (last, c) in sounding(s), 'C repeats the last track')
        page.wait_for_timeout(8000); assert sounding() == sorted([('LovePiano', a), (last, c)]), ('Repeat one: both repeat past their ends', sounding())
        panel.get_by_role('button', name='Repeat: one', exact=True).click(); panel.get_by_role('button', name='Repeat: off', exact=True).click(); panel.get_by_role('button', name='Repeat: all', exact=True).wait_for()
        until(lambda s: song(s, a) != 'LovePiano' and song(s, c) != last, 'Repeat all from the panel of C: both lists move on', limit=25); assert sorted(x[1] for x in sounding()) == sorted([a, c]), sounding(); close_panel()
        check('Repeat changed in the panel of C reaches the playing song of A: both repeat, then both lists move on')
        lid(a); s = until(lambda s: len(sounding(s)) == 1 and sounding(s)[0][1] == c, 'A shut, C plays on'); assert box(c)['playing'] and box(c)['sound']
        lid(c); silent('C shut'); page.wait_for_timeout(2000); assert not sounding() and not any(x['playing'] or x['open'] for x in state()['boxes']); check('shutting A leaves C\'s song; both shut, the mixer is silent')
        assert not errors, errors; result['close'] = close_game(page, poll); result['status'] = 'passed'; return result
    except BaseException as error:
        result['status'] = 'failed'; result['error'] = repr(error); error.add_note(f'check_browser_music_box_two_boxes failed on the {runtime} runtime')
        if page:
            try: page.screenshot(path=str(out / f'failure-{runtime}.png')); result['failureState'] = native(page, BOXES)
            except Exception as capture: result['captureError'] = repr(capture)
        raise
    finally:
        (out / f'evidence-{runtime}.json').write_text(json.dumps(result, indent=1, default=str), encoding='utf-8'); context.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__); parser.add_argument('--runtime', choices=['main', 'worker', 'both'], default='both'); parser.add_argument('--out', type=Path, required=True); args = parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    base = handler_for(load_project_assets(), runtime_config={'hidden': [], 'disabled': [], 'skipPregame': True})
    class Handler(base):
        def log_message(self, *args): pass
    server = PetzHTTPServer(('127.0.0.1', 0), Handler); threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as pw:
            browser = pw.chromium.launch(channel='msedge', headless=True, args=['--disable-gpu'])
            try:
                for runtime in (['main', 'worker'] if args.runtime == 'both' else [args.runtime]):
                    print(json.dumps(run(browser, f'http://127.0.0.1:{server.server_port}', runtime, args.out), default=str), flush=True)
            finally:
                browser.close()
    finally:
        server.shutdown(); server.server_close()


if __name__ == '__main__':
    main()
