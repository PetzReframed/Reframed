import hashlib,os,struct,unittest
from tests.petz import test_native_breed_startup_values as evidence

@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR')
class SurfaceCircleEvidence(unittest.TestCase):
 def test_complete_dispatch_fill_and_rotation_bodies(self):
  evidence.NativeBreedStartupValuesTests.setUpClass();audit=evidence.NativeBreedStartupValuesTests()
  for address,size,digest in [(0x466000,2288,'8ee38924116680fbf324eb6cc5b56d609d2df6f516c077caa2ad9de8d4947a70'),(0x465770,68,'c0696e56c9cb96e07ff7a3f7cd6b1c7fd65046461f61fdfb8cc51f8367b20809'),(0x4668f0,34,'402d7f121b30f87f3c1bdc1c66557a6c818a837dea3e60d7eb91fc9939d61b54'),(0x465a70,1409,'7fe0c4a7819ef974297b95cd6ce7d3d23068862e5c6cebf3daab74a408924136'),(0x467500,611,'fb16b7654a1855fa8caecaeb9904281a2672ed87e8cffe48e5a83a2622504d22'),(0x4657c0,680,'4fb4ac850cf4666bc78623e2ac258a7da201ac33325a5d382f1936ada4e2772e'),(0x490760,45,'af648e07eaf612c33d1138c7b1c481ca810979348bcde808fe07389262e28d96')]:
   self.assertEqual(hashlib.sha256(audit.exe.get_data(address-0x400000,size)).hexdigest(),digest)
  self.assertEqual(struct.unpack('<5I',audit.exe.get_data(0x67764,20)),(0x4676df,0x4676c4,0x46772d,0x467712,0x46772d))
  self.assertEqual(struct.unpack('<5I',audit.exe.get_data(0x1aa34c,20)),(0x464250,0x469860,0x4098f0,0x469800,0x45b520))
  self.assertEqual(hashlib.sha256(audit.exe.get_data(0x643d0,501)).hexdigest(),'a004216a1405a051068d8a143e97f2e2db23fbc9fac099b3677df5bd71841031')
  self.assertEqual(hashlib.sha256(audit.exe.get_data(0x67360,414)).hexdigest(),'f605a02cc14583fe71c930df29cdee09bc15f082a1dbab8d320f303b630eaa95')
  self.assertEqual(hashlib.sha256(audit.exe.get_data(0x66920,2388)).hexdigest(),'4828e544119a2c7bce16b3d88aed189bee9f78d2713b967696f9434a1dcf416e')

if __name__=='__main__':unittest.main()


