import os, unittest, hashlib, struct
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR for original evidence')
class NativeGoalTugFilterTests(unittest.TestCase):
 def test_complete_filter_and_source_name(self):
  raw=(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe').read_bytes()
  self.assertEqual(hashlib.sha256(raw).hexdigest(),'908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab')
  pe=pefile.PE(data=raw);read=lambda a,n:pe.get_data(a-0x400000,n)
  self.assertEqual(hashlib.sha256(read(0x54fdb0,2079)).hexdigest(),'a6f00fa6014497c07dfcaea199d70d6758bf805376f0bed3e94c07ad96fdb6f6')
  self.assertEqual(struct.unpack('<I',read(0x5be9e8+12,4))[0],0x54fdb0)
  self.assertEqual(read(6606368,12),b'tugOnSprite\0')
