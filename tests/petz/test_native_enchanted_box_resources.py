import base64
from hashlib import sha256
import unittest
from unittest.mock import patch
from server.petz.import_assets import load_project_assets
from server.petz.native_enchanted_box_resources import native_enchanted_box_resource_packet, native_enchanted_box_file_sources
from server.petz.native_enchanted_box_inventory import INVENTORY, FILE_INVENTORY
from server.petz.assets import AssetError

class EnchantedBoxResourcesTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):cls.assets=load_project_assets()

    def test_exact_complete_original_data_closure(self):
        packet=native_enchanted_box_resource_packet(self.assets)
        self.assertEqual(set(packet),{'version','scope','modules'})
        module=packet['modules'][0]
        self.assertEqual(set(module),{'container','size','sha256','resources'})
        pe=self.assets.pe(self.assets.resource_root/module['container'])
        self.assertEqual(len(module['resources']),12)
        self.assertEqual(len(module['resources']),len(pe.resources))
        self.assertEqual(sum(r['size'] for r in module['resources']),4237046)
        for row,pin in zip(module['resources'],INVENTORY[0]['resources']):
            data=base64.b64decode(row['encoded'])
            self.assertEqual(data,pe.data[row['offset']:row['offset']+row['size']])
            self.assertEqual(sha256(data).hexdigest(),pin['sha256'])

    def test_loose_music_file_is_exact_and_changed_bytes_are_rejected(self):
        rows=native_enchanted_box_file_sources(self.assets)
        # Every *.wav in Resource\Songz (the Music Box's FindFiles list), in directory name order.
        installed=sorted((p.name for p in (self.assets.resource_root/'Songz').iterdir() if p.suffix.lower()=='.wav'),key=str.upper)
        self.assertEqual([r['relativePath'] for r in rows],['Songz/'+name for name in installed])
        self.assertEqual(len(rows),19)
        for row,pin in zip(rows,FILE_INVENTORY):
            data=base64.b64decode(row['encoded'])
            self.assertEqual(data,(self.assets.resource_root/row['relativePath']).read_bytes())
            self.assertEqual((len(data),sha256(data).hexdigest()),(pin['size'],pin['sha256']))
        jingle=next(r for r in rows if r['relativePath']=='Songz/TYenchbx_jingle.wav')
        self.assertEqual(len(base64.b64decode(jingle['encoded'])),414112)
        with patch.object(type(self.assets.resource_root),'read_bytes',return_value=b'changed'):
            with self.assertRaisesRegex(AssetError,'identity'):
                native_enchanted_box_file_sources(self.assets)

    def test_changed_module_identity_rejected(self):
        pe=self.assets.pe(self.assets.resource_root/INVENTORY[0]['container'])
        with patch.object(pe,'data',bytes([pe.data[0]^1])+pe.data[1:]):
            with self.assertRaisesRegex(AssetError,'identity'):native_enchanted_box_resource_packet(self.assets)

if __name__=='__main__':unittest.main()
