import os,hashlib,struct,unittest
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR')
class LightHostEvidence(unittest.TestCase):
 def test_complete_bodies_and_original_milk_slots(self):
  root=Path(os.environ['PETZ_GAME_DIR']);p=pefile.PE(str(root/'Petz 5.exe'));m=pefile.PE(str(root/'Resource/Toyz/Milk Bottle.toy'))
  self.assertEqual(hashlib.sha256(p.get_data(688512,295)).hexdigest(),'1825d54fa97d6879a595a978770a2104cb8719b385070a98760e63c8b3626ede')
  self.assertEqual(hashlib.sha256(p.get_data(688816,232)).hexdigest(),'bcf3ab785e93d12d4f3dcb629fa78a6a945692876b14ad20c59bec469a4dc108')
  self.assertEqual(hashlib.sha256(p.get_data(520464,144)).hexdigest(),'d6b25018f984563a2d052779e46bb95be90ecf44ae8d281e2902e10df54bd29f')
  self.assertEqual(hashlib.sha256(p.get_data(133408,22)).hexdigest(),'8cc6497eca755b862ec1851a52462981d63ca766564bc109b15c5ed8c56f7159')
  imports={e.address:e for d in m.DIRECTORY_ENTRY_IMPORT for e in d.imports};exports={e.ordinal:e.address+0x400000 for e in p.DIRECTORY_ENTRY_EXPORT.symbols}
  self.assertEqual(struct.unpack('<I',p.get_data(1773156,4))[0],4882816)
  thunk=struct.unpack('<I',m.get_data(9496,4))[0]-0x10000000
  self.assertEqual(m.get_data(thunk,2),bytes.fromhex('ff25'))
  self.assertEqual(exports[imports[struct.unpack('<I',m.get_data(thunk+2,4))[0]].ordinal],4882816)
  self.assertEqual(struct.unpack('<I',p.get_data(1773160,4))[0],4883120)
  thunk=struct.unpack('<I',m.get_data(9500,4))[0]-0x10000000
  self.assertEqual(m.get_data(thunk,2),bytes.fromhex('ff25'))
  self.assertEqual(exports[imports[struct.unpack('<I',m.get_data(thunk+2,4))[0]].ordinal],4883120)
  self.assertEqual(struct.unpack('<I',p.get_data(1773612,4))[0],4327712)
  thunk=struct.unpack('<I',m.get_data(9952,4))[0]-0x10000000
  self.assertEqual(m.get_data(thunk,2),bytes.fromhex('ff25'))
  self.assertEqual(exports[imports[struct.unpack('<I',m.get_data(thunk+2,4))[0]].ordinal],4327712)
  self.assertEqual(struct.unpack('<I',p.get_data(1773136,4))[0],4328464)
  thunk=struct.unpack('<I',m.get_data(9476,4))[0]-0x10000000
  self.assertEqual(m.get_data(thunk,2),bytes.fromhex('ff25'))
  self.assertEqual(exports[imports[struct.unpack('<I',m.get_data(thunk+2,4))[0]].ordinal],4328464)
  self.assertEqual(struct.unpack('<I',p.get_data(1773148,4))[0],4773008)
  thunk=struct.unpack('<I',m.get_data(9488,4))[0]-0x10000000
  self.assertEqual(m.get_data(thunk,2),bytes.fromhex('ff25'))
  self.assertEqual(exports[imports[struct.unpack('<I',m.get_data(thunk+2,4))[0]].ordinal],4773008)
  self.assertEqual(struct.unpack('<I',p.get_data(1773172,4))[0],4881664)
  thunk=struct.unpack('<I',m.get_data(9512,4))[0]-0x10000000
  self.assertEqual(m.get_data(thunk,2),bytes.fromhex('ff25'))
  self.assertEqual(exports[imports[struct.unpack('<I',m.get_data(thunk+2,4))[0]].ordinal],4881664)
  self.assertEqual(struct.unpack('<I',p.get_data(1773616,4))[0],4883360)
  thunk=struct.unpack('<I',m.get_data(9956,4))[0]-0x10000000
  self.assertEqual(m.get_data(thunk,2),bytes.fromhex('ff25'))
  self.assertEqual(exports[imports[struct.unpack('<I',m.get_data(thunk+2,4))[0]].ordinal],4883360)
