import base64
import unittest
from server.petz.import_assets import load_project_assets
from server.petz.native_case_resources import native_case_resource_packet,validate_default_case_skin
from server.petz.assets import AssetError

class CaseResourcesTests(unittest.TestCase):
    def test_project_imported_original_bytes(self):
        assets=load_project_assets();packet=native_case_resource_packet(assets)
        self.assertEqual(set(packet),{'version','scope','modules','files'})
        self.assertEqual(len(packet['modules'][0]['resources']),3)
        self.assertEqual(sum(r['size'] for r in packet['modules'][0]['resources']),316727)
        row=packet['files'][0];self.assertEqual(row['size'],1440056)
        self.assertEqual(base64.b64decode(row['encoded']),(assets.root/'Skinz/Default.bmp').read_bytes())
        pe=assets.pe(assets.resource_root/packet['modules'][0]['container'])
        for r in packet['modules'][0]['resources']:
            self.assertEqual(base64.b64decode(r['encoded']),pe.data[r['offset']:r['offset']+r['size']])

    def test_changed_skin_rejected(self):
        with self.assertRaisesRegex(AssetError,'identity'):validate_default_case_skin(bytes(1440056))

if __name__=='__main__':unittest.main()
