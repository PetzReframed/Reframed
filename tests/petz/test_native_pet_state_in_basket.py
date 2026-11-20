import os,unittest,struct,hashlib
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class InBasketStateEvidence(unittest.TestCase):
 def test_complete_bodies_and_descriptors(self):
  from tests.petz.test_native_breed_startup_values import NativeBreedStartupValuesTests as T
  T.setUpClass();r=lambda a,n:T.exe.get_data(a-0x400000,n)
  for a,n,h in [(0x4f87e0,0x360,'d3a9f18e771006bf267ba496cbe5c838cd8abb685bfb7344157e51424d611cf1'),(0x4f8be0,0x1d7,'11ad9a55674059cbfde999b7d3a9e243d3790e0f3088382b61a39d84544e2a52'),(0x4f8e60,0x1be,'ed2d8d99090ae83328c086cd0a2a94e25dcaef87d152f5cdb2b0aad4a1c84344')]:self.assertEqual(hashlib.sha256(r(a,n)).hexdigest(),h)
  for table,body in [(0x5bddfc,0x4f87e0),(0x5bde0c,0x4f8be0),(0x5bde1c,0x4f8e60)]:self.assertEqual(struct.unpack('<I',r(table+4,4))[0],body)
  self.assertEqual(r(0x4f87e0,3),bytes.fromhex('83 ec 30'))
  self.assertEqual(r(0x4f8a05,4),bytes.fromhex('8d 44 24 40'))
  self.assertEqual(r(0x4f8ce5,4),bytes.fromhex('8d 44 24 0c'))
