import os,unittest,struct,hashlib
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'requires original game')
class ActionRequestEvidence(unittest.TestCase):
 def test_full_body_and_base_tables(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  self.assertEqual(hashlib.sha256(p.get_data(0xf4f80,209)).hexdigest(),'4e541b67f21aa86042ca73eb21db1948cb0a0f8b61c1bc75af9b7350000e09fc')
  for table in [0x5b7e28,0x5b88c0,0x5b92d8]:self.assertEqual(struct.unpack('<I',p.get_data(table-0x400000+0x6e0,4))[0],0x4f4f80)

 def test_all32_imported_virtual_targets(self):
  from tests.petz.test_native_breed_startup_values import NativeBreedStartupValuesTests
  NativeBreedStartupValuesTests.setUpClass();a=NativeBreedStartupValuesTests()
  for row,p,_ in a.modules():
   imports={s.address:s.ordinal for d in p.DIRECTORY_ENTRY_IMPORT for s in d.imports};target=struct.unpack('<I',p.get_data(row['vtableRva']+0x6e0,4))[0];code=p.get_data(target-0x10000000,6);self.assertEqual(code[:2],b'\xff\x25');self.assertEqual(a.exports[imports[struct.unpack('<I',code[2:])[0]]][1],0x4f4f80)

 def test_target_action_and_target_state_complete_bodies(self):
  from tests.petz.test_native_breed_startup_values import NativeBreedStartupValuesTests
  NativeBreedStartupValuesTests.setUpClass();a=NativeBreedStartupValuesTests()
  for address,length,digest in [(0x4f58e0,261,'6f5e14d8258b28b02ccfbcef5341e237864d18e8b9c79d5e5bee23b25b75e0f8'),(0x4f5c60,13,'15e4d205df207a1eb4b90c4a4a10ea55cd8c7ef1b8adfdea269bbede9c2337a4')]:
   self.assertEqual(hashlib.sha256(a.exe.get_data(address-0x400000,length)).hexdigest(),digest)
  for table in [0x5b7e28,0x5b88c0,0x5b92d8]:
   for slot,target in [(0x720,0x4f58e0),(0x728,0x4f5c60)]:self.assertEqual(struct.unpack('<I',a.exe.get_data(table+slot-0x400000,4))[0],target)
  for row,p,_ in a.modules():
   imports={s.address:s.ordinal for d in p.DIRECTORY_ENTRY_IMPORT for s in d.imports}
   for slot,target in [(0x720,0x4f58e0),(0x728,0x4f5c60)]:
    pointer=struct.unpack('<I',p.get_data(row['vtableRva']+slot,4))[0];code=p.get_data(pointer-0x10000000,6);self.assertEqual(code[:2],b'\xff\x25');self.assertEqual(a.exports[imports[struct.unpack('<I',code[2:])[0]]][1],target)
