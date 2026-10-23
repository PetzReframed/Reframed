import unittest,os,hashlib,struct
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR')
class FollowEvidence(unittest.TestCase):
 def test_full_filter_and_descriptor(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  self.assertEqual(hashlib.sha256(p.get_data(0x13d080,2267)).hexdigest(),'04612cd88825c78b8d73d47c2fb73cd4f4e9a9637add5c47cc6b246b1bb7bcb8')
  self.assertEqual(struct.unpack('<I',p.get_data(0x1be218+12,4))[0],0x53d080)
  self.assertEqual(struct.unpack('<d',p.get_data(0x1a9570,8))[0],0.5)
  self.assertEqual(struct.unpack('<d',p.get_data(0x1aa918,8))[0],0.1)
