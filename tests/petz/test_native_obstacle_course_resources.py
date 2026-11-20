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

class ObstacleCourseResources(unittest.TestCase):
    def test_packet_carries_exact_obstacle_course_art(self):
        assets = load_project_assets()
        packet = native_obstacle_course_resource_packet(assets)
        self.assertEqual(packet['scope'], 'obstacle-course-resources')
        self.assertEqual(len(packet['modules']), 1)
        module = packet['modules'][0]
        self.assertEqual(module['container'], 'Petz 5 Rez.dll')
        self.assertNotIn('encoded', module)
        self.assertEqual({(r['type'], r['name']): r['size'] for r in module['resources']}, {('SPR', 'MONKEY'): 5412881, ('SPR', 'OBSTACLE_COURSE'): 80457, ('SPR', 'OC_BRIDGEBUTTON'): 3480, ('SPR', 'OC_HOOP_BUTTON'): 3493, ('SPR', 'OC_POLES_BUTTON'): 3475, ('SPR', 'OC_SELECTOR_BKGD'): 47557, ('SPR', 'OC_TABLE_BUTTON'): 3481})
        pe = assets.pe(assets.resource_root / module['container'])
        for row in module['resources']:
            data = base64.b64decode(row['encoded'])
            self.assertEqual(data, pe.get(row['type'], row['name']))
            self.assertEqual(sha256(data).hexdigest(), row['sha256'])
        self.assertEqual(sum(r['size'] for r in module['resources']), 5554824)
        # SleepinMonkey.spr travels with AsianTemple (the sleeping monkey); no row is shared. OC_Check_Button,
        # OC_LongJump_Button and OC_TripleJump_Button are named by no code and stay behind.
        rez = [m for m in TEMPLE if m['container'] == 'Petz 5 Rez.dll']
        self.assertEqual([r['name'] for r in rez[0]['resources']], ['SLEEPINMONKEY'])
        self.assertFalse({'OC_CHECK_BUTTON', 'OC_LONGJUMP_BUTTON', 'OC_TRIPLEJUMP_BUTTON'} & {r['name'] for r in INVENTORY[0]['resources']})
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
        text = (Path(__file__).parents[2] / 'web/petz/native-obstacle-course-resource-inventory.js').read_text(encoding='utf-8')
        self.assertEqual(json.loads(text.split(' = ', 1)[1].rstrip(';\n')), INVENTORY)

if __name__ == '__main__':
    unittest.main()
