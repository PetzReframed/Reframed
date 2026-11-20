import os,re,struct,unittest
from pathlib import Path
import pefile
ROOT=Path(__file__).resolve().parents[2]
# Cats eat mice (port addition, off by default; web/petz/native-cat-mouse-food.js): the original bytes its three
# hooks stand on, the original path it reuses (GoalEat's cat acquisition, Plan 92's eat-goal finish, the
# Mouse's home routine) and the trait reads its rule is modelled on.
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'requires original game')
class CatMouseFoodEvidence(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));cls.read=staticmethod(lambda a,n:p.get_data(a-0x400000,n).hex())
  cls.slot=staticmethod(lambda table,slot:struct.unpack('<I',p.get_data(table+slot-0x400000,4))[0])

 def test_eat_filter_refuses_low_food_value_and_execute_sends_a_cat_to_stalk(self):
  # B1. GoalEat::Filter 53c040: supplied target +18c(12) <= 50 is refused (the Mouse keeps -1 there).
  self.assertEqual(self.read(0x53c1ad,19),'6a0c8bcbff908c01000083f8320f8ee5010000')
  # GoalEat::Execute 53c5f0, food not yet held: the pet's own +18c(1) (species) picks Plan 0x5c (92, stalk and
  # attack) for 0, a cat, and 0x40 (64, pick up) otherwise: neg/sbb/and 0xe4/add 0x5c.
  self.assertEqual(self.read(0x53c830,0x22),'8b07538bcfff908c010000f7d81bc0c746680000000024e4895e6c83c05c5f894644')

 def test_plan_92_ends_after_the_catch_when_the_goal_is_eat(self):
  # Plan 92 (56ac20), after the catch: current goal id 0x17 (23, eat) and rand2 % 100 < 80 jump to phase 0x18.
  self.assertEqual(self.read(0x56ae66,0x20),'8b48048b1da8735a0083f917752affd3c1f80299b964000000f7f983fa507d18')
  self.assertEqual(self.read(0x56ae86,0x0e),'8b8e503d00006a18578b11ff5268')

 def test_event_ingested_deletes_the_eaten_sprite_and_the_mouse_has_a_home_routine(self):
  # B3. EventIngested 501f50: +3a0(-1, 666) on the pet, then the eaten sprite's +6c(1).
  self.assertEqual(self.read(0x501f50,0x20),'8b01689a0200006affff90a00300008b4c24046a018b49148b11ff526cc20800')
  # MouseSprite (5b7124): +6c is AlpoSprite::SetShouldIBeDeleted 4a85e0, +468 ResetMouse 4cc3a0, +1c true.
  self.assertEqual([self.slot(0x5b7124,s) for s in (0x6c,0x468,0x1c)],[0x4a85e0,0x4cc3a0,0x4cfdb0])
  # ResetMouse: +84(2,5), +bc, +b4(0), +dc(0,0,0,2500,0), three aim targets to 0, into the current Area
  # (4cdec0 on 66a810 with -1), then the outer state machine's +20(1): in its hole.
  self.assertEqual(self.read(0x4cc3a0,0x7f),'568bf16a056a028b06ff90840000008b168bceff92bc0000008b066a008bceff90b40000008b166a0068c40900006a006a006a008bceff92dc0000006a008d8e08040000e8f7d7f9ff6a008d8ec0040000e8ead7f9ff6a008d8e78050000e8ddd7f9ff6aff56b910a86600e8b01a00008b8e483d00006a018b01ff50205ec3')
  # IsSpriteInStrongContainer 4b5c00: for a Mouse (+1c), true exactly when its embedded state (+3d00, +8) is 1.
  self.assertEqual(self.read(0x4b5c66,0x22),'8b068bceff501c84c074288b96003d00008d8e003d0000ff5208485ef7d81bc05d40')

 def test_a_mouse_answers_no_to_is_cat_and_is_dog(self):
  # MouseSprite 5b7124 +14 (IsCat) and +18 (IsDog) are 4b2670 (xor al,al; ret), as for the Cursor 5b64c8: a pet that
  # knows a Mouse is asked its peer goals about it (5386b0 tests the peer's +14), which
  # web/petz/native-goal-candidate-filters.js answers 0.
  self.assertEqual([self.slot(t,s) for t in (0x5b7124,0x5b64c8) for s in (0x14,0x18)],[0x4b2670]*4)
  self.assertEqual(self.read(0x4b2670,3),'32c0c3')
  source=(ROOT/'web/petz/native-goal-candidate-filters.js').read_text(encoding='utf-8')
  self.assertEqual(source.count('if(table===NATIVE_MOUSE_SPRITE_TABLES.root&&(slot===0x14||slot===0x18))return 0;'),1)

 def test_stalk_goal_scores_low_playfulness_and_high_liveliness(self):
  # GoalStalkAttackSprite::Filter 54d590: MatchAttitude 530a80 of DataValue(0, 150) with trait 1 (Playfulness),
  # then of DataValue(100, 150) with trait 0 (Liveliness).
  self.assertEqual(self.read(0x54db4f,0x2f),'68960000006a008d4c2450e89105f7ff8b166a01508bcec784249800000009000000ff92ec0200008bc8e8022ffeff')
  self.assertEqual(self.read(0x54db93,0x2f),'68960000006a648d4c2470e84d05f7ff6a00508b068bcec78424980000000a000000ff90ec0200008bc8e8be2efeff')

 def test_lure_mouse_is_for_the_cat_species_with_intelligence_above_98(self):
  # GoalLureMouse::Filter 5425c0: +18c(1) must be 0 (sete al; cmp al, bl with ebx 0; je refuses), so a dog
  # (species 1) is refused; then IsCat (+14) or IsDog (+18), which refuses the Bunny; then
  # GetTraitValue2 +414(pet, 10) <= 0x62 (98) is refused. The rule's Liveliness test is this same read.
  self.assertEqual(self.read(0x54266b,0x1a),'8b45006a018bcdff908c01000085c00f94c03ac30f8432020000')
  self.assertEqual(self.read(0x5426f2,0x33),'8b45008bcdff501484c075108b55008bcdff521884c00f84a90100008b45006a0a558bcdff901404000083f8620f8e92010000')

