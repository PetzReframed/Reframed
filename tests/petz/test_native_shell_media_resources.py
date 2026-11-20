import unittest
from pathlib import Path
import os
from hashlib import sha256
from server.petz.assets import AssetStore,AssetError
from server.petz.native_shell_media_resources import extract_shell_media_resources,decode_shell_media_resources,native_shell_media_sources,_SOURCES
class ShellMediaTests(unittest.TestCase):
 def test_original_resources_and_corruption(self):
  root=os.environ.get('PETZ_GAME_DIR')
  if not root:self.skipTest('PETZ_GAME_DIR required')
  assets=AssetStore(Path(root));bundle=extract_shell_media_resources(assets);rows=decode_shell_media_resources(bundle)
  self.assertEqual(len(rows),3)
  for row,expected in zip(rows,_SOURCES):self.assertEqual(sha256(row).hexdigest(),expected[4])
  self.assertEqual(len(native_shell_media_sources(assets)['resources']),3)
  for offset in [0,len(bundle)-1]:
   changed=bytearray(bundle);changed[offset]^=1
   with self.assertRaises(AssetError):decode_shell_media_resources(bytes(changed))
