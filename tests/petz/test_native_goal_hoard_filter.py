import unittest,os,hashlib,struct
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR')
class HoardEvidence(unittest.TestCase):
 def test_full_filter_and_descriptor(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  self.assertEqual(hashlib.sha256(p.get_data(0x140290,660)).hexdigest(),'11407754d982536d97539a5ef3f497608635fe4bd6a0fbbf47528f2bf8623c4c')
  self.assertEqual(struct.unpack('<I',p.get_data(0x1be510+12,4))[0],0x540290)
