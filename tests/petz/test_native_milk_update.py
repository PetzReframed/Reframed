import os,hashlib,struct,unittest
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR')
class MilkUpdateEvidence(unittest.TestCase):
 def test_complete_milk_edible_bodies_and_reached_slots(self):
  root=Path(os.environ['PETZ_GAME_DIR']);p=pefile.PE(str(root/'Petz 5.exe'));m=pefile.PE(str(root/'Resource/Toyz/Milk Bottle.toy'))
  self.assertEqual(hashlib.sha256(p.get_data(678704,28)).hexdigest(),'d4d64a9a4f7e38053fd1d5eb8937954f4d60b21cb7ed9045ec280ea8e5c2247c')
  self.assertEqual(hashlib.sha256(p.get_data(968048,309)).hexdigest(),'ad8d4f242a34a81c5a8398d0d9207f846c2fc827f14870a0b3498f5053d6501c')
  self.assertEqual(hashlib.sha256(p.get_data(969008,17)).hexdigest(),'8b42ee16ec3a4906411e028edf4579652d7db49f9d1abf5f322fca5d953fa8e8')
  self.assertEqual(hashlib.sha256(p.get_data(969756,5)).hexdigest(),'4ddf687c421aaa1d29bec1cf8aac19f0c02b14e4d30a152f25535e048091117f')
  self.assertEqual(hashlib.sha256(p.get_data(133968,7)).hexdigest(),'906bc61c464ecb4df5ee4011ef2e725e0f32da09a84de1d053a790ebde1a2575')
  self.assertEqual(struct.unpack('<d',p.get_data(0x1bc158,8))[0],30.0)
  self.assertEqual(struct.unpack('<I',p.get_data(1773732,4))[0],4328272)
  self.assertEqual(m.get_data(6346,6),bytes.fromhex('ff251c210010'))
  self.assertEqual(struct.unpack('<I',p.get_data(1773568,4))[0],4327280)
  self.assertEqual(m.get_data(6592,6),bytes.fromhex('ff25c0210010'))
  self.assertEqual(struct.unpack('<I',p.get_data(1773492,4))[0],4327104)
  self.assertEqual(m.get_data(6706,6),bytes.fromhex('ff250c220010'))
  self.assertEqual(struct.unpack('<I',p.get_data(1773496,4))[0],4327120)
  self.assertEqual(m.get_data(6700,6),bytes.fromhex('ff2508220010'))
  self.assertEqual(struct.unpack('<I',p.get_data(1773912,4))[0],4837840)
  self.assertEqual(m.get_data(6088,6),bytes.fromhex('ff2570200010'))
  self.assertEqual(struct.unpack('<I',p.get_data(1773908,4))[0],4873040)
  self.assertEqual(m.get_data(6094,6),bytes.fromhex('ff2574200010'))
  self.assertEqual(struct.unpack('<I',p.get_data(1773904,4))[0],4873040)
  self.assertEqual(m.get_data(6100,6),bytes.fromhex('ff2578200010'))
  self.assertEqual(struct.unpack('<I',p.get_data(1773368,4))[0],4715824)
  self.assertEqual(m.get_data(6892,6),bytes.fromhex('ff2588220010'))
  self.assertEqual(struct.unpack('<I',p.get_data(1773524,4))[0],4904320)
  self.assertEqual(m.get_data(6658,6),bytes.fromhex('ff25ec210010'))
  self.assertEqual(struct.unpack('<I',p.get_data(1773636,4))[0],4327776)
  self.assertEqual(m.get_data(6490,6),bytes.fromhex('ff257c210010'))
  self.assertEqual(struct.unpack('<I',p.get_data(1773844,4))[0],5163312)
  self.assertEqual(m.get_data(6190,6),bytes.fromhex('ff25b4200010'))
  imports={entry.address:entry for descriptor in m.DIRECTORY_ENTRY_IMPORT for entry in descriptor.imports}
  exports={entry.ordinal:entry.address+0x400000 for entry in p.DIRECTORY_ENTRY_EXPORT.symbols}
  for slot in [0x27c,0x1d8,0x18c,0x190,0x330,0x32c,0x328,0x110,0x1ac,0x21c,0x2ec]:
   target=struct.unpack('<I',p.get_data(0x1b0e28+slot,4))[0]
   thunk=struct.unpack('<I',m.get_data(0x24dc+slot,4))[0]-0x10000000
   self.assertEqual(m.get_data(thunk,2),bytes.fromhex('ff25'))
   imported=imports[struct.unpack('<I',m.get_data(thunk+2,4))[0]]
   self.assertEqual(exports[imported.ordinal],target)
