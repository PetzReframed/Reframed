import os,unittest,hashlib,struct
from pathlib import Path
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original resources required')
class BasketHelperEvidence(unittest.TestCase):
 def test_complete_pet_bodies_and_all_breed_thunks(self):
  from tests.petz.test_native_breed_startup_values import NativeBreedStartupValuesTests as T
  T.setUpClass();a=T();read=lambda x,n:T.exe.get_data(x-0x400000,n)
  for address,size,digest in [(0x4f9020,0xf6,'58fc400fdaff50d4fbf3cf21c9bff2492193f661cba69eb871afdafb042c1d74'),(0x4f9120,0xc8,'266f73e240869e2fdad97dc095570e9341c8059f7e7aed82fe81cd039277e929'),(0x4f91f0,0x1b8,'41c99d4f02f4e15bca4428970910f016adf84c2a1c67b217df7b4c0d98f72371'),(0x4f93b0,0x8d,'d0661227fe5c40ba35c188bd26855102f19cf34423a7ed0ec9fa3f528388caea')]:self.assertEqual(hashlib.sha256(read(address,size)).hexdigest(),digest)
  self.assertEqual(read(0x4db2b0,6).hex(),'b81e000000c3')
  for row,p,_ in a.modules():
   imports={s.address:s.ordinal for d in p.DIRECTORY_ENTRY_IMPORT for s in d.imports}
   for slot,target in [(0x4ac,0x4f9020),(0x4b0,0x4f9120),(0x4b8,0x4f91f0),(0x4bc,0x4f93b0)]:
    address=struct.unpack('<I',p.get_data(row['vtableRva']+slot,4))[0];code=p.get_data(address-0x10000000,6);self.assertEqual(code[:2],b'\xff\x25');self.assertEqual(a.exports[imports[struct.unpack('<I',code[2:])[0]]][1],target,row['name'])
 def test_lair_derived_inherited_slots_and_static_points(self):
  import pefile
  from tests.petz.test_native_breed_startup_values import NativeBreedStartupValuesTests as T
  T.setUpClass();a=T();read=lambda x,n:T.exe.get_data(x-0x400000,n)
  self.assertEqual(read(0x5a7d98,8),bytes(8))
  for name,rva in [('Family Room.env',0x7544),('Editor.env',0x1eaac)]:
   p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Resource'/'Area'/name));imports={s.address:s.ordinal for d in p.DIRECTORY_ENTRY_IMPORT for s in d.imports}
   for slot,target in [(0x248,0x420ac0),(0x24c,0x420ae0),(0x220,0x4a86e0),(0x274,0x4a88f0)]:
    address=struct.unpack('<I',p.get_data(rva+slot,4))[0];code=p.get_data(address-0x10000000,6);self.assertEqual(code[:2],b'\xff\x25');self.assertEqual(a.exports[imports[struct.unpack('<I',code[2:])[0]]][1],target,name)

 def test_peer_eh_and_case_admission_prefix(self):
  from tests.petz.test_native_breed_startup_values import NativeBreedStartupValuesTests as T
  T.setUpClass();a=T();read=lambda x,n:T.exe.get_data(x-0x400000,n)
  self.assertEqual(struct.unpack('<10I',read(0x5e0d90,40)),(0x19930520,1,0x5e0db0,0,0,0,0,0,0xffffffff,0x59cb60))
  self.assertEqual(read(0x59cb60,8).hex(),'8d4de4e98800f1ff')
  self.assertEqual(read(0x4e2560,0x2a).hex(),'51538b5c240c578bf98a83a8390000897c2408a8020f84360100008b038bcbff502084c00f8427010000')
  self.assertEqual(read(0x4e26b1,8).hex(),'5f32c05b59c20800')
  self.assertEqual(read(0x4b2670,3).hex(),'32c0c3')
  for table in [0x5b7e28,0x5b88c0,0x5b92d8]:self.assertEqual(struct.unpack('<I',read(table+0x20,4))[0],0x4b2670)
  for row,p,_ in a.modules():
   imports={s.address:s.ordinal for d in p.DIRECTORY_ENTRY_IMPORT for s in d.imports};address=struct.unpack('<I',p.get_data(row['vtableRva']+0x20,4))[0];code=p.get_data(address-0x10000000,6)
   self.assertEqual(code[:2],b'\xff\x25');self.assertEqual(a.exports[imports[struct.unpack('<I',code[2:])[0]]][1],0x4b2670,row['name'])
 def test_base_case_lair_anchors_and_target_slots(self):
  from tests.petz.test_native_breed_startup_values import NativeBreedStartupValuesTests as T
  T.setUpClass();read=lambda x,n:T.exe.get_data(x-0x400000,n)
  for address in [0x420ac0,0x420ae0]:self.assertEqual(read(address,24).hex(),'8b4424048b0d987d5a0089088b159c7d5a00895004c20400')
  for table in [0x5b0ac0,0x5ba5c8]:
   for slot,target in [(0x248,0x420ac0),(0x24c,0x420ae0),(0x220,0x4a86e0)]:self.assertEqual(struct.unpack('<I',read(table+slot,4))[0],target)
  self.assertEqual(struct.unpack('<I',read(0x5b0ac0+0x274,4))[0],0x4a88f0)
  self.assertEqual(struct.unpack('<I',read(0x5ba594+0x14,4))[0],0x4e2560)

  self.assertEqual(struct.unpack('<I',read(0x5ba5c8+0x274,4))[0],0x4e2de0)
