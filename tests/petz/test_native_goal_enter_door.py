import unittest,os,hashlib,struct
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class EnterDoorGoalEvidence(unittest.TestCase):
 def test_complete_execution_and_screen_accessor(self):
  from tests.petz.test_native_breed_startup_values import NativeBreedStartupValuesTests
  NativeBreedStartupValuesTests.setUpClass();e=NativeBreedStartupValuesTests.exe
  self.assertEqual(hashlib.sha256(e.get_data(0x13cc30,0x6a)).hexdigest(),'8b3bd726bd82b1e67c9eac45cdb61bb85f2ee7b0a822a184e205540e27a24417')
  self.assertEqual(struct.unpack('<I',e.get_data(0x1be258,4))[0],0x53cc30)
  self.assertEqual(e.get_data(0xcfe90,7),bytes.fromhex('8a81143e0000c3'))
