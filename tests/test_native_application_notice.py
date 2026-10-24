import hashlib,os,struct,unittest
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Original EXE requires PETZ_GAME_DIR')
class NativeApplicationNoticeTests(unittest.TestCase):
 def test_original_full_notice_and_active_prefix_bodies(self):
  raw=(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe').read_bytes()
  self.assertEqual(hashlib.sha256(raw).hexdigest(),'908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab')
  pe=pefile.PE(data=raw);read=lambda a,n:pe.get_data(a-0x400000,n)
  for a,n,h in [(0x406280,237,'e78a92f972fd3039f6c2f87a23dc84a73fc59aba8d50272c324bceda446285c0'),(0x4064c0,67,'470241704ce524cad0ac646f73e03f5e3f8477b7c949de11511a918d74820071'),(0x406510,28,'4ab70c4a36d09cb336842ba1e0dc224e48f6f30fbaf665abb7294f580f883569')]:self.assertEqual(hashlib.sha256(read(a,n)).hexdigest(),h)
  # Existing pending notices overwrite the first five DWORDs without incrementing count.
  self.assertEqual(read(0x406357,13),bytes.fromhex('8b7424208b3bb905000000f3a5'))
  # Capacity is published before allocation; active count is loaded before new backing publication.
  self.assertEqual(read(0x4062cd,3),bytes.fromhex('894308'))
  self.assertEqual(read(0x4062dc,8),bytes.fromhex('8b4b0483c4048903'))
  self.assertEqual(0x4e3774+struct.unpack('<i',read(0x4e3770,4))[0],0x406280)
