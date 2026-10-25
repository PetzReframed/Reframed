import os,unittest,hashlib
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'requires original game')
class SettingsSaveEvidence(unittest.TestCase):
 def test_complete_bodies(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  for address,size,digest in [(0x479ed0,733,'829c7957f322ac2327e159d4245942a796af22a64a0e35fd895537cd96ce12d4'),(0x47a8a0,435,'ac919afc7f0ae472d2c06599c9927df3332ecf64af75778e2e97a79f07f4df66'),(0x47a420,51,'0354c02e66ab87e5638ba11df189562eb95b2464b791ffe0112d28dcd70ec968')]:
   self.assertEqual(hashlib.sha256(p.get_data(address-0x400000,size)).hexdigest(),digest)
 def test_duplicate_warning_key_and_serial_read_before_short_circuit(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  self.assertEqual(p.get_data(0x7aa0e,5),bytes.fromhex('68f0186400'))
  self.assertEqual(p.get_data(0x7aa28,5),bytes.fromhex('68f0186400'))
  self.assertEqual(p.get_data(0x79f82,4),bytes.fromhex('84db7430'))
  self.assertEqual(p.get_string_at_rva(0x2418f0),b'Warn About No Breed')

 def test_playpen_complete_body_and_exclusion_virtuals(self):
  import struct
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  self.assertEqual(hashlib.sha256(p.get_data(0x7a1b0,442)).hexdigest(),'8b721a43c3289d1abb6e80e58795c88ba7894aa317a0e2a29fecc1d44a885615')
  for table in [0x5b7e28,0x5b88c0,0x5b92d8]:
   for slot,address in [(0x138,0x4cfe10),(0x13c,0x4cfe50)]:self.assertEqual(struct.unpack('<I',p.get_data(table+slot-0x400000,4))[0],address)
  self.assertEqual(p.get_data(0xcfe10,11),bytes.fromhex('8b89644b0000e945b50000'))
  self.assertEqual(p.get_data(0xdb360,7),bytes.fromhex('8a81b2bb0500c3'))
  self.assertEqual(p.get_data(0xcfe50,7),bytes.fromhex('8a810c3e0000c3'))
  self.assertEqual(p.get_data(0x7a2c0,8),bytes.fromhex('6689842948030000'))
  self.assertEqual(p.get_data(0x7a2d1,5),bytes.fromhex('83fe087d19'))

 def test_scene_retirement_full_body_and_flag_store(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  self.assertEqual(hashlib.sha256(p.get_data(0x56e0,256)).hexdigest(),'820abc7d157e33709a79df650c94d8b935bcbbfb5c088bc05af7f6b842f8246f')
  self.assertEqual(p.get_data(0x5793,5),bytes.fromhex('ba00020000'))
  self.assertEqual(p.get_data(0x57a8,6),bytes.fromhex('89b9a8390000'))
