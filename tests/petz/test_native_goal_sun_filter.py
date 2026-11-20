import os, unittest, hashlib, struct
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR for original evidence')
class NativeGoalSunFilterTests(unittest.TestCase):
 def test_complete_filter_and_source_name(self):
  raw=(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe').read_bytes()
  self.assertEqual(hashlib.sha256(raw).hexdigest(),'908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab')
  pe=pefile.PE(data=raw);read=lambda a,n:pe.get_data(a-0x400000,n)
  self.assertEqual(hashlib.sha256(read(0x54e2a0,770)).hexdigest(),'6448f34b4772d37801ff9784cda85da06d4e2bb3cd645eb53b969cf3ef233a47')
  self.assertEqual(struct.unpack('<I',read(0x5be984+12,4))[0],0x54e2a0)
  self.assertEqual(read(6606568,12),b'sunYourself\0')
  self.assertEqual(struct.unpack('<d',read(0x5abc50,8))[0],3.0)
