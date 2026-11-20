import os,unittest,hashlib
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class DoorOpeningEvidence(unittest.TestCase):
 def test_complete_opening_body_and_original_film_names(self):
  from tests.petz.test_native_breed_startup_values import NativeBreedStartupValuesTests
  NativeBreedStartupValuesTests.setUpClass();e=NativeBreedStartupValuesTests.exe
  self.assertEqual(hashlib.sha256(e.get_data(0xe7ce0,0x127)).hexdigest(),'ec6b93bdc7a9c949c45b04f31eb357454a374e102354e0f62bc5650b423474f1')
  for address,name in [(0x64acc0,'OpenForwA'),(0x64acb4,'OpenBackA'),(0x64a6f0,'OpenA'),(0x64acac,'BackA')]:self.assertEqual(e.get_data(address-0x400000,len(name)+1),name.encode('ascii')+bytes([0]))
