"""Compare the toys of the Nursery's and the Playroom's first fill, the offer test and the reach it leads to with a
supplied Babyz installation (babyz/toys.md).

Run with `BABYZ_GAME_DIR` set: `python -m unittest tests.babyz.test_installed_toys`. Each case compares the bytes at the
addresses the page cites, so a different build fails instead of passing silently. Nothing is written to the
installation.
"""
from html.parser import HTMLParser
import json
import math
import os
from pathlib import Path, PureWindowsPath
import re
import struct
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

import pefile

from server.petz.assets import PeFile
from server.petz.legacy_filmstrip import decode_legacy_filmstrip
from server.petz.scp import Expression, ScpFile, command_table, motion_frames
from server.petz.textures import indexed_bitmap
from tests.babyz.room_fixture import attic_names, room_records
from tools.babyz.entry_animation import transition_action
from tools.babyz.nursery_browser import (DRUM_SOUNDS, GROUND_SOUNDS, PIANO_SOUNDS, PLASTIC_DROP, PLASTIC_PICKUP,
                                         RATTLE_SOUNDS, STAR_BALL_PICKUP, filmstrip_group, room_grounds,
                                         saved_toy_placements)
from tools.babyz.nursery_inventory import NURSERY_MODULE
from tools.babyz.nursery_preview import ALL_DOLLS, DOLLS, centering_offset, named_frame
from tools.babyz.restored_toys import RESTORED_DOLLS
from tools.babyz.program import script_source
from tools.babyz.room_browser import write_room_page
from tools.babyz.room_inventory import coff_symbols, host_table, sound_paths
from tools.babyz.room_preview import ROOMS, room_module, toy_layer
from tools.petz.assets.kinds.surface_maps import decode as decode_surface_map

