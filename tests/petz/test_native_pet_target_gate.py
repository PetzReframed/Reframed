import unittest,os,hashlib,struct
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR')
class PetTargetGateEvidence(unittest.TestCase):
 def test_full_body_and_pet_slots(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  self.assertEqual(hashlib.sha256(p.get_data(0xb5c00,565)).hexdigest(),'0b6c817744fee5b5a058077efc91ada60b54cc45912cd2a3e1d6f269191258d7')
  for table in [0x5b88c0,0x5b92d8]:self.assertEqual(struct.unpack('<I',p.get_data(table+0x35c-0x400000,4))[0],0x4b5c00)

 def test_mouse_embedded_state_query_is_exact_direct_dword_getter(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  self.assertEqual(struct.unpack('<I',p.get_data(0x5b70bc+8-0x400000,4))[0],0x45b580)
  self.assertEqual(p.get_data(0x5b580,4),bytes.fromhex('8b4104c3'))
  self.assertEqual(p.get_data(0xb5c71,15),bytes.fromhex('8b96003d00008d8e003d0000ff5208'))
  self.assertEqual(p.get_data(0xb5c80,8),bytes.fromhex('485ef7d81bc05d40'))
