"""Exact original Mr Knight art transport, separate from the common MiniGame and Fantasy Castle packets."""
import base64
from hashlib import sha256
import json
import os
from pathlib import Path
import unittest
from server.petz.assets import PeFile
from server.petz.import_assets import load_project_assets
from server.petz.native_mr_knight_inventory import INVENTORY
from server.petz.native_mr_knight_resources import native_mr_knight_resource_packet
from server.petz.native_mini_game_inventory import INVENTORY as COMMON
from server.petz.native_fantasy_castle_inventory import INVENTORY as CASTLE

class MrKnightResources(unittest.TestCase):
    def test_packet_carries_exact_knight_art(self):
        assets = load_project_assets()
        packet = native_mr_knight_resource_packet(assets)
        self.assertEqual(packet['scope'], 'mr-knight-resources')
        self.assertEqual(len(packet['modules']), 1)
        module = packet['modules'][0]
        self.assertEqual(module['container'], 'Petz 5 Rez.dll')
        self.assertNotIn('encoded', module)
        self.assertEqual({(r['type'], r['name']): r['size'] for r in module['resources']}, {('SPR', 'KNIGHT'): 551667, ('SPR', 'MRKNIGHT_BLUE'): 27577, ('SPR', 'MRKNIGHT_RED'): 27574, ('SPR', 'MRKNIGHT_SCOREBOARD'): 39160, ('SPR', 'PAPER'): 9737, ('SPR', 'ROCK'): 6873, ('SPR', 'SCISSOR'): 4598})
        pe = assets.pe(assets.resource_root / module['container'])
        for row in module['resources']:
            data = base64.b64decode(row['encoded'])
            self.assertEqual(data, pe.get(row['type'], row['name']))
            self.assertEqual(sha256(data).hexdigest(), row['sha256'])
        self.assertEqual(sum(r['size'] for r in module['resources']), 667186)
        # Knight_Arm.spr and Knight_Head.spr travel with the Fantasy Castle (its sleeping knight); no row is shared.
        rez = [m for m in CASTLE if m['container'] == 'Petz 5 Rez.dll']
        self.assertEqual([r['name'] for r in rez[0]['resources']], ['KNIGHT_ARM', 'KNIGHT_HEAD'])
        for other in (COMMON[0], rez[0]):
            self.assertEqual((other['size'], other['sha256']), (INVENTORY[0]['size'], INVENTORY[0]['sha256']))
            self.assertFalse({r['name'] for r in other['resources']} & {r['name'] for r in INVENTORY[0]['resources']})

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
        text = (Path(__file__).parents[2] / 'web/petz/native-mr-knight-resource-inventory.js').read_text(encoding='utf-8')
        self.assertEqual(json.loads(text.split(' = ', 1)[1].rstrip(';\n')), INVENTORY)

if __name__ == '__main__':
    unittest.main()