GAME_DIR = os.environ.get("BABYZ_GAME_DIR")
IMAGE_BASE = 0x400000
# Babyz.exe code by virtual address.
EXE_CODE = (
    # BabySprite::HandleMiscEnvironment leaves an asleep baby alone (AreWeAsleep, slot +0x418) ...
    (0x556540, "ff901804000025ff00000085c00f85790b0000"),
    # ... tests an offered sprite once the shell counter at 0x67c is 14 past the offer's time at 0x5434 ...
    (0x5566a1, "2b823454000083f80e0f8ccc070000"),
    # ... outside a custom listening context (slot +0x7b4) and in front of the baby's face (slot +0x998) ...
    (0x5566be, "ff92b407000025ff00000085c00f85ab070000"),
    (0x5566e3, "ff929809000025ff00000085c00f8486070000"),
    # ... while the active goal (goal manager slot +0xc) is not goal 26 and its priority, at 0x38, is below 99.
    (0x556710, "ff520c8378041a0f845f070000"), (0x556737, "ff520c837838630f8d38070000"),
    # The tests that can leave the offer as it is: AreWeAbleToGrasp (slot +0x62c), GetCurrentGoalOf (goal manager slot
    # +0x8) for goal 7 at priority 98 or more, an edible adjective, 12, above 0, a toy type, adjective 2, of 50 or 35,
    # a sprite whose slot +0x350 answers, an active goal 21, a crying stage at 0x5490 with the sprite's word concept
    # (slot +0x240) tested by IsThisWhatIAmCryingAbout (slot +0x5e8) and IsThisSpriteComforting (slot +0x9d0), and an
    # active goal 39 or percentChance(75) (slot +0x394) with IsThisWhatICurrentlyWant (slot +0x60c).
    (0x556752, "ff922c0600008845c46aff6a626a006a006a078d45dc508b8d14fdffff8b89fc4500008b9514fdffff8b82fc4500008b10ff"
               "520833c0837ddc000f95c08845d48b8d14fdffff8b91305400008995b4fdffff83bdb4fdffff0074518b85b0fdffff89850c"
               "fdffff8b8d14fdffff8b913054000089950cfdffff6a0c8b850cfdffff8b108b8d0cfdffffff923802000033c985c00f9fc1"
               "81e1ff00000085c9740cc78508fdffff01000000eb0ac78508fdffff000000008a9508fdffff8855c88b8514fdffff8b8830"
               "540000898dacfdffff83bdacfdffff000f84e20000008b95a8fdffff899504fdffff8b8514fdffff8b8830540000898d04fd"
               "ffff6a028b9504fdffff8b028b8d04fdffffff903802000083f8320f84800000008b8da4fdffff898d00fdffff8b9514fdff"
               "ff8b8230540000898500fdffff6a028b8d00fdffff8b118b8d00fdffffff923802000083f82374478b85a0fdffff8985fcfc"
               "ffff8b8d14fdffff8b91305400008995fcfcffff8b85fcfcffff8b108b8dfcfcffffff925003000025ff00000085c0750cc7"
               "85f8fcffff00000000eb0ac785f8fcffff010000008b85f8fcffff25ff00000085c0740cc785f4fcffff01000000eb0ac785"
               "f4fcffff000000008a8df4fcffff884dd08b9514fdffff8b8afc4500008b8514fdffff8b90fc4500008b02ff500c33c98378"
               "04150f94c1884dc08b9514fdffff83ba90540000ff0f84920000008b859cfdffff8985f0fcffff8b8d14fdffff8b91305400"
               "008995f0fcffff8b85f0fcffff8b108b8df0fcffffff9240020000508b8514fdffff8b108b8d14fdffffff92e805000025ff"
               "00000085c075428b8514fdffff8b8830540000898d98fdffff8b9598fdffff528b8514fdffff8b108b8d14fdffffff92d009"
               "000025ff00000085c0750cc785ecfcffff01000000eb0ac785ecfcffff000000008a85ecfcffff8845d88b8d14fdffff8b89"
               "fc4500008b9514fdffff8b82fc4500008b10ff520c83780427741f6a4b8b8514fdffff8b108b8d14fdffffff929403000025"
               "ff00000085c0745c8b8594fdffff8985e8fcffff8b8d14fdffff8b91305400008995e8fcffff8b85e8fcffff8b108b8de8fc"
               "ffffff9240020000508b8514fdffff8b108b8d14fdffffff920c06000025ff000000"),
    # The tests together: no grasp, an edible sprite with the eat goal or at a 75 percent chance, a spoon or bottle,
    # goal 21, the crying test or the want test leaves the offer as it is.
    (0x556ab7, "8b4dc481e1ff00000085c90f84840000008b55d481e2ff00000085d2740c8b45c825ff00000085c0756b8b4dc881e1ff000000"
               "85c9741f6a4b8b9514fdffff8b028b8d14fdffffff909403000025ff00000085c0753f8b4dd081e1ff00000085c975328b55c081"
               "e2ff00000085d275258b45d825ff00000085c075198b4dbc81e1ff00000085c9750cc785e0fcffff00000000"),
    # Otherwise a size, adjective 8, of 100 picks goal 23 less a flag that stays clear: adjective 34 is read and its
    # value dropped. Any other size picks goal 26. DeleteAllGoalsBeyondIndex (slot +0x34) clears the goals first.
    (0x556b8d, "6a088b8ddcfcffff8b118b8ddcfcffffff923802000033c983f8640f94c1884db8c645b4008b958cfdffff8995d8fcffff8b85"
               "14fdffff8b8830540000898dd8fcffff6a228b95d8fcffff8b028b8dd8fcffffff90380200006a006aff8b8d14fdffff8b89fc45"
               "00008b9514fdffff8b82fc4500008b10ff52348b45b825ff00000085c074188b4db481e1ff000000f7d91bc983c117898dd4fc"
               "ffffeb0ac785d4fcffff1a000000"),
    # GoalToken(goal, 99) and AddGoal (goal manager slot +0x10), after which the offer's time is cleared. A sprite
    # first offered keeps the shell counter as that time.
    (0x556c90, "6a638b85d4fcffff50"), (0x556ce5, "ff5210"), (0x556e6d, "c7813454000000000000"),
    (0x556fa5, "8b917c060000899034540000"),
    # RunClicks sets the cursor as the holder (slot +0x290). A normal toy taken from elsewhere
    # goes to the current Area through MoveAlpoToHere. Its host at +0x43f0 is not the cursor.
    (0x640643, "a1a0717c00508b8d18ffffff81e9503b00008b9518ffffff8b82b0c4ffffff9090020000"),
    (0x6406b2, "8b82f0430000"), (0x6406cd, "6a0068d0b877006848b777006a008b458850"),
    (0x6406f9, "8b0d20747c00894d808b9508ffffff3b5580743d"),
    (0x640727, "ff923802000083f8ff75186aff8b8518ffffff2d503b000050b910747c00e82933fbff"),
    (0x5f3c06, "8b55a08b42108945b48b4d0c518b5508528b4db4e87d2affff"),
    # IsSpriteInContainer1 checks the host for AlpoSprite. An Area fails this cast so
    # the unrooted offer reaches goal 23's phase 1. A hit sets the velocity before SetUsed.
    (0x5d6571, "8b88f0430000"), (0x5d658c, "6a0068a8b777006848b777006a008b4df451e83bea0d00"),
    (0x5d65b2, "837de400745e"), (0x5d661e, "ff923403000025ff00000085c07509c745d800000000eb07"),
    (0x54af1c, "ff906004000025ff00000085c07532"), (0x54af89, "8b450cc7403c01000000eb65"),
    (0x55fc50, "ff9274030000"), (0x55fc80, "ff9254030000"),
    # In an Area, SetUsed without UsedA clears the holder.
    (0x6430b4, "741d8b5508526a008b45d88b108b4dd8ff9290020000"),
    # IsSpriteInFrontOfMyFace measures from universal ball 1 and needs a facing within 100 units, a distance of at most
    # 200 and an angle to the sprite within 40 units of the facing.
    (0x58dbcc, "6a018b45a48b108b4da4ff9254010000"), (0x58dceb, "ff907c040000"),
    (0x58dd51, "837d94647e0432c0eb6d817de4c8000000"), (0x58dd74, "ff90a8030000"), (0x58ddbd, "837ddc280f9cc0"),
    # BabyGoalReactToCursorHeldSprite::Execute: a new goal ends when processing resumes (byte 0x15c) and takes plan 29.
    (0x54c13e, "c6805c010000018b4d0cc6815d010000008b550cc6825f010000018b450cc740441d000000"),
    # After the plan, goal 21 for a sprite of type 6 and goal 23 otherwise, each at priority 98.
    (0x54c1c4, "ff903802000033c983f8060f94c1"), (0x54c235, "6a626a15"), (0x54c39b, "6a626a17"),
    # BabyPlanReachOutForCursorHeldSprite::Execute starts the reach (slot +0x818) and fails 10 seconds into the plan, or
    # beyond a distance of 400 (slot +0x41c) for a sprite whose adjective 35 is not positive.
    (0x573529, "ff9218080000"), (0x573796, "837a3c0a7f5a"), (0x5737b7, "ff921c0400003d900100007e4e"),
    (0x5737c4, "8b85e8feffff898580feffff8b4d0c8b5114899580feffff6a238b8580feffff8b108b8d80feffffff923802000085c07f1c"
               "8b45ec8b88fc4500008b55ec8b82fc4500008b10ff5258"),
    # While the reach runs, a sprite that neither the hand (g_CursorSprite) nor the baby holds (slot +0x444) fails the
    # plan, unless its adjective 35 is positive.
    (0x573b4f, "ff90440400003b05a0717c00"), (0x573b78, "ff92440400003b45ec"),
    (0x573b9b, "6a238b8568feffff8b108b8d68feffffff923802000085c07f198b45ec8b88fc4500008b55ec8b82fc4500008b10ff5258"),
    # ReachOutForCursorHeldSprite1 keeps the sprite at 0x5400 + 0xc, resets the stack with (0, 5) and enters state 40.
    (0x52cfa8, "0500540000"), (0x52d056, "6a056a008b4df48b118b4df4ff9298000000"), (0x52d068, "6a288b4df4e8"),
    # BabyStateReachOutForCursorHeldSprite: GetNearestActionForCorePose(0), 433 in a chair, 1 at a 25 percent chance ...
    (0x55de93, "6a008b45e48b108b4de4ff92940900008945e0837de8007409c745e0b1010000eb29ff152c846c00c1f80299b964000000f7f9"
               "33c083fa190f9cc025ff00000085c07407c745e001000000"),
    # ... then 1 for concept 96 with no interactor, or for the active goal 21 with one ...
    (0x55df08, "83b9cc740000607507c745e001000000eb24"), (0x55df2e, "ff500c837804157507c745e001000000"),
    # ... and for 3, 2, 433 and any other the reach action at 0x5420, the reach state at 0x7624, the grab action at 0x7628
    # and the end state at 0x762c.
    (0x55df3e, "8b4de0898d24feffff83bd24feffff02745383bd24feffff03741181bd24feffffb10100007474e9a50000008b55e4c782205400"
               "006e0100008b45e4c780247600001c0000008b4de4c78128760000700100008b55e4c7822c76000007000000e9a00000008b45e4"
               "c78020540000740100008b4de4c781247600001e0000008b55e4c78228760000760100008b45e4c7802c76000023000000eb6a"
               "8b4de4c78120540000cc0100008b55e4c782247600002e0000008b45e4c78028760000ce0100008b4de4c7812c7600002c0000"
               "00eb348b55e4c782205400000c0100008b45e4c78024760000160000008b4de4c78128760000190100008b55e4c7822c760000"
               "09000000"),
    # In the reach state (script state 0x36c4 equal to 0x7624) it counts updates at 0x761c, and from the sixth tests
    # the point of ball MapFromUBall(7) (slot +0x154, GetBallPoint slot +0x16c) against the sprite's draw rectangle.
    (0x55e793, "8b4de48b91c43600008955d88b45e48b4dd83b88247600000f85000600008b55e48b821c76000083c0018b4de489811c760000"
               "8b55e483ba1c760000050f8edb050000"),
    (0x55e7d6, "837dc0000f84d10500006a078b45e48b108b4de4ff9254010000508d8518ffffff508b4de48b118b4de4ff926c0100008985"
               "74feffff8b45c08b108b4dc0ff5238898578feffff"),
    (0x55e81d, "8b8574feffff8b8d78feffff8b103b117c478b8574feffff8b8d78feffff8b103b51087d348b8574feffff8b8d78feffff8b50"
               "043b51047c208b8574feffff8b8d78feffff8b50043b510c7d0c"),
    # ShouldWeFumbleGrasp (slot +0x630): a fumble attaches the sprite at MapFromUBall(20) (AttachSprite, slot +0x49c)
    # and lets it go with DetachSprites(-1, 666) (slot +0x4a8). A grasp attaches it, resets the stack with (2, 5) and
    # pushes the grab action (slot +0x8e8).
    (0x55e8a6, "ff903006000025ff00000085c0744d6a006a016a006aff6a006a016a148b4de48b118b4de4ff9254010000508b45c0508b4de4"
               "8b118b4de4ff929c040000689a0200006aff8b45e48b108b4de4ff92a8040000c6458801e9300300006a006a016a006aff6a00"
               "6a016a148b45e48b108b4de4ff9254010000508b45c0508b4de48b118b4de4ff929c0400006a056a028b45e48b108b4de4ff92"
               "980000008b45e48b4de48b91287600008990205400008b45e48b8820540000518b55e48b028b4de4ff90e8080000"),
    # Either way the hand lets go of what it holds: AlpoSprite::s_UserGrab, at 0x7c8574, becomes empty.
    (0x55ecac, "c78564feffff000000008b8d64feffff3b0d74857c00"), (0x55ed30, "891574857c00"),
    # A vocalization (slot +0x5b8), then a fumble sets the plan step's status to 4 (goal manager slot +0x5c) ...
    (0x55ed75, "6a016a088b4de48b118b4de4ff92b80500008b458825ff00000085c0741e6a048b4de48b89fc4500008b55e48b82fc450000"
               "8b10ff525c"),
    # ... and returns without the state's pop below, which a grasp goes on to.
    (0x55edac, "e90f050000"),
    # The state's entry and its updates, all but its exit (the third argument), go straight to the pop while the reach
    # has not begun (flag 0x7568 clear). PopScript (slot +0x578) answering true ends the update.
    (0x55e1c5, "8b551081e2ff00000085d20f84ca000000"), (0x55e2a0, "8b45e433c98a886875000085c90f84fe0a0000"),
    (0x55edb1, "8d45ec508b4de48b118b4de4ff927805000025ff00000085c07405e9ef040000"),
    # After the pop, cue 7 (IsCued, 0x4d4774) or a script state equal to the reach state at 0x7624 sets the flag.
    (0x55eff5, "6a078b4de4e87557f7ff25ff00000085c0752f8b4de433d28a910c76000085d2755f8b45e48b88c4360000898d38feffff"
               "8b55e48b8538feffff3b8224760000753f8b4de4c68168750000018b55e4c6820c76000001"),
    # A completed action, bit 0 of PopScript's argument, ...
    (0x55f0ec, "8b55ec83e20185d20f84a5000000"),
    # ... in the end state sets the plan step's status to 3.
    (0x55f112, "3b822c760000751e6a038b4de48b89fc4500008b55e48b82fc4500008b10ff525c"),
    # Short of the end state the reach action at 0x5420 is pushed again (PushScript, slot +0x8e8), the vocalization at
    # 0x7620 that the next pop plays is set at a 30 percent chance, and the state pops once more.
    (0x55f138, "8b45e48b8820540000518b55e48b028b4de4ff90e8080000ff152c846c00c1f80299b964000000f7f933c083fa1e0f9cc0"
               "25ff00000085c0740d8b4de4c78120760000000000008d55ec528b45e48b108b4de4ff927805000025ff00000085c07405"
               "e921010000"),
    # ScriptSprite::PopScript sets the script state at 0x36c4 to the start state, at +8, of an action it begins, and to
    # the end state, at +0xc, of the last one once the queue is empty.
    (0x4dd9a5, "8b4808898ac4360000"), (0x4ddc5c, "8b480c898ac4360000"),
    # BabySprite::PopScript answers true without a pop when the baby's field 0x46c4 holds the shell counter at
    # 0x67c, which a pop that leaves bit 0 of its result clear stores there: one pop per update, unless that pop
    # found the queue empty.
    (0x588a54, "8b45fc8b0d58487c008b90c44600003b917c0600007507b001e9c4000000"),
    (0x588b12, "8b45088b0883e10185c97402eb148b55fca158487c008b887c060000898ac4460000"),
    # GoalManager::SetPlanStepStatus and PlanFailure run UpdateGoals (slot +0x14) at once.
    (0x5ac30d, "8b51148b4d08894c02748b55fc8b028b4dfcff5014"), (0x5ac3e3, "c7440234040000008b45fc8b108b4dfcff5214"),
    # BabySprite::RunUpdate runs HandleMiscEnvironment (slot +0x688) on the baby, 0x3b50 before the part it is called
    # on, then UpdateGoals (goal manager slot +0x14) and the state machine's UpdateState (slot +0x10).
    (0x588086, "81e9503b00008b851cfbffff8b90b0c4ffffff9288060000"),
    (0x588193, "8b88ac0a00008b951cfbffff8b82ac0a00008b10ff52148b851cfbffff8b88a40a00008b951cfbffff8b82a40a00008b10"
               "ff52108b8d1cfbffff81c1600a00008b851cfbffff8b90600a0000ff5210"),
    # GoalManager::UpdateGoals draws a goal (GenerateNewGoal, baby slot +0x3d8) while the first goal slot is empty ...
    (0x5ab21b, "837c1104ff75168b55d88b4a108b45d88b50108b02ff90d8030000"),
    # ... and for a first goal of status 5 deletes it (slot +0x24), offers a pause goal (MaybeAddPauseGoal, baby slot
    # +0x3dc) and updates the goals again (slot +0x14).
    (0x5ab503, "837c0234057562"),
    (0x5ab534, "6a016a008b55d88b028b4dd8ff50248b4df4518b55f8528b45d88b48108b55d88b42108b10ff92dc0300008b45d88b108b4dd8"
               "ff5214"),
    # MaybeAddPauseGoal adds none while no goal is active (GetActiveGoal, slot +0x928).
    (0x555a3f, "ff902809000085c00f8497070000"), (0x5561e4, "32c0"),
    # BabyGoalReactToCursorHeldSprite::Execute gives its goal status 5 when its plan's status is 4.
    (0x54c129, "83bde4fcffff040f849c040000"), (0x54c5d2, "8b4d0cc7413405000000"),
    # DetachSprites calls SetGrabbing(0, baby) (slot +0x290) and SetSpeed(0) (slot +0x35c) on a toy (GetIsToyz, slot
    # +0x30). A first argument of -1 skips the speed it would give and the angle, which a second argument of 666 draws
    # at random (SetAngle, slot +0x364). The toy then goes to Oberon::MoveAlpoToHere(toy, -1) on g_Oberon, 0x7c7410.
    (0x5d8204, "ff523025ff00000085c074288b4580506a008b4df08b118b4df0ff92900200006a006a008b45f08b108b4df0ff925c030000"),
    (0x5d8238, "837d08ff0f84a5000000"),
    (0x5d8295, "817d0c9a0200007524ff152c846c00c1f80225ff0000807907480d00ffffff402d8000000089857cffffffeb098b450c89857c"
               "ffffffdb857cffffff83ec08dd1c248b4df08b118b4df0ff9264030000"),
    (0x5d82e7, "6aff8b45f050b910747c00e87cb70100"),
    # AreWeAbleToGrasp answers true. ShouldWeFumbleGrasp answers true at development stage 0 in skill 3, at a 50 percent
    # chance from 1 to 3, at 20 percent from 4 to 6 and false from 7 to 9.
    (0x44a0bb, "558bec51894dfcb0018be55dc3"),
    (0x44a0c8, "558bec83ec0c894df4c645f8016a038b45f48b108b4df4ff92240600008945fc837dfc017c1b837dfc037f156a328b45f48b10"
               "8b4df4ff92940300008845f8eb31837dfc047c1b837dfc067f156a148b45f48b108b4df4ff92940300008845f8eb10837dfc07"
               "7c0a837dfc097f04c645f8008a45f88be55dc3"),
    # AttachSprite refuses a sprite of type 31, and one of size 100 or whose slot +0x294 refuses when its seventh
    # argument is set.
    (0x5d7d05, "6a028b4d088b118b4d08ff923802000083f81f74386a088b45088b108b4d08ff923802000083f86474178b45088b108b4d08ff"
               "929402000025ff00000085c07511"),
    # BabyGoalPlayWithSprite::Execute, first phase: plan 38 for a size of 100, an empty shell field 0x30, a baby that
    # cannot grasp or a 20 percent chance, and plan 23 otherwise ...
    (0x54b044, "6a088b8d3cffffff8b118b8d3cffffffff923802000033c983f8640f94c1884dec8b55ec81e2ff00000085d27544a158487c00"
               "8378300074398b4df08b118b4df0ff922c06000025ff00000085c07422ff152c846c00c1f80299b964000000f7f933c083fa14"
               "0f9cc025ff00000085c0740c8b4d0cc7414426000000eb148b550cc7424417000000"),
    # ... plan 27 with metascript 53 below a size of 75 and 289 otherwise, plan 41 and plan 2.
    (0x54b129, "c740441b000000"),
    (0x54b145, "6a088b8d38ffffff8b118b8d38ffffffff923802000033c983f84b0f9cc14981e1ec00000083c1358b550c894a68"),
    # Plan 41 throws at what FindABabyOrWallToThrowAt (slot +0x718), with its third argument set, finds for the held
    # sprite below a percent draw of 50, and otherwise at the cursor, g_CursorSprite at 0x7c71a0, without a value or a
    # flag (+0x68, +0x6c). Plan 2 brings the toy to the cursor (babyz/toys.md#throwing-the-toy).
    (0x54b187, "c7404429000000ff152c846c00c1f80299b964000000f7f933c083fa320f9cc025ff00000085c00f847d030000"),
    (0x54b20c, "6a018d45d8508b4de8518b55f08b028b4df0ff9018070000"), (0x54b531, "8b0da0717c00"),
    (0x54b6f2, "8b4d0cc74168000000008b550cc7426c00000000"), (0x54b70e, "c74044020000008b0da0717c00"),
    # FindABabyOrWallToThrowAt needs a held sprite of kind 6 (GetAdjValue(0), slot +0x238) and notes one of type 28
    # (adjective 2). A turn above -15 allows the left, below 15 the right. For each baby in the host list except
    # the thrower, percentChance(50) picks universal ball 1 or 16 (MapFromUBall and GetBallPoint). The ball must
    # lie more than 100 pixels to an allowed side. The third argument skips the second draw and the wall search.
    # Each match sets a target and an initial point. The jump at 0x5cc203 continues the loop.
    (0x5cb8a5, "6a008b45088b108b4d08ff923802000083f806740732c0"),
    (0x5cb961, "6a028b45dc8b108b4ddcff923802000083f81c75068b45dc8945e0"),
    (0x5cb991, "ff907c04000033c983f8f10f9fc1884dc8"), (0x5cb9b7, "ff927c04000033c983f80f0f9cc1884dcc"),
    (0x5cba80, "6a006a088b9534ffffff528d45d0508b8d38ffffff51e85589e8ff"),
    (0x5cbb18, "8b4dec8b55d08b048a3b8570feffff0f84d6060000"),
    (0x5cbb59, "6a328b8570feffff8b108b8d70feffffff9294030000"),
    (0x5cbb6f, "25ff000000f7d81bc024f183c010508b856cfeffff8b108b8d6cfeffffff9254010000"),
    (0x5cbbb6, "ff926c0100008b088b5004894dc08955c4"),
    (0x5cbbd5, "c745bc640000008b45c825ff00000085c074138b4de42b4dbc394dc07d088b55c08955b4eb1d"),
    (0x5cbbfb, "8b45cc25ff00000085c074118b4de4034dbc394dc07e068b55c08955b4"),
    (0x5cbc38, "8b4d1081e1ff00000085c975236a328b9570feffff8b028b8d70feffffff909403000025ff00000085c00f849b050000"),
    (0x5cbc68, "8b4dec8b55d08b048a898520ffffff8b4d0c8b9520ffffff3b510c0f84a9000000"),
    (0x5cbd32, "c645f0018b8d70feffff8b55b48991807400008b45b8898184740000"),
    (0x5cc203, "e9eff8ffff"), (0x5cc208, "8b4d1081e1ff00000085c97471"),
    # BabyPlanPlayWithHeldSprite::Execute plays that metascript through PlayScript3 (slot +0x814).
    (0x572555, "8b450c8b4828518b55f88b028b4df8ff9014080000"),
    # Its step 0 resets the locomotion variables (slot +0x858), sets the range of turns to -64 and 64 (fields 0x460c and
    # 0x4610) and goes to the point it drew (+0x94, +0x98) with LocomoteToPoint2 (slot +0x7e8).
    (0x5724dc, "8b45f88b108b4df8ff92580800008b45f8c7800c460000c0ffffff8b4df8c78110460000400000008b550c8b829800000050"
               "8b4d0c8b9194000000528b45f88b108b4df8ff92e8070000"),
    # GoalManager::AddGoal has a baby put a held sprite (slot +0x448) away before another goal with goal 6 at priority
    # 99 at a percent draw below 25, and otherwise with goal 37 at priority 99 and that sprite.
    (0x5abe20, "ff152c846c00c1f80299b964000000f7f933c083fa190f9cc025ff00000085c00f8499010000"),
    (0x5abe99, "6a636a06"), (0x5ac014, "8b958cfcffff8b4210508b8d8cfcffff8b49108b958cfcffff8b42108b10ff9248040000"),
    (0x5ac04f, "6a636a25"),
    # BabyGoalThrowSpriteAtSprite::Execute selects plan 41 with a value its token holds (+0x28). Otherwise a sprite in a
    # strong container that is not rooted (slots +0x464 and +0x334) or of size 100 ends the goal, and one in a
    # container (slot +0x460) or rooted takes phase 0, which ends it, the baby's control sprite (field 0x39fc) phase 2
    # and any other phase 1. Phase 1 sets byte 0x15d and selects plan 23 without a value. Phase 2 clears the byte and
    # selects plan 41, and for a goal without a target (+0x24) draws a percent: below 50 FindABabyOrWallToThrowAt looks
    # for one for the held sprite, and otherwise the plan's target stays g_EmptySprite (0x7c8c10).
    (0x54f895, "8b450c33c9837828000f95c181e1ff00000085c9743b8b550cc6825d010000008b450cc6805e010000008b4d0cc741442900"
               "00008b550c8b450c8b4828894a688b550c8b450c8b482c894a6ce9f0060000"),
    (0x54f8fb, "ff906404000025ff00000085c074418b4dd4898d6cffffff8b550c8b421489856cffffff8b8d6cffffff8b118b8d6cffffff"
               "ff923403000025ff00000085c0750f8b450cc7403405000000e9dc070000"),
    (0x54f960, "6a088b8d68ffffff8b118b8d68ffffffff923802000083f864750f8b450cc7403405000000e99d070000"),
    (0x54f99f, "ff926004000025ff00000085c075328b45c8898564ffffff8b4d0c8b5114899564ffffff8b8564ffffff8b108b8d64ffffff"
               "ff923403000025ff00000085c0740c8b450cc7403c00000000eb338b4df08b91fc3900008955c48b450c8b4814894dc08b55"
               "c43b55c0740c8b450cc7403c01000000eb0a8b4d0cc7413c02000000"),
    (0x54fa1f, "8b550c8b423c898560ffffff83bd60ffffff00741783bd60ffffff01741d83bd60ffffff027437e98b0500008b4d0cc74134"
               "05000000e9cd0600008b550cc6825d010000018b450cc74044170000008b4d0cc7416800000000e9aa0600008b550cc6825d"
               "010000008b450cc74044290000008b4d0c8b512433c03b15108c7c000f94c025ff00000085c00f840a050000ff152c846c00"
               "c1f80299b964000000f7f933c083fa320f9cc025ff00000085c00f847d030000"),
    (0x54fad5, "8b4df0518b55f08b028b4df0ff9048040000"), (0x54fb2d, "6a018d45dc508b4dec518b55f08b028b4df0ff9018070000"),
    (0x54fe52, "8b0d108c7c00"),
    # After a plan that succeeded the goal starts again (status 0 and UpdateGoals, slot +0x14) in phases 0 and 1 and
    # ends otherwise. After one that failed it starts again for a sprite in no container and not above the horizon
    # (slot +0x46c) until its fourth failure (+0x158). A goal with a value ends either way.
    (0x54ffdb, "8b4d0c33d2837928000f95c281e2ff00000085d2740c8b450cc7403405000000eb4a8b4d0c83793c027d378b55f08b8afc45"
               "00008b45f08b90fc4500008b02ff500cc74034000000008b4df08b89fc4500008b55f08b82fc4500008b10ff5214eb0a8b45"
               "0cc7403405000000"),
    (0x55004c, "8b4d0c33d2837928000f95c281e2ff00000085d2740f8b450cc7403405000000e9b60000008b4d0c8b511489957cffffff8b"
               "857cffffff508b4df08b118b4df0ff926004000025ff00000085c0754b8b450c8b4814898d78ffffff8b9578ffffff528b45"
               "f08b108b4df0ff926c04000025ff00000085c075218b450c8b885801000083c1018b550c898a580100008b450c83b8580100"
               "00037e0c8b4d0cc7413405000000eb358b55f08b8afc4500008b45f08b90fc4500008b02ff500cc74034000000008b4df08b"
               "89fc4500008b55f08b82fc4500008b10ff5214"),
    # BabyPlanThrowSpriteAtSprite::Execute: its first Execute goes to step 36 for a plan with a value and to step 4 for
    # one without a target (SetupGoToStep, slot +0x68), and otherwise clears byte +0x8c. Every Execute that goes to
    # neither step turns automatic talking and the automatic look off (slots +0x524 and +0x514). Step 0 goes to step 4
    # for a baby turned above 0 with a target on its left, its draw point's x below the baby's (slot +0x40), or below 0
    # with one on its right (GetSpriteRotation1, slot +0x47c). Otherwise it resets the locomotion variables and turns
    # the baby in locomotion mode 11 (field 0x462c) with the turns from 10 to 30, or from -30 to -10, as its range
    # through LocomoteToSprite1 (slot +0x7ec).
    (0x5788ac, "837834000f85850000008b4d0cc74134010000008b550cc74250ffffffff8b450c8378280074226a248b4d0c518b55ec8b8a"
               "fc4500008b45ec8b90fc4500008b02ff5068e9010e0000"),
    (0x5788f5, "8b4d0c8b512433c03b15108c7c000f94c025ff00000085c074226a048b4d0c518b55ec8b8afc4500008b45ec8b90fc450000"
               "8b02ff5068"),
    (0x578931, "8b4d0cc6818c000000006a008b55ec8b028b4decff90240500006a008b4dec8b118b4decff9214050000"),
    (0x5789b3, "ff50408bf08d4db8518b55ec8b028b4decff50408b0e33d2"),
    (0x5789cb, "3b080f9cc28855e48b45ec508b4dec8b118b4decff927c0400008945e8837de8007e0c8b45e425ff00000085c07513837de8"
               "007d2f8b4de481e1ff00000085c975226a048b550c528b45ec8b88fc4500008b55ec8b82fc4500008b10ff5268e9c70c0000"),
    (0x578a2f, "8b45ec8b108b4decff92580800008b45ecc7802c4600000b0000008b4de481e1ff000000f7d91bc983e12883c1e28b55ec89"
               "8a0c4600008b45e425ff000000f7d81bc083e02883c0f68b4dec8981104600008b550c8b42248985d0feffff8b8dd0feffff"
               "518b55ec8b028b4decff90ec070000"),
    # Step 4 fails the plan for a baby that holds nothing (PlanFailure, slot +0x58), keeps the held sprite (+0x64) and
    # calls ThrowHeldSpriteAtSprite1 (slot +0x834), and a goal's flag (+0x2c) draws an emotion. Step 6 goes to step 16
    # at a percent draw below 50 for a plan without a target, step 8 watches the thrown sprite (+0x70) through
    # WaitAndWatchSprite2 (slot +0x840) with GetNearestActionForCorePose(0), and for a watched sprite that is the plan's
    # own (+0x14) and of type 28 (adjective 2) prints the goals (PrintOutGoals, slot +0x28). Step 10 goes to step 16 for
    # a plan without a target.
    (0x578aa7, "8b4dec518b55ec8b028b4decff90480400008945e0837de000751c8b4dec8b89fc4500008b55ec8b82fc4500008b10ff5258"
               "e9180c0000"),
    (0x578b67, "8b4d0c8b51248995c4feffff8b85c4feffff508b4dec8b118b4decff92340800008b450c83782c000f84e2000000"),
    (0x578e09, "8b4d0c8b512433c03b15108c7c000f94c025ff00000085c07444ff152c846c00c1f80299b964000000f7f933c083fa320f9c"
               "c025ff00000085c074226a108b4d0c518b55ec8b8afc4500008b45ec8b90fc4500008b02ff5068e98f080000"),
    (0x578e6c, "8b4d0c8b51708995a4feffff6a008b45ec8b108b4decff9294090000508b85a4feffff508b4dec8b118b4decff9240080000"),
    (0x578e9e, "8b450c8b4870898da0feffff8b550c8b421433c93b85a0feffff0f94c181e1ff00000085c90f84670200008b959cfeffff89"
               "9518feffff8b450c8b4814898d18feffff6a028b9518feffff8b028b8d18feffffff903802000083f81c0f8530020000"),
    (0x579119, "8b45ec8b88fc4500008b55ec8b82fc4500008b10ff5228e947050000"),
    (0x579135, "8b450c8b482433d23b0d108c7c000f94c281e2ff00000085d274226a108b450c508b4dec8b89fc4500008b55ec8b82fc4500"
               "008b10ff5268e984050000"),
    # Step 12 without the flag makes emotion 0 with 75, 100 and 42 updates (the emotion token, 0x5a24f0) and adds it
    # (field 0x4600, slot +0x10), and plays metascript 65 with the plan's sprite and target through PlayScript3. Step
    # 16 rewards the baby (HandleRewarded, slot +0x8dc) and succeeds (PlanSuccess, slot +0x54). Step 36 lets go of a
    # held sprite (DetachSprites(50, 666)), makes emotion 2 and plays action 672 through PlayScript3.
    (0x579177, "8b450c83782c000f85070100006a006a016a2a6a646a4b"),
    (0x5791db, "6a008d8d28ffffffc745fcffffffffe801930200"),
    (0x57920f, "8b55ec8b8a004600008b45ec8b90004600008b02ff5010"),
    (0x57928b, "8b550c8b4224898578feffff8b4d0c8b5114899574feffff8b8578feffff508b8d74feffff516a418b55ec8b028b4decff90"
               "14080000"),
    (0x5792c6, "8b4dec8b89fc4500008b55ec8b82fc4500008b10ff520c83c008898570feffff8b8570feffff8b480c898d6cfeffff6a006a"
               "018b15108c7c00528b856cfeffff508b4dec8b118b4decff92dc0800008b45ec8b88fc4500008b55ec8b82fc4500008b10ff"
               "5254"),
    (0x579340, "83bd68feffff007415689a0200006a328b55ec8b028b4decff90a8040000"),
    (0x5793ce, "6a028d8de0feffffc745fcffffffffe80e910200"), (0x579550, "68a00200008b45ec8b108b4decff9214080000"),
    # ThrowHeldSpriteAtSprite1 takes g_EmptySprite for no target, keeps the rest of the shown action (ResetStack(0, 5),
    # slot +0x98) and enters state 48.
    (0x52d396, "ff92480400008945fc837d08007508a1108c7c008945088b4de8"),
    (0x52d50e, "6a056a008b4de88b118b4de8ff92980000006a308b4de8e8b0b00500"),
    # BabyStateThrowSpriteAtSprite's entry pushes actions 392 and 1 (PushScript, slot +0x8e8) and clears bytes 0x7568
    # and 0x760c. Its update sets byte 0x760c while byte 0x51dc is set and ends on a refused pop (PopScript, slot
    # +0x578). While byte 0x7568 is clear a baby without a control sprite ends the step with status 4, and cue 3 lets
    # the sprite go (DetachSprites(-1, 666), slot +0x4a8), throws it (ThrowSprite with -666, slot +0x618) and sets the
    # byte. At the end of the queue, with byte 0x760c set, the baby looks at the player (LookAtUser, slot +0xf4) and
    # asks for its word for concept 37, accident (slots +0x5a0 and +0x5a8), at a percent draw below 75, and at any draw
    # then pushes action 679 and clears the byte. An active goal 21 enters state 38. Otherwise a baby that still holds
    # a sprite lets it go and ends the step with status 4, and any other with status 3 (SetPlanStepStatus, slot +0x5c).
    (0x55f363, "68880100008b55ec8b028b4decff90e80800006a018b4dec8b118b4decff92e80800008b45ecc68068750000008b4decc681"
               "0c76000000"),
    (0x55f3ac, "8b45ec33c98a88dc51000085c9740a8b55ecc6820c76000001"),
    (0x55f3c5, "8d45f0508b4dec8b118b4decff927805000025ff00000085c07405e9790200008b45ec33c98a886875000085c90f85850000"
               "008b55ec8b82fc3900008945b08b4db0894de8837de800751e6a048b55ec8b8afc4500008b45ec8b90fc4500008b02ff505c"
               "e9300200006a038b4dece83c53f7ff25ff00000085c0743c689a0200006aff8b4dec8b118b4decff92a8040000837de80074"
               "216866fdffff8b45e8508b4dec8b118b4decff92180600008b45ecc6806875000001"),
    (0x55f48b, "8b55ec8b8afc4500008b45ec8b90fc4500008b02ff500c33c9837804150f94c1884de08b55ec"),
    (0x55f4c5, "8a820c76000085c00f840f010000ff152c846c00c1f80299b964000000f7f933c083fa4b0f9cc025ff00000085c00f84ca00"
               "00008b4dec8b118b4decff92f4000000"),
    (0x55f516, "6a006a006aff6a258d45b4508b4dec8b118b4decff92a00500006a018d45b4508b4dec8b118b4decff92a8050000"),
    (0x55f5c3, "68a70200008b4dec8b118b4decff92e80800008b45ecc6800c76000000eb6a8b4de081e1ff00000085c9740c6a268b4dece8"
               "e18f0200eb63"),
    (0x55f5fb, "837de4007430689a0200006aff8b55ec8b028b4decff90a80400006a048b4dec8b89fc4500008b55ec8b82fc4500008b10ff"
               "525ceb2d6a038b45ec8b88fc4500008b55ec8b82fc4500008b10ff525c"),
    # BabySprite::ThrowSprite clears a flag it never sets and notes whether the baby is turned above -15 and below 15.
    # A target other than none (field 0x541c), a thrown toy of kind 6 (GetAdjValue(0), slot +0x238) and a target on
    # the side the baby faces start a flight from the toy's draw point (slot +0x40) to the target's, fields 0x7488 and
    # 0x7480, whose count of updates at field 0x7494 is the rounded distance over 50 and at least 2. The baby keeps the
    # toy and the target at fields 0x74a0 and 0x74b0, looks at the target (LookAtSprite1, slot +0x7f4) and stops the
    # toy's physics (SetPhysical(0), slot +0x200). The toy keeps its thrower at field 0x3db8 and the count at fields
    # 0x3db0 and, 3 more, 0x3db4. The flag being clear, the toy takes the velocity ProjectPoint (0x4f8da1) of
    # rand2(96, 128), times 1 or -1, by rand2(60, 100) (rand2, 0x4f9165, SetVelocity, slot +0x374), and field 0x3db0
    # takes rand2(4, 15). The baby's head tracks the toy (SetHeadTracking, slot +0x13c).
    (0x55fcee, "c645fc00"),
    (0x55fd07, "ff927c04000033c983f8f10f9fc1884df48b9560ffffff528b8560ffffff8b108b8d60ffffffff927c04000033c983f80f0f"
               "9cc1884df8"),
    (0x55fd3e, "8b9560ffffff8b821c5400008945ac837dac000f84e00500008b8d60ffffff8b911c54000033c03b15108c7c000f95c025ff"
               "00000085c00f84bc0500006a008b4d088b118b4d08ff923802000083f8060f85a3050000"),
    (0x55fda9, "8b821c54000089855cffffff8d4dd0518b955cffffff8b028b8d5cffffffff50408b088b5004894de08955e4"),
    (0x55fdf5, "8b45f425ff00000085c074088b4dec3b4de07f1d8b55f881e2ff00000085d20f841d0500008b45ec3b45e00f8d11050000"),
    (0x55fe26, "8b8d60ffffff8b55e08991807400008b45e48981847400008d4dc0518b55e88b028b4de8ff50408b088b50048b8560ffffff"
               "89888874000089908c7400008b8d60ffffffc7819074000000000000"),
    (0x55ff8c, "8b459499b932000000f7f98b9560ffffff8982947400008b8560ffffff83b894740000017f108b8d60ffffffc78194740000"
               "02000000"),
    (0x55ffc8, "c7829874000000000000c7829c740000000000008b8560ffffff05a0740000"), (0x5600c9, "81c1b0740000"),
    (0x5601e4, "6a008b856cffffff508b8d60ffffff8b118b8d60ffffffff92f40700006a008b45e88b108b4de8ff9200020000"),
    (0x560211, "8b45e805b83d0000898564ffffff8b8d64ffffff8b9560ffffff3b510c0f84d6000000"),
    (0x56030a, "8b4de88b9560ffffff8b82947400008981b03d00008b8d60ffffff8b919474000083c2038b45e88990b43d0000"),
    (0x560337, "8b4dfc81e1ff00000085c90f859c000000c745d800000000c745dc00000000817d0c66fdffff740b8b550c89954cffffffeb"
               "2b68800000006a60e8ef8df9ff83c4088b4df481e1ff000000f7d91bc983e10283c1ff0fafc189854cffffff6a646a3ce8c7"
               "8df9ff83c408508b954cffffff528d45d850e8ef89f9ff83c40c8b4ddc518b55d8528d45b0508b4d088b118b4d08ff927403"
               "00006a0f6a04e88d8df9ff83c4088b4d088981b03d0000"),
    (0x5603e4, "6a008b9560ffffff8b82c8330000506a008b4d08516a018b9560ffffff8b028b8d60ffffffff903c010000"),
    # BabySprite::HandleMiscEnvironment moves a toy in flight: its count rises, its share p of the flight puts the toy
    # that share of the way and lifts it by 60 (0x6c8b40) times (0.5 - |0.5 - p|) times 2 (0.5 at 0x6cae98), and
    # SetDrawPoint (slot +0x44) places it. The last update ends the flight and marks the toy (byte 0x3dad), whose
    # AlpoSprite::HandleBabyCollisions clears the mark and lets its physics go on (SetPhysical(1)). A toy that hits
    # another baby sets byte 0x51dc on its thrower. BabySprite::ResetCharacter ends a flight the same way.
    (0x557605, "83b990740000000f8c210400008b9514fdffff8b829074000083c0018b8d14fdffff8981907400008b9514fdffffdb829074"
               "00008b8514fdffffdab094740000dd9d68ffffff8b8d14fdffff8b9568ffffff8991987400008b856cffffff89819c740000"),
    (0x557742, "dd8570ffffffdc0d408b6c00e891d815008b8d7cffffff2bc8898d7cffffff"), (0x5577bd, "ff5244"),
    (0x5577c0, "8b8514fdffff8b8d14fdffff8b90907400003b91947400000f8c550200008b8514fdffffc78090740000ffffffff"),
    (0x557821, "c682ad3d000001"), (0x6c8b40, "0000000000004e40"), (0x6cae98, "000000000000e03f"),
    (0x649406, "8a91ad3d000085d20f84f80400008b854cffffffc680ad3d0000006a018b8d4cffffff8b118b8d4cffffffff9200020000"),
    # AlpoSprite::RunUpdate checks collisions before physics. The toy centre must lie in the other
    # baby's drawing. Skip the thrower. ProjectPoint of a signed rand2(105, 128) and length 40
    # replaces the velocity, then foley type 1 and the victim's thrower link follow.
    (0x6410e5, "ff90e4020000"), (0x6411ce, "ff9098030000"),
    (0x649519, "ff5240"), (0x649538, "ff5038"), (0x6495a3, "8b82c43d0000"), (0x6495b5, "3b458c0f84d3020000"),
    (0x6495cc, "6a2868800000006a69e88bfbeaff"), (0x6495ef, "ff929403000025ff000000f7d81bc083e002"),
    (0x6495fe, "83e00283c0ff0faff0568d45dc50e890f7eaff"), (0x64962e, "ff92740300006aff6a01"),
    (0x649646, "ff9284030000"), (0x64968b, "8b88c43d0000518b4d8881c1bc510000"), (0x649695, "81c1bc510000e85088fcff"),
    (0x6497f9, "8b91c43d0000899570ffffff8b8570ffffffc680dc51000001"),
    (0x58e615, "c78290740000ffffffff8b45a48b88ac740000894dd4837dd40074228b55d08955a08b45a48b88ac740000894da06a018b55"
               "a08b028b4da0ff9000020000"),
    # AlpoSprite::SetDrawPoint sets byte 0x4458 and clears the four fields from 0x443c, and SetPhysical stores only byte
    # 0x3ddf, so neither touches the speed and the heading that SetVelocity stores at fields 0x4460 and 0x4468.
    # SetDrawPoint then clips the toy to the playpen (slot +0x2ec).
    (0x641faa, "c68058440000018b4d8881c13c440000894dec8b55ecc702000000008b45ecc74004000000008b4decc74108000000008b55"
               "ecc7420c00000000"),
    (0x6420cc, "ff90ec020000"),
    (0x40e78a, "8a4d088888df3d0000"), (0x6432bf, "dd9860440000"), (0x6432fd, "dd9968440000"),
    # WaitAndWatchSprite2 has the baby look at the player at a percentChance(90) (slot +0x394, LookAtUser, slot +0xf4)
    # for the cursor and otherwise track the sprite (SetHeadTracking), keeps the action at field 0x5420, keeps the rest
    # of the shown action and enters state 31.
    (0x52d58a, "3b05a0717c0075296a5a8b4dec8b118b4decff929403000025ff00000085c074108b45ec8b108b4decff92f4000000eb226a"
               "008b45ec8b88c8330000516a008b5508526a018b45ec8b108b4decff923c0100008b45ec8b4d0c898820540000"),
    (0x52d74c, "6a056a008b4dec8b118b4decff92980000006a1f8b4dece872ae0500"),
    # BabyPlanBringSpriteToSprite::Execute turns automatic talking off and the look to mode 1. Step 0 clears the word
    # kept at field 0x7598 (VocalizationToken::Clear, 0x5993ab) and, for a plan sprite whose word concept
    # (GetWordConceptIndex, slot +0x240) is above 30 and whose word the baby is sure of (IsUnsureOfWordForConcept, slot
    # +0x3d4), keeps a word for it there (GetABabyVocalization, slot +0x5a0), in tone 0 at a percent draw below 50 and
    # in tone 4 otherwise. It resets the locomotion variables, sets the tolerance to 50 and the reach to 200 (fields
    # 0x4614 and 0x4608) and goes to the target with LocomoteToSprite1. Step 1 fails the plan for a baby that holds
    # nothing and asks for a kept word (VocalizationToken::IsSet, 0x5993e8) at a percent draw below 1 (slot +0x5a8).
    # Step 2 goes to step 8, or for a kept word at a percent draw below 80 to step 4, pushing event 26 to a target that
    # is a baby (PushEvent, slot +0x410, GetIsBaby, slot +0x1c). For the cursor the jump at 0x569316 lands on
    # the push of step 4 at 0x569348, skipping only PushEvent. Step 4 asks for the kept word and watches the target
    # with the sitting action (slots +0x994 and +0x840), step 6 goes back to step 4 at a percent draw below 75
    # (SetupGoToStep, slot +0x68), and step 8 clears byte 0x760c and calls DropSprite1(0) (slot +0x7c8). Step 10 goes
    # to step 36 for a target that is not a baby. Step 12 notes the time for the baby target
    # (SetWhenLastInteractedWithOtherBaby, slot +0x768) and plays action 667 through PlayScript3 (slot +0x814). Step 16
    # rewards the baby and succeeds, step 36 watches the plan's sprite, and step 38 goes to step 16.
    (0x569038, "6a008b55f88b028b4df8ff90240500006a018b4df88b118b4df8ff9214050000"),
    (0x56907d, "8b4df881c198750000e820030300"),
    (0x569134, "ff904002000033c983f81e0f9fc181e1ff00000085c90f84960000008b55d88955948b450c8b4814894d948b55948b028b4d"
               "94ff9040020000508b4df88b118b4df8ff92d403000025ff00000085c075618b45d48945908b4d0c8b51148955906a006a00"
               "ff152c846c00c1f80299b964000000f7f933c083fa320f9cc025ff000000f7d81bc024fc83c004508b4d908b118b4d90ff92"
               "40020000508b45f80598750000508b4df88b118b4df8ff92a0050000"),
    (0x5691e6, "8b45f88b108b4df8ff92580800008b45f8c78014460000320000008b4df8c78108460000c80000008b550c8b42248945d08b"
               "4dd0518b55f88b028b4df8ff90ec070000"),
    (0x56922e, "8b4df8518b55f88b028b4df8ff904804000085c0751c8b4df88b89fc4500008b55f88b82fc4500008b10ff5258"),
    (0x569260, "8b4df881c198750000e87a01030025ff00000085c0743cff152c846c00c1f80299b964000000f7f933c083fa010f9cc025ff"
               "00000085c0741a6a018b4df881c198750000518b55f88b028b4df8ff90a8050000"),
    (0x5692b8, "8b4df881c198750000e82201030025ff00000085c00f8497000000ff152c846c00c1f80299b964000000f7f933c083fa500f"
               "9cc025ff00000085c074758b4dcc894d8c8b550c8b422489458c8b4d8c8b118b4d8cff521c25ff00000085c074308b450c8b"
               "4824894dc88b55c88955f48b450c8b4814894dc48b55f8528b45c4506a1a8b4df48b118b4df4ff92100400006a048b450c50"
               "8b4df88b89fc4500008b55f88b82fc4500008b10ff5268e9a4020000"),
    (0x56936a, "6a088b450c508b4df88b89fc4500008b55f88b82fc4500008b10ff5268"),
    (0x56938c, "6a018b45f80598750000508b4df88b118b4df8ff92a80500008b450c8b4824894dc06a008b55f88b028b4df8ff9094090000"
               "508b4dc0518b55f88b028b4df8ff9040080000e9bd010000"),
    (0x5693d6, "ff152c846c00c1f80299b964000000f7f933c083fa4b0f9cc025ff00000085c074226a048b4d0c518b55f88b8afc4500008b"
               "45f88b90fc4500008b02ff5068e9f4010000"),
    (0x56941f, "8b4df8c6810c760000006a008b55f88b028b4df8ff90c8070000"),
    (0x56943e, "8b4dbc894d888b550c8b42248945888b4d888b118b4d88ff521c25ff00000085c075226a248b450c508b4df88b89fc450000"
               "8b55f88b82fc4500008b10ff5268"),
    (0x569488, "6a00ff151c846c0083c4048945f08b450c8b4824894db88b55f0528b45b8508b4df88b118b4df8ff92680700008b450c8b48"
               "24894db48b550c8b42148945b08b4db4518b55b052689b0200008b45f88b108b4df8ff9214080000"),
    (0x5694e7, "8b45f88b88fc4500008b55f88b82fc4500008b10ff520c83c0088945ac8b45ac8b480c894da86a006a018b15108c7c00528b"
               "45a8508b4df88b118b4df8ff92dc0800008b45f88b88fc4500008b55f88b82fc4500008b10ff5254"),
    (0x569546, "8b450c8b4814894da46a008b55f88b028b4df8ff9094090000508b4da4518b55f88b028b4df8ff9040080000"),
    (0x569574, "6a108b4d0c518b55f88b8afc4500008b45f88b90fc4500008b02ff5068"),
    # BabyStateDropSprite's entry pushes PickFrom5(69, 37, 263, 588, 589) while byte 0x760c is set and PickFrom2(37,
    # 588) otherwise.
    (0x55db7f, "8a820c76000085c07520684c0200006a25e8cab3f9ff83c408508b4df88b118b4df8ff92e8080000eb2a684d020000684c02"
               "000068070100006a256a45e872b4f9ff83c414508b45f88b108b4df8ff92e8080000"),
    # State 33 ends the step with status 4 for a baby with a control sprite that cannot crawl, and one that can crawl
    # moves with action 384 (field 0x4668). AreWeAbleToCrawl answers whether the development stage of skill 0 (slot
    # +0x624) is 1 or more. BabyStateLocomote's entry draws for a dirty diaper only for a baby without a control sprite.
    (0x5630ac, "8b91fc390000899510fdffff33c083bd10fdffff000f95c08885a8feffff8b8da8feffff81e1ff00000085c90f848f000000"
               "8b95c8feffff81e2ff00000085d2757f6a048b45bc8b88fc4500008b55bc8b82fc4500008b10ff525c"),
    (0x56316d, "8b85a8feffff25ff00000085c074128b4dbcc7816846000080010000"),
    (0x44a141, "558bec83ec08894df86a008b45f88b108b4df8ff92240600008945fc33c0837dfc010f9dc08be55dc3"),
    (0x561195, "8b45ec8b88fc390000898d7cffffff83bd7cffffff000f8560030000"),
    # ResetLocomoteVariables0 sets the reach to 100, the range of turns to -128 and 128, the tolerance to 128 and the
    # screen area to 1. IsLocomotionTargetReached reads the range (fields 0x460c and 0x4610) and needs a turn of 64 or
    # more either way for a target above the horizon and a turn within the range, its high end raised by 256 when it
    # lies below its low end, for any other.
    (0x52d84a, "558bec83ec10894df08b45f0c78008460000640000008b4df0c7810c46000080ffffff8b55f0c78210460000800000008b45"
               "f0c78014460000800000008b4df0c7811846000001000000"),
    (0x563ae3, "8b856cffffff8b880c460000898d64ffffff"), (0x563b16, "8b8d6cffffff8b9110460000899560ffffff"),
    (0x563e34, "837df4407d12837df4c07e0cc78540ffffff00000000eb0ac78540ffffff010000008a8540ffffff8845b8eb4f8b4df8894d"
               "b48b55fc8955b08b45b43b45b07e0c8b4db081c100010000894db08b55f43b55b47c148b45f43b45b07f0cc7853cffffff01"
               "000000eb0ac7853cffffff00000000"),
    # AlpoSprite::PlayFoleySound gives flavor 8, the Intercom's and the Firetruck's, a slow drop, type 1, and a contact,
    # type 4, from global slot 29 + (rand() >> 2) % 3.
    (0x643899, "6a008b85a4fdffff83c00850ff152c846c00c1f80299b903000000f7f983c21d528d55d852b920847c00e837f1eaff"),
    (0x643933, "6a008b95a4fdffff83c20852ff152c846c00c1f80299b903000000f7f983c21d528d559c52b920847c00e89df0eaff"),
)
# The vtable slots the code above calls, by the exported routine each holds.
VTABLES = {
    "??_7BabySprite@@6BXSound@@@": {
        0x1c: "?GetIsBaby@BabySprite@@UBE_NXZ",
        0x40: "?GetDrawPoint@XSprite@@UBE?AU?$XTPoint@H@@XZ",
        0x98: "?ResetStack@BabySprite@@UAEXW4ResetType@@H@Z",
        0xf4: "?LookAtUser@ScriptSprite@@UAEXXZ",
        0x13c: "?SetHeadTracking@ScriptSprite@@UAEX_NPAVXSprite@@W4HeadTrackMode@@H0@Z",
        0x154: "?MapFromUBall@BabySprite@@UAEHW4UBall@@@Z",
        0x16c: "?GetBallPoint@ScriptSprite@@UAE?AU?$XTPoint@H@@H@Z",
        0x174: "?GetControlSprite@ScriptSprite@@UBEPAV1@XZ",
        0x340: "?IsThisAPet@AlpoSprite@@UBE_NPAVXSprite@@@Z",
        0x344: "?IsThisAMouse@AlpoSprite@@UBE_NPAVXSprite@@@Z",
        0x394: "?percentChance@AlpoSprite@@UBE_NH@Z",
        0x3a8: "?PtToPtAngle@AlpoSprite@@UBEHPAU?$XTPoint@H@@0@Z",
        0x3d4: "?IsUnsureOfWordForConcept@BabySprite@@UAE_NW4WordConceptIndex@@@Z",
        0x3d8: "?GenerateNewGoal@BabySprite@@UAEXXZ",
        0x3dc: "?MaybeAddPauseGoal@BabySprite@@UAE_NHPAVAlpoSprite@@@Z",
        0x410: "?PushEvent@BabySprite@@UAEXW4EventName@@PAVAlpoSprite@@1@Z",
        0x418: "?AreWeAsleep@BabySprite@@UBE_NXZ",
        0x41c: "?GetDistanceToSprite1@CharacterSprite@@UBEHPAVAlpoSprite@@@Z",
        0x444: "?GetSpriteHoldingSprite1@CharacterSprite@@UBEPAVAlpoSprite@@PAV2@@Z",
        0x448: "?GetWhatThisSpriteIsHolding1@CharacterSprite@@UBEPAVAlpoSprite@@PAV2@@Z",
        0x460: "?IsSpriteInContainer1@CharacterSprite@@UBE_NPAVAlpoSprite@@@Z",
        0x464: "?IsSpriteInStrongContainer1@CharacterSprite@@UBE_NPAVAlpoSprite@@@Z",
        0x46c: "?IsSpriteAboveHorizon1@CharacterSprite@@UBE_NPAVAlpoSprite@@@Z",
        0x47c: "?GetSpriteRotation1@CharacterSprite@@UBEHPAVAlpoSprite@@@Z",
        0x49c: "?AttachSprite@CharacterSprite@@UAEXPAVAlpoSprite@@H_NW4E3DToyAttach@@H01W4EStackMode@@@Z",
        0x4a8: "?DetachSprites@CharacterSprite@@UAEXHH@Z",
        0x514: "?SetFreeToAutoLook@CharacterSprite@@UAEXW4LookMode@@@Z",
        0x524: "?SetFreeToAutoTalk@CharacterSprite@@UAEX_N@Z",
        0x578: "?PopScript@BabySprite@@UAE_NPAH@Z",
        0x5a0: "?GetABabyVocalization@BabySprite@@UAEXAAVVocalizationToken@@W4WordConceptIndex@@"
               "W4BabyTalkPhonemeTone@@_N3@Z",
        0x5a8: "?RequestBabyVocalization@BabySprite@@UAEXAAVVocalizationToken@@W4DramaVariableIndex@@@Z",
        0x618: "?ThrowSprite@BabySprite@@UAEXPAVAlpoSprite@@H@Z",
        0x624: "?GetDevelopmentStageForSkill@BabySprite@@UAE?AW4DevelopmentStage@@W4DevelopmentSkill@@@Z",
        0x62c: "?AreWeAbleToGrasp@BabySprite@@UAE_NXZ",
        0x630: "?ShouldWeFumbleGrasp@BabySprite@@UAE_NXZ",
        0x634: "?AreWeAbleToCrawl@BabySprite@@UAE_NXZ",
        0x688: "?HandleMiscEnvironment@BabySprite@@UAEXXZ",
        0x718: "?FindABabyOrWallToThrowAt@BabySprite@@UAE_NPAVAlpoSprite@@AAV?$XTSmartPtr@PAVAlpoSprite@@@@_N@Z",
        0x768: "?SetWhenLastInteractedWithOtherBaby@BabySprite@@UAEXPAVAlpoSprite@@VXTimestamp@@@Z",
        0x7b4: "?InCustomListeningContext@BabySprite@@UAE_NXZ",
        0x7c8: "?DropSprite1@BabySprite@@UAEXPAVAlpoSprite@@@Z",
        0x7e8: "?LocomoteToPoint2@BabySprite@@UAEXHH@Z",
        0x7ec: "?LocomoteToSprite1@BabySprite@@UAEXPAVAlpoSprite@@@Z",
        0x7f4: "?LookAtSprite1@BabySprite@@UAEXPAVAlpoSprite@@_N@Z",
        0x814: "?PlayScript3@BabySprite@@UAEXHPAVAlpoSprite@@0@Z",
        0x818: "?ReachOutForCursorHeldSprite1@BabySprite@@UAEXPAVAlpoSprite@@@Z",
        0x834: "?ThrowHeldSpriteAtSprite1@BabySprite@@UAEXPAVAlpoSprite@@@Z",
        0x840: "?WaitAndWatchSprite2@BabySprite@@UAEXPAVAlpoSprite@@H@Z",
        0x858: "?ResetLocomoteVariables0@BabySprite@@UAEXXZ",
        0x8dc: "?HandleRewarded@BabySprite@@UAEXPAVAlpoSprite@@0_N1@Z",
        0x8e8: "?PushScript@BabySprite@@UAEXH@Z",
        0x928: "?GetActiveGoal@BabySprite@@UAEPBVGoal@@XZ",
        0x994: "?GetNearestActionForCorePose@BabySprite@@UAEHW4ECorePose@@@Z",
        0x998: "?IsSpriteInFrontOfMyFace@BabySprite@@UAE_NPAVAlpoSprite@@@Z",
    },
    "??_7BabySprite@@6BStateMachine@@@": {0x10: "?UpdateState@StateMachine@@UAEXXZ"},
    "??_7GoalManager@@6B@": {
        0x8: "?GetCurrentGoalOf@GoalManager@@UAEHAAPAVGoalToken@@HPAVAlpoSprite@@1HW4EToyz@@@Z",
        0xc: "?GetActiveGoalToken@GoalManager@@UAEPAVGoalToken@@XZ",
        0x10: "?AddGoal@GoalManager@@UAEXABVGoalToken@@@Z",
        0x14: "?UpdateGoals@GoalManager@@UAEXXZ",
        0x24: "?DeleteGoal@GoalManager@@UAEXH_N@Z",
        0x28: "?PrintOutGoals@GoalManager@@UAEXXZ",
        0x34: "?DeleteAllGoalsBeyondIndex@GoalManager@@UAEXH_N@Z",
        0x54: "?PlanSuccess@GoalManager@@UAEXXZ",
        0x58: "?PlanFailure@GoalManager@@UAEXXZ",
        0x5c: "?SetPlanStepStatus@GoalManager@@UAEXW4PlanStatus@@@Z",
        0x68: "?SetupGoToStep@GoalManager@@UAEXAAVPlanToken@@W4PlanStepIndex@@@Z",
    },
    "??_7ToySprite@@6BXSound@@@": {
        0x1c: "?GetIsBaby@XSprite@@UBE_NXZ",
        0x30: "?GetIsToyz@ToySprite@@UBE_NXZ",
        0x44: "?SetDrawPoint@AlpoSprite@@UAE?AU?$XTPoint@H@@U2@@Z",
        0x200: "?SetPhysical@AlpoSprite@@UAE_N_N@Z",
        0x238: "?GetAdjValue@AlpoSprite@@UBEHW4EAdj@@@Z",
        0x23c: "?SetAdjValue@AlpoSprite@@UAEHW4EAdj@@H@Z",
        0x240: "?GetWordConceptIndex@AlpoSprite@@UBE?BW4WordConceptIndex@@XZ",
        0x290: "?SetGrabbing@AlpoSprite@@UAEPAV1@PAV1@0@Z",
        0x2e4: "?HandleBabyCollisions@AlpoSprite@@UAE_NXZ",
        0x2ec: "?ClipToPlaypen@AlpoSprite@@UAEXXZ",
        0x334: "?GetRooted@AlpoSprite@@UAE_NXZ",
        0x35c: "?SetSpeed@AlpoSprite@@UAENN@Z",
        0x364: "?SetAngle@AlpoSprite@@UAENN@Z",
        0x374: "?SetVelocity@AlpoSprite@@UAE?AU?$XTPoint@N@@U?$XTPoint@H@@@Z",
        0x380: "?PlaySoundIndex@AlpoSprite@@UBE?AVDxSHandle@@H_NHHH@Z",
        0x384: "?PlayFoleySound@AlpoSprite@@UAEXW4EFoleySound@@W4EFlavor@@@Z",
    },
    # A toy class's own InitToyExtraCode sits at slot +0x3e8.
    "??_7Sprite_Doll@@6BXSound@@@": {0x3e8: "?InitToyExtraCode@Sprite_Doll@@UAEX_NPAVHost@@@Z"},
}
# The Firetruck's module, by virtual address at its image base 0x10000000 (babyz/toys.md#the-firetruck).
FIRETRUCK = "Resource/Toyz/Firetruck.toy"
FIRETRUCK_CODE = (
    # The constructor gives the toy its vtable at 0x10002594 ...
    (0x1000119a, "c70694250010"),
    # ... whose InitToyExtraCode sets a new toy's type to 57, adjective 6 to 0, its flavor to 8 and its size to 100
    # (SetAdjValue, slot +0x23c) ...
    (0x10001253, "6a396a02ff903c0200008b166a006a068bceff923c0200008b066a086a078bceff903c0200008b166a646a088bceff923c"
                 "020000"),
    # ... and draws its friction, 28 + (rand() >> 2) % 5, and its bounce, 15 + (rand() >> 2) % 11.
    (0x100012ac, "ffd7c1f80299b905000000f7f98bce83c21c526a0aff933c020000"),
    (0x10001320, "ffd7c1f80299b90b000000f7f98bce83c20f526a1aff933c020000"),
    # PlayFoleySound plays foley types 0, 1 and 5 itself and passes the others to AlpoSprite::PlayFoleySound ...
    (0x1000135b, "8bc183e800747f48741b83e80474778b44244c50518bceff1520200010"),
    # ... a slow drop, type 1, plays its own slot (rand() >> 2) % 5, then the horn of slot 10 or 11 (PlaySoundIndex,
    # slot +0x380) ...
    (0x10001391, "ffd7c1f80299b905000000f7f98bce528d54242052ff9380030000"),
    (0x100013b6, "ffd7c1f802250100008079054883c8fe4083c00a8bce508d44243450ff9380030000"),
    # ... and a pickup, type 0, or type 5 plays slot 5 + (rand() >> 2) % 5.
    (0x100013eb, "ff1584240010c1f80299b905000000f7f903d18bce528d54244452ff9780030000"),
)
# The routines of its vtable that are its own, and the imports it calls.
FIRETRUCK_SLOTS = {0x384: 0x10001350, 0x3e8: 0x10001240}
FIRETRUCK_IMPORTS = {0x10002020: "?PlayFoleySound@AlpoSprite@@UAEXW4EFoleySound@@W4EFlavor@@@Z", 0x10002484: "rand"}
# Its own sound list, and the global slots of flavor 8's slow drop and contact.
FIRETRUCK_ROWS = ["car_drop00.wav", "car_drop01.wav", "car_drop02.wav", "car_drop03.wav", "car_drop04.wav",
                  "car_pikup00.wav", "car_pikup01.wav", "car_pikup02.wav", "car_pikup03.wav", "car_pikup04.wav",
                  "horn1.wav", "horn2.wav"]
