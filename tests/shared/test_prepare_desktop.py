import hashlib
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

from server.petz import voice_engine
from deploy.test_web_releases import make_image
from deploy.web_releases import WebReleases
from server.petz.runtime_assets import WIDESCREEN_FILES, export_runtime_assets
from tests.babyz.test_desktop_payload import make_babyz_bundle, make_stock_house
from tests.petz import test_runtime_assets
from tools.shared.prepare_desktop import prepare_desktop


class PrepareDesktopTests(unittest.TestCase):
    def setUp(self):
        # Bootstrap bytes are authored here so this runs in the asset-free CI checkout.
        fixture_voice = Path(self.enterContext(TemporaryDirectory()))
        sources = []
        for path, size, digest in voice_engine.VOICE_ENGINE_FILES:
            if not path.startswith('vosk/model/'):
                target = fixture_voice / path
                target.parent.mkdir(parents=True, exist_ok=True)
                target.write_bytes(path.encode())
                size, digest = target.stat().st_size, hashlib.sha256(path.encode()).hexdigest()
            sources.append((path, size, digest))
        for path in [*voice_engine.kept_licence_files(), 'notices/moonshine-LICENSE.txt', 'notices/moonshine-third-party.txt']:
            target = fixture_voice / path
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_text('Fixture license', encoding='utf-8')
        self.enterContext(patch.object(voice_engine, 'VOICE_ROOT', fixture_voice))
        self.enterContext(patch.object(voice_engine, 'VOICE_ENGINE_FILES', sources))

    def test_petz_routes_serve_the_release_and_verified_native_assets(self):
        with TemporaryDirectory() as temp:
            root = Path(temp)
            build, _, files = make_image(root / 'web', oddballz=True)
            manifest = test_runtime_assets.RuntimeAssetsTests().fixture(root / 'source')
            room = root / 'rooms' / 'Toy Closet'
            room.mkdir(parents=True)
            (room.parent / 'rooms.json').write_text(json.dumps([
                {'room': 'Toy Closet', 'backdrop': 'TOYCLOSET', 'films': [], 'files': ['63.str']}
            ]))
            for name in ('TOYCLOSET.json', 'TOYCLOSET.jxl', '63.str'):
                (room / name).write_bytes(name.encode('ascii'))
            art = root / 'art'
            art.mkdir()
            for name in WIDESCREEN_FILES | {'wide-p4-toycloset.jxl', 'wide-p4-familyroomn-window.jxl'}:
                (art / name).write_bytes(name.encode())
            export_runtime_assets(root / 'source', root / 'assets', restored_rooms=room.parent, widescreen_art=art)
            out = root / 'payload'
            with patch.dict('os.environ', {'PETZ_FPS': 'invalid', 'PETZ_REHOMING_ENABLED': 'false'}), \
                    patch('socket.socket.connect', side_effect=AssertionError('desktop preparation must be offline')):
                prepare_desktop('petz', root / 'web', out, assets=root / 'assets')
            for name in ('TOYCLOSET.json', 'TOYCLOSET.jxl', '63.str'):
                self.assertEqual((out / 'petz/restored-rooms/Toy Closet' / name).read_bytes(), (room / name).read_bytes())
            release = out / 'releases' / build
            self.assertEqual((release / 'app.js').read_bytes(), files['app.js'])
            self.assertFalse((release / 'oddballz-app.js').exists())
            self.assertIn(f'/releases/{build}/app.js', (out / 'petz/index.html').read_text())
            self.assertTrue((out / 'petz/loading.jxl').is_file())
            self.assertEqual((out / 'content/images/wide-fantasycastle.jxl').read_bytes(), b'wide-fantasycastle.jxl')
            self.assertEqual((out / 'content/images/wide-p4-toycloset.jxl').read_bytes(), b'wide-p4-toycloset.jxl')
            window = out / 'content/images/wide-p4-familyroomn-window.jxl'
            self.assertEqual(window.read_bytes(), window.name.encode())
            native = out / 'api/native-application'
            self.assertEqual(json.loads((native / 'manifest.json').read_bytes()), manifest)
            sizes = json.loads((native / 'sizes.json').read_bytes())
            for row in [manifest['strings'], *manifest['entries'], *manifest['bytes']['parts'], manifest['scenes'][0]['packet']]:
                self.assertEqual((native / row['file']).stat().st_size, sizes['files'][row['file']])
            self.assertEqual(json.loads((out / 'api/native-help').read_bytes()), {'help': 'fixture'})
            config = json.loads((out / 'api/runtime-config').read_bytes())
            self.assertEqual(config['buildId'], build)
            self.assertTrue(config['desktopStorage'])
            self.assertEqual(config['roomSet'], 'restored')
            self.assertEqual((config['maxPets'], config['maxPetsCap']), (50, 100))
            self.assertTrue(config['hideHappyPetCertificate'])
            self.assertEqual(config['rehoming'], {'enabled': True, 'maxPetBytes': 262144,
                                                  'visitSeconds': 60, 'nameFilter': True})
            self.assertFalse((out / 'api/rehoming').exists(), 'listings are served live by the desktop application')
            packages = json.loads((out / 'voice-packages.json').read_bytes())['engines']
            self.assertEqual(set(packages), {'vosk', 'moonshine'})
            self.assertFalse((out / 'voice').exists())
            for engine, rows in packages.items():
                self.assertTrue(json.loads((out / 'api/voice-engine').read_bytes())['engines'][engine]['available'])
                for row in rows:
                    if 'bundled' in row:
                        self.assertEqual((out / row['bundled']).stat().st_size, row['size'])
                    else:
                        self.assertTrue(row['url'].startswith('https://'))
                        self.assertEqual(len(row['sha256']), 64)
            self.assertTrue((out / 'notices/voice/notices/moonshine-LICENSE.txt').is_file())
            self.assertFalse((out / 'source').exists())
            self.assertFalse((out / 'oddballz').exists())
            with self.assertRaisesRegex(ValueError, 'empty directory'):
                prepare_desktop('petz', root / 'web', out, assets=root / 'assets')
            combined = root / 'both'
            with self.assertRaisesRegex(ValueError, 'no Oddballz bundle'):
                prepare_desktop('both', root / 'web', combined, assets=root / 'assets')
            self.assertFalse(combined.exists())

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
            self.assertTrue((out / 'oddballz/loading.jxl').is_file())
            self.assertTrue((out / 'api/oddballz/bundle/manifest.json').is_file())
            self.assertFalse((out / 'api/native-application').exists())
            config = json.loads((out / 'api/runtime-config').read_bytes())
            self.assertTrue(config['desktopStorage'])
            self.assertEqual(config['oddballzMaxCreatures'], 100)
            self.assertNotIn('rehoming', config)
            self.assertFalse((out / 'api/rehoming').exists())
            self.assertFalse((out / 'releases' / build / 'app.js').exists())
            bundle = root / 'assets/oddballz/bundle'
            standalone = root / 'standalone'
            prepare_desktop('oddballz', root / 'web', standalone, oddballz_bundle=bundle)
            def contents(folder):
                return {p.relative_to(folder): p.read_bytes() for p in folder.rglob('*') if p.is_file()}
            self.assertEqual(contents(standalone), contents(out))
            combined = root / 'both'
            with patch('tools.shared.prepare_desktop.WebReleases', wraps=WebReleases) as validation:
                prepare_desktop('both', root / 'web', combined, assets=root / 'assets')
            validation.assert_called_once_with(root / 'web')
            petz = root / 'petz'
            prepare_desktop('petz', root / 'web', petz, assets=root / 'assets')
            self.assertEqual(contents(combined / 'petz'), contents(petz))
            self.assertEqual(contents(combined / 'oddballz'), contents(standalone))
            blob = next(bundle.glob('*.bin'))
            damaged = bytearray(blob.read_bytes())
            damaged[0] ^= 1
            blob.write_bytes(damaged)
            with self.assertRaisesRegex(ValueError, 'integrity mismatch'):
                prepare_desktop('oddballz', root / 'web', root / 'invalid', oddballz_bundle=bundle)
            self.assertFalse((root / 'invalid').exists())

    def test_babyz_from_combined_and_standalone_house_and_all_games_export(self):
        with TemporaryDirectory() as temp:
            root = Path(temp)
            build, _, _ = make_image(root / 'web', revision='new URL("./worker.js",import.meta.url)', oddballz=True)
            fixtures = test_runtime_assets.RuntimeAssetsTests()
            fixtures.fixture(root / 'source')
            fixtures.oddballz_fixture(root / 'oddballz')
            house = root / 'babyz-build' / 'house'
            make_stock_house(house, requires_bundle=True)
            bundle = root / 'babyz-build' / 'bundle'
            bundle_files = make_babyz_bundle(bundle)
            export_runtime_assets(root / 'source', root / 'assets', root / 'oddballz',
                                  babyz_house=house, babyz_bundle=bundle)

            def contents(folder):
                return {p.relative_to(folder): p.read_bytes() for p in folder.rglob('*') if p.is_file()}

            out = root / 'babyz'
            prepare_desktop('babyz', root / 'web', out, assets=root / 'assets')
            self.assertTrue((out / 'babyz/index.html').is_file())
            self.assertTrue((out / 'api/babyz/bundle/manifest.json').is_file())
            self.assertEqual({p.name for p in (out / 'api/babyz/bundle').iterdir()}, set(bundle_files))
            self.assertTrue((out / 'shared/browser-babyz-desktop.js').is_file())
            self.assertTrue((out / 'shared/browser-i18n.js').read_text(encoding='utf-8').startswith('const english=JSON.parse('))
            self.assertTrue((out / 'api/voice-engine').is_file())
            self.assertFalse((out / 'releases').exists())
            self.assertFalse((out / 'api/native-application').exists())
            self.assertFalse((out / 'api/oddballz').exists())
            config = json.loads((out / 'api/runtime-config').read_bytes())
            self.assertEqual(config['buildId'], build)
            self.assertTrue(config['desktopStorage'])
            self.assertNotIn('rehoming', config)
            self.assertNotIn('oddballzMaxCreatures', config)

            standalone = root / 'babyz-standalone'
            prepare_desktop('babyz', None, standalone, babyz_house=house)
            standalone_config = json.loads((standalone / 'api/runtime-config').read_bytes())
            self.assertEqual(len(standalone_config['buildId']), 64)
            self.assertTrue(standalone_config['desktopStorage'])
            self.assertEqual(
                {k: v for k, v in contents(standalone).items() if k != Path('api/runtime-config')},
                {k: v for k, v in contents(out).items() if k != Path('api/runtime-config')},
            )

            combined = root / 'all'
            with patch('tools.shared.prepare_desktop.WebReleases', wraps=WebReleases) as validation:
                prepare_desktop('all', root / 'web', combined, assets=root / 'assets')
            validation.assert_called_once_with(root / 'web')
            petz = root / 'petz'
            oddballz = root / 'oddballz-only'
            image_maker = root / 'image-maker-only'
            prepare_desktop('petz', root / 'web', petz, assets=root / 'assets')
            prepare_desktop('oddballz', root / 'web', oddballz, assets=root / 'assets')
            prepare_desktop('image-maker', root / 'web', image_maker, assets=root / 'assets')
            self.assertTrue((image_maker / 'tools/image-maker/index.html').is_file())
            self.assertTrue((image_maker / 'api/native-application/sizes.json').is_file())
            self.assertTrue((image_maker / 'api/oddballz/bundle/manifest.json').is_file())
            self.assertTrue((image_maker / 'api/babyz/bundle/manifest.json').is_file())
            self.assertTrue((image_maker / 'shared/browser-image-maker-desktop.js').is_file())
            self.assertTrue((image_maker / 'shared/browser-i18n.js').read_text(encoding='utf-8').startswith('const english=JSON.parse('))
            image_config = json.loads((image_maker / 'api/runtime-config').read_bytes())
            self.assertEqual(image_config['buildId'], build)
            self.assertTrue(image_config['desktopStorage'])
            self.assertTrue(image_config['gameChooser'])
            self.assertNotIn('rehoming', image_config)
            self.assertEqual(contents(combined / 'petz'), contents(petz))
            self.assertEqual(contents(combined / 'oddballz'), contents(oddballz))
            self.assertEqual(contents(combined / 'babyz'), contents(out))
            self.assertEqual(contents(combined / 'image-maker'), contents(image_maker))

            with self.assertRaisesRegex(ValueError, 'Standalone Babyz house'):
                prepare_desktop('petz', root / 'web', root / 'bad-source', babyz_house=house)

            export_runtime_assets(root / 'source', root / 'assets-no-babyz', root / 'oddballz')
            with self.assertRaisesRegex(ValueError, 'no Babyz house'):
                prepare_desktop('all', root / 'web', root / 'missing-babyz', assets=root / 'assets-no-babyz')
            self.assertFalse((root / 'missing-babyz').exists())

    def test_babyz_desktop_exports_trimmed_petz_rabbit_runtime_and_bundle(self):
        with TemporaryDirectory() as temp:
            root = Path(temp)

            def add_rabbit(manifest):
                engine = b'import "./babyz-chunk.js"; new URL("./babyz-rabbit-worker.js", import.meta.url);'
                chunk = b'export const ok = 1;'
                worker = b'self.onmessage = () => {};'
                for name, body in (('babyz-rabbit-engine.js', engine),
                                   ('babyz-chunk.js', chunk),
                                   ('babyz-rabbit-worker.js', worker)):
                    manifest['files'].append({
                        'path': name,
                        'size': len(body),
                        'sha256': hashlib.sha256(body).hexdigest(),
                    })
                manifest['entries']['babyzRabbit'] = 'babyz-rabbit-engine.js'

            build, rel_dir, _ = make_image(root / 'web', oddballz=True, mutate=add_rabbit)
            for name, body in (
                ('babyz-rabbit-engine.js', b'import "./babyz-chunk.js"; new URL("./babyz-rabbit-worker.js", import.meta.url);'),
                ('babyz-chunk.js', b'export const ok = 1;'),
                ('babyz-rabbit-worker.js', b'self.onmessage = () => {};'),
            ):
                (rel_dir / name).write_bytes(body)

            fixtures = test_runtime_assets.RuntimeAssetsTests()
            fixtures.fixture(root / 'source')
            fixtures.oddballz_fixture(root / 'oddballz')
            house = root / 'babyz-build' / 'house'
            make_stock_house(house, requires_bundle=True)
            bundle = root / 'babyz-build' / 'bundle'
            make_babyz_bundle(bundle)
            export_runtime_assets(root / 'source', root / 'assets', root / 'oddballz',
                                  babyz_house=house, babyz_bundle=bundle)

            out = root / 'babyz-with-rabbit'
            prepare_desktop('babyz', root / 'web', out, assets=root / 'assets')
            self.assertTrue((out / 'releases' / build / 'babyz-rabbit-engine.js').is_file())
            self.assertTrue((out / 'releases' / build / 'babyz-chunk.js').is_file())
            self.assertTrue((out / 'releases' / build / 'babyz-rabbit-worker.js').is_file())
            self.assertFalse((out / 'releases' / build / 'app.js').exists())
            self.assertFalse((out / 'releases' / build / 'oddballz-app.js').exists())
            self.assertTrue((out / 'api/native-application/manifest.json').is_file())
            self.assertTrue((out / 'api/native-application/sizes.json').is_file())
            rabbit_cfg = json.loads((out / 'api/babyz/rabbit-runtime.json').read_bytes())
            self.assertEqual(rabbit_cfg, {
                'module': f'/releases/{build}/babyz-rabbit-engine.js',
                'assets': '/api/native-application/',
            })
