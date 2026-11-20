import base64
from hashlib import sha256
import unittest
from unittest.mock import patch
from server.petz.assets import AssetError
from server.petz.import_assets import load_project_assets
from server.petz.native_toy_inventory import INVENTORY
from server.petz.native_toy_resources import native_toy_resource_packet


class StarterToyResourcesTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.assets = load_project_assets()

    def test_original_toy_modules_include_all_data_resources_and_no_code(self):
        packet = native_toy_resource_packet(self.assets)
        self.assertEqual(packet['scope'], 'adoption-toy-resources')
        self.assertEqual(len(packet['modules']), 44)
        self.assertEqual(sum(len(m['resources']) for m in packet['modules']), 514)
        self.assertEqual(sum(r['size'] for m in packet['modules'] for r in m['resources']), 10301990)
        for index, (module, expected) in enumerate(zip(packet['modules'], INVENTORY, strict=True)):
            self.assertEqual(set(module), {'container', 'size', 'sha256', 'resources'})
            pe = self.assets.pe(self.assets.resource_root / module['container'])
            if module['container'].startswith('Toyz/'):
                self.assertEqual(len(module['resources']), len(pe.resources))
            else:
                self.assertEqual(len(module['resources']), 34)
            for row, pin in zip(module['resources'], expected['resources'], strict=True):
                self.assertIn(row['type'], ('SPR', 'TXT', 'WAV', '6', '10', 'LNZ', 'BHD', 'BDT', 'SCP', 'BMP'))
                decoded = base64.b64decode(row['encoded'])
                self.assertEqual(decoded, pe.data[row['offset']:row['offset'] + row['size']])
                self.assertEqual(sha256(decoded).hexdigest(), pin['sha256'])

    def test_changed_original_module_rejected(self):
        pe = self.assets.pe(self.assets.resource_root / INVENTORY[0]['container'])
        with patch.object(pe, 'data', bytes([pe.data[0] ^ 1]) + pe.data[1:]):
            with self.assertRaisesRegex(AssetError, 'identity mismatch'):
                native_toy_resource_packet(self.assets)


if __name__ == '__main__':
    unittest.main()
