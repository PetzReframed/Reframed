import hashlib,os,unittest
from tests import test_native_breed_startup_values as evidence
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR')
class PetStateLocomotionEvidence(unittest.TestCase):
 def test_complete_state4_original_body(self):
  evidence.NativeBreedStartupValuesTests.setUpClass();exe=evidence.NativeBreedStartupValuesTests.exe
  self.assertEqual(hashlib.sha256(exe.get_data(1199984,8538)).hexdigest(),'bd0c5c8e967a60b2478a82c939129d7f983229b719a574d5b40c957ab0552976')
  self.assertEqual(exe.get_data(0x1bf174,4),bytes.fromhex('704f5200'))

  self.assertEqual(exe.get_data(0x5bbe20+0x27c-0x400000,4),bytes.fromhex('500b4200'))
  self.assertEqual(hashlib.sha256(exe.get_data(0x17e410,44)).hexdigest(),'9ef5f8e1aceb10752427a2cfbcec96c26d0380f9110eb7413a0f595a043ed0b6')
  self.assertEqual(exe.get_data(0xdb210,6),bytes.fromhex('b80c000000c3'))
  self.assertEqual(exe.get_data(0x5b88c0+0x410-0x400000,4),bytes.fromhex('408b4b00'))
