import base64
from hashlib import sha256
import unittest
from server.petz.import_assets import load_project_assets
from server.petz.native_adoption_resources import native_adoption_resource_packet
from server.petz.native_adoption_inventory import INVENTORY
from server.petz.assets import AssetError
from unittest.mock import patch

class AdoptionResourcesTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.assets = load_project_assets()

    def test_original_exact_bytes_and_data_only_packet(self):
        packet = native_adoption_resource_packet(self.assets)
        self.assertEqual(set(packet), {'version','scope','modules'})
        self.assertEqual(sum(len(m['resources']) for m in packet['modules']),47)
        self.assertEqual(sum(r['size'] for m in packet['modules'] for r in m['resources']),15328034)
        hart=next(r for r in packet['modules'][1]['resources'] if r['type']=='SPR' and r['name']=='HART')
        self.assertEqual((hart['offset'],hart['size']),(5620224,407968))
        for module, expected in zip(packet['modules'], INVENTORY):
            pe = self.assets.pe(self.assets.resource_root/module['container'])
            self.assertEqual(set(module),{'container','size','sha256','resources'})
            for row, pin in zip(module['resources'],expected['resources']):
                data = base64.b64decode(row['encoded'])
                self.assertEqual(data,pe.data[row['offset']:row['offset']+row['size']])
                self.assertEqual(sha256(data).hexdigest(),pin['sha256'])
        self.assertEqual(len(INVENTORY[0]['resources']),len(self.assets.pe(self.assets.resource_root/INVENTORY[0]['container']).resources))

    def test_changed_original_container_rejected(self):
        pe=self.assets.pe(self.assets.resource_root/INVENTORY[0]['container'])
        with patch.object(pe,'data',bytes([pe.data[0]^1])+pe.data[1:]):
            with self.assertRaisesRegex(AssetError,'identity'):
                native_adoption_resource_packet(self.assets)
