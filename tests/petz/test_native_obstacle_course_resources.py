"""Exact original obstacle course art transport, separate from the common MiniGame and AsianTemple packets."""
import base64
from hashlib import sha256
import json
import os
from pathlib import Path
import unittest
from server.petz.assets import PeFile
from server.petz.import_assets import load_project_assets
from server.petz.native_obstacle_course_inventory import INVENTORY
from server.petz.native_obstacle_course_resources import native_obstacle_course_resource_packet
from server.petz.native_mini_game_inventory import INVENTORY as COMMON
from server.petz.native_asian_temple_inventory import INVENTORY as TEMPLE

EXPECTED_ART = {
    'MONKEY': 5412881,
    'OBSTACLE_COURSE': 80457,
    'OC_BRIDGEBUTTON': 3480,
    'OC_HOOP_BUTTON': 3493,
    'OC_POLES_BUTTON': 3475,
    'OC_SELECTOR_BKGD': 47557,
    'OC_TABLE_BUTTON': 3481,
}


class ObstacleCourseInventoryTests(unittest.TestCase):
    def test_client_and_server_request_the_same_art(self):
        text = (Path(__file__).parents[2] / 'web/petz/native-obstacle-course-resource-inventory.js').read_text(encoding='utf-8')
        self.assertEqual(json.loads(text.split(' = ', 1)[1].rstrip(';\n')), INVENTORY)

    def test_all_seven_owned_sprites_are_listed(self):
        self.assertEqual([module['container'] for module in INVENTORY], ['Petz 5 Rez.dll'])
        self.assertCountEqual(
            [(row['type'], row['name'], row['size']) for row in INVENTORY[0]['resources']],
            [('SPR', name, size) for name, size in EXPECTED_ART.items()],
        )

    def test_obstacle_art_is_separate_from_temple_and_common_art(self):
        # SleepinMonkey.spr travels with AsianTemple (the sleeping monkey); no row is shared. OC_Check_Button,
        # OC_LongJump_Button and OC_TripleJump_Button are named by no code and stay behind.
        rez = [m for m in TEMPLE if m['container'] == 'Petz 5 Rez.dll']
        self.assertEqual([r['name'] for r in rez[0]['resources']], ['SLEEPINMONKEY'])
        self.assertFalse({'OC_CHECK_BUTTON', 'OC_LONGJUMP_BUTTON', 'OC_TRIPLEJUMP_BUTTON'} & {r['name'] for r in INVENTORY[0]['resources']})
        for other in (COMMON[0], rez[0]):
            self.assertEqual((other['size'], other['sha256']), (INVENTORY[0]['size'], INVENTORY[0]['sha256']))
            self.assertFalse({r['name'] for r in other['resources']} & {r['name'] for r in INVENTORY[0]['resources']})


class ObstacleCourseResources(unittest.TestCase):
    def test_packet_carries_exact_obstacle_course_art(self):
        assets = load_project_assets()
        packet = native_obstacle_course_resource_packet(assets)
        self.assertEqual(packet['scope'], 'obstacle-course-resources')
        self.assertEqual(len(packet['modules']), 1)
        module = packet['modules'][0]
        self.assertEqual(module['container'], 'Petz 5 Rez.dll')
        self.assertNotIn('encoded', module)
        self.assertCountEqual(
            [(row['type'], row['name'], row['size']) for row in module['resources']],
            [('SPR', name, size) for name, size in EXPECTED_ART.items()],
        )
        pe = assets.pe(assets.resource_root / module['container'])
        for row in module['resources']:
            data = base64.b64decode(row['encoded'])
            self.assertEqual(data, pe.get(row['type'], row['name']))
            self.assertEqual(sha256(data).hexdigest(), row['sha256'])
        self.assertEqual(sum(r['size'] for r in module['resources']), 5554824)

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
