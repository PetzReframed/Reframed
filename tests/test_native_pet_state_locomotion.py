import hashlib,os,struct,unittest
from tests import test_native_breed_startup_values as evidence
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR')
class PetStateLocomotionEvidence(unittest.TestCase):
 def test_relative_turn_transition_branch(self):
  evidence.NativeBreedStartupValuesTests.setUpClass();exe=evidence.NativeBreedStartupValuesTests.exe
  self.assertEqual(hashlib.sha256(exe.get_data(0x526688-0x400000,95)).hexdigest(),'48d09da39ec5b361223e82d2537f6c2db8e13e06308d5417e08b653a3c3426d7')
 def test_followup_choice_captures_table_across_breed_getter(self):
  evidence.NativeBreedStartupValuesTests.setUpClass();exe=evidence.NativeBreedStartupValuesTests.exe
  self.assertEqual(hashlib.sha256(exe.get_data(0x526eed-0x400000,82)).hexdigest(),'7ca1ef1ed08857d64e8cdf597e38154abc356ddfd04213f85b91d984a592b3ec')
  for address in (0x526e65,0x526ea5):self.assertEqual(exe.get_data(address-0x400000,6),bytes.fromhex('8b1da8735a00'))
  for address in (0x526fdb,0x527002,0x52705a):self.assertEqual(exe.get_data(address-0x400000,2),bytes.fromhex('ffd3'))
 def test_current_goal_vocalization_branch(self):
  evidence.NativeBreedStartupValuesTests.setUpClass();exe=evidence.NativeBreedStartupValuesTests.exe
  self.assertEqual(hashlib.sha256(exe.get_data(0x525988-0x400000,93)).hexdigest(),'6e6772268ed1b07f3b14e7dbeca65f5c308326fb2ac371c0cd40830e9ff94c36')

 def test_ordinary_choice_body_and_thresholds(self):
  evidence.NativeBreedStartupValuesTests.setUpClass();exe=evidence.NativeBreedStartupValuesTests.exe
  self.assertEqual(hashlib.sha256(exe.get_data(0x525f50-0x400000,1807)).hexdigest(),'8e6aab49f183785e8c21f434fe41ff0bed964300b8b22d5fc75b2c4299ecf595')
  self.assertEqual(struct.unpack('<d',exe.get_data(0x5abc48-0x400000,8))[0],5.0)
  self.assertEqual(exe.get_data(0x4db2b0-0x400000,6).hex(),'b81e000000c3')

 def test_complete_state4_original_body(self):
  evidence.NativeBreedStartupValuesTests.setUpClass();exe=evidence.NativeBreedStartupValuesTests.exe
  self.assertEqual(hashlib.sha256(exe.get_data(1199984,8538)).hexdigest(),'bd0c5c8e967a60b2478a82c939129d7f983229b719a574d5b40c957ab0552976')
  self.assertEqual(exe.get_data(0x1bf174,4),bytes.fromhex('704f5200'))

  self.assertEqual(exe.get_data(0x5bbe20+0x27c-0x400000,4),bytes.fromhex('500b4200'))
  self.assertEqual(hashlib.sha256(exe.get_data(0x17e410,44)).hexdigest(),'9ef5f8e1aceb10752427a2cfbcec96c26d0380f9110eb7413a0f595a043ed0b6')
  self.assertEqual(exe.get_data(0xdb210,6),bytes.fromhex('b80c000000c3'))
  self.assertEqual(exe.get_data(0x5b88c0+0x410-0x400000,4),bytes.fromhex('408b4b00'))

 def test_reached_picture_frame_inherited_speed(self):
  import pefile
  from pathlib import Path
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Resource'/'Toyz'/'Yellow Picture Frame.toy'))
  self.assertEqual(struct.unpack('<I',p.get_data(0x249c+0x27c,4))[0],0x1000177c)
  self.assertEqual(p.get_data(0x177c,6),bytes.fromhex('ff25e8200010'))
  imports={x.address:x.ordinal for lib in p.DIRECTORY_ENTRY_IMPORT for x in lib.imports};self.assertEqual(imports[0x100020e8],4905)
  evidence.NativeBreedStartupValuesTests.setUpClass();exe=evidence.NativeBreedStartupValuesTests.exe
  self.assertEqual(next(x.address for x in exe.DIRECTORY_ENTRY_EXPORT.symbols if x.ordinal==4905),0x20b50)
  self.assertEqual(hashlib.sha256(exe.get_data(0x20b50,7)).hexdigest(),'906bc61c464ecb4df5ee4011ef2e725e0f32da09a84de1d053a790ebde1a2575')
