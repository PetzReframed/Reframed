import os, unittest, hashlib, struct
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR for original evidence')
class NativeGoalRunawayFilterTests(unittest.TestCase):
 def test_complete_filter_and_endpoint_selection(self):
  raw=(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe').read_bytes()
  self.assertEqual(hashlib.sha256(raw).hexdigest(),'908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab')
  pe=pefile.PE(data=raw);read=lambda a,n:pe.get_data(a-0x400000,n)
  self.assertEqual(hashlib.sha256(read(0x549200,1903)).hexdigest(),'6d8a346dd2e38d8b41a0efcd7959735e5c259a1e6e62987febb4911fc8b3a5c7')
  self.assertEqual(hashlib.sha256(read(0x490a00,38)).hexdigest(),'ddcb005b8e33534416629e51f528fb6a37b3e9fe99ec04c32727a2511698d80a')
  self.assertEqual(struct.unpack('<I',read(0x5be830+12,4))[0],0x549200)
  self.assertEqual(read(6622380,18),b'runawayFromSprite\0')
