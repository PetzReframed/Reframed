"""Local Chromium/Edge probe configuration and loopback web module serving."""

from argparse import ArgumentParser
from contextlib import contextmanager
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

ROOT = Path(__file__).resolve().parents[2]


def browser_channel(description):
    parser = ArgumentParser(description=description)
    parser.add_argument("--browser", choices=("msedge", "chromium"), default="msedge")
    return "msedge" if parser.parse_args().browser == "msedge" else None


class WebFiles(SimpleHTTPRequestHandler):
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript',
                      '.json': 'application/json', '.wasm': 'application/wasm'}


class WebServer(ThreadingHTTPServer):
    # A module worker requests its cold import graph concurrently.
    request_queue_size = 128


@contextmanager
def web_origin(handler_type=WebFiles):
    # A module worker and its WASM fetches use the same source tree as the page.
    handler = partial(handler_type, directory=str(ROOT / 'web'))
    with WebServer(('127.0.0.1', 0), handler) as server:
        thread = Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            yield f'http://127.0.0.1:{server.server_port}'
        finally:
            server.shutdown()
            thread.join()
