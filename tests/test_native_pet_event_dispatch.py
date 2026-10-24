import unittest,os,hashlib,struct
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original modules required')
class PetEventDispatchEvidence(unittest.TestCase):
 def test_complete_body_and_all32_slots(self):
  from tests.test_native_breed_startup_values import NativeBreedStartupValuesTests
  NativeBreedStartupValuesTests.setUpClass();audit=NativeBreedStartupValuesTests();e=audit.exe
  self.assertEqual(hashlib.sha256(e.get_data(0xffea0,0xa53)).hexdigest(),'c379aa8607826f04f5b70ff06b86bc8b7be5eb599bf0729b7c9dea773e4f844b')
  self.assertEqual(hashlib.sha256(e.get_data(0x17fa20,82)).hexdigest(),'f862cef1e9dfb9aee8c5a23e91e95e4a4231f2eab9bb58cb98a6f620cfb22622')
  self.assertEqual(e.get_data(0x101488,15),bytes.fromhex('8b450483c0d183f8040f87ff080000'))
  for table in [0x5b7e28,0x5b88c0,0x5b92d8]:self.assertEqual(struct.unpack('<I',e.get_data(table+0x7b0-0x400000,4))[0],0x501460)
  for row,p,_ in audit.modules():
   imports={s.address:s.ordinal for d in p.DIRECTORY_ENTRY_IMPORT for s in d.imports};address=struct.unpack('<I',p.get_data(row['vtableRva']+0x794,4))[0];code=p.get_data(address-0x10000000,6);self.assertEqual(code[:2],b'\xff\x25');self.assertEqual(audit.exports[imports[struct.unpack('<I',code[2:])[0]]][1],0x4ffea0)
   address=struct.unpack('<I',p.get_data(row['vtableRva']+0x7b0,4))[0];code=p.get_data(address-0x10000000,6);self.assertEqual(code[:2],b'\xff\x25');self.assertEqual(audit.exports[imports[struct.unpack('<I',code[2:])[0]]][1],0x501460)
