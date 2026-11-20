import os,hashlib,struct,unittest
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR')
class BackgroundDrawingEvidence(unittest.TestCase):
 def test_complete_env_bodies_and_original_calls(self):
  root=Path(os.environ['PETZ_GAME_DIR']);p=pefile.PE(str(root/'Resource/Area/Adoption Center.env'));e=pefile.PE(str(root/'Petz 5.exe'))
  self.assertEqual(hashlib.sha256(p.get_data(8416,102)).hexdigest(),'f7568e89c9b50fa0cdd5ef24210e2c7bd5e05dcce41cb814b3898ed785983ada')
  self.assertEqual(hashlib.sha256(p.get_data(5776,472)).hexdigest(),'fc97435d8a07134837fafe983a189f4194a90ac2987d4bbfc944f13f8030e626')
  self.assertEqual(struct.unpack('<ii',p.get_data(0x55b8,8)),(20,25))
  imports={x.address:x for d in p.DIRECTORY_ENTRY_IMPORT for x in d.imports};exports={x.ordinal:x.address+0x400000 for x in e.DIRECTORY_ENTRY_EXPORT.symbols}
  for address,target in [(0x1000535c,0x435080),(0x10005368,0x435540),(0x100052ec,0x47e770)]:self.assertEqual(exports[imports[address].ordinal],target)
  for table,target in [(0x59a8,0x100020e0),(0x5638,0x10001690)]:
   self.assertEqual(struct.unpack('<I',p.get_data(table+0x74,4))[0],target)
   self.assertEqual(struct.unpack('<I',p.get_data(table+0x50,4))[0],0x10004190)