class CatMouseFoodSource(unittest.TestCase):
 def test_the_rule_reads_the_flag_first_and_the_three_hooks_use_it(self):
  module=(ROOT/'web'/'petz' / 'native-cat-mouse-food.js').read_text(encoding='utf-8')
  self.assertRegex(module,r'function isMouseFoodFor\(cat,sprite\)\{\s*if\(world\.nativeCatsEatMice!==true\)return false;')
  self.assertIn('export const NATIVE_CAT_MOUSE_LIVELINESS=90;',module)
  hooks={'native-goal-eat-filter.js':"if(child(target,0x18c,12)<=50&&!mouseFood(actor,target))return finish(0);",
         'native-pet-food-preference.js':"if(known(table)&&slot===0x4dc)return mouseFood(actor,args[0])?true:",
         'native-pet-event-dispatch.js':"if(world.takeNativeEatenMouseHome===undefined?createNativeCatMouseFood(world).eaten(target):low(call('takeNativeEatenMouseHome',target)))return;"}
  for name,text in hooks.items():
   source=(ROOT/'web'/('shared' if (ROOT/'web'/'shared'/name).is_file() else 'petz')/name).read_text(encoding='utf-8')
   self.assertEqual(source.count(text),1,name);self.assertEqual(source.count("from './native-cat-mouse-food.js';"),1,name)
  # No other game module asks the rule: the Mouse's adjectives, the food search and the goal registry are untouched.
  users=sorted(p.name for p in (ROOT/'web').rglob('*.js') if "from './native-cat-mouse-food.js'" in p.read_text(encoding='utf-8',errors='replace'))
  self.assertEqual(users,sorted(hooks))
  self.assertIn('"/petz/native-cat-mouse-food.js": ("petz/native-cat-mouse-food.js", "text/javascript; charset=utf-8"),',(ROOT/'server'/'shared'/'server.py').read_text(encoding='utf-8'))

if __name__=='__main__':unittest.main()
