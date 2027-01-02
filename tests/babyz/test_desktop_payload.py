import hashlib
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

from server.petz import voice_engine
from server.shared.browser_i18n import IMPORT as I18N_IMPORT
from server.shared.crash_reports import CrashReportConfig, CrashReportStore, ReportRejected
from tools.babyz.desktop_payload import write_babyz_payload


def make_stock_house(house: Path, *, requires_bundle: bool = False) -> dict[str, bytes]:
    (house / 'assets').mkdir(parents=True)
    module = b'export const room = "Playroom";'
    sound = b'fLaCfixture-sound-bytes'
    assets = {
        hashlib.sha256(module).hexdigest() + '.mjs': module,
        hashlib.sha256(sound).hexdigest() + '.flac': sound,
    }
    for name, data in assets.items():
        (house / 'assets' / name).write_bytes(data)
    manifest = json.dumps([f'./assets/{name}' for name in sorted(assets)])
    bundle_attr = ' data-babyz-bundle="/api/babyz/bundle/"' if requires_bundle else ''
    page = (
        f'<div id="babyz-start" data-babyz-stock-house="true"{bundle_attr}></div>'
        '<form id="babyz-stock-form"></form>'
        f'<script type="application/json" data-page-modules>{manifest}</script>'
        f'<script type="module" src="./assets/{sorted(assets)[0]}"></script>'
    ).encode()
    (house / 'index.html').write_bytes(page)
    (house / 'stock-house.sha256').write_text(hashlib.sha256(page).hexdigest() + '\n', encoding='ascii')
    return assets


def make_babyz_bundle(bundle: Path) -> dict[str, bytes]:
    bundle.mkdir(parents=True, exist_ok=True)
    core = b'fixture-babyz-core-packet'
    anim = b'fixture-babyz-anim-packet'
    core_sha = hashlib.sha256(core).hexdigest()
    anim_sha = hashlib.sha256(anim).hexdigest()
    blobs = {
        core_sha + '.bin': core,
        anim_sha + '.bin': anim,
    }
    for name, data in blobs.items():
        (bundle / name).write_bytes(data)
    manifest = json.dumps({
        'format': 'babyz-bundle-v1',
        'packets': {
            'core': {'file': core_sha + '.bin', 'size': len(core), 'sha256': core_sha},
            'animations/BABY': {'file': anim_sha + '.bin', 'size': len(anim), 'sha256': anim_sha},
        },
        'rooms': [],
        'clothes': [],
        'toys': [],
        'chests': [],
        'animations': {
            'BABY': {
                'header': 'animations/BABY.bhd',
                'balls': 120,
                'count': 1,
                'packet': 'animations/BABY',
                'clips': ['animations/BABY/0.bdt'],
            },
        },
        'files': {
            'animations/BABY.bhd': {
                'packet': 'core',
                'offset': 0,
                'size': len(core),
                'sha256': core_sha,
            },
            'animations/BABY/0.bdt': {
                'packet': 'animations/BABY',
                'offset': 0,
                'size': len(anim),
                'sha256': anim_sha,
            },
        },
    }, separators=(',', ':')).encode('utf-8')
    (bundle / 'manifest.json').write_bytes(manifest)
    return {'manifest.json': manifest, **blobs}


