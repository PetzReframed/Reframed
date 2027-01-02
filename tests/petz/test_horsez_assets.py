"""Unit tests for the shipped Horsez (.horse) breed packet and HTTP routes (asset-free)."""
from __future__ import annotations

import base64
from contextlib import ExitStack, contextmanager
import gzip
import hashlib
import json
from pathlib import Path
import tempfile
import threading
import unittest
from unittest.mock import patch
from urllib.error import HTTPError
from urllib.request import Request, urlopen

from deploy.compression import CompressionIndex
from deploy.server import production_handler
from server.petz import horsez_assets, runtime_assets as runtime
from server.shared.crash_reports import CrashReportConfig
from server.shared.server import PetzHTTPServer, handler_for
from tests.petz import test_runtime_assets
from tools.shared.prepare_http_compression import prepare

ROUTE = '/api/petz/horsez/breeds.json'


def synthetic_packet() -> bytes:
    payload = {
        'format': horsez_assets.FORMAT,
        'version': 1,
        'files': [
            {'fileName': 'Mustang.horse.zip', 'encoded': base64.b64encode(b'PK\x03\x04fixture').decode('ascii')},
            {'fileName': 'MBaySun.bmp', 'encoded': base64.b64encode(b'BMfixture').decode('ascii')},
        ],
    }
    return (json.dumps(payload, sort_keys=True, separators=(',', ':'), ensure_ascii=True) + '\n').encode('utf-8')


