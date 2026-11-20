import hashlib,os,struct,unittest
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class NaughtyMetascriptEvidence(unittest.TestCase):
 def test_complete_body_and_descriptor(self):
  from tests.petz.test_native_breed_startup_values import NativeBreedStartupValuesTests
  NativeBreedStartupValuesTests.setUpClass();p=NativeBreedStartupValuesTests.exe
  self.assertEqual(hashlib.sha256(p.get_data(0x171230,0x1bc)).hexdigest(),'ca0389937d12e75e39f18330f9b22508567b08ad7d4017f1b5dad6e2e1292393')
  self.assertEqual(struct.unpack('<I',p.get_data(0x1bedec,4))[0],0x571230)
