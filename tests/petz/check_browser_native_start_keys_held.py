"""Control and Shift held while the game starts, on the production page.

The original asks at start-up whether to restart the Petz Registry when both keys are down (402570:
GetAsyncKeyState, MessageBoxA style 0x2131, CDataFile::ZapKeys 477aa0 on OK). The port answers Cancel without
showing it (owner's decision, 2026-11-15), so the game starts normally. The check presses both keys before the
page's script loads and sends them again while it loads (as a held key repeats), then requires the game to play
in the Adoption Center (PETZ_SKIP_PREGAME) with both keys still read as held by the game's own GetAsyncKeyState,
no message box service on the world, and no page error. Before, both runtimes stopped with "Native application
initialization requires messageBoxA." The page runs in its default worker runtime; --runtime main pins the
main-thread runtime."""
import argparse, json, threading, time
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.native_application_context import native, application_worker
from tests.petz.check_browser_native_goto import AREA, SNAPSHOT


def run(browser, origin, runtime):
    page = browser.new_page(viewport={'width': 1200, 'height': 900}); errors = []
    try:
        page.on('pageerror', lambda e: errors.append(getattr(e, 'stack', None) or str(e)))
        page.goto(origin + ('/?runtime=main' if runtime == 'main' else '/'))
        page.mouse.click(600, 450); page.keyboard.down('Control'); page.keyboard.down('Shift')
        page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")
        until = time.monotonic() + 240
        while True:
            page.keyboard.down('Control'); page.keyboard.down('Shift')
            state = page.evaluate(SNAPSHOT)
            assert not state['error'] and not errors, (state['error'], errors)
            if state['phase'] == 'playing' and state['tick'] >= 40: break
            assert time.monotonic() < until, state
            page.wait_for_timeout(100)
        held = native(page, "R=>{const w=R.owners.world;return{control:(w.getAsyncKeyState(17)&0x8000)!==0,shift:(w.getAsyncKeyState(16)&0x8000)!==0,messageBoxA:typeof w.messageBoxA};}")
        page.keyboard.up('Shift'); page.keyboard.up('Control')
        result = {'runtime': 'worker' if application_worker(page) else 'main', 'area': native(page, AREA), 'tick': page.evaluate(SNAPSHOT)['tick'], 'held': held}
        assert result['area'] == 'Adoption Center' and held == {'control': True, 'shift': True, 'messageBoxA': 'undefined'} and not errors, (result, errors)
        return result
    finally:
        page.close()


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
