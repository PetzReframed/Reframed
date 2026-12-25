"""Compare stock bath modules, actions, effects and audio (babyz/clothing.md#the-bath-on-the-pages).

Set BABYZ_GAME_DIR to rebuilt files or an installation. The installation also supports comparisons
with the original Babyz.exe routines.
"""
import json
import os
from pathlib import Path, PureWindowsPath
import struct
import unittest
from xml.etree import ElementTree

import pefile

from server.petz.assets import PeFile
from server.petz.legacy_filmstrip import decode_legacy_filmstrip
from server.petz.scp import ScpFile, command_table
from server.petz.textures import indexed_bitmap
from tools.babyz.bathtub import DRIP, DRIP_GROUP, SEAT_DROP, SLOSH, SOUNDS, bathtub_view
from tools.babyz.entry_animation import (BATH_CUES, BATH_GROUPS, BATH_METASCRIPTS, BATH_SCRUB_METASCRIPTS,
                                         CHAIR_GROUPS, CRIB_GROUPS, REACH_GROUPS, metascripts, table_groups,
                                         transition_action)
from tools.babyz.nursery_browser import BUBBLE_SOUNDS, filmstrip_group, frame_source
from tools.babyz.nursery_preview import named_frame, toy_filmstrip
from tools.babyz.program import script_source
from tools.babyz.room_inventory import coff_symbols
from tools.babyz.room_preview import BATHTUB_FRONT, RESTING_FILMSTRIPS, ROOMS, room_layers, room_module

GAME = Path(os.environ.get("BABYZ_GAME_DIR", ""))
EXE = "Babyz.exe"
LIBRARY = "Resource/BabyzRez.dll"
TUB = "Resource/Toyz/BathTub.toy"
CLOSET = "Clothes Closet"
# The module that blows the bubble suit's bubbles, which the page holds as it is.
BUBBLES = Path(__file__).resolve().parents[2] / "web/babyz/bubbles.mjs"

NEW_STATE = "?NewState@BabySprite@@QAEXW4BabyState@@@Z"
RAND2 = "?rand2@@YAHHH@Z"
IS_CUED = "?IsCued@ScriptSprite@@QBE_NW4CueType@@@Z"
PICK_FROM_3 = "?PickFrom3@@YAHHHH@Z"
SET_DRIFT = "?SetDriftTarget@Fudger@@QAEXJ@Z"
SHELL = "?g_ShlGlobals@@3PAVCShlGlobals@@A"
BABY_TABLE = "??_7BabySprite@@6BXSound@@@"
REM_ALPO = "?RemAlpo@Host@@QAEAAVAlpoSprite@@AAV2@@Z"
# The routines the page cites and those the cited code calls.
EXPORTS = {
    "?Execute@BabyStateHeld@@UAEXAAVCharacterSprite@@_N1@Z": 0x539c4c,
    "?GetChairNearby@CharacterSprite@@UAEPAVAlpoSprite@@XZ": 0x5d9911,
    "?IsSpriteInContainer1@CharacterSprite@@UBE_NPAVAlpoSprite@@@Z": 0x5d6528,
    "?GetSpriteHoldingThis@@YAPAVAlpoSprite@@PAV1@@Z": 0x649b88,
    "?GetIsChrz@XSprite@@UBE_NXZ": 0x419810,
    "?MoveAlpoToHere@Oberon@@QAEAAVAlpoSprite@@AAV2@H@Z": 0x5f3a73,
    "?Execute@BabyStateDroppedIntoChairTub@@UAEXAAVCharacterSprite@@_N1@Z": 0x5c3c45,
    "?Execute@BabyGoalBathtub@@UAEXAAVCharacterSprite@@AAVGoalToken@@@Z": 0x5432a6,
    "?GetTubbable@AlpoSprite@@UBE_NXZ": 0x40e680, "?GetBaskable@AlpoSprite@@UBE_NXZ": 0x40e580,
    "?Execute@BabyPlanBathtub@@UAEXAAVCharacterSprite@@AAVPlanToken@@@Z": 0x568e7d,
    "?Bathtub1@BabySprite@@UAEXPAVAlpoSprite@@@Z": 0x52bae8,
    "?Execute@BabyStateBathtub@@UAEXAAVCharacterSprite@@_N1@Z": 0x5c913d,
    "?CheckForScrubbingOrTickling@BabySprite@@UAE_N_N@Z": 0x5cb095,
    "?SwitchToNewEnvironment@BabySprite@@UAEXXZ": 0x58e81e,
    NEW_STATE: 0x5885da, RAND2: 0x4f9165, IS_CUED: 0x4d4774, PICK_FROM_3: 0x4f8f9a, SHELL: 0x7c4858,
    SET_DRIFT: 0x4ae644, REM_ALPO: 0x5e69ae, "?Draw@XStage@@QAEXPAVXSprite@@PAVXDrawPort@@AAVXRegion@@@Z": 0x4f7687,
}
# The baby's slots that the cited code calls.
SLOTS = {
    0x98: "?ResetStack@BabySprite@@UAEXW4ResetType@@H@Z", 0xf4: "?LookAtUser@ScriptSprite@@UAEXXZ",
    0xfc: "?LookAtRandomPoint@ScriptSprite@@UAEXXZ", 0x238: "?GetAdjValue@AlpoSprite@@UBEHW4EAdj@@@Z",
    0x44c: "?GetSecondsSinceFrame@CharacterSprite@@UBEHJ@Z",
    0x460: "?IsSpriteInContainer1@CharacterSprite@@UBE_NPAVAlpoSprite@@@Z",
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
    # GetTubbable and GetBaskable. The constructors of Sprite_Chew (the Ducky and plushes), Sprite_Ball,
    # Sprite_Milk and Sprite_Rattle set both bytes. Sprite_Dropper clears the second.
    (0x40e68a, "8a80d33d0000"), (0x40e58a, "8a80cc3d0000"),
    (0x69746e, "c680d33d000001"), (0x697446, "c682cc3d000001"),
    (0x691c4e, "c680d33d000001"), (0x691c26, "c682cc3d000001"),
    (0x6a810e, "c680d33d000001"), (0x6a80e6, "c682cc3d000001"),
    (0x69ff6e, "c680d33d000001"), (0x69ff46, "c682cc3d000001"),
    (0x6243d8, "c681d33d000001"), (0x6243a6, "c682cc3d000000"),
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
    # BabyStateHeld asks IsSpriteInContainer1 about the baby itself. If true it moves the baby to the Area.
    (0x539f6f, "8b45e8508b4de88b118b4de8ff926004000025ff00000085c074106aff8b45e850b910747c00"),
    # IsSpriteInContainer1 excludes a character holder, then tests whether the current Host is a sprite
    # whose GetIsChrz (+0x18) answers false. The tub imports XSprite's false answer.
    (0x5d655b, "ff521825ff00000085c0740732c0"), (0x5d6571, "8b88f0430000894df8"),
    (0x5d65d6, "6a0068a8b777006848b777006a00"), (0x77b750, b".?AVHost@@\x00".hex()),
    (0x77b7b0, b".?AVAlpoSprite@@\x00".hex()), (0x5d660a, "ff501825ff00000085c07420"),
    (0x5d6636, "c745d8010000008a45d8"), (0x419817, "32c0"),
    # Host::RemAlpo keeps its host at [ebp-0x3c] and calls the host's slot +0x30 with the sprite that leaves, which is
    # the tub's RemAlpoExtraCode in its Host part. Oberon::MoveAlpoToHere calls RemAlpo (CALLS).
    (0x5e69c9, "894dc4"),
    (0x5e6a65, "8b4508508b4dc48b118b4dc4ff5230"),
)
CALLS = {0x53aacf: NEW_STATE, 0x52bbb9: NEW_STATE, 0x5c9427: RAND2, 0x5c9501: IS_CUED, 0x5c961b: IS_CUED,
         0x5c9d53: RAND2, 0x5c9d67: RAND2, 0x5c9fe0: PICK_FROM_3, 0x5c956d: RAND2, 0x5c9584: RAND2, 0x5c9595: RAND2,
         0x5c95b6: SET_DRIFT, 0x5c95bf: RAND2, 0x5c9611: SET_DRIFT, 0x5f3c01: REM_ALPO,
         0x539f95: "?MoveAlpoToHere@Oberon@@QAEAAVAlpoSprite@@AAV2@H@Z",
         0x5d6542: "?GetSpriteHoldingThis@@YAPAVAlpoSprite@@PAV1@@Z"}
