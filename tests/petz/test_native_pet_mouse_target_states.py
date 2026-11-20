import os,unittest,struct
from pathlib import Path
import pefile
# A pet state's virtual calls on a MouseSprite target (EXE table 5b7124): the slots the action
# state (504250/527cd0), StateBlendDock 4fb880, StatePickUpSprite 4fcc20, the catch 4fb5d0, State 20
# 4fc7c0, LeanOnLedge 4fdaa0 and State 26 4fd1d0 (+298 SetVelocity) use, and the bodies tests/petz/native-pet-mouse-target-states.test.mjs runs.
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'requires original game')
class MouseTargetStateEvidence(unittest.TestCase):
 def test_mouse_sprite_target_slots_and_bodies(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));read=lambda a,n:p.get_data(a-0x400000,n)
  slots={0xc:0x4cfdb0,0x10:0x4b2670,0x18c:0x4206c0,0x38:0x4a80a0,0x220:0x4a86e0,0x274:0x4a88f0,0x280:0x420b60,0x288:0x420b80,0x2a8:0x519180,0x298:0x4a89e0}
  self.assertEqual({slot:struct.unpack('<I',read(0x5b7124+slot,4))[0] for slot in slots},slots)
  self.assertEqual(read(0x519180,3).hex(),'c20800') # PlayFoleySound: RET 8, as the pets'
  self.assertEqual(read(0x4cfdb0,3).hex(),'b001c3') # GetIsChrz: true
  self.assertEqual(read(0x4b2670,3).hex(),'32c0c3') # +10: not a pet
  self.assertEqual(read(0x4206c0,12).hex(),'8b4424048b8481c43a0000c2') # GetAdjValue: +3ac4[n]
  self.assertEqual(read(0x420b60,13).hex(),'dd442404dd91d03b0000c20800') # SetSpeed: double at +3bd0
  self.assertEqual(read(0x420b80,13).hex(),'dd442404dd91d83b0000c20800') # SetAngle: double at +3bd8
  # SetUsed 4a88f0: without a UsedA filmstrip it calls +220(0, source), then +2a8(1,-1) at speed 30 or more.
  self.assertEqual(read(0x4a8956,17).hex(),'8b4424088b16506a008bceff9220020000')

 def test_eat_state_needs_food_a_mouse_never_is(self):
  # State 37 is entered only through Pet+680 EatDrinkFromBowl1 4f41c0, which only Plan 24 calls; only
  # GoalEat::Execute 53c5f0 chooses Plan 24, and only when Pet+900 GetIsEatableSizeObject 57e500 holds
  # (target adjective 2 is 5, or 31 with its +260). GoalEat::Filter 53c040 also refuses a supplied target
  # whose adjective 12 is 50 or less. MouseSprite::Init 4cb110 sets adjective 0 (InitAlpoSprite 4a6e00 with
  # type 0) and 1, 8, 9, 10 and 36, so a Mouse keeps the constructor's -1 at adjectives 2, 5 and 12.
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));read=lambda a,n:p.get_data(a-0x400000,n)
  self.assertEqual(read(0x53c797,24).hex(),'8b46148b17508bcfff920009000084c07409c7463c030000') # +900(target), then +3c = 3 (Plan 24)
  self.assertEqual(read(0x57e500,0x42).hex(),'568b7424086a028bce8b06ff908c01000083f80574258b166a028bceff928c01000083f81f750e8b068bceff906002000084c0750633c05ec20400b8010000005ec2')
  self.assertEqual(read(0x53c1ad,19).hex(),'6a0c8bcbff908c01000083f8320f8ee5010000') # +18c(12) <= 50: refused
  self.assertEqual(read(0x4a6e13,11).hex(),'506a008bceff9290010000') # InitAlpoSprite: +190(0, type)
  self.assertEqual(read(0x4cb135,0x21).hex(),'33db578be95368bcbb6300508b75008d4c2420e823deffff508bcdff96f4010000') # Init: +1f4(LoadInfo, 0)
  self.assertEqual(struct.unpack('<I',read(0x5b7124+0x1f4,4))[0],0x4a6e00)

 def test_tug_slots_and_the_alpo_util_classes(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));read=lambda a,n:p.get_data(a-0x400000,n)
  slot=lambda t,s:struct.unpack('<I',read(t+s,4))[0]
  self.assertEqual(slot(0x5b7124,0x224),0x4a88b0) # AttachedToGrabbing, State 59 with the cursor
  # CursorSprite, Banner, adoption Door, footprints, Heart and Lair hold Sprite_Util's bodies at the slots
  # the action state calls (+2a8 PlayFoleySound 4a8ce0 asks only +2ac and +18c).
  slots=(0x18c,0x2ac,0x274,0x2a8,0x220,0x280,0x288)
  util=[slot(0x5bbe20,s) for s in slots];self.assertEqual(util,[0x4206c0,0x4a9320,0x4a88f0,0x4a8ce0,0x4a86e0,0x420b60,0x420b80])
  for table in (0x5b64c8,0x5b60a0,0x5bad18,0x5bb078,0x5bb3d8,0x5b0ac0):self.assertEqual([slot(table,s) for s in slots],util,hex(table))

if __name__=='__main__':unittest.main()
