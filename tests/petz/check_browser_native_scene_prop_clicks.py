"""Press, drag and release every scene module prop with real input on the production page.

PETZ_SKIP_PREGAME starts the page in the Adoption Center. For each --scene
(default: every scene with module props) the check travels there through Go To
(the Adoption Center's button first, the Case's after), then, for every sprite
of the scene's own module hosted by the Area with a drawn rectangle (+140) on
screen and not under the open Case, presses at the centre of the rectangle,
drags 24 pixels over 6 updates, releases and waits 12 updates. Each press runs
AlpoSprite::RunClicks 4a7070 (or the class's own Host +0): a prop that keeps
+3667 (the Haunted Mansion's minute and hour hands) is grabbed through +220
SetGrabbing, the cursor asks +180 GetGrabCurs, the held update asks +1a0, and
the release asks +220, +298 SetVelocity, +1d0/+1d4 and +198/+19c, and every
Area candidate +1bc/+1a4. The page, worker and runtime must report no error.
In the Haunted Mansion the press on each clock hand must grab it (+3c38 is the
cursor while pressed, null after the release) and the hand's drawn rectangle
must be pinned back to the clock face after the release (Host +8 10002b80 /
10002710). A press that leaves the scene (a door) ends that scene's presses; the Wanted
Poster's picture picker is cancelled. Every sprite of the scene module the
Area hosts with +3667 must be among the pressed ones.
--runtime main pins the main-thread runtime. --with-pet first imports the built test male
cat, starts through the original Intro and admits it from the Case into the Family Room; Go To
then takes it along (MovePetz), so the pickup and drop events reach a pet."""
import argparse, json, sys, threading, time
from pathlib import Path
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets, ASSET_ROOT
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.native_application_context import native
from tests.petz.check_browser_native_goto import AREA, SNAPSHOT, PET, built_cat, travel
from tests.petz.native_case_admission_browser import admit_native_case_pet
from tests.petz.check_browser_native_kitchen_interaction import POINT, centre
CAT_FILE = None  # with --with-pet: the file of the cat built for the run (tests/petz/built_pets.py), under --out

SCENES = ['Haunted Mansion', 'Kitchen', 'Arabia', 'AsianTemple', 'Fantasy Castle', 'Circus', 'Wild West', 'South Seas',
          'Snow Scene', 'Beach', 'Back Yard', 'Salon']
# The Area's direct children: container, table rva, token, drawn rectangle +140, +3667 and whether the
# cursor (66a338) holds it (+3c38).
STATE = """R=>{const {world,heap}=R.owners,area=world.global66a820,rect=a=>{const b=heap.bytes(a,0x140,16),d=new DataView(b.buffer,b.byteOffset,16);return[0,4,8,12].map(n=>d.getInt32(n,true));};
 const kids=Array.from({length:area.field114},(_,i)=>heap.readPointer(area.field110,i*4)).filter(Boolean),cursor=world.global66a338;
 return{tick:world.getShlGlobals().field368,children:kids.map(a=>{const t=a.execution.field0;return{token:heap.token(a),container:t?.module?.container??'EXE',rva:t?.rva??t?.address??null,rect:rect(a),grab:heap.bytes(a,0x3667,1)[0],held:a.execution.field3c38===cursor};})};}"""
# Every live sprite of a module (the manager's actors): table rva, +3667 and whether the Area hosts it.
MODULE = """(R,C,G,container)=>{const {world,heap,manager}=R.owners;return manager.actors.slice(0,manager.actorCount).filter(a=>a&&a.execution.field0?.module?.container===container).map(a=>({rva:a.execution.field0.rva,grab:heap.bytes(a,0x3667,1)[0],inArea:a.execution.field3b64===world.global66a820}));}"""


