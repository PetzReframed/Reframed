"""Exact original Mr Bonez tile and note art transport, separate from the common MiniGame packet."""
import base64
from hashlib import sha256
import os
from pathlib import Path
import unittest
from server.petz.assets import PeFile
from server.petz.import_assets import load_project_assets
from server.petz.native_mr_bonez_inventory import INVENTORY
from server.petz.native_mr_bonez_resources import native_mr_bonez_resource_packet

class MrBonezResources(unittest.TestCase):
    def test_packet_carries_exact_tile_and_note_art(self):
        assets = load_project_assets()
        packet = native_mr_bonez_resource_packet(assets)
        self.assertEqual(packet['scope'], 'mr-bonez-resources')
        self.assertEqual(len(packet['modules']), 1)
        module = packet['modules'][0]
        self.assertEqual(module['container'], 'Petz 5 Rez.dll')
        self.assertNotIn('encoded', module)
        self.assertEqual({(r['type'], r['name']): r['size'] for r in module['resources']}, {('SPR', 'MRBONEZ_NOTES'): 42178, ('SPR', 'MRBONEZ_TILES'): 314970})
        pe = assets.pe(assets.resource_root / module['container'])
        for row in module['resources']:
            data = base64.b64decode(row['encoded'])
            self.assertEqual(data, pe.get(row['type'], row['name']))
            self.assertEqual(sha256(data).hexdigest(), row['sha256'])
        self.assertEqual(sum(r['size'] for r in module['resources']), 357148)

    def test_inventory_matches_original_module(self):
        path = Path(os.environ.get('PETZ_GAME_DIR', '')) / 'Resource/Petz 5 Rez.dll'
        if not path.is_file():
            self.skipTest('Original resource module required')
        pe = PeFile(path)
        self.assertEqual(len(pe.data), INVENTORY[0]['size'])
        self.assertEqual(sha256(pe.data).hexdigest(), INVENTORY[0]['sha256'])
        for row in INVENTORY[0]['resources']:
            resource = next(r for r in pe.resources if r.kind == row['type'] and r.name == row['name'])
            self.assertEqual((resource.offset, resource.size, resource.language), (row['offset'], row['size'], row['language']))

if __name__ == '__main__':
    unittest.main()
