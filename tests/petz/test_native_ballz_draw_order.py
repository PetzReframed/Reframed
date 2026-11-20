import hashlib,os,struct,unittest
from tests.petz import test_native_breed_startup_values as evidence
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR')
class DrawOrderEvidence(unittest.TestCase):
 def test_whole_sort_and_rounding_bodies_and_constants(self):
  evidence.NativeBreedStartupValuesTests.setUpClass();audit=evidence.NativeBreedStartupValuesTests()
  for address,size,digest in [(0x458310,1033,'450669bf1760d56ee0e6bdf802195215c1e391f627b9e56d20a6438dd528637a'),(0x45b320,117,'e9b26e128774a862f1025876c8038d5460785ffe1b145bc30b0f825ff4bb2f34')]:self.assertEqual(hashlib.sha256(audit.exe.get_data(address-0x400000,size)).hexdigest(),digest)
  for address,value in [(0x5a9580,2.2),(0x5a9588,.02),(0x5a9570,.5),(0x5a9578,0)]:self.assertEqual(struct.unpack('<d',audit.exe.get_data(address-0x400000,8))[0],value)
if __name__=='__main__':unittest.main()