PLASTIC_DROPS = ["fo_dropplastic01.wav", "fo_dropplastic02.wav", "fo_dropplastic03.wav"]
PLAYROOM_FIRETRUCK = (542, 586, 631, 644)
# The Rattle in the hand and on the floor, in Babyz.exe (babyz/toys.md#the-rattle).
RATTLE_EXE_CODE = (
    # GetInvSinAfterTilt reads XBallz +0xbac0. Its constructor rounds 1 / sin(abs(-7) * 2π / 256) to 6.
    (0x41f470, "558bec51894dfc8b45fc8b80c0ba00008be55dc3"),
    (0x4842bd, "dd05c8ae6c00dc35508a6c00dd1d68ee7b00"),
    (0x4839a6, "c782bcba0000f9ffffff"), (0x4839c3, "e834162300"), (0x4839d7, "dc0d68ee7b00"),
    (0x4839e3, "e81017230083c408dc3de8ae6c00"), (0x4839fc, "e8aff2000083c40889458c8b9564ffffff8b458c8982c0ba0000"),
    (0x492cd7, "dc1d98ae6c00dfe0f6c401740add4508e8f8222200eb54dd4508e8ee22220083c001"),
    # Sprite_Rattle::Sprite_Rattle holds the toy by ball 0 (field 0x452c), and ToySprite3D::PutToyInHand puts that
    # ball's point (XBallz::GetBallOffset) in the hand.
    (0x6a8125, "c7822c45000000000000"),
    (0x67c13a, "8b55c08b822c450000508b4dc08b118b4dc0ff5238508b45c0057c380000508d4de8518b4ddce85f96e0ff"),
    # Sprite_Rattle::RunUpdate aims the roll at -64 while nothing grabs the toy and its speed is below 20 ...
    (0x6a81db, "8b8890090000894de8837de80075328b55c0dd8210090000dc1d983a6d00dfe0f6c401741c6ac0b80100000069c0b8000000"
               "8b4dc08d8c0180c6ffffe8e962e0ff"),
    # ... runs ToySprite3D::RunUpdate, then puts a toy that the hand (g_CursorSprite) grabs in the hand
    # (slot +0x400) ...
    (0x6a821c, "8b4dc0e8d729fdff8b4dc081e9503b00008b55c08b82b0c4ffffff908c0200003b05a0717c00751d8b4dc081e9503b00008b"
               "55c08b82b0c4ffffff9000040000"),
    # ... or on the release update (GetDropped, slot +0x2a0) sets the rate to 2000 and aims at +64
    # for a positive roll and -64 otherwise. PopScriptOnHoldPoint has already updated the roll.
    (0x67ad96, "e836b1e5ff"), (0x4d5f07, "e889740000"), (0x4dd400, "ff9298010000"), (0x4e5c4b, "e83d96fcff"),
    (0x6a8261, "8b4dc081e9503b00008b55c08b82b0c4ffffff90a002000025ff00000085c0746468d0070000b90100000069c9b8000000"
               "8b55c08d8c0a80c6ffffe85163e0ffb80100000069c0b80000008b4dc08b9401a0c6ffff8955fc33c0837dfc000f9ec048"
               "258000000083c0c050b90100000069c9b80000008b55c08d8c0a80c6ffffe81f62e0ff"),
    # ... measures how far the draw point (slot +0x40) moved since the last update, kept at 0xa20, rounds the distance
    # with the constants 0 and 0.5 below, plays foley type 5 (slot +0x384) beyond 25 and keeps the new point.
    (0x6a82e6, "8b45c005200a00008945c48d4df4518b4dc081e9503b00008b55c08b82b0c4ffffff50408945c88b4dc88b55c48b012b0289"
               "45e08b4dc88b55c48b41042b42048945e48b4de4894dd88b55e08955dc8b45d80faf45d88b4ddc0faf4ddc03c8894dbcdb45"
               "bc83ec08dd1c24e8a8cd000083c408"),
    (0x6a83f6, "837dd4197e1c6aff6a058b4dc081e9503b00008b55c08b82b0c4ffffff9084030000"),
    (0x6a8418, "8d4dec518b4dc081e9503b00008b55c08b82b0c4ffffff50408b088b50048b45c08988200a00008990240a0000"),
    # AlpoSprite::GetDropped, whose branch the update takes between those, also needs a pointer at 0x44f0.
    (0x4100a9, "8b45f88b108b4df8ff928c020000f7d81bc04025ff00000085c0741b8b45f88b88f0440000894dfc837dfc007409c745f40100"
               "0000eb07c745f400000000"),
    # ToySprite3D::RunClicksDropped rests a toy let go at a speed (slot +0x358) of 30 or less, Rest(true), and tosses a
    # faster one.
    (0x67b00a, "ff9258030000dc1db8136e00dfe0f6c441750a8b4df0e81f230000eb0a6a018b4df0e88e230000"),
    # ToySprite3D::RunUpdate tosses a toy faster than 30 that has bounced (GetBounced, slot +0x2a4) and otherwise rests
    # one of friction 3, Rest(false).
    (0x67ac1e, "ff9258030000dc1db8136e00dfe0f6c44175318b4dc081e9503b00008b45c08b90b0c4ffffff92a402000025ff00000085c0"
               "740e8b4dc081e9503b0000e8e4260000eb2f6a0a8b4dc081e9503b00008b45c08b90b0c4ffffff923802000083f80375106a"
               "008b4dc081e9503b0000e82e270000"),
    # ToySprite3D::Toss sets friction 3 and drifts the roll fudger by 16 + (rand() >> 2) % 16 each update, against
    # the roll when an earlier draw is even (SetDriftTarget).
    (0x67d34d, "6a036a0a8b45f88b108b4df8ff923c020000ff152c846c00c1f8028945fcff152c846c00c1f802250f00008079054883c8f0"
               "4083c0108b4dfc81e10100008079054983c9fe41f7d91bc983e10283c1ff0fafc150ba0100000069d2b80000008b45f88d8c"
               "10d0010000e88912e3ff"),
    # ToySprite3D::Rest sets friction 40 and aims the rotation at GetRestingX, Y and Z (SetXYZRotation, slot +0x184).
    (0x67d3c6, "6a286a0a8b45fc8b108b4dfcff923c0200006a008a4508508b4dfc8b118b4dfcff923c040000508a4508508b4dfc8b118b4dfc"
               "ff9238040000508a4508508b4dfc8b118b4dfcff9234040000508b45fc8b108b4dfcff9284010000"),
    # ScriptSprite::InitScriptSprite makes fudger 1 the angle fudger "roll" with SetDefaultAimRate(1000, 3, 90, 0) ...
    (0x4d0fa3, "6a0168446f7800b80100000069c0b80000008b4dac8d8c01d0010000e81ed4fdff6a006a5a6a0368e8030000ba0100000069d2"
               "b80000008b45ac8d8c10d0010000e880d5fdff"),
    (0x786f44, "726f6c6c00"),
    # ... and ScriptSprite::ScriptSprite gives the swing the length 147 and the damping at 0x6cc098.
    (0x4cf750, "c781d0330000930000008b953cffffffa198c06c008982d83300008b0d9cc06c00898adc330000"),
    # Fudger::SetAimTarget sets the target and mode 2, normalized for an angle fudger, and leaves the speed.
    (0x4ae50e, "8b45fc8b4d088948108b55fcc74208020000008b45fc83380174118b4dfc8339027409c745f800000000eb07c745f80100000"
               "08b55f881e2ff00000085d274158b45fc8b481051e8bca6040083c4048b55fc894210"),
    # Fudger::DoFudgeModeSwing takes 10 over the length, the target's move since the last one (0x10 less 0x9c) and
    # the roll in radians.
    (0x4af0f4, "db80a8000000dc3dc8bc6c00dd5de48b4dd48b55d48b41102b829c0000008945ecdb4508dc0db8137c00dd5df8"),
    # The static initializers after Fudger::InternalUpdate store 256 / 2ֿ€ at 0x7c13a8 and 2ֿ€ / 256 at 0x7c13b8.
    (0x4af476, "dd05508a6c00dc35a8bc6c00dd1da8137c00"), (0x4af497, "dd05a8bc6c00dc35508a6c00dd1db8137c00"),
)
RATTLE_CONSTANTS = {0x6cbcc8: 10.0, 0x6cc098: 0.2, 0x6e13b8: 30.0, 0x6cbca8: 2 * math.pi, 0x6c8a50: 256.0,
                    0x6c8bc8: 0.0, 0x6cae98: 0.5, 0x6d3a98: 20.0, 0x6caec8: 2 * math.pi, 0x6caee8: 1.0}
