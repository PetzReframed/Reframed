import unittest,os,hashlib,struct
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR')
class PetTargetReadinessEvidence(unittest.TestCase):
 def test_complete_bodies_and_canonical_pet_slots(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  self.assertEqual(hashlib.sha256(p.get_data(1180624,244)).hexdigest(),'16f217e75954ee16034384718f70e6e80278411ecca971ba8759941bbaf87298')
  self.assertEqual(hashlib.sha256(p.get_data(1180880,304)).hexdigest(),'8ca103a97438c66f7d83c31a9b9fb34c22c1aeff772c7c77b2f8f5ed30535412')
  for table in [0x5b88c0,0x5b92d8]:
   self.assertEqual(struct.unpack('<II',p.get_data(table+0x7f0-0x400000,8)),(0x5203d0,0x5204d0))
