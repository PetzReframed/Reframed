"""Load the Petz Application worker and its native module graph, without starting gameplay.

Run with --url https://host/petz/ to inspect a live source server or a deployed release.
Without --url, use the project's HTTP handler and checked-out web files on loopback.
"""
import argparse
from contextlib import contextmanager, nullcontext
from pathlib import Path
import re
from tempfile import TemporaryDirectory
from threading import Thread

from playwright.sync_api import sync_playwright
if not __package__: import os as _os, sys as _sys; _sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', 'shared')); import browser_launch_guard  # started as a script: keeps Chromium off the GPU (tests/shared/browser_launch_guard.py)


@contextmanager
def source_page():
    from server.petz.runtime_assets import RuntimeAssets
    from server.shared.server import handler_for, PetzHTTPServer

    with TemporaryDirectory() as directory:
        # Only the real HTTP module routes are needed. The empty asset root makes a
        # dependency on a prepared gameplay bundle visible as an HTTP failure.
        assets = RuntimeAssets(Path(directory), {}, [])
        base = handler_for(prepared_runtime=assets, game_chooser=False)
        class Handler(base):
            def log_message(self, *_args):
                pass

        with PetzHTTPServer(('127.0.0.1', 0), Handler) as server:
            thread = Thread(target=server.serve_forever, daemon=True)
            thread.start()
            try:
                yield f'http://127.0.0.1:{server.server_port}/petz/'
            finally:
                server.shutdown()
                thread.join()


PROBE = """url => new Promise((resolve,reject)=>{
    const worker = new Worker(url,{type:'module'});
    const timer = setTimeout(()=>finish('Timed out waiting for the worker import reply'),90000);
    function finish(error,value) {
        clearTimeout(timer);
        worker.terminate();
        if(error)reject(new Error(error));else resolve(value);
    }
    worker.onerror = event=>{
        event.preventDefault();
        finish([event.message || 'Module worker failed to start',event.filename,event.lineno,event.error?.stack].filter(Boolean).join(' '));
    };
    worker.onmessageerror = ()=>finish('Worker sent an unreadable message');
    worker.onmessage = ({data})=>{
        if(data?.k!=='result' || data.i!==1)return;
        if(data.e)finish(data.e.s || data.e.m);
        else finish(null,data.v);
    };
    worker.postMessage({k:'command',name:'checkImports',i:1,args:[]});
})"""


def check(page_url, browser):
    context = browser.new_context(service_workers='block')
    problems = []
    def report(detail):
        if len(problems) < 16 and detail not in problems:
            problems.append(detail)
            print(detail, flush=True)

    def response_seen(response):
        if response.request.resource_type not in ('script', 'worker') and not response.url.split('?',1)[0].endswith('.js'):
            return
        mime = response.headers.get('content-type', '').split(';')[0].lower()
        if response.status >= 400 or response.status == 200 and not ('javascript' in mime or 'ecmascript' in mime):
            report(f'HTTP {response.status} {mime or "(no MIME type)"} {response.url}')

    context.on('response', response_seen)
    context.on('requestfailed', lambda req: report(f'{req.failure} {req.url}') if req.resource_type in ('script','worker') or '.js' in req.url else None)
    page = context.new_page()
    def console_seen(message):
        location = message.location.get('url', '')
        if message.type == 'error' and ('.js' in location or 'module' in message.text.lower()):
            report(f'{message.text} {location}')
    page.on('console', console_seen)
    # Load the actual game document and its policies. Skip automatic page startup
    # while retaining its release-specific module URL for locating the worker.
    entry = re.compile(r'/app\.js(?:\?.*)?$')
    page.route(entry, lambda route: route.fulfill(content_type='text/javascript',body=''))
    try:
        response = page.goto(page_url, wait_until='domcontentloaded', timeout=30000)
        if response is None or not response.ok:
            raise RuntimeError(f'Petz page unavailable: {page_url}')
        worker_url = page.locator('script#game-entry[type=module]').evaluate(
            "script => new URL('./browser-native-application-worker.js', script.src).href",timeout=10000)
        page.unroute(entry)
        print(f'Loading {worker_url}', flush=True)
        try:
            answer = page.evaluate(PROBE, worker_url)
        except Exception as exc:
            details = '\n'.join([f'Worker import failed at {worker_url}: {exc}', *problems])
            raise RuntimeError(details) from exc
        if answer != {'nativeApplication':'function','constructed':False} or problems:
            raise RuntimeError(f'Unexpected worker import result {answer!r} at {worker_url}: {problems!r}')
        print('The module worker imported the native Application and replied before construction.', flush=True)
    finally:
        context.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--url', help='URL of the Petz game page on a running host')
    parser.add_argument('--browser', choices=('chromium','msedge'), default='chromium')
    args = parser.parse_args()
    with (nullcontext(args.url) if args.url else source_page()) as url, sync_playwright() as playwright:
        browser = playwright.chromium.launch(channel='msedge' if args.browser=='msedge' else None, headless=True)
        try:
            check(url,browser)
        finally:
            browser.close()


if __name__ == '__main__':
    main()
