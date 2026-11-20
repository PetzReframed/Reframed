import os, unittest, hashlib, struct
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR for original evidence')
class NativeGoalSwitchFilterTests(unittest.TestCase):
 def test_complete_filter_and_source_name(self):
  raw=(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe').read_bytes()
  self.assertEqual(hashlib.sha256(raw).hexdigest(),'908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab')
  pe=pefile.PE(data=raw);read=lambda a,n:pe.get_data(a-0x400000,n)
  self.assertEqual(hashlib.sha256(read(0x54e640,1003)).hexdigest(),'70ff578569323aa8ad4c5ad885c3e02a56686aeb311db901c0ce83b61b245d7c')
  self.assertEqual(struct.unpack('<I',read(0x5be998+12,4))[0],0x54e640)
  self.assertEqual(read(6606540,13),b'switchSprite\0')
