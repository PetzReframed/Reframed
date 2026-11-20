import os,unittest,hashlib,struct
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original resources required')
class InBasketGoalEvidence(unittest.TestCase):
 def test_complete_body_and_descriptor(self):
  from tests.petz.test_native_breed_startup_values import NativeBreedStartupValuesTests
  NativeBreedStartupValuesTests.setUpClass();e=NativeBreedStartupValuesTests.exe
  self.assertEqual(hashlib.sha256(e.get_data(0x141460,0xf5)).hexdigest(),'6e92b897cf7399e881f33f7aee0785b4dbee241cd7fc22be64802c90ec878282')
  self.assertEqual(struct.unpack('<I',e.get_data(0x1be564,4))[0],0x541460)
