import unittest,os,hashlib,struct
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR')
class TargetPredicateEvidence(unittest.TestCase):
 def test_full_body_and_pet_slots(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  self.assertEqual(hashlib.sha256(p.get_data(0x100980,81)).hexdigest(),'f8ff56fb876932b512b35c116a7a0c769d9bdbd5c435063f5b22db287bf9e7ce')
  for root in [0x5b88c0,0x5b92d8]:self.assertEqual(struct.unpack('<I',p.get_data(root+0x798-0x400000,4))[0],0x500980)

  for root in [0x5b0e28,0x5ac3e8,0x5b5510,0x5b7648,0x5bbe20,0x5b64c8]:self.assertEqual(struct.unpack('<I',p.get_data(root+0x18c-0x400000,4))[0],0x4206c0)