# The Rattle's module, by virtual address at its image base 0x10000000.
RATTLE = "Resource/Toyz/Rattle.toy"
# GetRestingX and GetRestingY, the same routine, give 0 for Rest(true). For Rest(false) they draw -8 to 8 when an
# earlier draw is odd and 120 to 136, turned over by NormalizeAngleFunc, when it is even.
RATTLE_RESTING_TURN = (
    "8a4424045684c0740633c05ec204008b35e0340010ffd6c1f802250100008079054883c8fe407416ffd6c1f80299b9110000"
    "005ef7f98bc283e808c20400ffd6c1f80299b911000000f7f983c27852ff152030001083c4045ec20400")
RATTLE_CODE = (
    # Its constructor builds Babyz.exe's Sprite_Rattle and gives it the vtable at 0x10003600.
    (0x100014c3, "ff15b83400108b8630010000c70600360010"),
    # InitToyExtraCode gives a new Rattle the type 45, adjective 6 at 0 and the flavor 8 ...
    (0x10001181, "6a2d6a028bceff903c0200008b166a006a068bceff923c0200008b066a086a078bceff903c020000"),
    # ... the friction 40 ...
    (0x100011eb, "6a286a0a8bceff923c020000"),
    # ... and a bounce of 45 + (rand() >> 2) % 11.
    (0x1000124d, "8b1effd7c1f80299b90b000000f7f98bce83c22d526a1aff933c020000"),
    # PlayFoleySound plays nothing until the shell counter passes 1, plays foley types 0, 1 and 5 itself and passes
    # the others to AlpoSprite::PlayFoleySound ...
    (0x10001290, "a13c30001083ec28568bf18b085783b97c060000010f8e8e0000008b4c24348bc183e800745a48741b83e8047452"
                 "8b542438"),
    # ... a slow drop, type 1, plays its slot 0 or 1 (PickFrom2), then flavor 8's drop through AlpoSprite ...
    (0x100012d4, "8b3e6a006a006a646a006a016a00ff153430001083c4088bce508d44241c50ff97800300008b4c2438516a018bceff1538"
                 "300010"),
    # ... and a pickup or a shake, types 0 and 5, one of its slots 2 to 5 (PickFrom4).
    (0x10001310, "8b3e6a006a006a646a006a056a046a036a02ff153030001083c4108d54242c8bce5052ff9780030000"),
    # UpdateSwing swings the roll fudger (0x288) under the point of the sprite that holds the toy (0x3a54) ...
    (0x10001350, "83ec08568bf18b8e543a000085c90f84ac0000008b01538d5424085752ff50408b388b58048a86ce330000"),
    # ... toward its x, with the swing's length and damping.
    (0x100013af, "8b86dc3300008b8ed83300008b96d0330000508a86cc330000515250578b3d403000108d8e88020000ffd7"),
    # The holder's y, divided by XBallz +0xbac0 with signed integer division, drives the YZ fudger.
    (0x100013da, "8b8edc3300008b96d83300008b86d0330000518a8ecd33000052508bc3518b8e1837000099f7b9c0ba00008d8e4003000050ffd7"),
    (0x10001570, RATTLE_RESTING_TURN), (0x100015d0, RATTLE_RESTING_TURN),
    # GetRestingZ, the roll that Rest aims at, draws -8 + (rand() >> 2) % 17.
    (0x10001630, "ff15e0340010c1f80299b911000000f7f98bc283e808c20400"),
)
# The routines of its vtable at 0x10003600 that are its own, and the imports it calls.
RATTLE_SLOTS = {0x19c: 0x10001350, 0x384: 0x10001290, 0x3e8: 0x10001120, 0x434: 0x10001570, 0x438: 0x100015d0,
                0x43c: 0x10001630}
RATTLE_IMPORTS = {0x10003038: "?PlayFoleySound@AlpoSprite@@UAEXW4EFoleySound@@W4EFlavor@@@Z",
                  0x10003034: "?PickFrom2@@YAHHH@Z", 0x10003030: "?PickFrom4@@YAHHHHH@Z",
                  0x10003040: "?SetSwingTarget@Fudger@@QAEXJ_NHN@Z", 0x10003020: "?NormalizeAngleFunc@@YAHH@Z",
                  0x100034b8: "??0Sprite_Rattle@@QAE@XZ", 0x100034e0: "rand"}
RATTLE_ROWS = ["rattledrop1.wav", "rattledrop2.wav", "rattle1.wav", "rattle2.wav", "rattle3.wav", "rattle4.wav"]
# The saved Playroom's Rattle lies at its larger first-fill rectangle. The smaller layout's is centred on (553, 482).
PLAYROOM_RATTLE = {False: (340, 617, 430, 663), True: (508, 459, 598, 505)}
# The Floor Piano's module, by virtual address at its image base 0x10000000 (babyz/toys.md#the-floor-piano).
PIANO = "Resource/Toyz/Floor Piano.toy"
PIANO_CODE = (
    # The factory builds the toy with the module's copy of Sprite_Piano's constructor, then gives it the module's own
    # vtables: the main one at 0x100035d0 and the Host part's at 0x10003598.
    (0x10001cc3, "e858f4ffff8b8630010000c706d0350010c786503b000098350010c786883d0000883500108b4804c78431300100007835"
                 "0010"),
    # The constructor clears the flag of a playing key (0x4598), the key (0x459c), the count of keys played (0x45a0)
    # and the hit timer (0x45a4).
    (0x10001196, "889e98450000899e9c450000"), (0x10001203, "899ea0450000899ea4450000"),
    # InitToyExtraCode gives a new piano the type 37, adjective 6 at 5, the flavor 8, the size 100, adjective 9 at 50,
    # the friction 50, adjectives 19, 23 and 24 at 10, the bounce 10 and NiceNoisy at 100 (SetAdjValue, slot +0x23c),
    # without a draw.
    (0x10001b70, "8a4424045684c08bf10f84980000008b066a256a02ff903c0200008b166a056a068bceff923c0200008b066a086a078bceff"
                 "903c0200008b166a646a088bceff923c0200008b066a326a098bceff903c0200008b166a326a0a8bceff923c0200008b066a"
                 "0a6a138bceff903c0200008b166a0a6a178bceff923c0200008b066a0a6a188bceff903c0200008b166a0a6a1a8bceff923c"
                 "0200008b066a646a228bceff903c020000"),
    # FixRects, for a piano in an Area (__RTDynamicCast from Host to Area), keeps the top quarter of the draw rectangle
    # (slot +0x38) as the grab rectangle at 0x443c and lays the seven keys from 0x4528, 16 bytes each: from 11, 36, 57,
    # 77, 97, 117 and 137 pixels right of the left edge to 35, 56, 76, 96, 116, 136 and 158, and 44 rows down from the
    # top. Elsewhere it clears the grab rectangle.
    (0x100012c3, "8b86f04300003bc30f844501000053682083001068088300105350e8d50b000083c4143bc30f84280100008b06578bceff50"
                 "388bd08b0a8b7a048bdf8b42088b520c8986444400008bc28996484400002bc3898e3c4400009983e20389be4044000003c2"
                 "8d51238996304500008d51248996384500008d51388996404500008d51398996484500008d514c8996504500008d514d8996"
                 "584500008d51608996604500008d51618996684500008d5174c1f8028996704500008d517503c38996784500008986484400"
                 "008d91880000008d410b8996804500008986284500008d91890000008d472c81c19e00000089be2c45000089be3c45000089"
                 "be4c45000089be5c45000089be6c45000089be7c45000089be8c450000898634450000898644450000898654450000898664"
                 "450000898674450000898684450000899688450000898e904500008986944500005f5e5bc20400"),
    (0x10001416, "899e3c440000899e40440000899e44440000899e48440000"),
    # RunUpdate runs ToySprite's, gives a piano that nothing grabs (0x44e0) the depth offset -40,000 (0x43f8), lowers
    # the count of keys played on every 14th shell update, stops the keys when the hit timer is 1 and counts the timer
    # down to 0.
    (0x10001440, "568bf1ff15683000108b869009000085c0750ac786a8080000c063ffffa1643000108b088b817c060000b90e00000099f7f9"
                 "85d275118b86500a000085c07e07488986500a000083be540a0000017569558b2d60300010578bbe640900006834830010"
                 "8bcfffd56685c07c1268348300108bcfffd5508bcfff155c3000108bbe6409000068348300108bcfffd56685c07c146a00"
                 "68348300108bcfffd5508bcfff15583000105fc7864c0a000000000000c686480a0000005d8b8e540a0000498bc1898e54"
                 "0a000085c07f0ac786540a0000000000005ec3"),
    # RunClicks plays the keys only while nothing grabs the piano (slot +0x28c), the hand neither grabs nor stops a
    # sprite (s_UserGrab, s_UserStop) and the piano lies in an Area ...
    (0x10001520, "83ec10535556578bf9897c24108b87b0c4ffff8dafb0c4ffff8bcdff908c02000085c00f85660200008b0d7c30001033db39"
                 "590c0f85550200008b1578300010395a0c0f85460200008b85f04300003bc30f843802000053682083001068088300105350"
                 "e82f09000083c4143bc30f841b020000"),
    # ... and while a key plays, with the button held (g_ShlGlobals 0x5f6, and 0x5f7 for the last update) it plays the
    # key under the hand (0x614, 0x618) when that is another key, and stops the keys once the hand leaves the draw
    # rectangle. A released button stops them, and a new press does nothing ...
    (0x10001594, "8a87480a00003ac3a1643000108b308a86f60500000f843d0100003ac38a86f70500000f840b0100008b55003ac38bcd0f84"
                 "37010000ff52388b8e140600008b103bca0f8c8f0000003b48080f8d860000008bb6180600008b48043bf17c793b700c7d74"
                 "8b0d6430001032c033f681c7d80900008b118b8a14060000894c24188b92180600008954241c3ac3751b8d4424188bcf50e8"
                 "020800004683c71083fe077ce73ac3750233f63bf3897424140f84660100008b4c24103bb14c0a00000f84560100008b1574"
                 "3000108d4c24148b025051e93c0100008bb5b44400008b3d6030001068348300108bceffd76685c07c1268348300108bce"
                 "ffd7508bceff155c3000108b8db4440000536834830010ff15703000108b4c2410899d9c450000889d98450000ff156c30"
                 "00105f5e5d5b83c410c33ac30f84df0000008bb5b44400008b3d6030001068348300108bceffd76685c07caeeb9a"),
    # ... and while none plays, a new press in the draw rectangle plays the key under it, and a held button nothing.
    # Every path ends in AlpoSprite::RunClicks.
    (0x100016ec, "3ac30f84bb000000389ef7050000741a8b55008bcdff52388b4c2410ff156c3000105f5e5d5b83c410c38b45008bcdff50"
                 "388b8e140600008b103bca0f8c810000003b48087d7c8bb6180600008b48043bf17c6f3b700c7d6a8b156430001032c98b"
                 "0233d28bb0140600008bb8180600008b44241005dc0900003acb75283b70fc7c123b70047d0d3b387c093b78087d04b101"
                 "eb0232c94283c01083fa077cda3acb750233d23bd38954241474158b0d743000108d4424148b1152508bcde8910000008b"
                 "4c2410ff156c3000105f5e5d5b83c410c3"),
    # stop_playing_keys cuts to RestingA and clears the flag and the key.
    (0x100017d0, "558b2d60300010568bf15768348300108bbeb44400008bcfffd56685c07c1268348300108bcfffd5508bcfff155c300010"
                 "8bbeb444000068348300108bcfffd56685c07c146a0068348300108bcfffd5508bcfff1558300010c7869c450000000000"
                 "00c68698450000005f5e5dc3"),
    # play_key plays slot key - 1 of the piano's list (PlaySoundIndex, slot +0x380), counts the key and sends event 13
    # to every character, or event 17 with every third key, then cuts to the key's group through the jump table ...
    (0x10001840, "83ec148d54240053558b6c2420568bf1578b4d006a008b066a006a64496a0051528bceff90800300008b8ea0450000418bc1"
                 "898ea045000083f8037c168b44242c6a005056c786a0450000000000006a11eb0a8b4c242c6a0051566a0dff1580300010"
                 "8b450083c4104883f8060f8734020000ff2485041b0010"),
    (0x10001b04, "ba1800100a1900105a190010aa190010fa1900104a1a0010931a0010"),
    # ... the first key's case shows Key1 ...
    (0x100018ba, "8bbeb44400008b1d6030001068708300108bcfffd36685c07c1268708300108bcfffd3508bcfff155c3000108bbeb44400"
                 "0068708300108bcfffd36685c00f8ce90100006a006870830010e9d0010000"),
    # ... and every case ends by keeping the key as the one that plays.
    (0x10001ad3, "6a0068408300108bcfffd3508bcfff15583000108b5500c686984500000189969c4500005f5e5d5b83c414c20800"),
    # SetUsed plays a key of 1 + rand() % 7 and HitPiano the key it is given, and both set the hit timer to 4.
    (0x10001230, "51568bf1ff15bc34001099b907000000f7f98d4424048bce42895424048b54240c5250e8e8050000c786a4450000040000"
                 "005e59c20400"),
    (0x10001270, "8b442408568bf1508d4c240c518bcee8bc050000c786a4450000040000005ec20800"),
    (0x10001eb8, "ff25b8340010"),
)
# The names that code reads: the type names of the dynamic cast, RestingA and the seven keys.
PIANO_STRINGS = {0x10008310: ".?AVHost@@", 0x10008328: ".?AVArea@@", 0x10008334: "RestingA", 0x10008340: "Key7",
                 0x10008348: "Key6", 0x10008350: "Key5", 0x10008358: "Key4", 0x10008360: "Key3", 0x10008368: "Key2",
                 0x10008370: "Key1"}
# The routines of its main vtable and of its Host part's that are its own ...
PIANO_SLOTS = {0x100035d0: {0x268: 0x100012a0, 0x354: 0x10001230, 0x3e8: 0x10001b70},
               0x10003598: {0x0: 0x10001520, 0x8: 0x10001440}}
# ... the slots that hold Babyz.exe's routines through the module's import thunks ...
PIANO_INHERITED = {0x38: "?GetDrawRect@XSprite@@UBEABU?$XTRect@HJ@@XZ",
                   0x250: "?RunClicksGrabbed@ToySprite@@UAEXPBD@Z", 0x254: "?RunClicksDropped@ToySprite@@UAEXPBD0@Z",
                   0x28c: "?GetGrabbing@AlpoSprite@@UBEPAV1@XZ",
                   0x2e8: "?GetHoldMagic@AlpoSprite@@UBE?AU?$XTPoint@H@@XZ",
                   0x380: "?PlaySoundIndex@AlpoSprite@@UBE?AVDxSHandle@@H_NHHH@Z",
                   0x384: "?PlayFoleySound@AlpoSprite@@UAEXW4EFoleySound@@W4EFlavor@@@Z"}
