import unittest,os,hashlib,struct
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR')
class PetFetchPartnerEvidence(unittest.TestCase):
 def test_full_body_and_pet_slots(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  self.assertEqual(hashlib.sha256(p.get_data(0x174ea0,365)).hexdigest(),'cface2908b49376ffc97c6218109d96470408c01346fac4c04e3a0715ea401f8')
  for table in [0x5b88c0,0x5b92d8]:self.assertEqual(struct.unpack('<I',p.get_data(table+0x880-0x400000,4))[0],0x574ea0)
