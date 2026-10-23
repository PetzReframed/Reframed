import os, unittest, hashlib, struct
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR for original evidence')
class NativeGoalWatchFilterTests(unittest.TestCase):
 def test_complete_filter_and_source_name(self):
  raw=(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe').read_bytes()
  self.assertEqual(hashlib.sha256(raw).hexdigest(),'908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab')
  pe=pefile.PE(data=raw);read=lambda a,n:pe.get_data(a-0x400000,n)
  self.assertEqual(hashlib.sha256(read(0x550b90,1787)).hexdigest(),'f4c3d2f59c81dd70530e13be402aa025c10e0d7418b1a3a45d4787cba4b60bb7')
  self.assertEqual(struct.unpack('<I',read(0x5bea10+12,4))[0],0x550b90)
  self.assertEqual(read(6622304,12),b'watchObject\0')
