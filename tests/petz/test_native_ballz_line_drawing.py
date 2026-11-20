import hashlib,os,struct,unittest
from tests.petz import test_native_breed_startup_values as evidence
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR')
class BallzLineEvidence(unittest.TestCase):
 def test_complete_traversal_pen_and_diameter_limit(self):
  evidence.NativeBreedStartupValuesTests.setUpClass();audit=evidence.NativeBreedStartupValuesTests()
  for address,size,digest in [(0x492360,98,'655f578e81fc0953d23df5910ea42fafedf18a50a13dd4922f21c4cb9ea972cc'),(0x458e30,196,'a37e313e2f8519f634888a9dc66cc9d13e23d920b16178380f3bed21f7a303ca'),(0x45a570,974,'d34286bebf99f52727ee252dc4c4c0e16768ba19cd660216cfff9ab2992a5d79')]:self.assertEqual(hashlib.sha256(audit.exe.get_data(address-0x400000,size)).hexdigest(),digest)
  self.assertEqual(struct.unpack('<i',audit.exe.get_data(0x1a9498,4))[0],127)
if __name__=='__main__':unittest.main()

