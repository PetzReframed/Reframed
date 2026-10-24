import os,struct,tempfile,unittest
from types import SimpleNamespace
from pathlib import Path
from petz.assets import AssetStore,AssetError
from petz.native_application_icon_resources import APPLICATION_ICON_BUNDLE_FILE,extract_application_icon_resources,decode_application_icon_resources,native_application_icon_sources
class ApplicationIconTests(unittest.TestCase):
 def test_original_group_and_complete_members(self):
  root=os.environ.get('PETZ_GAME_DIR')
  if not root:self.skipTest('PETZ_GAME_DIR required')
  assets=AssetStore(Path(root));bundle=extract_application_icon_resources(assets);group,small,large=decode_application_icon_resources(bundle)
  self.assertEqual(struct.unpack_from('<HHH',group),(0,1,2))
  self.assertEqual([struct.unpack_from('<H',group,i)[0] for i in [18,32]],[99,100])
  self.assertEqual([struct.unpack_from('<I',group,i)[0] for i in [14,28]],[len(small),len(large)])
  self.assertEqual([struct.unpack_from('<ii',b,4) for b in [small,large]],[(16,32),(32,64)])
  with tempfile.TemporaryDirectory() as folder:
   Path(folder,APPLICATION_ICON_BUNDLE_FILE).write_bytes(bundle)
   self.assertEqual(native_application_icon_sources(SimpleNamespace(root=Path(folder))),native_application_icon_sources(assets))
  for offset in [0,len(bundle)-1]:
   changed=bytearray(bundle);changed[offset]^=1
   with self.assertRaises(AssetError):decode_application_icon_resources(bytes(changed))
  with self.assertRaises(AssetError):decode_application_icon_resources(bundle+b'\0')
