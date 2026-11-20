import hashlib,os,struct,unittest
from tests.petz import test_native_breed_startup_values as evidence
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR')
class BallzPenEvidence(unittest.TestCase):
 def test_complete_pen_rotation_and_matrix_bodies(self):
  evidence.NativeBreedStartupValuesTests.setUpClass();audit=evidence.NativeBreedStartupValuesTests()
  for address,size,digest in [(0x458740,589,'668fdef56b5b2984877f0577d3dc54e4f90ba1566f74fce4926fd48cd4f756f1'),(0x456420,136,'81464bd6c02ec4a698f2013488e20f0b517808729bc82005879241e91e68bc7b'),(0x458990,60,'a5d6520c09e021e7310e7f1e6a251d4e3eefd4e1a0d291a90fcad39daf5fa7cc'),(0x4589d0,370,'70ef5c6a193072f4d73dbdc6edd6f33cf68a45f6c17ddf6a50a6e3d4271f68ec'),(0x458b50,26,'3498e85187df533324c568bef77809a33d3882f8f03abde300db3052b04bdf5a'),(0x453e30,23,'9217f53918ed95a80764673f70eae531ce2772ed692a4de6550fd4fee88a5b87')]:self.assertEqual(hashlib.sha256(audit.exe.get_data(address-0x400000,size)).hexdigest(),digest)
  self.assertEqual(struct.unpack('<d',audit.exe.get_data(0x1a9490,8))[0],6.283185307179586)
if __name__=='__main__':unittest.main()
