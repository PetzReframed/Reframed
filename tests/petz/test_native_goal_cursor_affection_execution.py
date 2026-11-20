import os,unittest,hashlib,struct
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'requires original executable')
class CursorAffectionExecutionEvidence(unittest.TestCase):
 def test_complete_body_descriptor_and_inherited_trait_slot(self):
  exe=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  read=lambda address,size:exe.get_data(address-0x400000,size)
  self.assertEqual(hashlib.sha256(read(0x536e40,0x1a3)).hexdigest(),'388b435dfe359edcecd1ccb2440ca84db0ef967abd225a41f7198c4cce5c10b6')
  self.assertEqual(struct.unpack('<4I',read(0x5be40c,16)),(0x50e270,0x536e40,0x50e210,0x5368d0))
  self.assertEqual(read(0x4ba5a0,6),bytes.fromhex('a138a36600c3'))
  for table in [0x5b7e28,0x5b88c0,0x5b92d8]:self.assertEqual(struct.unpack('<I',read(table+0x410,4))[0],0x4b8b40)
  self.assertEqual(read(0x536eaa,6),bytes.fromhex('8b2da8735a00'))
  self.assertEqual(read(0x536ed9,2),bytes.fromhex('ffd5'))
  self.assertEqual(read(0x536fb6,2),bytes.fromhex('ffd5'))
