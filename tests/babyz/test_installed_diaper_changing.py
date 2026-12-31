"""Compare the diaper in the hand, the diaper genie and the cry on the changing table with a supplied Babyz installation
(babyz/clothing.md#a-garment-in-the-hand, babyz/clothing.md#the-diaper-genie-on-the-pages,
babyz/clothing.md#the-cry-on-the-changing-table).

Run with `BABYZ_GAME_DIR` set: `python -m unittest tests.babyz.test_installed_diaper_changing`. The cases compare the
bytes at the addresses the pages cite, so a different build fails instead of passing silently, and read the White
Diaper's module, the Clothes Closet's module and the baby scripts.
"""
import os
from pathlib import Path, PureWindowsPath
import struct
import unittest

import pefile

from server.petz.assets import PeFile
from server.petz.scp import ScpFile, command_table
from tools.babyz.closet import CLOSETS
from tools.babyz.diaper_genie import FRAMES, GENIE, SOUND_LIST
from tools.babyz.entry_animation import (CRIB_GROUPS, TABLE_CRY_GROUPS, TABLE_CRY_METASCRIPTS, TABLE_CRY_VOCAL,
                                         TABLE_SCRUB_METASCRIPTS, metascripts, table_groups, transition_action,
                                         vocal_actions)
from tools.babyz.kitchen_fridge import bounds, frames_of
from tools.babyz.nursery_browser import filmstrip_group, sound_bank
from tools.babyz.nursery_inventory import WINDOW_FOLEY_SLOTS
from tools.babyz.nursery_preview import named_frame
from tools.babyz.room_inventory import coff_symbols, sound_paths

GAME = Path(os.environ.get("BABYZ_GAME_DIR", ""))
EXE = "Babyz.exe"
LIBRARY = "Resource/BabyzRez.dll"
CLOSET = "Resource/Area/Clothes Closet.env"
DIAPER = "Resource/Clothes/White Diaper.clo"