# The shell whose frame counter the wish to get out notes, and the import slot of the rand calls.
SHELL_LOAD, RAND_SLOT = 0x5c9c77, 0x6c842c
# GetNearestActionForCorePose(1) lifts a baby in state 42 with action 442 and in states 3, 24 and 25 with action 17:
# the byte table at 0x59450a picks the case, and the case table at 0x5944d2 its code.
LIFTS = {42: 442, 3: 17, 24: 17, 25: 17}

# The bubble suit's own sprite (babyz/clothing.md#the-bath-and-the-bubble-suit): its tables and a bubble's, the routines
# that the suit and the baby's update run, and those they call.
SUIT_TABLE, SUIT_HOST = "??_7Sprite_BubbleSuit@@6BXSound@@@", "??_7Sprite_BubbleSuit@@6BHost@@@"
BUBBLE_TABLE = "??_7Sprite_Bubble@@6BXSound@@@"
REMOVE_ITEM = "?RemoveItemFromChrz@Clothing@@QAE_NAAVScriptSprite@@HAAVClothingSpec@@W4EClothType@@2@Z"
SUIT_EXPORTS = {
    SUIT_TABLE: 0x6dc5a4, SUIT_HOST: 0x6dc56c, BUBBLE_TABLE: 0x6dc134,
    "??0Sprite_BubbleSuit@@QAE@XZ": 0x65ae78, "?InitBubbleSuit@Sprite_BubbleSuit@@QAEXF@Z": 0x65af99,
    "?RunUpdate@Sprite_BubbleSuit@@UAEXXZ": 0x65b133,
    "?Animate@Sprite_BubbleSuit@@UAEXU?$XTPoint@H@@PAVAlpoSprite@@@Z": 0x65b199,
    "?CreateBubble@Sprite_BubbleSuit@@UAEXXZ": 0x65b3a3, "?GoAway@Sprite_BubbleSuit@@UAEXPAVAlpoSprite@@_N@Z": 0x65b4fb,
    "?Draw@Sprite_BubbleSuit@@UAEXPAU?$XTRect@HJ@@0PAVXDrawPort@@W4EStackDraw@@@Z": 0x65b683,
    "?HandleBubbleSuit@BabySprite@@UAEXXZ": 0x5cb7ed, "?HandleMiscEnvironment@BabySprite@@UAEXXZ": 0x5564a8,
    "?RunUpdate@BabySprite@@UAEXXZ": 0x58749a, "?GetBallPoint@ScriptSprite@@UAE?AU?$XTPoint@H@@H@Z": 0x4d5d97,
    "?GetDrawPoint@XSprite@@UBE?AU?$XTPoint@H@@XZ": 0x42c6e0,
    "?SetDrawPoint@AlpoSprite@@UAE?AU?$XTPoint@H@@U2@@Z": 0x641f9e,
    "?SetDrawRect@AlpoSprite@@UAEABU?$XTRect@HJ@@ABU2@@Z": 0x641ef6,
    "?SetShouldIBeDeleted@AlpoSprite@@UAE_N_N@Z": 0x642af6,
    "?SetVelocity@AlpoSprite@@UAE?AU?$XTPoint@N@@U?$XTPoint@H@@@Z": 0x643285,
    "?percentChance@AlpoSprite@@UBE_NH@Z": 0x4113d0, "?RunUpdate@AlpoSprite@@UAEXXZ": 0x641094,
    "?UpdateFilmstripAndRect@AlpoSprite@@UAEXXZ": 0x641db8, "??0LoadInfo@@QAE@FPBD@Z": 0x5ebadf,
    "?LoadFilmstrip@Filmstrip@@QAEXPBD@Z": 0x4aabbc, "?GetCommentIndex@Filmstrip@@QBEFPBD@Z": 0x4ab073,
    "?GetBounds@Filmstrip@@QBE?AU?$XTRect@HJ@@F@Z": 0x4aadf7, "?AddAlpo@Oberon@@QAEAAVAlpoSprite@@AAV2@@Z": 0x5f371d,
    "?MoveAlpoToHere@Oberon@@QAEAAVAlpoSprite@@AAV2@H@Z": 0x5f3a73, "?GetNewSessionID@@YAFF@Z": 0x64998c,
    "?AnyLeft@Sprite_Bubble@@SA_NXZ": 0x65ab55, "??0Sprite_Bubble@@QAE@XZ": 0x659d48,
    "?InitBubble@Sprite_Bubble@@UAEXF@Z": 0x659f2d, REMOVE_ITEM: 0x441ff1,
    "?SetAdjValue@AlpoSprite@@UAEHW4EAdj@@H@Z": 0x40f360,
}
# The slots that the cited code calls, and the routine each holds: the suit's rectangle, draw point, deletion, drawing,
# filmstrip, chance, bubble, Animate and GoAway, its update in its Host part, a bubble's InitBubble, adjectives, draw
# point and speed, and the baby's ball point, HandleBubbleSuit and HandleMiscEnvironment.
SUIT_SLOTS = {
    (SUIT_TABLE, 0x3c): 0x641ef6, (SUIT_TABLE, 0x40): 0x42c6e0, (SUIT_TABLE, 0x44): 0x641f9e,
    (SUIT_TABLE, 0x7c): 0x642af6, (SUIT_TABLE, 0x84): 0x65b683, (SUIT_TABLE, 0x2d4): 0x641db8,
    (SUIT_TABLE, 0x394): 0x4113d0, (SUIT_TABLE, 0x3c8): 0x65b3a3, (SUIT_TABLE, 0x3cc): 0x65b199,
    (SUIT_TABLE, 0x3d0): 0x65b4fb, (SUIT_HOST, 0x8): 0x65b133, (BUBBLE_TABLE, 0x3c8): 0x659f2d,
    (BUBBLE_TABLE, 0x23c): 0x40f360, (BUBBLE_TABLE, 0x44): 0x641f9e, (BUBBLE_TABLE, 0x374): 0x643285,
    (BABY_TABLE, 0x16c): 0x4d5d97, (BABY_TABLE, 0x5fc): 0x5cb7ed, (BABY_TABLE, 0x688): 0x5564a8,
}
SUIT_CODE = (
    # The constructor clears bytes 0x3ddb and 0x3ddd to 0x3de0, among them 0x3ddf, which GetPhysical answers, and
    # 0x4508.
    (0x65af46, "c682db3d0000008b45e8c680dd3d0000008b4de8c681de3d0000008b55e8c682df3d0000008b45e8c680e03d0000008b4de8"
               "c6810845000000"),
    # InitBubbleSuit loads the suit's information under the name BubbleSuit and runs InitAlpoSprite (slot +0x2c8) ...
    (0x65afbd, "6a0468a85f7a00668b4508508d8dbcfaffffe80b0bf9ff508b8d88faffff8b118b8d88faffffff92c8020000"),
    # ... loads Stain_X1.flm into its filmstrip, field 0x44b4, takes the bounds of the frame SplatFloor as its draw
    # rectangle (slot +0x3c), joins the shell's sprites and fixes its rectangles (slot +0x268).
    (0x65b058, "68b45f7a008b9588faffff8b8ab4440000e84efbe4ff8b8588faffff8b88b4440000898da0faffff8b95a0faffff66c7421e"
               "00008b8588faffff8b88b4440000898d8cfaffff68d45f7a008b8d8cfaffffe8c5ffe4ff508d9590faffff528b8d8cfaffff"
               "e836fde4ff8b08898da4faffff8b50048995a8faffff8b4808898dacfaffff8b500c8995b0faffff8d85a4faffff508b8d88"
               "faffff8b118b8d88faffffff523c8b8588faffff50b910747c00e81086f9ff6a008b8d88faffff8b118b8d88faffffff9268"
               "020000"),
    # Its update runs AlpoSprite::RunUpdate, makes a bubble (slot +0x3c8) at percentChance(5) (slot +0x394) and updates
    # its filmstrip and rectangle (slot +0x2d4). It keeps no count of its own.
    (0x65b133, "558bec51894dfc8b4dfce8525ffeff6a058b4dfc81e9503b00008b45fc8b90b0c4ffffff929403000025ff00000085c07418"
               "8b4dfc81e9503b00008b45fc8b90b0c4ffffff92c80300008b4dfc81e9503b00008b45fc8b90b0c4ffffff92d40200008be5"
               "5dc3"),
    # Animate makes the point it is given the suit's draw point (slot +0x44) and ties the suit to the baby at link
    # 0x4408.
    (0x65b1a2, "8b450c508b4d08518d55f8528b45ec8b108b4decff52448b45ec05084400008945f08b4df08b55103b510c0f84970000008b"
               "45f08b480433d23b4df00f95c281e2ff00000085d274488b45f08b480433d23b4df00f95c281e2ff00000085d274308b45f0"
               "8b48048b55f08b42088941088b4df08b51088b45f08b4804894a048b55f08b45f08942088b4df08b55f08951048b45f08b4d"
               "1089480c837d100074288b55108b82300100008b48048b55108d840a300100008945f48b4df4518b55f08b028b4df0ff5004"
               "837d10007409c745e802000000eb07c745e8ffffffff8b4dec8b55e88991184400008b45ecc68004440000018be55dc20c00"),
    # CreateBubble makes a bubble while AnyLeft allows one, initialises it (slot +0x3c8) and marks it in byte 0x4508,
    # puts it rand2(-20, 20) right of the suit's draw point (slot +0x40) and rand2(-20, 20) below (slot +0x44), gives
    # it the speed rand2(-20, 20) across and -rand2(10, 30) (slot +0x374) and moves it into the room.
    (0x65b3c1, "e88ff7ffff25ff00000085c07505e9190100006834450000e8c658e4ff83c4048945e0c745fc00000000837de000740f6a01"
               "8b4de0e84de9ffff8945b8eb07c745b8000000008b45b88945e4c745fcffffffff8b4de4894df0837df0000f84c900000068"
               "e8030000e85ee5feff83c404508b55f08b028b4df0ff90c80300008b4df0c68108450000018d55d8528b45bc8b108b4dbcff"
               "52408b088b5004894de88955ec6a146aece8f8dce9ff83c4088b4de803c8894de86a146aece8e4dce9ff83c4088b55ec03d0"
               "8955ec8b45ec508b4de8518d55d0528b45f08b108b4df0ff52446a146aece8b9dce9ff83c4088945e86a1e6a0ae8aadce9ff"
               "83c408f7d88945ec8b45ec508b4de8518d55c0528b45f08b108b4df0ff92740300006aff8b45f050b910747c00e88685f9ff"),
    # GoAway takes the garments of kinds 18, 19 and 20 off the baby ...
    (0x65b55e, "6a126a00"),
    (0x65b5a4, "6a136a00"),
    (0x65b5ea, "6a146a00"),
    # ... asks to be deleted (slot +0x7c) and, when its second argument is set, makes rand2(4, 8) bubbles.
    (0x65b60c, "6a018b9518ffffff8b028b8d18ffffffff507c8b4d0c81e1ff00000085c974516a086a04e830dbe9ff83c408898534ffffff"
               "c78538ffffff00000000eb0f8b9538ffffff83c201899538ffffff8b8538ffffff3b8534ffffff7d168b8d18ffffff8b118b"
               "8d18ffffffff92c8030000ebcd8be55dc20800"),
    # Draw returns at once.
    (0x65b683, "558bec51894dfc8be55dc21000"),
    # After the size class, field 0x450c, InitBubble draws eight of the bubble's adjectives, which the tub's bubbles
    # make too, and sets each (SetAdjValue, slot +0x23c): 8 at (rand() >> 2) % 11 plus 5 times the class, 9 at % 11
    # + 10, 10 at % 5 + 1, 19 at % 11 + 55, 23 at % 11 + 15, 25 and 26 at % 11 + 90 and 27 at % 11 + 15.
    (0x65a0ba, "ff152c846c00c1f80289859cfaffff8b8584faffff8b880c4500006bc9058b859cfaffff99be0b000000f7fe03ca516a088b"
               "9584faffff8b028b8d84faffffff903c020000ff152c846c00c1f80299b90b000000f7f983c20a526a098b9584faffff8b02"
               "8b8d84faffffff903c020000ff152c846c00c1f80299b905000000f7f983c201526a0a8b9584faffff8b028b8d84faffffff"
               "903c020000ff152c846c00c1f80299b90b000000f7f983c237526a138b9584faffff8b028b8d84faffffff903c020000ff15"
               "2c846c00c1f80299b90b000000f7f983c20f526a178b9584faffff8b028b8d84faffffff903c020000ff152c846c00c1f802"
               "99b90b000000f7f983c25a526a198b9584faffff8b028b8d84faffffff903c020000ff152c846c00c1f80299b90b000000f7"
               "f983c25a526a1a8b9584faffff8b028b8d84faffffff903c020000ff152c846c00c1f80299b90b000000f7f983c20f526a1b"
               "8b9584faffff8b028b8d84faffffff903c020000"),
    # HandleBubbleSuit gives the suit at field 0x54e4 the point of ball 70 (slot +0x16c) and the baby (slot +0x3cc).
    (0x5cb7ed, "558bec83ec20894de4c745ec000000008b45e48b88e454000033d23b4dec0f94c281e2ff00000085d27402eb4b6a468d45f0"
               "508b4de48b118b4de4ff926c0100008b088b5004894df88955fc8b45e88945e08b4de48b91e45400008955e08b45e4508b4d"
               "fc518b55f8528b45e08b108b4de0ff92cc0300008be55dc3"),
    # CreateBubbleSuit makes none for a baby that has one.
    (0x5cb3a7, "8b45848b88e4540000894dcc837dcc007405e920040000"),
    # HandleMiscEnvironment calls HandleBubbleSuit (slot +0x5fc) first ...
    (0x5564cc, "8b8514fdffff8b108b8d14fdffffff92fc050000"),
    # ... and BabySprite::RunUpdate, from its Host part, calls HandleMiscEnvironment (slot +0x688).
    (0x588080, "8b8d1cfbffff81e9503b00008b851cfbffff8b90b0c4ffffff9288060000"),
)
SUIT_CALLS = {0x65afcf: "??0LoadInfo@@QAE@FPBD@Z", 0x65b069: "?LoadFilmstrip@Filmstrip@@QAEXPBD@Z",
              0x65b0a9: "?GetCommentIndex@Filmstrip@@QBEFPBD@Z",
              0x65b0bc: "?GetBounds@Filmstrip@@QBE?AU?$XTRect@HJ@@F@Z",
              0x65b108: "?AddAlpo@Oberon@@QAEAAVAlpoSprite@@AAV2@@Z", 0x65b13d: "?RunUpdate@AlpoSprite@@UAEXXZ",
              0x65b3c1: "?AnyLeft@Sprite_Bubble@@SA_NXZ", 0x65b3f6: "??0Sprite_Bubble@@QAE@XZ",
              0x65b429: "?GetNewSessionID@@YAFF@Z", 0x65b468: RAND2, 0x65b47c: RAND2, 0x65b4a7: RAND2, 0x65b4b6: RAND2,
              0x65b4e8: "?MoveAlpoToHere@Oberon@@QAEAAVAlpoSprite@@AAV2@H@Z", 0x65b57b: REMOVE_ITEM,
              0x65b5c1: REMOVE_ITEM, 0x65b607: REMOVE_ITEM, 0x65b630: RAND2}
