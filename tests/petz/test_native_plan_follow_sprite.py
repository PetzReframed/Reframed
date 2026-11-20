import unittest,os,hashlib,struct
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class FollowPlanEvidence(unittest.TestCase):
 def test_complete_body_switch_and_descriptor(self):
  from tests.petz.test_native_breed_startup_values import NativeBreedStartupValuesTests
  NativeBreedStartupValuesTests.setUpClass();e=NativeBreedStartupValuesTests.exe
  read=lambda a,n:e.get_data(a-0x400000,n)
  self.assertEqual(hashlib.sha256(read(0x55a3e0,0x2b1)).hexdigest(),'1fbe0281593b3bfb007e548de609b08a127dbadc87d678093ae79d25fa37d4d9')
  self.assertEqual(struct.unpack('<I',read(0x5bea58+4,4))[0],0x55a3e0)
  self.assertEqual(struct.unpack('<7I',read(0x55a694,28)),(0x55a457,0x55a4cf,0x55a4cf,0x55a4cf,0x55a531,0x55a54e,0x55a578))
  # The body has no SEH prologue: target/plan are arguments, saved ID reuses an argument DWORD.
  self.assertEqual(read(0x55a3e0,11).hex(),'8b4424045356bb01000000')
