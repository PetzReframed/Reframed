import hashlib,os,unittest
from tests.petz import test_native_breed_startup_values as evidence
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR')
class FilmstripPlaybackEvidence(unittest.TestCase):
 def test_complete_reset_and_named_sequence(self):
  evidence.NativeBreedStartupValuesTests.setUpClass();audit=evidence.NativeBreedStartupValuesTests()
  for address,size,digest in [(0x4353a0,295,'a63544acc1389729398aa00f67642ce5b9e1beb41efadfdc65432a10ae63295f'),(0x435da0,786,'df7b88197c518452ec2f0af6f36954707b75fba1ca444c06f145cc2e30823d71'),(0x435b00,33,'660497716772f093bc5c53902eeba3e38ef08f69abc71903218cd963d42d6215'),(0x4351a0,300,'155e6475d3e06d1395189adefab225c8f1964ff0b814ef7917cb2222e084ff57')]:self.assertEqual(hashlib.sha256(audit.exe.get_data(address-0x400000,size)).hexdigest(),digest)
if __name__=='__main__':unittest.main()