SUIT_STRINGS = {0x7a5fa8: "BubbleSuit", 0x7a5fb4: "\\Art\\Sprites\\Stain\\Stain_X1.flm", 0x7a5fd4: "SplatFloor"}
# The suit's filmstrip, STAIN_X1 of BabyzRez.dll: SplatFloor, 30 by 12 pixels with its middle on a whole pixel, and
# SplatWall.
STAIN_FRAMES = [("SplatFloor", (113, 128, 143, 140)), ("SplatWall", (113, 114, 143, 142))]

# The tub's routines and tables by the module's own symbols. The baby's states call its sit point, its sit turn, its
# drawing and its sounds through the table (slots +0x400, +0x404, +0x84, +0x414, +0x418 and +0x41c), and
# MoveAlpoInside through its Host part (slot +0x18). The slosh's other starts lie in its presses and SetUsed (slots
# +0x250, +0x254 and +0x354) and in RemAlpoExtraCode (Host slot +0x30), and its own update, RunAlways and bubble in
# Host slots +0x8 and +0x4 and slot +0x410. The drip's update and RunAlways lie in Host slots +0x8 and +0x4 of its
# table, and a bubble of the tub takes the module's own table of Sprite_Bubble, whose slot +0x3c8 leads to InitBubble.
TUB_TABLE, TUB_HOST = "??_7Sprite_BathTub_X1@@6BXSound@@@", "??_7Sprite_BathTub_X1@@6BHost@@@"
DRIP_HOST, TUB_BUBBLE = "??_7Sprite_Big_Drip@@6BHost@@@", "??_SSprite_Bubble@@6BXSound@@@"
TUB_SYMBOLS = {
    "?GetHoldMagic@Sprite_BathTub_X1@@UBE?AU?$XTPoint@H@@XZ": 0x16c0,
    "?GetOccupied@Sprite_BathTub_X1@@UAE_NXZ": 0x16e0, "?IsTubEmpty@Sprite_BathTub_X1@@UAE_NXZ": 0x2ec0,
    "?GetSitAlignAngle@Sprite_BathTub_X1@@UAEHXZ": 0x16f0,
    "?GetMoreRoom@Sprite_BathTub_X1@@UBE_NXZ": 0x16b0,
    "?GetDropTest@Sprite_BathTub_X1@@UBE?AW4EDrop@@ABVAlpoSprite@@@Z": 0x21f0,
    "?FixRects@Sprite_BathTub_X1@@UAEX_N@Z": 0x28a0,
    "?PositionToysInTub@Sprite_BathTub_X1@@UAEXXZ": 0x2ce0,
    "?SloshToyUpAndDown@Sprite_BathTub_X1@@UAEXAAU?$XTPoint@H@@AANAA_N@Z": 0x2da0,
    "?MoveAlpoInside@Sprite_BathTub_X1@@UAE_NAAVAlpoSprite@@PAV2@@Z": 0x22c0,
    "?GetSitAlignPoint@Sprite_BathTub_X1@@UAE?AU?$XTPoint@H@@XZ": 0x2b40,
    "?Draw@Sprite_BathTub_X1@@UAEXPAU?$XTRect@HJ@@0PAVXDrawPort@@W4EStackDraw@@@Z": 0x2ef0,
    "?PlayHandSplashSound@Sprite_BathTub_X1@@UAEXXZ": 0x2040, "?PlaySplashSound@Sprite_BathTub_X1@@UAEXXZ": 0x2080,
    "?PlayWaterMoveSound@Sprite_BathTub_X1@@UAEXXZ": 0x20f0,
    "?RunUpdate@Sprite_BathTub_X1@@UAEXXZ": 0x1cb0, "?RunAlways@Sprite_BathTub_X1@@UAEXXZ": 0x1f40,
    "?on_start_dripping@Sprite_BathTub_X1@@QAEXXZ": 0x1e30, "?CreateBubble@Sprite_BathTub_X1@@UAEXXZ": 0x2b70,
    "?RunClicksGrabbed@Sprite_BathTub_X1@@UAEXPBD@Z": 0x1fa0, "?RunClicksDropped@Sprite_BathTub_X1@@UAEXPBD0@Z": 0x1ff0,
    "?SetUsed@Sprite_BathTub_X1@@UAEXPAVAlpoSprite@@@Z": 0x2160,
    "?RemAlpoExtraCode@Sprite_BathTub_X1@@UAEXAAVAlpoSprite@@@Z": 0x2650,
    "?initialize@Sprite_Big_Drip@@QAEXFPBVXLibraryList@@@Z": 0x1230,
    "?RunUpdate@Sprite_Big_Drip@@UAEXXZ": 0x1500, "?RunAlways@Sprite_Big_Drip@@UAEXXZ": 0x1560,
    "?InitBubble@Sprite_Bubble@@UAEXF@Z": 0x3e1c,
    TUB_TABLE: 0x5ad4, TUB_HOST: 0x5a9c, DRIP_HOST: 0x563c, TUB_BUBBLE: 0x5f54,
}
TUB_SLOTS = {(TUB_TABLE, 0x18): 0x3cb4, (TUB_TABLE, 0x400): 0x2b40, (TUB_TABLE, 0x404): 0x16f0, (TUB_TABLE, 0x84): 0x2ef0,
             (TUB_TABLE, 0x2e8): 0x16c0, (TUB_TABLE, 0x3f8): 0x2ec0, (TUB_TABLE, 0x3fc): 0x16e0,
             (TUB_TABLE, 0x260): 0x21f0, (TUB_TABLE, 0x264): 0x16b0, (TUB_TABLE, 0x268): 0x28a0,
             (TUB_TABLE, 0x408): 0x2ce0, (TUB_TABLE, 0x40c): 0x2da0,
             (TUB_TABLE, 0x414): 0x2040, (TUB_TABLE, 0x418): 0x2080, (TUB_TABLE, 0x41c): 0x20f0,
             (TUB_HOST, 0x18): 0x22c0, (TUB_TABLE, 0x250): 0x1fa0, (TUB_TABLE, 0x254): 0x1ff0,
             (TUB_TABLE, 0x354): 0x2160, (TUB_TABLE, 0x410): 0x2b70, (TUB_HOST, 0x4): 0x1f40, (TUB_HOST, 0x8): 0x1cb0,
             (TUB_HOST, 0x30): 0x2650, (DRIP_HOST, 0x4): 0x1560, (DRIP_HOST, 0x8): 0x1500,
             (TUB_BUBBLE, 0x3c8): 0x3e1c}
