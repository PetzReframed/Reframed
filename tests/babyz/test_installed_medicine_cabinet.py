"""Compare the medicine cabinet and its toys with a supplied Babyz installation (babyz/rooms.md#the-medicine-cabinet,
babyz/toys.md#the-towel, babyz/toys.md#the-blue-brush, babyz/toys.md#the-thermometer,
babyz/toys.md#the-medicine-bottle, babyz/toys.md#the-medicine-dropper).

Run with `BABYZ_GAME_DIR` set: `python -m unittest tests.babyz.test_installed_medicine_cabinet`. Each case compares the
bytes at the addresses the pages cite, so a different build fails instead of passing silently. Nothing is written to
the installation.
"""
from html import unescape
import json
import os
from pathlib import Path, PureWindowsPath
import re
import struct
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

from server.petz.assets import PeFile, lnz_sections, numbers
from server.petz.legacy_filmstrip import decode_legacy_filmstrip
from server.petz.textures import indexed_bitmap
from tests.babyz.room_fixture import attic_names
from tests.babyz.test_doll_drawing import NODE, live_pictures, prepared_picture
from tools.babyz.closet import CLOSETS, closet_buttons, closet_entries, door_closets, door_regions, scroll_limit
from tools.babyz.kitchen_fridge import bounds, frames_of
from tools.babyz.nursery_browser import movable_toy_view
from tools.babyz.nursery_inventory import NURSERY_MODULE
from tools.babyz.nursery_preview import named_frame, posed_3d_toys
from tools.babyz.room_browser import (BOTTLE_INSTRUCTIONS, BRUSH_INSTRUCTIONS, CABINET_INSTRUCTIONS,
                                      DROPPER_INSTRUCTIONS, write_room_page)
from tools.babyz.room_inventory import catalogue, sound_paths

GAME_DIR = os.environ.get("BABYZ_GAME_DIR")
EXE_BASE = 0x400000
# The cabinet's frames in the Clothes Closet's module. MedCab_State1, the doors' frame, has EntireArea's rectangle.
FRAMES = {"CabClosed": (37, 249, 265, 327), "EntireArea": (37, 249, 290, 327), "MedCab_State1": (37, 249, 290, 327)}
# Each toy's LoadInfo ID and flags, which hold the cabinet's category 0x4000, its filmstrip and its resting frame.
TOYS = {"Towel": (10073, 0x4003, "TOWEL_X1", "RestingA"), "Thermometer": (10072, 0x4003, "THERMOMETER_X1", "RestingA"),
        "Medicine Bottle": (10042, 0x4003, "MEDBOTTLE_X1", "RestingCapOn"),
        "Intercom": (10037, 0x4003, "INTERCOM_X1", "OnResting"),
        "Blue Brush": (10010, 0x4003, "BRUS_D1", "RestingA")}
# The Medicine Bottle's module, by RVA.
BOTTLE_CODE = (
    # GetHoldMagic, whole: (300, 300).
    (0x1210, "8b442404b92c0100008bd18908895004c20400"),
    # RunUpdate, whole: ToySprite::RunUpdate, then byte 0x4528 takes byte 0x3dac.
    (0x12a0, "568bf1ff15583400108a865c0200008886d80900005ec3"),
)
BOTTLE_STRINGS = {0x843c: "\\Resource\\Toyz\\Medicine Dropper.toy", 0x8474: "GrabbedCapOff", 0x8484: "GrabbedCapOn",
                  0x8494: "RestingCapOff", 0x84a4: "RestingCapOn", 0x84b4: "DroppedCapOff", 0x84c4: "DroppedCapOn"}
# The Thermometer's update and its test of the baby's head, by RVA (babyz/toys.md#the-thermometer).
THERMOMETER_CODE = (
    # RunUpdate runs ToySprite::RunUpdate first.
    (0x1456, "ff1578340010"),
    # It counts (0x9d8), and while its step (0x9dc) is below the reading (0x9e0) it climbs once the count is 4.
    (0x145c, "8bbed80900004789bed80900008b86dc0900008b96e00900008bcf3bc20f8de401000083f9040f8cdb010000"),
    # Each step pushes its On group and plays sound 0 of its list (slot +0x380).
    (0x1654, "6a6453538d54244c52ff9080030000"),
    # It walks the room's characters, ChrzMatch 8.
    (0x16bb, "a140340010538d4c24286a088b40108d542420515250"),
    # Over the head, step 0 takes step 1 once the count passes 15.
    (0x1814, "756483bed80900000f7e5b"),
    # Step 1 reads GetBabyBiorhythm2(baby, 5) (slot +0x84c) once the count passes 15: divided by 30, plus 4, within 4
    # to 7.
    (0x1883, "83bed80900000f0f8e9f0000008b4424186a058b0ca8518b11ff924c0800008bc8b889888888f7e903d1c1fa048bc2c1e81f"
             "8d44020483f8048986e00900007d0ac786e0090000040000008b8ee0090000b8070000003bc87e068986e0090000"
             "899ed8090000"),
    # Off the head with no reading it starts over.
    (0x18eb, "399ee00900007d3c899ed80900008d86e409000089bedc090000"),
    # Out of the hand it starts over.
    (0x1942, "83c8ff899ed80900008986dc0900008986e0090000"),
    # IsMonitoringTopOfHead: the point of universal ball 11 (slots +0x154, +0x16c), 20 rows up, and the draw
    # rectangles (slot +0x38), compared edges apart.
    (0x19fb, "8b3e6a0b8bceff9754010000508d442414508bceff976c0100008b088b16894c24188bce8b7804ff52388b2883c7ec8b48"
             "04894c241c8bcb8b70088b500c8b0389542424ff503839307d2a3978047d253968087e208b4c241c8b500c3bd17e15"),
)
# The step that each case of RunUpdate's jump table (RVA 0x19c8) pushes, by the RVA of its group's name.
THERMOMETER_STEPS = {0x14ae: (0x851c, "On2"), 0x14f6: (0x8518, "On3"), 0x153e: (0x8514, "On4"),
                     0x1589: (0x8510, "On5"), 0x15d4: (0x850c, "On6"), 0x1619: (0x8508, "On7")}
