"""Compare crib and sleep actions and sounds with stock Babyz data (babyz/sleep.md).

Set BABYZ_GAME_DIR to rebuilt files or an installation. The resource checks prepare a Nursery page in a
temporary folder. With Babyz.exe present the installation checks also compare the original executable.
"""
from hashlib import sha256
import json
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
from server.petz.scp import Expression, ScpFile, command_table
from server.petz.textures import indexed_bitmap
from tests.babyz.room_fixture import attic_names
from tests.babyz.test_house_travel import Page
from tools.babyz.entry_animation import (COUCH_METASCRIPTS, CRIB_GROUPS, CRIB_LIFTS, LANDING_STATES, SLEEP_CUES,
                                         SNORE_ACTIONS, TABLE_CRY_GROUPS, TUMMY_CRAWL_ALT, chair_frames,
                                         held_motion_prefix, metascripts, table_groups, vocal_actions)
from tools.babyz.house_browser import INTERCOM_SOUNDS, pickup_hands
from tools.babyz.nursery_browser import sound_bank, write_browser_preview
from tools.babyz.nursery_crib import (CRIB_ACTION, CRIB_GOAL, CRIB_LEDGES, CRIB_SOUNDS, CRIB_TURNS, FRESH_BRAIN,
                                      FRESH_BRAIN3, crib_toy_attribute)
from tools.babyz.program import script_source
from tools.babyz.room_inventory import sound_paths