TUB_CODE = (
    # The constructor clears saveable. InitToyExtraCode clears bump, use on bump and cleanable.
    (0x1676, "889ee03d0000"),
    (0x1850, "53568bf133db578d863c450000889ed73d0000889ed83d0000c686d93d000001889ed43d0000"),
    # GetHoldMagic gives (300, 300). GetOccupied tests the baby alone. IsTubEmpty tests both toys too.
    (0x16c0, "8b442404b92c0100008bd18908895004c20400"),
    (0x16e0, "8b91a045000033c085d20f95c0c3"),
    (0x2ec0, "8b81a045000085c0751a8b814845000085c075108b815845000085c07506b801000000c333c0c3"),
    # Grab and release both call IsTubEmpty and pass Back to ToySprite regardless of the result.
    (0x1fa0, "568bf18b06ff90f803000068f8b500108bceff15f8540010"),
    (0x1ff0, "568bf18b06ff90f803000068f8b5001068f8b500108bceff15fc540010"),
    (0x2130, "8b5424048bc283e800741448741183e804740c8b4424085052ff15bc500010c20800"),
    # Friction 70..74, elasticity 5..15 and RunUpdate's cap on speed at Host +0x910.
    (0x1994, "8b1effd7c1f80299b905000000f7f98bce83c246526a0aff933c020000"),
    (0x1a08, "8b1effd7c1f80299b90b000000f7f98bce83c205526a1aff933c020000"),
    (0x1cb0, "535556578bf9dd8710090000dc1d185f0010dfe0f6c4417514c7871009000000000000c7871409000000004440"),
    (0x3cb4, "ff2520540010"),  # XSprite::GetIsChrz, used on a lift from the tub.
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
    # FixRects subtracts 10 and 30 from the drop rectangle's top and bottom. Each place is 65 in and 30 down.
    (0x29ca, "8b168bceff52388bd88b038b4b048be98b530883c5f68b5b0c89862c450000899634450000898e30450000899e38450000"
             "8b9e3845000083c04183c3e289865c4500008d411e83c2bf89ae30450000899e38450000898660450000899674450000898678450000"),
    # GetDropTest checks GetTubbable, the draw point, GetBaskable, GetMoreRoom (always true) and size below 100.
    (0x16b0, "b001c3"),
    (0x21fb, "8bcf8b07ff90e001000084c00f84a90000008b178d442408508bcfff52408b088b962c4500003bca0f8c8d000000"
             "3b8e344500000f8d810000008b40048b8e304500003bc17c743b86384500007d6c"),
    (0x226f, "8b178bcfff92c001000084c0742c8b068bceff906402000084c0741e8b176a088bcfff923802000083f8647d0d5fb802000000"),
    # MoveAlpoInside compares the two rounded distances, favoring the right on a tie, refuses a busy
    # place and otherwise clears the displacement and draws the direction at 50 percent.
    (0x237e, "8b178d442410508bcfff52408b288b178bcf8b5804ff52388b8e0c0a00008b96100a0000"),
    (0x23fc, "d9fadc15285f0010dfe0f6c4417527d9c0e8021100008bc8894c241cdb44241cd8e9dc1d205f0010dfe0f6c401ddd8753f"),
    (0x2474, "8b54241033c93bd00f9dc18bc185c00f85880000008b86f809000085c0740c"),
    (0x24e8, "33c08d8eb0c4ffff8986180a000089861c0a00008b016a32ff90940300008886200a0000"),
    (0x2511, "83f8010f85830000008b86080a000085c0740c"),
    (0x2579, "33c08d8eb0c4ffff8986300a00008986340a00008b016a32ff90940300008886380a0000"),
    # RunUpdate calls PositionToysInTub, which sloshes each occupied place (+0x40c) and sets the
    # toy's draw point (+0x44). Draw draws the contents before the front.
    (0x1d88, "8b168bceff9208040000"),
    (0x2ce6, "8b8e4845000085c974508b01ff50388b8e5c4500008b9660450000"),
    (0x2d11, "518d96684500008d4c240852518bceff900c040000"),
    (0x2d3d, "ff52448b8e5845000085c974508b11ff52388b8674450000"),
    (0x2d61, "8d8688450000894c2408508d8e804500008d44240851508bceff920c040000"), (0x2d97, "ff5244"),
    (0x2f96, "8b44241055538b0cb88b11ff92800000008b442414473bf87ce6"),
    # A 5 percent chance to reverse at four pixels, truncation for the drawn y, then the two step sizes.
    (0x2df6, "dc1548630010dfe0f6c40175648b016a05ddd8ff909403000084c07408803e000f94c1880e"),
    (0x2e4a, "dd1fdd078b742414e8bd0600008b4e045f2bc8894e045e83c408c20c00"),
    (0x2e67, "dd0540630010d8e1d9c1dc1d38630010dfe0f6c401740addd8dc05205f0010"),
    (0x2e88, "dc0d30630010dec1"),
    (0x2e92, "dc1538630010dfe0f6c401740bdc25205f0010e975ffffffdd0540630010d8e1dc0d30630010dee9e960ffffff"),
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
    # It takes the tub's draw rectangle (slot +0x38) 15 pixels lower, moves it left and up by as much as the frame's
    # bounds are wider and taller than the group's first frame's (GetBounds), and draws the frame there
    # (DrawFilmstripImage).
    (0x305d, "8b068bceff50388bc8538b11895424208b41048944242483c00f8b5108895424288b490c8944242483c10f8d442440894c24"
             "2c8b8e2845000050ff15785400108b08894c242c8d4c244c8b5004895424308b78088b680c8b44247850518b8e28450000ff"
             "15785400108bd06a0068fd0000008b028b4a04894c24488b4a082bf98b520c895424508b5424348b4c24502bd08b4424382b"
             "e92b4424482bfa8b4c242c8b5424282be88b442424f7df03c703cf894424248b442430f7dd03c503d589442430894c242c8d"
             "442424895424288b54247c8d4c242450518b8e284500005253ff1528500010"),
    # RunClicksGrabbed, RunClicksDropped and SetUsed start a slosh of state rand2(0, 2) when none plays.
    (0x1fb8, "83be8c450000ff751d6a026a00c7868c45000000000000ff156c54001083c408898690450000"),
    (0x200d, "83be8c450000ff751d6a026a00c7868c45000000000000ff156c54001083c408898690450000"),
    (0x2163, "83be8c450000ff751d6a026a00c7868c45000000000000ff156c54001083c408898690450000"),
    # RemAlpoExtraCode, for the sprite in the tub, field 0xa50 of the Host part, unlinks it, starts a slosh of state
    # rand2(1, 2) when none plays and plays a sound of moving water (slot +0x41c).
    (0x266f, "8b86500a00003bc775638b8e500a00008d86440a00003bcb741f8b48043bc874158b50088951088b48088b50048951048940"
             "0889400489580c83be3c0a0000ff75196a026a01899e3c0a0000ff156c54001083c4088986400a00008b86b0c4ffff8d8eb0"
             "c4ffffff901c040000"),
    # The tub's update makes the tub grabable while GetOccupied (slot +0x3fc) answers false and runs
    # AlpoSprite::RunUpdate, which runs the update of each sprite inside, the baby among them, before the tub's own
    # part. It marks its draw rectangle dirty (GetDrawRect and SetDirty, slots +0x38, +0x54 and +0x50) while a slosh
    # plays ...
    (0x1cdd, "8b87b0c4ffff8db7b0c4ffff8bceff90fc03000084c00f94c1888f8d0200008bcfff159c540010"),
    (0x1d04, "8b873c0a000085c07c1f8b1e6a018bceff5338508bceff53548b168d8710c6ffff6a01508bceff5250"),
    # ... all three branches rejoin at PositionToysInTub (0x1d88). The bubble draw comes before the
    # occupancy test at 0x1dce, so an empty tub makes bubbles too.
    (0x1d2d, "8b879009000085c07451"), (0x1d4c, "3bd17f38"), (0x1d6f, "6685c07c14"),
    (0x1d82, "ff157c540010"),
    # The tub makes a bubble (slot +0x410) at percentChance(3) while the count is 0 or less, 50 while it is 1 to 9 and 20
    # later, and in the fifth update with a sprite inside, counted in field 0xa54, which MoveAlpoInside clears,
    # splashes (slot +0x418) at percentChance(50) and otherwise plays a sound of moving water (slot +0x41c).
    (0x1d92, "8b873c0a0000b90300000085c07e0a83f80a7d0ab93200000083f80a7c05b9140000008b06518bceff909403000084c0740a"
             "8b168bceff92100400008b87500a000085c074478b8f540a0000418bc1898f540a000083f80575338b066a328bceff909403"
             "000084c074198b168bceff92180400008b168bceff92d40200005f5e5d5bc38b068bceff901c040000"),
    (0x2328, "89ae540a0000"),
    # RunAlways runs ToySprite::RunAlways first and then starts the dripping at percentChance(2) while GetGrabbing
    # (slot +0x28c) gives nothing, GetFalling (slot +0x2b0) answers false, the tub does not drip, byte 0xa58, and it
    # holds a sprite.
    (0x1f40, "56578bf1ff15f4540010"),
    (0x1f4a, "8b86b0c4ffff8dbeb0c4ffff8bcfff908c02000085c075398b178bcfff92b002000084c0752b8a86580a000084c075218b86"
             "500a000085c074178b076a028bcfff909403000084c074078bcfe895feffff"),
    # on_start_dripping sets that byte, keeps the tub in its drip's field 0x4508 and initializes the drip, which draws
    # its place, rand2(left, right) of that sprite's draw rectangle (slot +0x38).
    (0x1e59, "c687a845000001"),
    (0x1ec8, "89be08450000"),
    (0x1f14, "8bce50e814f3ffff"),
    (0x13ae, "8b8e084500008b11ff52388b188b78048b680855538b400c89442438ff156c540010"),
    # The drip's draw point (slot +0x44) lies there and 55 pixels below the rectangle's top, less the square of its
    # distance from the middle of the left and right edges over 500.
    (0x13d0, "8bc88d042b992bc2894c2418d1f82bc8b8d34d62108bd10fafd1f7eac1fa058bc2c1e81f03d08bda535168f0b40010e83c00"
             "00008b4424248b162bfb83c41483c7378d4c24345750518bceff5244"),
    # Before it, initialize loads the drip's information under the name Big Bathtub Drip (LoadInfo), names its
    # filmstrip, Bigdrip_X1.flm (sprintf), and takes the filmstrip's group Drip (GetCommentIndex, JumpCut and
    # PushGroup).
    (0x1255, "6a056840b50010508b3e8d8c2448010000ff1594540010"),
    (0x1285, "681cb5001050ff155c550010"),
    (0x130f, "8b1d845400106814b500108bcfffd36685c07c126814b500108bcfffd3508bcfff1580540010"),
    (0x1349, "6a006814b500108bcfffd3508bcfff157c540010"),
    # The drip's update runs AlpoSprite::RunUpdate and, once its filmstrip has no frame to come, asks for its deletion
    # (slot +0x7c) and clears the tub's byte, and then updates its filmstrip and rectangle (slot +0x2d4). Its RunAlways
    # is AlpoSprite's.
    (0x1500, "568bf1ff159c5400108b86640900008b40188b88900000008b90980000003bca7f1e8b96b0c4ffff8d8eb0c4ffff6a01ff52"
             "7c8b86b8090000c680a8450000008b96b0c4ffff8d8eb0c4ffffff92d40200005ec3"),
    (0x1560, "ff25a0540010"),
    # CreateBubble makes a bubble while AnyLeft allows one, gives it the module's table of Sprite_Bubble, initialises
    # it (slot +0x3c8) and marks it in byte 0x4508. It puts it rand2(left + 10, right - 10) across and rand2(10, 40)
    # above the tub's draw point (slots +0x38, +0x40 and +0x44), gives it the speed rand2(-20, 20) across and
    # -rand2(10, 30) (slot +0x374) and moves it into the room.
    (0x2b8c, "ff153050001084c00f8401010000"),
    (0x2bba, "6a018bceff1534500010c706545f0010"),
    (0x2bf3, "8b1e5568e8030000ff15f054001083c4048bce50ff93c8030000c6860845000001"),
    (0x2c14, "8b078bcfff50388b48088b1783e90a518bcfff52388b008b1d6c54001083c00a50ffd38b1783c4088be88d442410508bcfff"
             "52406a286a0a8bf8ffd38b4f048b1683c4082bc88d4424105155508bceff52446a146aecffd36a1e6a0a8bf8ffd38b1683c4"
             "10f7d8508d44241c57508bceff92740300008b0d745400106aff56ff15ec540010"),
    # The module's InitBubble jumps to the game's.
    (0x3e1c, "ff2520550010"),
)
TUB_STRINGS = {0xb670: "SloshInMid", 0xb664: "SloshBig", 0xb5e4: "SloshSmall", 0xb540: "Big Bathtub Drip",
               0xb5f8: "Back",
               0xb51c: "\\Art\\Sprites\\Drip\\Bigdrip_X1.flm", 0xb514: "Drip"}
