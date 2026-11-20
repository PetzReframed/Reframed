import os,struct,unittest
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class ThrowSprite1Evidence(unittest.TestCase):
 def test_stalk_attack_phase56_calls_pet_710_throw_sprite1(self):
  from tests.petz.test_native_breed_startup_values import NativeBreedStartupValuesTests
  NativeBreedStartupValuesTests.setUpClass();p=NativeBreedStartupValuesTests.exe
  read=lambda a,n:p.get_data(a-0x400000,n)
  # PlanStalkAttackSprite::Execute 56ac20: push 81; call [edx+710].
  self.assertIn(bytes.fromhex('8b166a518bceff9210070000'),read(0x56ac20,1851))
  # Every Pet table's +710 is PetSprite::ThrowSprite1 4f5650: +4b30=action, +84(0,5), NewState(26).
  for table in (0x5b7e28,0x5b88c0,0x5b92d8):self.assertEqual(struct.unpack('<I',read(table+0x710,4))[0],0x4f5650)
  self.assertEqual(read(0x4f5650,0x1e),bytes.fromhex('8b442404568bf16a056a008b168986304b0000ff92840000006a1a8bcee8'))
