"""Drag the native Kitchen suitcase by its real handle on the production page.

Travels through Go To, presses the open Case handle, moves it with real mouse
input, and releases it. Verifies actual holder and rectangle changes and thirty
subsequent world updates, with no page, worker or runtime errors.
"""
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
def centre(r):
    return [(r[0] + r[2]) // 2, (r[1] + r[3]) // 2]


def run(browser, origin, runtime):
    context = browser.new_context(viewport={'width': 1200, 'height': 900})
    try:
        page = context.new_page(); errors = []
        page.on('pageerror', lambda e: errors.append(getattr(e, 'stack', None) or str(e)))
        page.on('console',lambda m: errors.append(m.text) if m.type=='error' and not m.text.startswith('Failed to load resource:') else None)
        page.on('worker',lambda w:w.on('console',lambda m:errors.append(m.text) if m.type=='error' else None))
        page.goto(origin + ('/petz/?runtime=main' if runtime == 'main' else '/petz/'))
        page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")
        notices = []

        def poll(expression, arg=None, timeout=240):
            until = time.monotonic() + timeout
            while time.monotonic() < until:
                state = page.evaluate(SNAPSHOT)
                if state['error'] or errors: raise RuntimeError('\n'.join(([state['error']] if state['error'] else [])+errors))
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

        state_js="""R=>{const{world,heap}=R.owners,a=world.global66ab54,s=a.execution,raw=heap.bytes(a,0x3bb0,16),d=new DataView(raw.buffer,raw.byteOffset,16);return{handle:[0,4,8,12].map(i=>d.getInt32(i,true)),rect:[s.field140,s.field144,s.field148,s.field14c],size:s.field3c60,held:s.field3c38===world.global66a338,holder:s.field3c38!==null,tick:world.getShlGlobals().field368};}"""
        before=native(page,state_js);print(json.dumps({'beforeDrag':before}),flush=True)
        p=native(page,POINT,centre(before['handle']))
        page.mouse.move(p['x'],p['y']);page.mouse.down()
        poll("t=>entryModule.applicationSession.snapshot().application.tick>=t",tick()+3)
        held=native(page,state_js);print(json.dumps({'afterPress':held}),flush=True)
        for step in range(1,11):
            page.mouse.move(p['x']+step*15,p['y']-step*10)
            poll("t=>entryModule.applicationSession.snapshot().application.tick>=t",tick()+2)
        moved=native(page,state_js)
        page.mouse.up()
        poll("t=>entryModule.applicationSession.snapshot().application.tick>=t",tick()+30)
        after=native(page,state_js)
        assert held['held'],held
        assert moved['rect']!=before['rect'],{'before':before,'moved':moved}
        assert not after['holder'],after
        out={'runtime':runtime,'before':before,'held':held,'moved':moved,'after':after}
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
