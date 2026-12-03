"""Count the native-frame producer's idle timer callbacks across real Chromium tab changes.

On a Linux host with full Playwright Chromium and Xvfb:
    xvfb-run -a python -m tests.petz.probe_pose_idle_visibility --out result.json

Four independent headed runs cover main/worker with and without delivering the
visibility flag to the presenter. The small canvas has no pet or simulation loop.
This measures JS callbacks in a hidden, unfrozen tab. It does not measure machine power.
"""
import argparse
import json
import os
import signal
import subprocess
import threading
import time
from contextlib import closing, contextmanager, suppress
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from tempfile import TemporaryDirectory
from urllib.parse import urlsplit

from playwright.sync_api import Error as PlaywrightError, sync_playwright

ROOT = Path(__file__).resolve().parents[2]
FIXTURE = '/tests/petz/pose-idle-visibility.mjs'


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def do_GET(self):
        route = urlsplit(self.path).path
        if route == '/':
            body, mime = b'<!doctype html><title>Pose visibility</title><body></body>', 'text/html'
        else:
            file = (ROOT / route.lstrip('/')).resolve()
            bundles = os.environ.get('PETZ_PERF_PROBE_MODULES')
            if bundles and route == FIXTURE:
                file = Path(bundles) / 'tests/petz/pose-idle-visibility.js'
            elif bundles and route in ('/web/petz/browser-worker-bridge.js','/web/petz/browser-frame-motion.js',
                                       '/web/petz/browser-frame-display.js'):
                file = Path(bundles) / route.lstrip('/')
            elif route.startswith('/tests/petz/') and file.name in ('native-wasm-kernels.wasm','native-wasm-kernels-scalar.wasm'):
                file = ROOT / 'web/petz' / file.name
            elif not (route == FIXTURE or (file.is_relative_to(ROOT / 'web') and file.suffix in ('.js', '.wasm'))):
                self.send_error(404)
                return
            if not file.is_file():
                print(f'Missing probe module {route}', flush=True)
                self.send_error(404)
                return
            body, mime = file.read_bytes(), 'application/wasm' if file.suffix == '.wasm' else 'text/javascript'
        self.send_response(200)
        self.send_header('Content-Type', mime)
        self.send_header('Content-Length', str(len(body)))
        self.send_header('Cross-Origin-Opener-Policy', 'same-origin')
        self.send_header('Cross-Origin-Embedder-Policy', 'require-corp')
        self.end_headers()
        self.wfile.write(body)


def transition(game, cover, session, tabs, hidden):
    front = tabs['cover' if hidden else 'game']
    session.send('Target.activateTarget', {'targetId': front['targetId']})
    deadline = time.monotonic() + 8
    while time.monotonic() < deadline:
        snapshot = game.evaluate('async()=>({hidden:document.hidden,observed:await probe.sample()})')
        cover_hidden = cover.evaluate('document.hidden')
        observed = snapshot['observed']
        if snapshot['hidden'] == hidden and cover_hidden != hidden and observed['events'][-1]['hidden'] == hidden:
            return observed
        time.sleep(.1)
    raise RuntimeError(f'Expected game.hidden={hidden}, cover.hidden={not hidden}. '
                       f'Observed game={snapshot}, cover.hidden={cover_hidden}, tabs={tabs}')


@contextmanager
def headed_context(chromium):
    # Playwright's normal launch sets Emulation.setFocusEmulationEnabled on
    # every page. The default context of a no_defaults CDP connection keeps
    # Chromium's genuine focus, visibility and timer policy.
    with TemporaryDirectory() as profile:
        process = subprocess.Popen([chromium.executable_path, f'--user-data-dir={profile}',
                                    '--remote-debugging-port=0', '--no-first-run',
                                    '--no-default-browser-check', '--no-sandbox', 'about:blank'],
                                   start_new_session=True)
        try:
            port_file = Path(profile) / 'DevToolsActivePort'
            deadline = time.monotonic() + 30
            while time.monotonic() < deadline:
                if process.poll() is not None:
                    raise RuntimeError(f'Headed Chromium exited with {process.returncode} before CDP startup.')
                lines = port_file.read_text().splitlines() if port_file.exists() else []
                if lines and lines[0].isdigit():
                    break
                time.sleep(.1)
            else:
                raise RuntimeError('Timed out waiting for the headed Chromium debugging port.')
            with closing(chromium.connect_over_cdp(f'http://127.0.0.1:{lines[0]}', no_defaults=True)) as browser:
                try:
                    yield browser.contexts[0]
                finally:
                    # Closing a CDP connection only detaches the driver. Ask the
                    # browser to flush the profile and exit with its renderers.
                    with suppress(PlaywrightError):
                        browser.new_browser_cdp_session().send('Browser.close')
        finally:
            try:
                process.wait(timeout=8)
            except subprocess.TimeoutExpired:
                with suppress(ProcessLookupError):
                    os.killpg(process.pid, signal.SIGTERM)
                try:
                    process.wait(timeout=5)
                except subprocess.TimeoutExpired:
                    with suppress(ProcessLookupError):
                        os.killpg(process.pid, signal.SIGKILL)
                    process.wait(timeout=5)


