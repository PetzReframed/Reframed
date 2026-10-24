import base64
import unittest
import tempfile
import json
from pathlib import Path
from unittest.mock import patch
from petz.import_assets import load_project_assets, import_case_skin_asset
from petz.native_case_resources import native_case_resource_packet,validate_default_case_skin
from petz.assets import AssetError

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

    def test_targeted_skin_import_preserves_existing_payloads_and_metadata(self):
        original=(load_project_assets().root/'Skinz/Default.bmp').read_bytes()
        with tempfile.TemporaryDirectory() as temp:
            game=Path(temp)/'game';root=Path(temp)/'assets'
            (game/'Skinz').mkdir(parents=True);(game/'Skinz/Default.bmp').write_bytes(original)
            (root/'source').mkdir(parents=True);(root/'source/kept.bin').write_bytes(b'kept')
            manifest={'version':2,'files':{'kept.bin':{'size':4,'sha256':'old','source':'original'}},'other':{'unchanged':True}}
            (root/'source/manifest.json').write_text(json.dumps(manifest))
            with patch('petz.import_assets.load_project_assets') as validate:
                updated=import_case_skin_asset(game,root)
                self.assertEqual(validate.call_count,2)
            self.assertEqual(updated['other'],manifest['other'])
            self.assertEqual(updated['files']['kept.bin'],manifest['files']['kept.bin'])
            self.assertEqual((root/'source/kept.bin').read_bytes(),b'kept')
            self.assertEqual((root/'source/Skinz/Default.bmp').read_bytes(),original)
            self.assertEqual((game/'Skinz/Default.bmp').read_bytes(),original)
            self.assertFalse((root/'.importing').exists())

if __name__=='__main__':unittest.main()
