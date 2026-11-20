import os,unittest,hashlib,struct
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original resources required')
class FollowSpriteEvidence(unittest.TestCase):
 def test_complete_goal_execution_and_descriptor(self):
  from tests.petz.test_native_breed_startup_values import NativeBreedStartupValuesTests
  NativeBreedStartupValuesTests.setUpClass();e=NativeBreedStartupValuesTests.exe
  self.assertEqual(hashlib.sha256(e.get_data(0x13d960,0xe5)).hexdigest(),'e0af89bcb8500e72a67211bd74c767f560d2edb9ac2b0c16cd278b5941dc2776')
  self.assertEqual(struct.unpack('<I',e.get_data(0x1be218+4,4))[0],0x53d960)
  self.assertEqual(e.get_data(0x13d998,5),bytes.fromhex('8b7724e840'))
