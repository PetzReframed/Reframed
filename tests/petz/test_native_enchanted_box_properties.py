from hashlib import sha256
import unittest
import pefile
from server.petz.import_assets import load_project_assets

class EnchantedBoxPropertiesSourceTests(unittest.TestCase):
    def test_complete_property_geometry_and_unwind_bodies(self):
        assets=load_project_assets()
        pe=pefile.PE(data=assets.pe(assets.resource_root/'Toyz/Enchanted Box.toy').data)
        for rva,size,digest in [(6384, 635, '88b6ac8d0114f802e9b1380b115b1e9dd1deba97510014fea93ee4b934b0d0dc'), (8496, 462, '8a89ea085b7dbfd1a4051dd6d20f55d1dc6200d66233dcb74709988b6f80075e'), (17264, 17, '4210be50542a465e077636554709b37a123ee63ab35e682091aa0b4270354d4c'), (20400, 34, '46aef89513969f9a9227af2721d10cd84d65858dcda8fcc282b93713c8785ac8')]:
            self.assertEqual(sha256(pe.get_data(rva,size)).hexdigest(),digest)
        self.assertEqual(pe.get_string_at_rva(0x8784),b'RestA')
        self.assertEqual(pe.get_string_at_rva(0x8774),b'MusicBox_plan')
        self.assertEqual(pe.get_string_at_rva(0x8798),b'.?AVArea@@')

if __name__=='__main__':unittest.main()
