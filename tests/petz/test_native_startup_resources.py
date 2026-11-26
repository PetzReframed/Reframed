import base64
from hashlib import sha256
import unittest
from unittest.mock import patch

from server.petz.assets import AssetError, Resource
from server.petz.native_texture_resources import native_startup_resource_packet, native_lnz_resource_packet
from tests.petz.test_native_lnz_resource_provider import Store


def fixture():
    store = Store()
    for container, rows in (
        ('Catz/Test.cat', [('SCP', 'TEST', b'overlay'), ('TXT', 'TESTSND', b'original\r\n'), ('SPR', 'CASEICON', b'original sprite'), ('WAV', 'TESTVOICE', b'RIFF original voice'), ('6', '63', b'original string block'), ('10', '1003', b'original descriptor')]),
        ('Catz 5 Rez.dll', [('BHD', 'CAT', b'directory'), ('BDT', 'CAT0', b'original frame bytes'), ('SCP', 'CAT', b'script')]),
        ('Petz 5 Rez.dll', [('TXT', 'SOUNDS_GLOBAL', b'common')]),
    ):
        module = store.modules[container]
        for kind, name, data in rows:
            module.resources.append(Resource(kind, name, '1033', len(module.data), len(data)))
            module.data += data
    return store


class NativeStartupResourcesTests(unittest.TestCase):
    def test_module_evidence_and_resources_are_exact_source_slices(self):
        store = fixture()
        packet = native_startup_resource_packet(store, store.breed_id)
        self.assertEqual(packet['scope'], 'breed-startup-resources')
        self.assertEqual(base64.b64decode(packet['breedModule']['encoded']), store.modules['Catz/Test.cat'].data)
        for module in packet['modules']:
            source = store.modules[module['container']]
            self.assertEqual(module['sha256'], sha256(source.data).hexdigest())
            for resource in module['resources']:
                expected = source.data[resource['offset']:resource['offset'] + resource['size']]
                self.assertEqual(base64.b64decode(resource['encoded']), expected)
                self.assertEqual(resource['sha256'], sha256(expected).hexdigest())
        self.assertEqual({r['type'] for m in packet['modules'] for r in m['resources']}, {'LNZ', 'BHD', 'BDT', 'SCP', 'TXT', 'SPR', 'WAV', '6', '10'})

    def test_duplicate_language_missing_species_and_invalid_resource_bounds_fail(self):
        for mode in ('duplicate', 'missing', 'bounds'):
            store = fixture()
            module = store.modules['Catz 5 Rez.dll']
            if mode == 'duplicate':
                row = next(r for r in module.resources if r.kind == 'BHD')
                module.resources.append(Resource('BHD', 'cat', '0', row.offset, row.size))
            elif mode == 'missing':
                module.resources = [r for r in module.resources if r.kind != 'BHD']
            else:
                module.resources.append(Resource('TXT', 'BAD', '1033', len(module.data), 1))
            with self.subTest(mode=mode), self.assertRaises(AssetError):
                native_startup_resource_packet(store, store.breed_id)

    def test_modified_module_and_budget_overrun_fail(self):
        store = fixture()
        packet = native_lnz_resource_packet(store, store.breed_id)
        store.modules['Catz/Test.cat'].data += b'changed'
        with patch('server.petz.native_texture_resources.native_lnz_resource_packet', return_value=packet):
            with self.assertRaisesRegex(AssetError, 'changed during acquisition'):
                native_startup_resource_packet(store, store.breed_id)
        for constant in ('MAX_RESOURCE_BYTES', 'MAX_TOTAL_BYTES', 'MAX_RESOURCES'):
            store = fixture()
            with self.subTest(constant=constant), patch(f'server.petz.native_texture_resources.{constant}', 1):
                with self.assertRaises(AssetError):
                    native_startup_resource_packet(store, store.breed_id)

    def test_unknown_breed_does_not_access_any_source(self):
        store = fixture()
        with self.assertRaisesRegex(AssetError, 'Unknown breed'):
            native_startup_resource_packet(store, '../private')
        self.assertEqual(store.calls, [])


class ImportedNativeStartupResourcesTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        from server.petz.import_assets import load_project_assets
        from tools.petz.assets.source import game_file

        if not game_file('manifest.json').exists():
            raise unittest.SkipTest('Imported resources unavailable')
        cls.assets = load_project_assets()

    def test_all_shipped_breeds_include_complete_startup_kind_inventory(self):
        store = self.assets
        self.assertEqual(len(store.breeds), 32)
        for breed_id, (_, breed_path) in store.breeds.items():
            with self.subTest(breed=breed_path.name):
                packet = native_startup_resource_packet(store, breed_id)
                self.assertEqual(base64.b64decode(packet['breedModule']['encoded']), store.pe(breed_path).data)
                species = packet['modules'][1]
                logo = next(r for r in species['resources'] if (r['type'], r['name'].upper()) == ('BMP', 'LOGO'))
                original_logo = store.pe(store.resource_root / species['container']).get('BMP', logo['name'])
                self.assertEqual(base64.b64decode(logo['encoded']), original_logo)
                self.assertEqual(logo['sha256'], sha256(original_logo).hexdigest())
                descriptor_rows = [r for r in packet['modules'][0]['resources'] if r['type'] in ('6', '10')]
                self.assertEqual({(r['type'], r['name']) for r in descriptor_rows}, {('6', '63'), ('10', '1003')})
                pe_breed = store.pe(breed_path)
                voices = [r for r in packet['modules'][0]['resources'] if r['type'] == 'WAV']
                self.assertEqual({r['name'] for r in voices}, {r.name for r in pe_breed.resources if r.kind == 'WAV'})
                for voice in voices:
                    self.assertEqual(base64.b64decode(voice['encoded']), pe_breed.get('WAV', voice['name']))
                thumbnails = [r for r in packet['modules'][0]['resources'] if r['type'] == 'BMP']
                self.assertEqual({r['name'] for r in thumbnails}, {r.name for r in pe_breed.resources if r.kind == 'BMP'})
                for resource in thumbnails:
                    original = pe_breed.get('BMP', resource['name'])
                    self.assertEqual(base64.b64decode(resource['encoded']), original)
                    self.assertEqual(resource['sha256'], sha256(original).hexdigest())
                sprites = [r for r in packet['modules'][0]['resources'] if r['type'] == 'SPR']
                self.assertEqual({r['name'] for r in sprites}, {r.name for r in pe_breed.resources if r.kind == 'SPR'})
                for sprite in sprites:
                    self.assertEqual(base64.b64decode(sprite['encoded']), pe_breed.get('SPR', sprite['name']))
                self.assertFalse(any(r['type'] == 'SPR' for m in packet['modules'][1:] for r in m['resources']))
                for resource in descriptor_rows:
                    original = pe_breed.get(resource['type'], resource['name'])
                    self.assertEqual(base64.b64decode(resource['encoded']), original)
                    self.assertEqual(resource['sha256'], sha256(original).hexdigest())
                for module in packet['modules']:
                    pe = store.pe(store.resource_root / module['container'])
                    expected = {(r.kind, r.name) for r in pe.resources if r.kind in ('BHD', 'BDT', 'SCP', 'TXT')}
                    actual = {(r['type'], r['name']) for r in module['resources'] if r['type'] in ('BHD', 'BDT', 'SCP', 'TXT')}
                    self.assertEqual(actual, expected)


if __name__ == '__main__':
    unittest.main()
