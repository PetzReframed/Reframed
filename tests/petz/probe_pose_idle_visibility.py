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
import threading
import time
from contextlib import closing
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright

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
            elif bundles and route in ('/web/petz/browser-worker-bridge.js','/web/petz/browser-frame-motion.js'):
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


def transition(game, front, hidden):
    front.bring_to_front()
    deadline = time.monotonic() + 8
    while time.monotonic() < deadline:
        snapshot = game.evaluate('async()=>({hidden:document.hidden,observed:await probe.sample()})')
        observed = snapshot['observed']
        if snapshot['hidden'] == hidden and observed['events'][-1]['hidden'] == hidden:
            return observed
        time.sleep(.1)
    raise RuntimeError(f'The page and producer did not both observe hidden={hidden}. A real headed tab change is required.')


def measure(browser, origin, worker, gate):
    with closing(browser.new_context()) as context:
        game = context.new_page()
        cover = context.new_page()
        cover.goto(origin)
        game.on('requestfailed', lambda request: print(f'{request.url} {request.failure}', flush=True))
        game.on('pageerror', lambda error: print(f'Browser error: {error}', flush=True))
        game.goto(origin)
        game.bring_to_front()
        if game.evaluate('document.hidden'):
            raise RuntimeError('The starting game tab must be in the foreground.')
        game.evaluate("""async ([path,worker,gate])=>{
          window.probe=await (await import(path)).startProbe(worker,gate);
        }""", [FIXTURE, worker, gate])
        try:
            rows = []
            for phase, front, hidden, seconds in [('visible', game, False, 2), ('hidden', cover, True, 8),
                                                  ('resumed', game, False, 2)]:
                start = transition(game, front, hidden)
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
                with closing(pw.chromium.launch(headless=False, ignore_default_args=[
                    '--disable-background-timer-throttling', '--disable-renderer-backgrounding',
                    '--disable-backgrounding-occluded-windows'])) as browser:
                    report['chromium'] = browser.version
                    for worker in (False, True):
                        for gate in (False, True):
                            label = ('worker' if worker else 'main') + ('-gated' if gate else '-control')
                            report['activeLane'] = label
                            record()
                            report['lanes'][label] = measure(browser, f'http://127.0.0.1:{server.server_port}/', worker, gate)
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
