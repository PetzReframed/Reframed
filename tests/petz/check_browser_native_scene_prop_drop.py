"""Drop a toy onto scene props with real input on the production page.

PETZ_SKIP_PREGAME starts the page in the Adoption Center. For each --scene
(default Haunted Mansion, Fantasy Castle, AsianTemple) the check travels there
through Go To (the Adoption Center's button from there, the Case's elsewhere;
--scene "Adoption Center" first stays in the starting scene), takes the
first toy lying in the Area (a Toyz module child of the Area, not under the
open Case) that a press picks up and, for up to three of the scene module's own sprites hosted by the Area with a drawn
rectangle on screen, presses the toy at the centre of its rectangle, drags it
with the page mouse to the centre of the prop's rectangle and releases it.
At least one press per scene must put the toy (or the treat a treat box hands
out) in the cursor (+3c38) while it is dragged; a later press can miss a toy
still falling. Each release runs the dropped sprite's drop-target search
(AlpoSprite input 4a7070), which asks every Area candidate its +1bc
GetIsInside and +1a4 GetDropTest. The toy must stay live, and the page,
worker and runtime must report no error. --runtime main pins the main thread."""
import argparse, json, threading, time
from pathlib import Path
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets, ASSET_ROOT
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.native_application_context import native
from tests.petz.check_browser_native_goto import AREA, SNAPSHOT, travel
from tests.petz.check_browser_native_kitchen_interaction import POINT, centre

# The Area's direct children (container, table rva, token and drawn rectangle +140) and what
# the sprites the cursor (66a338) holds (+3c38, the drop search's own test).
STATE = """R=>{const {world,heap}=R.owners,area=world.global66a820,rect=a=>{const b=heap.bytes(a,0x140,16),d=new DataView(b.buffer,b.byteOffset,16);return[0,4,8,12].map(n=>d.getInt32(n,true));};
 const kids=Array.from({length:area.field114},(_,i)=>heap.readPointer(area.field110,i*4)).filter(Boolean);
 const live=new Set(R.owners.manager.actors.slice(0,R.owners.manager.actorCount).filter(Boolean).map(a=>heap.token(a)));
 const cursor=world.global66a338,held=R.owners.manager.actors.slice(0,R.owners.manager.actorCount).filter(a=>a&&a.execution.field3c38===cursor).map(a=>a.execution.field0?.module?.container??'EXE');
 return{tick:world.getShlGlobals().field368,live:[...live],held,children:kids.map(a=>{const t=a.execution.field0;return{token:heap.token(a),container:t?.module?.container??'EXE',rva:t?.rva??t?.address??null,rect:rect(a),inArea:a.execution.field3b64===area};})};}"""


def run(browser, origin, runtime, scenes):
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
                if page.evaluate(expression, arg): return
                page.wait_for_timeout(50)
            raise AssertionError('Timed out waiting for ' + expression)

        tick = lambda: page.evaluate(SNAPSHOT)['tick']
        ticks = lambda n: poll("t=>entryModule.applicationSession.snapshot().application.tick>=t", tick() + n)

        def mouse(point):
            p = native(page, POINT, point); page.mouse.move(p['x'], p['y'])

        def drag(scene, toy, now, prop):
            start, target = centre(now['rect']), centre(prop['rect'])
            mouse(start); page.mouse.down(); ticks(3)
            for step in range(1, 9):
                mouse([start[0] + (target[0] - start[0]) * step // 8, start[1] + (target[1] - start[1]) * step // 8]); ticks(1)
            during = native(page, STATE); moved = next((c for c in during['children'] if c['token'] == toy['token']), None)
            page.mouse.up(); ticks(10)
            after = native(page, STATE)
            assert toy['token'] in after['live'], {'scene': scene, 'prop': prop, 'after': after}
            mouse([10, 10]); ticks(5)
            return {'prop': [prop['container'], prop['rva']], 'from': now['rect'], 'held': moved and moved['rect'], 'cursorHeld': during['held'], 'after': next((c['rect'] for c in after['children'] if c['token'] == toy['token']), 'held or hosted elsewhere')}

        poll("()=>{const s=entryModule.applicationSession.snapshot();return s.phase==='playing'&&s.application.tick>=20;}")
        out = {'runtime': 'worker' if any(w.url.split('?')[0].endswith('/petz/browser-native-application-worker.js') for w in page.workers) else 'main', 'scenes': []}
        on_screen = lambda r: r[2] > r[0] and r[3] > r[1] and 0 <= (r[0] + r[2]) // 2 < 1020 and 0 <= (r[1] + r[3]) // 2 < 683
        for n, scene in enumerate(scenes):
            current = native(page, AREA)
            if current == 'Adoption Center' and scene != current: travel(page, poll, tick, 'global66aacc', 0x3c90, scene)
            elif scene != current: travel(page, poll, tick, 'global66ab54', 0x3ca4, scene)
            ticks(30)
            state = native(page, STATE)
            # Not under the open Case (Sprite_Case 5ba5c8), which takes the press.
            cases = [c['rect'] for c in state['children'] if c['container'] == 'EXE' and c['rva'] == 0x5ba5c8]
            under = lambda r: any(k[0] <= centre(r)[0] < k[2] and k[1] <= centre(r)[1] < k[3] for k in cases)
            toys = [c for c in state['children'] if c['container'].startswith('Toyz/') and on_screen(c['rect']) and not under(c['rect'])]
            props = [c for c in state['children'] if c['container'] == f'Area/{scene}.env' and on_screen(c['rect'])]
            assert toys, {'scene': scene, 'children': state['children']}
            assert props, {'scene': scene, 'children': state['children']}
            drops = []
            # A toy whose press puts nothing in the cursor gives way to the next; a treat box hands
            # out a treat, which is then the dropped sprite.
            for toy in toys:
                drops = []
                for prop in props[:3]:
                    now = next((c for c in native(page, STATE)['children'] if c['token'] == toy['token']), None)
                    if now is None: break
                    drops.append(drag(scene, toy, now, prop))
                    if not drops[0]['cursorHeld']: break
                if drops and drops[0]['cursorHeld']: break
            assert drops and any(d['cursorHeld'] for d in drops), {'scene': scene, 'toys': toys, 'drops': drops}
            out['scenes'].append({'scene': scene, 'toy': toy['container'], 'props': len(props), 'drops': drops})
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
    parser.add_argument('--assets-dir', type=Path, default=ASSET_ROOT)
    args = parser.parse_args()
    base = handler_for(load_project_assets(args.assets_dir), application_bundle_root=args.assets_dir / 'native-application', runtime_config={'hidden': [], 'disabled': [], 'skipPregame': True})

    class Handler(base):
        def log_message(self, *a): pass

    server = PetzHTTPServer(('127.0.0.1', 0), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel='msedge', headless=True)
            try:
                print(json.dumps(run(browser, f'http://127.0.0.1:{server.server_port}', args.runtime, args.scene or ['Haunted Mansion', 'Fantasy Castle', 'AsianTemple'])), flush=True)
            finally:
                browser.close()
    finally:
        server.shutdown(); server.server_close()


if __name__ == '__main__':
    main()
