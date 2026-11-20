"""The JPEG XL picture module, the keeper of the player's pictures with its worker (web/browser-picture-keep*.js) and
the vendored codec (web/shared/browser-picture-jxl.js, web/vendor/jxl_*) are served
with their STATIC routes: the WebAssembly as application/wasm (so it compiles under the page's policy), the loaders
as JavaScript and the licence and notices as text."""
import os
from pathlib import Path
import threading
import unittest
from unittest.mock import patch
from urllib.request import urlopen

from server.shared.server import PetzHTTPServer, handler_for, STATIC, WEB_ROOT

PETZ5 = Path(os.environ.get('PETZ_GAME_DIR', r'D:\Others\Petz 5'))
ROUTES = {'/shared/browser-picture-jxl.js': 'text/javascript; charset=utf-8',
          '/shared/browser-picture-codec-slots.js': 'text/javascript; charset=utf-8',
          '/shared/browser-picture-keep.js': 'text/javascript; charset=utf-8', '/shared/browser-picture-keep-worker.js': 'text/javascript; charset=utf-8',
          '/vendor/jxl_dec.js': 'text/javascript; charset=utf-8', '/vendor/jxl_dec.wasm': 'application/wasm',
          '/vendor/jxl_enc.js': 'text/javascript; charset=utf-8', '/vendor/jxl_enc.wasm': 'application/wasm',
          '/vendor/jxl.LICENSE': 'text/plain; charset=utf-8', '/vendor/jxl-third-party.LICENSE': 'text/plain; charset=utf-8'}


class Store:
    breeds, scenes = {}, {}

    def __init__(self, root):
        self.resource_root = root


class BrowserPictureJxlRouteTests(unittest.TestCase):
    def test_static_routes_name_the_committed_files(self):
        for route, content_type in ROUTES.items():
            with self.subTest(route=route):
                filename, served_type = STATIC[route]
                self.assertEqual(served_type, content_type)
                self.assertEqual('/' + filename, route)
                data = (WEB_ROOT / filename).read_bytes()
                if route.endswith('.wasm'):
                    self.assertEqual(data[:8], b'\0asm\x01\0\0\0')

    def test_served_with_their_types_and_the_page_policy(self):
        with (patch('server.shared.server.ScriptLibrary'), patch('server.shared.server.SoundLibrary'), patch('server.shared.server.TextureLibrary'),
              patch('server.shared.server.ToolboxAssets'), patch('server.shared.server.CursorAssets')):
            server = PetzHTTPServer(('127.0.0.1', 0), handler_for(Store(PETZ5 / 'Resource')))
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            for route, content_type in ROUTES.items():
                with self.subTest(route=route), urlopen(f'http://127.0.0.1:{server.server_port}{route}', timeout=10) as response:
                    self.assertEqual(response.headers['Content-Type'], content_type)
                    self.assertEqual(response.read(), (WEB_ROOT / STATIC[route][0]).read_bytes())
                    self.assertIn("script-src 'self' 'wasm-unsafe-eval';", response.headers['Content-Security-Policy'])
                    self.assertEqual(response.headers['Cross-Origin-Embedder-Policy'], 'require-corp')
        finally:
            server.shutdown()
            server.server_close()


if __name__ == '__main__':
    unittest.main()
