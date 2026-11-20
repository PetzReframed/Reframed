import hashlib,os,unittest
from tests.petz import test_native_breed_startup_values as evidence

@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR')
class BallzPaintEvidence(unittest.TestCase):
 def test_complete_coordinator_prepare_placement_draw_and_rotation_bodies(self):
  evidence.NativeBreedStartupValuesTests.setUpClass();exe=evidence.NativeBreedStartupValuesTests.exe
  for va,n,digest in [(0x458b70,645,'09c6601fad1b0770491da75fea16ea74f75fd1f84cc499bf87d697980476439a'),(0x474640,648,'ba355685444d18ec26c16242c245dfb0ee78b19f9e629e33e6dad926cc5e2d2f'),(0x4748d0,608,'03c0633203e9a1c97ffb4f588dc271e3b84607d7351ac782519d416bb59d28e7'),(0x474b30,62,'04db1c1c07386a2bdf32d78097b659e575d0970d34eaf7b9ba5fb050333b2272'),(0x458e00,33,'6de6ae1c2317da4b485cce482ecd6a51e9c0d1d59d01656183c0f093b793013e')]:
   self.assertEqual(hashlib.sha256(exe.get_data(va-0x400000,n)).hexdigest(),digest)
