import unittest,os,hashlib,struct
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR')
class PetCaseOpenEvidence(unittest.TestCase):
 def test_full_body_and_pet_slots(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  self.assertEqual(hashlib.sha256(p.get_data(0xb58b0,91)).hexdigest(),'ed2ecca1cce726583d6737ff2da819de0c4c02dc5aa101e236719224412192c8')
  for table in [0x5b88c0,0x5b92d8]:self.assertEqual(struct.unpack('<I',p.get_data(table+0x34c-0x400000,4))[0],0x4b58b0)
