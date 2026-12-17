"""Compare the bath on the pages with a supplied Babyz installation (babyz/clothing.md#the-bath-on-the-pages).

Run with `BABYZ_GAME_DIR` set: `python -m unittest tests.babyz.test_installed_bath`. The cases compare the bytes at the
addresses the page cites, so a different build fails instead of passing silently, and read the BathTub's module, the
Clothes Closet's module and the baby scripts.
"""
import json
import os
from pathlib import Path
import struct
import unittest

import pefile

from server.petz.assets import PeFile
from server.petz.scp import ScpFile, command_table
from server.petz.textures import indexed_bitmap
from tools.babyz.bathtub import SEAT_DROP, SLOSH, SOUNDS, bathtub_view
from tools.babyz.entry_animation import (BATH_CUES, BATH_GROUPS, BATH_METASCRIPTS, BATH_SCRUB_METASCRIPTS,
                                         CHAIR_GROUPS, CRIB_GROUPS, REACH_GROUPS, metascripts, table_groups,
                                         transition_action)
from tools.babyz.room_inventory import coff_symbols
from tools.babyz.room_preview import ROOMS, room_layers, room_module

GAME = Path(os.environ.get("BABYZ_GAME_DIR", ""))
EXE = "Babyz.exe"
LIBRARY = "Resource/BabyzRez.dll"
TUB = "Resource/Toyz/BathTub.toy"
CLOSET = "Clothes Closet"