# The module's imports that the cited code calls or reads.
TUB_IMPORTS = {
    0x100054f8: "?RunClicksGrabbed@ToySprite@@UAEXPBD@Z", 0x100054fc: "?RunClicksDropped@ToySprite@@UAEXPBD0@Z",
    0x10005420: "?GetIsChrz@XSprite@@UBE_NXZ",
    0x1000549c: "?RunUpdate@AlpoSprite@@UAEXXZ", 0x100054f4: "?RunAlways@ToySprite@@UAEXXZ",
    0x100054a0: "?RunAlways@AlpoSprite@@UAEXXZ", 0x10005494: "??0LoadInfo@@QAE@FPBD@Z",
    0x10005484: "?GetCommentIndex@Filmstrip@@QBEFPBD@Z", 0x10005480: "?JumpCut@Filmstrip@@QAEXF@Z",
    0x1000547c: "?PushGroup@Filmstrip@@QAEXF_N@Z", 0x10005030: "?AnyLeft@Sprite_Bubble@@SA_NXZ",
    0x10005034: "??0Sprite_Bubble@@QAE@XZ", 0x10005520: "?InitBubble@Sprite_Bubble@@UAEXF@Z",
    0x100054f0: "?GetNewSessionID@@YAFF@Z", 0x10005474: "?g_Oberon@@3VOberon@@A",
    0x100054ec: "?MoveAlpoToHere@Oberon@@QAEAAVAlpoSprite@@AAV2@H@Z",
}
TUB_SPRINTF = 0x1000555c
# The frames of SloshSmall, SloshInMid and SloshBig.
SLOSH_FRAMES = (22, 24, 21)
# The frames' left, right and bottom edges, which every frame of a group shares, and each frame's top. Draw keeps
# each frame's lower right corner where the group's first frame has it, so every frame lies over the tub's back, Back
# (180, 245) to (418, 355), where the filmstrip puts it.
SLOSH_RECTS = {
    "SloshSmall": ((180, 418, 355), (260, 260, 259, 259, 259, 259, 259, 259, 259, 260, 260, 260, 261, 261, 261, 261,
                                     261, 261, 261, 261, 261, 260)),
    "SloshInMid": ((180, 416, 355), (260, 260, 260, 260, 259, 259, 259, 259, 259, 260, 260, 260, 260, 259, 258, 257,
                                     256, 256, 256, 256, 257, 258, 258, 259)),
    "SloshBig": ((180, 418, 355), (260, 259, 258, 257, 256, 256, 255, 256, 256, 256, 260, 261, 259, 258, 258, 258,
                                   259, 259, 261, 262, 260)),
}
BACK = [("Back", (180, 245, 418, 355))]
TUB_RAND = 0x10005558
TUB_RAND2 = 0x1000546c
# The drip's group, Drip of BIGDRIP_X1: its number of frames and the bounds of its first and last frames. The first is
# 3 pixels wide and 1 high, with its middle at (298, 260).
DRIP_FRAMES = 46
DRIP_BOUNDS = [(297, 260, 300, 261), (299, 342, 300, 343)]
# The tub's sit point and draw rectangle in the Clothes Closet's larger and smaller layouts.
SEATS = {True: (500, 610), False: (402, 475)}
RECTS = {True: (381, 545, 619, 655), False: (283, 410, 521, 520)}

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


