"""Open a Kitchen cabinet, turn a tap and open a window with real input on the production page.

PETZ_SKIP_PREGAME starts the page in the Adoption Center; the check travels to
the Kitchen through Go To (as check_browser_native_scene_travel.py does) and
then presses, with the page mouse, at points computed from each sprite's own
rectangles:

- a cabinet's shut-door rectangle (Sprite_Cabn +3c60..+3c6c, RunClicks 4df870):
  the cabinet's state +353c must become 2 (open);
- the hot-tap handle (Kitchen +c8c, the window class 10001110 with +3c6c set;
  RunClicks 10001600): its +3c60 must become 1, and the sink (+c80, RunUpdate
  10001ed0) must follow it into its warm byte +3c60;
- a window (Kitchen +c84) outside both handle strips' ClosedA frames: its open
  byte +3c60 must toggle.

A press is a mouse down, two world ticks, then a mouse up (Host::RunClicks reads
the fresh press, Shell +2da set and +2db clear). The page runs in its default
worker runtime; --runtime main pins the main thread."""
import argparse, json, threading, time
from pathlib import Path
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets, ASSET_ROOT
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.native_application_context import native
from tests.petz.check_browser_native_goto import SNAPSHOT, travel

# Page coordinates of a client point, and a snapshot of the Kitchen objects.
POINT = """(R,C,G,[x,y])=>{const {world,windows}=R.owners,client=windows.clientElement(world.getShlGlobals().field540),r=client.getBoundingClientRect();
 return{x:r.left+x*r.width/client.clientWidth,y:r.top+y*r.height/client.clientHeight};}"""
STATE = """R=>{const {world,heap}=R.owners,area=world.global66a820,byte=(a,o)=>heap.bytes(a,o,1)[0],rect=(a,o)=>{const d=new DataView(heap.bytes(a,o,16).buffer,heap.bytes(a,o,16).byteOffset,16);return[0,4,8,12].map(n=>d.getInt32(n,true));};
 const cabinets=[0xc6c,0xc70,0xc74,0xc78,0xc7c].map(o=>{const c=area['field'+o.toString(16)];return{offset:o,state:c.execution.field353c,shut:rect(c,0x3c60),open:rect(c,0x3c70)};});
 const sprite=o=>{const a=area['field'+o.toString(16)];return{offset:o,open:byte(a,0x3c60),handle:byte(a,0x3c6c),draw:rect(a,0x140)};};
 const sink=area.fieldc80;return{cabinets,windows:[sprite(0xc84),sprite(0xc88)],handles:[sprite(0xc8c),sprite(0xc90)],sink:{warm:byte(sink,0x3c60),cold:byte(sink,0x3c61)}};}"""
# The window's handle strips (+3c64, +3c68): their ClosedA frames, which the window's RunClicks ignores.
HANDLE_FRAMES = """async(R,C,G,offset)=>{const {createNativeFilmstripFrames}=await import('/petz/native-filmstrip-frames.js'),{createNativeHeapRecordViews}=await import('/petz/native-actor-storage.js');const {world,heap}=R.owners,w=world.global66a820['field'+offset.toString(16)],frames=createNativeFilmstripFrames(world);
 const out=[];for(const o of[0x3c64,0x3c68]){const strip=heap.readPointer(w,o);if(!strip)continue;const raw=heap.registerStackStorage(new Uint8Array(16));try{const r=frames.namedRectangle(strip,createNativeHeapRecordViews(heap,raw).record(0,16),'ClosedA');out.push([r.field0,r.field4,r.field8,r.fieldc]);}finally{heap.releaseStackStorage(raw);}}return out;}"""


def centre(r):
    return [(r[0] + r[2]) // 2, (r[1] + r[3]) // 2]


def inside(p, r):
    return r[0] <= p[0] < r[2] and r[1] <= p[1] < r[3]


def run(browser, origin, runtime):
    context = browser.new_context(viewport={'width': 1200, 'height': 900})
    try:
        page = context.new_page(); errors = []
        page.on('pageerror', lambda e: errors.append(getattr(e, 'stack', None) or str(e)))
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
        poll("()=>{const s=entryModule.applicationSession.snapshot();return s.phase==='playing'&&s.application.tick>=20;}")
        travel(page, poll, tick, 'global66aacc', 0x3c90, 'Kitchen')
        poll("t=>entryModule.applicationSession.snapshot().application.tick>=t", tick() + 20)

        def click(point):
            p = native(page, POINT, point)
            page.mouse.move(p['x'], p['y']); page.mouse.down()
            poll("t=>entryModule.applicationSession.snapshot().application.tick>=t", tick() + 2)
            page.mouse.up()
            poll("t=>entryModule.applicationSession.snapshot().application.tick>=t", tick() + 4)

        def wait(test, what):
            until = time.monotonic() + 30
            while not test(native(page, STATE)):
                if time.monotonic() > until: raise AssertionError({'interaction': what, 'state': native(page, STATE)})
                page.wait_for_timeout(100)
            return native(page, STATE)

        out = {'runtime': 'worker' if any(w.url.split('?')[0].endswith('/petz/browser-native-application-worker.js') for w in page.workers) else 'main'}
        before = native(page, STATE)
        # A cabinet (B, the first one under the counter) opens.
        cabinet = before['cabinets'][1]
        click(centre(cabinet['shut']))
        after = wait(lambda s: s['cabinets'][1]['state'] == 2, 'cabinet')
        out['cabinet'] = {'before': cabinet['state'], 'after': after['cabinets'][1]['state']}
        # The hot tap turns and the sink follows it.
        handle = before['handles'][0]
        click(centre(handle['draw']))
        after = wait(lambda s: s['handles'][0]['open'] == 1 and s['sink']['warm'] == 1, 'tap')
        out['tap'] = {'handle': after['handles'][0]['open'], 'sink': after['sink']}
        # A window opens: a point inside its rectangle outside both handle strips' ClosedA frames.
        window = before['windows'][0]
        avoid = native(page, HANDLE_FRAMES, window['offset'])
        r = window['draw']
        candidates = [[r[0] + (r[2] - r[0]) * i // 8, r[1] + (r[3] - r[1]) * j // 8] for j in (4, 3, 5, 2, 6) for i in (4, 3, 5, 2, 6)]
        point = next(p for p in candidates if not any(inside(p, a) for a in avoid))
        click(point)
        after = wait(lambda s: s['windows'][0]['open'] != window['open'], 'window')
        out['window'] = {'before': window['open'], 'after': after['windows'][0]['open'], 'point': point}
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
