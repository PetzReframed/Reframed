"""Exact original Scarab Crunch art transport, separate from the common MiniGame packet."""
import base64
from hashlib import sha256
import json
import os
from pathlib import Path
import unittest
from server.petz.assets import PeFile
from server.petz.import_assets import load_project_assets
from server.petz.native_scarab_crunch_inventory import INVENTORY
from server.petz.native_scarab_crunch_resources import native_scarab_crunch_resource_packet
from server.petz.native_mini_game_inventory import INVENTORY as COMMON

class ScarabCrunchResources(unittest.TestCase):
    def test_packet_carries_exact_cobra_scarab_display_and_vase_art(self):
        assets = load_project_assets()
        packet = native_scarab_crunch_resource_packet(assets)
        self.assertEqual(packet['scope'], 'scarab-crunch-resources')
        self.assertEqual(len(packet['modules']), 1)
        module = packet['modules'][0]
        self.assertEqual(module['container'], 'Petz 5 Rez.dll')
        self.assertNotIn('encoded', module)
        expected = {('SPR', 'COBRA'): 1692817, ('SPR', 'SCARAB'): 4787, ('SPR', 'SCARABCRUNCH_UI_BACKGROUND'): 86565, ('SPR', 'SCARABCRUNCH_UI_BUTTON'): 46663, ('SPR', 'VASE1'): 32013, ('SPR', 'VASE2'): 28704, ('SPR', 'VASE3'): 36757, ('SPR', 'VASE4'): 38318}
        self.assertEqual({(r['type'], r['name']): r['size'] for r in module['resources']}, expected)
        pe = assets.pe(assets.resource_root / module['container'])
        for row in module['resources']:
            data = base64.b64decode(row['encoded'])
            self.assertEqual(data, pe.get(row['type'], row['name']))
            self.assertEqual(sha256(data).hexdigest(), row['sha256'])
        self.assertEqual(sum(r['size'] for r in module['resources']), 1966624)
        # The smoke stays in the common packet; the two packets share the Rez identity, not rows.
        self.assertEqual((COMMON[0]['size'], COMMON[0]['sha256']), (INVENTORY[0]['size'], INVENTORY[0]['sha256']))
        self.assertFalse({r['name'] for r in COMMON[0]['resources']} & {r['name'] for r in INVENTORY[0]['resources']})

    def test_inventory_matches_original_module_and_browser(self):
        path = Path(os.environ.get('PETZ_GAME_DIR', r'D:\Others\Petz 5')) / 'Resource/Petz 5 Rez.dll'
        if not path.is_file():
            self.skipTest('Original resource module required')
        pe = PeFile(path)
        self.assertEqual(len(pe.data), INVENTORY[0]['size'])
        self.assertEqual(sha256(pe.data).hexdigest(), INVENTORY[0]['sha256'])
        for row in INVENTORY[0]['resources']:
            resource = next(r for r in pe.resources if r.kind == row['type'] and r.name == row['name'])
            self.assertEqual((resource.offset, resource.size, resource.language), (row['offset'], row['size'], row['language']))
        text = (Path(__file__).parents[2] / 'web/petz/native-scarab-crunch-resource-inventory.js').read_text(encoding='utf-8')
        self.assertEqual(json.loads(text.split(' = ', 1)[1].rstrip(';\n')), INVENTORY)

if __name__ == '__main__':
    unittest.main()
