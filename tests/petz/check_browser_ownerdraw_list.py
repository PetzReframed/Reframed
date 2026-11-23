"""Original More Scenes list template: isolated owner-draw platform contract."""
import json
import os
import sys
import re
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from hashlib import sha256
import pefile
from playwright.sync_api import sync_playwright
if not __package__: import os as _os, sys as _sys; _sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', 'shared')); import browser_launch_guard  # started as a script: keeps Chromium off the GPU (tests/shared/browser_launch_guard.py)

ROOT = Path(__file__).parents[2]

def main():
    with pefile.PE(str(Path(os.environ.get('PETZ_GAME_DIR') or sys.exit('Set PETZ_GAME_DIR to the original Petz 5 folder.')) / 'Petz 5.exe')) as pe:
        entry = next(e for k in pe.DIRECTORY_ENTRY_RESOURCE.entries if k.id == 5 for e in k.directory.entries if e.id == 215).directory.entries[0].data.struct
        raw = pe.get_data(entry.OffsetToData, entry.Size)
    assert sha256(raw).hexdigest() == '02c2c00d613fb5d53204dad88f5044ef9244d810eadb5e962f7dbc62961a84ec'
    payload = list(raw)
    class Handler(BaseHTTPRequestHandler):
        def log_message(self, *args): pass
        def do_GET(self):
            path = self.path.split('?', 1)[0]
            if path == '/':
                kind, body = 'text/html', b'<!doctype html><title>Owner draw list contract</title>'
            elif re.fullmatch(r'/(web|tests)/[a-z0-9-]+\.(js|mjs)', path) and (ROOT / path[1:]).is_file():
                kind, body = 'text/javascript', (ROOT / path[1:]).read_bytes()
                if path == '/web/petz/browser-intro-dialog-platform.js' and os.environ.get('PETZ_LIST_BASELINE'):
                    source = 'hidden-scroll-candidate.js' if os.environ['PETZ_LIST_BASELINE'] == 'font' else 'baseline.js'
                    body = (ROOT / 'local/more-scenes-platform' / source).read_bytes()
            else:
                self.send_error(404); return
            self.send_response(200); self.send_header('Content-Type', kind)
            self.send_header('Content-Length', str(len(body))); self.end_headers(); self.wfile.write(body)
    class Server(ThreadingHTTPServer): request_queue_size = 128
    server = Server(('127.0.0.1', 0), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel='msedge', headless=True)
            try:
                page = browser.new_page(viewport={'width': 1000, 'height': 800})
                page.goto(f'http://127.0.0.1:{server.server_port}')
                page.evaluate("async p=>{window.make=async options=>window.C=await(await import('/tests/petz/browser-ownerdraw-list-fixture.mjs')).createOwnerdrawListCase(p,options);await make({});}", payload)
                page.wait_for_timeout(50)
                assert page.locator('[data-native-control-id="1256"]').count() == 1, page.evaluate('C.diagnostics()')
                # Fail before querying the missing LB_GETCURSEL on the old platform.
                count = page.locator('[data-native-control-id="1256"] canvas').count()
                assert count == 1, {'owner_draw_canvas_count': count, 'state': page.evaluate('C.diagnostics()')}
                s = page.evaluate('C.status()'); assert not s['error'], s
                assert len(s['measured']) == 12 and [r[2] for r in s['measured']] == list(range(12)), s
                assert all(r[0:2] == [2, 1256] for r in s['measured']), s
                assert s['selection'] == -1 and s['canvas']['pixel'] == [0, 255, 0, 255], s
                assert s['drawn'] and all(r['type'] == 2 and r['owner'] and r['itemData'] == 0 for r in s['drawn']), s
                assert max(r['id'] for r in s['drawn']) < 11, s
                assert page.evaluate('[0,1,2].map(i=>C.height(i))') == [23,30,37]
                assert page.evaluate('C.select(2)') == 2
                assert not page.evaluate('C.status().commands'), 'LB_SETCURSEL notified parent'
                box = page.locator('[data-native-control-id="1256"]')
                box.press('ArrowDown'); assert page.evaluate('C.status().selection') == 3
                box.press('End'); page.wait_for_timeout(30)
                s = page.evaluate('C.status()'); assert s['selection'] == 11 and s['scroll'] > 0, s
                assert s['canvas']['height'] == s['client'][1], s
                assert float(s['canvas']['top'][:-2]) == s['scroll'], s
                assert s['scroll'] == 90 and page.evaluate('C.send(0x18e)') == 3, s
                page.evaluate('C.clearDrawn()'); box.press('Home'); page.wait_for_timeout(30)
                s = page.evaluate('C.status()'); assert s['selection'] == 0 and s['scroll'] == 0, s
                assert all(r['rect'][3] > 0 and r['rect'][1] < s['client'][1] for r in s['drawn']), s
                box.hover(); page.mouse.wheel(0, 63); page.wait_for_timeout(80)
                s = page.evaluate('C.status()'); assert s['scroll'] in [23, 53, 90] and s['scroll'] > 0, s
                assert page.evaluate('C.send(0x18e)') == [0, 23, 53, 90].index(s['scroll']), s
                box.press('Home'); page.wait_for_timeout(30)
                page.get_by_role('option', name='Scene 1', exact=True).dblclick()
                s = page.evaluate('C.status()'); assert s['selection'] == 1 and any(r['notification'] == 2 for r in s['commands']), s
                final = page.evaluate('C.finish()')
                assert final['dialog'] == {'dialogs':0,'controls':0,'paints':0} and final['stack']['frames'] == 0 and final['display']['leases'] == 0, final
                assert final['font']['active'] == 0 and final['font']['released'] == final['font']['dcReleases'] == len(final['font']['templates']) > 0, final
                assert all(f == {'size':8,'weight':0,'italic':0,'charset':1,'face':'MS Sans Serif'} for f in final['font']['templates']), final
                for options in [{'plain':True}, {'plain':True,'multiple':True}, {'failMeasure':True}, {'failDraw':True}, {'failFont':True}, {'failFontRestore':True}]:
                    page.evaluate('o=>make(o)', options); page.wait_for_timeout(30)
                    if options.get('plain'):
                        page.get_by_role('option', name='Scene 1', exact=True).click()
                        if options.get('multiple'):
                            page.get_by_role('option', name='Scene 3', exact=True).click(modifiers=['Control'])
                            assert page.evaluate('C.send(0x190)') == 2
                        else:
                            assert page.evaluate('C.status().selection') == 1
                        assert page.evaluate('C.status().canvas') is None
                    final = page.evaluate('C.finish()')
                    if options.get('failMeasure') or options.get('failDraw'):
                        assert final['error'] == ('intentional measure failure' if options.get('failMeasure') else 'intentional draw failure'), final
                    if options.get('failFont'):
                        assert final['error'] == 'intentional font acquisition failure' and final['font']['dcReleases'] == 1, final
                    if options.get('failFontRestore'):
                        assert final['error'] == 'intentional font restore failure' and final['font']['dcReleases'] == 1, final
                    assert final['font']['active'] == 0 and final['font']['released'] == len(final['font']['templates']), final
                    assert final['dialog']['dialogs'] == final['stack']['frames'] == final['display']['leases'] == final['surface']['ownedBitmaps'] == final['resourceLeases'] == 0, final
                page.evaluate('make({policy:true})'); page.wait_for_timeout(30)
                policies = page.evaluate('C.policies')
                assert len(policies) == 12 and all(r['module'] and r['dialogId'] == 215 and r['controlId'] == 1256 and r['param'] == 0x2cea for r in policies), policies
                assert page.evaluate('[C.send(0x18b),C.text(1),C.text(2),C.height(1)]') == [12,'Scene 1','Scene 2',0]
                assert page.locator('[data-ui-control="goto.scene_1"]').is_hidden()
                assert page.locator('[data-ui-control="goto.scene_2"]').get_attribute('aria-disabled') == 'true'
                assert page.evaluate('C.select(1)') == -1 and page.evaluate('C.select(2)') == -1
                assert page.evaluate('C.select(0)') == 0
                box.press('ArrowDown'); assert page.evaluate('C.status().selection') == 3
                box.press('ArrowUp'); assert page.evaluate('C.status().selection') == 0
                box.press('End'); page.wait_for_timeout(50)
                policy_end = page.evaluate('C.status()')
                assert policy_end['selection'] == 11 and policy_end['scroll'] == 60 and page.evaluate('C.send(0x18e)') == 3, policy_end
                box.press('Home'); page.wait_for_timeout(30)
                box.hover(); page.mouse.wheel(0, 63); page.wait_for_timeout(80)
                assert page.evaluate('C.status().scroll') in [23, 60]
                box.press('Home'); page.wait_for_timeout(30)
                before = page.evaluate('C.status().commands.length')
                disabled = page.locator('[data-ui-control="goto.scene_2"]').bounding_box()
                page.mouse.click(disabled['x']+10, disabled['y']+10)
                assert page.evaluate('C.status().selection') == 0 and page.evaluate('C.status().commands.length') == before
                restricted = page.evaluate('C.status()')
                assert all(r['id'] != 1 and not (r['state'] & 2) for r in restricted['drawn']), restricted
                assert any(r['id'] == 2 for r in restricted['drawn']), restricted
                final = page.evaluate('C.finish()')
                assert final['dialog']['dialogs'] == final['stack']['frames'] == final['display']['leases'] == final['surface']['ownedBitmaps'] == final['resourceLeases'] == 0, final
                print(json.dumps({'passed':8,'ownerDraw':s,'policy':restricted,'final':final}), flush=True)
            finally: browser.close()
    finally: server.shutdown(); server.server_close()

if __name__ == '__main__': main()