# The Thermometer's main table (RVA 0x35b4) and what its slots import.
THERMOMETER_SLOTS = {0x28c: "?GetGrabbing@AlpoSprite@@UBEPAV1@XZ",
                     0x380: "?PlaySoundIndex@AlpoSprite@@UBE?AVDxSHandle@@H_NHHH@Z"}
# Each toy's own sound list.
SOUND_LISTS = {
    "Towel": ("SOUNDS_TOWEL_X1", [*(f"toweldrop{n}.wav" for n in range(1, 6)),
                                  *(f"towelwipe{n}.wav" for n in range(1, 7))]),
    "Blue Brush": ("SOUNDS_BRUS_D1", [f"tbrush{n}.wav" for n in range(1, 5)]),
    "Thermometer": ("SOUNDS_THERMOMETER_X1", ["thermbeep.wav"]),
    "Medicine Dropper": ("SOUNDS_DROPPER_X1", [*(f"droppercontact{n}.wav" for n in range(1, 4)), "dropperin1.wav",
                                               "dropperin2.wav", "dropperout1.wav", "dropperout2.wav"]),
}
# The Medicine Bottle's clicks and SetUsed, whole, by RVA (babyz/toys.md#the-medicine-bottle).
BOTTLE_PRESS = (
    # The clicks, in slot +0x0 of the Host part's table (RVA 0x358c): a new press above the bottom 40 rows of a bottle
    # that holds its dropper, with nothing in the hand, makes the dropper in the hand, plays its foley type 5, clears
    # bytes 0x4528 and 0x3dac, calls SetUsed and copies the banner text at field 0x3d8c into BannerAble::s_BEvent.
    (0x12c0, "515355568bf157897424108a86d809000084c00f84db0100008b86b0c4ffff8dbeb0c4ffff8bcfff908c02000085c00f85bf"
             "0100008b0d883400108b410c85c00f85ae0100008b15843400108b420c85c00f859d0100008b87f043000085c00f848f0100"
             "006a00686084001068288300106a0050e84908000083c41485c00f8470010000a1803400108b0080b8f6050000010f855c01"
             "00008a88f705000084c90f854e0100008b178bcfff52388b108b68048b58088b700ca18034001083ee288b0005140600008b"
             "083bca0f8c1f0100003bcb0f8d170100008b40043bc50f8c0c0100003bc60f8d040100008b35843400103b7e0c742c397604"
             "74088bceff153430001085ff897e0c74188b87300100008b168b48048d8439300100008bce50ff52046a0068008400106878"
             "8300106a006a00683c8400106a02ff157c34001083c40c50e8790700008bf083c41485f60f849a0000008b166a006a018bce"
             "ff92c80300008b0d783400108b066a008b118bce52ff90900200008b066aff6a058bceff90840300008b0d743400106a006a"
             "008b09ff15703400108b168bceff921402000050a1743400108b08ff156c3400108b0d683400106aff56ff15643400108b74"
             "2410578bcfc686d809000000c6865c020000008b17ff92540300008bb63c0200008b3d60340010b98f000000f3a58b742410"
             "8bceff155c3400105f5e5d5b59c3"),
    # SetUsed, in slot +0x354 of the main table (RVA 0x35c4): for a toy of type 35, while the filmstrip's current
    # record allows, it copies byte 0x3dac to byte 0x4528, shows RestingCapOn or RestingCapOff, calls slot +0x58 with 1
    # and plays foley type 1, and it gives anything else to AlpoSprite::SetUsed.
    (0x18f0, "568bf1578b7c240c8b86b444000085c00f84a40000008b40188b88900000008b90980000003bca0f8f8d00000085ff0f8485"
             "0000008b176a028bcfff923802000083f82375748a86ac3d00008b8eb444000053556a00888628450000ff157c3300108a86"
             "28450000bba484001084c07505bb948400108bbeb44400008b2d78330010538bcfffd56685c07c106a00538bcfffd5508bcf"
             "ff158c3400108b166a018bceff52588b066aff6a018bceff90840300005d5b5f5ec20400578bceff15203000105f5ec20400"),
)
# What the bottle's clicks and SetUsed take from Babyz.exe, by the address of the import.
BOTTLE_IMPORTS = {
    0x10003020: "?SetUsed@AlpoSprite@@UAEXPAV1@@Z", 0x10003378: "?GetCommentIndex@Filmstrip@@QBEFPBD@Z",
    0x1000337c: "?Reset@Filmstrip@@QAEX_N@Z", 0x1000345c: "?RunClicks@AlpoSprite@@UAEXXZ",
    0x10003460: "?s_BEvent@BannerAble@@2UBanner@@A", 0x10003464: "?MoveAlpoToHere@Oberon@@QAEAAVAlpoSprite@@AAV2@H@Z",
    0x10003468: "?g_Oberon@@3VOberon@@A", 0x1000346c: "?PushTransitionToNeutral@XCursor@@QAEXW4CursorType@@@Z",
    0x10003470: "?JumpCutToCursor@XCursor@@QAEXW4CursorType@@_N@Z", 0x10003474: "?theirCursor@XCursor@@2PAV1@A",
    0x10003478: "?g_CursorSprite@@3PAVCursorSprite@@A", 0x1000347c: "?DLLNew@XDownload@@SAPAV1@W4ELoadType@@PBDH@Z",
    0x10003480: "?g_ShlGlobals@@3PAVCShlGlobals@@A", 0x1000348c: "?PushGroup@Filmstrip@@QAEXF_N@Z",
    0x10003484: "?s_UserStop@AlpoSprite@@2V?$XTSmartPtr@PAVAlpoSprite@@@@A",
    0x10003488: "?s_UserGrab@AlpoSprite@@2V?$XTSmartPtr@PAVAlpoSprite@@@@A",
}
# The tip that both modules' banner texts begin with.
MEDICINE_TIP = "When sick, sit your Babyz in the High Chair to give them Medicine.\t"
# The Medicine Dropper's module, by RVA (babyz/toys.md#the-medicine-dropper).
DROPPER_CODE = (
    # GetSprite builds a Sprite_Dropper of 0x4584 bytes and sets the main table (RVA 0x25f0) and the Host part's
    # (RVA 0x25b8).
    (0x13c7, "6884450000ff15242000108bf083c40485f60f84ac000000c78630010000442a0010c786543b00003c2a00108b0d74220010"
             "8d86784500006a0089088940088940048b156c2200108bce8910ff15b02400108b8630010000c706f0250010c786503b0000"
             "b8250010c786883d0000a82500108b4804c784313001000098250010eb44"),
    # InitToyExtraCode, whole: the ball model Dropper (RVA 0x7308) through slot +0x424 and bytes 0x3981 and 0x3982,
    # then for a new toy type 35, adjective 6 at 0, flavor 13, its draws, friction 40 and medicine 100 (slot +0x23c).
    (0x1120, "568bf16a0068844500008b066808730010ff9024040000b0018886813900008886823900008a44240884c00f841a0100008b"
             "1653576a236a028bceff923c0200008b066a006a068bceff903c0200008b166a0d6a078bceff923c0200008b3dd82400108b"
             "1effd7c1f80299b90b000000f7f98bce83c237526a08ff933c0200008b1effd7c1f80299b90b000000f7f98bce83c237526a"
             "09ff933c0200008b166a286a0a8bceff923c0200008b1effd7c1f80299b90b000000f7f983c25a52518bceff933c0200008b"
             "1effd7c1f80299b90b000000f7f98bce83c25a526a13ff933c0200008b1effd7c1f80299b90b000000f7f98bce83c24b526a"
             "14ff933c0200008b1effd7c1f80299b90b000000f7f98bce83c24b526a1aff933c0200008b1effd7c1f80299b90b000000f7"
             "f98bce83c25a526a0eff933c0200008b166a646a108bceff923c0200005f5b5ec20800"),
    # PlayFoleySound, whole: slot (rand() >> 2) % 3, 3 + (rand() >> 2) % 2 or 5 + (rand() >> 2) % 2 of its list at
    # volume 100 (slot +0x380), or AlpoSprite::PlayFoleySound.
    (0x1270, "8b44240483ec3c83f80756578bf10f87a8000000ff2485441300108b3e6a006a006a646a00ff15d8240010c1f80299b90300"
             "0000f7f98bce528d54241c52ff97800300005f5e83c43cc208008b3e6a006a006a646a00ff15d8240010c1f8022501000080"
             "79054883c8fe4083c0038bce508d44243050ff97800300005f5e83c43cc208008b3e6a006a006a646a00ff15d8240010c1f8"
             "02250100008079054883c8fe4083c0058d4c244050518bceff97800300005f5e83c43cc208008b54244c8bce5250ff152820"
             "00105f5e83c43cc20800"),
    # GetIsSuckleable answers yes.
    (0x14d0, "b001c3"),
)
# PlayFoleySound's case for each foley type from 0 to 7, from its jump table (RVA 0x1344).
DROPPER_FOLEY = [0x128b, 0x128b, 0x132c, 0x132c, 0x128b, 0x12bc, 0x132c, 0x12f4]
# The module's own routines in its main table: GetIsSuckleable, PlayFoleySound and InitToyExtraCode.
DROPPER_SLOTS = {0x350: 0x14d0, 0x384: 0x1270, 0x3e8: 0x1120}
# What the module's calls take from other modules, by the address of the import.
DROPPER_IMPORTS = {0x10002024: "?PetzNew@@YAPAXI@Z", 0x100024b0: "??0Sprite_Dropper@@QAE@XZ",
                   0x10002028: "?PlayFoleySound@AlpoSprite@@UAEXW4EFoleySound@@W4EFlavor@@@Z", 0x100024d8: "rand"}