NEW_STATE = "?NewState@BabySprite@@QAEXW4BabyState@@@Z"
RAND2 = "?rand2@@YAHHH@Z"
IS_CUED = "?IsCued@ScriptSprite@@QBE_NW4CueType@@@Z"
PICK_FROM_3 = "?PickFrom3@@YAHHHH@Z"
SET_DRIFT = "?SetDriftTarget@Fudger@@QAEXJ@Z"
SHELL = "?g_ShlGlobals@@3PAVCShlGlobals@@A"
BABY_TABLE = "??_7BabySprite@@6BXSound@@@"
# The routines the page cites and those the cited code calls.
EXPORTS = {
    "?Execute@BabyStateHeld@@UAEXAAVCharacterSprite@@_N1@Z": 0x539c4c,
    "?GetChairNearby@CharacterSprite@@UAEPAVAlpoSprite@@XZ": 0x5d9911,
    "?Execute@BabyStateDroppedIntoChairTub@@UAEXAAVCharacterSprite@@_N1@Z": 0x5c3c45,
    "?Execute@BabyGoalBathtub@@UAEXAAVCharacterSprite@@AAVGoalToken@@@Z": 0x5432a6,
    "?Execute@BabyPlanBathtub@@UAEXAAVCharacterSprite@@AAVPlanToken@@@Z": 0x568e7d,
    "?Bathtub1@BabySprite@@UAEXPAVAlpoSprite@@@Z": 0x52bae8,
    "?Execute@BabyStateBathtub@@UAEXAAVCharacterSprite@@_N1@Z": 0x5c913d,
    "?CheckForScrubbingOrTickling@BabySprite@@UAE_N_N@Z": 0x5cb095,
    "?SwitchToNewEnvironment@BabySprite@@UAEXXZ": 0x58e81e,
    NEW_STATE: 0x5885da, RAND2: 0x4f9165, IS_CUED: 0x4d4774, PICK_FROM_3: 0x4f8f9a, SHELL: 0x7c4858,
    SET_DRIFT: 0x4ae644,
}
# The baby's slots that the cited code calls.
SLOTS = {
    0x98: "?ResetStack@BabySprite@@UAEXW4ResetType@@H@Z", 0xf4: "?LookAtUser@ScriptSprite@@UAEXXZ",
    0xfc: "?LookAtRandomPoint@ScriptSprite@@UAEXXZ", 0x238: "?GetAdjValue@AlpoSprite@@UBEHW4EAdj@@@Z",
    0x44c: "?GetSecondsSinceFrame@CharacterSprite@@UBEHJ@Z",
    0x4e0: "?GetChairNearby@CharacterSprite@@UAEPAVAlpoSprite@@XZ",
    0x524: "?SetFreeToAutoTalk@CharacterSprite@@UAEX_N@Z", 0x578: "?PopScript@BabySprite@@UAE_NPAH@Z",
    0x5b8: "?RequestBabyVocalization@BabySprite@@UAEXW4BabySoundType@@W4DramaVariableIndex@@@Z",
    0x5f8: "?CreateBubbleSuit@BabySprite@@UAEXXZ", 0x714: "?CheckForScrubbingOrTickling@BabySprite@@UAE_N_N@Z",
    0x7b8: "?Bathtub1@BabySprite@@UAEXPAVAlpoSprite@@@Z", 0x8e8: "?PushScript@BabySprite@@UAEXH@Z",
    0xa14: "?ForceADiaperOnIfNeeded@BabySprite@@UAEXXZ",
    0x47c: "?GetSpriteRotation1@CharacterSprite@@UBEHPAVAlpoSprite@@@Z",
    0x720: "?WhichBallBeingPet@BabySprite@@UAEHXZ", 0x154: "?MapFromUBall@BabySprite@@UAEHW4UBall@@@Z",
}
CODE = (
    # BabyStateHeld lets a baby go into the sprite that GetChairNearby (slot +0x4e0) finds when its toy type,
    # adjective 2 (slot +0x238), is 30, the high chair's, or 3, the tub's ...
    (0x53a976, "8b45e88b108b4de8ff92e00400008985c8fcffff83bdc8fcffff000f84420100006a028b85c8fcffff8b108b8dc8fcffffff"
               "923802000083f81e741f6a028b85c8fcffff8b108b8dc8fcffffff923802000083f8030f8508010000"),
    # ... and, tied to it in field 0x5444, enters state 12.
    (0x53aaca, "6a0c8b4de8e806db0400"),
    # GetChairNearby takes a sprite whose sit point (slot +0x400) lies less than 100 pixels left or right of the baby's
    # point and 50 to 200 pixels below it, unless the sprite's slot +0x3fc answers true.
    (0x5d9ce8, "ff90000400008b088b5004894da08955a48b45a083e8648945908b4da083c164894d988b55a481eac80000008955948b45a4"
               "83e83289459c8b4da88b118b4da8ff92fc03000025ff00000085c00f85bb0000008b45c83b45907c248b4dc83b4d987d1c8b"
               "55cc3b55947c148b45cc3b459c7d0c"),
    # A lift deletes the active goal (goal manager slots +0xc and +0x24) when it is 12, the high chair's, or 1, the
    # tub's.
    (0x53a071, "8378040c741d8b45e88b88fc4500008b55e88b82fc4500008b10ff520c83780401751b6a016a008b45e88b88fc4500008b55"
               "e88b82fc4500008b10ff5224"),
    # In a tub state 12 keeps the tub's sit turn (slot +0x404) in field 0x7614, looks at the player and pushes action
    # 435 ...
    (0x5c3ef5, "8b45ec8b108b4decff920404000089857cfdffff8b45e48b8d7cfdffff8988147600008b55e48b028b4de4ff90f400000068"
               "b30100008b4de48b118b4de4ff92e8080000"),
    # ... glides for 18 updates, field 0x7474, and clears its count, field 0x7564 ...
    (0x5c4005, "8b45e4c78074740000120000008b4de4c7816475000000000000"),
    # ... and after the action adds goal 12 for a high chair and goal 1 for the tub at priority 100.
    (0x5c46a6, "6a648b45e8f7d81bc083e00b83c00150"),
    # BabyGoalBathtub::Execute starts plan 1, field 0x44.
    (0x5432cc, "8b550cc6825c010000018b450cc6805d010000008b4d0cc6815e010000008b550cc7424401000000"),
    # In step 0 BabyPlanBathtub calls Bathtub1 (slot +0x7b8) with the plan's sprite, field 0x24.
    (0x568ebf, "8b550c8b42388945ec837dec00740e837dec017e44837dec037e1feb3c8b4d0c8b51248955f48b45f4508b4df88b118b4df8"
               "ff92b8070000"),
    # Bathtub1 ties the baby to that sprite at field 0x5438 ...
    (0x52baf1, "8b45f40538540000"),
    # ... resets the stack with type 0 and 5 (slot +0x98) and enters state 2.
    (0x52bba2, "6a056a008b4df48b118b4df4ff92980000006a028b4df4e81cca0500"),
    # BabyStateBathtub's entry pushes action 499 (slot +0x8e8) and keeps metascript 500 as its action, field 0x5420 ...
    (0x5c91cc, "68f30100008b4dc48b118b4dc4ff92e80800008b45c4c78020540000f4010000"),
    # ... looks at the player (slot +0xf4) ...
    (0x5c92ee, "8b45c48b108b4dc4ff92f4000000"),
    # ... clears fields 0x7614, 0x7564, its count, and 0x7568, its wish to get out, draws its wait, rand2(60, 120)
    # seconds, into field 0x7618 and has no emotion, field 0x761c.
    (0x5c93ff, "8b4dc4c78114760000000000008b55c4c78264750000000000008b45c4c68068750000006a786a3ce839fdf2ff83c4088b4d"
               "c48981187600008b55c4c7821c760000ffffffff"),
    # Its exit turns automatic talking on (slot +0x524) and takes its emotion from the list at field 0x4600.
    (0x5c9445, "8b451025ff00000085c074366a018b4dc48b118b4dc4ff92240500008b45c48b881c760000518b55c48b8a004600008b45c4"
               "8b90004600008b02ff5018e9800c0000"),
    # Its update counts itself, asks CheckForScrubbingOrTickling (slot +0x714), resets the stack for a scrub that
    # comes while metascript 500 plays, and pops (slot +0x578). It ends there when the pop answers true.
    (0x5c9487, "8b4dc48b916475000083c2018b45c48990647500006a008b4dc48b118b4dc4ff92140700008845d08b45d025ff00000085c0"
               "74218b4dc481b920540000f401000075126a056a008b55c48b028b4dc4ff90980000008d4df0518b55c48b028b4dc4ff9078"
               "05000025ff00000085c07405e90b0c0000"),
    # Cue 7 turns the baby in the water and cue 6 splashes.
    (0x5c94fc, "6a078b4dc4e86eb2f0ff"),
    (0x5c9616, "6a068b4dc4e854b1f0ff"),
    # At cue 7 the tub plays a sound of moving water (its slot +0x41c). At a 75 percent chance the baby's turn (slot
    # +0x47c) picks a drift, rand2(-3, -1) above 64, rand2(1, 3) below -64 and rand2(-3, 3) otherwise, which
    # SetDriftTarget gives the rotation fudger at field 0x1d0, and field 0x7614 counts rand2(10, 20) updates.
    (0x5c9513, "8b4dec8b118b4decff921c040000ff152c846c00c1f80299b964000000f7f933c083fa4b0f9cc025ff00000085c00f84890000"
               "00c745bc000000008b4dc4518b55c48b028b4dc4ff907c0400008945c0837dc0407e116aff6afde8f3fbf2ff83c4088945bc"
               "eb26837dc0c07d116a036a01e8dcfbf2ff83c4088945bceb0f6a036afde8cbfbf2ff83c4088945bc8b4dbc5133d269d2b800"
               "00008b45c48d8c10d0010000e88950eeff6a146a0ae8a1fbf2ff83c4088b4dc4898114760000"),
    # Each update counts field 0x7614 down and sets a drift of 0 as it reaches 0.
    (0x5c95d0, "8b55c483ba14760000007e3a8b45c48b881476000083e9018b55c4898a147600008b45c483b8147600000075196a0033c969"
               "c9b80000008b55c48d8c0ad0010000e82e50eeff"),
    # At cue 6 the tub splashes (slot +0x418) at a 50 percent chance and otherwise plays a hand splash (slot +0x414).
    (0x5c9629, "ff152c846c00c1f80299b964000000f7f933c083fa320f9cc025ff00000085c074108b4dec8b118b4decff9218040000eb0e"
               "8b45ec8b108b4decff9214040000"),
    # At a completed action, bit 0 of the pop's flags, a scrubbed baby looks at the player ...
    (0x5c9677, "8b4dd081e1ff00000085c90f84150100008b55c48b028b4dc4ff90f4000000"),
    # ... and one that is not scrubbed ...
    (0x5c9669, "8b45f083e00185c00f84b80900008b4dd081e1ff00000085c90f8415010000"),
    # ... and looks at no floating toy looks at a 50 percent chance, 90 with a sprite it looks at in field 0x7658: at
    # the player (slot +0xf4) at 70 percent and else at a random point (slot +0xfc).
    (0x5c99c9, "8b45c48b8858760000898dfcfeffff8bb5fcfefffff7de1bf683e62883c632ff152c846c00c1f80299b964000000f7f933c0"
               "3bd60f9cc025ff00000085c00f844f010000ff152c846c00c1f80299b964000000f7f933c083fa460f9cc025ff00000085c0"
               "74168b4dc48b118b4dc4ff92f40000008985d0feffffeb148b45c48b108b4dc4ff92fc0000008985d0feffff"),
    # It wants out when the count exceeds 14 times the wait, or when it cried before, field 0x51b0, and
    # GetSecondsSinceFrame (slot +0x44c) gives less than 30.
    (0x5c9b5c, "8b4dc433d28a916875000085d20f85a40000008b45c48b88187600006bc90e8b55c4398a647500007f298b45c483b8b05100"
               "00007e278b4dc48b91b0510000528b45c48b108b4dc4ff924c04000083f81e7d0a8b45c4c6806875000001"),
    # A scrubbed baby takes metascript 501 as its action, and one that plays 501 unscrubbed takes 500 again and, while
    # the hand, field 0x7c8574, holds nothing, turns the cursor back to neutral.
    (0x5c9bb9, "8b4dd081e1ff00000085c9740f8b55c4c78220540000f5010000eb3e8b45c481b820540000f5010000752f8b4dc4c7812054"
               "0000f40100008b1574857c008995ecfeffff83bdecfeffff00750d6a008b0d10ef7b00e805f3ecff"),
    # CheckForScrubbingOrTickling answers true when the hand's sprite overlaps the baby's rectangle, edges apart, and
    # its toy type, adjective 2, is 9, 44 or 56, or when it is 58 and its slot +0x3f0 answers for the baby ...
    (0x5cb107, "a174857c008945d08b4dd0894dfc837dfc000f84e30000008b55fc8b028b4dfcff50388945cc8b4dcc8b113b55f47d2a8b45"
               "cc8b48043b4df87d1f8b55cc8b42083b45ec7e148b4dcc8b510c3b55f07e09c745bc00000000eb07c745bc0100000033c083"
               "7dbc000f94c025ff00000085c074466a028b4dfc8b118b4dfcff923802000083f809742a6a028b45fc8b108b4dfcff923802"
               "000083f82c74156a028b45fc8b108b4dfcff923802000083f8387507b001e9be0100006a028b45fc8b108b4dfcff92380200"
               "0083f83a75288b45c0508b4dfc894db88b55b88b028b4db8ff90f003000025ff00000085c07407b001e981010000e9820000"
               "00"),
    # ... and otherwise when WhichBallBeingPet (slot +0x720) gives another ball than universal ball 0
    # (MapFromUBall(0), slot +0x154), which it gives when no ball is pet.
    (0x5cb284, "8b4dc08b118b4dc0ff92200700008bf06a008b45c08b108b4dc0ff92540100003bf00f84bd000000"),
    # Then it takes metascript 629, action 0x275, at a 75 percent chance, turns its automatic talking off and notes the
    # shell's frame counter, field 0x67c, in field 0x51b0. In 629 it takes 500 at a 20 percent chance and talks again.
    (0x5c9c13, "8b45c433c98a886875000085c90f84b30000008b55c481ba20540000750200007456ff152c846c00c1f80299b964000000f7"
               "f933c083fa4b0f9cc025ff00000085c074348b4dc4c78120540000750200006a008b55c48b028b4dc4ff90240500008b4dc4"
               "8b1558487c008b827c0600008981b0510000eb4e8b4dc481b92054000075020000753fff152c846c00c1f80299b964000000"
               "f7f933c083fa140f9cc025ff00000085c0741d8b4dc4c78120540000f40100006a018b55c48b028b4dc4ff9024050000"),
    # Its emotion: in 629 always, of strength rand2(1, 30), emotion 2 at a 50 percent chance and else 1, and otherwise
    # at a 75 percent chance, of strength rand2(1, 100) ...
    (0x5c9cfa, "8b45c433c981b820540000750200000f94c1884db88b55b881e2ff00000085d27526ff152c846c00c1f80299b964000000f7"
               "f933c083fa4b0f9cc025ff00000085c00f84b50200008b4db881e1ff00000085c974146a1e6a01e80df4f2ff83c4088985cc"
               "feffffeb126a646a01e8f9f3f2ff83c4088985ccfeffff8b55b881e2ff00000085d2742fff152c846c00c1f80299b9640000"
               "00f7f933c083fa320f9cc025ff000000f7d81bc0f7d883c0018985c8feffffeb0ac785c8feffff00000000"),
    # ... with a sound of type PickFrom3(11, 5, 18) out of 629 (slot +0x5b8).
    (0x5c9fcb, "8b55b881e2ff00000085d2751f6a016a126a056a0be8b5eff2ff83c40c508b45c48b108b4dc4ff92b8050000"),
    # Then it pushes its action and pops, and ends there when the pop answers true ...
    (0x5c9ff7, "8b45c48b8820540000518b55c48b028b4dc4ff90e80800008d4df0518b55c48b028b4dc4ff907805000025ff00000085c074"
               "05e9d8000000"),
    # ... and otherwise puts universal ball 17 (slots +0x154 and +0x16c) on the tub's sit point (slot +0x400).
    (0x5ca02f, "8d8d68ffffff518b55ec8b028b4decff90000400008b088b5004894dd48955d86a118b45c48b108b4dc4ff9254010000508d"
               "8560ffffff508b4dc48b118b4dc4ff926c010000"),
    # SwitchToNewEnvironment, after ForceADiaperOnIfNeeded, sends the bubble suit, field 0x54e4, away (its slot
    # +0x3d0, Sprite_BubbleSuit::GoAway).
    (0x58e948, "8b4db08b91e45400008955c4837dc4000f84de0000008b45c08945a88b4db08b91e45400008955a86a008b45b0508b4da88b"
               "118b4da8ff92d0030000"),
)
CALLS = {0x53aacf: NEW_STATE, 0x52bbb9: NEW_STATE, 0x5c9427: RAND2, 0x5c9501: IS_CUED, 0x5c961b: IS_CUED,
         0x5c9d53: RAND2, 0x5c9d67: RAND2, 0x5c9fe0: PICK_FROM_3, 0x5c956d: RAND2, 0x5c9584: RAND2, 0x5c9595: RAND2,
         0x5c95b6: SET_DRIFT, 0x5c95bf: RAND2, 0x5c9611: SET_DRIFT}
