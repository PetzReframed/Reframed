import hashlib
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from server.petz.runtime_assets import RuntimeAssets, export_runtime_assets
from server.shared.browser_i18n import IMPORT as I18N_IMPORT
from tests.babyz.test_desktop_payload import make_babyz_bundle, make_stock_house
from tests.petz import test_runtime_assets
from tools.petz.image_maker_desktop_payload import write_image_maker_payload


class ImageMakerDesktopPayloadTests(unittest.TestCase):
    def test_copies_entry_page_cross_game_modules_and_verified_bundles(self):
        with TemporaryDirectory() as temporary:
            root = Path(temporary)
            fixtures = test_runtime_assets.RuntimeAssetsTests()
            manifest = fixtures.fixture(root / 'source')
            fixtures.oddballz_fixture(root / 'oddballz')
            house = root / 'babyz-build' / 'house'
            make_stock_house(house, requires_bundle=True)
            babyz_bundle = root / 'babyz-build' / 'bundle'
            babyz_files = make_babyz_bundle(babyz_bundle)
            room = root / 'rooms' / 'Toy Closet'
            room.mkdir(parents=True)
            (room.parent / 'rooms.json').write_text(json.dumps([
                {'room': 'Toy Closet', 'backdrop': 'TOYCLOSET', 'films': [], 'files': ['63.str']}
            ]))
            for name in ('TOYCLOSET.json', 'TOYCLOSET.jxl', '63.str'):
                (room / name).write_bytes(name.encode('ascii'))
            runtime = export_runtime_assets(
                root / 'source',
                root / 'assets',
                root / 'oddballz',
                restored_rooms=room.parent,
                babyz_house=house,
                babyz_bundle=babyz_bundle,
            )

            payload = root / 'payload'
            etag, cross_game = write_image_maker_payload(payload, runtime)
            self.assertEqual(len(etag), 64)
            self.assertTrue(cross_game)
            self.assertTrue((payload / 'tools' / 'image-maker' / 'index.html').is_file())
            self.assertTrue((payload / 'petz' / 'image' / 'app.js').is_file())
            self.assertTrue((payload / 'petz' / 'image' / 'setups.js').is_file())
            self.assertTrue((payload / 'oddballz' / 'bundle.js').is_file())
            self.assertTrue((payload / 'babyz' / 'bundle.mjs').is_file())
            self.assertTrue((payload / 'shared' / 'browser-image-maker-desktop.js').is_file())
            self.assertFalse((payload / 'shared' / 'backyard-ant-model.js').exists())
            i18n = (payload / 'shared' / 'browser-i18n.js').read_text(encoding='utf-8')
            self.assertTrue(i18n.startswith('const english=JSON.parse('))
            self.assertNotIn(I18N_IMPORT, i18n)
            self.assertTrue((payload / 'vendor' / 'fflate.js').is_file())
            self.assertTrue((payload / 'content' / 'ui-en.json').is_file())
            self.assertTrue((payload / 'favicon.ico').is_file())

            native = payload / 'api' / 'native-application'
            self.assertEqual(json.loads((native / 'manifest.json').read_bytes()), manifest)
            sizes = json.loads((native / 'sizes.json').read_bytes())['files']
            self.assertEqual((native / 'manifest.json').stat().st_size, sizes['manifest.json'])
            self.assertEqual(
                (payload / 'petz' / 'restored-rooms' / 'Toy Closet' / 'TOYCLOSET.jxl').read_bytes(),
                b'TOYCLOSET.jxl',
            )
            self.assertTrue((payload / 'api' / 'oddballz' / 'bundle' / 'manifest.json').is_file())
            self.assertEqual(
                {p.name for p in (payload / 'api' / 'babyz' / 'bundle').iterdir()},
                set(babyz_files),
            )

    def test_petz_only_runtime_disables_cross_game_flag_and_rejects_missing_or_corrupt_bundles(self):
        with TemporaryDirectory() as temporary:
            root = Path(temporary)
            fixtures = test_runtime_assets.RuntimeAssetsTests()
            fixtures.fixture(root / 'source')
            petz_only = export_runtime_assets(root / 'source', root / 'petz-assets')

            payload = root / 'petz-only-payload'
            etag, cross_game = write_image_maker_payload(payload, petz_only)
            self.assertEqual(len(etag), 64)
            self.assertFalse(cross_game)
            self.assertFalse((payload / 'api' / 'oddballz').exists())
            self.assertFalse((payload / 'api' / 'babyz').exists())

            with self.assertRaisesRegex(ValueError, 'requires prepared Petz runtime assets'):
                write_image_maker_payload(root / 'missing-runtime', None)
            with self.assertRaisesRegex(ValueError, 'requires prepared Petz runtime assets'):
                write_image_maker_payload(root / 'empty-runtime', RuntimeAssets(root, {}, []))

            fixtures.oddballz_fixture(root / 'oddballz')
            with_oddballz = export_runtime_assets(root / 'source', root / 'odd-assets', root / 'oddballz')
            blob = next((root / 'odd-assets' / 'oddballz' / 'bundle').glob('*.bin'))
            blob.write_bytes(b'corrupted')
            with self.assertRaisesRegex(ValueError, 'Oddballz payload integrity mismatch'):
                write_image_maker_payload(root / 'bad-odd', with_oddballz)


if __name__ == '__main__':
    unittest.main()