# The slots of the module's main table (RVA 0x25f0) and its Host table (RVA 0x25b8) that jump to Babyz.exe, with the
# routine each imports and its VA, which Babyz.exe exports and keeps in the same slot of its own table.
DROPPER_IMPORTED = {
    (0x25f0, 0x254): ("?RunClicksDropped@Sprite_Dropper@@UAEXPBD0@Z", 0x6246e6),
    (0x25f0, 0x3f0): ("?RunUpdateTugging@ToySprite3D@@UAEXXZ", 0x67b037),
    (0x25f0, 0x414): ("?AlignToPoints@ToySprite3D@@UAEXABU?$XTPoint@H@@0PBVAlignToyPoints@@@Z", 0x67c778),
    (0x25f0, 0x418): ("?CustomAlignToPointsOrientation@Sprite_Dropper@@UAEXHHHH@Z", 0x624bcd),
    (0x25f0, 0x3f8): ("?FindClosetSpriteToAimAt@Sprite_Dropper@@UAEPAVAlpoSprite@@XZ", 0x624fd5),
    (0x25f0, 0x440): ("?GetHoldPoint@Sprite_Dropper@@UAE?AU?$XTPoint@H@@XZ", 0x624b01),
    (0x25f0, 0x444): ("?SetMedicine@Sprite_Dropper@@UAEX_N@Z", 0x6255dc),
    (0x25f0, 0x448): ("?GetMedicine@Sprite_Dropper@@UAE_NXZ", 0x58b7f0),
    (0x25b8, 0x0): ("?RunClicks@Sprite_Dropper@@UAEXXZ", 0x6246d3),
    (0x25b8, 0x8): ("?RunUpdate@Sprite_Dropper@@UAEXXZ", 0x624646),
}
# Babyz.exe's own tables of Sprite_Dropper, by the module's table they match, with the names it exports them by.
DROPPER_TABLES = {0x25f0: ("??_7Sprite_Dropper@@6BXSound@@@", 0x6d363c),
                  0x25b8: ("??_7Sprite_Dropper@@6BHost@@@", 0x6d3604)}
