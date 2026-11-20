import hashlib, os, struct, unittest
from tests.petz import test_native_breed_startup_values as evidence

@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR')
class CaseSavedPetsEvidence(unittest.TestCase):
 def test_complete_body_row_constructor_reserve_and_canonical_slot(self):
  evidence.NativeBreedStartupValuesTests.setUpClass()
  exe=evidence.NativeBreedStartupValuesTests.exe
  for start,end,digest in [
   (0x4e3d20,0x4e3e16,'d96218f92d442ad4eb3dc67a40bc3b68b7b927cf1065dfd10ec0fd2276c7bb9b'),
   (0x4ca670,0x4ca742,'ae0695848c11f200f15ff8702c6c05c2c2b78a288fc855285649d8fa3d2e723c'),
   (0x4b9460,0x4b94ad,'737a423303cf51a20c55a5a06c92761663e49810ea8dc47f3994a59c6116a7ba')]:
   self.assertEqual(hashlib.sha256(exe.get_data(start-0x400000,end-start)).hexdigest(),digest)
  self.assertEqual(struct.unpack('<I',exe.get_data(0x5ba5c8+0x2e0-0x400000,4))[0],0x4e3d20)
  # Captured destruction count/backing, capacity-before-count reset, live
  # destination backing before each retained Case slot, no native EH frame.
  for address,raw in [(0x4e3d2d,'8b47048b37'),(0x4e3d4b,'8b4708'),(0x4e3d55,'c7470400000000'),(0x4e3db7,'8d99a43d0000'),(0x4e3dbd,'8b2f8b03'),(0x4e3e03,'83c61083c310')]:
   expected=bytes.fromhex(raw)
   self.assertEqual(exe.get_data(address-0x400000,len(expected)),expected)