CLOT_HOLD = "?GetHoldMagic@Clot@@UBE?AU?$XTPoint@H@@XZ"
ALPO_HOLD = "?GetHoldMagic@AlpoSprite@@UBE?AU?$XTPoint@H@@XZ"
SET_GRABBING = "?SetGrabbing@AlpoSprite@@UAEPAV1@PAV1@0@Z"
SET_ADJ = "?SetAdjValue@AlpoSprite@@UAEHW4EAdj@@H@Z"
TOY_INIT = "?InitToy@ToySprite@@UAEX_NPAVHost@@@Z"
FLAT_INIT = "?InitToy@Sprite_Clot_Flat@@UAEX_NPAVHost@@@Z"
FLAT_FOLEY = "?PlayFoleySound@Sprite_Clot_Flat@@UAEXW4EFoleySound@@W4EFlavor@@@Z"
ALPO_FOLEY = "?PlayFoleySound@AlpoSprite@@UAEXW4EFoleySound@@W4EFlavor@@@Z"
BI_STATE_FOLEY = "?PlayFoleySound@Sprite_Bi_State_Alpo@@UAEXW4EFoleySound@@W4EFlavor@@@Z"
MOVE_HERE = "?MoveAlpoToHere@Oberon@@QAEAAVAlpoSprite@@AAV2@H@Z"
AUTO_TALK = "?SetFreeToAutoTalk@CharacterSprite@@UAEX_N@Z"
SINCE_FRAME = "?GetSecondsSinceFrame@CharacterSprite@@UBEHJ@Z"
GET_DIAPER = "?GetDiaperStatus@ScriptSprite@@UAE?AW4EDiaperStatus@@XZ"
RAND2 = "?rand2@@YAHHH@Z"
CURSOR_SPRITE = "?g_CursorSprite@@3PAVCursorSprite@@A"
OBERON = "?g_Oberon@@3VOberon@@A"
SHELL = "?g_ShlGlobals@@3PAVCShlGlobals@@A"
BI_STATE = "??0Sprite_Bi_State_Alpo@@QAE@PBDP6AXABW4e_bi_state_alpo_states@@PAX@Z2PAV0@4_N5PAD6665ABH7_N866@Z"
STATE_KEY = "?s_c_sprite_bi_state_alpo_state_key@Sprite_Bi_State_Alpo@@2QBDB"
DATA_FILE = "?g_DataFile@@3VCDataFile@@B"
GET_INST = "?GetInstData@CDataFile@@QBE_NPBDPAXKK_N@Z"
SET_INST = "?SetInstData@CDataFile@@QBEXPBDPBXKK@Z"
DIAPER_TABLE = "??_7Sprite_Clot_Diaper@@6BXSound@@@"
ALPO_TABLE = "??_7AlpoSprite@@6BXSound@@@"
BABY_TABLE = "??_7BabySprite@@6BXSound@@@"
# The routines and globals the pages cite or that the cited code reaches.
EXPORTS = {
    CLOT_HOLD: 0x598b90, ALPO_HOLD: 0x410690, SET_GRABBING: 0x642b58, SET_ADJ: 0x40f360, TOY_INIT: 0x6790e7,
    FLAT_INIT: 0x699a2b, FLAT_FOLEY: 0x699cf6, ALPO_FOLEY: 0x643791, BI_STATE_FOLEY: 0x659ab3, MOVE_HERE: 0x5f3a73,
    AUTO_TALK: 0x5db168, SINCE_FRAME: 0x5d69f0, GET_DIAPER: 0x42d720, RAND2: 0x4f9165, CURSOR_SPRITE: 0x7c71a0,
    OBERON: 0x7c7410, SHELL: 0x7c4858, BI_STATE: 0x65864e, STATE_KEY: 0x6dbc28, DATA_FILE: 0x7c1690,
    GET_INST: 0x4c9d77, SET_INST: 0x4c9a37,
    "?CreateClothingTakenOffBaby@BabySprite@@UAEXVClothingSpec@@_NH1@Z": 0x598802,
    "??1Sprite_Bi_State_Alpo@@UAE@XZ": 0x658933,
    "?Execute@BabyStateChangingTable@@UAEXAAVCharacterSprite@@_N1@Z": 0x5c4a19,
    "?GetNearestActionForCorePose@BabySprite@@UAEHW4ECorePose@@@Z": 0x5942ad,
}
# The diaper's grab, adjective, foley and start slots, AlpoSprite's hold point and foley, and the baby's diaper status,
# seconds since a frame and automatic talking.
VTABLES = {
    DIAPER_TABLE: {0x290: SET_GRABBING, 0x23c: SET_ADJ, 0x384: FLAT_FOLEY, 0x3c8: FLAT_INIT},
    ALPO_TABLE: {0x2e8: ALPO_HOLD, 0x384: ALPO_FOLEY},
    BABY_TABLE: {0x160: GET_DIAPER, 0x44c: SINCE_FRAME, 0x524: AUTO_TALK},
}
# The diaper's hold point slot leads to a thunk that moves `this` from the sprite to its Clot part, 0xb0 lower, and
# jumps to Clot::GetHoldMagic.
HOLD_SLOT, HOLD_THUNK = 0x2e8, 0x69a320
CODE = (
    # BabySprite::CreateClothingTakenOffBaby starts the garment with InitToy(true, null) (slot +0x3c8). A garment
    # that is not tossed, the flag at [ebp+0xcc] clear, goes into the cursor's grip with
    # SetGrabbing(g_CursorSprite, null) (slot +0x290). Either way it plays foley type 0, the pickup (slot +0x384), and
    # Oberon::MoveAlpoToHere puts it in the area.
    (0x598874, "6a018b4dfc8b118b4dfcff92c80300008b85cc00000025ff00000085c075176a008b0da0717c00518b55fc8b028b4dfcff9090"
               "0200006aff6a008b4dfc8b118b4dfcff92840300006aff8b45fc50b910747c00"),
    # A diaper taken off a baby whose status (slot +0x160) is 1 gets the dirty flag, byte 0x45d8 of its Clot part.
    (0x598a7a, "8b458c8b108b4d8cff926001000083f8017548837dfc00740d8b45fc2db0000000894594eb07c74594000000008b4d94c6"),
    # Clot::GetHoldMagic answers (300, 300).
    (0x598b90, "558bec83ec0c894df4c745f82c010000c745fc2c0100008b45f88b4dfc8b55088902894a048b4508"),
    # Sprite_Clot_Flat::InitToy, after ToySprite::InitToy, sets adjective 0 to 1 and adjective 21, the gravity, to 15
    # (slot +0x23c).
    (0x699a75, "6a016a008b8de8feffff8b85e8feffff8b10ff923c0200006a0f6a158b8de8feffff8b85e8feffff8b10ff923c020000"),
    # Sprite_Clot_Flat::PlayFoleySound passes its two arguments to AlpoSprite::PlayFoleySound.
    (0x699cf6, "558bec83ec08894dfc8b45088945f88b4d0c518b5508528b4dfce87c9afaff8be55dc20800"),
    # Sprite_Bi_State_Alpo::PlayFoleySound plays slot 4 + (rand() >> 2) % 3 of its sound list for type 1 and
    # (rand() >> 2) % 4 for type 0.
    (0x659ab3, "558bec83ec30894dd48b45088945d0837dd0007439837dd0017402eb616a006a006a646a00ff152c846c00"
               "c1f80299b903000000f7f983c204528d55ec528b45d48b108b4dd4ff9280030000eb30"
               "6a006a006a646a00ff152c846c00c1f802250300008079054883c8fc40508d45d850"
               "8b4dd48b118b4dd4ff92800300"),
    # Sprite_Bi_State_Alpo's constructor keeps its twelfth argument, whether the prop keeps its state, in byte 0x45a6.
    (0x65878a, "8a4d348888a6450000"),
    # Its destructor, with that byte set, makes the name "Area <room>'s Bi State Alpo <prop>'s State" with sprintf from
    # the room's name, at 0x34e in the area that g_Oberon + 0x10 names, and the prop's name at 0x4514, and keeps the
    # state, field 0x4510, under it in g_DataFile with SetInstData.
    (0x6589b2, "8a91a645000085d2745ca120747c008985f0feffff8b8decfeffff81c114450000518b95f0feffff81c24e030000526828bc6d00"
               "8d85f4feffff50ff15e0836c0083c4106a036a048b8decfeffff81c110450000518d95f4feffff52b990167c00"),
    # BabyStateChangingTable's entry draws the wait rand2(15, 60) into field 0x7618 ...
    (0x5c4b43, "6a3c6a0fe81946f3ff83c4088b4dc489"),
    # ... its update counts itself in field 0x7564 ...
    (0x5c4c0b, "8b55c48b826475000083c0018b4dc489"),
    # ... and at a completed action a baby that does not want out yet, byte 0x7568, wants out when the count exceeds 14
    # times the wait, or when it cried before, field 0x51b0, and GetSecondsSinceFrame (slot +0x44c) gives less than 30.
    (0x5c4e7c, "8b45c48b88187600006bc90e8b55c4398a647500007f298b45c483b8b0510000007e278b4dc48b91b0510000528b45c48b108b"
               "4dc4ff924c04000083f81e7d0a8b45c4c6"),
    # A baby that wants out takes metascript 633, action 0x279, at a 75 percent chance, turns its automatic talking off
    # (slot +0x524) and notes the shell's frame counter, field 0x67c, in field 0x51b0. In 633 it draws the action of
    # the state's entry at a 20 percent chance, 582 at 5 percent, else 356 at 75 percent, else 428, and turns the
    # talking on.
    (0x5c4f20, "8b45c433c98a886875000085c90f84100100008b55c481ba20540000790200007459ff152c846c00c1f80299b964000000f7f9"
               "33c083fa4b0f9cc025ff00000085c074378b4dc4c78120540000790200006a008b55c48b028b4dc4ff90240500008b4dc48b15"
               "58487c008b827c0600008981b0510000e9a80000008b4dc481b920540000790200000f8595000000ff152c846c00c1f80299b9"
               "64000000f7f933c083fa140f9cc025ff00000085c07473ff152c846c00c1f80299b964000000f7f933c083fa050f9cc025ff00"
               "000085c0740f8b4dc4c7812054000046020000eb32ff152c846c00c1f80299b964000000f7f933c083fa4b0f9cc025ff000000"
               "f7d81bc024b805ac0100008b4dc48981205400006a018b55c48b028b4dc4ff"),
)
CALLS = {0x5988c7: MOVE_HERE, 0x699a70: TOY_INIT, 0x699d10: ALPO_FOLEY, 0x5c4b47: RAND2, 0x658a13: SET_INST}
# The globals that the cited instructions name: the cursor, the area list, the shell and the data file.
GLOBALS = {0x598895: CURSOR_SPRITE, 0x5988c2: OBERON, 0x5c4f84: SHELL, 0x658a0e: DATA_FILE}
# The import slots of the rand and sprintf calls.
RAND_SLOT, SPRINTF_SLOT = 0x6c842c, 0x6c83e0
# The format of a two-state prop's name in the data file.
STATE_NAME = "Area %s's Bi State Alpo %s's State"
# GetNearestActionForCorePose(1) lifts a baby in states 27, 41 and 58 with action 429: the byte table at 0x59450a picks
# the case, and the case table at 0x5944d2 its code.
LIFTED_STATES, LIFT = (27, 41, 58), 429

