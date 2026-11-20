import os, unittest, hashlib, struct
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR for original evidence')
class NativeGoalSnubFilterTests(unittest.TestCase):
 def test_complete_filter_and_source_name(self):
  raw=(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe').read_bytes()
  self.assertEqual(hashlib.sha256(raw).hexdigest(),'908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab')
  pe=pefile.PE(data=raw);read=lambda a,n:pe.get_data(a-0x400000,n)
  self.assertEqual(hashlib.sha256(read(0x54c600,1094)).hexdigest(),'aad81c44ddf06fb0fa386cd1f02eae4efe3d530aa760e621723d6e280b0d7ca2')
  self.assertEqual(struct.unpack('<I',read(0x5be8f8+12,4))[0],0x54c600)
  self.assertEqual(read(6606688,11),b'snubSprite\0')
