"""Jack O'Lantern reactions to real pets in the Family Room, on the production page.

Reproduces a game stop: with pets in the room, the Jack's reaction +2ec
reached through the toy router (a gentle drop's PlayFoleySound +2a8 event 1)
failed on the first pet candidate's +10. This check imports the built test
male cat and female dog (made for the run, fresh browser storage),
admits both from the Case, unlocks the toys through Cheat Options, takes the
Jack O'Lantern out of the Case and drops it gently beside the pets again and
again, with the page mouse only. Nothing native is injected. It passes when
the Jack's own reaction cooldown stamp (+3c68) has advanced at least
--reactions times with no page, worker or runtime error, and reports the pets'
top goals and the Jack's scare flag (+3c6c) seen.

--runtime worker|main (default worker), --reactions N (default 3),
--minutes M (time budget, default 8)."""
import argparse, json, threading, time
from pathlib import Path
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets, ASSET_ROOT
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.native_application_context import native
from tests.petz.check_browser_native_scene_soak import Session, PAIRS, centre, build_session_pets, built_pets_folder
from tests.petz.check_browser_native_options import menu,unlock_supported_toys
from tests.petz.check_browser_native_garden import CASE_ROW
from tests.petz.check_browser_native_flower_seeds import NAV

JACK_GOALS = {9, 28, 47, 92, 105}  # the reaction's five goal arms
JACK = r"""async R=>{const {nativeFamilyRoomToyKind}=await import('/petz/native-family-room-toy-construction.js'),{isNativeBreedVtable}=await import('/petz/native-breed-startup-values.js');const {world:w,manager:m}=R.owners,area=w.global66a820,cursor=w.global66a338,all=m.actors.slice(0,m.actorCount).filter(a=>{try{return a&&a.execution.field0;}catch{return false;}});
 const jack=all.filter(a=>nativeFamilyRoomToyKind(a.execution.field0)==='jackolantern').map(a=>{const s=a.execution;return{stamp:s.field3c68,scare:s.flag3c6c,inArea:s.field3b64===area,held:s.field3c38===cursor,holder:s.field3c38===cursor?'cursor':s.field3c38?(isNativeBreedVtable(s.field3c38.execution?.field0)?'pet':'other'):null,rect:[s.field140,s.field144,s.field148,s.field14c]};});
 const pets=all.filter(a=>isNativeBreedVtable(a.execution.field0)).map(a=>{const s=a.execution;let goal=null,goals=[];try{goal=s.field3d50.field14[0].field4;goals=s.field3d50.field14.map(g=>g.field4);}catch{}return{id:s.field3694&65535,module:s.field0.module.container,goal,goals,inCurrentArea:s.field3b58?.fieldc===area};});
 return{tick:w.getShlGlobals().field368,jack,pets};}"""