# The shell whose frame counter the wish to get out notes, and the import slot of the rand calls.
SHELL_LOAD, RAND_SLOT = 0x5c9c77, 0x6c842c
# GetNearestActionForCorePose(1) lifts a baby in state 42 with action 442 and in states 3, 24 and 25 with action 17:
# the byte table at 0x59450a picks the case, and the case table at 0x5944d2 its code.
LIFTS = {42: 442, 3: 17, 24: 17, 25: 17}

# The tub's routines and tables by the module's own symbols. The baby's states call its sit point, its sit turn, its
# drawing and its sounds through the table (slots +0x400, +0x404, +0x84, +0x414, +0x418 and +0x41c), and
# MoveAlpoInside through its Host part (slot +0x18).
TUB_TABLE, TUB_HOST = "??_7Sprite_BathTub_X1@@6BXSound@@@", "??_7Sprite_BathTub_X1@@6BHost@@@"
TUB_SYMBOLS = {
    "?GetSitAlignAngle@Sprite_BathTub_X1@@UAEHXZ": 0x16f0,
    "?MoveAlpoInside@Sprite_BathTub_X1@@UAE_NAAVAlpoSprite@@PAV2@@Z": 0x22c0,
    "?GetSitAlignPoint@Sprite_BathTub_X1@@UAE?AU?$XTPoint@H@@XZ": 0x2b40,
    "?Draw@Sprite_BathTub_X1@@UAEXPAU?$XTRect@HJ@@0PAVXDrawPort@@W4EStackDraw@@@Z": 0x2ef0,
    "?PlayHandSplashSound@Sprite_BathTub_X1@@UAEXXZ": 0x2040, "?PlaySplashSound@Sprite_BathTub_X1@@UAEXXZ": 0x2080,
    "?PlayWaterMoveSound@Sprite_BathTub_X1@@UAEXXZ": 0x20f0,
    TUB_TABLE: 0x5ad4, TUB_HOST: 0x5a9c,
}
TUB_SLOTS = {(TUB_TABLE, 0x400): 0x2b40, (TUB_TABLE, 0x404): 0x16f0, (TUB_TABLE, 0x84): 0x2ef0,
             (TUB_TABLE, 0x414): 0x2040, (TUB_TABLE, 0x418): 0x2080, (TUB_TABLE, 0x41c): 0x20f0,
             (TUB_HOST, 0x18): 0x22c0}
