"""Verified RT_STRING save-error dialog, driven by actual offline Edge input."""
import json
import re
import struct
import threading
from base64 import b64decode
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright
if not __package__: import os as _os, sys as _sys; _sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', 'shared')); import browser_launch_guard  # started as a script: keeps Chromium off the GPU (tests/shared/browser_launch_guard.py)

ROOT = Path(__file__).parents[2]


def original_string(payload, identifier):
    row = next(row for row in payload['resources']
               if row['kind'] == '6' and int(row['name']) == (identifier >> 4) + 1)
    data, offset = b64decode(row['encoded']), 0
    for _ in range((identifier & 15) + 1):
        size = struct.unpack_from('<H', data, offset)[0]
        offset += 2
        text = data[offset:offset + size * 2].decode('utf-16le')
        offset += size * 2
    return text


def main():
    import sys
    sys.path.insert(0, str(ROOT))
    from server.petz.import_assets import load_project_assets
    from server.petz.native_state_name_resources import native_state_name_sources
    from tests.petz.built_pets import names
    payload = native_state_name_sources(load_project_assets())
    cat = names()['maleCat']  # the pet whose save fails: the test male cat's name (tests/petz/test-pets.js)
    title, prefix, detail = (original_string(payload, identifier)
                             for identifier in (0x15a0, 0x1589, 0x1612))
    assert title and prefix and detail.count('%s') == 1

    class Handler(BaseHTTPRequestHandler):
        def log_message(self, *args):
            pass

        def do_GET(self):
            path = self.path.split('?', 1)[0]
            status = 200
            if path == '/':
                kind, body = 'text/html', b'<!doctype html><meta charset="utf-8"><title>Native save error dialog</title>'
            elif re.fullmatch(r'/(web|tests)/(petz|shared)/[a-z0-9-]+\.(js|mjs)', path) and (ROOT / path[1:]).is_file():
                kind, body = 'text/javascript', (ROOT / path[1:]).read_bytes()
            elif path == '/web/content/ui-en.json':
                # The message box takes its button captions from the English catalog (browser-i18n.js).
                kind, body = 'application/json', (ROOT / path[1:]).read_bytes()
            else:
                status, kind, body = 404, 'text/plain', b'Unknown test resource'
            self.send_response(status)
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
                context = browser.new_context(viewport={'width': 900, 'height': 700})
                page = context.new_page()
                page.goto(f'http://127.0.0.1:{server.server_port}')
                page.evaluate("""async payload => {
                    const module=await import('/tests/petz/browser-native-error-dialog-fixture.mjs');
                    window.errorCase=await module.createNativeErrorDialogBrowserCase(payload);
                }""", payload)
                requests = []
                def block(route):
                    requests.append(route.request.url)
                    route.abort()
                context.route('**/*', block)
                context.set_offline(True)
                outcomes = []
                malicious = 'Caf\u00e9 <img src=x onerror="window.__petNameExecuted=1"> & "%s"'
                for index, (action, expected) in enumerate([('Retry', 4), ('Cancel', 2), ('Escape', 2), ('Enter', 4)]):
                    name = malicious if action == 'Retry' else cat
                    page.evaluate('name=>errorCase.start(name)', name)
                    page.wait_for_function('errorCase.status().active || errorCase.status().error')
                    state = page.evaluate('errorCase.status()')
                    assert not state['error'], state
                    assert state['result'] is None and state['active'] and state['modal'] and state['dialogs'] == 1, state
                    assert state['title'] == title and state['body'] == prefix + detail.replace('%s', name), state
                    assert state['focus'] == 'Retry' and state['focusInside'], state
                    assert state['shellCount'] == 4 and state['applicationCount'] == 10 + index, state
                    assert state['errorCode'] == 0x33 and state['previousError'] == 97 and state['flags'] == [0, 0], state
                    # While the MessageBox is up both automatic frames are live: ErrorMessage 401380
                    # (sub esp,0x14, its 20-byte notice) and its callee 401000 (sub esp,0xb00).
                    assert state['stack'] == {'frames': 2, 'bytes': 0x14 + 0xb00}, state
                    assert state['resources']['outstandingLoads'] == 0, state
                    assert state['injectedNodes'] == 0 and state['executed'] is None, state
                    modal = page.get_by_role('alertdialog', name=title)
                    assert modal.is_visible()
                    assert page.locator('#' + modal.get_attribute('aria-describedby')).inner_text() == state['body']
                    assert page.evaluate('errorCase.attemptOutsideFocus().focusInside')
                    assert 'already active' in page.evaluate('errorCase.duplicate()')
                    assert page.evaluate('errorCase.status().dialogs') == 1
                    page.keyboard.press('Tab')
                    assert page.evaluate('errorCase.status().focus') == 'Cancel'
                    page.keyboard.press('Shift+Tab')
                    assert page.evaluate('errorCase.status().focus') == 'Retry'
                    if action in ('Retry', 'Cancel'):
                        modal.get_by_role('button', name=action, exact=True).click()
                    else:
                        page.keyboard.press(action)
                    page.wait_for_function('errorCase.status().result!==null || errorCase.status().error')
                    final = page.evaluate('errorCase.status()')
                    assert not final['error'] and final['result'] == expected, final
                    assert not final['active'] and final['dialogs'] == 0 and final['restoredFocus'], final
                    assert final['shellCount'] == 3 and final['applicationCount'] == 10 + index, final
                    assert final['errorCode'] == 0 and final['previousError'] == 0x33 and final['flags'] == [0, 0], final
                    assert final['stack'] == {'frames': 0, 'bytes': 0}, final
                    assert final['heap']['heapAllocations'] == 0 and final['resources']['outstandingLoads'] == 0, final
                    assert final['injectedNodes'] == 0 and final['executed'] is None, final
                    outcomes.append({'input': action, 'result': final['result'], 'focusRestored': final['restoredFocus']})
                shutdown_title, shutdown_prefix = (original_string(payload, identifier) for identifier in (0x157c, 0x157d))
                for index, action in enumerate(('OK', 'Enter', 'Escape')):
                    page.evaluate('name=>errorCase.startShutdown(name)', cat)
                    page.wait_for_function('errorCase.status().active || errorCase.status().error')
                    state = page.evaluate('errorCase.status()')
                    assert not state['error'] and state['modal'] and state['focus'] == 'OK', state
                    assert state['title'] == shutdown_title and state['body'] == shutdown_prefix + detail.replace('%s', cat), state
                    assert state['shellCount'] == 4 and state['applicationCount'] == 14 + index, state
                    modal = page.get_by_role('alertdialog', name=shutdown_title)
                    assert modal.get_by_role('button').count() == 1
                    if action == 'OK':
                        modal.get_by_role('button', name='OK', exact=True).click()
                    else:
                        page.keyboard.press(action)
                    page.wait_for_function('errorCase.status().result!==null || errorCase.status().error')
                    final = page.evaluate('errorCase.status()')
                    assert not final['error'] and final['result'] == 1 and final['restoredFocus'], final
                    assert final['shellCount'] == 3 and final['errorCode'] == 0 and final['previousError'] == 0x33, final
                    assert final['stack'] == {'frames': 0, 'bytes': 0}, final
                    outcomes.append({'shutdownInput': action, 'result': 1})
                # MB_OKCANCEL with MB_DEFBUTTON2: real browser keyboard defaults
                # must dismiss safely, including Enter immediately after opening.
                confirmation_cases = [
                    (0x121, 'OK', 1, 'Cancel'), (0x121, 'Cancel', 2, 'Cancel'),
                    (0x121, 'Escape', 2, 'Cancel'), (0x121, 'X', 2, 'Cancel'),
                    (0x121, 'Enter', 2, 'Cancel'), (0x121, 'FocusOKEnter', 1, 'Cancel'),
                    (0x21, 'Enter', 1, 'OK'),
                    (0x24, 'Yes', 6, 'Yes'), (0x24, 'No', 7, 'Yes'),
                    (0x124, 'Enter', 7, 'No'),
                    (0x15, 'X', 2, 'Retry'), (0x115, 'Enter', 2, 'Cancel'),
                ]
                for flags, action, expected, focus in confirmation_cases:
                    page.evaluate('flags=>errorCase.startMessage(flags)', flags)
                    page.wait_for_function('errorCase.status().active || errorCase.status().error')
                    state = page.evaluate('errorCase.status()')
                    assert not state['error'] and state['modal'] and state['focus'] == focus, state
                    modal = page.get_by_role('alertdialog', name='Confirmation test')
                    assert modal.locator('.nd-msg-buttons .nd-default').inner_text() == focus
                    assert modal.locator('.nd-msg-buttons button').count() == 2
                    if (flags & 15) == 4:
                        assert modal.locator('.nd-close').is_disabled()
                        page.keyboard.press('Escape')
                        assert page.evaluate('errorCase.status().active'), 'Yes/No must ignore Escape'
                        assert page.evaluate('errorCase.status().result') is None
                    if action == 'X':
                        modal.locator('.nd-close').click()
                    elif action == 'FocusOKEnter':
                        modal.get_by_role('button', name='OK', exact=True).focus()
                        assert modal.locator('.nd-msg-buttons .nd-default').inner_text() == 'OK'
                        page.keyboard.press('Enter')
                    elif action in ('Enter', 'Escape'):
                        page.keyboard.press(action)
                    else:
                        modal.get_by_role('button', name=action, exact=True).click()
                    page.wait_for_function('errorCase.status().result!==null || errorCase.status().error')
                    final = page.evaluate('errorCase.status()')
                    assert not final['error'] and final['result'] == expected, final
                    assert not final['active'] and final['dialogs'] == 0 and final['restoredFocus'], final
                    assert final['stack'] == {'frames': 0, 'bytes': 0}, final
                    assert final['heap']['heapAllocations'] == 0 and final['resources']['outstandingLoads'] == 0, final
                    outcomes.append({'messageFlags': flags, 'input': action, 'initialFocus': focus,
                                     'result': final['result'], 'focusRestored': final['restoredFocus']})
                assert not requests, requests
                print(json.dumps({'outcomes': outcomes, 'sourceSha256': payload['sourceSha256'],
                                  'literalPetName': True, 'nativeCountersBalanced': True,
                                  'offline': True, 'postLoadRequests': requests}), flush=True)
            finally:
                browser.close()
    finally:
        server.shutdown()
        server.server_close()


if __name__ == '__main__':
    main()
