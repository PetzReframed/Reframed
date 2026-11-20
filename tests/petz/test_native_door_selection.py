import os,unittest,hashlib,struct
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class DoorSelectionEvidence(unittest.TestCase):
 def test_complete_body_and_exception_table(self):
  from tests.petz.test_native_breed_startup_values import NativeBreedStartupValuesTests
  NativeBreedStartupValuesTests.setUpClass();e=NativeBreedStartupValuesTests.exe
  read=lambda a,n:e.get_data(a-0x400000,n)
  self.assertEqual(hashlib.sha256(read(0x4b79f0,0x207)).hexdigest(),'a9fc6bffd64e6c726f18ecb0b654ff2c1c1944079f268b4740dc22fdfa1546d5')
  self.assertEqual(hashlib.sha256(read(0x599550,34)).hexdigest(),'402408ddb49d62581d0ae2aca22f75cd708e28798a4fe85a80517bec6bb2c92a')
  self.assertEqual(struct.unpack('<14I',read(0x5dd510,56)),(0x19930520,3,0x5dd530,0,0,0,0,0,0xffffffff,0x599550,0,0x599558,0,0x599560))
  self.assertEqual(read(0x63ac10,16),b'Adoption Center'+bytes([0]))
