import hashlib,os,unittest
from tests.petz import test_native_breed_startup_values as evidence
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR')
class PetCandidateEvidence(unittest.TestCase):
 def test_complete_variant_append_and_constructor(self):
  evidence.NativeBreedStartupValuesTests.setUpClass();exe=evidence.NativeBreedStartupValuesTests.exe
  for a,n,h in [(0x4b9780,485,'f5922633c1f3a75cfd58cd7bb5842b98f851234edc6ea9ba07a149f28c8474a3'),(0x4b9cb0,77,'b2db212a86ace0e37eb2769ae096eedbe5bc8a390b33d0e7a9cc88882bcd2b85'),(0x4b9330,296,'6d014545c8561a51b1f89c9e33766c5281f08bc85ecbf04b693b24e76ee64fc7'),(0x4b9d00,266,'bf6238945cf6410bf097b46f9961bb9dde9790a176639cf6aebd9f2c8ef63da9')]:self.assertEqual(hashlib.sha256(exe.get_data(a-0x400000,n)).hexdigest(),h)
  self.assertEqual(exe.get_data(0x1b6400,16),exe.get_data(0x1b57ec,16))
