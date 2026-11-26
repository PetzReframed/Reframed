"""Exact original shared MiniGame data transport, separate from game execution."""
import base64
from hashlib import sha256
from itertools import combinations
import json
import os
from pathlib import Path
import unittest
from server.petz.assets import PeFile
from server.petz.import_assets import load_project_assets
from server.petz.native_fantasy_castle_inventory import INVENTORY as CASTLE
from server.petz.native_haunted_mansion_inventory import INVENTORY as HAUNTED
from server.petz.native_mini_game_inventory import INVENTORY
from server.petz.native_mini_game_resources import native_mini_game_resource_packet
from server.petz.native_mr_bonez_inventory import INVENTORY as BONEZ
from server.petz.native_mr_knight_inventory import INVENTORY as KNIGHT
from server.petz.native_scarab_crunch_inventory import INVENTORY as SCARAB

REZ = 'Petz 5 Rez.dll'
PACKET_INVENTORIES = {
    'mini-game': INVENTORY,
    'mr-bonez': BONEZ,
    'mr-knight': KNIGHT,
    'scarab-crunch': SCARAB,
}


class MiniGameInventoryTests(unittest.TestCase):
    def assert_separate_rez_rows(self, left, right):
        self.assertEqual((left['container'], right['container']), (REZ, REZ))
        self.assertEqual((left['size'], left['sha256']), (right['size'], right['sha256']))
        self.assertEqual({r['name'] for r in left['resources']} & {r['name'] for r in right['resources']}, set())

    def test_client_and_server_request_the_same_resources(self):
        browser = Path(__file__).parents[2] / 'web/petz'
        for game, inventory in PACKET_INVENTORIES.items():
            with self.subTest(game=game):
                text = (browser / f'native-{game}-resource-inventory.js').read_text(encoding='utf-8')
                self.assertEqual(json.loads(text.split(' = ', 1)[1].rstrip(';\n')), inventory)

    def test_shared_and_specialized_packets_have_disjoint_resources(self):
        for (left, left_inventory), (right, right_inventory) in combinations(PACKET_INVENTORIES.items(), 2):
            with self.subTest(left=left, right=right):
                self.assertEqual((len(left_inventory), len(right_inventory)), (1, 1))
                self.assert_separate_rez_rows(left_inventory[0], right_inventory[0])
        common = {(r['type'], r['name']) for r in INVENTORY[0]['resources']}
        for resource in (('SPR', 'SCARBSMOKE'), ('TXT', 'SOUNDS_MINIGAME')):
            self.assertIn(resource, common)

    def test_sleeping_props_belong_to_the_room_packets(self):
        mansion, = [module for module in HAUNTED if module['container'] == REZ]
        castle, = [module for module in CASTLE if module['container'] == REZ]
        self.assertEqual([r['name'] for r in mansion['resources'] if r['name'] == 'MRBONEZ'], ['MRBONEZ'])
        self.assertEqual([r['name'] for r in castle['resources']], ['KNIGHT_ARM', 'KNIGHT_HEAD'])
        self.assert_separate_rez_rows(BONEZ[0], mansion)
        self.assert_separate_rez_rows(KNIGHT[0], castle)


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

    def test_inventory_matches_original_module(self):
        path = Path(os.environ.get('PETZ_GAME_DIR','')) / 'Resource/Petz 5 Rez.dll'
        if not path.is_file():
            self.skipTest('Original resource module required')
        pe = PeFile(path)
        self.assertEqual(len(pe.data),INVENTORY[0]['size'])
        self.assertEqual(sha256(pe.data).hexdigest(),INVENTORY[0]['sha256'])
        for row in INVENTORY[0]['resources']:
            resource = next(r for r in pe.resources if r.kind==row['type'] and r.name==row['name'])
            self.assertEqual((resource.offset,resource.size,resource.language),(row['offset'],row['size'],row['language']))

if __name__=='__main__':
    unittest.main()
