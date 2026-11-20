import base64
from hashlib import sha256
import unittest
from unittest.mock import patch
from server.petz.import_assets import load_project_assets
from server.petz.native_family_room_resources import native_family_room_resource_packet
from server.petz.native_family_room_inventory import INVENTORY
from server.petz.assets import AssetError

class FamilyRoomResourcesTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):cls.assets=load_project_assets()

    def test_exact_complete_original_data_closure(self):
        packet=native_family_room_resource_packet(self.assets)
        self.assertEqual(set(packet),{'version','scope','modules'})
        module=packet['modules'][0]
        self.assertEqual(set(module),{'container','size','sha256','resources'})
        pe=self.assets.pe(self.assets.resource_root/module['container'])
        self.assertEqual(len(module['resources']),45)
        self.assertEqual(len(module['resources']),len(pe.resources))
        self.assertEqual(sum(r['size'] for r in module['resources']),15693582)
        for row,pin in zip(module['resources'],INVENTORY[0]['resources']):
            data=base64.b64decode(row['encoded'])
            self.assertEqual(data,pe.data[row['offset']:row['offset']+row['size']])
            self.assertEqual(sha256(data).hexdigest(),pin['sha256'])

    def test_changed_module_identity_rejected(self):
        pe=self.assets.pe(self.assets.resource_root/INVENTORY[0]['container'])
        with patch.object(pe,'data',bytes([pe.data[0]^1])+pe.data[1:]):
            with self.assertRaisesRegex(AssetError,'identity'):native_family_room_resource_packet(self.assets)

if __name__=='__main__':unittest.main()