# The White Diaper's InitToyExtraCode sets adjective 7, the flavor, to 10, adjective 10, the friction, to 40 and
# adjective 26, the elasticity, to 20 + (rand() >> 2) % 11, through slot +0x23c, with the module's rand import in edi.
DIAPER_CODE = ((0x114d, "6a0a6a078bceff903c020000"), (0x1159, "8b3d90240010"), (0x119b, "6a286a0a8bceff923c020000"),
               (0x121c, "ffd7c1f80299b90b000000f7f98bce83c214526a1aff933c020000"))
DIAPER_RAND = 0x10002490
DIAPER_FILM, DIAPER_SOUNDS = "CLOT_DIAPERWHITE", "SOUNDS_CLOT_DIAPERWHITE"
# The diaper filmstrip's groups: the first frame, the number of frames and the first frame's rectangle.
DIAPER_GROUPS = {"DroppedA": (0, 10, (273, 298, 334, 348)), "GrabbedA": (10, 1, (273, 298, 334, 348)),
                 "RestingA": (11, 1, (274, 350, 335, 377)), "DroppedDirty": (12, 15, (279, 297, 322, 351)),
                 "GrabbedDirty": (27, 1, (279, 297, 322, 351)), "RestingDirty": (28, 1, (297, 393, 349, 438))}

