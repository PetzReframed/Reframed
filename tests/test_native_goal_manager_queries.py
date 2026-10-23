import os,unittest,hashlib,struct
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR')
class NativeGoalManagerQueriesTests(unittest.TestCase):
 def test_complete_find_and_first_bodies(self):
  raw=(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe').read_bytes()
  self.assertEqual(hashlib.sha256(raw).hexdigest(),'908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab')
  pe=pefile.PE(data=raw);read=lambda a,n:pe.get_data(a-0x400000,n)
  self.assertEqual(hashlib.sha256(read(0x51bbb0,186)).hexdigest(),'cab21ca87e65b522daf6f2d88884c979df41ea9ef51e3d9ef4ffb8a1fee005ff')
  self.assertEqual(read(0x51bc70,4),bytes.fromhex('8b4114c3'))
  self.assertEqual(struct.unpack('<2I',read(0x5bf1ec+8,8)),(0x51bbb0,0x51bc70))
