"""The Back Yard model is a bounded, verified Petz resource without an Oddballz bundle."""
from contextlib import contextmanager, ExitStack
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
from server.petz import runtime_assets as runtime
from server.shared.crash_reports import CrashReportConfig
from server.shared.server import PetzHTTPServer, STATIC, handler_for
from tests.petz import test_runtime_assets
from tools.shared.prepare_http_compression import prepare


ROUTE = '/api/petz/backyard-ants/model.json'


class BackyardAntAssetsTests(unittest.TestCase):
    def setUp(self):
        self.root = Path(self.enterContext(tempfile.TemporaryDirectory()))
        self.source = self.root / 'input'
        fixture = test_runtime_assets.RuntimeAssetsTests()
        manifest = fixture.fixture(self.source)
        manifest['entries'][0]['key'] = 'backYard'
        manifest['scenes'][0]['key'] = 'backYard'
        (self.source / 'native-application/manifest.json').write_bytes(runtime.canonical(manifest))
        fixture.record(self.source)
        self.model = self.root / 'model.json'
        self.packet = runtime.canonical({
            'format': 'reframed-backyard-ant-model', 'version': 1, 'source': 'ZOTT/ANT',
            'model': {'balls': [{'ball': n} for n in range(67)]},
            'frames': [{'number': n, 'positions': [0] * 201} for n in range(24)],
            'walk': list(range(15)), 'carry': list(range(15, 24)),
        })
        self.model.write_bytes(self.packet)

    def export(self):
        return runtime.export_runtime_assets(self.source, self.root / 'output', ant_model=self.model)

    @contextmanager
    def server(self, assets=None, compression=()):
        with ExitStack() as stack:
            stack.enter_context(patch.object(runtime, 'BACKYARD_ANT_SOURCE', self.model))
            for name in ('ScriptLibrary', 'SoundLibrary', 'TextureLibrary', 'ToolboxAssets', 'CursorAssets'):
                stack.enter_context(patch('server.shared.server.' + name))
            base = handler_for(object() if assets is None else None, prepared_runtime=assets,
                runtime_config={'hidden': [], 'disabled': []}, game_chooser=False,
                crash_report_config=CrashReportConfig(enabled=False, directory=self.root / 'reports'))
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

    def test_export_includes_only_verified_model_and_preserves_optional_callers(self):
        assets = self.export()
        self.assertEqual(assets.backyard_ant_model.read_bytes(), self.packet)
        self.assertIsNone(assets.oddballz_bundle_root)
        row = next(row for row in assets.manifest['files'] if row['path'] == runtime.BACKYARD_ANT_MODEL)
        self.assertEqual(row, {'path': runtime.BACKYARD_ANT_MODEL, 'size': len(self.packet),
                               'sha256': hashlib.sha256(self.packet).hexdigest()})
        assets.backyard_ant_model.write_bytes(b'x' * len(self.packet))
        with self.assertRaisesRegex(ValueError, 'integrity mismatch'):
            runtime.load_runtime_assets(assets.root)
        old = runtime.export_runtime_assets(self.source, self.root / 'without-model')
        self.assertIsNone(old.backyard_ant_model)

    def test_invalid_oversized_and_changed_model_are_rejected(self):
        for raw in (b'{}', b'{"version":1,"version":1}', b' ' * (runtime.BACKYARD_ANT_LIMIT + 1)):
            with self.subTest(size=len(raw)):
                self.model.write_bytes(raw)
                with self.assertRaises(ValueError):
                    self.export()
                self.assertFalse((self.root / 'output').exists())
        self.model.write_bytes(self.packet)
        copyfile = runtime.shutil.copyfile

        def changed_copy(source, target):
            copyfile(source, target)
            if source == self.model:
                target.write_bytes(b'x' * len(self.packet))

        with patch.object(runtime.shutil, 'copyfile', side_effect=changed_copy):
            with self.assertRaisesRegex(ValueError, 'integrity mismatch: backyard-ants/model.json'):
                self.export()

    def test_source_and_prepared_routes_are_exact_and_bounded(self):
        assets = self.export()
        for runtime_assets in (None, assets):
            with self.subTest(prepared=runtime_assets is not None), self.server(runtime_assets) as origin:
                with urlopen(origin + ROUTE, timeout=5) as response:
                    self.assertEqual(response.read(), self.packet)
                    self.assertEqual(response.headers.get_content_type(), 'application/json')
                    self.assertEqual(response.headers['Cross-Origin-Embedder-Policy'], 'require-corp')
                for suffix, status in (('?extra=1', 400), ('/other.json', 404)):
                    with self.assertRaises(HTTPError) as error:
                        urlopen(origin + ROUTE + suffix, timeout=5)
                    self.assertEqual(error.exception.code, status)
        self.model.write_bytes(b' ' * (runtime.BACKYARD_ANT_LIMIT + 1))
        with self.server() as origin, self.assertRaises(HTTPError) as error:
            urlopen(origin + ROUTE, timeout=5)
        self.assertEqual(error.exception.code, 422)

    def test_prepared_runtime_never_falls_back_to_project_model(self):
        assets = runtime.export_runtime_assets(self.source, self.root / 'without-model')
        with self.server(assets) as origin, self.assertRaises(HTTPError) as error:
            urlopen(origin + ROUTE, timeout=5)
        self.assertEqual(error.exception.code, 404)

    def test_ant_renderer_imports_work_with_game_chooser_disabled(self):
        with self.server() as origin:
            for name in ('lnz', 'ballz', 'draw', 'raster', 'shape', 'texture', 'art'):
                with self.subTest(module=name), urlopen(origin + '/oddballz/' + name + '.js', timeout=5) as response:
                    self.assertEqual(response.headers.get_content_type(), 'text/javascript')
                    self.assertTrue(response.read())
            with self.assertRaises(HTTPError) as error:
                urlopen(origin + '/oddballz/app.js', timeout=5)
            self.assertEqual(error.exception.code, 404)

    def test_bundle_preparation_adds_model_sidecars_and_http_revalidates_them(self):
        assets = self.export()
        sidecars = self.root / 'compressed'
        prepare(assets.application_bundle_root, sidecars, 'bundle')
        ant_sidecars = sidecars / 'backyard-ants'
        manifest = json.loads((ant_sidecars / 'http-compression.json').read_bytes())
        self.assertEqual([row['path'] for row in manifest['entries']], ['model.json'])
        index = CompressionIndex(assets.backyard_ant_model.parent, ant_sidecars, 'ant-model')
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
        assets.backyard_ant_model.write_bytes(b'x' * len(self.packet))
        with self.assertRaisesRegex(ValueError, 'checksum mismatch'):
            CompressionIndex(assets.backyard_ant_model.parent, ant_sidecars, 'ant-model')

    def test_ant_javascript_modules_have_source_server_routes(self):
        for path in ('petz/native-backyard-ants.js', 'petz/native-backyard-ant-food.js',
                     'petz/backyard-ant-group.js', 'shared/backyard-ant-model.js'):
            self.assertEqual(STATIC['/' + path], (path, 'text/javascript; charset=utf-8'))


if __name__ == '__main__':
    unittest.main()