CLOSET_CODE = (
    # DiaperGenie::GetDropTest widens its draw rectangle (slot +0x38) by 5 pixels to the left and right and 90 down and
    # takes the dropped sprite's draw point (slot +0x40). Inside, with an Area for host, it answers 2 for a diaper
    # (slot +0x348) whose dirty flag is set and 1 for any other sprite, and outside 0.
    (0x16a0, "83ec18535556578bf98b07ff50388b3083ee058b4804894c241c8b4c242c8b58088b1183c3058b680c8d4424105083c55aff5240"
             "8b083bce0f8c800000003bcb7d7c8b40048b4c241c3bc17c713bc57d6d8bbff043000085ff74636a0068d0f400106828f300106a"
             "0057e89326000083c41485c074488b74242c8bce8b16ff924803000084c0742785f674088d8650ffffffeb0233c08a88d8450000"
             "84c9740f5f5e5db8020000005b83c418c204005f5e5db8010000005b83c418c204005f5e5d33c05b83c418c2"),
    # MoveAlpoInside deletes the sprite (slot +0x7c), sets state 0, shows Closed and plays foley type 1.
    (0x1770, "53568bf1578b4c24106a018b01ff507c8b1d84540010c786c0090000000000008bbe6409000068e4f400108bcfffd36685c07c14"
             "6a0068e4f400108bcfffd3508bcfff15b85400108b96b0c4ffff81c6b0c4ffff6aff6a018bceff92840300008b066a018bceff50"
             "585f5eb0015bc2"),
    # The genie's constructor builds its Sprite_Bi_State_Alpo part under the name Genie, with a twelfth argument of 1,
    # so that the genie keeps its state with the room.
    (0x1569, "516878f800106878f80010518d442430518d54241c50526a016878f800106878f800106878f800106878f800106a0151515151"
             "894c2464894c244c5168c4f400108bceff15b0540010"),
    # Init, with byte 0x45a6 set, makes the state's name with sprintf (ebp) from the room's name and the genie's at
    # 0x4514 (ebx), and reads field 0x4510 under it from g_DataFile with GetInstData.
    (0x198c, "8a86a645000084c0743fa1f05400108b15ec540010538b48108d44243881c14e030000515250ffd583c4108d8e104500008d5424"
             "346a006a036a04518b0de854001052ff15e4540010"),
    (0x18bc, "8d9e14450000"), (0x1902, "8b2df8560010"),
    # Init shows Genie_State1 for a saved state 1 and Closed otherwise.
    (0x19d5, "8b8610450000bd08f5001083f8017405bde4f400108bbeb4440000"
             "8b1d84540010558bcfffd36685c07c0e558bcfffd3508bcfff"),
    # A press in RunClicks opens a shut genie, state 1 and Genie_State1, with the banner's event text 3 and foley
    # type 0, and shuts an open one, state 0 and Closed, with foley type 1.
    (0x1b6b, "8b83c009000085c0756a8b3d84540010c783c0090000010000008bb3640900006808f500108bceffd76685c07c146a006808f500"
             "108bceffd7508bceff15b85400108b0d0c5500108b3d085500106aff6a008b11b98f0000008bb28c3d000081c6b4060000f3a58b"
             "45008bcdff9084030000eb478b3d84540010c783c0090000000000008bb36409000068e4f400108bceffd76685c07c146a0068e4"
             "f400108bceffd7508bceff15b85400108b55006aff6a018bcdff"),
    # While the user drags a sprite to which GetDropTest (slot +0x260) answers 2, a shut genie opens the same way.
    (0x1c5e, "8b15185500108b420c85c00f84830000008b5500508bcdff926002000083f80275728b8bc0090000b8010000003bc874638b3584"
             "5400108983c00900008b9b640900006808f500108bcbffd66685c07c146a006808f500108bcbffd6508bcbff15b8540010a10c55"
             "00108b3d085500106aff6a008b088bb18c3d0000b98f00000081c6b4060000f3a58b55008bcdff92840300005f"),
    # The room builds the genie, 0x4754 bytes, keeps it at Area field 0xa50 and gives it its filmstrip and the window's
    # sound list.
    (0x2c82, "6854470000ff157c54001083c404894424143bc5c784244c02000002000000740b6a018bc8e854e8ffffeb0233c03bc5c784244c"
             "020000ffffffff8986500a000074508b8ec80700008b3868a4f700106878f700105168e8030000ffd38b8e500a000083c40450ff"
             "97c80300008b8e500a000068a4f70010ff15fc5400108b86500a00008b0df05400106aff50ff"),
)
# The genie's routines and table by the module's own symbols.
GENIE_SYMBOLS = {
    "??0DiaperGenie@@QAE@XZ": 0x1500,
    "?GetDropTest@DiaperGenie@@UBE?AW4EDrop@@ABVAlpoSprite@@@Z": 0x16a0,
    "?MoveAlpoInside@DiaperGenie@@UAE_NAAVAlpoSprite@@PAV2@@Z": 0x1770,
    "?Draw@DiaperGenie@@UAEXPAU?$XTRect@HJ@@0PAVXDrawPort@@W4EStackDraw@@@Z": 0x17f0,
    "?Init@DiaperGenie@@UAEXFPBVXLibraryList@@PBD1@Z": 0x1890,
    "?RunClicks@DiaperGenie@@UAEXXZ": 0x1ab0,
    "??_7DiaperGenie@@6BXSound@@@": 0x5c88,
}
# Its table's foley slot leads to the import thunk of Sprite_Bi_State_Alpo::PlayFoleySound, and its drop test slot to
# GetDropTest.
GENIE_SLOTS = {0x384: 0x1000461a, 0x260: 0x100016a0}
CLOSET_IMPORTS = {
    0x10005484: "?GetCommentIndex@Filmstrip@@QBEFPBD@Z", 0x100054b8: "?PushGroup@Filmstrip@@QAEXF_N@Z",
    0x10005518: "?s_UserGrab@AlpoSprite@@2V?$XTSmartPtr@PAVAlpoSprite@@@@A",
    0x1000550c: "?g_BannerSprite@@3PAVBannerSprite@@A", 0x10005508: "?s_BEvent@BannerAble@@2UBanner@@A",
    0x1000547c: "?PetzNew@@YAPAXI@Z", 0x100054fc: "?XSoundInit@XSound@@QAE_NPBD@Z", 0x100054f0: OBERON,
    0x100054a4: BI_STATE_FOLEY, 0x1000571c: "__RTDynamicCast", 0x100054b0: BI_STATE, 0x100054e4: GET_INST,
    0x100054e8: DATA_FILE, 0x100054ec: STATE_KEY, 0x100056f8: "sprintf",
}
# The thunks the cited code reaches: the foley slot's and the dynamic cast's that GetDropTest calls at RVA 0x170a.
CLOSET_THUNKS = {0x461a: BI_STATE_FOLEY, 0x3da2: "__RTDynamicCast"}
CAST_CALL = 0x170a
CLOSET_STRINGS = {0x1000f4c4: "Genie", 0x1000f4e4: "Closed", 0x1000f508: "Genie_State1",
                  0x1000f778: r"ClothesCloset\Changeroom_Diaper_Genie.flm",
                  0x1000f7a4: r"\Art\Sprites\Area\ClothesCloset\Sounds_Area_ClothesCloset_Window.txt",
                  # The cast's target and source type names.
                  0x1000f4d0 + 8: ".?AVArea@@", 0x1000f328 + 8: ".?AVHost@@"}
