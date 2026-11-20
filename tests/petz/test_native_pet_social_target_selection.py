import unittest,os,hashlib,struct
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'requires original modules')
class PetSocialTargetEvidence(unittest.TestCase):
 def test_complete_bodies_and_slots(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  for slot,address,size,digest in[(0x870,0x574200,570,'8a2b958a9f9cd50c2e3f74d9d900df770cd34f80aa7a523fbb82172749af0654'),(0x874,0x574440,1155,'c760745d3223c29dae842df07f97dc77746216b600477d961a468829e868d589')]:
   self.assertEqual(hashlib.sha256(p.get_data(address-0x400000,size)).hexdigest(),digest)
   for table in[0x5b88c0,0x5b92d8]:self.assertEqual(struct.unpack('<I',p.get_data(table+slot-0x400000,4))[0],address)
