import os,struct,unittest
from pathlib import Path
from hashlib import sha256
import pefile

@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'requires original binaries')
class LairPhasesEvidence(unittest.TestCase):
 def test_complete_bodies_and_canonical_base_and_module_slots(self):
  root=Path(os.environ['PETZ_GAME_DIR']);exe=pefile.PE(str(root/'Petz 5.exe'));module=pefile.PE(str(root/'Resource/Area/Family Room.env'))
  for address,size,digest in [(0x4e61c0,30,'30c4b772d8a49448348a68af6b477af5ced25668ce5e4301d62b11c0bdf8c244'),(0x49ce20,321,'6ea33fc55cdfc92d6781b213731bc3307573a2696e0e6730817d96be09fc7e10'),(0x48d490,56,'5657505f02eaeab2d8653466acc035281552b18f6ac965928ee66a7ddcd52db4')]:
   self.assertEqual(sha256(exe.get_data(address-0x400000,size)).hexdigest(),digest)
  imports={s.address:s.ordinal for d in module.DIRECTORY_ENTRY_IMPORT for s in d.imports};exports={s.ordinal:s.address+0x400000 for s in exe.DIRECTORY_ENTRY_EXPORT.symbols}
  for slot,target in {0x34:0x48d490,0x74:0x4ac7e0,0x50:0x47e770,0x120:0x47e700,0x1ac:0x49ce20,0x238:0x420aa0,0x23c:0x420ab0}.items():
   self.assertEqual(struct.unpack('<I',exe.get_data(0x5b0ac0+slot-0x400000,4))[0],target)
   address,=struct.unpack('<I',module.get_data(0x7544+slot,4));thunk=module.get_data(address-0x10000000,6);self.assertEqual(thunk[:2],b'\xff\x25');self.assertEqual(exports[imports[struct.unpack('<I',thunk[2:])[0]]],target)
  for slot,target in [(0,0x4a7070),(4,0x4a7500),(8,0x4e61c0)]:self.assertEqual(struct.unpack('<I',exe.get_data(0x5b0a8c+slot-0x400000,4))[0],target)
  self.assertEqual(struct.unpack('<I',exe.get_data(0x5b0a8c+0x14-0x400000,4))[0],0x49cdd0)
  for slot in [0x28,0x2c]:self.assertEqual(struct.unpack('<I',exe.get_data(0x5b0a8c+slot-0x400000,4))[0],0x4a7e00)
  for slot,target in [(0x28,0x420c10),(0x38,0x4a80a0)]:self.assertEqual(struct.unpack('<I',exe.get_data(0x5b7124+slot-0x400000,4))[0],target)
  for address,size,digest in [(0x49cdd0,73,'135f5bc4d4b87d85b1cfb382ac5e43e616e6058158766d31ebbb99dc394f5d97'),(0x4c1c60,23,'5a71509cd4ca79f9dfe5adc04f68bf227d612a85a636c47d3ca4f32564215a3f')]:self.assertEqual(sha256(exe.get_data(address-0x400000,size)).hexdigest(),digest)
 def test_all32_pet_child_bounds_and_placement_match_canonical_base(self):
  from tests.petz import test_native_breed_startup_values as evidence
  evidence.NativeBreedStartupValuesTests.setUpClass();audit=evidence.NativeBreedStartupValuesTests();count=0
  for row,pe,_ in audit.modules():
   imports={s.address:s.ordinal for d in pe.DIRECTORY_ENTRY_IMPORT for s in d.imports}
   for slot,target in [(0x28,0x420c10),(0x38,0x4a80a0)]:
    address,=struct.unpack('<I',pe.get_data(row['vtableRva']+slot,4));thunk=pe.get_data(address-0x10000000,6);self.assertEqual(thunk[:2],b'\xff\x25');self.assertEqual(audit.exports[imports[struct.unpack('<I',thunk[2:])[0]]][1],target,row['name'])
   count+=1
  self.assertEqual(count,32)

if __name__=='__main__':unittest.main()
