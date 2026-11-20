import hashlib,os,struct,unittest
from tests.petz import test_native_breed_startup_values as evidence
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR')
class RotatedCircleEvidence(unittest.TestCase):
 def test_complete_body_helpers_and_angle_constants(self):
  evidence.NativeBreedStartupValuesTests.setUpClass();a=evidence.NativeBreedStartupValuesTests()
  for address,size,digest in [(0x4651e0,1410,'939f4f9a6d86b1db98989230149555647b53886eae0fa166f418a56d26bcdc5f'),(0x490760,45,'af648e07eaf612c33d1138c7b1c481ca810979348bcde808fe07389262e28d96'),(0x4672c0,23,'b3891c618a3e135a272104bab0b2aa94f80f6bf28558ff1beacac8e649797a09'),(0x465770,45,'0dcdd4dcaf47d4025cbae6c40064d3d3f407508f0cb94581dee0637da3bd4779')]:self.assertEqual(hashlib.sha256(a.exe.get_data(address-0x400000,size)).hexdigest(),digest)
  for address,value in [(0x5aa340,6.283185307179586),(0x5a7680,.00390625),(0x5a9570,.5),(0x5a9578,0.)]:self.assertEqual(struct.unpack('<d',a.exe.get_data(address-0x400000,8))[0],value)
if __name__=='__main__':unittest.main()
