import os,unittest,hashlib,struct
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original resources required')
class SwatPlanEvidence(unittest.TestCase):
 def test_complete_body_switch_unwind_and_breed_overrides(self):
  from tests.petz.test_native_breed_startup_values import NativeBreedStartupValuesTests
  NativeBreedStartupValuesTests.setUpClass();a=NativeBreedStartupValuesTests();e=a.exe
  self.assertEqual(hashlib.sha256(e.get_data(0x16be60,0x2ff)).hexdigest(),'1d18ef0650753b4c489a5bc01fcf04d55baebbb6f37262752633f9fdc0230120')
  self.assertEqual(struct.unpack('<9I',e.get_data(0x16c160,36)),(0x56bf30,0x56c02c,0x56c02c,0x56c02c,0x56c097,0x56c0aa,0x56c02c,0x56c02c,0x56c062))
  self.assertEqual(e.get_data(0x1a3c00,8),bytes.fromhex('8d4dd4e9e88ff0ff'))
  self.assertEqual(struct.unpack('<2I',e.get_data(0x1e8718,8)),(0xffffffff,0x5a3c00))
  self.assertEqual(e.get_data(0xcfe60,8),bytes.fromhex('b81e000000c20400'))
  for row,p,_ in a.modules():
   imports={s.address:s.ordinal for d in p.DIRECTORY_ENTRY_IMPORT for s in d.imports}
   for slot,target in [(0x490,0x4cfe60),(0x70c,0x4f55e0)]:
    address=struct.unpack('<I',p.get_data(row['vtableRva']+slot,4))[0];code=p.get_data(address-0x10000000,6)
    if row['name']=='Labrador.dog' and slot==0x490:
     self.assertEqual(address,0x100013d0);self.assertEqual(p.get_data(0x13d0,17),bytes.fromhex('8a442404f6d81bc083e01e83c01ec20400'))
    elif row['name']=='Pig.dog' and slot==0x70c:
     self.assertEqual(address,0x10004900);self.assertEqual(hashlib.sha256(p.get_data(0x4900,0x71)).hexdigest(),'3cb6433563c0c4cea07e3f018b74ac9d751a07b81476e4808f92cfac7678f2bd');self.assertEqual(a.exports[imports[0x10008adc]][1],0x4d32f0)
    else:self.assertEqual(code[:2],b'\xff\x25');self.assertEqual(a.exports[imports[struct.unpack('<I',code[2:])[0]]][1],target)