def run(browser, origin, runtime, scenes, with_pet=False):
    context = browser.new_context(viewport={'width': 1200, 'height': 900})
    try:
        page = context.new_page(); errors = []
        page.on('pageerror', lambda e: errors.append(getattr(e, 'stack', None) or str(e)))
        page.on('worker', lambda w: w.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None))
        page.goto(origin + ('/petz/?runtime=main' if runtime == 'main' else '/petz/'))
        page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")
        notices = []

        def poll(expression, arg=None, timeout=240):
            until = time.monotonic() + timeout
            while time.monotonic() < until:
                state = page.evaluate(SNAPSHOT)
                if state['error'] or errors: raise RuntimeError(state['error'] or '\n'.join(errors))
                notice = page.locator('dialog[role=alertdialog][open]')
                if notice.count():
                    notices.append(notice.first.inner_text()); notice.first.get_by_role('button').first.click(); continue
                # The Wanted Poster's press opens the picture picker (Sprite_Pict 49f7c0): cancel it.
                picker = page.get_by_role('dialog', name='Select a Picture', exact=True)
                if picker.count() and picker.is_visible():
                    notices.append('Select a Picture'); picker.get_by_role('button', name='Cancel', exact=True).click(); continue
                if page.evaluate(expression, arg): return
                page.wait_for_timeout(50)
            raise AssertionError('Timed out waiting for ' + expression)

        tick = lambda: page.evaluate(SNAPSHOT)['tick']
        ticks = lambda n: poll("t=>entryModule.applicationSession.snapshot().application.tick>=t", tick() + n)

        def mouse(point):
            p = native(page, POINT, point); page.mouse.move(p['x'], p['y'])

        def find(token):
            return next((c for c in native(page, STATE)['children'] if c['token'] == token), None)

        def press(prop):
            start = centre(prop['rect'])
            mouse(start); page.mouse.down(); ticks(2)
            for step in range(1, 7):
                mouse([start[0] + 4 * step, start[1] + 4 * step]); ticks(1)
            during = find(prop['token'])
            page.mouse.up(); ticks(12)
            after = find(prop['token'])
            mouse([10, 10]); ticks(3)
            return {'prop': [prop['container'], prop['rva']], 'grab': prop['grab'], 'rect': prop['rect'],
                    'heldWhilePressed': bool(during and during['held']), 'heldAfter': bool(after and after['held']),
                    'rectAfter': after and after['rect']}

        if with_pet:
            page.locator('input[type=file]').set_input_files(CAT_FILE)
            page.get_by_role('status').filter(has_text='Pet imported.').wait_for(timeout=30000)
            page.get_by_role('button', name='Run', exact=True).click()
            intro, until = [], time.monotonic() + 240
            while time.monotonic() < until:
                state = page.evaluate(SNAPSHOT)
                if state['error'] or errors: raise RuntimeError(state['error'] or '\n'.join(errors))
                if state['phase'] == 'playing' and state['tick'] >= 20: break
                dialog = page.locator('[role=dialog]')
                if dialog.count():
                    identity = dialog.last.get_attribute('data-native-dialog-id')
                    if identity is not None and identity not in intro:
                        intro.append(identity)
                        for control in ('10001', '10002'):
                            button = dialog.last.locator(f'[data-native-control-id="{control}"]')
                            if button.count() and button.is_enabled(): button.click(); break
                page.wait_for_timeout(100)
        poll("()=>{const s=entryModule.applicationSession.snapshot();return s.phase==='playing'&&s.application.tick>=20;}")
        if with_pet:
            if native(page, AREA) != 'Family Room': travel(page, poll, tick, 'global66aacc', 0x3c90, 'Family Room')
            admissions, until = 0, time.monotonic() + 300
            while True:
                pets = native(page, PET)
                if len(pets) == 1 and pets[0]['inCurrentArea'] and pets[0]['state'] not in (13, 15, 16): break
                if time.monotonic() > until: raise AssertionError({'pet': pets, 'admissions': admissions})
                if not pets and admissions < 3: admit_native_case_pet(page, poll); admissions += 1
                page.wait_for_timeout(200)
        out = {'runtime': 'worker' if any(w.url.split('?')[0].endswith('/petz/browser-native-application-worker.js') for w in page.workers) else 'main', 'scenes': []}
        on_screen = lambda r: r[2] > r[0] and r[3] > r[1] and 0 <= (r[0] + r[2]) // 2 < 1020 and 0 <= (r[1] + r[3]) // 2 < 683
        for scene in scenes:
            current = native(page, AREA)
            if current == 'Adoption Center' and scene != current: travel(page, poll, tick, 'global66aacc', 0x3c90, scene)
            elif scene != current: travel(page, poll, tick, 'global66ab54', 0x3ca4, scene)
            ticks(30)
            state = native(page, STATE)
            # Not under the open Case (Sprite_Case 5ba5c8), which takes the press.
            cases = [c['rect'] for c in state['children'] if c['container'] == 'EXE' and c['rva'] == 0x5ba5c8]
            under = lambda r: any(k[0] <= centre(r)[0] < k[2] and k[1] <= centre(r)[1] < k[3] for k in cases)
            props = [c for c in state['children'] if c['container'] == f'Area/{scene}.env' and on_screen(c['rect']) and not under(c['rect'])]
            module = native(page, MODULE, f'Area/{scene}.env')
            # The Beach's clouds and plane can all be off screen; nothing there keeps +3667.
            assert props or not any(m['grab'] and m['inArea'] for m in module), {'scene': scene, 'module': module, 'children': state['children']}
            presses = []
            for prop in props:
                if native(page, AREA) != scene: break
                print(json.dumps({'scene': scene, 'pressing': [prop['container'], prop['rva']], 'rect': prop['rect'], 'grab': prop['grab']}), file=sys.stderr, flush=True)
                presses.append(press(prop))
            # Only a sprite that keeps +3667 is asked anything by the input phase; each such Area sprite was pressed.
            assert all(any(p['grab'] and p['prop'][1] == m['rva'] for p in presses) for m in module if m['grab'] and m['inArea']), {'module': module, 'presses': presses}
            out['scenes'].append({'scene': scene, 'props': len(props), 'module': module, 'presses': presses, 'pets': native(page, PET) if with_pet else None})
            if scene == 'Haunted Mansion':
                hands = [p for p in presses if p['grab']]
                assert len(hands) == 2, presses
                for hand in hands:
                    assert hand['heldWhilePressed'] and not hand['heldAfter'], hand
                    # Pinned back to the clock face (815, 85) by its Host +8 after the release.
                    assert hand['rectAfter'] == hand['rect'], hand
        ticks(20)
        out['notices'] = notices
        assert not errors, errors
        return out
    finally:
        context.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    parser.add_argument('--runtime', choices=['worker', 'main'], default='worker')
    parser.add_argument('--scene', action='append', help='a scene to visit, in order (repeatable)')
    parser.add_argument('--with-pet', action='store_true', help='admit the test male cat (built for the run) first and travel with it')
    parser.add_argument('--assets-dir', type=Path, default=ASSET_ROOT)
    parser.add_argument('--out', type=Path, default=Path(__file__).resolve().parents[2] / 'local' / 'scene-prop-clicks', help='folder for the cat built for the run')
    args = parser.parse_args()
    global CAT_FILE
    if args.with_pet: CAT_FILE = built_cat(args.out)
    base = handler_for(load_project_assets(args.assets_dir), application_bundle_root=args.assets_dir / 'native-application', runtime_config={'hidden': [], 'disabled': [], 'skipPregame': not args.with_pet})

    class Handler(base):
        def log_message(self, *a): pass

    server = PetzHTTPServer(('127.0.0.1', 0), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel='msedge', headless=True)
            try:
                print(json.dumps(run(browser, f'http://127.0.0.1:{server.server_port}', args.runtime, args.scene or SCENES, args.with_pet)), flush=True)
            finally:
                browser.close()
    finally:
        server.shutdown(); server.server_close()


if __name__ == '__main__':
    main()