TUB_CODE = (
    # GetSitAlignAngle draws rand2(-50, 50) ...
    (0x16f0, "6a326aceff156c54001083c408c3"),
    # ... and GetSitAlignPoint gives the draw point (slot +0x40) 10 pixels lower.
    (0x2b40, "8b0183ec088d54240052ff50408b108b48048b44240c83c10a891089480483c408c20400"),
    # PlayHandSplashSound plays slot (rand() >> 2) % 2 of the tub's list (slot +0x380) ...
    (0x2040, "83ec1456576a008bf16a006a648b3e6a00ff1558550010c1f802250100008079054883c8fe40508d44241c508bceff9780"
             "0300005f5e83c414c3"),
    # ... PlaySplashSound slot 2 + (rand() >> 2) % 2 and, with no slosh, field 0x458c at -1, starts one of state
    # rand2(0, 1), field 0x4590 ...
    (0x2080, "83ec1456576a008bf16a006a648b3e6a00ff1558550010c1f802250100008079054883c8fe4083c0028bce508d44241c50ff"
             "978003000083be8c450000ff751d6a016a00c7868c45000000000000ff156c54001083c4088986904500005f5e83c414c3"),
    # ... and PlayWaterMoveSound slot 4 + (rand() >> 2) % 5.
    (0x20f0, "83ec1456576a008bf16a006a648b3e6a00ff1558550010c1f80299b905000000f7f98bce83c204528d54241c52ff97800300"
             "005f5e83c414c3"),
    # MoveAlpoInside, for a sprite that answers its slot +0x1c, as the baby's GetIsAlpo does, starts a slosh of state
    # rand2(1, 2) when none plays (fields 0xa3c and 0xa40 of the Host part).
    (0x22dd, "8bcf8b07ff501c84c00f8482000000"),
    (0x232e, "8a86580a000084c0750b8d8eb0c4ffffe8edfaffff83be3c0a0000ff0f854d0200006a026a0189ae3c0a0000ff156c540010"
             "83c4088986400a0000"),
    # Draw shows SloshInMid in state 1, SloshBig in state 2 and SloshSmall otherwise, the group's frame at the count,
    # and stops the slosh once the count passes the group's GetCommentCount.
    (0x2fb0, "8b869045000083f80175238b8e284500008b2d845400106870b60010ffd58bbe284500006870b600100fbfd8eb4983f80275"
             "238b8e284500008b2d845400106864b60010ffd58bbe284500006864b600100fbfd8eb218b8e284500008b2d845400106"
             "8e4b50010ffd58bbe2845000068e4b500100fbfd88bcfffd5508bcfff15245000108b8e8c4500008bd385c9895424787c19"
             "03d9413bc8898e8c4500007e0cc7868c450000ffffffff8bda"),
)
TUB_STRINGS = {0xb670: "SloshInMid", 0xb664: "SloshBig", 0xb5e4: "SloshSmall"}
# The frames of SloshSmall, SloshInMid and SloshBig.
SLOSH_FRAMES = (22, 24, 21)
TUB_RAND = 0x10005558
TUB_RAND2 = 0x1000546c
# The tub's sit point in the Clothes Closet's larger and smaller layouts.
SEATS = {True: (500, 610), False: (402, 475)}

