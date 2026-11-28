"""Take the Cheese out of a Kitchen cabinet with real input on the production page.

PETZ_SKIP_PREGAME starts the page in the Adoption Center; the check travels to
the Kitchen through Go To, opens cabinet A (Kitchen +c6c) by pressing its
shut-door rectangle, then presses the Cheese (Toyz/Cheese.toy, cabinet cell 2)
at the centre of its own drawn rectangle, drags it with the page mouse to the
floor and releases it. The Cheese must follow the mouse, leave the cabinet's
Host, join the Kitchen Area and stay live through forty further world updates,
with no page, worker or runtime errors. The page runs in its default worker
runtime; --runtime main pins the main thread."""
import argparse, json, threading, time
from pathlib import Path
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets, ASSET_ROOT
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.native_application_context import native
from tests.petz.check_browser_native_goto import SNAPSHOT, travel
from tests.petz.check_browser_native_kitchen_interaction import POINT, centre

# Cabinet A, its Host children and the Cheese (wherever it now is).
STATE = """R=>{const {world,heap}=R.owners,area=world.global66a820,rect=(a,o)=>{const b=heap.bytes(a,o,16),d=new DataView(b.buffer,b.byteOffset,16);return[0,4,8,12].map(n=>d.getInt32(n,true));};
 const cabinet=area.fieldc6c,c=cabinet.execution,host=c.field3430,cells=Array.from({length:host.field114},(_,i)=>heap.readPointer(host.field110,i*4));
 const manager=R.owners.manager,all=manager.actors.slice(0,manager.actorCount).filter(Boolean),cheese=all.filter(a=>a.execution.field0?.module?.container==='Toyz/Cheese.toy');
 const row=a=>({token:heap.token(a),rect:rect(a,0x140),inArea:a.execution.field3b64===area,inCabinet:cells.includes(a),cell:cells.indexOf(a),areaChild:Array.from({length:area.field114},(_,i)=>heap.readPointer(area.field110,i*4)).includes(a)});
 return{tick:world.getShlGlobals().field368,cabinet:{state:c.field353c,shut:rect(cabinet,0x3c60),open:rect(cabinet,0x3c70)},cheese:cheese.map(row)};}"""


def run(browser, origin, runtime):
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
        poll("()=>{const s=entryModule.applicationSession.snapshot();return s.phase==='playing'&&s.application.tick>=20;}")
        travel(page, poll, tick, 'global66aacc', 0x3c90, 'Kitchen')
        ticks(20)

        def mouse(point):
            p = native(page, POINT, point); page.mouse.move(p['x'], p['y'])

        out = {'runtime': 'worker' if any(w.url.split('?')[0].endswith('/petz/browser-native-application-worker.js') for w in page.workers) else 'main'}
        before = native(page, STATE)
        assert len(before['cheese']) == 1 and before['cheese'][0]['inCabinet'] and before['cheese'][0]['cell'] == 2, before
        # Cabinet A opens.
        mouse(centre(before['cabinet']['shut'])); page.mouse.down(); ticks(2); page.mouse.up(); ticks(4)
        until = time.monotonic() + 30
        while (opened := native(page, STATE))['cabinet']['state'] != 2:
            if time.monotonic() > until: raise AssertionError({'cabinet': opened})
            page.wait_for_timeout(100)
        # Press the Cheese, drag it down and to the right onto the floor, release.
        start = centre(opened['cheese'][0]['rect']); target = [320, 420]
        mouse(start); page.mouse.down(); ticks(3)
        for step in range(1, 13):
            mouse([start[0] + (target[0] - start[0]) * step // 12, start[1] + (target[1] - start[1]) * step // 12]); ticks(2)
        moved = native(page, STATE)
        page.mouse.up(); ticks(10)
        released = native(page, STATE)
        ticks(40)
        after = native(page, STATE)
        cheese = lambda s: s['cheese'][0]
        assert len(moved['cheese']) == 1 and cheese(moved)['rect'] != cheese(opened)['rect'], {'opened': opened, 'moved': moved}
        assert len(after['cheese']) == 1, after
        assert not cheese(after)['inCabinet'] and cheese(after)['inArea'] and cheese(after)['areaChild'], {'released': released, 'after': after}
        assert cheese(after)['token'] == cheese(before)['token'], (before, after)
        out.update({'before': cheese(before), 'opened': opened['cabinet'], 'moved': cheese(moved), 'released': cheese(released), 'after': cheese(after), 'ticks': [before['tick'], after['tick']]})
        out['notices'] = notices
        assert not errors, errors
        return out
    finally:
        context.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    parser.add_argument('--runtime', choices=['worker', 'main'], default='worker')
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
                print(json.dumps(run(browser, f'http://127.0.0.1:{server.server_port}', args.runtime)), flush=True)
            finally:
                browser.close()
    finally:
        server.shutdown(); server.server_close()


if __name__ == '__main__':
    main()