# ... and the imports its code calls.
PIANO_IMPORTS = {0x10003044: "??0ToySprite@@QAE@XZ", 0x10003058: "?PushGroup@Filmstrip@@QAEXF_N@Z",
                 0x1000305c: "?JumpCut@Filmstrip@@QAEXF@Z", 0x10003060: "?GetCommentIndex@Filmstrip@@QBEFPBD@Z",
                 0x10003064: "?g_ShlGlobals@@3PAVCShlGlobals@@A", 0x10003068: "?RunUpdate@ToySprite@@UAEXXZ",
                 0x1000306c: "?RunClicks@AlpoSprite@@UAEXXZ", 0x10003070: "?PushGroup@Filmstrip@@QAEXPBD_N@Z",
                 0x10003074: "?g_CursorSprite@@3PAVCursorSprite@@A",
                 0x10003078: "?s_UserStop@AlpoSprite@@2V?$XTSmartPtr@PAVAlpoSprite@@@@A",
                 0x1000307c: "?s_UserGrab@AlpoSprite@@2V?$XTSmartPtr@PAVAlpoSprite@@@@A",
                 0x10003080: "?PushEventToAllChrz@@YAXW4EventName@@PAVAlpoSprite@@11@Z",
                 0x100034b8: "__RTDynamicCast", 0x100034bc: "rand"}
PIANO_ROWS = [f"piano{n}.wav" for n in range(7, 0, -1)]
PLASTIC_PICKUPS = ["fo_pickplastic04.wav", "fo_pickplastic05.wav", "fo_pickplastic06.wav"]
PIANO_EXE_CODE = (
    # AlpoSprite::SetGrabbing keeps a sprite's depth offset at 0x43fc and gives a grabbed sprite 10,000, and a release
    # gives the kept one back.
    (0x642cfe, "8b88f8430000898afc4300008b55d0c782f843000010270000"),
    (0x642de5, "837d080075148b4dd08b55d08b82fc4300008981f8430000"),
    # AlpoSprite::PlayFoleySound gives flavor 8 a pickup, type 0, from global slot 42 + (rand() >> 2) % 3.
    (0x643865, "6a008b85a4fdffff83c00850ff152c846c00c1f80299b903000000f7f983c22a528d55ec52b920847c00e86bf1eaff"),
)
# The saved Playroom's Floor Piano lies at its first-fill rectangle, with the adjectives that InitToyExtraCode sets.
PLAYROOM_PIANO = (807, 495, 970, 539)
PIANO_ADJECTIVES = {2: 37, 6: 5, 7: 8, 8: 100, 9: 50, 10: 50, 19: 10, 23: 10, 24: 10, 26: 10, 34: 100}
# The slots of Babyz.exe's Sprite_Piano whose routines the module's own replace, and ToySprite's for the Host part.
PIANO_EXE_SLOTS = {
    "??_7Sprite_Piano@@6BXSound@@@": {0x268: "?FixRects@Sprite_Piano@@UAEX_N@Z",
                                      0x354: "?SetUsed@Sprite_Piano@@UAEXPAVAlpoSprite@@@Z"},
    "??_7Sprite_Piano@@6BHost@@@": {0x0: "?RunClicks@Sprite_Piano@@UAEXXZ", 0x8: "?RunUpdate@Sprite_Piano@@UAEXXZ"},
    "??_7ToySprite@@6BHost@@@": {0x0: "?RunClicks@AlpoSprite@@UAEXXZ", 0x8: "?RunUpdate@ToySprite@@UAEXXZ"},
}
# The Drum's module, by virtual address at its image base 0x10000000 (babyz/toys.md#the-drum).
DRUM = "Resource/Toyz/Drum.toy"
DRUM_CODE = (
    # The factory builds the toy with the module's copy of Sprite_Drum's constructor, then gives it the module's own
    # vtables: the main one at 0x100035e0 and the Host part's at 0x100035a8.
    (0x10001983, "e898f7ffff8b8630010000c706e0350010c786503b0000a8350010c786883d0000983500108b4804c7843130010000883500"
                 "10"),
    # The constructor clears the head rectangle (0x4528) and the count of beats (0x4538).
    (0x100011f3, "89be2845000089be2c45000089be3045000089be3445000089be38450000"),
    # InitToyExtraCode gives a new drum the type 25, adjective 6 at 0, the flavor 8 and the size 100, draws adjective 9
    # from 60 to 70, the friction from 60 to 64, adjective 19 from 50 to 60, 23 from 15 to 25, 24 from 20 to 30 and the
    # bounce from 50 to 60, each as its lowest value plus (rand() >> 2) % its count, and sets NiceNoisy to 100
    # (SetAdjValue, slot +0x23c).
    (0x100017d0, "8a4424045684c08bf10f84fc0000008b0653576a196a02ff903c0200008b166a006a068bceff923c0200008b066a086a078b"
                 "ceff903c0200008b166a646a088bceff923c0200008b3dc03400108b1effd7c1f80299b90b000000f7f98bce83c23c526a09"
                 "ff933c0200008b1effd7c1f80299b905000000f7f98bce83c23c526a0aff933c0200008b1effd7c1f80299b90b000000f7f9"
                 "8bce83c232526a13ff933c0200008b1effd7c1f80299b90b000000f7f98bce83c20f526a17ff933c0200008b1effd7c1f802"
                 "99b90b000000f7f98bce83c214526a18ff933c0200008b1effd7c1f80299b90b000000f7f98bce83c232526a1aff933c0200"
                 "008b166a646a228bceff923c0200005f5b5ec20800"),
    # FixRects, for a drum in an Area (__RTDynamicCast from Host to Area) or held by a character (slot +0x18) whose
    # control sprite (slot +0x174) it is, keeps the draw rectangle (slot +0x38) without its top third as the grab
    # rectangle at 0x443c, and as the head at 0x4528 the part from the top to a third of the way into the grab
    # rectangle. Elsewhere it clears both.
    (0x10001230, "53568bf1578b06ff900c03000033db84c07506385c2410740b8b16538bceff92100300008b86f04300003bc3741d53682083"
                 "001068088300105350e8d208000083c4143bc30f858a0000008b86f04300003bc3741953682083001068088300105350e8ab"
                 "08000083c4143bc3753156ff15583000108bf883c4043bfb74218b078bcfff501884c074168b178bcfff92740100003bc675"
                 "08399ffc3900007436899e3c440000899e40440000899e44440000899e48440000899e28450000899e2c450000899e304500"
                 "00899e344500005f5e5bc204008b068bceff50388b08898e3c4400008b50088996444400008b4804898e404400008b500c8b"
                 "f98bca2bcfb856555555899648440000f7e98bc28bcec1e81f03d003d78996404400008b16ff52388b08898e284500008b50"
                 "088996304500008b4804898e2c4500008b500c8996344500008bbe404400008b8e48440000b8565555552bcff7e98bc2c1e8"
                 "1f03d003d75f8996344500005e5bc20400"),
    # RunUpdate runs ToySprite's and lowers the count of beats on every 28th shell update.
    (0x100013a0, "568bf1ff1560300010a15c3000108b088b817c060000b91c00000099f7f985d275118b86e809000085c07e07488986e80900"
                 "005ec3"),
    # RunClicks beats the drum while nothing grabs it (slot +0x28c), it lies in an Area and no sprite has stopped the
    # press (s_UserStop), or while a character holds it as above, and then only when the hand grabs nothing
    # (s_UserGrab) and the button is newly down (g_ShlGlobals 0x5f6, and 0x5f7 for the last update) ...
    (0x100013e0, "83ec18538bd955568b83b0c4ffff8db3b0c4ffff578bce895c2410ff908c0200008b2d5830001085c075328b86f043000085"
                 "c074286a00682083001068088300106a0050e81907000083c41485c0740d8b0d803000108b410c85c074688b86f043000085"
                 "c0741f6a00682083001068088300106a0050e8e706000083c41485c00f851802000056ffd58bf883c40485ff0f8408020000"
                 "8b178bcfff521884c00f84f90100008b078bcfff90740100003bc60f85e70100008b87fc39000085c00f85d90100008b0d7c"
                 "3000108b410c85c00f85c80100008b155c3000108b3a8a87f6"
                 "05000084c00f84b20100008a87f705000084c00f85a4010000"),
    # ... and with the hand (0x614, 0x618) on the head: it plays slot 0 of the drum's list (PlaySoundIndex, slot
    # +0x380), cuts to the Beats group and pushes it, counts the beat and sends event 13 to every character, or event 17
    # with every third beat ...
    (0x100014da, "8b87140600008b8bd80900003bc10f8cef0000003b83e00900000f8de30000008b87180600008b8bdc0900003bc10f8ccf00"
                 "00003b83e40900000f8dc3000000a1783000108b166a006a008b286a646a008d4424246a00508bceff92800300008bbeb444"
                 "00008b1d7430001068348300108bcfffd36685c07c1268348300108bcfffd3508bcfff15703000108b8eb44400006a006834"
                 "830010ff156c3000108b8e38450000418bc1898e3845000083f8037c2d6a0055566a11c7863845000000000000ff15683000"
                 "108b5c242083c4108bcbff15643000105f5e5d5b83c418c36a0055566a0dff15683000108b5c242083c4108bcbff15643000"
                 "105f5e5d5b83c418c3"),
    # ... and a press elsewhere in the draw rectangle of a drum that a character holds takes it from the character
    # (DetachSprites(-1, 666), slot +0x4a8, then AttachedToGrabbing, slot +0x2f8). Every path ends in
    # AlpoSprite::RunClicks.
    (0x100015dd, "8b168bceff52388b8f140600008b103bca0f8c8a0000003b48080f8d810000008bbf180600008b48043bf97c743b780c7d6f"
                 "8b86f043000085c0741b6a00682083001068088300106a0050e81505000083c41485c0754a56ffd58bf883c40485ff743e8b"
                 "078bcfff501884c074338b178bcfff92740100003bc675258b87fc39000085c0751b8b07689a0200006aff8bcfff90a80400"
                 "008b168bceff92f80200008bcbff15643000105f5e5d5b83c418c3"),
)
# The names that code reads: the type names of the dynamic cast and the group of a beat.
DRUM_STRINGS = {0x10008310: ".?AVHost@@", 0x10008328: ".?AVArea@@", 0x10008334: "Beats"}
# The routines of its main vtable and of its Host part's that are its own ...
DRUM_SLOTS = {0x100035e0: {0x268: 0x10001230, 0x3e8: 0x100017d0}, 0x100035a8: {0x0: 0x100013e0, 0x8: 0x100013a0}}
# ... the slots that hold Babyz.exe's routines through the module's import thunks ...
DRUM_INHERITED = {0x38: "?GetDrawRect@XSprite@@UBEABU?$XTRect@HJ@@XZ",
                  0x250: "?RunClicksGrabbed@ToySprite@@UAEXPBD@Z", 0x254: "?RunClicksDropped@ToySprite@@UAEXPBD0@Z",
                  0x28c: "?GetGrabbing@AlpoSprite@@UBEPAV1@XZ",
                  0x2e8: "?GetHoldMagic@Sprite_Drum@@UBE?AU?$XTPoint@H@@XZ",
                  0x2f8: "?AttachedToGrabbing@AlpoSprite@@UAEXXZ",
                  0x2fc: "?GetGrabRect@AlpoSprite@@UBEABU?$XTRect@HJ@@XZ",
                  0x380: "?PlaySoundIndex@AlpoSprite@@UBE?AVDxSHandle@@H_NHHH@Z",
                  0x384: "?PlayFoleySound@AlpoSprite@@UAEXW4EFoleySound@@W4EFlavor@@@Z"}
# ... and the imports its code calls.
DRUM_IMPORTS = {0x10003044: "??0ToySprite@@QAE@XZ", 0x10003058: "?GetSpriteHoldingThis@@YAPAVAlpoSprite@@PAV1@@Z",
                0x1000305c: "?g_ShlGlobals@@3PAVCShlGlobals@@A", 0x10003060: "?RunUpdate@ToySprite@@UAEXXZ",
                0x10003064: "?RunClicks@AlpoSprite@@UAEXXZ",
                0x10003068: "?PushEventToAllChrz@@YAXW4EventName@@PAVAlpoSprite@@11@Z",
                0x1000306c: "?PushGroup@Filmstrip@@QAEXPBD_N@Z", 0x10003070: "?JumpCut@Filmstrip@@QAEXF@Z",
                0x10003074: "?GetCommentIndex@Filmstrip@@QBEFPBD@Z", 0x10003078: "?g_CursorSprite@@3PAVCursorSprite@@A",
                0x1000307c: "?s_UserGrab@AlpoSprite@@2V?$XTSmartPtr@PAVAlpoSprite@@@@A",
                0x10003080: "?s_UserStop@AlpoSprite@@2V?$XTSmartPtr@PAVAlpoSprite@@@@A",
                0x100034c0: "rand", 0x100034c4: "__RTDynamicCast"}
# The slots of Babyz.exe's Sprite_Drum whose routines the module's own replace, and its hold point.
DRUM_EXE_SLOTS = {
    "??_7Sprite_Drum@@6BXSound@@@": {0x268: "?FixRects@Sprite_Drum@@UAEX_N@Z",
                                     0x2e8: "?GetHoldMagic@Sprite_Drum@@UBE?AU?$XTPoint@H@@XZ"},
    "??_7Sprite_Drum@@6BHost@@@": {0x0: "?RunClicks@Sprite_Drum@@UAEXXZ", 0x8: "?RunUpdate@Sprite_Drum@@UAEXXZ"},
}
# Slot +0x18 of a baby's main vtable and of the hand's, which FixRects and RunClicks ask of the drum's holder.
HOLDER_SLOTS = {"??_7BabySprite@@6BXSound@@@": 0x67e920, "??_7CursorSprite@@6BXSound@@@": 0x419810}
DRUM_EXE_CODE = (
    # Sprite_Drum::GetHoldMagic answers (300, 300).
    (0x598b90, "558bec83ec0c894df4c745f82c010000c745fc2c010000"),
    # AlpoSprite::RunAlways sets byte 0x4428, at 0x8d8 of the Host part, in each update ...
    (0x640d2b, "c681d808000001"),
    # ... AlpoSprite::UpdateFilmstripAndRect runs the filmstrip's update only while it is set, and clears it ...
    (0x641de8, "8a882844000085c90f84fc0000008b55dcc6822844000000"),
    # ... and ToySprite::RunUpdate runs AlpoSprite::RunUpdate, then UpdateFilmstripAndRect (slot +0x2d4) for a toy whose
    # adjective 5 is -1 (GetAdjValue, slot +0x238).
    (0x679c84, "558bec51894dfc8b4dfce80174fcff6a058b4dfc81e9503b00008b45fc8b90b0c4ffffff923802000083f8ff75188b4dfc81e9"
               "503b00008b45fc8b90b0c4ffffff92d4020000"),
    # A baby's slot +0x18 answers yes, and the hand's no.
    (0x67e920, "558bec51894dfcb0018be55dc3"),
    (0x419810, "558bec51894dfc32c08be55dc3"),
)
DRUM_ROWS = ["bang.wav"]
# The saved Playroom's Drum lies at its larger first-fill rectangle. The smaller layout's is centred on (100, 407).
PLAYROOM_DRUM = {False: (672, 493, 738, 555), True: (67, 376, 133, 438)}
# The adjectives that InitToyExtraCode sets, adjective 5 at -1 for a 2D toy, and the ranges of those it draws.
DRUM_ADJECTIVES = {2: 25, 5: -1, 6: 0, 7: 8, 8: 100, 34: 100}
DRUM_DRAWS = {9: range(60, 71), 10: range(60, 65), 19: range(50, 61), 23: range(15, 26), 24: range(20, 31),
              26: range(50, 61)}