def measure(chromium, origin, worker, gate, diagnostics):
    with headed_context(chromium) as context:
        game = context.pages[0]
        session = context.new_cdp_session(game)
        diagnostics['chromium'] = session.send('Browser.getVersion')['product']
        with context.expect_page() as created:
            target = session.send('Target.createTarget', {'url': 'about:blank', 'newWindow': False})
        cover = created.value
        cover.goto(origin)
        game.on('requestfailed', lambda request: print(f'{request.url} {request.failure}', flush=True))
        game.on('pageerror', lambda error: print(f'Browser error: {error}', flush=True))
        game.goto(origin)
        tabs = diagnostics['tabs'] = {}
        for name, tab in [('game', game), ('cover', cover)]:
            tab_session = context.new_cdp_session(tab)
            target_id = tab_session.send('Target.getTargetInfo')['targetInfo']['targetId']
            window_id = tab_session.send('Browser.getWindowForTarget', {'targetId': target_id})['windowId']
            tabs[name] = {'targetId': target_id, 'windowId': window_id}
        if tabs['cover']['targetId'] != target['targetId'] or tabs['cover']['windowId'] != tabs['game']['windowId']:
            raise RuntimeError(f'Expected two tabs in one Chromium window, got {tabs}.')
        session.send('Target.activateTarget', {'targetId': tabs['game']['targetId']})
        deadline = time.monotonic() + 8
        while time.monotonic() < deadline:
            visibility = {name: page.evaluate('document.visibilityState') for name, page in
                          [('game', game), ('cover', cover)]}
            if visibility == {'game': 'visible', 'cover': 'hidden'}:
                break
            time.sleep(.1)
        else:
            raise RuntimeError(f'Failed initial tab activation: visibility={visibility}, tabs={tabs}.')
        game.evaluate("""async ([path,worker,gate])=>{
          window.probe=await (await import(path)).startProbe(worker,gate);
        }""", [FIXTURE, worker, gate])
        try:
            rows = []
            for phase, hidden, seconds in [('visible', False, 2), ('hidden', True, 8), ('resumed', False, 2)]:
                start = transition(game, cover, session, tabs, hidden)
                time.sleep(seconds)  # Count in the game realm without repeatedly waking it.
                end = game.evaluate('()=>probe.sample()')
                if not end['identified'] or end['worker'] != worker or end['events'] != start['events']:
                    raise RuntimeError(f'{phase}: unexpected timer origin, realm or extra visibility transition: {end}')
                if [e['hidden'] for e in end['events']] != [False, True, False][:len(rows)+1]:
                    raise RuntimeError(f'{phase}: unexpected visibility history: {end}')
                count = end['count'] - start['count']
                should_run = not hidden or not gate
                if start['sampling'] != should_run or end['sampling'] != should_run or (count > 0) != should_run:
                    raise RuntimeError(f'{phase}: sampler state or callback count disagrees: {start} -> {end}')
                if hidden and gate and end['count'] != end['events'][-1]['count']:
                    raise RuntimeError('The sampler fired after the hidden event reached the producer.')
                rows.append({'phase': phase, 'callbacks': count, 'elapsedMs': round(end['at'] - start['at'], 2),
                             'sampling': end['sampling'], 'event': end['events'][-1]})
            return rows
        finally:
            game.evaluate('()=>probe.finish()')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--out', type=Path, required=True)
    args = parser.parse_args()
    args.out.parent.mkdir(parents=True, exist_ok=True)
    report = {'status': 'running', 'lanes': {}}
    def record():
        args.out.write_text(json.dumps(report, indent=2) + '\n', encoding='utf-8')
    record()
    try:
        with ThreadingHTTPServer(('127.0.0.1', 0), Handler) as server, sync_playwright() as pw:
            threading.Thread(target=server.serve_forever, daemon=True).start()
            try:
                for worker in (False, True):
                    for gate in (False, True):
                        label = ('worker' if worker else 'main') + ('-gated' if gate else '-control')
                        report['activeLane'] = label
                        diagnostics = report.setdefault('diagnostics', {}).setdefault(label, {})
                        record()
                        report['lanes'][label] = measure(pw.chromium, f'http://127.0.0.1:{server.server_port}/',
                                                         worker, gate, diagnostics)
                        report['chromium'] = diagnostics['chromium']
                        record()
            finally:
                server.shutdown()
        report['status'] = 'passed'
    except Exception as error:
        report.update(status='failed', error=str(error)[:2000])
        raise
    finally:
        record()


if __name__ == '__main__':
    main()
