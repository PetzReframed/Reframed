import base64
from hashlib import sha256
import unittest
from unittest.mock import patch
from server.petz.import_assets import load_project_assets
from server.petz.native_nursery_resources import native_nursery_resource_packet
from server.petz.native_nursery_inventory import INVENTORY
from server.petz.assets import AssetError

class NurseryResourcesTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):cls.assets=load_project_assets()

    def test_exact_complete_original_data_closure(self):
        packet=native_nursery_resource_packet(self.assets)
        self.assertEqual(set(packet),{'version','scope','modules'})
        module=packet['modules'][0]
        self.assertEqual(set(module),{'container','size','sha256','resources'})
        pe=self.assets.pe(self.assets.resource_root/module['container'])
        self.assertEqual(len(module['resources']),35)
        self.assertEqual(len(module['resources']),len(pe.resources))
        self.assertEqual(sum(r['size'] for r in module['resources']),9128470)
        for row,pin in zip(module['resources'],INVENTORY[0]['resources']):
            data=base64.b64decode(row['encoded'])
            self.assertEqual(data,pe.data[row['offset']:row['offset']+row['size']])
            self.assertEqual(sha256(data).hexdigest(),pin['sha256'])

    def test_complete_export_bodies_and_selector_table(self):
        import pefile, struct
        pe=pefile.PE(data=self.assets.pe(self.assets.resource_root/'Area/Nursery.env').data)
        expected=[(0x2f10,44,'7b5946a43ada33578205c96db5ba26117af0650ed57ddddc3cf7b0cb726a19c5'),(0x2f40,267,'7e5c78205663d20d849e822d026ded3693b4bd5a6afa2c18b3813d58b52ee238'),(0x3080,33,'e5efb33300464e4242af5ffbcf96f26f921b8013d1fdd08c926c6f8bf2a0253e'),(0x30d0,6,'5e0eab56df78324ce7948c85d38714bb06b38cf2c1a22016dab3ecbe770ca987')]
        for rva,size,digest in expected:self.assertEqual(sha256(pe.get_data(rva,size)).hexdigest(),digest)
        self.assertEqual(struct.unpack('<5I',pe.get_data(0x304c,20)),(0x10002f67,0x10002fef,0x10002fef,0x10002fef,0x10003010))
        imports={i.address:i.ordinal for m in pe.DIRECTORY_ENTRY_IMPORT for i in m.imports}
        self.assertEqual([imports[a]for a in[0x1000450c,0x1000452c,0x10004530,0x10004534]],[124,4305,5175,976])

    def test_complete_constructor_initialization_regions_and_vector_helpers(self):
        import pefile
        pe=pefile.PE(data=self.assets.pe(self.assets.resource_root/'Area/Nursery.env').data)
        for rva,size,digest in [(10624, 185, '540aa16ee49c4157b5146b6adff3bc3bdb2b5d266cd3aa0d6625b285d97dfeec'), (11552, 449, '22b055095475b73ef10a2c00c9f28135c95f77a6c0863c8f2c3a116c182d8216'), (10960, 121, '31fe5789d91aed7abdae7443f91377cd7014627a73e0574a871826081012e1ae'), (12656, 17, '4210be50542a465e077636554709b37a123ee63ab35e682091aa0b4270354d4c'), (12688, 55, 'c12e675e11a3c53f5188939762f1554dfbf615dddfc100a96a14364ef868b2d0'), (12752, 88, '0fff665c5de97ff781b31f270f0b7c97e2af69755ca99bdbc9a92ee79a368477'), (12848, 40, 'e05fe99679e52adbed26a486997a389c82cff1ee10e45e5147f66cd78bd8cf72'), (12896, 31, 'ef01bc088970f6b92ed662534c3ec1f07f95b8728a54efb5fea0a0e3cc57f387')]:
            self.assertEqual(sha256(pe.get_data(rva,size)).hexdigest(),digest)

    def test_inherited_tables_and_import_thunks(self):
        import pefile, struct
        pe=pefile.PE(data=self.assets.pe(self.assets.resource_root/'Area/Nursery.env').data)
        rows=[(0x5024,0xc,0x3560,0x10004068,5447),(0x5024,0x34,0x3c38,0x100044f8,None),(0x5024,0x4c,0x3c14,0x100044e0,None),(0x5018,4,0x3ae2,0x10004414,None),(0x5008,4,0x3adc,0x10004410,None),(0x5008,8,0x3524,0x1000403c,4180)]
        for table,slot,thunk,iat,ordinal in rows:
            self.assertEqual(struct.unpack('<I',pe.get_data(table+slot,4))[0],0x10000000+thunk)
            self.assertEqual(pe.get_data(thunk,6),b'\xff\x25'+struct.pack('<I',iat))
        self.assertEqual(struct.unpack('<I',pe.get_data(0x5024+0xf4,4))[0],0x10002ad0)

    def test_complete_lifecycle_bodies(self):
        import pefile
        pe=pefile.PE(data=self.assets.pe(self.assets.resource_root/'Area/Nursery.env').data)
        for rva,size,digest in [(11120, 38, '7463669e382da9725c0e7d9e874478f71b1f6192032e1e2dc3590ca50dec8eaf'), (11168, 230, 'b7e4f85a1254cf0cd03b38d012abccae964698a041a9a520b11b1f119deadd50'), (11408, 144, 'a429a7b60d1709ea7d4e7606538739eac643ba891a52bf16992a32136f9663c1')]:
            self.assertEqual(sha256(pe.get_data(rva,size)).hexdigest(),digest)

    def test_complete_transfer_and_deleting_bodies(self):
        import pefile
        pe=pefile.PE(data=self.assets.pe(self.assets.resource_root/'Area/Nursery.env').data)
        for rva,size,digest in [(9152, 391, '7f423894256301e0e145955ad57ded49166f042fdbb4bca8276239de95939567'), (9552, 554, '95dfd7c9079e9bb06dff1bbeb6e0bec56c9eb869e08eb26a0bbac821f3f39e9b'), (10832, 53, 'f4b1ab6a14856ce0afc7ebe7999a5be46b503a9bd7a72474cc7f644bacf35bf0'), (10896, 52, '5409fab4cd111089dfa28d527ac1065d9049342d41e8582fe3ee048dfe7b804e')]:
            self.assertEqual(sha256(pe.get_data(rva,size)).hexdigest(),digest)

    def test_changed_module_identity_rejected(self):
        pe=self.assets.pe(self.assets.resource_root/INVENTORY[0]['container'])
        with patch.object(pe,'data',bytes([pe.data[0]^1])+pe.data[1:]):
            with self.assertRaisesRegex(AssetError,'identity'):native_nursery_resource_packet(self.assets)

if __name__=='__main__':unittest.main()
