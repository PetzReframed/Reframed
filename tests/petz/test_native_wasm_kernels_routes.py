"""The committed WebAssembly pixel kernels (web/native-wasm-kernels*.wasm, built
from wasm/native-wasm-kernels.ts) are served as application/wasm, so the page
and the game worker can compile them with WebAssembly.instantiateStreaming."""
import os
from pathlib import Path
import threading
import unittest
from unittest.mock import patch
from urllib.request import urlopen

from server.shared.server import PetzHTTPServer, handler_for, STATIC, WEB_ROOT

PETZ5 = Path(os.environ.get('PETZ_GAME_DIR', r'D:\Others\Petz 5'))
ROUTES = ('/petz/native-wasm-kernels.wasm', '/petz/native-wasm-kernels-scalar.wasm')


class Store:
    breeds, scenes = {}, {}

    def __init__(self, root):
        self.resource_root = root


class NativeWasmKernelRouteTests(unittest.TestCase):
    def test_static_routes_name_committed_modules(self):
        for route in ROUTES:
            with self.subTest(route=route):
                filename, content_type = STATIC[route]
                self.assertEqual(content_type, 'application/wasm')
                self.assertEqual((WEB_ROOT / filename).read_bytes()[:8], b'\0asm\x01\0\0\0')

    def test_served_with_the_wasm_type_and_page_policy(self):
        with (patch('server.shared.server.ScriptLibrary'), patch('server.shared.server.SoundLibrary'), patch('server.shared.server.TextureLibrary'),
              patch('server.shared.server.ToolboxAssets'), patch('server.shared.server.CursorAssets')):
            server = PetzHTTPServer(('127.0.0.1', 0), handler_for(Store(PETZ5 / 'Resource')))
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            for route in ROUTES:
                with self.subTest(route=route), urlopen(f'http://127.0.0.1:{server.server_port}{route}', timeout=10) as response:
                    self.assertEqual(response.headers['Content-Type'], 'application/wasm')
                    self.assertEqual(response.read(), (WEB_ROOT / STATIC[route][0]).read_bytes())
                    self.assertIn("script-src 'self' 'wasm-unsafe-eval';", response.headers['Content-Security-Policy'])
        finally:
            server.shutdown()
            server.server_close()


if __name__ == '__main__':
    unittest.main()
