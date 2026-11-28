"""Two pet files picked back to back on the production page: the second waits for the first, then imports.

Fresh browser storage. Before Run (the test male and female cats, built for the run under --out) and
again while the game plays (default worker, or --runtime main; two copies of the male cat, which
join only after a reload), two pet files under new names are given to the page's pet file input
in one task (two change events), so the second arrives while the first import is running. Both
must end in browser storage with their exact sizes, the status line must end on the page's
existing message, and no page or worker error may occur. The built pet files must not change.

  .venv\\Scripts\\python.exe -m tests.petz.check_browser_page_import_queue --runtime worker
"""
import argparse, base64, hashlib, json, threading, time
from pathlib import Path
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.native_application_context import application_worker
from tests.petz.check_browser_native_goto import SNAPSHOT
from tests.petz.built_pets import build_pets

# Two different pets before Run (two stored copies of one pet would both load at Run): the test male and female cats.
PETS = ('maleCat', 'femaleCat')

# Two File objects into the hidden pet input, one change event each, in one task.
PICK = """(files)=>{const input=document.querySelector('input[type=file][accept=".pet"]');
 for(const [name,bytes] of files){const t=new DataTransfer();t.items.add(new File([Uint8Array.from(atob(bytes),c=>c.charCodeAt(0))],name));input.files=t.files;input.dispatchEvent(new Event('change'));}return true;}"""
STORED = """async names=>{const storage=await (await import('/petz/browser-native-pet-storage.js')).openBrowserNativePetStorage();
 try{return (await storage.loadFiles()).filter(f=>names.includes(f.name)).map(f=>[f.name,f.bytes.length]).sort();}finally{storage.close();}}"""


def run(browser, origin, runtime, pets):
    """pets: the files of the two built cats (PETS)."""
    raw, other = (Path(p).read_bytes() for p in pets); hashes = [hashlib.sha256(b).hexdigest() for b in (raw, other)]
    encode = lambda b: base64.b64encode(b).decode()
    context = browser.new_context(viewport={'width': 1200, 'height': 900})
    try:
        page = context.new_page(); errors = []
        page.on('pageerror', lambda e: errors.append(getattr(e, 'stack', None) or str(e)))
        page.on('worker', lambda wk: wk.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None))
        page.on('console', lambda m: errors.append(m.text) if m.type == 'error' and not m.text.startswith('Failed to load resource:') else None)
        page.goto(origin + ('/petz/?runtime=main' if runtime == 'main' else '/petz/'))
        page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")
        status = page.locator('[data-game-status][role=status]')  # the game's status box (createBrowserGameStatus), inside the game viewport

        def pick(stage, files, message):
            names = [n for n, _ in files]; page.evaluate(PICK, [[n, encode(b)] for n, b in files])
            until = time.monotonic() + 120
            while time.monotonic() < until:
                stored = page.evaluate(STORED, names)
                if len(stored) == 2 and status.inner_text() == message: break
                page.wait_for_timeout(100)
            row = {'stage': stage, 'stored': stored, 'status': status.inner_text(), 'phase': page.evaluate(SNAPSHOT)['phase']}
            print(json.dumps(row), flush=True)
            assert stored == sorted([n, len(b)] for n, b in files), row
            assert row['status'] == message, row
            return row

        result = {'runtime': runtime, 'idle': pick('idle', [('queued-a.pet', raw), ('queued-b.pet', other)], 'Pet imported. Run the game to make it available.')}
        page.get_by_role('button', name='Run', exact=True).click()
        seen, until = [], time.monotonic() + 600
        while time.monotonic() < until:
            snap = page.evaluate(SNAPSHOT)
            if snap['error'] or errors: raise RuntimeError(snap['error'] or '\n'.join(errors))
            if snap['phase'] == 'playing' and snap['tick'] >= 20: break
            dialog = page.locator('[role=dialog]')
            if dialog.count():
                identity = dialog.last.get_attribute('data-native-dialog-id')
                if identity is not None and identity not in seen:
                    seen.append(identity)
                    for control in ('10001', '10002'):
                        button = dialog.last.locator(f'[data-native-control-id="{control}"]')
                        if button.count() and button.is_enabled(): button.click(); break
            page.wait_for_timeout(100)
        assert page.evaluate(SNAPSHOT)['phase'] == 'playing'
        assert ('worker' if application_worker(page) else 'main') == runtime
        result['playing'] = pick('playing', [('queued-c.pet', raw), ('queued-d.pet', raw)], 'Pet imported. Reload this page to make it available.')
        snap = page.evaluate(SNAPSHOT)
        assert not snap['error'] and not errors, errors
        assert [hashlib.sha256(Path(p).read_bytes()).hexdigest() for p in pets] == hashes
        print(json.dumps({'stage': 'page-import-queue-accepted', 'result': result}), flush=True)
        return result
    finally:
        context.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    parser.add_argument('--runtime', choices=['worker', 'main'], default='worker')
    parser.add_argument('--out', type=Path, default=Path(__file__).resolve().parents[2] / 'local' / 'page-import-queue', help='folder for the pets built for the run')
    args = parser.parse_args()
    pets = [row['file'] for row in build_pets(args.out / 'pets', *PETS)]
    base = handler_for(load_project_assets(), runtime_config={'hidden': [], 'disabled': [], 'skipPregame': False})

    class Handler(base):
        def log_message(self, *a): pass
    server = PetzHTTPServer(('127.0.0.1', 0), Handler); threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel='msedge', headless=True)
            try: run(browser, f'http://127.0.0.1:{server.server_port}', args.runtime, pets)
            finally: browser.close()
    finally:
        server.shutdown(); server.server_close()


if __name__ == '__main__':
    main()