# Sprite_Doll's code in Babyz.exe (babyz/toys.md#the-dolls).
DOLL_EXE_CODE = (
    # The constructor holds a doll by ball 6 at 0x452c, clears the byte 0x45b4 and the done flag 0x45bd and makes
    # action 4 the resting action at 0x45b8.
    (0x69c681, "8b4de8c7812c450000060000008b55e8c682b4450000008b45e8c680bd450000008b4de8c781b845000004000000"),
    # InitToyExtraCode gives fudger 0, at 0x1d0, the aim rate (300, 2, 90, 0).
    (0x69c6e6, "6a006a5a6a02682c01000033d269d2b80000008b45f88d8c10d0010000e8611ee1ff"),
    # RunUpdate: ToySprite3D::RunUpdate, the aims of fudgers 1 and 2 at 0 below the speed 20, the held state for a doll
    # that the hand grabs, action 16 while a holder's slot +0x18 answers yes, a new pose once nothing holds a doll
    # that had it, and the state machine's update.
    (0x69cabb, "558bec83ec10894df48b4df4e82fe1fdff8b45f48b8890090000894dfc837dfc00754e8b55f4dd8210090000dc1d983a6d00"
               "dfe0f6c40174386a00b80100000069c0b80000008b4df48d8c0180c6ffffe8f519e1ff6a00ba0200000069d2b80000008b45"
               "f48d8c1080c6ffffe8d919e1ff8b0d74857c00894df88b55f481ea503b00003955f875218b45f483b8240a00000174156a01"
               "8b4df481e9503b0000e8c2000000e9910000008b4df481e9503b000051e815d0faff83c40485c074388b55f481ea503b0000"
               "52e8ffcffaff83c4048945f08b45f08b108b4df0ff521825ff00000085c0740f8b45f4c780680a000010000000eb438b4df4"
               "81e9503b000051e8c7cffaff83c40485c0752d8b55f483ba680a00001075218b4df481e9503b00008b45f48b90b0c4ffffff"
               "924c0400008b4df48981680a00008b4df481c1200a00008b55f48b82200a0000ff50108be55dc3"),
    # RunClicks runs AlpoSprite::RunClicks.
    (0x69cc0e, "558bec51894dfc8b4dfce88236faff8be55dc3"),
    # NewState changes the state and, for a state other than 1 and 2 with fudger 2 or the roll not at 0, clears the
    # holder and aligns them at 0 over 5 steps.
    (0x69cc21, "558bec83ec20894de08b4508508b4de081c1704500008b55e08b8270450000ff5014837d08010f8448010000837d08020f84"
               "3e0100008b4de08b91c03800008955fc837dfc0075168b45e08b88c4380000894df8837df8000f841601000068042f7b00e8"
               "a766daff83c404c745ec000000008b55e081c2483a00008955f08b45f08b4dec3b480c74578b55f08b420433c93b45f00f95"
               "c181e1ff00000085c974088b4df0e8e685d6ff8b55f08b45ec89420c837dec0074288b4dec8b91300100008b42048b4dec8d"
               "9401300100008955f48b45f4508b4df08b118b4df0ff52048b45e08b88c0380000894de8837de80074386a00ba0200000069"
               "d2b80000008b45e08d8c10d0010000e83519e1ff6a05b90200000069c9b80000008b55e08d8c0ad0010000e83619e1ff8b45"
               "e08b88c4380000894de4837de40074386a00ba0100000069d2b80000008b45e08d8c10d0010000e8eb18e1ff6a05b9010000"
               "0069c9b80000008b55e08d8c0ad0010000e8ec18e1ff8be55dc20400"),
    # Dispatch runs StateDollHeld (slot +0x448) in state 1 and StateDollResting (slot +0x444) in state 3.
    (0x69cd9b, "558bec83ec08894dfc8b45fc8b4804894df8837df801742a837df8037402eb428a550c528a4508508b4dfc81e9704500008b"
               "55fc8b8290baffffff9044040000eb208a4d0c518a5508528b4dfc81e9704500008b45fc8b9090baffffff92480400008be5"
               "5dc20800"),
    # StateDollResting pushes the resting action on entry and pops a frame in each update until the queue is done.
    (0x69ce03, "558bec83ec08894df88b450825ff00000085c074266a006aff8b4df88b91b8450000528b45f88b108b4df8ff92c40000008b"
               "45f8c680bd450000008b4d0c81e1ff00000085c97402eb2e8b55f833c08a82bd45000085c0751f8b4df8e8c806e4ff8945fc"
               "8b4dfc83e10185c9740a8b55f8c682bd450000018be55dc20800"),
    # StateDollHeld: on entry ResetStack(2, 5), action 7 and an aim of fudger 0 at its value plus rand2(-64, 64), on
    # exit an aim at rand2(-20, 20), and in each update a frame and ball 6 on the hand's point, or a resting pose and
    # state 3 once the hand lets go.
    (0x69ce81, "558bec83ec34894dcc8b450825ff00000085c00f84bc0000006a056a028b4dcc8b118b4dccff92980000008b45cc33c98a88"
               "b4450000f7d91bc983e1fd83c1078b55cc898ab84500006a006aff8b45cc8b88b8450000518b55cc8b028b4dccff90c40000"
               "008b4dccc681bd450000008b55cc33c08a82b445000085c075578b4dcc8b91bc3800008955e06a406ac0e851c2e5ff83c408"
               "8b4de003c851e8f4bce5ff83c4048945e033d269d2b80000008b45ccc6841004020000008b4de05133d269d2b80000008b45"
               "cc8d8c10d0010000e8af15e1ff8b4d0c81e1ff00000085c9744b8b55cc33c08a82b445000085c0753733c969c9b80000008b"
               "55ccc6840a04020000006a146aece8d7c1e5ff83c4085033c069c0b80000008b4dcc8d8c01d0010000e85c15e1ffe94f0100"
               "008b1574857c008955dc8b45dc3b45cc74386a056a028b4dcc8b118b4dccff92980000008b45cc8b108b4dccff924c040000"
               "8b4dcc8981b84500006a038b4dcce82ffcffffe9060100008b4dcce82d05e4ff8945fc8b55fc83e20185d274316a006aff8b"
               "45cc8b88b8450000518b55cc8b028b4dccff90c40000008b4dcce8fc04e4ff8945fc8b4dccc681bd450000008b55cc8b028b"
               "4dccff50388b08894dec8b50048955f08b4808894df48b500c8955f88b45cc8b8818370000894dd88b55cc33c08a82b44500"
               "00f7d81bc024fb83c006508d4dec518b55cc81c27c380000528d45e4508b4dd8e82a87deff33c9c1e1038b1558487c008b84"
               "0a180600002b45e88945d033c9c1e1038b1558487c008b840a140600002b45e48945d48b4dec034dd4894dec8b55f00355d0"
               "8955f08b45f40345d48945f48b4df8034dd0894df88d55ec528b45cc8b108b4dccff523c8be55dc20800"),
    # ChooseRestingPose answers action 3 at percentChance(25), otherwise 9 at a second percentChance(25), otherwise 4.
    (0x69d103, "558bec51894dfc6a198b45fc8b108b4dfcff929403000025ff00000085c07407b803000000eb256a198b45fc8b108b4dfcff"
               "929403000025ff00000085c07407b809000000eb05b8040000008be55dc3"),
    # XBallz::RotateBallPoint passes BallState offsets 0x40, 0x48, 0x44 and 0x4c to sRotatePoint ...
    (0x48743f, "8b550c83c2408955c88b45c88b480c518b55c88b4204508b4dc88b5108528b45c88b08518b550852e8baf7ffff"),
    # ... whose first angle turns x and z ...
    (0x486c2a, "837d0c00745d8b450c8b4d088b148594527c000faf51088b450c8b4d088b0485904e7c000faf012bd0c1fa088955fc8b4d0c"
               "8b55088b048d904e7c000faf42088b4d0c8b55088b0c8d94527c000faf0a03c1c1f8088b550889028b45088b4dfc894808"),
    # ... and ScriptSprite::UpdateFudgers keeps fudger 0 at offset 0x40, fudger 1 at 0x48 and fudger 2 at 0x44.
    (0x4e5b80, "8b88bc380000894de833d269d2b80000008b8584feffff8d8c10d0010000894de48b55e48b45e88942208b4de48379080075"
               "178b55e433c08a420485c0750b8b4de48b51208955dceb0f8b45e8508b4de4e8b796fcff8945dc8b8d84feffff81c17c3800"
               "00894de08b55e08b45dc8942408b8d84feffff8b91c43800008955d8b80100000069c0b80000008b8d84feffff8d9401d001"
               "00008955d48b45d48b4dd88948208b55d4837a080075178b45d433c98a480485c9750b8b55d48b42208945cceb0f8b4dd851"
               "8b4dd4e83d96fcff8945cc8b9584feffff81c27c3800008955d08b45d08b4dcc8948488b9584feffff8b82c03800008945c8"
               "b90200000069c9b80000008b9584feffff8d840ad0010000"),
)
# The slots of Babyz.exe's Sprite_Doll that Dispatch and RunUpdate call, and its Host part's RunClicks and RunUpdate.
DOLL_EXE_SLOTS = {
    "??_7Sprite_Doll@@6BXSound@@@": {0x444: "?StateDollResting@Sprite_Doll@@UAEX_N0@Z",
                                     0x448: "?StateDollHeld@Sprite_Doll@@UAEX_N0@Z",
                                     0x44c: "?ChooseRestingPose@Sprite_Doll@@UAEHXZ"},
    "??_7Sprite_Doll@@6BHost@@@": {0x0: "?RunClicks@Sprite_Doll@@UAEXXZ", 0x8: "?RunUpdate@Sprite_Doll@@UAEXXZ"},
}
# The small dolls have the same code, apart from the Clown Doll's foley and factory location. Check the vtables, the
# adjectives of InitToyExtraCode from the type to the bounce, Comforting at 100, and PlayFoleySound, which plays
# slot (rand() >> 2) % 7 of the doll's own list for foley types 0, 1 and 4.
SMALL_DOLL_CODE = (
    (0x100013af, "c70644260010c786503b00000c260010"),
    (0x1000115d, "6a186a028bceff923c0200008b066a006a068bceff903c0200008b166a0a6a078bceff923c0200008b066a4b6a088bceff90"
                 "3c0200008b3d082500108b1effd7c1f80299b90b000000f7f98bce83c237526a09ff933c0200008b166a286a0a8bceff923c"
                 "0200008b1effd7c1f80299b90b000000f7f983c25a52518bceff933c0200008b1effd7c1f80299b90b000000f7f98bce83c2"
                 "5a526a13ff933c0200008b1effd7c1f80299b90b000000f7f98bce83c24b526a14ff933c0200008b1effd7c1f80299b90b00"
                 "0000f7f98bce83c24b526a1aff933c020000"),
    (0x10001273, "6a646a1d8bceff923c020000"),
    (0x100012a0, "8b44240483ec1485c0568bf17c3c83f8017e0583f8047532578b3e6a006a006a646a00ff1508250010c1f80299b907000000"
                 "f7f98bce528d54241c52ff97800300005f5e83c414c208008b4c242051508bceff1530200010"),
)
# Clown Doll plays an extra slot 7 to 15 on a 75 percent chance before the normal slot 0 to 6.
CLOWN_CODE = (
    (0x100013ef, SMALL_DOLL_CODE[0][1]),
    *SMALL_DOLL_CODE[1:3],
    (0x100012a0, "8b44240483ec2885c0568bf17c7883f8017e0583f804756e8b0653576a4b8bceff90940300008b3d0825001084c074288b"
                 "1e6a006a006a646a00ffd7c1f80299b909000000f7f98bce83c207528d54242052ff93800300008b1e6a006a006a646a00"
                 "ffd7c1f80299b907000000f7f98bce528d54243452ff93800300005f5b5e83c428c208008b4c243451508bceff15302000"
                 "10"),
)
# The Big Teddy Bear's: its vtables, its adjectives, Comforting, the same PlayFoleySound and its own RunUpdate, which
# sets a speed above the 40.0 at 0x100025b8 to 40 and jumps to Sprite_Doll::RunUpdate.
BIG_TEDDY_CODE = (
    (0x100013af, "c7064c260010c786503b000014260010"),
    (0x10001153, "6a186a028bceff923c0200008b066a006a068bceff903c0200008b166a0a6a078bceff923c0200008b066a646a088bceff90"
                 "3c0200008b166a646a098bceff923c0200008b066a646a0a8bceff903c0200008b3d082500108b1effd7c1f80299b90b0000"
                 "00f7f983c25a52518bceff933c0200008b1effd7c1f80299b90b000000f7f98bce83c25a526a13ff933c0200008b1effd7c1"
                 "f80299b90b000000f7f98bce83c24b526a14ff933c0200008b166a006a1a8bceff923c020000"),
    (0x1000122e, "6a646a1d8bceff923c020000"),
    (0x10001270, "8b44240483ec1485c0568bf17c3c83f8017e0583f8047532578b3e6a006a006a646a00ff1508250010c1f80299b907000000"
                 "f7f98bce528d54241c52ff97800300005f5e83c414c208008b4c242051508bceff1530200010"),
    (0x100012d0, "dd8110090000dc1db8250010dfe0f6c4417514c7811009000000000000c7811409000000004440ff2534200010"),
)
# Each doll's module, code, main and Host part vtables, own slots by table (0 main, 1 Host part), sound list, saved
# room and the adjectives that InitToyExtraCode sets.
DOLLS = {
    "Teddy Bear": ("Resource/Toyz/Teddy Bear.toy", SMALL_DOLL_CODE, (0x10002644, 0x1000260c),
                   {(0, 0x3e8): 0x10001120, (0, 0x384): 0x100012a0},
                   ("SOUNDS_DOLL_T1", [f"teddy{n:02}.wav" for n in range(1, 8)]), "Family Room",
                   {2: 24, 6: 0, 7: 10, 8: 75, 10: 40, 29: 100}),
    "Brown Rag Doll": ("Resource/Toyz/Brown Rag Doll.toy", SMALL_DOLL_CODE, (0x10002644, 0x1000260c),
                       {(0, 0x3e8): 0x10001120, (0, 0x384): 0x100012a0},
                       ("SOUNDS_DOLL_T6", [f"doll6_{n:02}.wav" for n in range(1, 8)]), "Attic",
                       {2: 24, 6: 0, 7: 10, 8: 75, 10: 40, 29: 100}),
    "Clown Doll": ("Resource/Toyz/Clown Doll.toy", CLOWN_CODE, (0x10002644, 0x1000260c),
                   {(0, 0x3e8): 0x10001120, (0, 0x384): 0x100012a0},
                   ("SOUNDS_DOLL_T4", [f"doll4_{n:02}.wav" for n in range(1, 8)]
                    + [f"clowndoll{n}.wav" for n in range(1, 10)]), None, None),
    "Panda Bear": ("Resource/Toyz/Panda Bear.toy", SMALL_DOLL_CODE, (0x10002644, 0x1000260c),
                   {(0, 0x3e8): 0x10001120, (0, 0x384): 0x100012a0},
                   ("SOUNDS_DOLL_T3", [f"doll3_{n:02}.wav" for n in range(1, 8)]), "Nursery",
                   {2: 24, 6: 0, 7: 10, 8: 75, 10: 40, 29: 100}),
    "Pink Rag Doll": ("Resource/Toyz/Pink Rag Doll.toy", SMALL_DOLL_CODE, (0x10002644, 0x1000260c),
                      {(0, 0x3e8): 0x10001120, (0, 0x384): 0x100012a0},
                      ("SOUNDS_DOLL_T5", [f"doll5_{n:02}.wav" for n in range(1, 8)]), "Nursery",
                      {2: 24, 6: 0, 7: 10, 8: 75, 10: 40, 29: 100}),
    "Big Teddy Bear": ("Resource/Toyz/Big Teddy Bear.toy", BIG_TEDDY_CODE, (0x1000264c, 0x10002614),
                       {(0, 0x3e8): 0x10001120, (0, 0x384): 0x10001270, (1, 0x8): 0x100012d0},
                       ("SOUNDS_DOLL_T2", [f"bigteddy{n:02}.wav" for n in range(1, 8)]), "Playroom",
                       {2: 24, 6: 0, 7: 10, 8: 100, 10: 100, 26: 0, 29: 100}),
}
# The slots of the modules' tables that reach Babyz.exe through import thunks, and the Panda Bear's and the Pink Rag
# Doll's RunUpdate.
DOLL_INHERITED = {
    (0, 0x3c): "?SetDrawRect@AlpoSprite@@UAEABU?$XTRect@HJ@@ABU2@@Z",
    (0, 0x98): "?ResetStack@ScriptSprite@@UAEXW4ResetType@@H@Z",
    (0, 0xc4): "?PushStoredAction@ScriptSprite@@UAEHJH_N@Z", (0, 0x250): "?RunClicksGrabbed@ToySprite3D@@UAEXPBD@Z",
    (0, 0x254): "?RunClicksDropped@ToySprite3D@@UAEXPBD0@Z", (0, 0x268): "?FixRects@AlpoSprite@@UAEX_N@Z",
    (0, 0x2fc): "?GetGrabRect@AlpoSprite@@UBEABU?$XTRect@HJ@@XZ", (0, 0x394): "?percentChance@AlpoSprite@@UBE_NH@Z",
    (0, 0x444): "?StateDollResting@Sprite_Doll@@UAEX_N0@Z", (0, 0x448): "?StateDollHeld@Sprite_Doll@@UAEX_N0@Z",
    (0, 0x44c): "?ChooseRestingPose@Sprite_Doll@@UAEHXZ", (1, 0x0): "?RunClicks@Sprite_Doll@@UAEXXZ",
}
SMALL_DOLL_UPDATE = "?RunUpdate@Sprite_Doll@@UAEXXZ"
# The imports that the factories and the dolls' own routines call.
DOLL_IMPORTS = {0x100024dc: "??0Sprite_Doll@@QAE@XZ", 0x10002508: "rand",
                0x10002030: "?PlayFoleySound@AlpoSprite@@UAEXW4EFoleySound@@W4EFlavor@@@Z"}
# The DOLL script's poses: each action holds one frame three times in one script state. The transitions between the
# hand and baby states 5 and 6 and the resting states, with their frame counts.
DOLL_POSES = {3: (2, 110), 4: (3, 297), 7: (5, 411), 9: (4, 513), 16: (6, 437)}
DOLL_TRANSITIONS = {(3, 5): (6, 22), (2, 5): (21, 19), (4, 5): (24, 18), (5, 3): (11, 12), (5, 2): (22, 16),
                    (5, 4): (23, 11), (3, 6): (14, 17), (2, 6): (18, 17), (4, 6): (20, 11),
                    (6, 3): (15, 14), (6, 2): (19, 11), (6, 4): (17, 11)}
# MapFromUBall's table includes the two throw targets, head (1) and belly (16).
UBALL_TABLE = 0x794694
UBALLS = {1: 63, 7: 91, 16: 4, 17: 70, 20: 119}
# The plan name table, by plan number.
PLAN_NAMES = 0x7925a8
PLANS = {2: "bringSpriteToSprite", 23: "pickUpSprite", 27: "playWithHeldSprite", 29: "reachOutForCursorHeldSprite",
         38: "swatSprite", 41: "throwSpriteAtSprite"}
# The adjective name table, by adjective.
ADJECTIVE_NAMES = 0x77b0c8
ADJECTIVES = {0: "Type", 2: "Toyz", 5: "3D", 7: "Flavor", 8: "Size", 10: "Friction", 12: "Edible", 26: "Bounce",
              29: "Comforting", 34: "NiceNoisy", 35: "Flies", 38: "Reflective"}
# The reach and grab actions of the BABY script with their states, the transitions from the sitting states, and those
# from the reach state back to them.
REACH_ACTIONS = {268: (22, 22), 281: (22, 9), 366: (28, 28), 368: (28, 7), 372: (30, 30), 374: (30, 35),
                 460: (46, 46), 462: (46, 44)}
TRANSITIONS = {(3, 30): 371, (24, 3): 287, (3, 2): 357, (2, 22): 267, (30, 3): 373, (3, 24): 286,
               (22, 2): 269, (4, 28): 365, (28, 4): 367}
# The Playroom page's reach groups: their states and frame counts. Transition 287 plays frames 5710 to 5714, 371
# frames 5559 to 5571, action 372 frames 6106 to 6123 and 373 frames 6092 to 6105.
REACH_GROUPS = {"reach-24-3-": ("24,3", 5), "reach-3-30-": ("3,30", 13), "reach-": ("30,30", 18),
                "reach-30-3-": ("30,3", 14)}
# The saved first-fill records of the reference installation: the toy type, size, edible and nice noisy adjectives.
SAVED = {
    "Nursery": {"Rubber Star Ball": (2, 41, -1, -1), "Intercom": (32, 100, -1, -1), "Milk Bottle": (36, 58, 1, -1),
                "Panda Bear": (24, 75, -1, -1), "Pink Rag Doll": (24, 75, -1, -1), "Rattle": (45, 50, -1, -1),
                "Red Picture Frame": (38, 100, -1, -1)},
    "Playroom": {"Rubber Star Ball": (2, 50, -1, -1), "Rattle": (45, 41, -1, -1), "Floor Piano": (37, 100, -1, 100),
                 "Drum": (25, 100, -1, 100), "Firetruck": (57, 100, -1, -1), "Big Teddy Bear": (24, 100, -1, -1)},
}
PLAYROOM_BALL = (199, 582, 235, 618)

# Sprite_Ball::RunUpdate and the routines the roll of the balls rests on, by virtual address
# (babyz/toys.md#the-roll-of-the-balls).
ROLL_CODE = (
    # Sprite_Ball's static initializer copies pi from 0x6e6b18 to 0x7c93a0, which RunUpdate halves.
    (0x691a72, "a1186b6e00a3a0937c00"),
    # Sprite_Ball::Sprite_Ball sets the byte that RunUpdate reads as field 0x9d8 of its Host part, 0x4528 of the toy.
    (0x691c65, "c6822845000001"),
    # Sprite_Ball::RunUpdate runs AlpoSprite::RunUpdate. While nothing grabs the ball (slot +0x28c), a speed (0x910)
    # above 3.0 of a ball that has bounced (GetBounced, slot +0x2a4) resets its filmstrip (0x964). With no frame queued
    # (0x90 <= 0x98) and a speed above 0.0 in a host that is an Area, it pushes UsedB or UsedA for a heading (0x918)
    # above pi / 2, UsedD or UsedC above 0, UsedF or UsedE above -pi / 2 and UsedH or UsedG otherwise, the first for a
    # speed above 5.0, each only when GetCommentIndex finds it, and plays foley type 5 with flavor -1 (slot +0x384).
    # With frames queued it resets the filmstrip at a speed of 0.0 unless the byte is set, and clears the byte
    # otherwise. Every path ends in UpdateFilmstripAndRect (slot +0x2d4).
    (0x691c93, "558bec83ec38894dcc8b4dcce8f0f3faff8b4dcc81e9503b00008b45cc8b90b0c4ffffff928c02000085c00f855e0300008b"
               "45ccdd8010090000dc1d482b6d00dfe0f6c44175318b4dcc81e9503b00008b55cc8b82b0c4ffffff90a402000025ff000000"
               "85c074106a008b4dcc8b8964090000e81497e1ff8b55cc8b82640900008b4818894dfc8b55fc8b45fc8b8a9000000033d23b"
               "88980000000f9ec281e2ff00000085d20f84a20200008b45ccdd8010090000dc1dc88b6c00dfe0f6c4410f85860200008b4d"
               "cc81e9503b0000894df08b55f08b82f04300008945f8837df800742b8b4df08b91f04300008955f46a0068d0b877006848b7"
               "77006a008b45f450e84432020083c4148945c8eb07c745c800000000837dc8000f842c0200008b4dccdd05a0937c00dc3510"
               "af6c00dc9918090000dfe0f6c401745c8b55ccdd8210090000dc1d906f6e00dfe0f6c4417509c745e868087b00eb07c745e8"
               "70087b008b45cc8b8864090000894dec8b55e8528b4dece86692e1ff0fbfc085c07c176a008b4de8518b4dece85192e1ff50"
               "8b4dece86c94e1ff8b55ccdd05a0937c00dc3510af6c00dc9a18090000dfe0f6c40175728b45ccdd8018090000dc1dc88b6c"
               "00dfe0f6c441755c8b4dccdd8110090000dc1d906f6e00dfe0f6c4417509c745e078087b00eb07c745e080087b008b55cc8b"
               "82640900008945e48b4de0518b4de4e8d891e1ff0fbfd085d27c176a008b45e0508b4de4e8c391e1ff508b4de4e8de93e1ff"
               "8b4dccdd8118090000dc1dc88b6c00dfe0f6c441747a8b55ccdd05a0937c00d9e0dc3510af6c00dc9a18090000dfe0f6c401"
               "745c8b45ccdd8010090000dc1d906f6e00dfe0f6c4417509c745d888087b00eb07c745d890087b008b4dcc8b916409000089"
               "55dc8b45d8508b4ddce84891e1ff0fbfc885c97c176a008b55d8528b4ddce83391e1ff508b4ddce84e93e1ff8b45ccdd05a0"
               "937c00d9e0dc3510af6c00dc9818090000dfe0f6c401755c8b4dccdd8110090000dc1d906f6e00dfe0f6c4417509c745d098"
               "087b00eb07c745d0a0087b008b55cc8b82640900008945d48b4dd0518b4dd4e8ce90e1ff0fbfd085d27c176a008b45d0508b"
               "4dd4e8b990e1ff508b4dd4e8d492e1ff6aff6a058b4dcc81e9503b00008b55cc8b82b0c4ffffff9084030000eb418b4dccdd"
               "8110090000dc1dc88b6c00dfe0f6c44074218b55cc33c08a82d809000085c075126a008b4dcc8b8964090000e80994e1ffeb"
               "0a8b55ccc682d8090000008b4dcc81e9503b00008b45cc8b90b0c4ffffff92d40200008be55dc3"),
    # Filmstrip::Reset empties the queue, 0x98 and 0x90 of its data, and leaves the frame shown.
    (0x4ab434, "c78298000000000000008b45fcc7809000000000000000"),
    # AlpoSprite::PlayFoleySound plays PlaySurfaceContactSound (slot +0x388) first for a type 1, takes adjective 7 for a
    # flavor of -1, and sends flavors 8 to 23 through the tables at 0x643f2a and 0x643f16 ...
    (0x6437cf, "837d080175148b95a4fdffff8b028b8da4fdffffff9088030000837d0cff75196a078b8da4fdffff8b118b8da4fdffffff92"
               "3802000089450c8b450c8985a0fdffff8b8da0fdffff83e908898da0fdffff83bda0fdffff0f0f87d40400008b85a0fdffff"
               "33d28a902a3f6400ff2495163f6400"),
    # ... and the default branch sends types 0 to 21 through the tables at 0x643fb6 and 0x643f8a.
    (0x643d01, "8b450889858cfdffff83bd8cfdffff150f87f90100008b958cfdffff33c98a8ab63f6400ff248d8a3f6400"),
    # The tables: flavor 9 takes entry 4, the default branch at 0x643d01, whose type 5 takes entry 10, the return at
    # 0x643f10.
    (0x643f16, "4238640067396400993a6400cd3b6400013d640000040102020304040401040104010402"),
    (0x643f8a, "2c3d6400673d6400a23d6400dd3d6400183e6400533e6400773e6400af3e6400d03e6400f13e6400103f640000010203040a"
               "0a0a0a0a0a0a0a0a0a05060a0a070809"),
    # PlaySurfaceContactSound asks the host (0x7c7420) for the ground under the toy's draw point (slots +0x40 and
    # +0x74, DownloadArea::GetSurfaceAdjAt), and plays global slot 77 + (rand() >> 2) % 7 for an answer of 0 and
    # 70 + (rand() >> 2) % 7 for 1 and 2 (babyz/toys.md#the-ground-under-a-toy).
    (0x643fcc, "558bec83ec44894dc433c0a0a8857c0085c00f84a10000008b0d20747c00894dc88d55f4528b45c48b108b4dc4ff5240508b"
               "45c88945c08b4dc08b118b4dc0ff52748945fc8b45fc8945bc837dbc00740e837dbc007e62837dbc027e30eb5a6a008b4dc4"
               "83c10851ff152c846c00c1f80299b907000000f7f983c24d528d55e052b920847c00e8a8e9eaffeb2c6a008b45c483c00850"
               "ff152c846c00c1f80299b907000000f7f983c246528d55cc52b920847c00e87ae9eaff8be55dc3"),
    # AlpoInfo::CopyAlpoInfo writes a toy's record: its path, its name, field 0x208, the session ID, the draw rectangle
    # and the 39 adjectives, and no frame.
    (0x5e2bf8, "558bec83ec18894de868040100006a008b45e850e897230d0083c40c68040100006a008b4de881c10401000051e87e230d00"
               "83c40c8b550881c212400000528b45e850e880230d0083c4088b4d0881c1123e0000518b55e881c20401000052e864230d00"
               "83c4088b45088b8818410000894df88b55e88b45f88982080200008b4d08668b91103e0000668955f48b45e8668b4df46689"
               "880c0200008b55088b028b4d08ff50388945ec8b4de881c110020000894df08b55f08b45ec8b08890a8b55f08b45ec8b4808"
               "894a088b55f08b45ec8b4804894a048b55f08b45ec8b480c894a0cc745fc00000000eb098b55fc83c2018955fc837dfc277d"
               "218b45fc508b4d088b118b4d08ff92380200008b4dfc8b55e889848a20020000ebd08be55dc20400"),
)
# The constants RunUpdate compares with, and the type names its dynamic cast reads.
ROLL_CONSTANTS = {0x6d2b48: 3.0, 0x6c8bc8: 0.0, 0x6e6f90: 5.0, 0x6caf10: 2.0, 0x6e6b18: math.pi}
ROLL_STRINGS = {0x7b0868: "UsedB", 0x7b0870: "UsedA", 0x7b0878: "UsedD", 0x7b0880: "UsedC", 0x7b0888: "UsedF",
                0x7b0890: "UsedE", 0x7b0898: "UsedH", 0x7b08a0: "UsedG", 0x77b750: ".?AVHost@@", 0x77b8d8: ".?AVArea@@"}
# The exported routines at the addresses the code above calls or starts at.
ROLL_ROUTINES = {0x691c93: "?RunUpdate@Sprite_Ball@@UAEXXZ", 0x691b58: "??0Sprite_Ball@@QAE@XZ",
                 0x641094: "?RunUpdate@AlpoSprite@@UAEXXZ", 0x4ab41f: "?Reset@Filmstrip@@QAEX_N@Z",
                 0x4ab073: "?GetCommentIndex@Filmstrip@@QBEFPBD@Z", 0x4ab297: "?PushGroup@Filmstrip@@QAEXF_N@Z",
                 0x643791: "?PlayFoleySound@AlpoSprite@@UAEXW4EFoleySound@@W4EFlavor@@@Z",
                 0x643fcc: "?PlaySurfaceContactSound@AlpoSprite@@UAEXXZ",
                 0x5e2bf8: "?CopyAlpoInfo@AlpoInfo@@QAEXABVAlpoSprite@@@Z"}
