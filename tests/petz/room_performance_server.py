"""Serve one checkout's game modules and the browser fixture used by the room measurement."""
import argparse
import hashlib
from pathlib import Path
from urllib.request import urlopen

from server.petz.import_assets import load_project_assets
from server.shared.server import PetzHTTPServer, WEB_ROOT, handler_for
from tests.petz.native_application_context import FIXTURES


def room_server(port, release, config=None):
    web_root = WEB_ROOT
    if release:
        from tools.shared.build_release import ensure_built
        web_root = ensure_built()
    base = handler_for(load_project_assets(), runtime_config=config, web_root=web_root)

    class Handler(base):
        def log_message(self, *args):
            pass

        def do_GET(self):
            # The checked fixture imports the actual game modules via /petz/.
            # It lives outside both web/ and the generated build/web-release/.
            path = self.path.split('?', 1)[0]
            if path == '/tests/petz/controlled-room-replay.html':
                self.send_data(200, b'<!doctype html><div id="game"></div>',
                               'text/html; charset=utf-8')
            elif path in ('/tests/petz/browser-application-startup-fixture.mjs', '/tests/petz/browser-application-startup-worker.js',
                          '/tests/petz/controlled-room-replay.mjs'):
                # The standalone startup test serves web/ at /web/. These servers
                # use the production module URLs, and both serve the same harness.
                body = (Path(__file__).parent / path.rsplit('/', 1)[1]).read_bytes()
                self.send_data(200, body.replace(b"'../../web/", b"'/"), 'text/javascript; charset=utf-8')
            elif path == FIXTURES:
                self.send_file(WEB_ROOT.parent / FIXTURES.lstrip('/'), 'text/javascript; charset=utf-8')
            else:
                super().do_GET()

    return PetzHTTPServer(('127.0.0.1', port), Handler)


def runtime_evidence(origin, release):
    module = '/petz/native-actor-storage.js'
    with urlopen(origin + module, timeout=15) as response:
        data = response.read()
    markers = {'record-accessors': b'const RELEASE_FIELD_ACCESSORS = new Map(',
               'fudger-aliases': b'const RELEASE_FUDGER_ALIASES = ['}
    passes = [name for name, marker in markers.items() if marker in data]
    if passes != (list(markers) if release else []) or b'createNativeHeapRecordViews' not in data:
        raise ValueError(f'Expected {"release" if release else "source"} game modules, found passes {passes}.')
    with urlopen(origin + FIXTURES, timeout=15) as response:
        fixture = response.read()
    if b'/petz/native-application-update.js' not in fixture:
        raise ValueError('The native browser measurement fixture was not served.')
    return {'modules': 'release' if release else 'source', 'module': module, 'sha256': hashlib.sha256(data).hexdigest(),
            'passes': passes, 'fixtureSha256': hashlib.sha256(fixture).hexdigest()}


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--port', type=int, required=True)
    parser.add_argument('--release', action='store_true')
    args = parser.parse_args()
    with room_server(args.port, args.release) as server:
        server.serve_forever()
