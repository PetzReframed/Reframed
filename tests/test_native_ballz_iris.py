import hashlib,os,unittest
from tests import test_native_breed_startup_values as evidence
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR')
class BallzIrisEvidence(unittest.TestCase):
 def test_complete_original_iris_body(self):
  evidence.NativeBreedStartupValuesTests.setUpClass();exe=evidence.NativeBreedStartupValuesTests.exe
  self.assertEqual(hashlib.sha256(exe.get_data(0x59ba0,2508)).hexdigest(),'7c31f75a0ad03c0e9a57ed28bde9eb9254d1993b2e014a9c5739659db5b35b5b')
