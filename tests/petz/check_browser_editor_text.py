"""Original edit controls and Editor CString capture under real browser input."""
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
                kind, body = 'text/html', b'<!doctype html><title>Editor text adapter check</title>'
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
                page.evaluate("async payload=>{window.textCase=await (await import('/tests/petz/browser-editor-text-fixture.mjs')).createEditorTextBrowserCase(payload);}", payload)
                requests = []
                context.route('**/*', lambda route: (requests.append(route.request.url), route.abort()))
                context.set_offline(True)
                edit = page.locator('[data-native-control-id="1197"]')
                observations = []
                for text in ['Scene 100% & notes', '', 'Long description ' * 50]:
                    edit.fill(text)
                    observed = page.evaluate('textCase.read()')
                    assert observed['length'] == len(text), observed
                    assert observed['bytes'] == list(text.encode('ascii')) + [0], observed
                    assert observed['stack'] == {'frames': 0, 'bytes': 0}, observed
                    observations.append({'length': len(text), 'ownedBytes': len(observed['bytes'])})
                page.evaluate('textCase.installSubclass()')
                edit.fill('Live control text')
                observed = page.evaluate('textCase.read()')
                assert observed['subclassCalls'] == 2, observed
                assert observed['bytes'] == list(b'Live control text\0'), observed
                assert page.evaluate('textCase.missing()') == 0
                static = page.evaluate('textCase.staticReset()')
                assert static['userData'] == 0 and static['resetPreservedText'], static
                final = page.evaluate('textCase.finish()')
                assert final['result'] == 1 and final['heap']['heapAllocations'] == 0, final
                assert final['dialog'] == {'dialogs': 0, 'controls': 0, 'paints': 0}, final
                assert final['stack'] == {'frames': 0, 'bytes': 0} and final['display']['leases'] == 0, final
                assert not requests, requests
                print(json.dumps({'observations': observations, 'subclassCalls': observed['subclassCalls'], 'staticReset': static, 'final': final, 'offline': True}))
            finally:
                browser.close()
    finally:
        server.shutdown()
        server.server_close()


if __name__ == '__main__':
    main()
