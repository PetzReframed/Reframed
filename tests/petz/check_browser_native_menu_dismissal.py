"""Real outside clicks dismiss main menus, including nested rows, in both runtimes."""
import argparse
import json
import threading
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.check_browser_native_options import start
from tests.petz.check_browser_native_goto import SNAPSHOT
from tests.petz.native_application_context import native


def run(browser, origin, runtime):
    context = browser.new_context(viewport={'width': 1400, 'height': 1000})
    try:
        page, errors, poll, tick = start(context, origin, runtime)
        actual = 'worker' if any('/petz/browser-native-application-worker.js' in w.url for w in page.workers) else 'main'
        assert actual == runtime
        bar = page.get_by_role('menubar')
        menu = bar.locator('[role=menu]')
        def open_menu(name):
            bar.get_by_role('menuitem', name=name, exact=True).click()
            menu.first.wait_for(state='visible')
        def closed():
            poll("()=>!document.querySelector('[role=menubar] [role=menu]')", timeout=20)
        canvas = native(page, "R=>{const w=R.owners.world,r=R.owners.windows.clientElement(w.getShlGlobals().field540).getBoundingClientRect();return{x:r.left+r.width/2,y:r.top+80};}")
        for name in ['File', 'Options', 'Help']:
            open_menu(name)
            page.mouse.click(canvas['x'], canvas['y'])
            closed()
            open_menu(name)
            page.mouse.click(5, 980)
            closed()
            open_menu(name)
            r = bar.bounding_box()
            page.mouse.click(r['x'] + r['width'] - 5, r['y'] + r['height']/2)
            closed()
        open_menu('Options')  # a nested row: Options > Game Speed (File > Import From is in Local Files now)
        bar.get_by_role('menuitem', name='Game Speed', exact=True).click()
        bar.get_by_role('menuitemradio').first.wait_for(state='visible')
        page.mouse.click(canvas['x'], canvas['y'])
        closed()
        open_menu('Help')
        bar.get_by_role('menuitem', name='Options', exact=True).click()
        bar.get_by_role('menuitem', name='Cleanup', exact=True).wait_for(state='visible')
        page.keyboard.press('Escape')
        closed()
        open_menu('Help')
        bar.get_by_role('menuitem', name='About...', exact=True).click()
        about = page.locator('[data-native-dialog-id="129"]')
        about.wait_for(state='visible', timeout=30000)
        closed()
        about.get_by_role('button', name='OK', exact=True).click()
        about.wait_for(state='detached', timeout=30000)
        before = tick()
        poll('t=>entryModule.applicationSession.snapshot().application.tick>t', before)
        assert not errors and not page.evaluate(SNAPSHOT)['error']
        return {'runtime': actual, 'outsideCases': 10, 'switchAndEscape': True, 'aboutCommand': True, 'tick': tick()}
    finally:
        context.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--runtime', choices=['main', 'worker'], default='worker')
    args = parser.parse_args()
    base = handler_for(load_project_assets(), runtime_config={'hidden': [], 'disabled': [], 'skipPregame': True})
    class Handler(base):
        def log_message(self, *args): pass
    server = PetzHTTPServer(('127.0.0.1', 0), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel='msedge', headless=True)
            try: print(json.dumps(run(browser, f'http://127.0.0.1:{server.server_port}', args.runtime)), flush=True)
            finally: browser.close()
    finally:
        server.shutdown()
        server.server_close()


if __name__ == '__main__': main()
