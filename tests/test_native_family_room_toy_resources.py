import base64
import unittest
from petz.import_assets import load_project_assets
from petz.native_family_room_toy_resources import native_family_room_toy_resource_packet

class FamilyRoomToyResourceTests(unittest.TestCase):
    def test_all_twenty_four_original_resource_modules(self):
        assets=load_project_assets();packet=native_family_room_toy_resource_packet(assets)
        self.assertEqual(len(packet['modules']),25)
        self.assertEqual(packet['modules'][24]['container'],'Petz 5 Rez.dll')
        self.assertEqual(sum(len(m['resources']) for m in packet['modules']),281)
        self.assertEqual(sum(r['size'] for m in packet['modules'] for r in m['resources']),3804632)
        for module in packet['modules']:
            pe=assets.pe(assets.resource_root/module['container'])
            for row in module['resources']:
                self.assertIn(row['type'],['SPR','TXT','WAV','6','10','BMP'])
                self.assertEqual(base64.b64decode(row['encoded']),pe.data[row['offset']:row['offset']+row['size']])

if __name__=='__main__':unittest.main()
