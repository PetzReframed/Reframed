import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

from deploy.test_web_releases import make_image
from server.petz.runtime_assets import export_runtime_assets
from tests.petz import test_runtime_assets
from tools.shared.prepare_desktop import prepare_desktop


class PrepareDesktopTests(unittest.TestCase):
    def test_petz_routes_serve_the_release_and_verified_native_assets(self):
        with TemporaryDirectory() as temp:
            root = Path(temp)
            build, _, files = make_image(root / 'web', oddballz=True)
            manifest = test_runtime_assets.RuntimeAssetsTests().fixture(root / 'source')
            export_runtime_assets(root / 'source', root / 'assets')
            out = root / 'payload'
            with patch.dict('os.environ', {'PETZ_FPS': 'invalid'}):
                prepare_desktop('petz', root / 'web', out, assets=root / 'assets')
            release = out / 'releases' / build
            self.assertEqual((release / 'app.js').read_bytes(), files['app.js'])
            self.assertFalse((release / 'oddballz-app.js').exists())
            self.assertIn(f'/releases/{build}/app.js', (out / 'petz/index.html').read_text())
            native = out / 'api/native-application'
            self.assertEqual(json.loads((native / 'manifest.json').read_bytes()), manifest)
            sizes = json.loads((native / 'sizes.json').read_bytes())
            for row in [manifest['strings'], *manifest['entries'], *manifest['bytes']['parts'], manifest['scenes'][0]['packet']]:
                self.assertEqual((native / row['file']).stat().st_size, sizes['files'][row['file']])
            self.assertEqual(json.loads((out / 'api/native-help').read_bytes()), {'help': 'fixture'})
            self.assertEqual(json.loads((out / 'api/runtime-config').read_bytes())['buildId'], build)
            self.assertFalse((out / 'source').exists())
            self.assertFalse((out / 'oddballz').exists())
            with self.assertRaisesRegex(ValueError, 'empty directory'):
                prepare_desktop('petz', root / 'web', out, assets=root / 'assets')

    def test_oddballz_from_combined_runtime_omits_the_petz_game(self):
        with TemporaryDirectory() as temp:
            root = Path(temp)
            build, _, files = make_image(root / 'web', revision='new URL("./worker.js",import.meta.url)', oddballz=True)
            fixtures = test_runtime_assets.RuntimeAssetsTests()
            fixtures.fixture(root / 'source')
            fixtures.oddballz_fixture(root / 'oddballz')
            export_runtime_assets(root / 'source', root / 'assets', root / 'oddballz')
            out = root / 'payload'
            prepare_desktop('oddballz', root / 'web', out, assets=root / 'assets')
            self.assertEqual((out / 'releases' / build / 'oddballz-app.js').read_bytes(), files['oddballz-app.js'])
            self.assertEqual((out / 'releases' / build / 'worker.js').read_bytes(), files['worker.js'])
            self.assertTrue((out / 'oddballz/index.html').is_file())
            self.assertTrue((out / 'api/oddballz/bundle/manifest.json').is_file())
            self.assertFalse((out / 'api/native-application').exists())
            self.assertFalse((out / 'releases' / build / 'app.js').exists())