# Sprite_Dropper's code in Babyz.exe, by VA.
DROPPER_EXE_CODE = (
    # The constructor sets the alignment balls 0 and 4, byte 0x4534, the auxiliary rotation targets 0 for PreTilt,
    # 128 for PreRotation and -64 for PreRoll, and the dose, byte 0x4570, to 1.
    (0x6243ef, "c78028450000000000008b4de8c7812c450000040000008b55e8c68234450000018b45e8c7803c450000000000008b4de8c7"
               "8148450000800000008b55e8c78254450000c0ffffff8b45e8c6807045000001"),
    # RunUpdate, whole: SetAimTarget(0) on fudgers 1 and 2 while field 0x44e0 is 0 and the value at field 0x4460 is
    # below 20.0, then ToySprite3D::RunUpdate and slot +0x3f0.
    (0x624646, "558bec83ec08894df88b45f88b8890090000894dfc837dfc00754e8b55f8dd8210090000dc1d983a6d00dfe0f6c40174386a"
               "00b80100000069c0b80000008b4df88d8c0180c6ffffe8729ee8ff6a00ba0200000069d2b80000008b45f88d8c1080c6ffff"
               "e8569ee8ff8b4df8e8446505008b4df881e9503b00008b55f88b82b0c4ffffff90f00300008be55dc3"),
    # RunClicks, whole: AlpoSprite::RunClicks.
    (0x6246d3, "558bec51894dfc8b4dfce8bdbb01008be55dc3"),
    # RunClicksDropped looks among the sprites of toy type 34. For one whose byte 0x3dac is clear the dropper plays
    # foley type 7, marks itself to be deleted (slot +0x7c), sets the bottle's byte 0x3dac and calls the bottle's
    # SetUsed (slot +0x354) with itself. Otherwise it is let go as a ToySprite3D (VA 0x67af23).
    (0x62478e, "c7459822000000"),
    (0x624971, "8a88ac3d000085c90f85e40000006aff6a078b9550ffffff8b028b8d50ffffffff90840300006a018b8d50ffffff8b118b8d"
               "50ffffffff527cc645f0018b45ec8b4de08b1481c682ac3d0000018b8550ffffff508b4dec8b55e08b048a898544ffffff8b"
               "8d44ffffff8b118b8d44ffffffff9254030000"),
    (0x624a68, "8b550c528b4508508b8d50ffffffe8a8640500"),
    # GetHoldPoint, whole: ball 4 through XBallz::GetBallOffset while field 0x3a00 is below 0, AlpoSprite's otherwise.
    (0x624b01, "558bec83ec18894de88b45e883b8003a0000ff7e1e8d4df0518b4de8e81ed601008b108b40048b4d0889118941048b4508eb"
               "408b55e88b82183700008945ec6a048b4de88b118b4de8ff5238508b45e8057c380000508d4df8518b4dece8610ce6ff8b55"
               "088b45f889028b4dfc894a048b45088be55dc20400"),
    # CustomAlignToPointsOrientation aims at -NormalizeAngle(angle + 64), a fifth of that in YZ and zero roll.
    (0x624bd6, "8b450883c04050e83440edff83c404f7d88945fc8b4dfc5133d269d2b80000008b45f88d8c10d0010000e80099e8ff"),
    (0x624c05, "8b45fc99b905000000f7f950ba0200000069d2b80000008b45f88d8c10d0010000e8da98e8ff"),
    (0x624c2b, "6a00b90100000069c9b80000008b55f88d8c0ad0010000e8be98e8ff"),
    # FindClosetSpriteToAimAt starts both distances at 10,000, keeps the character nearest by
    # GetToyDistFromChrzMouth (slot +0x408) and the nearest sprite of toy type 34, and takes the character only when
    # it is the nearer.
    (0x624ff9, "c745c010270000"),
    (0x625054, "c745f010270000"),
    (0x625136, "8b55dc8b45c48b0c90518b95c8feffff8b028b8dc8feffffff90080400008945d08b4dd03b4dc07d0c8b55d08955c08b45dc"
               "8945d8ebac"),
    (0x6251ce, "6a226a006a02"),
    (0x6253be, "8b55d03b55f07d0c8b45d08945f08b4ddc894dece90fffffff"),
    (0x62547f, "8b4dc03b4df07d0b8b55d48995b8feffffeb098b45bc8985b8feffff"),
    # SetMedicine, whole: the dose, and colour 68 with it and 63 without for balls 0 and 1 (XBallz::SetBallColor).
    (0x6255dc, "558bec83ec10894df08b45f08a4d088888704500008b55f033c08a8270450000f7d81bc083e00583c03f8945fc8b4df08b91"
               "183700008955f88b45fc506a008b4df8e84c3be6ff8b4df08b91183700008955f48b45fc506a018b4df4e8323be6ff8be55d"
               "c20400"),
    # GetMedicine, whole: the dose.
    (0x58b7f0, "558bec51894dfc8b45fc8a80704500008be55dc3"),
)
# The colour and the outline colour of each of the eight balls of the model Dropper in BabyzRez.dll.
DROPPER_BALLS = [(68, 244), (68, 244), (63, 244), (54, 244), (1, 244), (54, 244), (1, 244), (67, 244)]