@unittest.skipUnless(os.environ.get("BABYZ_GAME_DIR") and (GAME / EXE).is_file(),
                     "Set BABYZ_GAME_DIR to a Babyz installation with Babyz.exe.")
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
        libraries = {item.address: entry.dll.decode() for entry in self.exe.DIRECTORY_ENTRY_IMPORT
                     for item in entry.imports}
        self.assertEqual(libraries[RAND_SLOT], "MSVCRT.dll")
        for state, action in LIFTS.items():
            case = self.code(0x59450a + state - 2, 1)[0]
            target, = struct.unpack("<I", self.code(0x5944d2 + 4 * case, 4))
            code = self.code(target, 11)
            found = code[:4].hex(), code[6], struct.unpack_from("<I", code, 7)[0]
            self.assertEqual(found, ("837d0801", 0xb8, action), f"state {state}")

    def test_the_bubble_suit_in_the_executable(self):
        self.assertEqual({name: self.exports[name] for name in SUIT_EXPORTS}, SUIT_EXPORTS)
        for (table, offset), address in SUIT_SLOTS.items():
            target, = struct.unpack("<I", self.code(self.exports[table] + offset, 4))
            self.assertEqual(target, address, f"{table}+{offset:#x}")
        for address, expected in SUIT_CODE:
            self.assertEqual(self.code(address, len(expected) // 2).hex(), expected, f"{address:#x}")
        for address, name in SUIT_CALLS.items():
            self.assertEqual(self.called(address), self.exports[name], f"{address:#x}")
        for address, text in SUIT_STRINGS.items():
            self.assertEqual(self.code(address, len(text) + 1), text.encode() + b"\0", f"{address:#x}")


@unittest.skipUnless(os.environ.get("BABYZ_GAME_DIR"), "Set BABYZ_GAME_DIR to rebuilt Babyz files or an installation.")
class RebuiltBathTests(unittest.TestCase):
    def test_milk_bottle_passes_the_tub_drop_checks(self):
        milk = pefile.PE(str(GAME / "Resource/Toyz/Milk Bottle.toy"))
        base = milk.OPTIONAL_HEADER.ImageBase
        imports = {item.address: item.name.decode() for entry in milk.DIRECTORY_ENTRY_IMPORT
                   for item in entry.imports if item.name}
        # GetDropTest asks slots +0x1e0 and +0x1c0. Both lead to AlpoSprite's flag readers.
        for slot, name in ((0x1e0, "?GetTubbable@AlpoSprite@@UBE_NXZ"), (0x1c0, "?GetBaskable@AlpoSprite@@UBE_NXZ")):
            target, = struct.unpack("<I", milk.get_data(0x25f0 + slot, 4))
            jump, address = struct.unpack("<2sI", milk.get_data(target - base, 6))
            self.assertEqual((jump, imports[address]), (b"\xff\x25", name))
        # InitToyExtraCode sets size (adjective 8) to 55 + (rand() >> 2) % 11, below the tub's limit of 100.
        self.assertEqual(milk.get_data(0x1177, 27).hex(), "ffd7c1f80299b90b000000f7f98bce83c237526a08ff933c020000")

    def test_the_bubble_suit_stain_filmstrip(self):
        library = PeFile(GAME / LIBRARY)
        frames = decode_legacy_filmstrip(library.get("FLH", "STAIN_X1"), library.get("FLM", "STAIN_X1"))["frames"]
        self.assertEqual([(frame["name"], (frame["left"], frame["top"], frame["right"], frame["bottom"]))
                          for frame in frames], STAIN_FRAMES)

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
        self.assertEqual(struct.unpack("<3d", tub.get_data(0x5f18, 24)), (40.0, 0.5, 0.0))
        self.assertEqual(struct.unpack("<4d", tub.get_data(0x6330, 32)), (0.2, 2.5, 5.0, 4.0))
        imports = {item.address: (entry.dll.decode(), item.name.decode()) for entry in tub.DIRECTORY_ENTRY_IMPORT
                   for item in entry.imports if item.name}
        self.assertEqual(imports[TUB_RAND2], (EXE, RAND2))
        self.assertEqual({address: imports[address] for address in TUB_IMPORTS},
                         {address: (EXE, name) for address, name in TUB_IMPORTS.items()})
        self.assertEqual(imports[TUB_SPRINTF], ("MSVCRT.dll", "sprintf"))
        for rva, name in TUB_STRINGS.items():
            self.assertEqual(tub.get_data(rva, len(name) + 1), name.encode() + b"\0", f"{rva:#x}")
        # The drip's filmstrip, the resource that the path names, and its group Drip.
        self.assertEqual((DRIP, DRIP_GROUP), (PureWindowsPath(TUB_STRINGS[0xb51c]).stem.upper(), TUB_STRINGS[0xb514]))
        library = PeFile(GAME / LIBRARY)
        drips = decode_legacy_filmstrip(library.get("FLH", DRIP), library.get("FLM", DRIP))["frames"]
        drip = filmstrip_group(drips, named_frame(drips, DRIP, DRIP_GROUP))
        self.assertEqual([len(drip)] + [(frame["left"], frame["top"], frame["right"], frame["bottom"])
                                        for frame in (drip[0], drip[-1])], [DRIP_FRAMES, *DRIP_BOUNDS])
        # The slosh groups' frames and edges, and the tub's back.
        fronts = toy_filmstrip(GAME, "BathTub", BATHTUB_FRONT)
        groups = {name: filmstrip_group(fronts, named_frame(fronts, BATHTUB_FRONT, name)) for name in SLOSH}
        self.assertEqual({name: ({(frame["left"], frame["right"], frame["bottom"]) for frame in group},
                                 tuple(frame["top"] for frame in group)) for name, group in groups.items()},
                         {name: ({edges}, tops) for name, (edges, tops) in SLOSH_RECTS.items()})
        self.assertEqual(tuple(len(groups[name]) for name in SLOSH), SLOSH_FRAMES)
        backs = toy_filmstrip(GAME, "BathTub", RESTING_FILMSTRIPS["BathTub"])
        self.assertEqual([(frame["name"], (frame["left"], frame["top"], frame["right"], frame["bottom"]))
                          for frame in backs], BACK)
        # Check the unchanged pictures against the decoded filmstrips. Back and every stock slosh
        # frame use the same filmstrip coordinates, even the narrower SloshInMid group.
        pictures = {"Back": backs[0], **{f"bathtub-slosh-{state}-{i}": frame
                    for state, name in enumerate(SLOSH) for i, frame in enumerate(groups[name])}}
        # The tub's rand and the game's are the one generator of MSVCRT.
        self.assertEqual(imports[TUB_RAND], ("MSVCRT.dll", "rand"))
        # The prepared scene names the sit point, the slosh groups' lengths, the tub's draw rectangle and the drip's
        # frames, the page draws the front again and plays the tub's list, where the pose view holds the bath's frames.
        module = room_module(GAME, CLOSET)
        width, height, _, colors = indexed_bitmap(module.get("BMP", ROOMS[CLOSET].backdrop))
        sources = {name: frame_source(frame, colors) for name, frame in pictures.items()}
        language = next(r.language for r in module.resources if (r.kind, r.name) == ("BMP", ROOMS[CLOSET].backdrop))
        self.assertEqual(SLOSH, tuple(TUB_STRINGS[rva] for rva in (0xb5e4, 0xb670, 0xb664)))
        for larger, seat in SEATS.items():
            with self.subTest(larger=larger):
                layers = room_layers(GAME, CLOSET, module, colors, width, height, larger)
                self.assertEqual(bathtub_view(GAME, colors, layers, "", width, height, language), ("", "", ""))
                attribute, layer, scripts = bathtub_view(GAME, colors, layers, '"bath-499-0-0"', width, height,
                                                         language)
                self.assertEqual(attribute, ' data-bathtub="{},{}" data-bathtub-slosh="{},{},{}" data-bathtub-rect='
                                 '"{},{},{},{}" data-bathtub-drip="{}"'.format(*seat, *SLOSH_FRAMES, *RECTS[larger],
                                                                              DRIP_FRAMES))
                self.assertIn('<defs><g id="bathtub-front"', layer)
                root = ElementTree.fromstring('<room>' + layer.split('<svg class="toy-bubbles"')[0] + '</room>')
                back = root.find('.//g[@id="bathtub"]')
                water = root.find('.//g[@id="bathtub-water"]')
                images = {"Back": back.find('image[@data-toy-frame="Back"]'),
                          **{node.get("id"): node for node in water.findall("image")}}
                self.assertEqual(images.keys(), pictures.keys())
                for name, image in images.items():
                    self.assertTrue(image.get("href") == sources[name], name)
                    x, y, w, h = (int(image.get(attr)) for attr in ("x", "y", "width", "height"))
                    transform = (back if name == "Back" else image).get("transform")
                    dx, dy = map(int, transform.removeprefix("translate(").removesuffix(")").split())
                    # Compare the projected corners both in the prepared room and under the hand
                    # at (720, 300). The hand holds Back by filmstrip point (300, 300).
                    left, top, _, _ = RECTS[larger]
                    for l, t in ((left, top), (600, 245)):
                        u, v = x + dx + l - left, y + dy + t - top
                        source = pictures[name]
                        self.assertEqual((u, v, u + w, v + h),
                                         (l + source["left"] - 180, t + source["top"] - 245,
                                          l + source["right"] - 180, t + source["bottom"] - 245), name)
                # The front holds every frame of the three groups, the first SloshSmall frame shown, and draws them
                # above the movable back. After them it holds the drip's frames,
                # hidden, in a group that puts the first frame's middle at the drip's draw point.
                front = layer.split('<g id="bathtub-front"')[1].split("</g></defs>")[0]
                slosh_part, drip_part = front.split('<g id="bathtub-drip"')
                self.assertEqual((slosh_part.count('id="bathtub-slosh-'), slosh_part.count('display="none"')),
                                 (sum(SLOSH_FRAMES), sum(SLOSH_FRAMES) - 1))
                self.assertTrue(drip_part.startswith(' display="none"><g transform="translate(-298 -260)"><image '))
                self.assertEqual((drip_part.count('id="bathtub-drip-'), drip_part.count('display="none"')),
                                 (DRIP_FRAMES, DRIP_FRAMES + 1))
                self.assertIn('</g></defs><g id="bathtub-rim"><use href="#bathtub-front"/></g></svg>', layer)
                self.assertEqual([len(item["draws"]) for item in layers if item["name"] == "BathTub"], [0])
                bank = json.loads(scripts.split('id="bathtub-audio">')[1].split("</script>")[0])
                self.assertEqual({sound: bank[sound] for sound in SOUNDS},
                                 {"hand": [0, 1], "splash": [2, 3], "water": [4, 5, 6, 7, 8]})
                self.assertEqual(len(bank["clips"]), 9)
                self.assertIn('addEventListener("babyz-bathtub-sound"', scripts)
                # The bubble suit's bubbles: the room's bubble layer, the pops of the bubbles' list, which this room's
                # scene plays, and the bubble module, written into the page as it is.
                self.assertIn(f'<svg class="toy-bubbles" viewBox="0 0 {width} {height}"><g id="clothes-closet-bubbles" '
                              'data-bubble-layer="" data-room="Clothes Closet" aria-hidden="true">', layer)
                pops = json.loads(scripts.split('id="bubble-suit-audio">')[1].split("</script>")[0])
                self.assertEqual({sound: pops[sound] for sound in BUBBLE_SOUNDS},
                                 {"smallPop": [0, 1, 2, 3], "pop": [0, 1, 2, 3, 4, 5]})
                self.assertEqual(len(pops["clips"]), 6)
                self.assertIn("const suitScene = document.querySelector('.scene[data-room=\"Clothes Closet\"]');",
                              scripts)
                for event, sound in (("bubble-small-pop", "smallPop"), ("bubble-pop", "pop")):
                    self.assertIn(f'suitScene.addEventListener("babyz-{event}", () => '
                                  f'playFoley(suitSounds, "{sound}"));', scripts)
                blower = BUBBLES.read_text(encoding="utf-8")
                self.assertTrue(scripts.endswith(f'<script type="module">{blower}</script>'))

    def test_the_bath_actions_and_groups(self):
        library = PeFile(GAME / LIBRARY)
        commands = command_table(script_source(GAME))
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
