import hashlib,os,struct,unittest
from tests.petz import test_native_breed_startup_values as evidence
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR')
class AreaSavedPetsEvidence(unittest.TestCase):
 def test_complete_snapshot_count_and_predicate_vector_bodies(self):
  evidence.NativeBreedStartupValuesTests.setUpClass();exe=evidence.NativeBreedStartupValuesTests.exe
  for address,size,digest in [(4912624, 544, 'a840a4ed3380e14805560393f32c4f1c300c66f00cc476cdedc892fc635fbf1c'), (4985808, 509, '35ef2e244a2d9f3e345f87800927c4a30ef5e1e5a524da8fb535037530beea8f'), (5021904, 67, '979c747a21d394bd8408790eafa427073d0484435ae9185b22790fd7495e5f62')]:
   self.assertEqual(hashlib.sha256(exe.get_data(address-0x400000,size)).hexdigest(),digest)
  self.assertEqual(struct.unpack('<I',exe.get_data(0x5b590c+0x80-0x400000,4))[0],0x4af5f0)
