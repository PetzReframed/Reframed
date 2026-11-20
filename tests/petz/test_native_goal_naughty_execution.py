import hashlib,os,struct,unittest
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class NaughtyGoalExecutionEvidence(unittest.TestCase):
 def test_complete_goal_body_and_four_argument_chooser(self):
  from tests.petz.test_native_breed_startup_values import NativeBreedStartupValuesTests
  NativeBreedStartupValuesTests.setUpClass();p=NativeBreedStartupValuesTests.exe
  read=lambda a,n:p.get_data(a-0x400000,n)
  self.assertEqual(hashlib.sha256(read(0x543e50,0x7a)).hexdigest(),'7003c4b94f6b2f16528746eb33960aa5fab4f42b50dbd8d8019a1756ed554c0d')
  self.assertEqual(struct.unpack('<I',read(0x5be6a4,4))[0],0x543e50)
  self.assertEqual(hashlib.sha256(read(0x490a60,0x35)).hexdigest(),'50b4b9b88442c3b89e77f2c58db21d0259b3be31f515514a4309fca016c29f57')
  self.assertEqual(struct.unpack('<4I',read(0x490a98,16)),(0x490a90,0x490a81,0x490a86,0x490a8b))