class HorsezAssetsTests(unittest.TestCase):
    def setUp(self):
        self.root = Path(self.enterContext(tempfile.TemporaryDirectory()))
        self.source = self.root / 'input'
        fixture = test_runtime_assets.RuntimeAssetsTests()
        manifest = fixture.fixture(self.source)
        manifest['entries'][0]['key'] = 'backYard'
        manifest['scenes'][0]['key'] = 'backYard'
        (self.source / 'native-application/manifest.json').write_bytes(runtime.canonical(manifest))
        fixture.record(self.source)
        self.packet_path = self.root / 'breeds.json'
        self.packet = synthetic_packet()
        self.packet_path.write_bytes(self.packet)

    def export(self):
        return runtime.export_runtime_assets(self.source, self.root / 'output', horsez_breeds=self.packet_path)

    @contextmanager
    def server(self, assets=None, compression=(), *, dev_available=True):
        with ExitStack() as stack:
            stack.enter_context(patch.object(horsez_assets, 'horsez_sources_available', return_value=dev_available))
            stack.enter_context(patch.object(horsez_assets, 'build_horsez_breeds_bytes', return_value=self.packet))
            for name in ('ScriptLibrary', 'SoundLibrary', 'TextureLibrary', 'ToolboxAssets', 'CursorAssets'):
                stack.enter_context(patch('server.shared.server.' + name))
            base = handler_for(
                object() if assets is None else None,
                prepared_runtime=assets,
                runtime_config={'hidden': [], 'disabled': []},
                game_chooser=False,
                crash_report_config=CrashReportConfig(enabled=False, directory=self.root / 'reports'),
            )
            handler = production_handler(base, compression=compression) if compression else base
            server = PetzHTTPServer(('127.0.0.1', 0), handler)
            thread = threading.Thread(target=server.serve_forever, daemon=True)
            thread.start()
            try:
                yield f'http://127.0.0.1:{server.server_port}'
            finally:
                server.shutdown()
                server.server_close()
                thread.join(timeout=5)

    def test_export_includes_only_verified_packet_and_preserves_optional_callers(self):
        assets = self.export()
        self.assertEqual(assets.horsez_breeds.read_bytes(), self.packet)
        row = next(r for r in assets.manifest['files'] if r['path'] == horsez_assets.HORSEZ_BREEDS)
        self.assertEqual(
            row,
            {
                'path': horsez_assets.HORSEZ_BREEDS,
                'size': len(self.packet),
                'sha256': hashlib.sha256(self.packet).hexdigest(),
            },
        )
        assets.horsez_breeds.write_bytes(b'x' * len(self.packet))
        with self.assertRaisesRegex(ValueError, 'integrity mismatch'):
            runtime.load_runtime_assets(assets.root)
        old = runtime.export_runtime_assets(self.source, self.root / 'without-horsez')
        self.assertIsNone(old.horsez_breeds)

    def test_invalid_packets_are_rejected(self):
        bad_payloads = (
            b'{}',
            b'{"format":"reframed-horsez-breeds-v1","format":"reframed-horsez-breeds-v1"}',
            json.dumps({'format': horsez_assets.FORMAT, 'version': 1, 'files': [
                {'fileName': '../evil.zip', 'encoded': base64.b64encode(b'x').decode('ascii')}
            ]}).encode('utf-8'),
            json.dumps({'format': horsez_assets.FORMAT, 'version': 1, 'files': [
                {'fileName': 'Mustang.horse.zip', 'encoded': '!!!not-base64!!!'}
            ]}).encode('utf-8'),
            b' ' * (horsez_assets.HORSEZ_LIMIT + 1),
        )
        for raw in bad_payloads:
            with self.subTest(size=len(raw)):
                self.packet_path.write_bytes(raw)
                with self.assertRaises(ValueError):
                    self.export()
                self.assertFalse((self.root / 'output').exists())

    def test_source_and_prepared_routes_are_exact_and_bounded(self):
        assets = self.export()
        for runtime_assets in (None, assets):
            with self.subTest(prepared=runtime_assets is not None), self.server(runtime_assets) as origin:
                with urlopen(origin + ROUTE, timeout=5) as response:
                    self.assertEqual(response.read(), self.packet)
                    self.assertEqual(response.headers.get_content_type(), 'application/json')
                    self.assertEqual(response.headers['Cross-Origin-Embedder-Policy'], 'require-corp')
                with self.assertRaises(HTTPError) as error:
                    urlopen(origin + ROUTE + '?extra=1', timeout=5)
                self.assertEqual(error.exception.code, 400)
                error.exception.close()

    def test_prepared_runtime_never_falls_back_to_source_tree(self):
        assets = runtime.export_runtime_assets(self.source, self.root / 'without-horsez')
        with self.server(assets, dev_available=True) as origin, self.assertRaises(HTTPError) as error:
            urlopen(origin + ROUTE, timeout=5)
        self.assertEqual(error.exception.code, 404)
        error.exception.close()

    def test_bundle_preparation_adds_horsez_sidecars_and_http_revalidates_them(self):
        assets = self.export()
        sidecars = self.root / 'compressed'
        prepare(assets.application_bundle_root, sidecars, 'bundle')
        horsez_sidecars = sidecars / 'horsez'
        manifest = json.loads((horsez_sidecars / 'http-compression.json').read_bytes())
        self.assertEqual([row['path'] for row in manifest['entries']], ['breeds.json'])
        index = CompressionIndex(assets.horsez_breeds.parent, horsez_sidecars, 'horsez')
        with self.server(assets, (index,)) as origin:
            request = Request(origin + ROUTE, headers={'Accept-Encoding': 'gzip'})
            with urlopen(request, timeout=5) as response:
                self.assertEqual(response.headers['Content-Encoding'], 'gzip')
                self.assertEqual(response.headers['Cache-Control'], 'no-cache')
                self.assertEqual(response.headers['Vary'], 'Accept-Encoding')
                self.assertEqual(gzip.decompress(response.read()), self.packet)
                etag = response.headers['ETag']
            with self.assertRaises(HTTPError) as unchanged:
                urlopen(Request(origin + ROUTE, headers={'Accept-Encoding': 'gzip', 'If-None-Match': etag}), timeout=5)
            self.assertEqual(unchanged.exception.code, 304)
            unchanged.exception.close()
        assets.horsez_breeds.write_bytes(b'x' * len(self.packet))
        with self.assertRaisesRegex(ValueError, 'checksum mismatch'):
            CompressionIndex(assets.horsez_breeds.parent, horsez_sidecars, 'horsez')


if __name__ == '__main__':
    unittest.main()