GAME = Path(os.environ.get("BABYZ_GAME_DIR", ""))
EXE, LIBRARY, NURSERY = "Babyz.exe", "Resource/BabyzRez.dll", "Resource/Area/Nursery.env"
FINGERPRINTS = {
    EXE: "0635926f62be3d7acb9294ff681b71c6f7e9a1d3a5a0b3c288845b564a8e8690",
    LIBRARY: "740a2c74188de9b049de73fd963e1891da1fe0ff6a85e82cfa0c7e671feba54a",
    NURSERY: "2a8f3952d6191f6e168be41c4515a9bcc5b565428634bed3b1d3f056b1ca01f5",
}
# The routines the crib, sleep and the held baby go through.
EXPORTS = {
    "?Execute@BabyStateInCrib@@UAEXAAVCharacterSprite@@_N1@Z": 0x5c7fff,
    "?Execute@BabyStateDroppedOntoTableCouch@@UAEXAAVCharacterSprite@@_N1@Z": 0x5c3363,
    "?Execute@BabyStateSleep@@UAEXAAVCharacterSprite@@_N1@Z": 0x5649c3,
    "?Execute@BabyStateHeld@@UAEXAAVCharacterSprite@@_N1@Z": 0x539c4c,
    "?Execute@BabyStateDropped@@UAEXAAVCharacterSprite@@_N1@Z": 0x53bda0,
    "?Execute@BabyGoalInCrib@@UAEXAAVCharacterSprite@@AAVGoalToken@@@Z": 0x547026,
    "?Execute@BabyGoalSleep@@UAEXAAVCharacterSprite@@AAVGoalToken@@@Z": 0x54d70e,
    "?Execute@BabyPlanInCrib@@UAEXAAVCharacterSprite@@AAVPlanToken@@@Z": 0x56e5d4,
    "?Execute@BabyPlanSleep@@UAEXAAVCharacterSprite@@AAVPlanToken@@@Z": 0x575f73,
    "?HandleSleepScripts@BabySprite@@UAE_N_N@Z": 0x53e9c8,
    "?HandleSleepCues@BabySprite@@UAEXH@Z": 0x53e64d,
    "?DoHeldAsleepPose@BabySprite@@UAEXXZ": 0x53ee5a,
    "?DoWeNeedToAutoDrop@BabySprite@@UAE_NAAH@Z": 0x53efe8,
    "?ResumeAfterHeld@BabySprite@@UAEX_N@Z": 0x53dfd9,
    "?GetTableCouchNearby@BabySprite@@UAE?AV?$XTSmartPtr@PAVLedge@@@@XZ": 0x592a56,
    "?GetNearestActionForCorePose@BabySprite@@UAEHW4ECorePose@@@Z": 0x5942ad,
    "?InCrib0@BabySprite@@UAEXXZ": 0x52c24b,
    "?Sleep0@BabySprite@@UAEXXZ": 0x52d0c6,
    "?NewState@BabySprite@@QAEXW4BabyState@@@Z": 0x5885da,
    "?RunUpdate@BabySprite@@UAEXXZ": 0x58749a,
    "?HandleMiscEnvironment@BabySprite@@UAEXXZ": 0x5564a8,
    "?PushScript@BabySprite@@UAEXH@Z": 0x58baf8,
    "?PopScript@BabySprite@@UAE_NPAH@Z": 0x588a4d,
    "?ResetStack@BabySprite@@UAEXW4ResetType@@H@Z": 0x59129f,
    "?GetBabyBiorhythm2@BabySprite@@UBEHPBVAlpoSprite@@W4BabyBiorhythm@@@Z": 0x52dc30,
    "?RequestBabyVocalization@BabySprite@@UAEXW4BabySoundType@@W4DramaVariableIndex@@@Z": 0x434d05,
    "?IsCued@ScriptSprite@@QBE_NW4CueType@@@Z": 0x4d4774,
    "?percentChance@AlpoSprite@@UBE_NH@Z": 0x4113d0,
    "?SetCanBeLeftInCurrentArea@CharacterSprite@@UAEX_N@Z": 0x419c30,
    "?GetSecondsSinceFrame@CharacterSprite@@UBEHJ@Z": 0x5d69f0,
    "?RunUpdate@CursorSprite@@UAEXXZ": 0x5dccea,
    "?SetBabyInCribList@CursorSprite@@QAEXPAVAlpoSprite@@W4EBabyInOtherRoomState@@@Z": 0x5ddbbe,
    "?GetMyInCribStatus@CursorSprite@@QAE?AW4EBabyInOtherRoomState@@PAVAlpoSprite@@@Z": 0x5de25c,
    "?FixZFixes@Host@@QAEXHAAV?$pfvector_unsafe@PAVAlpoSprite@@@@@Z": 0x5e6bc0,
    "?GetBounds@Ledge@@QBE?AU?$XTRect@HJ@@XZ": 0x5e79d8,
    "?GetAlpo@ShellRequest@@QBEPAVAlpoSprite@@XZ": 0x42a8b0,
    "??0GoalToken@@QAE@HHV?$XTSmartPtr@PAVAlpoSprite@@@@0HHH@Z": 0x5a9f57,
    "??0XBrain@@QAE@XZ": 0x492ee0,
    "?GetVal@XBrain@@UBE?BHXZ": 0x492f70,
    "?SetVal@XBrain@@UAEXH@Z": 0x492f81,
    "?rand2@@YAHHH@Z": 0x4f9165,
}
# The BabySprite table's slots the code below calls.
BABY_SLOTS = {
    0x98: "?ResetStack@BabySprite@@UAEXW4ResetType@@H@Z", 0x394: "?percentChance@AlpoSprite@@UBE_NH@Z",
    0x44c: "?GetSecondsSinceFrame@CharacterSprite@@UBEHJ@Z",
    0x530: "?SetCanBeLeftInCurrentArea@CharacterSprite@@UAEX_N@Z", 0x578: "?PopScript@BabySprite@@UAE_NPAH@Z",
    0x5b8: "?RequestBabyVocalization@BabySprite@@UAEXW4BabySoundType@@W4DramaVariableIndex@@@Z",
    0x66c: "?ResumeAfterHeld@BabySprite@@UAEX_N@Z", 0x674: "?HandleSleepCues@BabySprite@@UAEXH@Z",
    0x678: "?HandleSleepScripts@BabySprite@@UAE_N_N@Z", 0x67c: "?DoHeldAsleepPose@BabySprite@@UAEXXZ",
    0x680: "?DoWeNeedToAutoDrop@BabySprite@@UAE_NAAH@Z", 0x688: "?HandleMiscEnvironment@BabySprite@@UAEXXZ",
    0x7e4: "?InCrib0@BabySprite@@UAEXXZ", 0x824: "?Sleep0@BabySprite@@UAEXXZ",
    0x84c: "?GetBabyBiorhythm2@BabySprite@@UBEHPBVAlpoSprite@@W4BabyBiorhythm@@@Z",
    0x8e8: "?PushScript@BabySprite@@UAEXH@Z",
    0x96c: "?GetTableCouchNearby@BabySprite@@UAE?AV?$XTSmartPtr@PAVLedge@@@@XZ",
    0x994: "?GetNearestActionForCorePose@BabySprite@@UAEHW4ECorePose@@@Z",
}
IMPORTS = {0x6c841c: "time", 0x6c8420: "difftime", 0x6c842c: "rand"}
STRCMP = 0x6b4fcc
CODE = (
    # BabyStateInCrib's entry lets the baby stay behind (slot +0x530 with 1), gives the cursor's crib list status 2,
    # pushes action 577 (slot +0x8e8) and clears the asleep, unused pose and sleepy bytes at 0x760c-0x760e and the
    # counts at 0x7564 and 0x7568. It then keeps rand2(60, 120) at 0x7620, the seconds it waits.
    (0x5c8056, "6a018b55d88b028b4dd8ff90300500008b4dd8c7812c520000020000008b55d88b822c520000508b4dd8518b0da0717c00e8325b"
               "01008b55d8c78220540000410200008b45d88b8820540000518b55d88b028b4dd8ff90e80800008b4dd8c6810c760000008b55"
               "d8c6820d760000008b45d8c6800e760000008b4dd8c78114760000ffffffff8b55d88b825454000089854cffffff8b4dd88b95"
               "4cffffff8b42148981187600008b4dd8c78124760000000000008b55d8c78264750000000000008b45d8c68068750000006a78"
               "6a3ce83b10f3ff83c4088b4dd8898120760000"),
    # Its update counts at 0x7564 and compares the status at 0x522c with the cursor's.
    (0x5c81a8, "8b4dd88b916475000083c2018b45d88990647500008b4dd8518b0da0717c00e8906001008b55d839822c5200000f848e020000"),
    # A changed status: ResetStack(2, 5) and no automatic transition.
    (0x5c81f3, "6a056a028b55d88b028b4dd8ff90980000008b4dd88b118b4dd8ff92d4000000"),
    # Asleep, status 1: 0x760c is set and 0x760d takes a draw below 0, which never passes.
    (0x5c8213, "8b45d883b82c520000010f85780100008b4dd8c6810c76000001ff152c846c00c1f80299b964000000f7f933c085d20f9cc08b4d"
               "d888810d760000"),
    # Action 576 with 0x760d, else 575 at a 50 percent chance and 574 otherwise.
    (0x5c82a9, "8b55d833c08a820d76000085c0740cc785dcfeffff40020000eb2fff152c846c00c1f80299b964000000f7f933c083fa320f9cc0"
               "25ff000000f7d81bc0f7d8053e0200008985dcfeffff"),
    # Brain value 0, the energy, set to 20.
    (0x5c8332, "6a1433c06bc02c8b8d48ffffff8b91b809000003d08995d8feffff8b85d8feffff8b108b8dd8feffffff5210"),
    # Awake or crying: 0x760c cleared, 0x7568 set for status 3, and action 628 for it or 577.
    (0x5c839b, "8b4dd8c6810c760000008b55d833c083ba2c520000030f94c08b4dd88881687500008b55d833c08a8268750000f7d81bc083e033"
               "05410200008b4dd8898120540000"),
    # The energy set to 75.
    (0x5c841c, "6a4b33c96bc92c8b9540ffffff8b82b809000003c18985d4feffff8b8dd4feffff8b118b8dd4feffffff5210"),
    # In the Nursery the baby is tied to the area's crib sprite at 0xa50, order 0, drawn just before it.
    (0x5c85b5, "68c88a7900e80dca0e0083c40885c00f85a6010000"),
    (0x5c8760, "8988184400008b55d8c6820444000001"),
    # PopScript, HandleSleepCues with the ledge's turn, then at a completed action the energy and the sleepy test:
    # below 25, or below 50 at a chance of (100 - energy) / 4, while not sleepy or asleep. Sleepy or asleep the baby
    # has status 1, HandleSleepScripts(sleepy) gives its action, 577 when it returns false, and the counts start again.
    (0x5c8770, "8d45f0508b4dd88b118b4dd8ff927805000025ff00000085c07405e9510900008b45d88b8854540000898d1cffffff8b951cffff"
               "ff8b4214508b4dd88b118b4dd8ff92740600008b45f083e00185c00f841a0600008b4dd88b9160750000899518ffffff33c06b"
               "c02c8b8d18ffffff8b91b809000003d08995c8feffff8b85c8feffff8b108b8dc8feffffff520c8945d08b45d833c98a880e76"
               "000085c9740f8b55d833c08a820c76000085c07465837dd0197c46837dd0327d34b8640000002b45d09983e20303c28bf0c1fe"
               "02ff152c846c00c1f80299b964000000f7f933c03bd60f9cc025ff00000085c0750cc785c4feffff00000000eb0ac785c4feff"
               "ff010000008b4dd88a95c4feffff88910e7600008b45d833c98a880c76000085c9750f8b55d833c08a820e76000085c074708b"
               "4dd8c7812c520000010000008b55d88b822c520000508b4dd8518b0da0717c00e8f65201008b55d88a820e760000508b4dd88b"
               "118b4dd8ff927806000025ff00000085c0750d8b45d8c78020540000410200008b4dd8c78164750000000000008b55d8c68268"
               "75000000e995040000"),
    # Awake, status 2 and action 577 until the count passes the wait times 14 or GetSecondsSinceFrame of the last cry
    # at 0x51b0 is below 30.
    (0x5c8912, "8b45d833c98a886875000085c9757d8b55d8c7822c520000020000008b45d88b882c520000518b55d8528b0da0717c00e87752"
               "01008b45d8c78020540000410200008b4dd88b91207600006bd20e8b45d83990647500007f298b4dd883b9b0510000007e278b"
               "55d88b82b0510000508b4dd88b118b4dd8ff924c04000083f81e7d0a8b45d8c68068750000018b4dd833d28a916875000085d2"
               "0f8404010000"),
    # Wanting out, status 3: action 628 at a 75 percent chance, keeping the shell's count at 0x51b0, and back to 577
    # at a 20 percent chance.
    (0x5c89b1, "8b45d8c7802c520000030000008b4dd88b912c520000528b45d8508b0da0717c00e8e75101008b4dd881b92054000041020000"
               "741c8b55d881ba2054000074020000740d8b45d8c78020540000410200008b4dd881b920540000740200007456ff152c846c00"
               "c1f80299b964000000f7f933c083fa4b0f9cc025ff00000085c074348b4dd8c78120540000740200006a008b55d88b028b4dd8"
               "ff90240500008b4dd88b1558487c008b827c0600008981b0510000eb4e8b4dd881b92054000074020000753fff152c846c00c1"
               "f80299b964000000f7f933c083fa140f9cc025ff00000085c0741d8b4dd8c78120540000410200006a018b55d88b028b4dd8ff"
               "9024050000"),
    # The action pushed, and popped in the same update.
    (0x5c8da7, "8b55d88b8220540000508b4dd88b118b4dd8ff92e80800008d45f0508b4dd88b118b4dd8ff927805000025ff00000085c07405"
               "e902030000"),
    # Ball 70 (universal ball 17) against the ledge's sit point, held there unless the baby is asleep and its status
    # did not change ...
    (0x5c8ddf, "8b45d88b8854540000898d0cffffff8b950cffffff8b420c8b4a108945e4894de86a118b55d88b028b4dd8ff9054010000508d"
               "8d68ffffff518b55d88b028b4dd8ff906c0100008b088b5004894ddc8955e08b45d833c98a880c76000085c90f8416020000"
               "8b55ec81e2ff00000085d20f8505020000"),
    # ... asleep, a glide of 25 updates back there when ball 70 lies more than 10 away on a shell update counted by 14
    (0x5c8f94, "83bdf8feffff0a0f8eb4000000a158487c008b807c06000099b90e000000f7f985d20f85990000008b55d88b45e489825c7400"
               "008b4de8898a607400006a118b55d88b028b4dd8ff90540100008b4dd88981647400006a118b55d88b028b4dd8ff9054010000"
               "508d8d60ffffff518b55d88b028b4dd8ff906c0100008b088b50048b45d889886874000089906c7400008b4dd8c78178740000"
               "00000000c7817c740000000000008b55d8c78270740000000000008b45d8c7807474000019000000"),
    # ... and otherwise the draw rectangle moved by the sit point less ball 70.
    (0x5c905a, "8b4dd8518d9550ffffff528b45d88b108b4dd8ff92300400008b08894dbc8b50048955c08b4808894dc48b500c8955c88b45e8"
               "2b45e08985e8feffff8b4de42b4ddc898decfeffff8b55bc0395ecfeffff8955bc8b45c00385e8feffff8945c08b4dc4038dec"
               "feffff894dc48b55c80395e8feffff8955c88d45bc508b4dd88b118b4dd8ff523c"),
    # BabyStateDroppedOntoTableCouch's entry: ResetStack(2, 5), no automatic transition, the ledge's action (+0x18)
    # pushed, the ledge taken (+0x3e), and a glide of ball 70 to the sit point in 25 updates, 15 for action 431.
    (0x5c33c0, "6a018b45ec8b108b4decff92140500006a056a028b45ec8b108b4decff92980000008b45ec8b108b4decff92d40000008b45ec"
               "c680e4510000016a0033c969c9b80000008b55ec8d8c0ad0010000e831b2eeff6a00a1e8897c008b108b0de8897c00ff92cc03"
               "00006a00a1ec897c008b108b0dec897c00ff92cc0300008b45ec8b8854540000898d28feffff8b9528feffff8b4218508b4dec"
               "8b118b4decff92e80800008b45ec8b8854540000898d24feffff8b9524feffffc6423e018b45ec8b8854540000898d20feffff"
               "8b9520feffff8b420c8b4a108b55ec89825c740000898a607400006a118b45ec8b108b4decff92540100008b4dec8981647400"
               "006a118b55ec8b028b4decff9054010000508d4dc4518b55ec8b028b4decff906c0100008b088b50048b45ec89886874000089"
               "906c7400008b4decc7817874000000000000c7817c740000000000008b55ecc78270740000000000008b45ec8b885454000089"
               "8d1cfeffff8b951cfeffff8b42182daf010000f7d81bc083e00a83c00f8b4dec8981747400008b55ecc78264750000000000"),
    # In the Nursery it ties the baby to the crib sprite at 0xa50, and five updates before the glide's end the crib
    # plays slot rand() % 7 of its list at volume 100.
    (0x5c3656, "68848a7900e86c190f0083c40885c00f850d0100008b4dec8b91f0430000899508feffff83bd08feffff0074348b45ec8b88f0"
               "430000898d04feffff6a0068d0b877006848b777006a008b9504feffff52e832190f0083c4148985d0fdffffeb0ac785d0fdff"
               "ff000000008b85d0fdffff8945c08b4dc0894de88b55e88b82500a0000898500feffff8b8d00feffff518b4dec81c108440000"
               "e8fce7040083bd00feffff00740cc785ccfdffff00000000eb0ac785ccfdffffffffffff8b55ec8b85ccfdffff898218440000"
               "8b4decc6810444000001"),
    (0x5c372c, "8b55ec8b827474000083e8058b4dec39817074000075356a006a006a646a00ff152c846c0099b907000000f7f9528d55ac528b"
               "45e88b88500a00008b55e88b82500a00008b10ff9280030000"),
    # The update that finds the action finished adds the ledge's goal (+0x1c) at priority 100 and resumes the planner.
    (0x5c3931, "8d45f0508b4dec8b118b4decff927805000025ff00000085c07405e9980200008b45f083e00185c00f84b2010000"),
    (0x5c39c2, "6a648b4dec81c148540000e8de6ee6ff8b481c518d8d44feffffc745fcffffffffe86f65feff8985b0fdffff8b95b0fdffff89"
               "95acfdffffc745fc020000008b85acfdffff508b4dec8b89fc4500008b55ec8b82fc4500008b10ff5210"),
    (0x5c3b01, "6a018b45ec8b108b4decff926c060000"),
    # BabyStateHeld: held sleep level 100 for a baby asleep in state 43 or 26, 0 otherwise, the pickup action of
    # GetNearestActionForCorePose(1), and a shake count of 0.
    (0x53a328, "8b45e883b8c04500002b750f8b4de833d28a910c76000085d2751b8b45e883b8c04500001a752c8b4de833d28a910c76000085"
               "d2741d8b45e8c78030470000640000008b4de88b118b4de8ff927c060000eb0d8b45e8c7803047000000000000"),
    (0x53a388, "6a018b4de88b118b4de8ff9294090000508b45e88b108b4de8ff92e8080000"),
    (0x53a3f8, "8b4de8c7812876000000000000"),
    # Each update: the shake count runs down to 0; at 0, while the baby does not cry (0x5490 is -1) and brain value 3
    # is below 20, below level 50 or at a 10 percent chance ...
    (0x53a711, "8b55e833c083ba304700003c0f9ec0508b4de88b118b4de8ff92240500008b45e88b882876000083e9018b55e8898a28760000"
               "8b45e883b828760000007d0d8b4de8c78128760000000000008b55e883ba28760000000f85f30100008b45e883b890540000ff"
               "0f85e30100006a038b4de8518b55e88b028b4de8ff904c08000083f8140f8dc60100008b4de883b930470000327c26ff152c84"
               "6c00c1f80299b964000000f7f933c083fa0a0f9cc025ff00000085c00f8494010000"),
    # ... a hand that moved more than 100 wakes a baby at level 100 and asks for type 18 then, 19 otherwise
    # (0x53a92d, 0x53a941). Both set drama variable 1 and start the count at 35.
    (0x53a894, "83c40883f8640f8ec00000008b4de883b930470000640f85910000008b55e8c78230470000000000008b45e88b882476000051"
               "8b55e88b8a004600008b45e88b90004600008b02ff5018b90500000069c9b80000008b55e8c6840a04020000006a00b8050000"
               "0069c0b80000008b4de88d8c01d0010000e8f53bf7ff8b55e88b028b4de8ff90d8090000508b4de88b118b4de8ff9210010000"
               "6a016a128b45e88b108b4de8ff92b8050000eb126a016a138b45e88b108b4de8ff92b80500008b45e8c7802876000023000000"),
    # The hand letting go over a ledge enters state 14.
    (0x53aad9, "8d8dccfcffff518b55e88b028b4de8ff906c090000"),
    (0x53aba1, "6a0e8b4de8e82fda0400"),
    # At a completed held action: moving, 598 in state 6 while the shake count runs, else 669 in state 6 or 640 for a
    # baby at level 100, else 67, the last three rocking it; IncrementSoothed at a 75 percent chance; still, 638 at
    # level 100 or 19.
    (0x53b840, "83bda4fcffff000f84d90000008b55e88b82c4360000898544fbffff33c983bd44fbffff060f94c1888d74fcffff8b9574fcff"
               "ff81e2ff00000085d274218b45e883b828760000007e1568560200008b4de88b118b4de8ff92e8080000eb538b45e883b83047"
               "00006475218b8d74fcffff81e1ff000000f7d91bc983e11d81c180020000898dd8faffffeb0ac785d8faffff430000008b95d8"
               "faffff528b45e88b108b4de8ff92e8080000c685a8fcffff01ff152c846c00c1f80299b964000000f7f933c083fa4b0f9cc025"
               "ff00000085c074106a018b4de88b118b4de8ff927c080000eb2b8b45e88b883047000083e964f7d91bc981e195fdffff81c17e"
               "020000518b55e88b028b4de8ff90e8080000"),
    # The tiredness, 100 less the energy, puts a baby above 75 at level 70 at least ...
    (0x53b951, "8b4de88b9160750000899540fbffff33c06bc02c8b8d40fbffff8b91b809000003d08995d4faffff8b85d4faffff8b108b8dd4"
               "faffffff520c8985acfcffffb8640000002b85acfcffff8985b0fcffff83bdb0fcffff4b7e60c78524fcffff460000008b4de8"
               "81c130470000898d38fbffff8b9538fbffff8b8524fcffff3b027e0e8d8d24fcffff898dd0faffffeb0c8b9538fbffff8995d0"
               "faffff8b85d0faffff89853cfbffff8b4de88b953cfbffff8b02898130470000"),
    # ... is at least 20 while rocked ...
    (0x53ba0a, "8b8da8fcffff81e1ff00000085c9744cc78520fcffff140000008b95b0fcffff3b9520fcffff7e0e8d85b0fcffff8985ccfaff"
               "ffeb0c8d8d20fcffff898dccfaffff8b95ccfaffff899534fbffff8b8534fbffff8b08898db0fcffff"),
    # ... raises a baby below level 100 that does not cry by 10 at a chance of half the tiredness, asleep at 100 ...
    (0x53ba66, "8b55e883ba30470000640f8d830000008b45e883b890540000ff75778b85b0fcffff992bc2d1f8898530fbffffff152c846c00"
               "c1f80299b964000000f7f933c03b9530fbffff0f9cc025ff00000085c074418b4de88b913047000083c20a8b45e88990304700"
               "008b4de883b930470000647c1b8b55e8c78230470000640000008b45e88b108b4de8ff927c060000e919020000"),
    # ... and at level 100 adds one to energy up to 100. At 30 percent the next draw below 50 requests type
    # 16, otherwise 17, each with drama variable 1 (0x53bb98–0x53bbf0). Only a missed 30 percent draw can wake.
    (0x53baf9, "8b45e883b830470000640f858d010000c7851cfcffff640000008b8dacfcffff83c101898d18fcffff8b9518fcffff3b951cfc"
               "ffff7d0e8d8518fcffff8985c8faffffeb0c8d8d1cfcffff898dc8faffff8b95c8faffff89952cfbffff8b45e88b8860750000"
               "898d28fbffff8b952cfbffff8b025033c96bc92c8b9528fbffff8b82b809000003c18985c4faffff8b8dc4faffff8b118b8dc4"
               "faffffff5210ff152c846c00c1f80299b964000000f7f933c083fa1e0f9cc025ff00000085c0743b6a01ff152c846c00c1f802"
               "99b964000000f7f933c083fa320f9cc025ff000000f7d81bc083c011508b4de88b118b4de8ff92b8050000e99f000000ff152c"
               "846c00c1f80299b964000000f7f933c083fa0a0f9cc025ff00000085c0747d8b4de88b118b4de8ff92d8090000508b45e88b10"
               "8b4de8ff92100100008b45e8c7803047000000000000"),
    # BabyStateDropped: an auto drop falls with 638 at level 100 and 19 otherwise ...
    (0x53bf38, "8d45e0508b4de48b118b4de4ff928006000025ff00000085c0743f8b45e48b883047000083e964f7d91bc981e195fdffff81c1"
               "7e0200008b55e4898a205400008b45e48b8820540000518b55e48b028b4de4ff90e8080000"),
    # ... a baby let go asleep near the floor plays 641 and gets goal 32 at priority 99 with the value 1 ...
    (0x53c256, "8b4de483b930470000640f853501000068810200008b55e48b028b4de4ff90e80800006a006aff8b4de48b89fc4500008b55e4"
               "8b82fc4500008b10ff52346aff6aff6a0183ec108bcc89a52cfeffffa1108c7c0050e8601eefff89857cfdffff8b8d7cfdffff"
               "898d78fdffffc745fc0000000083ec108bcc89a528feffff8b15108c7c0052e8301eefff898574fdffff6a636a208d8d30feff"
               "ffc745fcffffffffe85bdc0600"),
    # ... a fall's end lands with action 20 ...
    (0x53c9ca, "6a056a028b45e48b108b4de4ff92980000008b45e48b108b4de4ff92d40000008b45e4c78020540000140000006a148b4de48b"
               "118b4de4ff92e8080000"),
    # ... and the landing's end resumes the planner at level 100 or enters state 19.
    (0x53cb4d, "8b55e483ba304700006475126a018b45e48b108b4de4ff926c060000eb0f6a138b4de4e865ba0400"),
    # HandleSleepCues tests cue 9.
    (0x53e8fc, "6a098b4da0e86e5ef9ff"),
    # HandleSleepScripts: asleep, two points of energy up to 100 ...
    (0x53ea16, "8b4d8433d28a910c76000085d2746ec745e8640000008b45f083c0028945e48b4de43b4de87d0b8d55e489957cffffffeb098d"
               "45e889857cffffff8b8d7cffffff894d948b55848b82607500008945908b4d948b115233c06bc02c8b4d908b91b809000003d0"
               "899578ffffff8b8578ffffff8b108b8d78ffffffff5210"),
    # ... awake, 566 to 568 at a 66 percent chance or 570, 568 to 574 (576 with 0x760d), 570 to 575, a wake to 572,
    # false after 572, and 566 for a sleepy baby ...
    (0x53eaaa, "8b558481ba205400003602000075616a428b45848b108b4d84ff929403000025ff00000085c074288b4584c780205400003802"
               "00006a008b4d848b118b4d84ff92940300008b4d8488810d760000eb1b8b5584c782205400003a0200008b4584c6800d760000"
               "00c645ec01e9c70000008b4d8481b9205400003802000075338b558433c08a820d760000f7d81bc083e002053e0200008b4d84"
               "8981205400008b5584c6820c76000001c645ec01e9850000008b458481b8205400003a02000075198b4d84c781205400003f02"
               "00008b5584c6820c76000001eb5d8b458481b82054000039020000740f8b4d8481b9205400003b020000750f8b5584c7822054"
               "00003c020000eb308b458481b8205400003c020000750732c0e9830200008b4d0881e1ff00000085c9740d8b5584c782205400"
               "0036020000e991000000"),
    # ... and asleep, a wake above 95, or above 85 at a 10 percent chance: from 575 behind 573 with 571, else 569.
    (0x53ebe6, "837df05f7f1f837df0557e636a0a8b45848b108b4d84ff929403000025ff00000085c0744a8b458481b8205400003f02000075"
               "22683d0200008b4d848b118b4d84ff92e80800008b4584c780205400003b020000eb0d8b4d84c78120540000390200008b5584"
               "c6820c76000000"),
    # BabyStateSleep's entry: sleepy, action 575 and 485 pushed; otherwise action 2. Asleep is the sleepy byte.
    (0x564a0f, "8b55ecc78214760000ffffffff8b45ec33c98a880e76000085c90f84a90100008b55ecc782205400003f02000068e50100008b"
               "45ec8b108b4decff92e8080000"),
    (0x564bd8, "8b55ecc78220540000020000008b45ec8b8820540000518b55ec8b028b4decff90e80800008b4dec8b55ec8a820e7600008881"
               "0c7600008b4decc6810d760000008b55ecc7822476000000000000"),
    # Its update: at a completed action HandleSleepScripts(true); false ends the plan step with status 3.
    (0x564d11, "8d45f0508b4dec8b118b4decff927805000025ff00000085c07402eb786a008b45ec8b108b4decff92740600008b45f083e001"
               "85c0745e6a018b4dec8b118b4decff927806000025ff00000085c0751b6a038b45ec8b88fc4500008b55ec8b82fc4500008b10"
               "ff525ceb2a8b45ec8b8820540000518b55ec8b028b4decff90e80800008d4df0518b55ec8b028b4decff9078050000"),
    # Goal 15 starts plan 17 and goal 32 plan 35 with the token's value, which plan 35 makes the sleepy byte before
    # Sleep0; plan 17 calls InCrib0. Each enters its state after ResetStack(0, 5): 26 and 43.
    (0x54706a, "8b550cc7424411000000"),
    (0x54d752, "8b550cc74244230000008b450c8b4d0c8b5128895068"),
    (0x575fcf, "8b4d0c33d2837928000f95c28b45f888900e7600008b4df88b118b4df8ff9224080000"),
    (0x56e62d, "8b4df88b118b4df8ff92e4070000"),
    (0x52c24b, "558bec51894dfc6a056a008b45fc8b108b4dfcff92980000006a1a8b4dfce86cc305008be55dc3"),
    (0x52d0c6, "558bec51894dfc6a056a008b45fc8b108b4dfcff92980000006a2b8b4dfce8f1b405008be55dc3"),
    # BabySprite::RunUpdate runs HandleMiscEnvironment (+0x688), then the state machine at 0xa60.
    (0x588080, "8b8d1cfbffff81e9503b00008b851cfbffff8b90b0c4ffffff9288060000"),
    (0x5881c7, "8b8d1cfbffff81c1600a00008b851cfbffff8b90600a0000ff5210"),
    # CursorSprite::RunUpdate looks at its crib list while the area is not the Nursery ...
    (0x5dcd0e, "8b8500ffffff8b88280a0000898d54ffffff83bd54ffffff000f8eb50600008b1520747c00899550ffffff68a0a279008b8550"
               "ffffff054e03000050e87d820d0083c40885c00f8488060000"),
    # ... more than 20 updates after an entry's last look, at a 5 percent chance, then keeps the update ...
    (0x5dcf39, "8b45f06bc01c8b8d00ffffff8b91240a00008b44021883c0148b0d58487c0039817c0600000f8e030400006a058b8d00ffffff"
               "81e9503b00008b9500ffffff8b82b0c4ffffff909403000025ff00000085c00f84d6030000"),
    (0x5dcf91, "8b4df06bc91c8b9500ffffff8b82240a00008b1558487c008b927c060000895408188b45f06bc01c8b8d00ffffff8b91240a00"
               "008b4402108985f8feffff83bdf8feffff01741f83bdf8feffff020f846b01000083bdf8feffff030f84c0020000e970030000"),
    # ... asleep: at a second 5 percent chance, more than rand2(10, 20) minutes after the status was set, crying at
    # a 75 percent chance or awake, the next look 50 updates later ...
    (0x5dd043, "6a058b8d00ffffff81e9503b00008b8500ffffff8b90b0c4ffffff929403000025ff00000085c00f84db0000006a00ff151c84"
               "6c0083c40489458c8b45f06bc01c8b8d00ffffff8b91240a00008d44021489852cffffff8b8d2cffffff8b11528b458c50ff15"
               "20846c0083c408dc35408b6c00e8297f0d00898528ffffff6a146a0ae89bc0f1ff83c408398528ffffff7e768b4df06bc91c8b"
               "9500ffffff8b82240a000003c1898524ffffff6a4b8b8d00ffffff81e9503b00008b9500ffffff8b82b0c4ffffff9094030000"
               "25ff000000f7d81bc0f7d883c0028b8d24ffffff8941108b1558487c008b827c06000083c0328b4df06bc91c8b9500ffffff8b"
               "92240a000089440a18"),
    # ... awake: after rand2(5, 10) minutes, crying at a 50 percent chance or asleep ...
    (0x5dd19e, "6a058b8d00ffffff81e9503b00008b8500ffffff8b90b0c4ffffff929403000025ff00000085c00f84e20000006a00ff151c84"
               "6c0083c404898574ffffff8b45f06bc01c8b8d00ffffff8b91240a00008d440214898520ffffff8b8d20ffffff8b11528b8574"
               "ffffff50ff1520846c0083c408dc35408b6c00e8c87d0d0089851cffffff6a0a6a05e83abff1ff83c40839851cffffff7e778b"
               "4df06bc91c8b9500ffffff8b82240a000003c1898518ffffff6a328b8d00ffffff81e9503b00008b9500ffffff8b82b0c4ffff"
               "ff909403000025ff000000f7d81bc083e00283c0018b8d18ffffff8941108b1558487c008b827c06000083c0328b4df06bc91c"
               "8b9500ffffff8b92240a000089440a18"),
    # ... and crying: asleep at a 1 percent chance.
    (0x5dd300, "6a018b8d00ffffff81e9503b00008b8500ffffff8b90b0c4ffffff929403000025ff00000085c0743e8b45f06bc01c8b8d00ff"
               "ffff8b91240a0000c744021001000000a158487c008b887c06000083c1328b55f06bd21c8b8500ffffff8b80240a0000894c10"
               "18"),
    # SetBabyInCribList keeps an entry's status, time() and a next look of 0.
    (0x5ddc4f, "8b45f06bc01c8b4da88b91744500008b4d0c894c02106a00ff151c846c0083c4048945d08b55d08b45f06bc01c8b4da88b8974"
               "450000895401148b55f06bd21c8b45a88b8874450000c744111800000000"),
    # GetSecondsSinceFrame divides the shell's updates since the frame by 14.
    (0x5d69f0, "558bec51894dfca158487c008b807c0600002b450899b90e000000f7f98be55dc20400"),
    # FixZFixes, order 0: a sprite after its tie moves to the tie's place, just before it.
    (0x5e6f52, "8b45083b45fc7e108b4dfc518b5508528b4d0ce816000000"),
    (0x5e6f70, "526f5e00"),
    # XBrain::XBrain starts the value at 50.
    (0x492f1b, "c7420432000000"),
    # PetzInfoPOD::PetzInfoPOD sets a new baby's energy to 50 and its brain value 3 to 0.
    (0x5fb7b5, "6a3233c06bc02c"),
    (0x5fb7f8, "6a00b8030000006bc02c"),
    # GetTableCouchNearby takes the area's table and couch list (+0x60) and ball 70, universal ball 17 ...
    (0x592abb, "a120747c008945a48d4de4518b55a4899554ffffff8b8554ffffff8b108b8d54ffffffff5260"),
    (0x592ae1, "6a118b8558ffffff8b108b8d58ffffffff9254010000508d45d4508b8d58ffffff8b118b8d58ffffffff926c010000"),
    # ... skips a taken ledge (+0x3e) ...
    (0x592b3f, "8b45f0c1e0048b4de48b54010c89559c8b459c8a483e884d988b559881e2ff00000085d20f8569020000"),
    # ... tests ball 70 against the bounds, left and top edges included ...
    (0x592b69, "8b45f0c1e0048b4de48b54010c8955948d45c4508b4d94e8534e05008945908b4d908b55dc3b117c2d8b45908b4ddc3b48087d"
               "228b55908b45e03b42047c178b4d908b55e03b510c7d0cc78550ffffff01000000"),
    # ... and the bounds against the shell rectangle at 0x5c0.
    (0x592bdc, "8b4df0c1e1048b55e48b440a0c89458c8b0d58487c0081c1c0050000894d888d55b4528b4d8ce8d14d05008945848b45848b4d"
               "888b103b117c6c8b45848b4d888b103b51087f5f8b45848b4d888b50043b51047c518b45848b4d888b50043b510c7f438b4584"
               "8b4d888b50083b117c368b45848b4d888b50083b51087f288b45848b4d888b500c3b51047c1a8b45848b4d888b500c3b510c7f"
               "0cc7854cffffff01000000"),
    # GetNearestActionForCorePose switches on the script state at 0x36c4 less 2, through the byte table at 0x59450a
    # and the case table at 0x5944d2.
    (0x5942bc, "8b4df88b91c43600008955f48b45f483e8028945f4837df4400f87d20100008b55f433c98a8a0a455900ff248dd2445900"),
)
# The calls the crib and sleep make, by call instruction.
CALLS = {
    0x5c8087: "?SetBabyInCribList@CursorSprite@@QAEXPAVAlpoSprite@@W4EBabyInOtherRoomState@@@Z",
    0x5c88c3: "?SetBabyInCribList@CursorSprite@@QAEXPAVAlpoSprite@@W4EBabyInOtherRoomState@@@Z",
    0x5c8942: "?SetBabyInCribList@CursorSprite@@QAEXPAVAlpoSprite@@W4EBabyInOtherRoomState@@@Z",
    0x5c89d2: "?SetBabyInCribList@CursorSprite@@QAEXPAVAlpoSprite@@W4EBabyInOtherRoomState@@@Z",
    0x5c81c7: "?GetMyInCribStatus@CursorSprite@@QAE?AW4EBabyInOtherRoomState@@PAVAlpoSprite@@@Z",
    0x5c8125: "?rand2@@YAHHH@Z", 0x5dd0c5: "?rand2@@YAHHH@Z", 0x5dd226: "?rand2@@YAHHH@Z",
    0x5c39cd: "?GetAlpo@ShellRequest@@QBEPAVAlpoSprite@@XZ",
    0x5c39e3: "??0GoalToken@@QAE@HHV?$XTSmartPtr@PAVAlpoSprite@@@@0HHH@Z",
    0x53c2f7: "??0GoalToken@@QAE@HHV?$XTSmartPtr@PAVAlpoSprite@@@@0HHH@Z",
    0x53aba6: "?NewState@BabySprite@@QAEXW4BabyState@@@Z", 0x52c269: "?NewState@BabySprite@@QAEXW4BabyState@@@Z",
    0x52d0e4: "?NewState@BabySprite@@QAEXW4BabyState@@@Z",
    0x53e901: "?IsCued@ScriptSprite@@QBE_NW4CueType@@@Z", 0x592b80: "?GetBounds@Ledge@@QBE?AU?$XTRect@HJ@@XZ",
}
STRCMP_CALLS = (0x5c85ba, 0x5c365b, 0x5dcd4a)
# The pushes of "Nursery" before those calls.
NURSERY_PUSHES = (0x5c85b5, 0x5c3656, 0x5dcd39)
# Area_Nursery::RealInitArea (Nursery module RVA 0x18c0): the immediates of the three ledges it appends at 0x790 —
# the CRect pushes, or for the third the stores, of left, top, right and bottom, then the sit point, turn, action and
# goal. The first two pushed rectangles go to another list, at 0x784.
LEDGE_IMMEDIATES = (
    ((0x1a35, None, 0x1a2f, 0x1a2a), (0x1ab0, 0x1aba), 0x1ac5, 0x1ad0, 0x1adb),
    ((0x1b02, None, 0x1afc, 0x1af7), (0x1b72, 0x1b7c), 0x1b88, 0x1b94, 0x1ba0),
    ((0x1bbe, None, 0x1bdb, 0x1be3), (0x1c20, 0x1c2a), 0x1c36, 0x1c42, 0x1c55),
)
NURSERY_CODE = (
    # xor ebx, ebx, which the first two ledges push as their top, and the third's stores of ebp and of 0.
    (0x18fb, "33db"), (0x1a33, "53"), (0x1b00, "53"), (0x1bce, "33c0c6442434098929894104"),
    # The first two rectangles go to the list at 0x784, the ledges to the one at 0x790.
    (0x196a, "81c784070000"), (0x1a98, "8db090070000"),
    # The crib sprite kept at 0xa50 is set up with the area's library and takes the sound list named at 0xc758.
    (0x22e8, "898e500a000074318b86c80700008b1150ff92c80300008b8e500a00006858c70010ffd5"),
)
CRIB_SOUND_LIST = (0xc758, b"\\Art\\Sprites\\Area\\Nursery\\Sounds_Area_Nursery_Crib.txt\0")
# Each group's frames in the installed scripts.
FRAMES = {
    "crib-3-24-": (5485, 5489), "crib-sit-": (5691, 5709), "crib-24-3-": (5710, 5714), "crib-yawn-": (5398, 5433),
    "crib-lie-back-": (5605, 5625), "crib-23-49-": (7012, 7039), "crib-sleep-back-": (7139, 7160),
    "crib-stir-back-": (7098, 7112), "crib-49-23-": (7113, 7138), "crib-wake-back-": (6893, 6912),
    "crib-4-3-": (1560, 1585), "crib-lie-tummy-": (5280, 5296), "crib-27-50-": (186, 209),
    "crib-sleep-tummy-": (356, 376), "crib-stir-tummy-": (316, 331), "crib-50-27-": (332, 355),
    "crib-stretch-tummy-": (264, 282), "crib-crawl-tummy-": (103, 139), "crib-wake-tummy-": (7404, 7443),
    "crib-lift-back-": (6947, 6972), "crib-lift-tummy-": (216, 236), "crib-lift-sit-": (1502, 1527),
    "held-6-62-": (2318, 2326), "held-asleep-still-": (2485, 2500), "held-asleep-moving-": (2436, 2454),
    "held-asleep-rise-": (2327, 2345), "held-62-6-": (2474, 2484), "drop-asleep-": (2455, 2473),
    "held-shaken-": (2550, 2562),
}