# The genie filmstrip's two groups, one frame each: the frame index and its rectangle.
GENIE_FRAMES = {"Closed": (0, (6, 314, 48, 338)), "Genie_State1": (1, (0, 292, 48, 338))}
# The window list's rows that open and shut the genie.
WINDOW_ROWS = {"open": "clcl_windowopen.wav", "close": "clcl_windowclose.wav"}

# The cry's actions in BABY: the states each plays between and its number of scripts.
CRY_ACTIONS = {633: (0, 0, 9), 630: (0, 0, 2), 424: (27, 41, 1), 426: (41, 27, 1), 425: (41, 41, 1), 427: (41, 41, 2),
               483: (27, 27, 2)}
# Each script of metascript 633 plays metascript 630 and then one action, and 630 plays vocal action 112 or 113 on the
# baby's layer.
CRY_PLAYS = [(356, ["rand2", 2, 4])] * 3 + [(428, 1), (425, ["rand2", 2, 4]), (427, 1), (441, 1), (483, 1), (582, 1)]
CRY_SCRIPTS = {"633": [[["playAction2", 630, 1], ["playAction2", action, count]] for action, count in CRY_PLAYS],
               "630": [[["playLayeredVocalAction3", vocal, 1, 0]] for vocal in (112, 113)]}
