import os, unittest, hashlib, struct
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR for original evidence')
class NativeGoalStealFilterTests(unittest.TestCase):
 def test_complete_filter_and_source_name(self):
  raw=(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe').read_bytes()
  self.assertEqual(hashlib.sha256(raw).hexdigest(),'908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab')
  pe=pefile.PE(data=raw);read=lambda a,n:pe.get_data(a-0x400000,n)
  self.assertEqual(hashlib.sha256(read(0x54dcb0,935)).hexdigest(),'7b0f0f1300724bc1a23e93a330f8cd05e8147da5b689073baf31cb237e7e3a2e')
  self.assertEqual(struct.unpack('<I',read(0x5be970+12,4))[0],0x54dcb0)
  self.assertEqual(read(6606596,9),b'stealToy\0')
