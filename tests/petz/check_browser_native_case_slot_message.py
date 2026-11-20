"""A press on a Case slot whose pet is out gives the original slot message (RF-8B0500E8).

Production page, isolated empty profile per pet, PETZ_PIGS_BUNNIES on: Pick A Pet in the
Adoption Center (4dddc0) picks a pet of the asked kind into the free slot (the game makes
it; no saved .pet), Adopt Now (4de7a0) adopts only that pet and the game goes to the Family
Room with it out. A press on its Case slot is RunClicks 4e17a0 case 0/1 with the slot's
reference set: WarningMessageWithShutoff 401b40 (0x13, 0x1586, 0x1589, Get_DlgGlobals
478410 +167) queues shell request 7 and dialog 176 opens. The check requires that dialog,
no page error and the game still running after OK. The crop of the pet's Case name tag (its species
icon, 4e3fd0) is saved in local/rf-8b0500e8/. --kinds cat,dog,bunny,pig (default all);
--runtime worker (default) or main; --serve-head NAME serves the committed web/NAME."""
import argparse, json, subprocess, threading, time
from pathlib import Path
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.native_application_context import native
from tests.petz.check_browser_native_goto import AREA, BUTTON, SNAPSHOT
from tests.petz.check_browser_native_options import start

ROOT = Path(__file__).parents[2]
OUT = ROOT / 'local' / 'rf-8b0500e8'
# Breed rows (4bbb70): name, type (0 cat, 1 dog), flags (8: a special breed).
CATALOG = """R=>{const w=R.owners.world,h=R.owners.heap,t=b=>String.fromCharCode(...b.subarray(0,b.indexOf(0))),word=o=>new DataView(h.bytes(w.global66a598,o,4).buffer,h.bytes(w.global66a598,o,4).byteOffset,4).getUint32(0,true);
 return Array.from({length:w.global66a59c},(_,i)=>({name:t(h.bytes(w.global66a598,i*0x430+0x330,256)),type:word(i*0x430+0x310),flags:word(i*0x430+0x314)}));}"""
ADOPTION = "R=>{const s=R.owners.world.global66aacc.execution;return[s.field3cf0,s.field3d00].map(p=>p?String.fromCharCode(...(b=>b.subarray(0,b.indexOf(0)))(R.owners.heap.bytes(p,0x3694+0x330,256))):null);}"
CASE = "R=>{const s=R.owners.world.global66ab54.execution;return[s.field3d98,s.field3da8].map(r=>r.fieldc?String.fromCharCode(...(b=>b.subarray(0,b.indexOf(0)))(R.owners.heap.bytes(r.fieldc,0x3694+0x330,256))):null);}"


def breed_for(catalog, kind):
    if kind in ('bunny', 'pig'): return kind.capitalize()
    return next(r['name'] for r in catalog if r['type'] == (0 if kind == 'cat' else 1) and not r['flags'] & 8)