# The child script's vocal actions 112 and 113 and their number of scripts.
CRY_VOCALS = {"112": 19, "113": 23}
# The groups of the cry (tools/babyz/entry_animation.py TABLE_CRY_GROUPS): the states each plays between and its frame
# count, and the groups of each action.
CRY_FRAMES = {"table-27-41-": (27, 41, 11), "table-425-": (41, 41, 13), "table-427-0-": (41, 41, 11),
              "table-427-1-": (41, 41, 17), "table-41-27-": (41, 27, 7), "table-483-0-": (27, 27, 37),
              "table-483-1-": (27, 27, 35)}
CRY_GROUP_ACTIONS = {"425": ["table-425-"], "427": ["table-427-0-", "table-427-1-"],
                     "483": ["table-483-0-", "table-483-1-"]}
# A pose view that holds the crib's groups plays the first script of action 483 with the crib's crawl.
CRIB_CRAWL = ("table-483-0-", "crib-crawl-tummy-")
CRY_TRANSITIONS = {(27, 41): 424, (41, 27): 426}


@unittest.skipUnless(os.environ.get("BABYZ_GAME_DIR"), "Set BABYZ_GAME_DIR to compare with a Babyz installation")
class InstalledDiaperChangingTests(unittest.TestCase):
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

    def operand(self, address: int) -> int:
        """The address that a mov of an immediate into a register or of an absolute memory operand names."""
        code = self.code(address, 6)
        if 0xb8 <= code[0] <= 0xbf:
            return struct.unpack_from("<I", code, 1)[0]
        self.assertEqual(code[1] & 0xc7, 0x05, f"{address:#x}")
        return struct.unpack_from("<I", code, 2)[0]

    def sources(self) -> tuple[ScpFile, list]:
        library = PeFile(GAME / LIBRARY)
        commands = command_table((GAME / EXE).read_bytes())
        master = ScpFile(library.get("SCP", "BABY"), commands)
        return master, [("BABY", master), ("CU", ScpFile(library.get("SCP", "CU"), commands))]

    def test_diaper_in_the_hand(self):
        self.assertEqual({name: self.exports[name] for name in EXPORTS}, EXPORTS)
        for table, slots in VTABLES.items():
            for offset, name in slots.items():
                target, = struct.unpack("<I", self.code(self.exports[table] + offset, 4))
                self.assertEqual(target, self.exports[name], f"{table}+{offset:#x}")
        thunk, = struct.unpack("<I", self.code(self.exports[DIAPER_TABLE] + HOLD_SLOT, 4))
        self.assertEqual(thunk, HOLD_THUNK)
        jump = self.code(HOLD_THUNK, 11)
        self.assertEqual(jump[:7].hex(), "81e9b0000000e9")
        self.assertEqual(HOLD_THUNK + 11 + struct.unpack_from("<i", jump, 7)[0], self.exports[CLOT_HOLD])
        for address, expected in CODE:
            self.assertEqual(self.code(address, len(expected) // 2).hex(), expected, f"{address:#x}")
        for address, name in CALLS.items():
            self.assertEqual(self.called(address), self.exports[name], f"{address:#x}")
        for address, name in GLOBALS.items():
            self.assertEqual(self.operand(address), self.exports[name], f"{address:#x}")
        self.assertEqual(self.imports[RAND_SLOT], "rand")
        self.assertEqual(self.imports[SPRINTF_SLOT], "sprintf")
        self.assertEqual(self.code(self.exports[STATE_KEY], 64).split(b"\0")[0].decode("ascii"), STATE_NAME)
        # The White Diaper's adjectives, filmstrip and empty sound list.
        diaper = pefile.PE(str(GAME / DIAPER))
        for rva, expected in DIAPER_CODE:
            self.assertEqual(diaper.get_data(rva, len(expected) // 2).hex(), expected, f"{rva:#x}")
        imports = {item.address: item.name.decode() for entry in diaper.DIRECTORY_ENTRY_IMPORT
                   for item in entry.imports if item.name}
        self.assertEqual(imports[DIAPER_RAND], "rand")
        module = PeFile(GAME / DIAPER)
        frames = frames_of(module, DIAPER_FILM)
        found = {}
        for group in DIAPER_GROUPS:
            first = named_frame(frames, DIAPER_FILM, group)
            frame = frames[first]
            found[group] = (first, len(filmstrip_group(frames, first)),
                            (frame["left"], frame["top"], frame["right"], frame["bottom"]))
        self.assertEqual(found, DIAPER_GROUPS)
        self.assertEqual(len(frames), 29)
        listing = next(r for r in module.resources if (r.kind, r.name) == ("TXT", DIAPER_SOUNDS))
        self.assertEqual(sound_paths(module, listing)[1], ["NONE"])

    def test_diaper_genie_drop_order(self):
        # DiaperGenie::Init and SpriteContainer::initialize_container both set the sorting offset to -50000.
        closet = pefile.PE(str(GAME / CLOSET))
        self.assertEqual(closet.get_data(0x18e1, 10).hex(), "c786f8430000b03cffff")
        self.assertEqual(self.code(0x664ad5, 10).hex(), "c780f8430000b03cffff")
        # Host::FixZOrder compares the offset plus the bottom of GetLevitateRect plus GetAddH.
        # AlpoSprite::GetLevitateRect returns GetDrawRect. The diaper closet refuses the dirty flag.
        for address, expected in (
                (0x5e61fc, "8b4dd08b91f84300008955a08b45f08b88f8430000894d9c8b55d08b028b4dd0ff90c40200008b700c0375a0"
                           "8b4dd0e832e7050003f08b4df08b118b4df0ff92c40200008b780c037d9c8b4df0e814e7050003f83bf77e19"),
                (0x4103b0, "558bec51894dfc8b45fc8b108b4dfcff52388be55dc3"),
                (0x67e4ac, "8b45fc8a88d8450000884de48b55e481e2ff00000085d20f85cd000000")):
            self.assertEqual(self.code(address, len(expected) // 2).hex(), expected, f"{address:#x}")
        room = PeFile(GAME / CLOSET)

        def area(strip, name):
            frames = frames_of(room, strip)
            return bounds(frames[named_frame(frames, strip, name)])

        cabinet = area(CLOSETS["medicine-cabinet"].filmstrip, "EntireArea")
        diapers = area(CLOSETS["diaper-closet"].filmstrip, "EntireArea")
        self.assertEqual((cabinet, diapers), ((37, 249, 290, 327), (50, 320, 255, 383)))
        for name in FRAMES:
            _, top, right, bottom = area(GENIE, name)
            self.assertLess(cabinet[3], bottom)
            self.assertLess(bottom, diapers[3])
            self.assertLess(top, cabinet[3])
            self.assertEqual((right + 5 - cabinet[0], right + 5 - diapers[0]), (16, 3))

    def test_diaper_genie(self):
        closet = pefile.PE(str(GAME / CLOSET))
        base = closet.OPTIONAL_HEADER.ImageBase
        for rva, expected in CLOSET_CODE:
            self.assertEqual(closet.get_data(rva, len(expected) // 2).hex(), expected, f"{rva:#x}")
        room = PeFile(GAME / CLOSET)
        symbols = {symbol["name"]: symbol["rva"] for symbol in coff_symbols(room)}
        self.assertEqual({name: symbols.get(name) for name in GENIE_SYMBOLS}, GENIE_SYMBOLS)
        table = GENIE_SYMBOLS["??_7DiaperGenie@@6BXSound@@@"]
        for slot, target in GENIE_SLOTS.items():
            self.assertEqual(struct.unpack("<I", closet.get_data(table + slot, 4))[0], target, f"{slot:#x}")
        imports = {item.address: item.name.decode() for entry in closet.DIRECTORY_ENTRY_IMPORT
                   for item in entry.imports if item.name}
        self.assertEqual({address: imports.get(address) for address in CLOSET_IMPORTS}, CLOSET_IMPORTS)
        for rva, name in CLOSET_THUNKS.items():
            code = closet.get_data(rva, 6)
            self.assertEqual(code[:2].hex(), "ff25", f"{rva:#x}")
            self.assertEqual(imports[struct.unpack_from("<I", code, 2)[0]], name, f"{rva:#x}")
        call = closet.get_data(CAST_CALL, 5)
        self.assertEqual((call[0], CAST_CALL + 5 + struct.unpack_from("<i", call, 1)[0]), (0xe8, 0x3da2))
        self.assertEqual({address: closet.get_data(address - base, 80).split(b"\0")[0].decode("cp1252")
                          for address in CLOSET_STRINGS}, CLOSET_STRINGS)
        # The genie's frames, which the page shows in its two states.
        self.assertEqual(FRAMES, tuple(GENIE_FRAMES))
        frames = frames_of(room, GENIE)
        found = {}
        for name in GENIE_FRAMES:
            first = named_frame(frames, GENIE, name)
            frame = frames[first]
            self.assertEqual(len(filmstrip_group(frames, first)), 1, name)
            found[name] = (first, (frame["left"], frame["top"], frame["right"], frame["bottom"]))
        self.assertEqual(found, GENIE_FRAMES)
        # The window list's slots 0 to 3 open it and 4 to 6 shut it, each kind with one recording of the room's module.
        listing = next(r for r in room.resources if (r.kind, r.name) == ("TXT", SOUND_LIST))
        rows = sound_paths(room, listing)[1]
        for action, row in WINDOW_ROWS.items():
            self.assertEqual({PureWindowsPath(rows[slot].strip()).name.lower() for slot in WINDOW_FOLEY_SLOTS[action]},
                             {row}, action)
        language = next(r.language for r in room.resources if (r.kind, r.name) == ("BMP", "CLOTHESCLOSET"))
        sounds = sound_bank(room, room, language, SOUND_LIST, WINDOW_FOLEY_SLOTS)
        self.assertEqual((sounds["open"], sounds["close"], len(sounds["clips"])), ([0, 0, 0, 0], [1, 1, 1], 2))

    def test_scrubbing_on_the_changing_table(self):
        # CheckForScrubbingOrTickling(false), then ResetStack(0, 5) only for a scrub, outside 634 and
        # before the baby wants to leave. On completion, a baby that already wants out skips the test of
        # the scrub result, which otherwise sets action 634 or replaces 634 with 356.
        for address, expected in (
            (0x5c4dec, "6a008b45c48b108b4dc4ff92140700008845d08b45d025ff00000085c074308b4dc481b9205400007a020000"
                       "74218b55c433c08a826875000085c075126a056a008b4dc48b118b4dc4ff9298000000"),
            (0x5c4e69, "8b4dc433d28a916875000085d20f85a4000000"),
            (0x5c4ec6, "8b4dd081e1ff00000085c9740f8b55c4c782205400007a020000eb3e8b45c481b8205400007a020000752f8b4dc4"
                       "c7812054000064010000"),
        ):
            self.assertEqual(self.code(address, len(expected) // 2).hex(), expected, f"{address:#x}")
        _, sources = self.sources()
        self.assertEqual(metascripts(sources, TABLE_SCRUB_METASCRIPTS), {
            "634": [[["playAction2", 66, ["rand2", 0, 1]], ["playAction2", action, 1]]
                    for action in (428, 427, 441, 582)],
            "66": [[["playLayeredVocalAction3", action, 1, 0]] for action in (23, 24)]})

    def test_cry_on_the_changing_table(self):
        # The state's code is compared in test_diaper_in_the_hand. A baby in states 27, 41 and 58 is lifted with action
        # 429.
        for state in LIFTED_STATES:
            case = self.code(0x59450a + state - 2, 1)[0]
            target, = struct.unpack("<I", self.code(0x5944d2 + 4 * case, 4))
            code = self.code(target, 11)
            found = code[:4].hex(), code[6], struct.unpack_from("<I", code, 7)[0]
            self.assertEqual(found, ("837d0801", 0xb8, LIFT), f"state {state}")
        master, sources = self.sources()
        for number, (start, end, count) in CRY_ACTIONS.items():
            with self.subTest(action=number):
                action = master.actions[number]
                self.assertEqual((action.start_state, action.end_state, len(action.scripts)), (start, end, count))
        self.assertEqual(metascripts(sources, TABLE_CRY_METASCRIPTS), CRY_SCRIPTS)
        # Metascript 630's vocal action 112 is one of the baby's voice, which the page holds already.
        self.assertEqual(TABLE_CRY_VOCAL, (113,))
        vocals = vocal_actions(sources, (112, *TABLE_CRY_VOCAL))
        self.assertEqual({name: len(scripts) for name, scripts in vocals.items()}, CRY_VOCALS)
        groups, actions = table_groups(sources, master, {}, TABLE_CRY_GROUPS)
        self.assertEqual({prefix: (start, end, len(frames)) for prefix, start, end, frames in groups}, CRY_FRAMES)
        self.assertEqual(actions, CRY_GROUP_ACTIONS)
        groups, actions = table_groups(sources, master, dict.fromkeys(row[0] for row in CRIB_GROUPS), TABLE_CRY_GROUPS)
        prefix, crib = CRIB_CRAWL
        self.assertEqual([name for name, *_ in groups], [name for name in CRY_FRAMES if name != prefix])
        self.assertEqual(actions["483"], [crib, "table-483-1-"])
        for (start, end), action in CRY_TRANSITIONS.items():
            self.assertEqual(transition_action(master, start, end), action)


if __name__ == "__main__":
    unittest.main()