# The slots of Sprite_Ball's main table that it calls, and its update in its Host part's table.
ROLL_SLOTS = {"??_7Sprite_Ball@@6BXSound@@@": {0x28c: "?GetGrabbing@AlpoSprite@@UBEPAV1@XZ",
                                               0x2a4: "?GetBounced@AlpoSprite@@UBE_NXZ",
                                               0x2d4: "?UpdateFilmstripAndRect@AlpoSprite@@UAEXXZ",
                                               0x384: "?PlayFoleySound@AlpoSprite@@UAEXW4EFoleySound@@W4EFlavor@@@Z",
                                               0x388: "?PlaySurfaceContactSound@AlpoSprite@@UAEXXZ"},
              "??_7Sprite_Ball@@6BHost@@@": {0x8: "?RunUpdate@Sprite_Ball@@UAEXXZ"}}
# The rolling groups of both balls' filmstrips, with their frame counts.
BALL_ROLLS = {"UsedA": 30, "UsedB": 15, "UsedC": 30, "UsedD": 15, "UsedE": 30, "UsedF": 15, "UsedG": 30, "UsedH": 15}
# The materials of each room's ground: only the Back Yard's hold one that PlaySurfaceContactSound sounds, 2.
GROUND_MATERIALS = {"Attic": {"3", "d"}, "Back Yard": {"2", "d", "e"}, "Clothes Closet": {"5", "d"},
                    "Family Room": {"5", "d"}, "Playroom": {"5", "d"}}
# DownloadArea's constructor writes the table from a surface map's material to a ground, at 0x0a0c to 0x0a48 of the
# area, for materials 0 to 15: 0, 1, 2, 0, 0, 0, 5, 0, 0, 0, 0, 1, 3, 0, 0, 0. GetSurfaceAdjAt reads the material under
# a point (slot +0x70), looks it up and answers 0 for a ground of 3, 1 for 1, 2 and 4, 2 for 5 and 3 for the others
# (babyz/toys.md#the-ground-under-a-toy).
GROUND_CODE = (
    (0x688b27, "c7800c0a0000000000008b4dbcc781100a0000010000008b55bcc782140a0000020000008b45bcc780180a0000000000008b"
               "4dbcc7811c0a0000000000008b55bcc782200a0000000000008b45bcc780240a0000050000008b4dbcc781280a0000000000"
               "008b55bcc7822c0a0000000000008b45bcc780300a0000000000008b4dbcc781340a0000000000008b55bcc782380a000001"
               "0000008b45bcc7803c0a0000030000008b4dbcc781400a0000000000008b55bcc782440a0000000000008b45bcc780480a00"
               "0000000000"),
    (0x6894c1, "558bec83ec0c894df48b4508508b4df48b118b4df4ff52708945fc8b45fc8b4df48b94810c0a00008955f8837df803750433"
               "c0eb2b837df801740c837df8027406837df8047507b801000000eb12837df8057507b802000000eb05b8030000008be55dc2"
               "0400"),
)
GROUND_ROUTINES = {0x6889d5: "??0DownloadArea@@QAE@XZ",
                   0x6894c1: "?GetSurfaceAdjAt@DownloadArea@@UBE?AW4ESurfaceAdj@@ABU?$XTPoint@H@@@Z"}
# The Back Yard's Host table keeps DownloadArea's surface routines and Area's physics.
BACK_YARD_SLOTS = {0x70: "?GetSurfaceAt@DownloadArea@@UBE?AW4ESurface@@ABU?$XTPoint@H@@@Z",
                   0x74: "?GetSurfaceAdjAt@DownloadArea@@UBE?AW4ESurfaceAdj@@ABU?$XTPoint@H@@@Z",
                   0x88: "?GetBounceyAt@DownloadArea@@UBENABU?$XTPoint@H@@N@Z",
                   0xb8: "?DoPhysics@Area@@UBEXPAVAlpoSprite@@@Z"}


class Tags(HTMLParser):
    def __init__(self, html: str):
        super().__init__()
        self.tags = []
        self.feed(html)

    def handle_starttag(self, tag, attrs):
        self.tags.append((tag, dict(attrs)))


@unittest.skipUnless(GAME_DIR and (Path(GAME_DIR) / "Babyz.exe").is_file(),
                     "Set BABYZ_GAME_DIR to a Babyz installation with Babyz.exe.")
