"""Enchanted Boxes: a box always stops its own jingle, also after another box loaded it.

Original defect fixed (web/petz/native-enchanted-box-phases.js), the same as the Music Box's (web/petz/native-music-box.js playSong):
the sound cache replays a row with the same owner word, effects and file name whichever sprite's mixer made it
(CDxSound::PlayCachedSound 42f520), while a box stops only the rows its own mixer made (StopMySounds 4315a0). The
Enchanted Box started its looping jingle with owner 0, so a second box, or a box taken out after another was put away,
replayed the first one's row and could not stop it: the jingle looped on with the box shut and with the box in the Case.
Real input on the production page, an empty profile, no pets; Mouse Holes Closed; the Enchanted Box is not in a new
Case, so Cheat Options > Toys > Unlock supported toys puts it there. "Silent" means that no TYenchbx_jingle sound in the
game's sound cache is playing on the page. Two boxes are taken from the Case into the Family Room.
- A is opened by a press: one jingle, from a cache row A's own mixer made. A shut: silent.
- B opened: one jingle, from a row of B's mixer (A's row stays stopped). B shut: silent.
- Both open: two jingles. A shut: B's plays on. B is dragged into the Case: silent at once and three seconds later.
- A new box C from the Case (a new sprite) opened: its own row, not a gone box's. Shut: silent. Into the Case: silent.
  .venv\\Scripts\\python.exe -X utf8 tests/petz/check_browser_enchanted_box_jingle.py --runtime worker --out local/enchanted-box/worker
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
from tests.petz.check_browser_native_options import open_general, menu, DIALOG
from tests.petz.check_browser_native_family_mode_upgrade import close_game

TOY = 'Enchanted Box.toy'
HOLES = "R=>R.owners.heap.bytes(R.owners.world.getShlGlobals(),0x3ef,1)[0]===1"
BUSY = "()=>document.querySelector('[data-browser-options=cheat] [role=dialog]')?.getAttribute('aria-busy')==='false'"
# The Enchanted Boxes in the room (keyed by their mixer) and every jingle playing from the game's sound cache.
BOXES = r"""async R=>{const{isNativeEnchantedBoxTable,isNativeHauntedBoxTable}=await import('/petz/native-enchanted-box-construction.js');const{nativeSoundCacheStorage}=await import('/petz/native-sound-cache-storage.js');const{world:w,heap:h,manager:m,audio}=R.owners;
 const boxes=m.actors.slice(0,m.actorCount).filter(a=>a&&isNativeEnchantedBoxTable(a.execution?.field0)&&!isNativeHauntedBoxTable(a.execution.field0)&&a.execution.field3b64===w.global66a820).map(a=>{const s=a.execution;return{mixer:h.token(s.field28)>>>0,open:s.flag3c91,request:s.flag3c90,press:[s.field3c94,s.field3c98,s.field3c9c,s.field3ca0],rect:[s.field140,s.field144,s.field148,s.field14c]};});
 const c=nativeSoundCacheStorage(w.getNativeSoundMixerGlobals()),jingles=[];for(let i=0;i<c.count;i++){const row=c.slots[i],name=String(row.field0).toLowerCase(),handle=Array.from(row.handle);if(name.endsWith('\\tyenchbx_jingle.wav')&&audio.inspect(row.field120).playing)jingles.push({slot:i,owner:handle[3]>>>0,identity:handle[4]>>>0});}
 return{boxes,jingles};}"""


def run(browser, origin, runtime, out):
    context = browser.new_context(viewport={'width': 1200, 'height': 900}); result = {'runtime': runtime, 'checks': []}; page = None
    try:
        page, errors, poll, tick = start(context, origin, runtime); assert ('worker' if application_worker(page) else 'main') == runtime
        session = Session.__new__(Session); session.page = page; session.context = context; session.errors = errors; session.notices = []; session.dialogs = []; session.log = print; session.limited = True; session.runtime = runtime
        if not native(page, HOLES):
            open_general(page); box = page.locator(DIALOG + ' [data-native-control-id="1019"]'); box.wait_for(state='visible'); box.click()
            page.locator(DIALOG).get_by_label('Close window', exact=True).click(); page.locator(DIALOG).wait_for(state='detached'); wait_native(page, HOLES)
        menu(page, '^Cheat Options'); cheats = page.locator('[data-browser-options="cheat"]'); cheats.wait_for(state='visible'); poll(BUSY); cheats.get_by_role('tab', name='Toys', exact=True).click()
        cheats.get_by_role('button', name='Unlock supported toys', exact=True).click(); poll(BUSY); assert cheats.locator('[role=alert]').inner_text() == ''; cheats.get_by_role('button', name='Close window', exact=True).click(); cheats.wait_for(state='detached')
        travel(page, poll, tick, 'global66aacc', 0x3c90, 'Family Room')

        def case_row():
            row = native(page, CASE_ROW, TOY)
            for _ in range(4):
                if row: break
                nav = native(page, NAV, TOY); assert nav['index'] >= 0, nav; session.move(*centre(nav['knob'])); page.mouse.down(); session.wait(3)
                for _ in range(6):
                    nav = native(page, NAV, TOY); target = min(nav['max'] - .1, nav['index'] // nav['columns'] + .5); session.move(nav['start'] + (nav['end'] - nav['start']) * target / nav['max'], centre(nav['knob'])[1], 1)
                    if native(page, CASE_ROW, TOY): break
                page.mouse.up(); session.wait(5); row = native(page, CASE_ROW, TOY)
            assert row, 'no Enchanted Box in the Case'; return row
        def state():
            s = native(page, BOXES); assert not errors, errors; return s
        def box(mixer): return next(b for b in state()['boxes'] if b['mixer'] == mixer)
        def jingles(s=None): return sorted(x['identity'] for x in (s or state())['jingles'])
        def until(predicate, what, limit=15):
            deadline = time.monotonic() + limit
            while True:
                s = state()
                if predicate(s): return s
                assert time.monotonic() < deadline, {'timeout': what, **s}; page.wait_for_timeout(100)
        def take(x, y):
            before = {b['mixer'] for b in state()['boxes']}; row = case_row(); session.move(row['x'], row['y']); page.mouse.down(); session.wait(3); session.move(x, y, steps=12, ticks=6); page.mouse.up(); session.wait(30); session.rest()
            new = [b for b in state()['boxes'] if b['mixer'] not in before]; assert len(new) == 1, new; return new[0]['mixer']
        def toggle(mixer):
            """Presses the box until its lid has changed (its first presses after it is put down only count)."""
            was = box(mixer)['open']; deadline = time.monotonic() + 30
            while box(mixer)['open'] == was:
                assert time.monotonic() < deadline, ('the lid did not change', box(mixer))
                if not box(mixer)['request']: session.move(*centre(box(mixer)['press']), ticks=0); page.mouse.down(); page.wait_for_timeout(150); page.mouse.up()
                session.wait(8)
            session.rest()
        def put_away(mixer):
            r = box(mixer)['rect']; session.move((r[0] + r[2]) / 2, r[3] - 8); page.mouse.down(); session.wait(3); row = case_row(); session.move(row['x'] + 60, row['y'], steps=12, ticks=6); page.mouse.up(); session.wait(30); session.rest()
            return until(lambda s: all(b['mixer'] != mixer for b in s['boxes']), 'the box is in the Case')
        def check(name): result['checks'].append(name); print('ok', name, flush=True); page.screenshot(path=str(out / f'{runtime}-{len(result["checks"]):02d}.png'))
        def silent(what): until(lambda s: not jingles(s), what); page.wait_for_timeout(1500); assert not jingles(), (what, state())
        own = lambda s, mixers: sorted((x['owner'], x['identity']) for x in s['jingles']) == sorted((m, m) for m in mixers)

        a = take(700, 500); b = take(880, 560); assert a != b; check('two Enchanted Boxes from the Case, a mixer each')
        toggle(a); until(lambda s: own(s, [a]), 'A plays its own row'); toggle(a); silent('A shut')
        toggle(b); until(lambda s: own(s, [b]), 'B plays its own row'); toggle(b); silent('B shut'); check('B after A: its own cache row; shut, silent')
        toggle(a); toggle(b); until(lambda s: own(s, [a, b]), 'both play'); toggle(a); until(lambda s: own(s, [b]), 'A shut, B plays on'); page.wait_for_timeout(1500); assert jingles() == [b] and box(b)['open']
        s = put_away(b); assert not jingles(s), ('a jingle outlived its box', s); page.wait_for_timeout(3000); assert not jingles() and [x['mixer'] for x in state()['boxes']] == [a]; check('both open are two jingles; shutting A leaves B; B into the Case: silent')
        c = take(880, 560); assert c not in (a, b); toggle(c); until(lambda s: own(s, [c]), 'C plays its own row'); toggle(c); silent('C shut'); s = put_away(c); assert not jingles(s); page.wait_for_timeout(3000); assert not jingles()
        check('a new box after one was put away: its own cache row; shut and in the Case, silent')
        assert not errors, errors; result['close'] = close_game(page, poll); result['status'] = 'passed'; return result
    except BaseException as error:
        result['status'] = 'failed'; result['error'] = repr(error); error.add_note(f'check_browser_enchanted_box_jingle failed on the {runtime} runtime')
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
