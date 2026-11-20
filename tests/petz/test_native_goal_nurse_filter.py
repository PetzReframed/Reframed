import unittest,os,hashlib,struct
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR')
class NurseEvidence(unittest.TestCase):
 def test_full_filter_and_descriptor(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  self.assertEqual(hashlib.sha256(p.get_data(0x144cf0,686)).hexdigest(),'927df7acd6ea4ae9977c264b83710ba250f85397fd7380f2b036417b1da4ab98')
  self.assertEqual(struct.unpack('<I',p.get_data(0x1be704+12,4))[0],0x544cf0)
