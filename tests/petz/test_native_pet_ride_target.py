import unittest,os,hashlib,struct
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR')
class PetRideTargetEvidence(unittest.TestCase):
 def test_full_body_random_choice_and_slots(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  for rva,size,digest in[(0x173e30,450,'2f6500d20778d9d6066a0b8074ddb32c203756a24c5cbc148912cedc71f2bf75'),(0x90a00,38,'ddcb005b8e33534416629e51f528fb6a37b3e9fe99ec04c32727a2511698d80a')]:self.assertEqual(hashlib.sha256(p.get_data(rva,size)).hexdigest(),digest)
  for table in[0x5b88c0,0x5b92d8]:self.assertEqual(struct.unpack('<I',p.get_data(table+0x868-0x400000,4))[0],0x573e30)
