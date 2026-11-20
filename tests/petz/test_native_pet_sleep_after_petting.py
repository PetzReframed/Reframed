import hashlib,os,struct,unittest
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class SleepAfterPettingEvidence(unittest.TestCase):
 def test_can_go_to_sleep_after_petting_4d6330(self):
  from tests.petz.test_native_breed_startup_values import NativeBreedStartupValuesTests
  NativeBreedStartupValuesTests.setUpClass();p=NativeBreedStartupValuesTests.exe
  read=lambda a,n:p.get_data(a-0x400000,n)
  self.assertEqual(hashlib.sha256(read(0x4d6330,516)).hexdigest(),'fca03764d64bcd81a9f096ff9d220cb481c7c48ef43a8e0e4383699d8bfec691')
  # +4a74 = 1 and GoalManager +34(-1, 0); GoalToken 51a460(0x56, 0x62, Empty, Empty, 1, 1, 0); GoalManager +10; Pet +5e4; return true.
  self.assertEqual(read(0x4d634e,4),bytes.fromhex('6a006aff'));self.assertEqual(read(0x4d6358,7),bytes.fromhex('c686744a000001'))
  self.assertEqual(read(0x4d6364,6),bytes.fromhex('6a006a016a01'));self.assertEqual(read(0x4d639d,4),bytes.fromhex('6a626a56'))
  self.assertEqual(struct.unpack('<i',read(0x4d63b1,4))[0]+0x4d63b5,0x51a460)
  self.assertEqual(read(0x4d6516,6),bytes.fromhex('ff92e4050000'))
  for table in (0x5b7e28,0x5b88c0,0x5b92d8):self.assertEqual(struct.unpack('<I',read(table+0x5e4,4))[0],0x4d6040)
