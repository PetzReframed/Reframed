import os, unittest, hashlib, struct
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR for original evidence')
class NativeGoalStalkFilterTests(unittest.TestCase):
 def test_complete_filter_and_source_name(self):
  raw=(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe').read_bytes()
  self.assertEqual(hashlib.sha256(raw).hexdigest(),'908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab')
  pe=pefile.PE(data=raw);read=lambda a,n:pe.get_data(a-0x400000,n)
  self.assertEqual(hashlib.sha256(read(0x54d590,1694)).hexdigest(),'032a613f52b8656c1f9de523a0bc5b5bcd8636dc7c33025c3a0f8d67852c1edf')
  self.assertEqual(struct.unpack('<I',read(0x5be95c+12,4))[0],0x54d590)
  self.assertEqual(read(6606608,18),b'stalkAttackSprite\0')
  self.assertEqual(struct.unpack('<d',read(0x5aee20,8))[0],0.75)
