import unittest,os,hashlib
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original modules required')
class InteractionHistoryEvidence(unittest.TestCase):
 def test_timestamp_construction_zeros_rows_before_captured_clock_calls(self):
  from tests.petz.test_native_breed_startup_values import NativeBreedStartupValuesTests
  NativeBreedStartupValuesTests.setUpClass();e=NativeBreedStartupValuesTests().exe
  self.assertEqual(hashlib.sha256(e.get_data(0x4ef960-0x400000,60)).hexdigest(),'9e82cd7823c0719af2c853f546205c8830027123d4a1c04e6545a54ac6720e77')

 def test_complete_body_and_vector_helpers(self):
  from tests.petz.test_native_breed_startup_values import NativeBreedStartupValuesTests
  NativeBreedStartupValuesTests.setUpClass();e=NativeBreedStartupValuesTests().exe
  for address,size,digest in [(5170592, 420, 'd6e841073b865073aaa0c60d3a15c0174801115650b63b8de6d767a6f500c379'), (5175120, 57, 'a17c27263c53efd8e804ce08d3283af4118da12d6f8e2ce1452404374b5a5acf'), (5175280, 180, '4eb25465df4df49419aa246f9645961d394dacba08408785cdd54aa4ea1b49d9'), (5175472, 170, '8901ac168b6a0b82ff6684146c2c21b91df1568f3e9b235b202886340730b020'), (5345664, 3, '1d10894625976bca9d8906f3ecf1e766b94e9219ec3bf1c30e02feea5e18e45a')]:self.assertEqual(hashlib.sha256(e.get_data(address-0x400000,size)).hexdigest(),digest)
