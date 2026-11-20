import os,struct,unittest
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'requires original game')
class BiorhythmChildEvidence(unittest.TestCase):
 def test_all32_trait_and_chance_slots(self):
  from tests.petz.test_native_breed_startup_values import NativeBreedStartupValuesTests
  NativeBreedStartupValuesTests.setUpClass();audit=NativeBreedStartupValuesTests();e=audit.exe
  self.assertEqual(e.get_data(0xb8d20,3),bytes.fromhex('c20c00'))
  expected={0x2b8:0x420b90,0x410:0x4b8b40,0x414:0x4b8ca0,0x418:0x4b8d20,0x41c:0x4b8d20,0x72c:0x4f5c70}
  for row,p,_ in audit.modules():
   imports={s.address:s.ordinal for d in p.DIRECTORY_ENTRY_IMPORT for s in d.imports}
   for slot,target in expected.items():
    address=struct.unpack('<I',p.get_data(row['vtableRva']+slot,4))[0];code=p.get_data(address-0x10000000,6);self.assertEqual(code[:2],b'\xff\x25');self.assertEqual(audit.exports[imports[struct.unpack('<I',code[2:])[0]]][1],target)