# The bath's actions in BABY: the states each plays between and its number of scripts.
ACTIONS = {435: (6, 42, 1), 498: (42, 3, 1), 499: (3, 3, 5), 286: (3, 24, 1), 287: (24, 3, 1), 293: (3, 25, 1),
           294: (25, 25, 4), 295: (25, 3, 1), 535: (3, 3, 2), 442: (42, 6, 1), 2: (24, 24, 4), 500: (0, 0, 4),
           629: (0, 0, 5)}
# Metascript 500 plays the idle goal's metascripts 11 and 12 with actions 499 and 2, and 629 the vocal metascript
# 630 before action 2, 294 or 535.
SIT = ["playAction2", 2, ["rand2", 2, 4]]
VOCAL = ["playAction2", 630, 1]
SCRIPTS = {
    "500": [[["startBlockLoop1", ["rand2", 1, 2]], ["playAction2", 11, 1], ["playAction2", 499, ["rand2", 1, 2]],
             ["endBlock0"]],
            [["lookAtUser0"], SIT], [["lookAtRandomPt0"], SIT],
            [["startBlockLoop1", ["rand2", 2, 3]], ["playAction2", 11, 1], ["playAction2", 2, 1], ["endBlock0"],
             ["startBlockChance1", 30], ["playAction2", 12, 1], ["playAction2", 2, 1], ["cueCode1", 23],
             ["playAction2", 2, 1], ["endBlock0"]]],
    "629": [[["lookAtUser0"], VOCAL, SIT], [["lookAtUser0"], VOCAL, SIT], [["lookAtRandomPt0"], VOCAL, SIT],
            [["lookAtUser0"], VOCAL, ["playAction2", 294, ["rand2", 2, 4]]], [VOCAL, ["playAction2", 535, 1]]],
}
# The groups of the bath (tools/babyz/entry_animation.py BATH_GROUPS): the states each plays between and its frame
# count, and the groups of each action.
FRAMES = {"bath-drop-": (6, 42, 26), "bath-42-3-": (42, 3, 9), "bath-499-0-": (3, 3, 16), "bath-499-1-": (3, 3, 13),
          "bath-499-2-": (3, 3, 14), "bath-499-3-": (3, 3, 35), "bath-499-4-": (3, 3, 28), "bath-3-24-": (3, 24, 5),
          "bath-24-3-": (24, 3, 5), "bath-3-25-": (3, 25, 17), "bath-294-0-": (25, 25, 19),
          "bath-294-1-": (25, 25, 19), "bath-294-2-": (25, 25, 15), "bath-294-3-": (25, 25, 15),
          "bath-25-3-": (25, 3, 9), "bath-535-0-": (3, 3, 16), "bath-535-1-": (3, 3, 17), "bath-lift-": (42, 6, 26)}
