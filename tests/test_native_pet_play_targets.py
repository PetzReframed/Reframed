import unittest,os,hashlib,struct
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR')
class PetPlayTargetsEvidence(unittest.TestCase):
 def test_complete_bodies_and_pet_slots(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  self.assertEqual(hashlib.sha256(p.get_data(1577024,438)).hexdigest(),'7e1cb61c2cd1f94e8a659732eaf883dd58a2fed9d3ede3cc807820206ce22d2c')
  for table in [0x5b88c0,0x5b92d8]:self.assertEqual(struct.unpack('<I',p.get_data(table+2404-0x400000,4))[0],5771328)
  self.assertEqual(hashlib.sha256(p.get_data(1577472,426)).hexdigest(),'3279f9fc730c26cf597d5ceb50e4063145059c86f3f44af334da2c0c32c6a34e')
  for table in [0x5b88c0,0x5b92d8]:self.assertEqual(struct.unpack('<I',p.get_data(table+2408-0x400000,4))[0],5771776)
