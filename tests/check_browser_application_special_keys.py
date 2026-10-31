"""Special PC keys during play on the production page, in either runtime.

Reported crash RF-1F87590F: Print Screen stopped the game ("requires
implemented PC key PrintScreen"); Alt and F10 reached DefWindowProcA as
WM_SYSKEYDOWN and stopped it too. With the game focused, real key presses of
Print Screen, Pause, ContextMenu, ScrollLock, a media key, Alt, F10 and
Alt+Print Screen must leave the game running. The original Oberon prefilter
(4ce4b0, called by the window procedure for every message) must see the Windows
message sequence: Print Screen only as WM_KEYUP, Alt+Print Screen as WM_SYSKEYUP
with SysRq scan 54, Alt tapped alone as WM_SYSKEYDOWN/WM_SYSKEYUP. Space must
still reach the window procedure afterwards (DlgGlobals +29 set and cleared).
Run --runtime main or worker (default)."""
import argparse, json, threading
from playwright.sync_api import sync_playwright
from petz.import_assets import load_project_assets
from petz.server import handler_for, PetzHTTPServer
from tests.native_application_context import native, application_worker
from tests.check_browser_native_options import start

WATCH = """R=>{const w=R.owners.world,name='nativeApplicationMessage4ce4b0Task',original=w[name];if(typeof original!=='function')throw Error('No prefilter '+name);
 if(!w.keyLog){w.keyLog=[];w[name]=function(manager,hwnd,message,wParam,lParam,output){if(message>=0x100&&message<=0x105)w.keyLog.push([message,wParam,lParam>>>0]);return original.call(this,manager,hwnd,message,wParam,lParam,output);};}
 w.keyLog.length=0;return true;}"""
STATE = "R=>{const w=R.owners.world;return{log:w.keyLog.slice(),space:w.getNativeApplicationGlobals().flag29,tick:w.getShlGlobals().field368};}"


def run(browser, origin, runtime):
    context = browser.new_context(viewport={'width': 1200, 'height': 900})
    try:
        page, errors, poll, tick = start(context, origin, runtime)
        assert ('worker' if application_worker(page) else 'main') == runtime
        native(page, WATCH)
        # Focus the game's client window with a click on its largest canvas.
        client = page.evaluate("()=>[...document.querySelectorAll('canvas')].map(c=>c.getBoundingClientRect()).sort((a,b)=>b.width*b.height-a.width*a.height).map(r=>({x:r.left,y:r.top}))[0]")
        page.mouse.click(client['x'] + 40, client['y'] + 40)
        poll("()=>document.activeElement?.tagName!=='BODY'")
        native(page, WATCH)
        for key in ['PrintScreen', 'Pause', 'ContextMenu', 'ScrollLock', 'AudioVolumeMute', 'Alt', 'F10', 'Alt+PrintScreen']:
            page.keyboard.press(key)
        start_tick = tick()
        poll('t=>entryModule.applicationSession.snapshot().application.tick>=t', start_tick + 10)
        page.keyboard.down('Space')
        state = None
        for _ in range(200):
            state = native(page, STATE)
            if state['space'] == 1: break
            page.wait_for_timeout(25)
        assert state['space'] == 1, state
        page.keyboard.up('Space')
        for _ in range(200):
            state = native(page, STATE)
            if state['space'] == 0: break
            page.wait_for_timeout(25)
        assert state['space'] == 0, state
        log = [tuple(m) for m in state['log']]
        expected = [(0x101, 0x2c, 0xc1370001),
                    (0x100, 0x13, 0x00450001), (0x101, 0x13, 0xc0450001),
                    (0x100, 0x5d, 0x015d0001), (0x101, 0x5d, 0xc15d0001),
                    (0x100, 0x91, 0x00460001), (0x101, 0x91, 0xc0460001),
                    (0x100, 0xad, 0x01200001), (0x101, 0xad, 0xc1200001),
                    (0x104, 0x12, 0x20380001), (0x105, 0x12, 0xc0380001),
                    (0x104, 0x79, 0x00440001), (0x105, 0x79, 0xc0440001),
                    (0x104, 0x12, 0x20380001), (0x105, 0x2c, 0xe0540001), (0x101, 0x12, 0xc0380001),
                    (0x100, 0x20, 0x00390001), (0x101, 0x20, 0xc0390001)]
        assert log == expected, [tuple(hex(v) for v in m) for m in log]
        snap = page.evaluate("entryModule.applicationSession.snapshot()")
        assert snap['phase'] == 'playing' and not snap['error'] and not errors, (snap.get('error'), errors)
        return {'runtime': runtime, 'messages': len(log), 'tick': state['tick'], 'phase': snap['phase']}
    finally:
        context.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    parser.add_argument('--runtime', choices=['worker', 'main'], default='worker')
    args = parser.parse_args()
    base = handler_for(load_project_assets(), runtime_config={'hidden': [], 'disabled': [], 'skipPregame': True})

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
