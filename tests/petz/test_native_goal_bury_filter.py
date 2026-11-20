import unittest,os,hashlib,struct
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR')
class BuryEvidence(unittest.TestCase):
 def test_full_body_and_actual_descriptor_slot(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  self.assertEqual(hashlib.sha256(p.get_data(0x137da0,0x697)).hexdigest(),'872d9894a76753eeff1ac32beb061a51947e2510486842175441654786b6f9ac')
  self.assertEqual(struct.unpack('<I',p.get_data(0x1be3a0,4))[0],0x537da0)
 def test_find_bury_toy_body_and_pet_slots(self):
  # PetSprite::FindBuryToy 571e50..57239c, Pet +844 on all three pet tables
  # (web/petz/native-pet-play-selection.js bury): the 50/75/50 rolls (push 0x32/0x4b),
  # AdjMatch 8<=99, 2==29, 2==4 and 8<=99 with 15/16/18/30<=0 through +83c.
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  body=p.get_data(0x171e50,0x54d)
  self.assertEqual(hashlib.sha256(body).hexdigest(),'1058db4838f18e9da6b3ae2aa22ec5b9e355ee94af2a9ddcc4d30de47127bc3f')
  self.assertEqual(body[-1],0xc3)
  for table in (0x5b7e28,0x5b88c0,0x5b92d8):
   self.assertEqual(struct.unpack('<I',p.get_data(table-0x400000+0x844,4))[0],0x571e50)
  for pushes in (b'\x6a\x63\x6a\x02\x6a\x08',b'\x57\x6a\x02\x6a\x0f',b'\x57\x6a\x02\x6a\x10',b'\x57\x6a\x02\x6a\x12',b'\x57\x6a\x02\x6a\x1e'):
   self.assertIn(pushes,body)