GROUP_ACTIONS = {"435": ["bath-drop-"], "499": [f"bath-499-{index}-" for index in range(5)],
                 "294": [f"bath-294-{index}-" for index in range(4)], "535": ["bath-535-0-", "bath-535-1-"],
                 "442": ["bath-lift-"]}
# A pose view that holds the crib's, the high chair's or the reach's groups plays these of the bath with those: the
# groups left out, and the groups of actions 435 and 442.
SHARED = {"crib": ({"bath-3-24-", "bath-24-3-"}, "bath-drop-", "bath-lift-"),
          "chair": ({"bath-drop-", "bath-lift-"}, "chair-drop-", "chair-lift-"),
          "reach": ({"bath-24-3-"}, "bath-drop-", "bath-lift-")}
TRANSITIONS = {(42, 3): 498, (3, 24): 286, (24, 3): 287, (3, 25): 293, (25, 3): 295}
# Metascript 501, which a scrubbed baby plays, and action 66, of two scripts that each push one vocal action.
SCRUB_TURN = [["lookAtUser0"], ["cueCode1", 7], ["playAction2", 66, ["rand2", 0, 1]]]
SCRUB = {"501": [[*SCRUB_TURN, ["playAction2", 64, 1]], [*SCRUB_TURN, ["playAction2", 46, 1]],
                 [*SCRUB_TURN, ["playAction2", 46, 1]]],
         "66": [[["playLayeredVocalAction3", 23, 1, 0]], [["playLayeredVocalAction3", 24, 1, 0]]]}
