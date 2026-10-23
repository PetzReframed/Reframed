import unittest,os,hashlib,struct
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR')
class BuryEvidence(unittest.TestCase):
 def test_full_body_and_actual_descriptor_slot(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  self.assertEqual(hashlib.sha256(p.get_data(0x137da0,0x697)).hexdigest(),'872d9894a76753eeff1ac32beb061a51947e2510486842175441654786b6f9ac')
  self.assertEqual(struct.unpack('<I',p.get_data(0x1be3a0,4))[0],0x537da0)