class MedicineCabinetInputs(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.game = Path(GAME_DIR)
        cls.room = PeFile(cls.game / "Resource/Area/Clothes Closet.env")

    @staticmethod
    def code(module: PeFile, rva: int, size: int) -> bytes:
        offset = module.rva_offset(rva, size)
        return module.data[offset:offset + size]


@unittest.skipUnless(GAME_DIR and (Path(GAME_DIR) / "Babyz.exe").is_file(),
                     "Set BABYZ_GAME_DIR to a Babyz installation with Babyz.exe.")
class InstalledMedicineCabinetTests(MedicineCabinetInputs):
    def test_medicine_cabinet_saves_its_state(self):
        # Twelfth argument of Sprite_Bi_State_Alpo is true for MedCab (saved state).
        code = self.code(self.room, 0x1d81, 50)
        self.assertEqual(code.hex(), "6a01" + "6878f80010" * 4 + "6a0153535353536860f50010"
                         "8bce895c2470895c2458ff15b0540010")
        self.assertEqual(self.code(self.room, 0xf560, 7), b"MedCab\0")

    def test_head_ball_for_brushing(self):
        # Entry 11 of the table that MapFromUBall reads (VA 0x794694), the ball over the top of the baby's head that
        # Sprite_Brus::IsBrushingTopOfHead asks for, is ball 35.
        exe = PeFile(self.game / "Babyz.exe")
        self.assertEqual(struct.unpack("<i", self.code(exe, 0x794694 + 4 * 11 - EXE_BASE, 4)), (35,))

    def test_medicine_dropper(self):
        import pefile
        path = self.game / "Resource/Toyz/Medicine Dropper.toy"
        dropper, base = PeFile(path), 0x10000000
        record, = catalogue(dropper)
        self.assertEqual((record["name"], record["id"], record["flags"]), ("Sprite_Dropper_X1", 10029, 0x1004001))
        frames = decode_legacy_filmstrip(dropper.get("FLH", "DROPPER_X1"), dropper.get("FLM", "DROPPER_X1"))["frames"]
        self.assertEqual([named_frame(frames, "DROPPER_X1", f"InShelf{letter}") for letter in "ABCD"], [0, 1, 2, 3])
        bottle = PeFile(self.game / "Resource/Toyz/Medicine Bottle.toy")
        self.assertEqual(dropper.get("TXT", "BEVENT_DROPPER_X1"), bottle.get("TXT", "BEVENT_MEDBOTTLE_X1"))
        # The sound list's root and the module's own recordings, one for each slot of the list.
        listing = next(r for r in dropper.resources if (r.kind, r.name) == ("TXT", "SOUNDS_DROPPER_X1"))
        root, rows = sound_paths(dropper, listing)
        self.assertEqual(root, "Art\\Sprites\\Toyz\\Dropper_X1\\Sounds")
        self.assertEqual(sorted(r.name for r in dropper.resources if r.kind == "WAV"),
                         sorted(PureWindowsPath(row.strip()).stem.upper() for row in rows))
        # The ball model that InitToyExtraCode loads, with its colours, and its origin ball left out.
        self.assertEqual(self.code(dropper, 0x7308, 8), b"Dropper\0")
        model = lnz_sections(PeFile(self.game / "Resource/BabyzRez.dll").get("LNZ", "DROPPER"))
        self.assertEqual([tuple(int(value) for value in numbers(row)[:2]) for row in model["ballz info"]],
                         DROPPER_BALLS)
        self.assertEqual(model["omissions"][0].split()[0], "7")
        for rva, expected in DROPPER_CODE:
            with self.subTest(rva=hex(rva)):
                self.assertEqual(self.code(dropper, rva, len(expected) // 2).hex(), expected)
        self.assertEqual([value - base for value in struct.unpack("<8I", self.code(dropper, 0x1344, 32))],
                         DROPPER_FOLEY)
        for slot, rva in DROPPER_SLOTS.items():
            self.assertEqual(struct.unpack("<I", self.code(dropper, 0x25f0 + slot, 4))[0] - base, rva, hex(slot))
        imports = {item.address: item.name.decode() for entry in pefile.PE(str(path)).DIRECTORY_ENTRY_IMPORT
                   for item in entry.imports if item.name}
        self.assertEqual({address: imports.get(address) for address in DROPPER_IMPORTS}, DROPPER_IMPORTS)
        # Babyz.exe exports the constructor, its tables and the routines that the module's slots jump to.
        exe_path = self.game / "Babyz.exe"
        image = pefile.PE(str(exe_path), fast_load=True)
        image.parse_data_directories(directories=[pefile.DIRECTORY_ENTRY["IMAGE_DIRECTORY_ENTRY_EXPORT"]])
        exports = {item.name.decode(): EXE_BASE + item.address for item in image.DIRECTORY_ENTRY_EXPORT.symbols
                   if item.name}
        self.assertEqual(exports["??0Sprite_Dropper@@QAE@XZ"], 0x6242d8)
        self.assertEqual({name: exports[name] for name, _ in DROPPER_TABLES.values()}, dict(DROPPER_TABLES.values()))
        exe = PeFile(exe_path)
        for (table, slot), (name, address) in DROPPER_IMPORTED.items():
            with self.subTest(table=hex(table), slot=hex(slot)):
                thunk = struct.unpack("<I", self.code(dropper, table + slot, 4))[0] - base
                jump = self.code(dropper, thunk, 6)
                self.assertEqual(jump[:2].hex(), "ff25")
                self.assertEqual(imports[struct.unpack_from("<I", jump, 2)[0]], name)
                self.assertEqual(exports[name], address)
                own = DROPPER_TABLES[table][1] + slot
                self.assertEqual(struct.unpack("<I", self.code(exe, own - EXE_BASE, 4))[0], address)
        for address, expected in DROPPER_EXE_CODE:
            with self.subTest(address=hex(address)):
                self.assertEqual(self.code(exe, address - EXE_BASE, len(expected) // 2).hex(), expected)


@unittest.skipUnless(GAME_DIR, "Set BABYZ_GAME_DIR to rebuilt Babyz files or an installation.")
@patch("tools.babyz.closet.closet_names", attic_names)
class RebuiltMedicineCabinetTests(MedicineCabinetInputs):
    def test_dropper_has_a_live_model_for_the_grip_and_tip(self):
        colors = indexed_bitmap(PeFile(self.game / NURSERY_MODULE).get("BMP", "NURSERY"))[3]
        for room in ("Clothes Closet", "Kitchen"):
            html = movable_toy_view(self.game, 950, 600, colors, "Medicine Dropper", center=(100, 120),
                                    room=room, hidden=True)
            model = json.loads(unescape(re.search(r'data-dropper-model="([^"]+)"', html)[1]))
            self.assertEqual([(ball["fill"], ball["outlineColor"]) for ball in model["balls"]], DROPPER_BALLS)
            self.assertEqual([i for i, ball in enumerate(model["balls"]) if not ball["shown"]], [7])
            self.assertNotEqual(model["frame"][0][:3], model["frame"][4][:3])

    @unittest.skipUnless(NODE, "Node.js draws the converted Medicine Dropper.")
    def test_live_dropper_matches_full_and_empty_resting_pictures(self):
        colors = indexed_bitmap(PeFile(self.game / NURSERY_MODULE).get("BMP", "NURSERY"))[3]
        html = movable_toy_view(self.game, 950, 600, colors, "Medicine Dropper", center=(100, 120), hidden=True)
        full = json.loads(unescape(re.search(r'data-dropper-model="([^"]+)"', html)[1]))
        empty = {**full, "balls": [{**ball, "fill": 63} if i < 2 else ball for i, ball in enumerate(full["balls"])]}
        for fill, live in zip((68, 63), live_pictures([full, empty]), strict=True):
            pose, = posed_3d_toys(self.game, colors, "Medicine Dropper", (0,), fills={0: fill, 1: fill},
                                   skeleton_frame=0)
            self.assertEqual(tuple(live["bounds"]), pose["bounds"])
            self.assertEqual(live["pixels"], prepared_picture(pose["shapes"]))

    def test_thermometer_reading(self):
        import pefile
        path = self.game / "Resource/Toyz/Thermometer.toy"
        module = PeFile(path)
        for rva, expected in THERMOMETER_CODE:
            self.assertEqual(self.code(module, rva, len(expected) // 2).hex(), expected, f"{rva:#x}")
        base = 0x10000000
        cases = [struct.unpack_from("<I", self.code(module, 0x19c8 + 4 * step, 4))[0] - base for step in range(6)]
        self.assertEqual(cases, list(THERMOMETER_STEPS))
        for case, (name_rva, name) in THERMOMETER_STEPS.items():
            # mov edi, [esi + 0x964], the filmstrip, mov ebp, GetCommentIndex, and push the group's name.
            self.assertEqual(self.code(module, case, 17).hex(),
                             "8bbe640900008b2d74340010" + "68" + struct.pack("<I", base + name_rva).hex(), name)
            self.assertEqual(self.code(module, name_rva, len(name) + 1), name.encode() + b"\0")
        self.assertEqual(self.code(module, 0x8504, 4), b"On1\0")
        pe = pefile.PE(str(path))
        imports = {item.address: item.name.decode() for entry in pe.DIRECTORY_ENTRY_IMPORT for item in entry.imports
                   if item.name}
        for slot, name in THERMOMETER_SLOTS.items():
            thunk = struct.unpack_from("<I", self.code(module, 0x35b4 + slot, 4))[0] - base
            jump = self.code(module, thunk, 6)
            self.assertEqual(jump[:2].hex(), "ff25", f"{slot:#x}")
            self.assertEqual(imports[struct.unpack_from("<I", jump, 2)[0]], name)

    def test_frames_door_regions_buttons_and_catalogue(self):
        closet = CLOSETS["medicine-cabinet"]
        frames = frames_of(self.room, closet.filmstrip)
        self.assertEqual({name: bounds(frames[named_frame(frames, closet.filmstrip, name)]) for name in FRAMES}, FRAMES)
        self.assertEqual(door_closets("Clothes Closet", self.room), [closet.filmstrip])
        # Open, a press in the left or the right seventh of the doors' width, 253 // 7 = 36, shuts them.
        self.assertEqual(door_regions(FRAMES["MedCab_State1"]),
                         (FRAMES["MedCab_State1"], ((37, 249, 73, 327), (254, 249, 290, 327))))
        # The room gives the cabinet's buttons no inset (RVA 0x371a).
        self.assertEqual(self.code(self.room, 0x371a, 16).hex(), "55555555555555555555ff90f4030000")
        buttons = closet_buttons(self.room, ["#000000"] * 256, closet)
        self.assertIn('<g data-closet-button="up" data-hit="126,225,151,254">', buttons)
        self.assertIn('<g data-closet-button="down" data-hit="151,225,178,254">', buttons)
        # Seven modules hold the category 0x4000, listed by falling ID and shown three at a time.
        entries = closet_entries(self.game, closet)
        self.assertEqual((len(entries), scroll_limit(len(entries), closet)), (7, 5))
        self.assertEqual([(entry.path.stem, entry.id) for entry in entries],
                         [("Towel", 10073), ("Thermometer", 10072), ("Rag", 10060), ("Medicine Bottle", 10042),
                          ("Intercom", 10037), ("Rubber Ducky", 10031), ("Blue Brush", 10010)])

    def test_toy_modules(self):
        for name, (ident, flags, filmstrip, resting) in TOYS.items():
            with self.subTest(toy=name):
                toy = PeFile(self.game / "Resource/Toyz" / f"{name}.toy")
                record, = catalogue(toy)
                self.assertEqual((record["id"], record["flags"]), (ident, flags))
                frames = decode_legacy_filmstrip(toy.get("FLH", filmstrip), toy.get("FLM", filmstrip))["frames"]
                self.assertIsNotNone(named_frame(frames, filmstrip, resting))
        for name, (listing, expected) in SOUND_LISTS.items():
            with self.subTest(sounds=name):
                toy = PeFile(self.game / "Resource/Toyz" / f"{name}.toy")
                own = next(r for r in toy.resources if (r.kind, r.name) == ("TXT", listing))
                self.assertEqual([PureWindowsPath(row.strip()).name.lower() for row in sound_paths(toy, own)[1]],
                                 expected)
        bottle = PeFile(self.game / "Resource/Toyz/Medicine Bottle.toy")
        for rva, expected in BOTTLE_CODE:
            with self.subTest(rva=hex(rva)):
                self.assertEqual(self.code(bottle, rva, len(expected) // 2).hex(), expected)
        for rva, expected in BOTTLE_STRINGS.items():
            with self.subTest(rva=hex(rva)):
                self.assertEqual(self.code(bottle, rva, len(expected) + 1), expected.encode("ascii") + b"\0")
        frames = decode_legacy_filmstrip(bottle.get("FLH", "MEDBOTTLE_X1"), bottle.get("FLM", "MEDBOTTLE_X1"))["frames"]
        self.assertEqual(bounds(frames[named_frame(frames, "MEDBOTTLE_X1", "RestingCapOn")]), (275, 278, 310, 359))

    def test_medicine_bottle_makes_the_dropper(self):
        import pefile
        path = self.game / "Resource/Toyz/Medicine Bottle.toy"
        bottle, base = PeFile(path), 0x10000000
        # The constructor sets the main table (RVA 0x35c4) and the Host part's (RVA 0x358c).
        self.assertEqual(self.code(bottle, 0x119a, 16).hex(), "c706c4350010c786503b00008c350010")
        self.assertEqual(struct.unpack("<I", self.code(bottle, 0x358c, 4))[0] - base, 0x12c0)
        self.assertEqual(struct.unpack("<I", self.code(bottle, 0x35c4 + 0x354, 4))[0] - base, 0x18f0)
        for rva, expected in BOTTLE_PRESS:
            with self.subTest(rva=hex(rva)):
                self.assertEqual(self.code(bottle, rva, len(expected) // 2).hex(), expected)
        imports = {item.address: item.name.decode() for entry in pefile.PE(str(path)).DIRECTORY_ENTRY_IMPORT
                   for item in entry.imports if item.name}
        self.assertEqual({address: imports.get(address) for address in BOTTLE_IMPORTS}, BOTTLE_IMPORTS)
        self.assertTrue(bottle.get("TXT", "BEVENT_MEDBOTTLE_X1").startswith(MEDICINE_TIP.encode("ascii")))

    def test_clothes_closet_page(self):
        with TemporaryDirectory() as temp:
            page = Path(temp) / "clothes-closet.html"
            write_room_page(self.game, "Clothes Closet", page)
            html = page.read_text(encoding="utf-8")
        start = html.index('id="medicine-cabinet"')
        cabinet = html[html.rindex("<svg", 0, start):html.index("</svg>", start)]
        # The cabinet starts shut, with its regions, its three slots, its limit and the toys it takes back, the
        # Medicine Dropper among them, whose flags 0x1004001 share the cabinet's category 0x4000.
        for attribute in ('data-door-closet="" data-open="false"', 'data-opening="37,249,290,327"',
                          'data-closing="37,249,73,327;254,249,290,327"',
                          'data-slots="71,255,128,308;128,254,185,307;185,253,242,305"', 'data-columns="1"',
                          'data-limit="5"',
                          'data-keeps="blue-brush,ducky,intercom,medicine-bottle,medicine-dropper,rag,thermometer,towel"',
                          'data-drop="37,249,290,327"'):
            with self.subTest(attribute=attribute):
                self.assertIn(attribute, cabinet)
        self.assertEqual(cabinet.count('data-door-shown="shut"'), 1)
        self.assertEqual(cabinet.count('data-door-shown="open" display="none"'), 2)
        # Its slots give the hand each toy the page carries.
        self.assertLessEqual({"towel", "thermometer", "medicine-bottle", "intercom", "blue-brush"},
                             set(re.findall(r'data-takes="([^"]+)"', cabinet)))
        # The page carries each toy with the groups the hand shows, and the hidden model of the bottle's dropper.
        groups = {"towel": ["RestingA", "GrabbedA", "DroppedA", "Scrubbing"],
                  "blue-brush": ["RestingA", "GrabbedA", "DroppedA", "UsedA"],
                  "intercom": ["OnResting", "OnGrabbed", "OnDropped"],
                  "thermometer": ["RestingA", "Off", "DroppedA", *(f"On{step}" for step in range(1, 8))],
                  "medicine-bottle": ["RestingCapOn", "GrabbedCapOn", "DroppedCapOn", "RestingCapOff",
                                      "GrabbedCapOff", "DroppedCapOff"],
                  "medicine-dropper": ["Full", "Empty"]}
        for kind, expected in groups.items():
            with self.subTest(kind=kind):
                at = html.index(f'data-toy-kind="{kind}"')
                element = html[at:html.index("</svg>", at)]
                self.assertEqual(list(dict.fromkeys(re.findall(r'data-toy-frame="([^"]+)"', element))), expected)
        # The dropper can suckle, holds its dose and medicine 100, and is not saveable.
        at = html.index('data-toy-kind="medicine-dropper"')
        self.assertIn('data-suckle="" data-medicine="100" data-dose="1" data-unsaved=""',
                      html[at:html.index(">", at)])
        sounds = json.loads(re.search(r'id="clothes-closet-toy-audio">(.*?)</script>', html)[1])
        self.assertEqual((sounds["towel"]["own"], sounds["towel"]["wipe"], sounds["blueBrush"]["stroke"]),
                         ([0, 1, 2, 3, 4], [5, 6, 7, 8, 9, 10], [0, 1, 2, 3]))
        self.assertEqual(len(sounds["flavor13"]["pickup"]), 3)
        self.assertEqual(sounds["thermometer"]["beep"], [0])
        # The dropper's contacts, its foley type 5, in, and its type 7, out (Medicine Dropper RVA 0x1270).
        self.assertEqual((sounds["dropper"]["contact"], sounds["dropper"]["in"], sounds["dropper"]["out"]),
                         ([0, 1, 2], [3, 4], [5, 6]))
        for event in ("intercom-pickup", "intercom-drop", "intercom-contact",
                      "towel-scrub", "blue-brush-stroke", "thermometer-pickup", "thermometer-beep",
                      "medicine-bottle-pickup", "medicine-dropper-in", "medicine-dropper-out", "closet-door-open",
                      "closet-door-close"):
            with self.subTest(event=event):
                self.assertIn(f'"babyz-{event}"', html)
        for text in (CABINET_INSTRUCTIONS, BRUSH_INSTRUCTIONS, BOTTLE_INSTRUCTIONS, DROPPER_INSTRUCTIONS):
            self.assertIn(text.strip(), html)


if __name__ == "__main__":
    unittest.main()