# The actions that metascript 501 plays in state 13, and the transitions to state 13 and back.
SCRUB_ACTIONS = {64: (13, 13, 1), 46: (13, 13, 2)}
SCRUB_TRANSITIONS = {(3, 13): 45, (13, 3): 47}


@unittest.skipUnless(os.environ.get("BABYZ_GAME_DIR"), "Set BABYZ_GAME_DIR to compare with a Babyz installation")
class InstalledBathTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.exe = pefile.PE(str(GAME / EXE))
        cls.base = cls.exe.OPTIONAL_HEADER.ImageBase
        cls.exports = {symbol.name.decode(): cls.base + symbol.address
                       for symbol in cls.exe.DIRECTORY_ENTRY_EXPORT.symbols if symbol.name}
        cls.imports = {item.address: item.name.decode() for entry in cls.exe.DIRECTORY_ENTRY_IMPORT
                       for item in entry.imports if item.name}

    def code(self, address: int, size: int) -> bytes:
        return self.exe.get_data(address - self.base, size)

    def called(self, address: int) -> int:
        code = self.code(address, 5)
        self.assertEqual(code[0], 0xe8, f"{address:#x}")
        return address + 5 + struct.unpack_from("<i", code, 1)[0]

    def test_the_bath_in_the_executable(self):
        self.assertEqual({name: self.exports[name] for name in EXPORTS}, EXPORTS)
        for offset, name in SLOTS.items():
            target, = struct.unpack("<I", self.code(self.exports[BABY_TABLE] + offset, 4))
            self.assertEqual(target, self.exports[name], f"{offset:#x}")
        for address, expected in CODE:
            self.assertEqual(self.code(address, len(expected) // 2).hex(), expected, f"{address:#x}")
        for address, name in CALLS.items():
            self.assertEqual(self.called(address), self.exports[name], f"{address:#x}")
        load = self.code(SHELL_LOAD, 6)
        self.assertEqual((load[:2].hex(), struct.unpack_from("<I", load, 2)[0]), ("8b15", self.exports[SHELL]))
        self.assertEqual(self.imports[RAND_SLOT], "rand")
        for state, action in LIFTS.items():
            case = self.code(0x59450a + state - 2, 1)[0]
            target, = struct.unpack("<I", self.code(0x5944d2 + 4 * case, 4))
            code = self.code(target, 11)
            found = code[:4].hex(), code[6], struct.unpack_from("<I", code, 7)[0]
            self.assertEqual(found, ("837d0801", 0xb8, action), f"state {state}")

    def test_the_tub(self):
        tub = pefile.PE(str(GAME / TUB))
        base = tub.OPTIONAL_HEADER.ImageBase
        symbols = {symbol["name"]: symbol["rva"] for symbol in coff_symbols(PeFile(GAME / TUB))}
        self.assertEqual({name: symbols.get(name) for name in TUB_SYMBOLS}, TUB_SYMBOLS)
        for (table, slot), rva in TUB_SLOTS.items():
            target, = struct.unpack("<I", tub.get_data(TUB_SYMBOLS[table] + slot, 4))
            self.assertEqual(target, base + rva, f"{table}+{slot:#x}")
        for rva, expected in TUB_CODE:
            self.assertEqual(tub.get_data(rva, len(expected) // 2).hex(), expected, f"{rva:#x}")
        self.assertIn(f"83c1{SEAT_DROP:02x}", dict(TUB_CODE)[0x2b40])
        imports = {item.address: (entry.dll.decode(), item.name.decode()) for entry in tub.DIRECTORY_ENTRY_IMPORT
                   for item in entry.imports if item.name}
        self.assertEqual(imports[TUB_RAND2], (EXE, RAND2))
        for rva, name in TUB_STRINGS.items():
            self.assertEqual(tub.get_data(rva, len(name) + 1), name.encode() + b"\0", f"{rva:#x}")
        # The tub's rand and the game's are the one generator of MSVCRT.
        self.assertEqual(imports[TUB_RAND], ("MSVCRT.dll", "rand"))
        libraries = {item.address: entry.dll.decode() for entry in self.exe.DIRECTORY_ENTRY_IMPORT
                     for item in entry.imports}
        self.assertEqual(libraries[RAND_SLOT], "MSVCRT.dll")
        # The prepared scene names the sit point and the slosh groups' lengths, the page draws the front again and
        # plays the tub's list, where the pose view holds the bath's frames.
        module = room_module(GAME, CLOSET)
        width, height, _, colors = indexed_bitmap(module.get("BMP", ROOMS[CLOSET].backdrop))
        language = next(r.language for r in module.resources if (r.kind, r.name) == ("BMP", ROOMS[CLOSET].backdrop))
        self.assertEqual(SLOSH, tuple(TUB_STRINGS[rva] for rva in (0xb5e4, 0xb670, 0xb664)))
        for larger, seat in SEATS.items():
            with self.subTest(larger=larger):
                layers = room_layers(GAME, CLOSET, module, colors, width, height, larger)
                self.assertEqual(bathtub_view(GAME, colors, layers, "", width, height, language), ("", "", ""))
                attribute, layer, scripts = bathtub_view(GAME, colors, layers, '"bath-499-0-0"', width, height,
                                                         language)
                self.assertEqual(attribute, ' data-bathtub="{},{}" data-bathtub-slosh="{},{},{}"'.format(
                    *seat, *SLOSH_FRAMES))
                self.assertIn('<defs><g id="bathtub-front"', layer)
                bank = json.loads(scripts.split('id="bathtub-audio">')[1].split("</script>")[0])
                self.assertEqual({sound: bank[sound] for sound in SOUNDS},
                                 {"hand": [0, 1], "splash": [2, 3], "water": [4, 5, 6, 7, 8]})
                self.assertEqual(len(bank["clips"]), 9)
                self.assertIn('addEventListener("babyz-bathtub-sound"', scripts)

    def test_the_bath_actions_and_groups(self):
        library = PeFile(GAME / LIBRARY)
        commands = command_table((GAME / EXE).read_bytes())
        master = ScpFile(library.get("SCP", "BABY"), commands)
        sources = [("BABY", master), ("CU", ScpFile(library.get("SCP", "CU"), commands))]
        for number, (start, end, count) in ACTIONS.items():
            with self.subTest(action=number):
                action = master.actions[number]
                self.assertEqual((action.start_state, action.end_state, len(action.scripts)), (start, end, count))
        self.assertEqual(metascripts(sources, BATH_METASCRIPTS), SCRIPTS)
        self.assertEqual(metascripts(sources, BATH_SCRUB_METASCRIPTS), SCRUB)
        for number, (start, end, count) in SCRUB_ACTIONS.items():
            action = master.actions[number]
            self.assertEqual((action.start_state, action.end_state, len(action.scripts)), (start, end, count))
        for (start, end), action in SCRUB_TRANSITIONS.items():
            self.assertEqual(transition_action(master, start, end), action)
        for (start, end), action in TRANSITIONS.items():
            self.assertEqual(transition_action(master, start, end), action)
        # Action 499 sends cues 6 and 7 besides 0 and 24. Without them its groups would stop before their end, and the
        # page would have no bath.
        self.assertEqual(table_groups(sources, master, {}, BATH_GROUPS), ([], {}))
        groups, actions = table_groups(sources, master, {}, BATH_GROUPS, cues=BATH_CUES)
        self.assertEqual({prefix: (start, end, len(frames)) for prefix, start, end, frames in groups}, FRAMES)
        self.assertEqual(actions, GROUP_ACTIONS)
        for name, rows in (("crib", CRIB_GROUPS), ("chair", CHAIR_GROUPS), ("reach", REACH_GROUPS)):
            with self.subTest(shared=name):
                shared, actions = table_groups(sources, master, dict.fromkeys(row[0] for row in rows), BATH_GROUPS,
                                               cues=BATH_CUES)
                left_out, drop, lift = SHARED[name]
                self.assertEqual([prefix for prefix, *_ in shared],
                                 [prefix for prefix in FRAMES if prefix not in left_out])
                self.assertEqual((actions["435"], actions["442"]), ([drop], [lift]))


if __name__ == "__main__":
    unittest.main()
