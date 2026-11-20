import hashlib,os,struct,unittest
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class CatchToyEvidence(unittest.TestCase):
 def test_custom_locomotion_children_of_528f60(self):
  from tests.petz.test_native_breed_startup_values import NativeBreedStartupValuesTests
  NativeBreedStartupValuesTests.setUpClass();p=NativeBreedStartupValuesTests.exe
  read=lambda a,n:p.get_data(a-0x400000,n)
  for table in (0x5b7e28,0x5b88c0,0x5b92d8):
   self.assertEqual([struct.unpack('<I',read(table+s,4))[0] for s in (0x550,0x554,0x558,0x560)],[0x528f60,0x529150,0x5291c0,0x529800])
  # ComputeCatchToyStuff, GetNumFramesInJumpOrSkid (with its 52918c table) and GetMyLocomoteFuturePt.
  self.assertEqual(hashlib.sha256(read(0x5291c0,731)).hexdigest(),'10f64b0b5f78818f456730f6d4958b7ab658c782718b4414fdbff5106558b665')
  self.assertEqual(hashlib.sha256(read(0x529150,59)).hexdigest(),'39235cb5f32dc43ced8e2bd982f38f135033f4f76d70670e9757b5b24c839e2f')
  self.assertEqual(hashlib.sha256(read(0x529800,64)).hexdigest(),'623aab087205d6160a1542d96fef5a9e86825d0f2ab25c82db6f7b31fe107c8f')
  self.assertEqual(struct.unpack('<13I',read(0x52918c,52)),(0x52917b,)+(0x529183,)+(0x529163,)+(0x529183,)*7+(0x529173,0x529163,0x52916b))
  # Rounding constants 0.0 and 0.5, ftol 594300, PickFrom2 490a00 and NormalizeAngleFunc 490760.
  self.assertEqual(struct.unpack('<2d',read(0x5a9570,16)),(0.5,0.0))
  self.assertEqual(read(0x529232,5),bytes.fromhex('e8c9b00600'))
  self.assertEqual(read(0x490a00,0x26),bytes.fromhex('ff15a8735a00c1f802250100008079054883c8fe4083e8007407488b44240874048b442404c3'))
