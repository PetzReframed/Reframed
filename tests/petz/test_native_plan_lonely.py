import unittest,os,hashlib,struct
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class LonelyPlanEvidence(unittest.TestCase):
 def test_complete_body_switch_descriptor_and_unwind(self):
  from tests.petz.test_native_breed_startup_values import NativeBreedStartupValuesTests
  NativeBreedStartupValuesTests.setUpClass();e=NativeBreedStartupValuesTests.exe
  read=lambda a,n:e.get_data(a-0x400000,n)
  self.assertEqual(hashlib.sha256(read(0x55e5c0,0x4d3)).hexdigest(),'e98b11f51cee8f7db6a1959d8afb7f07e73f93a17c3c99749076ba919561ae91')
  self.assertEqual(struct.unpack('<I',read(0x5bed28+4,4))[0],0x55e5c0)
  self.assertEqual(struct.unpack('<13I',read(0x55ea94,52)),(0x55e6c8,0x55e73a,0x55e73a,0x55e779,0x55e7a3,0x55e7cc,0x55e945,0x55e73a,0x55e981,0x55e73a,0x55e73a,0x55e73a,0x55e9e9))
  self.assertEqual(hashlib.sha256(read(0x5a3a20,26)).hexdigest(),'066fad3fdd84acab94eb3493c349b415ab2557872e03104478ff70046f3fabda')
  self.assertEqual(struct.unpack('<12I',read(0x5e8458,48)),(0x19930520,2,0x5e8478,0,0,0,0,0,0xffffffff,0x5a3a20,0xffffffff,0x5a3a28))