def run(browser, origin, runtime, reactions, minutes, log):
    session = Session(browser, origin, runtime, [row['file'].name for row in build_session_pets(PAIRS['mixed'])], log)
    page = session.page; result = {'runtime': session.runtime, 'pets': PAIRS['mixed']}
    try:
        assert session.runtime == runtime
        session.admit_all(2); session.rest(); session.wait(40)
        menu(page, '^Cheat Options'); panel = page.locator('[data-browser-options="cheat"]'); panel.wait_for(state='visible')
        busy = "()=>document.querySelector('[data-browser-options=cheat] [role=dialog]')?.getAttribute('aria-busy')==='false'"
        session.poll(busy); unlock_supported_toys(panel); session.poll(busy)
        assert panel.locator('[role=alert]').inner_text() == ''; panel.get_by_role('button', name='Close window', exact=True).click()
        name = "Jack O'Lantern.toy"

        def take():
            """Takes the Jack out of the Case onto the cursor, scrolling the Case to its row."""
            row = native(page, CASE_ROW, name)
            for _ in range(3):
                if row: break
                nav = native(page, NAV, name); assert nav['index'] >= 0, nav
                x, y = centre(nav['knob']); session.move(x, y); page.mouse.down(); session.wait(3)
                for _ in range(8):
                    nav = native(page, NAV, name); x += (nav['index'] // nav['columns'] - nav['row']) * (nav['end'] - nav['start']) / nav['max']
                    session.move(x, y, steps=1); session.wait(5)
                    if native(page, CASE_ROW, name): break
                page.mouse.up(); session.wait(5); row = native(page, CASE_ROW, name)
            assert row, {'case': native(page, NAV, name)}
            session.move(row['x'], row['y']); page.mouse.down(); session.wait(3)
            assert any(j['held'] for j in native(page, JACK)['jack'])
        take()
        stamps, goals, scares, drops, retaken, holders = set(), [], set(), 0, 0, set()
        until = time.monotonic() + minutes * 60
        while time.monotonic() < until and len(stamps) < reactions:
            s = session.state(); here = [p for p in s['pets'] if p['inCurrentArea'] and p['rect']]
            x, y = centre(here[drops % len(here)]['rect']) if here else (s['transform']['width'] // 2, s['transform']['height'] // 2)
            x += 70 if drops % 2 else -70
            if s['case']: y = min(y, s['case'][1] - 60)
            jacks = native(page, JACK)['jack']; jack = next((j for j in jacks if j['inArea']), None)
            if jack is None:
                page.mouse.up(); session.wait(3); take(); retaken += 1
            elif not jack['held']:
                if jack['holder']: holders.add(jack['holder']); session.wait(20); log(json.dumps({'heldBy': jack['holder']})); continue
                session.move(*centre(jack['rect']), ticks=2); page.mouse.down(); session.wait(3)
                if not any(j['held'] for j in native(page, JACK)['jack']): page.mouse.up(); session.wait(5); log(json.dumps({'regrabMissed': jack['rect']})); continue
            session.move(x, y, steps=8, ticks=6); page.mouse.up(); drops += 1; session.rest()
            for _ in range(12):
                session.wait(10); j = native(page, JACK)
                for row in j['jack']:
                    if row['stamp']: stamps.add(row['stamp'])
                    scares.add(row['scare'])
                    if row['holder'] and row['holder'] != 'cursor': holders.add(row['holder'])
                goals.append([(p['module'].split('/')[-1], p['goal'], [g for g in p['goals'] if g in JACK_GOALS]) for p in j['pets'] if p['inCurrentArea']])
            log(json.dumps({'drops': drops, 'retaken': retaken, 'reactionStamps': sorted(stamps), 'scare': sorted(scares), 'holders': sorted(holders), 'goals': goals[-1]}))
        session.check()
        result.update({'drops': drops, 'retakenFromCase': retaken, 'heldBy': sorted(holders), 'reactionStamps': sorted(stamps), 'scareFlags': sorted(scares), 'topGoalsSeen': sorted({g for row in goals for _, g, _ in row if g is not None}), 'jackGoalsSeen': sorted({g for row in goals for _, _, ids in row for g in ids}), 'endTick': session.tick()})
        assert len(stamps) >= reactions, result
        print(json.dumps({'stage': 'jack-o-lantern-pets-accepted', 'result': result}), flush=True)
    finally:
        session.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    parser.add_argument('--runtime', choices=['worker', 'main'], default='worker')
    parser.add_argument('--reactions', type=int, default=3)
    parser.add_argument('--minutes', type=float, default=8)
    parser.add_argument('--out', type=Path, help='folder for the pets built for the run (default local/built-pets)')
    args = parser.parse_args()
    if args.out: built_pets_folder(args.out / 'pets')
    base = handler_for(load_project_assets(ASSET_ROOT), application_bundle_root=ASSET_ROOT / 'native-application', runtime_config={'hidden': [], 'disabled': [], 'skipPregame': False})

    class Handler(base):
        def log_message(self, *a): pass

    server = PetzHTTPServer(('127.0.0.1', 0), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    log = lambda line: print(time.strftime('%H:%M:%S ') + line, flush=True)
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel='msedge', headless=True)
            try: run(browser, f'http://127.0.0.1:{server.server_port}', args.runtime, args.reactions, args.minutes, log)
            finally: browser.close()
    finally:
        server.shutdown(); server.server_close()


if __name__ == '__main__':
    main()
