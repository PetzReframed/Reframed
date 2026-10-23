import os,struct,unittest
from pathlib import Path
from hashlib import sha256
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'requires original modules')
class AdoptionAreaLifecycleEvidence(unittest.TestCase):
 def test_original_entry_exit_and_tail_dispatch(self):
  root=Path(os.environ['PETZ_GAME_DIR']);exe=pefile.PE(str(root/'Petz 5.exe'));env=pefile.PE(str(root/'Resource/Area/Adoption Center.env'))
  for rva,size,digest in [(0x31e0,27,'2ccecd172cc267b687c402f421ba001ecbbcdede6fe89ba0defb66062abc1f89'),(0x3140,0x79,'0782d5608861c8faa987af81143f27d8f2267d11800da2122abbf57bd5dbbe10'),(0x31c0,0x1b,'95c72020cf680ee1cd4ea1cb361291c53fed52286f86c78b25a297811bacccab')]:self.assertEqual(sha256(env.get_data(rva,size)).hexdigest(),digest)
  self.assertEqual(exe.get_data(0xad4b0,5),bytes.fromhex('8b01ff6078'));self.assertEqual(exe.get_data(0xad4c0,5),bytes.fromhex('8b01ff607c'));self.assertEqual(exe.get_data(0x98f0,1),bytes.fromhex('c3'))
  for slot,rva,code in [(0x54,0x2740,'33c0c3'),(0x3c,0x2720,'32c0c3'),(0x40,0x2730,'32c0c3')]:
   self.assertEqual(struct.unpack('<I',env.get_data(0x5cc0+slot,4))[0],0x10000000+rva);self.assertEqual(env.get_data(rva,3),bytes.fromhex(code))
  exports={x.ordinal:0x400000+x.address for x in exe.DIRECTORY_ENTRY_EXPORT.symbols}
  for slot,target in [(0,0x4c0b50),(4,0x4c0bc0),(0x70,0x4ad4b0),(0x74,0x4ad4c0),(0x44,0x4ad470)]:
   thunk=struct.unpack('<I',env.get_data(0x5cc0+slot,4))[0];code=env.get_data(thunk-0x10000000,6);self.assertEqual(code[:2],bytes.fromhex('ff25'));iat=struct.unpack('<I',code[2:])[0];imported=next(x for d in env.DIRECTORY_ENTRY_IMPORT for x in d.imports if x.address==iat);self.assertEqual(exports[imported.ordinal],target)
  for slot,target in [(8,0x10002dd0),(0x78,0x10003140),(0x7c,0x100031c0)]:self.assertEqual(struct.unpack('<I',env.get_data(0x5cc0+slot,4))[0],target)
  for table,enter,exit in [(0x1b590c,0x4aefd0,0x4af3c0),(0x1b7c54,0x4098f0,0x4098f0)]:
   for slot,target in [(0x70,0x4ad4b0),(0x74,0x4ad4c0),(0x78,enter),(0x7c,exit)]:self.assertEqual(struct.unpack('<I',exe.get_data(table+slot,4))[0],target)

 def test_adoption_sprite_and_door_activation_bodies(self):
  exe=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  self.assertEqual(sha256(exe.get_data(908656,28)).hexdigest(),'14edd33ec54dc9e273504595e50a862aea3109c73a6a778162d1faee76419fa0')
  self.assertEqual(sha256(exe.get_data(910000,81)).hexdigest(),'6a2a8f8742240f58f64882fc223feaa7db5d5df275ff5949e760e706d3ceebdb')
  self.assertEqual(sha256(exe.get_data(949344,121)).hexdigest(),'e69584320b9b9e31fe48b43a88ddd733284d173a70cacf142f7e8fe7cfb1b0e9')
