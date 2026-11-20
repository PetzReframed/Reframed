"""Original Editor modeless ownership with actual ShowPage and browser input."""
import json
import re
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright
if not __package__: import os as _os, sys as _sys; _sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', 'shared')); import browser_launch_guard  # started as a script: keeps Chromium off the GPU (tests/shared/browser_launch_guard.py)
from server.petz.import_assets import load_project_assets
from server.petz.native_application_ui_resources import native_application_ui_sources

ROOT = Path(__file__).parents[2]


def main():
    payload = native_application_ui_sources(load_project_assets())

    class Handler(BaseHTTPRequestHandler):
        def log_message(self, *args):
            pass

        def do_GET(self):
            path = self.path.split('?', 1)[0]
            if path == '/':
                kind, body = 'text/html', b'<!doctype html><title>Editor modeless adapter check</title>'
            elif re.fullmatch(r'/(web|tests)/[a-z0-9-]+\.(js|mjs)', path) and (ROOT / path[1:]).is_file():
                kind, body = 'text/javascript', (ROOT / path[1:]).read_bytes()
            else:
                self.send_error(404)
                return
            self.send_response(200)
            self.send_header('Content-Type', kind)
            self.send_header('Content-Length', str(len(body)))
            self.end_headers()
            self.wfile.write(body)

    server = ThreadingHTTPServer(('127.0.0.1', 0), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel='msedge', headless=True)
            try:
                context = browser.new_context()
                page = context.new_page()
                page.goto(f'http://127.0.0.1:{server.server_port}')
                page.evaluate("async payload=>{window.editor=await (await import('/tests/petz/browser-editor-modeless-fixture.mjs')).createEditorModelessBrowserCase(payload);}", payload)
                requests, errors = [], []
                page.on('pageerror', lambda error: errors.append(str(error)))
                context.route('**/*', lambda route: (requests.append(route.request.url), route.abort()))
                context.set_offline(True)
                first = page.evaluate('editor.show(0)')
                assert first['dialogs'] == {'dialogs': 1, 'controls': 7, 'paints': 0}, first
                assert not first['ownerInert'] and first['stack'] == {'frames': 0, 'bytes': 0}, first
                assert [e['message'] for e in first['events']] == [48, 272], first
                assert not first['events'][0]['children'] and first['events'][1]['children'], first
                assert all(not e['visible'] for e in first['events']), first
                page.wait_for_function("editor.snapshot().events.some(e=>e.message===15)")
                painted = page.evaluate('editor.snapshot()')
                assert all(e['published'] and e['phase'] == 'idle' for e in painted['events'] if e['message'] == 15), painted
                dialog = page.locator('[data-native-dialog-id="252"]')
                assert dialog.get_attribute('aria-modal') == 'false'
                menu_bounds = dialog.evaluate("""e=>{const w=e.getBoundingClientRect(),bar=e.querySelector('[role=menubar]'),b=bar.getBoundingClientRect();return {window:[w.left,w.right],bar:[b.left,b.right],position:getComputedStyle(bar).position};}""")
                assert menu_bounds['bar'] == [menu_bounds['window'][0]+3,menu_bounds['window'][1]-3], menu_bounds

                page.locator('#main-input').click()
                assert page.evaluate('editor.snapshot().mainClicks') == 1
                combo = dialog.locator('[data-native-control-id="1379"]')
                assert combo.input_value() == '0'
                advanced = dialog.get_by_role('menuitem', name='Advanced', exact=True)
                advanced.click()
                assert dialog.get_by_role('menuitemcheckbox', name='Advanced Options On').get_attribute('aria-checked') == 'true'
                dialog.get_by_role('menuitemcheckbox', name='Advanced Options On').press('Escape')
                menu_events = page.evaluate('editor.snapshot().events.filter(e=>[529,278,279,530].includes(e.message)).map(e=>e.message)')
                assert menu_events == [529,278,279,530], menu_events
                assert not page.evaluate('editor.snapshot().events.some(e=>e.message===273 && e.wp===2)')
                for dismissal in ('pointer', 'focus', 'blur'):
                    advanced.click()
                    before_exit = page.evaluate('editor.snapshot().events.filter(e=>e.message===530).length')
                    if dismissal == 'pointer':
                        page.locator('#main-input').click()
                    elif dismissal == 'focus':
                        page.locator('#main-input').focus()
                    else:
                        page.evaluate("window.dispatchEvent(new Event('blur'))")
                    assert dialog.get_by_role('menu').count() == 0, dismissal
                    # A subsequent focus/pointer event must not exit the same loop twice.
                    page.locator('#main-input').click()
                    assert page.evaluate('editor.snapshot().events.filter(e=>e.message===530).length') == before_exit + 1, dismissal
                combo.select_option('1')
                page.wait_for_function('editor.snapshot().events.some(e=>e.message===273 && e.wp===((1<<16)|1379))')
                second = page.evaluate('editor.show(1)')
                assert second['dialogs'] == {'dialogs': 1, 'controls': 8, 'paints': 0}, second
                teardown = [e for e in second['events'] if e['message'] in (2, 130)]
                assert [e['message'] for e in teardown] == [2, 130], teardown
                assert teardown[0]['children'] and not teardown[1]['children'], teardown
                assert page.locator('[data-native-dialog-id="252"]').count() == 0
                second_bounds = page.locator('[data-native-dialog-id="253"]').evaluate("""e=>{const w=e.getBoundingClientRect(),b=e.querySelector('[role=menubar]').getBoundingClientRect();return [b.left-w.left,w.right-b.right];}""")
                assert second_bounds == [3,3], second_bounds
                evidence=ROOT/'local'/'editor-menu-bounds';evidence.mkdir(parents=True,exist_ok=True)
                page.locator('[data-native-dialog-id="253"]').screenshot(path=str(evidence/'editor-menu.png'))

                page.wait_for_function("editor.snapshot().events.some(e=>e.message===15 && e.phase==='idle' && e.published)")
                modal = page.evaluate('editor.modal()')
                assert modal['ownerInert'], modal
                assert page.locator('[data-native-dialog-id="188"]').get_attribute('aria-modal') == 'true'
                page.evaluate('editor.closeModal()')
                assert page.locator('[data-native-dialog-id="253"]').evaluate('(e)=>e.inert') is False
                destroyed = page.evaluate('editor.destructionDuringInit()')
                assert destroyed['nullHandle'] and destroyed['before'] == destroyed['after'], destroyed
                destroyed_font = page.evaluate('editor.destructionDuringInit(48)')
                assert destroyed_font['nullHandle'] and destroyed_font['before'] == destroyed_font['after'], destroyed_font
                assert destroyed_font['messages'] == [48, 2, 130], destroyed_font
                final = page.evaluate('editor.finish()')
                page.wait_for_timeout(50)  # queued paint of a destroyed modeless window must be ignored
                assert final['dialogs'] == {'dialogs': 0, 'controls': 0, 'paints': 0}, final
                assert final['heap']['heapAllocations'] == 0 and final['stack'] == {'frames': 0, 'bytes': 0}, final
                assert final['display']['leases'] == 0 and final['menus'] == {'menus': 0}, final
                assert not requests and not errors, (requests, errors)
                print(json.dumps({'first': first, 'second': second, 'destroyedDuringInit': destroyed, 'destroyedDuringSetFont': destroyed_font, 'final': final, 'offline': True}))
            finally:
                browser.close()
    finally:
        server.shutdown()
        server.server_close()


if __name__ == '__main__':
    main()