@patch("tools.babyz.closet.closet_names", attic_names)
class InstalledToyTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.game = Path(GAME_DIR)
        cls.exe = PeFile(cls.game / "Babyz.exe")

    def code(self, address: int, size: int) -> bytes:
        offset = self.exe.rva_offset(address - IMAGE_BASE, size)
        return self.exe.data[offset:offset + size]

    def text(self, address: int) -> str:
        data = self.code(address, 64)
        return data[:data.index(b"\0")].decode("ascii")

    def test_executable_code_of_the_offer_the_reach_the_play_and_the_throw(self):
        for address, expected in EXE_CODE:
            with self.subTest(address=hex(address)):
                self.assertEqual(self.code(address, len(expected) // 2).hex(), expected)

    def test_the_hand_and_the_container_checks_use_different_casts_of_the_host(self):
        self.assertEqual(self.text(0x77b748 + 8), ".?AVHost@@")
        self.assertEqual(self.text(0x77b8d0 + 8), ".?AVArea@@")
        self.assertEqual(self.text(0x77b7a8 + 8), ".?AVAlpoSprite@@")

    def test_vtables_hold_the_routines_the_offer_the_reach_and_the_throw_call(self):
        exe = pefile.PE(str(self.game / "Babyz.exe"))
        base = exe.OPTIONAL_HEADER.ImageBase
        exports = {symbol.name.decode(): base + symbol.address for symbol in exe.DIRECTORY_ENTRY_EXPORT.symbols
                   if symbol.name}
        for table, slots in VTABLES.items():
            for offset, expected in slots.items():
                target, = struct.unpack("<I", exe.get_data(exports[table] - base + offset, 4))
                self.assertEqual(target, exports[expected], f"{table}+{offset:#x}")

    def test_tables_name_the_reach_balls_the_plans_and_the_adjectives(self):
        for ball, mapped in UBALLS.items():
            self.assertEqual(struct.unpack("<i", self.code(UBALL_TABLE + 4 * ball, 4))[0], mapped, ball)
        for plan, name in PLANS.items():
            self.assertEqual(self.text(struct.unpack("<I", self.code(PLAN_NAMES + 4 * plan, 4))[0]), name, plan)
        for adjective, name in ADJECTIVES.items():
            self.assertEqual(self.text(struct.unpack("<I", self.code(ADJECTIVE_NAMES + 4 * adjective, 4))[0]), name,
                             adjective)

    def test_playroom_ball_rolls_on_the_nursery_s_surfaces_and_physics(self):
        tables = {}
        modules = {"Nursery": PeFile(self.game / NURSERY_MODULE), "Playroom": room_module(self.game, "Playroom")}
        for room, module in modules.items():
            materials = decode_surface_map(module.get("SRF", room.upper()))["materials"]
            self.assertEqual(set("".join(materials)), {"5", "d"}, room)
            slot = host_table(module, coff_symbols(module), f"Area_{room}")[0xb8 // 4]
            tables[room] = (slot["routine"], slot["inherited"])
        self.assertEqual(tables["Playroom"], tables["Nursery"])
        self.assertEqual(tables["Playroom"], ("?DoPhysics@Area@@UBEXPAVAlpoSprite@@@Z", True))

    def test_balls_roll_by_sprite_ball_s_update_and_keep_no_frame(self):
        for address, expected in ROLL_CODE:
            with self.subTest(address=hex(address)):
                self.assertEqual(self.code(address, len(expected) // 2).hex(), expected)
        for address, value in ROLL_CONSTANTS.items():
            self.assertEqual(struct.unpack("<d", self.code(address, 8))[0], value, hex(address))
        for address, text in ROLL_STRINGS.items():
            self.assertEqual(self.text(address), text, hex(address))
        exe = pefile.PE(str(self.game / "Babyz.exe"))
        base = exe.OPTIONAL_HEADER.ImageBase
        exports = {symbol.name.decode(): base + symbol.address for symbol in exe.DIRECTORY_ENTRY_EXPORT.symbols
                   if symbol.name}
        for address, name in ROLL_ROUTINES.items():
            self.assertEqual(exports[name], address, name)
        for table, slots in ROLL_SLOTS.items():
            for offset, expected in slots.items():
                target, = struct.unpack("<I", exe.get_data(exports[table] - base + offset, 4))
                self.assertEqual(target, exports[expected], f"{table}+{offset:#x}")
        # Both balls' filmstrips hold the eight rolling groups, and every frame of each has one rectangle.
        for toy, film, rect in (("Rubber Star Ball", "BALL_S1", (111, 70, 147, 106)),
                                ("Rubber Duo Ball", "BALL_D1", (112, 73, 145, 105))):
            with self.subTest(toy=toy):
                module = PeFile(self.game / "Resource/Toyz" / f"{toy}.toy")
                frames = decode_legacy_filmstrip(module.get("FLH", film), module.get("FLM", film))["frames"]
                self.assertEqual({group: len(filmstrip_group(frames, named_frame(frames, film, group)))
                                  for group in BALL_ROLLS}, BALL_ROLLS)
                self.assertEqual({(frame["left"], frame["top"], frame["right"], frame["bottom"]) for frame in frames},
                                 {rect})
        # Only the Back Yard's ground holds a material that PlaySurfaceContactSound sounds.
        for room, materials in GROUND_MATERIALS.items():
            module = room_module(self.game, room)
            surface = decode_surface_map(module.get("SRF", room.upper().replace(" ", "")))
            self.assertEqual(set("".join(surface["materials"])), materials, room)

    def test_ground_under_a_ball_sounds_by_download_area_s_table(self):
        for address, expected in GROUND_CODE:
            with self.subTest(address=hex(address)):
                self.assertEqual(self.code(address, len(expected) // 2).hex(), expected)
        exe = pefile.PE(str(self.game / "Babyz.exe"))
        base = exe.OPTIONAL_HEADER.ImageBase
        exports = {symbol.name.decode(): base + symbol.address for symbol in exe.DIRECTORY_ENTRY_EXPORT.symbols
                   if symbol.name}
        for address, name in GROUND_ROUTINES.items():
            self.assertEqual(exports[name], address, name)
        module = room_module(self.game, "Back Yard")
        slots = host_table(module, coff_symbols(module), "Area_BackYard")
        self.assertEqual({offset: (slots[offset // 4]["routine"], slots[offset // 4]["inherited"])
                          for offset in BACK_YARD_SLOTS},
                         {offset: (name, True) for offset, name in BACK_YARD_SLOTS.items()})

    def test_firetruck_module_draws_its_physics_and_plays_its_own_sounds(self):
        module = pefile.PE(str(self.game / FIRETRUCK))
        base = module.OPTIONAL_HEADER.ImageBase
        for address, expected in FIRETRUCK_CODE:
            with self.subTest(address=hex(address)):
                self.assertEqual(module.get_data(address - base, len(expected) // 2).hex(), expected)
        for slot, routine in FIRETRUCK_SLOTS.items():
            self.assertEqual(struct.unpack("<I", module.get_data(0x10002594 - base + slot, 4))[0], routine, hex(slot))
        imports = {item.address: item.name.decode() for entry in module.DIRECTORY_ENTRY_IMPORT
                   for item in entry.imports if item.name}
        self.assertEqual({address: imports.get(address) for address in FIRETRUCK_IMPORTS}, FIRETRUCK_IMPORTS)
        truck = PeFile(self.game / FIRETRUCK)
        own = next(r for r in truck.resources if (r.kind, r.name) == ("TXT", "SOUNDS_TRUK_F1"))
        self.assertEqual([PureWindowsPath(row.strip()).name.lower() for row in sound_paths(truck, own)[1]],
                         FIRETRUCK_ROWS)
        library = PeFile(self.game / "Resource/BabyzRez.dll")
        listing = next(r for r in library.resources if (r.kind, r.name) == ("TXT", "SOUNDS_GLOBAL"))
        self.assertEqual([PureWindowsPath(sound_paths(library, listing)[1][slot].strip()).name.lower()
                          for slot in PLASTIC_DROP], PLASTIC_DROPS)
        # The filmstrip names the groups of ToySprite's grab and release handlers, as the ball's does.
        frames = decode_legacy_filmstrip(truck.get("FLH", "TRUK_F1"), truck.get("FLM", "TRUK_F1"))["frames"]
        self.assertEqual([frame["name"] for frame in frames if frame["name"]],
                         ["GrabbedA", "DroppedA", "RestingA", "UsedA"])

    def test_rattle_turns_rests_tosses_and_shakes_by_the_code_the_page_ports(self):
        for address, expected in RATTLE_EXE_CODE:
            with self.subTest(address=hex(address)):
                self.assertEqual(self.code(address, len(expected) // 2).hex(), expected)
        for address, value in RATTLE_CONSTANTS.items():
            self.assertEqual(struct.unpack("<d", self.code(address, 8))[0], value, hex(address))

    def test_rattle_module_draws_its_physics_plays_its_own_sounds_and_swings_in_the_hand(self):
        module = pefile.PE(str(self.game / RATTLE))
        base = module.OPTIONAL_HEADER.ImageBase
        for address, expected in RATTLE_CODE:
            with self.subTest(address=hex(address)):
                self.assertEqual(module.get_data(address - base, len(expected) // 2).hex(), expected)
        for slot, routine in RATTLE_SLOTS.items():
            self.assertEqual(struct.unpack("<I", module.get_data(0x10003600 - base + slot, 4))[0], routine, hex(slot))
        imports = {item.address: item.name.decode() for entry in module.DIRECTORY_ENTRY_IMPORT
                   for item in entry.imports if item.name}
        self.assertEqual({address: imports.get(address) for address in RATTLE_IMPORTS}, RATTLE_IMPORTS)
        rattle = PeFile(self.game / RATTLE)
        own = next(r for r in rattle.resources if (r.kind, r.name) == ("TXT", "SOUNDS_RATTLE_X1"))
        rows = [PureWindowsPath(row.strip()).name.lower() for row in sound_paths(rattle, own)[1]]
        self.assertEqual(rows, RATTLE_ROWS)
        # The page's pickup and shake take the four rattles, and its slow drop the two drops.
        self.assertEqual({action: [rows[slot] for slot in slots] for action, slots in RATTLE_SOUNDS.items()},
                         {"pickup": RATTLE_ROWS[2:], "drop": RATTLE_ROWS[:2]})

    def test_floor_piano_module_plays_its_keys_by_its_own_code(self):
        module = pefile.PE(str(self.game / PIANO))
        base = module.OPTIONAL_HEADER.ImageBase
        for address, expected in PIANO_CODE:
            with self.subTest(address=hex(address)):
                self.assertEqual(module.get_data(address - base, len(expected) // 2).hex(), expected)
        for address, text in PIANO_STRINGS.items():
            self.assertEqual(module.get_data(address - base, len(text) + 1), text.encode("ascii") + b"\0")
        for table, slots in PIANO_SLOTS.items():
            for slot, routine in slots.items():
                self.assertEqual(struct.unpack("<I", module.get_data(table - base + slot, 4))[0], routine,
                                 f"{table:#x}+{slot:#x}")
        imports = {item.address: item.name.decode() for entry in module.DIRECTORY_ENTRY_IMPORT
                   for item in entry.imports if item.name}
        self.assertEqual({address: imports.get(address) for address in PIANO_IMPORTS}, PIANO_IMPORTS)
        # The other slots jump to Babyz.exe's routines through the module's import thunks.
        for slot, routine in PIANO_INHERITED.items():
            thunk, = struct.unpack("<I", module.get_data(0x100035d0 - base + slot, 4))
            code = module.get_data(thunk - base, 6)
            self.assertEqual(code[:2], b"\xff\x25", hex(slot))
            self.assertEqual(imports.get(struct.unpack("<I", code[2:])[0]), routine, hex(slot))
        # In Babyz.exe those of the module's own slots hold Sprite_Piano's routines, and ToySprite's Host part holds
        # AlpoSprite's RunClicks and its own RunUpdate.
        exe = pefile.PE(str(self.game / "Babyz.exe"))
        exe_base = exe.OPTIONAL_HEADER.ImageBase
        exports = {symbol.name.decode(): exe_base + symbol.address for symbol in exe.DIRECTORY_ENTRY_EXPORT.symbols
                   if symbol.name}
        for table, slots in PIANO_EXE_SLOTS.items():
            for offset, expected in slots.items():
                target, = struct.unpack("<I", exe.get_data(exports[table] - exe_base + offset, 4))
                self.assertEqual(target, exports[expected], f"{table}+{offset:#x}")
        for address, expected in PIANO_EXE_CODE:
            self.assertEqual(self.code(address, len(expected) // 2).hex(), expected, hex(address))
        piano = PeFile(self.game / PIANO)
        own = next(r for r in piano.resources if (r.kind, r.name) == ("TXT", "SOUNDS_PIANO_F1"))
        rows = [PureWindowsPath(row.strip()).name.lower() for row in sound_paths(piano, own)[1]]
        self.assertEqual(rows, PIANO_ROWS)
        # The page plays slot key - 1 for each key.
        self.assertEqual([rows[slot] for slot in PIANO_SOUNDS["key"]], PIANO_ROWS)
        library = PeFile(self.game / "Resource/BabyzRez.dll")
        listing = next(r for r in library.resources if (r.kind, r.name) == ("TXT", "SOUNDS_GLOBAL"))
        self.assertEqual([PureWindowsPath(sound_paths(library, listing)[1][slot].strip()).name.lower()
                          for slot in PLASTIC_PICKUP], PLASTIC_PICKUPS)
        # The filmstrip names the groups of ToySprite's grab and release handlers and a group for each key. The resting
        # frame and the keys' frames share one rectangle, 44 rows high, which the keys' rectangles cover.
        name = "PIANO_F1"
        frames = decode_legacy_filmstrip(piano.get("FLH", name), piano.get("FLM", name))["frames"]
        groups = ["GrabbedA", "DroppedA", "RestingA", *(f"Key{key}" for key in range(1, 8))]
        self.assertEqual([frame["name"] for frame in frames if frame["name"]], groups)
        self.assertEqual({group: len(filmstrip_group(frames, named_frame(frames, name, group))) for group in groups},
                         {"GrabbedA": 7, "DroppedA": 9, **{group: 1 for group in groups[2:]}})
        bounds = {(frame["left"], frame["top"], frame["right"], frame["bottom"])
                  for frame in (frames[named_frame(frames, name, group)] for group in groups[2:])}
        self.assertEqual(bounds, {(49, 81, 212, 125)})

    def test_drum_module_lays_its_head_and_beats_by_its_own_code(self):
        module = pefile.PE(str(self.game / DRUM))
        base = module.OPTIONAL_HEADER.ImageBase
        for address, expected in DRUM_CODE:
            with self.subTest(address=hex(address)):
                self.assertEqual(module.get_data(address - base, len(expected) // 2).hex(), expected)
        for address, text in DRUM_STRINGS.items():
            self.assertEqual(module.get_data(address - base, len(text) + 1), text.encode("ascii") + b"\0")
        for table, slots in DRUM_SLOTS.items():
            for slot, routine in slots.items():
                self.assertEqual(struct.unpack("<I", module.get_data(table - base + slot, 4))[0], routine,
                                 f"{table:#x}+{slot:#x}")
        imports = {item.address: item.name.decode() for entry in module.DIRECTORY_ENTRY_IMPORT
                   for item in entry.imports if item.name}
        self.assertEqual({address: imports.get(address) for address in DRUM_IMPORTS}, DRUM_IMPORTS)
        # The other slots jump to Babyz.exe's routines through the module's import thunks.
        for slot, routine in DRUM_INHERITED.items():
            thunk, = struct.unpack("<I", module.get_data(0x100035e0 - base + slot, 4))
            code = module.get_data(thunk - base, 6)
            self.assertEqual(code[:2], b"\xff\x25", hex(slot))
            self.assertEqual(imports.get(struct.unpack("<I", code[2:])[0]), routine, hex(slot))
        # In Babyz.exe those of the module's own slots hold Sprite_Drum's routines, with its hold point beside them,
        # and a baby and the hand answer the holder's slot +0x18.
        exe = pefile.PE(str(self.game / "Babyz.exe"))
        exe_base = exe.OPTIONAL_HEADER.ImageBase
        exports = {symbol.name.decode(): exe_base + symbol.address for symbol in exe.DIRECTORY_ENTRY_EXPORT.symbols
                   if symbol.name}
        for table, slots in DRUM_EXE_SLOTS.items():
            for offset, expected in slots.items():
                target, = struct.unpack("<I", exe.get_data(exports[table] - exe_base + offset, 4))
                self.assertEqual(target, exports[expected], f"{table}+{offset:#x}")
        for table, routine in HOLDER_SLOTS.items():
            self.assertEqual(struct.unpack("<I", exe.get_data(exports[table] - exe_base + 0x18, 4))[0], routine, table)
        for address, expected in DRUM_EXE_CODE:
            self.assertEqual(self.code(address, len(expected) // 2).hex(), expected, hex(address))
        drum = PeFile(self.game / DRUM)
        own = next(r for r in drum.resources if (r.kind, r.name) == ("TXT", "SOUNDS_DRUM_X1"))
        rows = [PureWindowsPath(row.strip()).name.lower() for row in sound_paths(drum, own)[1]]
        self.assertEqual(rows, DRUM_ROWS)
        # The page plays slot 0 for a beat.
        self.assertEqual([rows[slot] for slot in DRUM_SOUNDS["beat"]], DRUM_ROWS)
        # The filmstrip names the groups of ToySprite's grab and release handlers and the group of a beat, whose four
        # frames share the resting frame's rectangle.
        name = "DRUM_X1"
        frames = decode_legacy_filmstrip(drum.get("FLH", name), drum.get("FLM", name))["frames"]
        groups = ["GrabbedA", "DroppedA", "RestingA", "Beats"]
        self.assertEqual([frame["name"] for frame in frames if frame["name"]], groups)
        self.assertEqual({group: len(filmstrip_group(frames, named_frame(frames, name, group))) for group in groups},
                         {"GrabbedA": 1, "DroppedA": 5, "RestingA": 1, "Beats": 4})
        rest = named_frame(frames, name, "RestingA")
        self.assertEqual({(frame["left"], frame["top"], frame["right"], frame["bottom"]) for frame in frames[rest:]},
                         {(245, 280, 311, 342)})

    def test_dolls_turn_in_the_hand_and_rest_in_a_chosen_pose_by_sprite_doll_s_code(self):
        for address, expected in DOLL_EXE_CODE:
            with self.subTest(address=hex(address)):
                self.assertEqual(self.code(address, len(expected) // 2).hex(), expected)
        exe = pefile.PE(str(self.game / "Babyz.exe"))
        exe_base = exe.OPTIONAL_HEADER.ImageBase
        exports = {symbol.name.decode(): exe_base + symbol.address for symbol in exe.DIRECTORY_ENTRY_EXPORT.symbols
                   if symbol.name}
        for table, slots in DOLL_EXE_SLOTS.items():
            for offset, expected in slots.items():
                target, = struct.unpack("<I", exe.get_data(exports[table] - exe_base + offset, 4))
                self.assertEqual(target, exports[expected], f"{table}+{offset:#x}")
        for doll, (path, code, tables, own, (listing, rows), _, _) in DOLLS.items():
            with self.subTest(doll=doll):
                module = pefile.PE(str(self.game / path))
                base = module.OPTIONAL_HEADER.ImageBase
                for address, expected in code:
                    self.assertEqual(module.get_data(address - base, len(expected) // 2).hex(), expected, hex(address))
                imports = {item.address: item.name.decode() for entry in module.DIRECTORY_ENTRY_IMPORT
                           for item in entry.imports if item.name}
                self.assertEqual({address: imports.get(address) for address in DOLL_IMPORTS}, DOLL_IMPORTS)

                def slot_target(table, slot):
                    return struct.unpack("<I", module.get_data(tables[table] - base + slot, 4))[0]

                for (table, slot), routine in own.items():
                    self.assertEqual(slot_target(table, slot), routine, f"{table}+{slot:#x}")
                inherited = dict(DOLL_INHERITED)
                if (1, 0x8) in own:
                    # The Big Teddy Bear's own RunUpdate ends in Sprite_Doll's, beyond a speed limit of 40.
                    self.assertEqual(imports.get(0x10002034), SMALL_DOLL_UPDATE)
                    self.assertEqual(struct.unpack("<d", module.get_data(0x100025b8 - base, 8))[0], 40.0)
                else:
                    inherited[1, 0x8] = SMALL_DOLL_UPDATE
                for (table, slot), routine in inherited.items():
                    thunk = module.get_data(slot_target(table, slot) - base, 6)
                    self.assertEqual(thunk[:2], b"\xff\x25", f"{table}+{slot:#x}")
                    self.assertEqual(imports.get(struct.unpack("<I", thunk[2:])[0]), routine, f"{table}+{slot:#x}")
                toy = PeFile(self.game / path)
                own_list = next(r for r in toy.resources if (r.kind, r.name) == ("TXT", listing))
                self.assertEqual([PureWindowsPath(row.strip()).name.lower() for row in sound_paths(toy, own_list)[1]],
                                 rows)


@unittest.skipUnless(GAME_DIR, "Set BABYZ_GAME_DIR to rebuilt Babyz files or an installation.")
@patch("tools.babyz.closet.closet_names", attic_names)
class RebuiltToyTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.game = Path(GAME_DIR)

    def test_playroom_page_carries_its_first_fill_toys_and_the_reach(self):
        ball = PeFile(self.game / "Resource/Toyz/Rubber Star Ball.toy")
        frames = decode_legacy_filmstrip(ball.get("FLH", "BALL_S1"), ball.get("FLM", "BALL_S1"))["frames"]
        rest = frames[named_frame(frames, "BALL_S1", "RestingA")]
        truck = PeFile(self.game / FIRETRUCK)
        frames = decode_legacy_filmstrip(truck.get("FLH", "TRUK_F1"), truck.get("FLM", "TRUK_F1"))["frames"]
        parked = frames[named_frame(frames, "TRUK_F1", "RestingA")]
        piano = PeFile(self.game / PIANO)
        frames = decode_legacy_filmstrip(piano.get("FLH", "PIANO_F1"), piano.get("FLM", "PIANO_F1"))["frames"]
        piano_rest = frames[named_frame(frames, "PIANO_F1", "RestingA")]
        drum = PeFile(self.game / DRUM)
        frames = decode_legacy_filmstrip(drum.get("FLH", "DRUM_X1"), drum.get("FLM", "DRUM_X1"))["frames"]
        drum_rest = frames[named_frame(frames, "DRUM_X1", "RestingA")]
        with TemporaryDirectory() as temp:
            for smaller, point in ((False, ROOMS["Playroom"].larger[0][1]), (True, ROOMS["Playroom"].smaller[0][1])):
                with self.subTest(smaller=smaller):
                    page = Path(temp) / f"playroom-{smaller}.html"
                    write_room_page(self.game, "Playroom", page, smaller_layout=smaller)
                    html = page.read_text(encoding="utf-8")
                    tags = Tags(html).tags
                    models = json.loads(re.search(r'id="movable-dolls">(.*?)</script>', html)[1])["models"]
                    shelf = {"Teddy Bear", "Panda Bear", "Brown Rag Doll", "Pink Rag Doll", "Clown Doll"} | set(RESTORED_DOLLS)
                    self.assertEqual(set(models), shelf if smaller else set(ALL_DOLLS))
                    dolls = {attrs["data-doll"]: attrs for _, attrs in tags if "data-doll" in attrs}
                    self.assertEqual(dolls.keys(), models.keys())
                    for name in shelf:
                        self.assertEqual(dolls[name]["data-toy-size"], "75")
                        self.assertIn(f'data-takes="{dolls[name]["data-toy-kind"]}"', html)
                    self.assertNotIn('data-takes="big-teddy-bear"', html)
                    if not smaller:
                        bear = dolls["Big Teddy Bear"]
                        self.assertEqual((bear["transform"], bear["data-toy-size"]), ("translate(800 275)", "100"))
                    group, = [attrs for tag, attrs in tags if attrs.get("id") == "playroom-star-ball"]
                    self.assertEqual((group["data-room"], group["data-toy-kind"]), ("Playroom", "star-ball"))
                    # The offer test reads the size the saved Playroom keeps for the ball.
                    self.assertEqual(group["data-toy-size"], str(SAVED["Playroom"]["Rubber Star Ball"][1]))
                    # Its element holds the hand's groups and the rolling groups (babyz/toys.md#the-roll-of-the-balls).
                    start = html.index('id="playroom-star-ball"')
                    self.assertEqual(re.findall(r'data-toy-frame="([^"]+)"', html[start:html.index("</svg>", start)]),
                                     ["RestingA", "GrabbedA", "DroppedA",
                                      *(group for group, count in BALL_ROLLS.items() for _ in range(count))])
                    dx, dy = map(int, re.fullmatch(r"translate\((-?\d+) (-?\d+)\)", group["transform"]).groups())
                    self.assertEqual((dx, dy), centering_offset(rest, point))
                    if not smaller:
                        # The larger layout's ball lies exactly at its saved rectangle.
                        self.assertEqual((rest["left"] + dx, rest["top"] + dy, rest["right"] + dx, rest["bottom"] + dy),
                                         PLAYROOM_BALL)
                        # The pose view holds the reach, picked up as the landing is, and the states the page's queue
                        # needs to put a reach or the goal after a fumble behind its transitions. The page makes the
                        # groups from the live frames' list (babyz/live-drawing.md#on-the-pages).
                        live = json.loads(re.search(r'<script type="application/json" id="baby-live">(.*?)</script>',
                                                    html)[1])
                        poses = {name: data for name, _, data in live["groups"]}
                        for prefix, (states, count) in REACH_GROUPS.items():
                            ids = [name for name in poses if name.startswith(prefix) and name[len(prefix):].isdigit()]
                            self.assertEqual(len(ids), count, prefix)
                            self.assertEqual(poses[f"{prefix}0"]["data-states"], states, prefix)
                            self.assertEqual({poses[name]["data-pickup-sequence"] for name in ids},
                                             {"held-reference-"}, prefix)
                        self.assertEqual((poses["landing-0"]["data-states"], poses["planner-0"]["data-states"]),
                                         ("6,3", "3,24"))
                        # Every frame gets the points of the head's ball, from which the offer measures, and of the
                        # hand's ball, which the reach tests against the toy.
                        self.assertEqual([live["ballPoints"][name] for name in ("data-head-ball", "data-hand-ball")],
                                         [63, 91])
                        # The Firetruck of the larger layout lies at its saved rectangle too, with its size of 100.
                        group, = [attrs for tag, attrs in tags if attrs.get("id") == "playroom-firetruck"]
                        self.assertEqual((group["data-room"], group["data-toy-kind"], group["data-toy-size"]),
                                         ("Playroom", "firetruck", str(SAVED["Playroom"]["Firetruck"][1])))
                        dx, dy = map(int, re.fullmatch(r"translate\((-?\d+) (-?\d+)\)", group["transform"]).groups())
                        self.assertEqual((parked["left"] + dx, parked["top"] + dy, parked["right"] + dx,
                                          parked["bottom"] + dy), PLAYROOM_FIRETRUCK)
                        # So does the Floor Piano, with its size of 100 and its resting frame, the grabbed and dropped
                        # groups and a frame for each key.
                        group, = [attrs for tag, attrs in tags if attrs.get("id") == "playroom-floor-piano"]
                        self.assertEqual(group["data-toy-class"], "10044")
                        fields = tuple(map(int, group["data-toy-adjectives"].split(",")))
                        self.assertEqual({i: fields[i] for i in PIANO_ADJECTIVES}, PIANO_ADJECTIVES)
                        self.assertEqual((group["data-room"], group["data-toy-kind"], group["data-toy-size"]),
                                         ("Playroom", "floor-piano", str(SAVED["Playroom"]["Floor Piano"][1])))
                        dx, dy = map(int, re.fullmatch(r"translate\((-?\d+) (-?\d+)\)", group["transform"]).groups())
                        self.assertEqual((piano_rest["left"] + dx, piano_rest["top"] + dy, piano_rest["right"] + dx,
                                          piano_rest["bottom"] + dy), PLAYROOM_PIANO)
                        start = html.index('id="playroom-floor-piano"')
                        element = html[start:html.index("</svg>", start)]
                        self.assertEqual(re.findall(r'data-toy-frame="([^"]+)"', element),
                                         ["RestingA", *["GrabbedA"] * 7, *["DroppedA"] * 9,
                                          *(f"Key{key}" for key in range(1, 8))])
                    # The toy closet gives the hand a Train and a Plane, which the Playroom's first fill does not place,
                    # and in the smaller layout a Firetruck and a Floor Piano: each comes as a hidden model of the
                    # closet's copies, with the size 100 that InitToyExtraCode gives it (babyz/rooms.md#the-closets).
                    models = ("train", "plane") if not smaller else ("firetruck", "floor-piano", "train", "plane")
                    for toy in models:
                        start = html.index(f'id="playroom-{toy}"')
                        self.assertTrue(html[html.rindex("<svg", 0, start):start].startswith(
                            '<svg class="movable-toy" display="none" '), toy)
                        self.assertIn('data-toy-size="100"', html[start:html.index(">", start)])
                        self.assertIn(f'data-takes="{toy}"', html)
                    # Both layouts carry the Rattle, which turns through a frame for each roll. Its resting roll shows
                    # centred on the midpoint of its first-fill rectangle, which the saved larger Playroom keeps.
                    group, = [attrs for tag, attrs in tags if attrs.get("id") == "playroom-rattle"]
                    self.assertEqual((group["data-room"], group["data-toy-kind"], group["data-toy-size"]),
                                     ("Playroom", "rattle", str(SAVED["Playroom"]["Rattle"][1])))
                    left, top, right, bottom = PLAYROOM_RATTLE[smaller]
                    middle = (left + right) // 2, (top + bottom) // 2
                    self.assertEqual(group["transform"], f"translate({middle[0]} {middle[1]})")
                    rattle_start = html.index('id="playroom-rattle"')
                    rattle_tags = Tags(html[rattle_start:html.index("</svg>", rattle_start)]).tags
                    turns = [attrs for tag, attrs in rattle_tags if attrs.get("data-toy-frame") == "Turn"]
                    self.assertEqual(len(turns), 256)
                    shown, = [attrs for attrs in turns if "display" not in attrs]
                    x, y = middle[0] + int(shown["x"]), middle[1] + int(shown["y"])
                    self.assertEqual((shown["data-roll"], (x, y, x + int(shown["width"]), y + int(shown["height"]))),
                                     ("-64", PLAYROOM_RATTLE[smaller]))
                    # Both layouts carry the Drum, at its saved rectangle in the larger one, with its size of 100 and
                    # its resting frame, the grabbed and dropped groups and the frames of a beat.
                    group, = [attrs for tag, attrs in tags if attrs.get("id") == "playroom-drum"]
                    self.assertEqual(group["data-toy-class"], "10030")
                    fields = tuple(map(int, group["data-toy-adjectives"].split(",")))
                    self.assertEqual({i: fields[i] for i in DRUM_ADJECTIVES}, DRUM_ADJECTIVES)
                    self.assertEqual({fields[i] for i in DRUM_DRAWS}, {-1})
                    self.assertEqual((group["data-room"], group["data-toy-kind"], group["data-toy-size"]),
                                     ("Playroom", "drum", str(SAVED["Playroom"]["Drum"][1])))
                    dx, dy = map(int, re.fullmatch(r"translate\((-?\d+) (-?\d+)\)", group["transform"]).groups())
                    self.assertEqual((drum_rest["left"] + dx, drum_rest["top"] + dy, drum_rest["right"] + dx,
                                      drum_rest["bottom"] + dy), PLAYROOM_DRUM[smaller])
                    start = html.index('id="playroom-drum"')
                    element = html[start:html.index("</svg>", start)]
                    self.assertEqual(re.findall(r'data-toy-frame="([^"]+)"', element),
                                     ["RestingA", "GrabbedA", *["DroppedA"] * 5, *["Beats"] * 4])
                    # Host::FixZOrder draws them by the bottoms of their rectangles: the piano's, the drum's, the
                    # ball's, then the Firetruck's and the Rattle's.
                    drawn = [html.index(f'id="playroom-{toy}"')
                             for toy in ("floor-piano", "drum", "star-ball", "firetruck", "rattle")
                             if toy not in models]
                    self.assertEqual(drawn, sorted(drawn))
                    sounds = json.loads(re.search(r'id="playroom-toy-audio">(.*?)</script>', html)[1])
                    self.assertEqual((sounds["pickup"]["pickup"], len(sounds["pickup"]["clips"])), ([0, 1], 2))
                    self.assertEqual((sounds["ball"]["drop"], len(sounds["ball"]["clips"])), ([0], 1))
                    self.assertEqual((sounds["plastic"]["contact"], len(sounds["plastic"]["clips"])), ([0, 1, 2], 3))
                    bank = sounds["rattle"]
                    self.assertEqual((bank["pickup"], bank["drop"], len(bank["clips"])), ([0, 1, 2, 3], [4, 5], 6))
                    # The drum's recording for a beat and flavor 8's three plastic pickups.
                    self.assertEqual((sounds["drum"]["beat"], len(sounds["drum"]["clips"])), ([0], 1))
                    self.assertEqual((sounds["plasticPickup"]["pickup"], len(sounds["plasticPickup"]["clips"])),
                                     ([0, 1, 2], 3))
                    if not smaller:
                        bank = sounds["firetruck"]
                        self.assertEqual((bank["pickup"], bank["drop"], bank["horn"], len(bank["clips"])),
                                         ([0, 1, 2, 3, 4], [5, 6, 7, 8, 9], [10, 11], 12))
                        # A recording for each key.
                        self.assertEqual((sounds["piano"]["key"], len(sounds["piano"]["clips"])), (list(range(7)), 7))
        # The pickup's slots 26 and 27 of the global list and the ball's slot 0.
        library = PeFile(self.game / "Resource/BabyzRez.dll")
        listing = next(r for r in library.resources if (r.kind, r.name) == ("TXT", "SOUNDS_GLOBAL"))
        self.assertEqual([PureWindowsPath(sound_paths(library, listing)[1][slot].strip()).name.lower()
                          for slot in STAR_BALL_PICKUP], ["dropplain.wav", "dropplain2.wav"])
        own = next(r for r in ball.resources if (r.kind, r.name) == ("TXT", "SOUNDS_BALL_S1"))
        self.assertEqual(sound_paths(ball, own)[1][0].strip().lower(), "ball.wav")

    def test_script_holds_the_reach_and_the_play_with_a_held_toy(self):
        specs = command_table(script_source(self.game))
        master = ScpFile(PeFile(self.game / "Resource/BabyzRez.dll").get("SCP", "BABY"), specs)
        for action, states in REACH_ACTIONS.items():
            self.assertEqual((master.actions[action].start_state, master.actions[action].end_state), states, action)
        for (start, end), action in TRANSITIONS.items():
            self.assertEqual(transition_action(master, start, end), action, (start, end))
        # The table keeps no transition from state 24 to state 30 or from state 3 to state 22, so those reaches start
        # behind 287 and 371, or behind 357 and 267. Nor one from the reach state to state 24, so action 2 after a
        # fumble starts behind 373 and 286.
        self.assertIsNone(transition_action(master, 24, 30))
        self.assertIsNone(transition_action(master, 3, 22))
        self.assertIsNone(transition_action(master, 30, 24))
        # Metascripts 53 and 289 play action 52 or 288 two to five times, or once around action 670.
        for metascript, action in ((53, 52), (289, 288)):
            first, second = (master.scripts[offset] for offset in master.actions[metascript].scripts)
            self.assertEqual([(op.command, op.arguments) for op in first.instructions[1:-1]],
                             [("playAction2", (action, Expression("rand2", (2, 5))))])
            self.assertEqual([(op.command, op.arguments) for op in second.instructions[1:-1]],
                             [("playAction2", (action, Expression("rand2", (0, 1)))),
                              ("playAction2", (670, Expression("rand2", (1, 3)))),
                              ("playAction2", (action, Expression("rand2", (0, 1))))])

    def test_doll_poses_and_transitions(self):
        specs = command_table(script_source(self.game))
        script = ScpFile(PeFile(self.game / "Resource/BabyzRez.dll").get("SCP", "DOLL"), specs)
        for action, (state, frame) in DOLL_POSES.items():
            pose = script.actions[action]
            self.assertEqual((pose.start_state, pose.end_state, len(pose.scripts)), (state, state, 1), action)
            self.assertEqual(motion_frames(script.scripts[pose.scripts[0]]), [frame] * 3, action)
        for (start, end), (action, count) in DOLL_TRANSITIONS.items():
            self.assertEqual(transition_action(script, start, end), action, (start, end))
            self.assertEqual(len(motion_frames(script.scripts[script.actions[action].scripts[0]])), count, action)
        # Lifted from the pose of action 4, a doll plays frames 390 to 411, the last of them the held pose's.
        self.assertEqual(motion_frames(script.scripts[script.actions[6].scripts[0]]), list(range(390, 412)))

    def test_download_area_ground_sounds(self):
        # Global slots 70 to 76 are the sandy contacts and 77 to 83 the wet ones, each recorded in BabyzSnd.dll.
        listing = PeFile(self.game / "Resource/BabyzRez.dll")
        rows = [PureWindowsPath(row.strip()).name.lower() for row in sound_paths(
            listing, next(r for r in listing.resources if (r.kind, r.name) == ("TXT", "SOUNDS_GLOBAL")))[1]]
        self.assertEqual({ground: [rows[slot] for slot in slots] for ground, slots in GROUND_SOUNDS.items()},
                         {"wet": [f"fo_wetcontact0{n}.wav" for n in range(1, 8)],
                          "sandy": [f"fo_sandycontact0{n}.wav" for n in range(1, 8)]})
        waves = {r.name.upper() for r in PeFile(self.game / "Resource/BabyzSnd.dll").resources if r.kind == "WAV"}
        for slots in GROUND_SOUNDS.values():
            for slot in slots:
                self.assertIn(PureWindowsPath(rows[slot]).stem.upper(), waves)
        # Of the rooms that carry toys, only the Back Yard's ground sounds, and only sandy.
        self.assertEqual({room: list(room_grounds(self.game, room)) for room in GROUND_MATERIALS},
                         {"Attic": [], "Back Yard": ["sandy"], "Clothes Closet": [], "Family Room": [], "Playroom": []})

    def test_playroom_and_nursery_restore_their_own_first_fill(self):
        # Use the stock first-fill sizes and resting rectangles, with fixed draws from the native ranges.
        values = {"Rubber Star Ball": {2: 2}, "Intercom": {2: 32}, "Milk Bottle": {2: 36, 8: 58, 12: 1},
                  "Red Picture Frame": {2: 38}, "Rattle": {2: 45, 7: 8, 10: 40, 26: 48},
                  "Firetruck": {2: 57, 10: 29, 26: 21},
                  "Floor Piano": {2: 37, 6: 5, 7: 8, 9: 50, 10: 50, 19: 10, 23: 10, 24: 10, 26: 10, 34: 100},
                  "Drum": {2: 25, 6: 0, 7: 8, 9: 65, 10: 62, 19: 55, 23: 19, 24: 29, 26: 52, 34: 100},
                  **{name: {2: 24} for name in DOLLS}}
        colors = indexed_bitmap(room_module(self.game, "Playroom").get("BMP", "PLAYROOM"))[3]
        rectangles = {name: toy_layer(self.game, colors, name, point, 1024, 768)["rect"]
                      for name, point in ROOMS["Playroom"].larger}
        for room, toys in SAVED.items():
            data = room_records(room, adjectives=values, rectangles=rectangles if room == "Playroom" else None)
            placements = saved_toy_placements(data, toys, room)
            self.assertEqual(len(data), len(toys) * 736)
            self.assertEqual(set(placements), set(toys))
            attributes = {}
            for name, expected in toys.items():
                record, = placements[name]
                fields = struct.unpack_from("<39i", data, record.record * 736 + 0x220)
                self.assertEqual(record.adjectives, fields)
                attributes[name] = fields
                self.assertEqual((fields[2], record.size, fields[12], fields[34]), expected, (room, name))
            if room == "Nursery":
                continue
            self.assertEqual(placements["Rubber Star Ball"][0].rect, PLAYROOM_BALL)
            truck, = placements["Firetruck"]
            self.assertEqual(truck.rect, PLAYROOM_FIRETRUCK)
            self.assertIn(truck.friction, range(28, 33))
            self.assertIn(truck.elasticity, range(15, 26))
            rattle, = placements["Rattle"]
            self.assertEqual(rattle.rect, PLAYROOM_RATTLE[False])
            self.assertEqual((attributes["Rattle"][7], rattle.friction), (8, 40))
            self.assertIn(rattle.elasticity, range(45, 56))
            self.assertEqual(placements["Floor Piano"][0].rect, PLAYROOM_PIANO)
            self.assertEqual(placements["Drum"][0].rect, PLAYROOM_DRUM[False])
            for toy, fixed in (("Floor Piano", PIANO_ADJECTIVES), ("Drum", DRUM_ADJECTIVES)):
                self.assertEqual({i: attributes[toy][i] for i in fixed}, fixed)
                record, = placements[toy]
                self.assertEqual((record.friction, record.elasticity), (attributes[toy][10], attributes[toy][26]))
            for number, allowed in DRUM_DRAWS.items():
                self.assertIn(attributes["Drum"][number], allowed, number)

    def test_first_fill_dolls_keep_their_size_and_bounce(self):
        for doll, (*_, room, expected) in DOLLS.items():
            if room is None:  # The Clown Doll comes from the closet.
                continue
            with self.subTest(doll=doll):
                large = doll == "Big Teddy Bear"
                fields = {2: 24, 6: 0, 7: 10, 10: 100 if large else 40, 26: 0 if large else 79, 29: 100}
                data = room_records(room, adjectives={doll: fields})
                record, = saved_toy_placements(data, [doll], room)[doll]
                values = struct.unpack_from("<39i", data, record.record * 736 + 0x220)
                self.assertEqual({index: values[index] for index in expected}, expected)
                self.assertEqual((record.size, record.friction), (expected[8], expected[10]))
                if large:
                    self.assertEqual(record.elasticity, 0)
                else:
                    self.assertIn(record.elasticity, range(75, 86))


if __name__ == "__main__":
    unittest.main()