def rand2(low, high):
    return Expression("rand2", (low, high))


@unittest.skipUnless(os.environ.get("BABYZ_GAME_DIR") and (GAME / EXE).is_file(),
                     "Set BABYZ_GAME_DIR to compare with a Babyz installation.")
class InstalledCribTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.exe = pefile.PE(str(GAME / EXE))
        cls.base = cls.exe.OPTIONAL_HEADER.ImageBase
        cls.exports = {symbol.name.decode(): cls.base + symbol.address
                       for symbol in cls.exe.DIRECTORY_ENTRY_EXPORT.symbols if symbol.name}

    def code(self, address: int, size: int = 16) -> bytes:
        return self.exe.get_data(address - self.base, size)

    def called(self, address: int) -> int:
        code = self.code(address, 5)
        self.assertEqual(code[0], 0xe8, f"{address:#x}")
        return address + 5 + struct.unpack_from("<i", code, 1)[0]

    def pickup(self, state: int) -> int:
        """GetNearestActionForCorePose(1) for a script state: its case, then the action that case returns."""
        index = state - 2
        case = self.code(0x59450a + index, 1)[0] if 0 <= index <= 0x40 else 13
        target, = struct.unpack("<I", self.code(0x5944d2 + 4 * case, 4))
        code = self.code(target, 11)
        self.assertEqual((code[:4].hex(), code[6]), ("837d0801", 0xb8), f"state {state}")
        return struct.unpack_from("<I", code, 7)[0]

    def test_reference_executable(self):
        self.assertEqual(sha256((GAME / EXE).read_bytes()).hexdigest(), FINGERPRINTS[EXE])

    def test_exports_and_table_slots_name_the_cited_routines(self):
        self.assertEqual({name: self.exports[name] for name in EXPORTS}, EXPORTS)
        table = self.exports["??_7BabySprite@@6BXSound@@@"]
        for offset, name in BABY_SLOTS.items():
            target, = struct.unpack("<I", self.code(table + offset, 4))
            self.assertEqual(target, self.exports[name], f"+{offset:#x}")
        imports = {item.address: item.name.decode() for entry in self.exe.DIRECTORY_ENTRY_IMPORT
                   for item in entry.imports if item.name}
        self.assertEqual({address: imports[address] for address in IMPORTS}, IMPORTS)

    def test_original_code_of_the_crib_and_sleep(self):
        for address, expected in CODE:
            with self.subTest(address=hex(address)):
                self.assertEqual(self.code(address, len(expected) // 2).hex(), expected)
        for address, name in CALLS.items():
            self.assertEqual(self.called(address), self.exports[name], f"{address:#x}")
        for address in STRCMP_CALLS:
            self.assertEqual(self.called(address), STRCMP, f"{address:#x}")
        for address in NURSERY_PUSHES:
            target, = struct.unpack_from("<I", self.code(address, 5), 1)
            self.assertEqual(self.exe.get_data(target - self.base, 8), b"Nursery\0", f"{address:#x}")
        # The cursor divides difftime's seconds by the 60.0 at 0x6c8b40.
        self.assertEqual(struct.unpack("<d", self.code(0x6c8b40, 8))[0], 60.0)

    def test_crib_toy_drop_box_capacity_and_rendering(self):
        # Sprite_Crib::GetDropTest checks the centre, ten places and GetBaskable.
        self.assertEqual(struct.unpack("<I", self.code(0x6cfde4 + 0x260, 4))[0], 0x670ec7)
        self.assertEqual(struct.unpack("<I", self.code(0x6cfdac + 0x18, 4))[0], 0x67121a)
        for address, expected in [
            (0x670fc8, "ff5240"), (0x670fe6, "7c35"), (0x670ff3, "7d28"),
            (0x671001, "7c1a"), (0x67100f, "7d0c"), (0x67103b, "837de40a0f8d5a010000"),
            (0x6710aa, "ff92c0010000"), (0x6710cb, "ff9264020000"),
            # FixRects and Draw. A doll sits 25 pixels lower than an ordinary toy.
            (0x671759, "81ea96000000"), (0x671777, "83ea19"), (0x671b00, "83e95a"),
            (0x671b61, "ff903802000083f864"), (0x671b6f, "83c119"),
            (0x671bc9, "8d54010a"), (0x671c4d, "83e90a"),
            (0x671cbc, "ff5044"), (0x671ce2, "ff9080000000"),
        ]:
            self.assertEqual(self.code(address, len(expected) // 2).hex(), expected, hex(address))

    def test_startup_clears_the_crib_status_and_sleep_needs_a_sleeping_state(self):
        # InitBabySprite clears the same field that state 26 takes from the cursor on a return.
        self.assertEqual(self.code(0x583f02, 10).hex(), "c7802c52000000000000")
        self.assertEqual(self.code(0x5c81ed, 6).hex(), "89812c520000")
        # AreWeAsleep also requires state 26 or 43 and the asleep byte at +0x760c.
        self.assertEqual(self.exports["?AreWeAsleep@BabySprite@@UBE_NXZ"], 0x58e202)
        self.assertEqual(self.code(0x58e20e, 51).hex(),
                         "83b8b44500001a750f8b4dfc33d28a910c76000085d275248b45fc83b8b44500002b750f"
                         "8b4dfc33d28a910c76000085d27509")

    def test_sleep_with_a_toy_requires_softness_and_adds_a_third_of_the_attitude_match(self):
        # No strong container. IFeelOKAbout must pass and IFeelFinickyAbout must fail.
        # The latter tests whether trait 5 is above 50. The second sprite must be empty.
        for at, expected in (
            (0x54d093, "ff906404000025ff00000085c0740733c0e953060000"),
            (0x54d0c4, "ff92d008000025ff00000085c0742a"), (0x54d0ee, "ff92d408000025ff00000085c0740733c0e9f8050000"),
            (0x560ac1, "ff92fc04000033c983f8320f9fc1"),
            (0x54d373, "3b0d108c7c000f94c281e2ff00000085d20f8486020000"),
            # MatchAttitude compares DataValue(100, 100) with DataValue(attitude, 0).
            # The match is 100 minus the truncated absolute difference times 100 over 101.
            (0x54d1f0, "6a646a648d8d78ffffffe8d24d0900"),
            (0x54d236, "ff90f00300008bc8e83b9206008985f8feffff8b8df8feffff894dd8"),
            (0x5b649c, "6a008b450c508b4dcce894eaffff508d4dd4e81ebb0200"),
            (0x5e224e, "2bf056e8a62d0d0083c4046bc0648b4de88b55ec8d4c0a0199f7f9ba640000002bd08955fc"),
            (0x54d6c6, "8b45d899be03000000f7fe"), (0x54d6ee, "db85dcfeffffdc4de4e8e8781600"),
        ):
            with self.subTest(address=hex(at)):
                self.assertEqual(self.code(at, len(expected) // 2), bytes.fromhex(expected))

    def test_the_biorhythm_search_can_put_a_tired_baby_to_sleep_without_a_lift(self):
        goal = "?Filter@BabyGoalSleep@@UAEHAAVCharacterSprite@@W4GoalSearchContext@@W4EventName@@"
        self.assertEqual(self.exports[goal + "AAHAAV?$XTSmartPtr@PAVAlpoSprite@@@@4333@Z"], 0x54cdad)
        self.assertEqual(self.code(0x6c9b30 + 0x3c, 4), struct.pack("<I", 0x5ad095))
        for at, expected in (
            # HandleBiorhythms searches context 1 with no event and two empty sprites.
            (0x55ab64, "6a00a1108c7c00508b0d108c7c00516aff6a01"), (0x55ab8f, "8b02ff503c"),
            # Context 0 or 1. Check the left, right and bottom insets and shell field +0x30.
            (0x54ce39, "837d0c00740d837d0c01740733c0e9b0080000"),
            (0x54ce71, "83c26439107c58"), (0x54ce9c, "83ea643950087f2c"),
            (0x54cec8, "83ea6439500c7e0733c0e925080000a158487c00837830000f84a4000000"),
            # The empty first sprite skips the attitude and Soft checks. The second must be empty.
            (0x54cfbd, "3b15108c7c000f94c025ff00000085c00f84a5000000"), (0x54d073, "e9ce020000"),
            (0x54d324, "6a178b8de8feffff8b118b8de8feffffff923802000083f84b7d0733c0e9b6030000"),
            (0x54d373, "3b0d108c7c000f94c281e2ff00000085d20f8486020000"),
            # Energy below 10 gives weight 25 times 10 and priority 99, below 30 gives 25 and 75.
            (0x54d617, "6a008b45cc508b4dcc8b118b4dccff924c0800008945dc837ddc0a7d1ec745ec190000008b4514"
                       "c70063000000dd45e4dc0dc8bc6c00dd5de4eb1f837ddc1e7d12c745ec190000008b4d14c7014b000000eb07"),
            # Sleepy value 0, so state 43 starts with action 2 and follows it with HandleSleepScripts(true).
            (0x54d671, "8b5520c70200000000"), (0x564a1f, "33c98a880e76000085c90f84a9010000"),
            (0x564bd8, "8b55ecc7822054000002000000"), (0x564d48, "6a018b4dec8b118b4decff9278060000"),
        ):
            with self.subTest(address=hex(at)):
                self.assertEqual(self.code(at, len(expected) // 2), bytes.fromhex(expected))
        self.assertEqual(struct.unpack("<d", self.code(0x6cbcc8, 8))[0], 10.0)

    def test_pickup_hands_close_over_the_baby_then_open_at_the_landing(self):
        # HandBeginHoldingBaby starts the 12-update draw order count. The closing
        # and opening groups are each pushed forward, including repeated frames.
        self.assertEqual(self.code(0x668cd5, 10), bytes.fromhex("c7811c4500000c000000"))
        for address in (0x668d7a, 0x668e81, 0x6692c3, 0x6693bd):
            self.assertEqual(self.called(address), 0x4ab297)
        # DoHandCursorsHoldingBaby reads rotation, then maps two universal balls.
        for address, instruction in ((0x53bd3d, "ff9270060000"), (0x53e0e9, "ff927c040000"),
                                     (0x53e147, "ff9254010000"), (0x53e169, "ff906c010000"),
                                     (0x53e1a7, "83c0ec"), (0x53e1c2, "83c228"),
                                     (0x53e216, "8b8864750000"), (0x53e26b, "83c011"),
                                     (0x53e27d, "ff9254010000"), (0x53e29f, "ff906c010000"),
                                     (0x53e2f5, "83c21e"), (0x53bfc1, "ff92cc030000"),
                                     (0x53bfd6, "ff92cc030000")):
            self.assertEqual(self.code(address, len(instruction) // 2), bytes.fromhex(instruction), hex(address))

    def test_hand_corrects_the_room_edges_before_positioning_the_baby(self):
        # BabyStateHeld passes false twice. A landing skips these corrections.
        for address, instruction in ((0x53bd31, "6a006a00"), (0x53e35f, "0f8539020000"),
                                     (0x53e394, "83e964"), (0x53e40f, "83e84b"),
                                     (0x53e48b, "83c24b"), (0x53e506, "83c14b"), (0x53e587, "ff523c")):
            self.assertEqual(self.code(address, len(instruction) // 2), bytes.fromhex(instruction), hex(address))
        for address in (0x53e3fa, 0x53e476, 0x53e4f2, 0x53e56c):
            self.assertEqual(self.called(address), 0x49952c)  # XCursor::SetCursorPosition

    def test_pickups_by_script_state(self):
        # Action 17 in the sitting states 3 and 24 and the held states 6 and 62, the crib's lifts in its states and the
        # high chair's 442 in state 42.
        self.assertEqual({state: self.pickup(state) for state in (3, 4, 6, 23, 24, 27, 42, 49, 50, 62)},
                         {3: 17, 4: 18, 6: 17, 23: 290, 24: 17, 27: 429, 42: 442, 49: 290, 50: 429, 62: 17})
        lifts = {prefix: action for prefix, action, *_ in CRIB_GROUPS}
        self.assertEqual({state: lifts[lift] for state, lift in CRIB_LIFTS.items()},
                         {state: self.pickup(state) for state in CRIB_LIFTS})

    def test_sleep_cue_9_alternates_the_two_snore_actions_and_their_recordings(self):
        # The crib, returning asleep to the crib and the floor clear 0x7624. On cue 9 a 10 percent
        # start or 5 percent stop draw controls the alternating requests for types 16 and 17.
        for at, expected in (
            (0x5c8100, "c7812476000000000000"), (0x5c829f, "c7812476000000000000"),
            (0x564c1c, "c7822476000000000000"), (0x53e8fc, "6a098b4da0e86e5ef9ff"),
            (0x53e916, "83ba247600000075286a0a"), (0x53e93b, "c7802476000001000000eb266a05"),
            (0x53e963, "c7802476000000000000"), (0x53e979, "6a018b55a033c083ba24760000010f95c083c010"),
            (0x53e996, "ff92b8050000"), (0x53e9a5, "83e901f7d91bc983c1028b55a0898a24760000"),
            (0x434d33, "83e901894df8837df814"), (0x434d46, "ff2495e44e4300"),
        ):
            with self.subTest(address=hex(at)):
                self.assertEqual(self.code(at, len(expected) // 2), bytes.fromhex(expected))
        self.assertEqual(self.code(0x6ce744 + 0x5b8, 4), struct.pack("<I", 0x434d05))
        self.assertEqual(SNORE_ACTIONS, (616, 617))
        for kind, action in enumerate(SNORE_ACTIONS, 16):
            branch, = struct.unpack("<I", self.code(0x434ee4 + 4 * (kind - 1), 4))
            self.assertEqual(self.code(branch + 3 + 6, 4), struct.pack("<I", action))

    def test_the_held_babys_voice_keeps_a_waiting_sound_and_uses_the_two_shake_actions(self):
        # BabyStateHeld requests types 16 and 17 as cue 9 does, and 18 or 19 on a shake. The code ranges for
        # these calls are at 0x53baf9 and 0x53a894 above. RequestBabyVocalization tests the token at 0x7514
        # and returns before setting the sound or the drama variable if an action or word already waits.
        self.assertEqual(self.code(0x434d11, 25).hex(), "81c114750000e8cc46160025ff00000085c07405e9b4010000")
        self.assertEqual(self.code(0x5993f1, 34).hex(),
                         "8b45fc837804ff75128b4dfc83790cff7509c745f800000000eb07c745f801000000")
        self.assertEqual(self.code(0x434ed2, 12).hex(), "8b45fc8b4d0c89883c750000")
        for kind, action in ((18, 111), (19, 681)):
            branch, = struct.unpack("<I", self.code(0x434ee4 + 4 * (kind - 1), 4))
            self.assertEqual(self.code(branch + 9, 4), struct.pack("<I", action))

    def test_intercom_uses_the_crib_status_and_the_cursor_recordings(self):
        # The cursor starts with an empty crib list. Its +0x4571 flag is +0xa21 on RunUpdate's secondary receiver.
        self.assertEqual(self.code(0x5dcb10, 28).hex(), "81c174450000894de08b55e0c702000000008b45e0c7400400000000")
        self.assertEqual(self.code(0x5dcccc, 7).hex(), "c6807145000000")
        self.assertEqual(self.code(0x5dccb7, 5), b"\x68" + struct.pack("<I", 0x79a274))
        self.assertEqual(self.code(0x79a274, 41), b"\\Art\\Sprites\\Toyz\\Curs\\Sounds_Cursor.txt\0")
        self.assertEqual(self.code(0x62f923, 4).hex(), "6a206a02")
        self.assertEqual(self.code(0x68e0a4, 7).hex(), "c6827145000001")
        for match, append, search in ((0x68df51, 0x68df5a, 0x68df86), (0x5dcdea, 0x5dcdf3, 0x5dce2b)):
            self.assertEqual(self.code(match, 6).hex(), "6a206a006a02")
            self.assertEqual((self.called(append), self.called(search)), (0x4087e0, 0x506140))
        self.assertEqual(self.code(0x5dcebf, 7).hex(), "837de0000f9fc0")
        self.assertEqual(self.code(0x5dced1, 22).hex(), "8a91210a000085d274188b45d825ff00000085c0740c")
        # Each call plays first + (rand() >> 2) % count. Read the actual group bounds from those instructions.
        for group, draw, play in (("awake", 0x5dd164, 0x5dd198), ("asleep", 0x5dd00c, 0x5dd03d),
                                  ("crying", 0x5dd2c6, 0x5dd2fa)):
            code = self.code(draw, 21)
            self.assertEqual((code[:11] + code[15:19] + code[-1:]).hex(), "ff152c846c00c1f80299b9f7f983c252")
            count, first = int.from_bytes(code[11:15], "little"), code[19]
            self.assertEqual(self.code(play, 6).hex(), "ff9280030000")
            self.assertEqual(INTERCOM_SOUNDS[group], range(first, first + count))


@unittest.skipUnless(os.environ.get("BABYZ_GAME_DIR"), "Set BABYZ_GAME_DIR to rebuilt Babyz files or an installation.")
class RebuiltCribTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.module = PeFile(GAME / LIBRARY)
        specs = command_table(script_source(GAME))
        cls.master = ScpFile(cls.module.get("SCP", "BABY"), specs)
        cls.sources = [("BABY", cls.master), ("CU", ScpFile(cls.module.get("SCP", "CU"), specs))]

    def played(self, action_id: int, variant: int = 0) -> list:
        """The actions a script of an action plays, with their counts, and the chance blocks around them."""
        script = self.master.scripts[self.master.actions[action_id].scripts[variant]]
        return [(op.command, *op.arguments) for op in script.instructions
                if op.command in ("playAction2", "playLayeredVocalAction3", "startBlockChance1", "endBlock0")]

    def test_hands_keep_the_original_frame_order_when_closing_and_opening(self):
        colors = indexed_bitmap(PeFile(GAME / NURSERY).get("BMP", "NURSERY"))[3]
        data = pickup_hands(self.module, colors)
        hands = json.loads(data.split(">", 1)[1].split("<", 1)[0])
        self.assertEqual(list(hands), ["RBLH", "RBRH", "RBLHBwd", "RBRHBwd"])
        for name, frames in hands.items():
            self.assertEqual(len(frames), 14)
            self.assertEqual(frames[::2], frames[1::2])
            if not name.endswith("Bwd"):
                self.assertEqual(frames[::-1], hands[name + "Bwd"])

    def test_reference_crib_resources(self):
        self.assertEqual(sha256(self.module.data).hexdigest(), FINGERPRINTS[LIBRARY])
        self.assertEqual(sha256((GAME / NURSERY).read_bytes()).hexdigest(), FINGERPRINTS[NURSERY])

    def test_sleep_toys_set_the_soft_adjective_except_the_large_bear(self):
        # Each module sets adjective 23 to the base plus (rand() >> 2) % 11, always at least 75.
        dolls = ("Teddy Bear", "Panda Bear", "Clown Doll", "Pink Rag Doll", "Brown Rag Doll")
        for names, address, base in ((dolls, 0x1258, 90), (("White Pillow", "Blue Pillow"), 0x1378, 90),
                                     (("Sponge",), 0x12f8, 80), (("Rag",), 0x13b7, 80), (("Towel",), 0x13b8, 80)):
            for name in names:
                with self.subTest(toy=name):
                    toy = PeFile(GAME / "Resource/Toyz" / (name + ".toy"))
                    offset = toy.rva_offset(address, 25)
                    self.assertEqual(toy.data[offset:offset + 25].hex(),
                                     f"c1f80299b90b000000f7f98bce83c2{base:02x}526a17ff933c020000")
        # The large bear has twelve SetAdjValue calls in this block. Its push ecx is
        # adjective 11, the divisor, and none of the remaining calls pushes 23.
        bear = PeFile(GAME / "Resource/Toyz/Big Teddy Bear.toy")
        offset = bear.rva_offset(0x1150, 0x123a - 0x1150)
        setters = bear.data[offset:offset + 0x123a - 0x1150]
        self.assertEqual(setters.count(bytes.fromhex("3c020000")), 12)
        self.assertIn(bytes.fromhex("b90b000000f7f983c25a52518bceff933c020000"), setters)
        self.assertNotIn(bytes.fromhex("6a17"), setters)

    def test_nursery_ledges_and_crib(self):
        pe = pefile.PE(str(GAME / NURSERY), fast_load=True)
        for rva, expected in NURSERY_CODE:
            with self.subTest(rva=hex(rva)):
                self.assertEqual(pe.get_data(rva, len(expected) // 2).hex(), expected)
        rva, text = CRIB_SOUND_LIST
        self.assertEqual(pe.get_data(rva, len(text)), text)

        def value(at):
            return struct.unpack("<i", pe.get_data(at, 4))[0]

        ledges = [(tuple(0 if at is None else value(at) for at in rect), tuple(map(value, point)), value(turn),
                   value(action), value(goal)) for rect, point, turn, action, goal in LEDGE_IMMEDIATES]
        self.assertEqual(ledges, [(rect, point, turn, CRIB_ACTION, CRIB_GOAL)
                                  for (rect, point), turn in zip(CRIB_LEDGES, CRIB_TURNS)])

    def test_the_nursery_checks_for_the_intercom_on_exit(self):
        # The toy sets adjective 2 to 32. The Nursery clears the flag on entry, and checks that kind on exit,
        # excluding g_Case before setting it. Both the original modules and the executable have these instructions.
        with pefile.PE(str(GAME / "Resource/Toyz/Intercom.toy"), fast_load=True) as toy:
            self.assertEqual(toy.get_data(0x1993, 10).hex(), "6a206a02ff903c020000")
        with pefile.PE(str(GAME / NURSERY), fast_load=True) as room:
            self.assertEqual(room.get_data(0x25d7, 7).hex(), "c6827145000000")
            self.assertEqual(room.get_data(0x261b, 6).hex(), "889971450000")
            self.assertEqual(room.get_data(0x26ca, 9).hex(), "6a20894c2420536a02")
            self.assertEqual(room.get_data(0x27a5, 19).hex(), "3b420c740ea14c4400108b08c6817145000001")

    def test_intercom_recordings_match_the_three_crib_states(self):
        library = self.module
        listing = next(r for r in library.resources if (r.kind, r.name) == ("TXT", "SOUNDS_CURSOR"))
        _, rows = sound_paths(library, listing)
        bank = sound_bank(library, library, listing.language, listing.name, INTERCOM_SOUNDS)
        self.assertEqual(len(bank["clips"]), 63)
        for group, first, stop, prefixes in (
            ("awake", 18, 32, ("INT_GIGGLE", "INT_IDLE")),
            ("asleep", 32, 44, ("INT_SNOREIN", "INT_SNOREOUT")),
            ("crying", 44, 81, ("INT_WHIMPER", "INT_WHINE")),
        ):
            self.assertEqual(INTERCOM_SOUNDS[group], range(first, stop))
            self.assertEqual(bank[group], list(range(first - 18, stop - 18)))
            names = [PureWindowsPath(rows[i].strip()).stem.upper() for i in INTERCOM_SOUNDS[group]]
            self.assertTrue(all(name.startswith(prefixes) for name in names))

    @patch("tools.babyz.closet.closet_names", attic_names)
    def test_nursery_crib_toy_area_matches_the_front(self):
        room = PeFile(GAME / NURSERY)
        frames = decode_legacy_filmstrip(room.get("FLH", "NURSERY_CRIB"), room.get("FLM", "NURSERY_CRIB"))["frames"]
        front = next(frame for frame in frames if frame["name"] == "Front")
        self.assertEqual(tuple(front[key] for key in ("left", "top", "width", "height")), (561, 211, 442, 197))
        self.assertEqual(crib_toy_attribute(front), ' data-crib-drop="561,61,1003,383"')

    def test_playable_nursery_crib_frames_lifts_and_audio(self):
        with TemporaryDirectory() as temp:
            output = Path(temp) / "nursery.html"
            write_browser_preview(GAME, output, play_nursery=True)
            html = output.read_text(encoding="utf-8")
        page = Page(html)
        scene, = [attrs for tag, attrs in page.tags if tag == "div" and attrs.get("class") == "scene"]
        self.assertEqual(scene["data-crib-drop"], "561,61,1003,383")
        self.assertEqual(scene["data-crib-ledges"],
                         ";".join(",".join(map(str, (*rect, *point, turn)))
                                  for (rect, point), turn in zip(CRIB_LEDGES, CRIB_TURNS)))
        self.assertEqual(len(page.having("data-crib-front")), 1)
        energy, = page.having("id", "baby-energy")
        self.assertEqual((energy[1]["data-energy"], energy[1]["data-brain3"]), (str(FRESH_BRAIN), str(FRESH_BRAIN3)))
        crib = json.loads(re.search(r'<script type="application/json" id="crib-audio">(.*?)</script>', html)[1])
        self.assertEqual((crib["crib"], len(crib["clips"])), (list(range(7)), 7))
        # Each group's first frame names its states, and every frame its lift, those of the groups the page makes from
        # the live frames' list among them (babyz/live-drawing.md#on-the-pages).
        frames = {attrs["id"]: attrs for tag, attrs in page.tags if tag == "g" and "id" in attrs}
        live = json.loads(re.search(r'<script type="application/json" id="baby-live">(.*?)</script>', html)[1])
        frames.update({group: {"id": group, **data} for group, _, data in live["groups"]})
        self.assertIn("crib-sit-0", {group for group, *_ in live["groups"]})
        for action in (109, 110, 111, 616, 617, 681):
            self.assertIn("data-voice", frames[f"layered-{action}"])
        scripts = json.loads(frames["baby-scripts"]["data-scripts"])
        self.assertEqual(scripts["wakeLayers"], {"crib-wake-tummy-21": "before"})
        self.assertEqual(frames["table-483-1-0"]["data-states"], "27,27")
        self.assertEqual(frames["table-483-1-34"]["data-pickup-sequence"], "crib-lift-tummy-")
        # The same page also uses these lifts to change position with a toy or after a walk.
        self.assertEqual([frames[f"hold-7-9-{i}"].get("data-pickup-sequence") for i in range(18)],
                         ["crib-lift-sit-"] * 8 + ["idle-lift-2-"] * 10)
        self.assertEqual([frames[prefix + "0"].get("data-pickup-sequence")
                          for prefix in ("hold-36-", "hold-602-", "drop-69-", "drop-588-")],
                         ["idle-lift-2-"] * 3 + ["crib-lift-sit-"])
        self.assertEqual([frames[f"walk-23-4-{i}"].get("data-pickup-sequence") for i in range(20)],
                         ["crib-lift-back-"] * 9 + ["crib-lift-sit-"] * 11)
        for prefix, _, start, end, *_ in CRIB_GROUPS:
            with self.subTest(prefix=prefix):
                first, last = FRAMES[prefix]
                ids = [f"{prefix}{index}" for index in range(last - first + 1)]
                self.assertEqual([frame for frame in ids if frame in frames], ids)
                self.assertEqual(frames[ids[0]]["data-states"], f"{start},{end}")
                default = frames["landing-0"]["data-pickup-sequence"]
                early = (len(ids) - 1) // 2
                self.assertEqual([frames[frame]["data-pickup-sequence"] for frame in ids],
                                 [CRIB_LIFTS.get(start, default)] * early +
                                 [CRIB_LIFTS.get(end, default)] * (len(ids) - early))
        self.assertEqual(frames["landing-0"]["data-states"], "6,3")

    def test_house_crib_looks_gestures_and_cry_scripts(self):
        # The house shares the couch's actions with the crib. Check all the choices of 577 and 628,
        # including the looks and the order of the vocal and body actions.
        scripts = metascripts(self.sources, COUCH_METASCRIPTS)
        look, cry = ["playAction2", 578, 1], ["playAction2", 630, 1]
        self.assertEqual(scripts["577"], [[look, ["playAction2", 2, ["rand2", 3, 8]]]] * 3 + [
            [look, ["playAction2", action, 1], ["playAction2", 2, ["rand2", 1, 2]]] for action in (46, 64, 390)])
        self.assertEqual(len(scripts["578"]), 4)
        self.assertEqual(scripts["628"], [
            [[command], cry, ["playAction2", action, ["rand2", 2, 4]]]
            for command, action in (("lookAtUser0", 2), ("lookAtUser0", 2), ("lookAtRandomPt0", 2),
                                    ("lookAtUser0", 294))] + [[cry, ["playAction2", 535, 1]]])
        self.assertEqual(scripts["630"], [[["playLayeredVocalAction3", action, 1, 0]] for action in (112, 113)])

    def test_scripts_hold_the_crib_and_sleep_actions(self):
        layers = {}
        groups = chair_frames(self.sources, self.master, CRIB_GROUPS, cues=SLEEP_CUES, layered=True,
                              gesture_layers=layers)
        self.assertEqual([prefix for prefix, *_ in groups], [prefix for prefix, *_ in CRIB_GROUPS])
        frames = {prefix: [frame for frame, *_ in played] for prefix, _, _, played in groups}
        self.assertEqual(frames, {prefix: list(range(first, last + 1)) for prefix, (first, last) in FRAMES.items()})
        marks = {prefix: played for prefix, _, _, played in groups}
        # Cue 9 marks the second frame of each sleep, and the lie-down's chance between two sounds the frame after it.
        self.assertEqual(marks["crib-sleep-back-"][1][:3], (7140, 1 << 9, False))
        self.assertEqual(marks["crib-sleep-tummy-"][1][:3], (357, 1 << 9, False))
        self.assertEqual([frame for frame, _, scuffle, _ in marks["crib-lie-back-"] if scuffle], [5619])
        # 573 plays either script of 483 between its stretches. The following 571 chooses the
        # layer between cue 0 and cue 24, just before frame 7425.
        self.assertEqual(len(self.master.actions[483].scripts), 2)
        other, = chair_frames(self.sources, self.master, (TUMMY_CRAWL_ALT,), cues=SLEEP_CUES)
        self.assertEqual(other[:3], ("table-483-1-", 27, 27))
        self.assertEqual([frame for frame, *_ in other[3]], list(range(140, 175)))
        # Sharing both scripts leaves only the other five groups for the cry on the changing table.
        table, actions = table_groups(self.sources, self.master, {*marks, other[0]}, TABLE_CRY_GROUPS)
        self.assertEqual(actions["483"], ["crib-crawl-tummy-", "table-483-1-"])
        self.assertEqual([len(poses) for *_, poses in table], [11, 13, 11, 17, 7])
        for crawl, cues in ((marks["crib-crawl-tummy-"], [109, 124, 134]), (other[3], [146, 156, 166])):
            self.assertEqual([frame for frame, mask, *_ in crawl if mask & (1 << 24)], cues)
        self.assertEqual(marks["crib-wake-tummy-"][21][:2], (7425, 1 | (1 << 24)))
        self.assertEqual(layers[571], {21: "before"})
        for action, slot, frames, delay in (("109", 188, 11, 1), ("110", 335, 10, 2)):
            scripts = vocal_actions(self.sources, (int(action),))[action]
            self.assertEqual(scripts[0], (frames, ((delay, (slot,)),)))
            self.assertEqual([sounds[0][1][0] for _, sounds in scripts], list(range(slot, slot + 6)))
        # Action 20, which the crib's drop plays, has 26 frames.
        landing, complete = held_motion_prefix(20, self.sources, start_state=LANDING_STATES[0],
                                               end_state=LANDING_STATES[1])
        self.assertEqual(([frame for frame, *_ in landing], complete), (list(range(2391, 2417)), True))
        # The metascripts the crib and sleep push, by their first script.
        self.assertEqual(self.played(577), [("playAction2", 578, 1), ("playAction2", 2, rand2(3, 8))])
        self.assertEqual(len(self.master.actions[577].scripts), 6)
        self.assertEqual(self.played(628), [("playAction2", 630, 1), ("playAction2", 2, rand2(2, 4))])
        self.assertEqual([self.played(630, variant) for variant in (0, 1)],
                         [[("playLayeredVocalAction3", 112, 1, 0)], [("playLayeredVocalAction3", 113, 1, 0)]])
        self.assertEqual(self.played(566), [
            ("playAction2", 2, rand2(2, 4)), ("playAction2", 2, rand2(1, 2)), ("startBlockChance1", 50),
            ("playAction2", 12, 1), ("playAction2", 493, 1), ("playAction2", 2, rand2(1, 2)), ("endBlock0",)])
        self.assertEqual(self.played(572), [
            ("playAction2", 2, rand2(1, 2)), ("playAction2", 12, 1), ("playAction2", 493, 1),
            ("playAction2", 2, rand2(1, 2)), ("playAction2", 2, rand2(2, 4))])
        self.assertEqual(self.played(573), [("playAction2", 356, rand2(1, 2)), ("playAction2", 483, 1),
                                            ("playAction2", 356, rand2(1, 2))])
        for action, sleep, stir in ((574, 476, 492), (575, 485, 486), (576, 489, 490)):
            self.assertEqual(self.played(action), [("playAction2", sleep, rand2(2, 5)), ("startBlockChance1", 20),
                                                   ("playAction2", stir, 1), ("endBlock0",)], action)
        # 578 and 12 only look and turn.
        self.assertEqual([self.played(578, variant) for variant in range(4)] + [self.played(12)], [[]] * 5)

    def test_snore_and_shake_actions_use_their_recordings(self):
        # The master's scripts play just their sound, on frame zero of a zero-frame layer.
        self.assertEqual(vocal_actions(self.sources, SNORE_ACTIONS), {
            "616": [(0, ((0, (323, 324, 325)),)), (0, ((0, (326, 327, 328)),))],
            "617": [(0, ((0, (329, 330, 331)),)), (0, ((0, (332, 333, 334)),))],
        })
        for name in ("CUSND", "SHSND", "CRSND"):
            listing = next(r for r in self.module.resources if (r.kind, r.name) == ("TXT", name))
            _, rows = sound_paths(self.module, listing)
            self.assertEqual([PureWindowsPath(row.strip()).stem.lower() for row in rows[323:335]],
                             [f"snore{phase}{index}" for phase in ("in", "out") for index in range(1, 7)])
            # Sound types 18 and 19 use surprise and whee on a shake. The CR list borrows three CU sounds.
            self.assertTrue(all("_surprise" in row.lower() for row in rows[345:353]))
            self.assertEqual([PureWindowsPath(row.strip()).stem.lower() for row in rows[2452:2474]],
                             [f"whee{index:02d}" for index in range(1, 23)])
        played = vocal_actions(self.sources, (111, 681))
        for name, first, slots in (("111", (11, ((1, (345,)),)), range(345, 353)),
                                   ("681", (14, ((1, (2452,)),)), range(2452, 2474))):
            self.assertEqual(played[name][0], first)
            self.assertEqual(sorted(slot for _, sounds in played[name] for _, ids in sounds for slot in ids),
                             list(slots))

    def test_crib_sound_list_names_the_crib_recordings(self):
        room = PeFile(GAME / NURSERY)
        listing = next(r for r in room.resources if (r.kind, r.name) == ("TXT", "SOUNDS_AREA_NURSERY_CRIB"))
        _, rows = sound_paths(room, listing)
        self.assertEqual([PureWindowsPath(rows[slot].strip()).stem.upper() for slot in CRIB_SOUNDS["crib"]],
                         [f"CRIB{number}" for number in range(1, 8)])


if __name__ == "__main__":
    unittest.main()
