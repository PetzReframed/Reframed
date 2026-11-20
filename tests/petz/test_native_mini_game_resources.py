"""Exact original shared MiniGame data transport, separate from game execution."""
import base64
from hashlib import sha256
import json
import os
from pathlib import Path
import unittest
from server.petz.assets import PeFile
from server.petz.import_assets import load_project_assets
from server.petz.native_mini_game_inventory import INVENTORY
from server.petz.native_mini_game_resources import native_mini_game_resource_packet

class MiniGameResources(unittest.TestCase):
    def test_packet_carries_exact_shared_and_prairie_dog_data_resources(self):
        assets = load_project_assets()
        packet = native_mini_game_resource_packet(assets)
        self.assertEqual(packet['scope'], 'mini-game-common-resources')
        self.assertEqual(len(packet['modules']), 1)
        module = packet['modules'][0]
        self.assertEqual(module['container'], 'Petz 5 Rez.dll')
        self.assertNotIn('encoded', module)
        expected = {('SPR', 'MRGOPHER'): 2843711, ('SPR', 'PD_FADEAWAY'): 1369458, ('SPR', 'PD_MOUND_BL'): 1596044, ('SPR', 'PD_MOUND_BM'): 1592361, ('SPR', 'PD_MOUND_BR'): 1605816, ('SPR', 'PD_MOUND_ML'): 1063725, ('SPR', 'PD_MOUND_MM'): 1061149, ('SPR', 'PD_MOUND_MR'): 1069547, ('SPR', 'PD_MOUND_TL'): 770476, ('SPR', 'PD_MOUND_TM'): 767996, ('SPR', 'PD_MOUND_TR'): 771291, ('SPR', 'PRARIEDOGTILES'): 134355, ('SPR', 'SCARBSMOKE'): 57992, ('SPR', 'TICTACTOEBOARD'): 9414554, ('TXT', 'SOUNDS_MINIGAME'): 1995}
        self.assertEqual({(r['type'],r['name']):r['size'] for r in module['resources']}, expected)
        pe = assets.pe(assets.resource_root / module['container'])
        for row in module['resources']:
            data = base64.b64decode(row['encoded'])
            self.assertEqual(data, pe.get(row['type'],row['name']))
            self.assertEqual(sha256(data).hexdigest(),row['sha256'])
        self.assertEqual(sum(r['size'] for r in module['resources']),24120470)

    def test_inventory_matches_original_module_and_browser(self):
        path = Path(os.environ.get('PETZ_GAME_DIR',r'D:\Others\Petz 5')) / 'Resource/Petz 5 Rez.dll'
        if not path.is_file():
            self.skipTest('Original resource module required')
        pe = PeFile(path)
        self.assertEqual(len(pe.data),INVENTORY[0]['size'])
        self.assertEqual(sha256(pe.data).hexdigest(),INVENTORY[0]['sha256'])
        for row in INVENTORY[0]['resources']:
            resource = next(r for r in pe.resources if r.kind==row['type'] and r.name==row['name'])
            self.assertEqual((resource.offset,resource.size,resource.language),(row['offset'],row['size'],row['language']))
        text = (Path(__file__).parents[2]/'web/petz/native-mini-game-resource-inventory.js').read_text(encoding='utf-8')
        self.assertEqual(json.loads(text.split(' = ',1)[1].rstrip(';\n')),INVENTORY)

if __name__=='__main__':
    unittest.main()
