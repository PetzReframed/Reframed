"""Crash report RF-C0C74AF8: opening the Family Room window with a pet present.

Adopts an Alley Cat by Pick A Pet (tests/petz/check_browser_native_adoption_flow.py), so the
pet is built in this run, not loaded from a saved .pet. In the Family Room the check
clicks the window with real mouse input (Sprite_WinF Host +0 pushes event 17 to every
pet), requires it open, then runs 300 more updates. Before the fix the pet's event
dispatch stopped at invokeUnknownNativePetEventDispatchVirtual (the window's +268).
--runtime main|worker|both (default both)."""
import argparse, json, threading
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.native_application_context import native
from tests.petz.check_browser_native_adoption_flow import adopt, WORLD
from tests.petz.check_browser_native_kitchen_interaction import POINT, centre

WINDOW = f"""async R=>{{const {{isNativeBreedVtable}}=await import('/petz/native-breed-startup-values.js'),w={WORLD},heap=R.owners.heap,area=w.global66a820,win=area.fieldc70,b=heap.bytes(win,0x140,16),d=new DataView(b.buffer,b.byteOffset,16),
 pets=R.owners.manager.actors.slice(0,R.owners.manager.actorCount).filter(a=>a&&isNativeBreedVtable(a.execution.field0)&&a.execution.field3b64===area).length;
 return{{area:String.fromCharCode(...area.field32a.slice(0,11)),open:heap.bytes(win,0x3c60,1)[0],rect:[0,4,8,12].map(n=>d.getInt32(n,true)),pets}};}}"""


def open_window(page, poll, tick, _clothing):
    before = native(page, WINDOW)
    assert before['area'] == 'Family Room' and before['open'] == 0 and before['pets'] >= 1, before
    point = native(page, POINT, centre(before['rect']))
    page.mouse.move(point['x'], point['y']); page.mouse.down()
    poll("t=>entryModule.applicationSession.snapshot().application.tick>=t", tick() + 2)
    page.mouse.up()
    poll("t=>entryModule.applicationSession.snapshot().application.tick>=t", tick() + 2)
    opened = native(page, WINDOW)
    assert opened['open'] == 1, opened
    start = tick()
    poll("t=>entryModule.applicationSession.snapshot().application.tick>=t", start + 300, timeout=300)
    after = native(page, WINDOW)
    return {'before': before, 'opened': opened, 'after': after, 'ticks': tick() - start}


def main():
    parser = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    parser.add_argument('--runtime', choices=['main', 'worker', 'both'], default='both')
    args = parser.parse_args()
    base = handler_for(load_project_assets(), runtime_config={'hidden': [], 'disabled': [], 'skipPregame': True})

    class Handler(base):
        def log_message(self, *args): pass

    server = PetzHTTPServer(('127.0.0.1', 0), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    origin = f'http://127.0.0.1:{server.server_port}'
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel='msedge', headless=True)
            try:
                for runtime in (['main', 'worker'] if args.runtime == 'both' else [args.runtime]):
                    result = adopt(browser, origin, 'Alley Cat', None, runtime == 'worker', after=open_window)
                    assert result['after']['ticks'] >= 300, result['after']
                    print(json.dumps({'runtime': runtime, 'window': result['after'], 'tick': result['tick']}), flush=True)
            finally:
                browser.close()
    finally:
        server.shutdown(); server.server_close()


if __name__ == '__main__':
    main()