class BabyzDesktopPayloadTests(unittest.TestCase):
    def setUp(self):
        # Author voice bootstrap files so this suite runs in an asset-free checkout.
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

    def test_local_routes_copy_verified_house_shared_vendor_and_voice_files(self):
        with TemporaryDirectory() as temporary:
            root = Path(temporary)
            house = root / 'house'
            assets = make_stock_house(house)
            (house / 'private.baby').write_bytes(b'unlisted')
            (house / 'assets' / ('0' * 64 + '.png')).write_bytes(b'unreferenced')

            payload = root / 'site'
            etag = write_babyz_payload(payload, house)
            self.assertEqual(len(etag), 64)
            self.assertEqual((payload / 'babyz' / 'index.html').read_bytes(), (house / 'index.html').read_bytes())
            self.assertEqual({p.name for p in (payload / 'babyz' / 'assets').iterdir()}, set(assets))
            for name, data in assets.items():
                self.assertEqual((payload / 'babyz' / 'assets' / name).read_bytes(), data)
            self.assertFalse((payload / 'babyz' / 'private.baby').exists())
            self.assertTrue((payload / 'babyz' / 'icons' / 'icon-192.png').is_file())
            self.assertTrue((payload / 'babyz' / 'loading.jxl').is_file())
            self.assertTrue((payload / 'favicon.ico').is_file())

            # Shared modules are included without Petz-only helpers and with materialized i18n.
            self.assertTrue((payload / 'shared' / 'browser-babyz-desktop.js').is_file())
            self.assertFalse((payload / 'shared' / 'backyard-ant-model.js').exists())
            i18n = (payload / 'shared' / 'browser-i18n.js').read_text(encoding='utf-8')
            self.assertTrue(i18n.startswith('const english=JSON.parse('))
            self.assertNotIn(I18N_IMPORT, i18n)

            self.assertTrue((payload / 'vendor' / 'fflate.js').is_file())
            self.assertTrue((payload / 'vendor' / 'jxl_dec.wasm').is_file())
            self.assertTrue((payload / 'content' / 'voice-aliases.json').is_file())
            self.assertTrue((payload / 'content' / 'licence.md').is_file())
            self.assertTrue((payload / 'content' / 'about.md').is_file())
            changelog = json.loads((payload / 'content' / 'changelog.json').read_text(encoding='utf-8'))
            self.assertGreater(len(changelog['entries']), 0)
            self.assertFalse((payload / 'content' / 'ui-en.json').exists())

            voice = json.loads((payload / 'api' / 'voice-engine').read_bytes())
            self.assertTrue(voice['engines']['vosk']['available'])
            self.assertTrue(voice['engines']['moonshine']['available'])
            packages = json.loads((payload / 'voice-packages.json').read_bytes())['engines']
            self.assertEqual(set(packages), {'vosk', 'moonshine'})
            for rows in packages.values():
                for row in rows:
                    if 'bundled' in row:
                        self.assertEqual((payload / row['bundled']).stat().st_size, row['size'])

    def test_rejects_damaged_asset_or_missing_stock_marker(self):
        with TemporaryDirectory() as temporary:
            root = Path(temporary)
            house = root / 'house'
            assets = make_stock_house(house)
            asset_name = next(iter(assets))
            (house / 'assets' / asset_name).write_bytes(b'corrupted')
            with self.assertRaises(ValueError):
                write_babyz_payload(root / 'bad-asset', house)

            house2 = root / 'house2'
            make_stock_house(house2)
            (house2 / 'stock-house.sha256').unlink()
            with self.assertRaises(ValueError):
                write_babyz_payload(root / 'no-marker', house2)

    def test_copies_verified_babyz_bundle_and_rejects_missing_or_corrupted_bundle(self):
        with TemporaryDirectory() as temporary:
            root = Path(temporary)
            # Sibling layout (<build>/house + <build>/bundle) used by tools.babyz.assets build.
            sibling_dir = root / 'built'
            sibling_house = sibling_dir / 'house'
            make_stock_house(sibling_house, requires_bundle=True)
            bundle_files = make_babyz_bundle(sibling_dir / 'bundle')
            (sibling_dir / 'bundle' / ('f' * 64 + '.bin')).write_bytes(b'unlisted-blob')

            sibling_out = root / 'site-sibling'
            write_babyz_payload(sibling_out, sibling_house)
            bundle_out = sibling_out / 'api' / 'babyz' / 'bundle'
            self.assertEqual({p.name for p in bundle_out.iterdir()}, set(bundle_files))
            for name, data in bundle_files.items():
                self.assertEqual((bundle_out / name).read_bytes(), data)

            # Nested layout (<assets>/babyz + <assets>/babyz/bundle) used by runtime_assets export.
            nested_house = root / 'runtime-babyz'
            make_stock_house(nested_house, requires_bundle=True)
            make_babyz_bundle(nested_house / 'bundle')
            nested_out = root / 'site-nested'
            write_babyz_payload(nested_out, nested_house)
            self.assertEqual({p.name for p in (nested_out / 'api' / 'babyz' / 'bundle').iterdir()}, set(bundle_files))

            # A slimmed stock house naming data-babyz-bundle requires a bundle directory.
            missing_bundle_house = root / 'no-bundle-dir' / 'house'
            make_stock_house(missing_bundle_house, requires_bundle=True)
            with self.assertRaisesRegex(ValueError, 'requires a Babyz bundle'):
                write_babyz_payload(root / 'missing-bundle-out', missing_bundle_house)

            # Corrupted bundle blob is refused.
            blob_name = next(name for name in bundle_files if name.endswith('.bin'))
            (nested_house / 'bundle' / blob_name).write_bytes(b'tampered')
            with self.assertRaisesRegex(ValueError, 'Babyz bundle payload integrity mismatch'):
                write_babyz_payload(root / 'tampered-bundle-out', nested_house)

    def test_crash_report_store_accepts_babyz_reports_and_requires_game_header(self):
        with TemporaryDirectory() as temporary:
            store = CrashReportStore(CrashReportConfig(enabled=True, directory=Path(temporary) / 'reports'))
            for code, title in (
                ('RF-1234ABCD', 'Babyz Reframed error report'),
                ('BUG-89ABCDEF', 'Babyz Reframed bug report'),
                ('ERR-00112233', 'Babyz Reframed recovered error report'),
            ):
                receipt = store.save({
                    'code': code,
                    'report': f'{title}\nCode: {code}\nGame: Babyz\nTime: 2026-05-01T12:00:00.000Z\n',
                })
                self.assertIn(code, receipt)
            with self.assertRaises(ReportRejected):
                store.save({
                    'code': 'RF-99998888',
                    'report': 'Babyz Reframed error report\nCode: RF-99998888\nTime: 2026-05-01T12:00:00.000Z\n',
                })