def check(browser, origin, runtime, kind):
    context = browser.new_context(viewport={'width': 1200, 'height': 900}, device_scale_factor=4)
    page = None
    try:
        page, errors, poll, tick = start(context, origin, runtime)
        wait = lambda n: poll("t=>entryModule.applicationSession.snapshot().application.tick>=t", tick() + n)
        def press(global_name, offset):
            point = native(page, BUTTON, [global_name, offset, None]); page.mouse.move(point['x'], point['y']); page.mouse.down(); wait(2); page.mouse.up()
        assert native(page, AREA) == 'Adoption Center'
        breed = breed_for(native(page, CATALOG), kind)
        free = native(page, ADOPTION).index(None)
        press('global66aacc', 0x3c60 + free * 16); poll("()=>document.querySelector('[data-native-popup=true]')!==null")
        rows = page.evaluate("()=>[...document.querySelectorAll('[data-native-popup] [data-command-id]')].map(e=>[Number(e.dataset.commandId),e.textContent])")
        page.locator(f'[data-native-popup="true"] [data-command-id="{next(c for c, label in rows if label == breed)}"]').click()
        until = time.monotonic() + 120
        while native(page, ADOPTION)[free] != breed: assert time.monotonic() < until, native(page, ADOPTION); page.wait_for_timeout(200)
        wait(30); press('global66aacc', 0x3c60 + 2 * 16)
        until = time.monotonic() + 180; adopted = False
        while native(page, AREA) != 'Family Room':
            assert time.monotonic() < until and not errors, errors
            dialog = page.locator('[role=dialog][data-native-dialog-id]')
            if dialog.count() and dialog.last.get_attribute('data-native-dialog-id') == '163' and not dialog.last.get_attribute('data-answered'):
                dialog.last.evaluate("e=>e.setAttribute('data-answered','1')")
                heading = page.locator('[role=dialog] [data-native-control-id="1108"]').last.text_content()
                if heading.endswith(' ' + breed) and not adopted:
                    page.locator('[role=dialog] [data-native-control-id="1"]').last.click()
                    page.locator('[role=dialog][data-native-dialog-id="164"]').wait_for(timeout=30000)
                    page.locator('[role=dialog][data-native-dialog-id="164"] [data-native-control-id="1"]').click(); adopted = True
                else: page.locator('[role=dialog] [data-native-control-id="2"]').last.click()
            page.wait_for_timeout(100)
        assert adopted
        until = time.monotonic() + 120
        while breed not in native(page, CASE): assert time.monotonic() < until, native(page, CASE); page.wait_for_timeout(200)
        wait(40); slot = native(page, CASE).index(breed)
        icon = native(page, BUTTON, ['global66ab54', 0x3c74 + (8 + slot) * 16, None]); OUT.mkdir(parents=True, exist_ok=True)
        page.screenshot(path=str(OUT / f'case-slot-{kind}-{runtime}.png'), clip={'x': icon['x'] - 30, 'y': icon['y'] - 15, 'width': 100, 'height': 30})
        assert native(page, "R=>R.owners.heap.bytes(R.owners.world.getNativeApplicationGlobals(),0x167,1)[0]") == 1
        press('global66ab54', 0x3c74 + slot * 16)
        poll("()=>document.querySelector('[role=dialog][data-native-dialog-id=\"176\"]')!==null", timeout=60)
        dialog = page.locator('[role=dialog][data-native-dialog-id="176"]')
        seen = page.evaluate("""()=>{const d=document.querySelector('[role=dialog][data-native-dialog-id="176"]');return{title:d.getAttribute('aria-label'),text:d.querySelector('[data-native-control-id="1106"]').textContent};}""")
        assert seen['title'] and seen['text'], seen
        dialog.locator('[data-native-control-id="1"]').click(); dialog.wait_for(state='detached', timeout=30000)
        before = tick(); wait(20)
        assert native(page, CASE)[slot] == breed and not errors, errors
        return {'kind': kind, 'breed': breed, 'runtime': runtime, 'slot': slot, 'dialog': seen, 'ticks': tick() - before}
    except Exception:
        if page:
            try: OUT.mkdir(parents=True, exist_ok=True); page.screenshot(path=str(OUT / f'case-slot-{kind}-{runtime}-failure.png'))
            except Exception: pass
        raise
    finally:
        context.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    parser.add_argument('--kinds', default='cat,dog,bunny,pig')
    parser.add_argument('--runtime', choices=['worker', 'main'], default='worker')
    parser.add_argument('--serve-head', action='append', default=[], help='serve the committed web/NAME instead of the working copy')
    args = parser.parse_args()
    base = handler_for(load_project_assets(), runtime_config={'hidden': [], 'disabled': [], 'skipPregame': True, 'pigsBunnies': True})

    class Handler(base):
        def log_message(self, *a): pass
        def do_GET(self):
            path = self.path.split('?')[0].lstrip('/')
            if path not in args.serve_head: return super().do_GET()
            body = subprocess.run(['git', 'show', 'HEAD:web/' + path], cwd=ROOT, capture_output=True, check=True).stdout
            self.send_response(200); self.send_header('Content-Type', 'text/javascript; charset=utf-8'); self.send_header('Content-Length', str(len(body))); self.send_header('Cache-Control', 'no-store'); self.end_headers(); self.wfile.write(body)
    server = PetzHTTPServer(('127.0.0.1', 0), Handler); threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel='msedge', headless=True)
            try:
                for kind in args.kinds.split(','): print(json.dumps(check(browser, f'http://127.0.0.1:{server.server_port}', args.runtime, kind)), flush=True)
            finally: browser.close()
    finally:
        server.shutdown(); server.server_close()


if __name__ == '__main__':
    main()
