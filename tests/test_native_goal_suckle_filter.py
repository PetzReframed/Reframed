import os, unittest, hashlib, struct
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR for original evidence')
class NativeGoalSuckleFilterTests(unittest.TestCase):
 def test_complete_filter_threshold_and_bit_membership(self):
  raw=(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe').read_bytes()
  self.assertEqual(hashlib.sha256(raw).hexdigest(),'908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab')
  pe=pefile.PE(data=raw);read=lambda a,n:pe.get_data(a-0x400000,n)
  self.assertEqual(hashlib.sha256(read(0x54ebc0,1691)).hexdigest(),'28b4482d38a78598e86d2e24dd6f3d5f3ccdeebe72f1486620a6b6c8e146482f')
  self.assertEqual(hashlib.sha256(read(0x4db2b0,6)).hexdigest(),'c1ff6f09e9a650308b4724bdf5e9b2778c80630e91ea5a47ac6e32ba695875cd')
  self.assertEqual(hashlib.sha256(read(0x4bdc60,35)).hexdigest(),'4b3b35435b25aa7bac54f3c38668dc90ea8190d926f4a5e9d33dcf5c39a11fa8')
  self.assertEqual(struct.unpack('<I',read(0x5be9ac+12,4))[0],0x54ebc0)
  self.assertEqual(read(6606580,13),b'suckleSprite\0')
