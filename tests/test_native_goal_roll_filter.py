import os, unittest, hashlib, struct
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR for original evidence')
class NativeGoalRollFilterTests(unittest.TestCase):
 def test_complete_filter_name_and_multiplier(self):
  raw=(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe').read_bytes()
  self.assertEqual(hashlib.sha256(raw).hexdigest(),'908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab')
  pe=pefile.PE(data=raw);read=lambda a,n:pe.get_data(a-0x400000,n)
  self.assertEqual(hashlib.sha256(read(0x5486d0,874)).hexdigest(),'129f410b60a54c6b8e6b9e4de081741f3ba95a005c7da373ac64857c27a07686')
  self.assertEqual(struct.unpack('<I',read(0x5be7f4+12,4))[0],0x5486d0)
  self.assertEqual(read(6606876,13),b'rollOnGround\0')
  self.assertEqual(struct.unpack('<d',read(0x5b5880,8))[0],2.0)
