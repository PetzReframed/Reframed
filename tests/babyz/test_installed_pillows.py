"""Compare the White and Blue Pillows with stock Babyz data (babyz/toys.md#the-white-and-blue-pillow).

Set BABYZ_GAME_DIR to rebuilt files or an installation to check the pillow modules, scripts, generated Attic
placements and both window layouts. An installation also checks the original Babyz.exe routines and ball table.
"""
import json
import os
from pathlib import Path
import re
import struct
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

import pefile

from server.petz.assets import PeFile
from server.petz.legacy_filmstrip import decode_legacy_filmstrip
from server.petz.textures import indexed_bitmap
from tests.babyz.room_fixture import attic_names, room_records
from tests.babyz.test_room_toys import toy_attributes
from tools.babyz.closet import CLOSETS, closet_toys
from tools.babyz.entry_animation import entry_animation
from tools.babyz.nursery_browser import filmstrip_group, saved_toy_placements
from tools.babyz.nursery_preview import centering_offset, named_frame
from tools.babyz.pose_preview import entry_pose_view
from tools.babyz.program import script_source
from tools.babyz.room_browser import PILLOW_INSTRUCTIONS, write_room_page
from tools.babyz.room_inventory import catalogue
from tools.babyz.room_preview import ROOMS, room_module, toy_layer

GAME_DIR = os.environ.get("BABYZ_GAME_DIR")
# Babyz.exe, by virtual address.
EXE_CODE = (
    # BabyStateHeld calls GetPillowWeAreDroppedOn through +0x4f0 before choosing state 13 or the ordinary 7.
    # The bottom must reach the horizon. Match uses adjectives 8 and 23 with values 100 and 75.
    (0x53b23e, "ff92f0040000"), (0x53b350, "6a0d"), (0x53b3a1, "6a07"),
    (0x5da1ef, "ff527839460c7d07"), (0x5da2cf, "c78550ffffff64000000"), (0x5da2e3, "c78558ffffff08000000"),
    (0x5da327, "c78540ffffff4b000000"), (0x5da33b, "c78548ffffff17000000"),
    # Both tests choose operator 1, which accepts values equal to or above the threshold.
    (0x5da2d9, "c78554ffffff01000000"), (0x5da331, "c78544ffffff01000000"),
    (0x5edc7b, "ff248dfedd5e00"), (0x5ede02, "bddc5e00"), (0x5edcec, "3b010f9dc2"),
    # Extend the pillow's left and right by 40 and top by 50. The bottom edge is excluded.
    (0x5da405, "83e828"), (0x5da40e, "83c128"), (0x5da417, "83ea32"), (0x5da43b, "7d0c"),
    # Sleep level 100 takes 431, otherwise 20 with a signed random turn. Aim 20 pixels above the center,
    # universal ball 16 or 17, for 25 updates. Press the pillow with SetUsed when the count reaches 10.
    (0x5ca24c, "83b83047000064753e68af010000"), (0x5ca293, "6a14"),
    (0x5ca2b9, "6a206a00"), (0x5ca2cd, "6a006ae0"), (0x5ca33b, "83ea14"),
    (0x5ca353, "0f95c283c210"), (0x5ca3c8, "c7807474000019000000"),
    (0x5ca54a, "83b8647500000a7533"), (0x5ca580, "ff9054030000"),
    # Goal 32 asleep, 18 awake, both at 99. The latter takes plan 22, calls OnPillow1 and enters state 32.
    (0x5ca763, "6a636a20"), (0x5ca8a9, "6a636a12"),
    # InternalInitialize makes the goal resumable and enables both voice reactions. Goal 18's
    # status 0 jumps straight to the plan assignment, preserving all three bytes.
    (0x5aa281, "c6815c01000000"), (0x5aa28b, "c6825d01000001"), (0x5aa295, "c6805e01000001"),
    (0x547851, "837df800740e"), (0x547865, "8b550cc7424416000000"), (0x547874, "c7403405000000"),
    # ReactToVoiceInterpretation keeps priority 99. From 98, AddGoal inserts at equal
    # priority and marks the old goal waiting. OnPillow1 keeps the current action on return.
    (0x599cb7, "8a805d010000"), (0x599cdd, "8a805e010000"), (0x599d74, "837dc4647d0f837dc4627d07"),
    (0x5ab83f, "837de8627c1d"), (0x5ab85a, "3b5408387c02eb1f"), (0x5ab921, "c744023402000000"),
    (0x56f712, "ff92f8070000"), (0x52c5bc, "6a056a00"), (0x52c5c8, "ff92980000006a20"), (0x5cabc0, "6841020000"),
    # When the movement exceeds 10 pixels, choose a sound and an emotion. Give the emotion 56 updates
    # at strength 25 and fail the step. Otherwise at each completed script, end at 50 percent or repeat 577.
    (0x5cad93, "83bd60ffffff0a0f8e5c020000"), (0x5cadd0, "c745e001000000c745dc02000000"),
    (0x5cae02, "c745e012000000c745dc07000000"), (0x5cae12, "c745e00c000000c745dc06000000"),
    (0x434d50, "c7801875000076000000"), (0x434e9b, "c782187500006f000000"),
    (0x434e3e, "c7821875000022000000"), (0x5cae34, "6a006a016a386a196a4b"),
    (0x5cafde, "6a04"), (0x5cb036, "83fa32"), (0x5cb045, "6a03"), (0x5cb060, "6841020000"),
    # Sprite_Pill's constructor makes the pillow caseable, byte 0x3dcd.
    (0x6a5826, "c682cd3d000001"),
    # Sprite_Pill::RunUpdate, the update of the Host part, which lies 0x3b50 into the pillow: AlpoSprite::RunUpdate,
    # then for a pillow nothing grabs (0x44e0) the sort depth 0x43f8 at -40,000. When the filmstrip (0x44b4) has no
    # frame to come, its count at 0x90 not above its read position at 0x98, and something grabs the pillow (slot
    # +0x28c) that is g_CursorSprite (0x7c71a0), or field 0x3a10 is set, it pushes GrabbedA again. Every path ends in
    # UpdateFilmstripAndRect (slot +0x2d4).
    (0x6a586f, "558bec83ec14894dec8b4dece814b8f9ff8b45ec8b8890090000894dfc837dfc00750d8b55ecc782a8080000c063ffff8b45"
               "ec8b88640900008b51188955f88b45f88b4df88b909000000033c03b91980000000f9ec025ff00000085c00f84860000008b"
               "4dec81e9503b00008b55ec8b82b0c4ffffff908c02000085c0746a8b4dec81e9503b00008b55ec8b82b0c4ffffff908c0200"
               "003b05a0717c0074128b4dec8b91c0feffff8955f4837df40074388b45ec8b8864090000894df068184f7b008b4df0e83a57"
               "e0ff0fbfd085d27c186a0068184f7b008b4df0e82457e0ff508b4df0e83f59e0ff8b4dec81e9503b00008b45ec8b90b0c4ff"
               "ffff92d40200008be55dc3"),
    # Sprite_Pill::GetDropTest reads both draw rectangles (slot +0x38) and moves the pillow's top down by a quarter of
    # its height and the toy's by half of its own, each truncated. When those rectangles overlap, edges apart, and the
    # pillow's host (0x43f0) is an Area (__RTDynamicCast from Host to Area), it calls the pillow's SetUsed with no
    # sprite (slot +0x354) and answers 1, and otherwise 0.
    (0x6a5974, "558bec83ec34894dd48b45d48b108b4dd4ff52388b08894df08b50048955f48b4808894df88b500c8955fc8b45088b108b4d"
               "08ff52388b08894de08b50048955e48b4808894de88b500c8955ec8b45fc2b45f49983e20303c2c1f8028b4df403c8894df4"
               "8b45ec2b45e4992bc2d1f88b55e403d08955e48b45f03b45e87d218b4df43b4dec7d198b55f83b55e07e118b45fc3b45e47e"
               "09c745d000000000eb07c745d00100000033c9837dd0000f94c181e1ff00000085c974618b55d48b82f04300008945dc837d"
               "dc00742b8b4dd48b91f04300008955d86a0068d0b877006848b777006a008b45d850e87bf5000083c4148945cceb07c745cc"
               "00000000837dcc0074176a008b4dd48b118b4dd4ff9254030000b801000000eb0233c08be55dc20400"),
    # Sprite_Pill::RemInHostExtraCode: while something grabs the pillow (0x44e0) and the host it leaves is a sprite's
    # (the host's slot +0xc) that is a closet (the sprite's slot +0xc), it resets the filmstrip with 0, pushes TakeOutA
    # and GrabbedA and clears byte 0x3ddc. Every path then runs ToySprite::RemInHostExtraCode.
    (0x6a5a97, "558bec83ec18894df08b45f08b88e0440000894dfc837dfc000f84ee0000008b55088b028b4d08ff500c25ff00000085c074"
               "38837d0800740e8b4d0881e9503b0000894deceb07c745ec000000008b55ec8b028b4decff500c25ff00000085c07409c745"
               "e801000000eb07c745e8000000008b4de881e1ff00000085c90f848a0000006a008b55f08b8ab4440000e8f558e0ff8b45f0"
               "8b88b4440000894df868244f7b008b4df8e83055e0ff0fbfd085d27c186a0068244f7b008b4df8e81a55e0ff508b4df8e835"
               "57e0ff8b45f08b88b4440000894df468304f7b008b4df4e8f854e0ff0fbfd085d27c186a0068304f7b008b4df4e8e254e0ff"
               "508b4df4e8fd56e0ff8b45f0c680dc3d0000008b4d10518b550c528b4508508b4df0e8f145fdff8be55dc20c00"),
    # AlpoSprite::SetUsed, for a sprite whose filmstrip names UsedA: with no frame to come it pushes UsedA and then
    # RestingA, and either way it plays foley type 1, a slow drop, with its own flavor (slot +0x384).
    (0x642f7b, "558bec83ec2c894dd88b45d883b8b4440000000f84d40000006818447a008b4dd88b89b4440000e8cc80e6ff0fbfd085d20f"
               "8cb60000008b45d88b88b44400008b51188955f88b45f88b4df88b909000000033c03b91980000000f9ec025ff00000085c0"
               "74708b4dd88b91b44400008955f46820447a008b4df4e87980e6ff0fbfc085c07c186a006820447a008b4df4e86380e6ff50"
               "8b4df4e87e82e6ff8b4dd88b91b44400008955f06828447a008b4df0e84180e6ff0fbfc085c07c186a006828447a008b4df0"
               "e82b80e6ff508b4df0e84682e6ff6aff6a018b4dd88b118b4dd8ff9284030000e96d010000"),
    # ToySprite::RunClicksDropped runs AlpoSprite's release and goes on to DroppedA and RestingA only while byte 0x3ddc
    # is set and the toy has a filmstrip.
    (0x679dc1, "558bec83ec14894dec8b450c508b4d08518b4dece84a74fcff8b55ec33c08a82dc3d000085c00f84d10000008b4dec83b9b4"
               "44000000"),
    # AlpoSprite::RunClicks lets a toy go over the sprites of its host's list from the last to the first. It skips the
    # toy itself and a sprite whose slot +0x278 answers yes, and asks the others' drop test (slot +0x260). An answer of
    # 1 ends the loop, and an answer of 2 moves the toy inside that sprite (its Host part's slot +0x18) and calls the
    # toy's slot +0x25c before it ends the loop.
    (0x6409cf, "8b45e889854cffffff8b8d4cffffff83e901894df0eb098b55f083ea018955f0837df0000f8c150100008b8518ffffff2d50"
               "3b00008b4df08b55e439048a0f84f60000008b8518ffffff2d503b0000508b4df08b55e48b048a898500ffffff8b8d00ffff"
               "ff8b118b8d00ffffffff927802000025ff00000085c00f85ba0000008b8518ffffff2d503b0000508b4df08b55e48b048a89"
               "85fcfeffff8b8dfcfeffff8b118b8dfcfeffffff92600200008985f8feffff83bdf8feffff01740b83bdf8feffff02740beb"
               "71c745f000000000eb68a1a0717c00508b8d18ffffff81e9503b0000518b55f08b45e48b0c9081c1503b0000898df4feffff"
               "8b95f4feffff8b028b8df4feffffff50188b4df08b55e48b048a508b8d18ffffff81e9503b00008b9518ffffff8b82b0c4ff"
               "ffff905c020000c745f000000000"),
    # After the loop the toy's own release (slot +0x254).
    (0x640c83, "ff9054020000"),
    # Oberon::Run sorts the room's sprites with Host::FixZOrder(false) in every run, which compares two neighbours only
    # where one of them has byte 0x4404 set or their rectangles do not overlap.
    (0x5f32f8, "e8182dffff"),
    (0x5e6131, "8b450825ff00000085c00f85bb0000008b4dd08a91044400008855b08b45b025ff00000085c00f859f0000008b4df08a9104"
               "4400008855ac8b45ac25ff00000085c00f85830000008b4df08b118b4df0ff92c40200008945a48b45d08b108b4dd0ff92c4"
               "0200008945a88b45a88b4da48b103b51087d358b45a88b4da48b50043b510c7d278b45a88b4da48b50083b117e1a8b45a88b"
               "4da48b500c3b51047e0cc78520ffffff00000000eb0ac78520ffffff0100000033c083bd20ffffff000f94c025ff00000085"
               "c07571"),
    # AlpoSprite's constructor sets byte 0x3ddc.
    (0x63f0e8, "c682dc3d000001"),
    # ToySprite::InitToy sorts a toy at depth 0, and SpriteContainer::initialize_container a container at -50,000.
    (0x679118, "c780f843000000000000"),
    (0x664ad5, "c780f8430000b03cffff"),
    # SpriteCloset's constructor runs SpriteContainer's.
    (0x65fd51, "e8d23c0000"),
)
EXE_STRINGS = {0x7b4f18: "GrabbedA", 0x7b4f24: "TakeOutA", 0x7b4f30: "GrabbedA", 0x7a4418: "UsedA", 0x7a4420: "UsedA",
               0x7a4428: "RestingA"}
EXE_EXPORTS = {"??0Sprite_Pill@@QAE@XZ": 0x6a5758, "?RunUpdate@Sprite_Pill@@UAEXXZ": 0x6a586f,
               "?GetDropTest@Sprite_Pill@@UBE?AW4EDrop@@ABVAlpoSprite@@@Z": 0x6a5974,
               "?RemInHostExtraCode@Sprite_Pill@@UAEXAAVHost@@PBD1@Z": 0x6a5a97,
               "?SetUsed@AlpoSprite@@UAEXPAV1@@Z": 0x642f7b, "?RunClicksDropped@ToySprite@@UAEXPBD0@Z": 0x679dc1,
               "?RunClicksDropped@AlpoSprite@@UAEXPBD0@Z": 0x641224,
               "?RemInHostExtraCode@ToySprite@@UAEXAAVHost@@PBD1@Z": 0x67a1a9,
               "?RunClicks@AlpoSprite@@UAEXXZ": 0x64029f, "?Run@Oberon@@QAEXXZ": 0x5f3287,
               "?FixZOrder@Host@@QAEX_N@Z": 0x5e6015, "??0AlpoSprite@@QAE@XZ": 0x63ec5c,
               "?InitToy@ToySprite@@UAEX_NPAVHost@@@Z": 0x6790e7,
               "?initialize_container@SpriteContainer@@UAEXFPBVXLibraryList@@@Z": 0x664a4d}
# The instructions of Babyz.exe that name byte 0x3ddc by its offset: 20 reads and eight writes of a value, of which only
# AlpoSprite's constructor's writes 1.
FLAG_READS = 20
FLAG_WRITES = {0x62dbf5: 0, 0x63f0e8: 1, 0x67146f: 0, 0x68254c: 0, 0x692895: 0, 0x6a5b9d: 0, 0x6a5ed0: 0, 0x6a6cc5: 0}
# The pillow modules, by virtual address at their image base 0x10000000. InitToyExtraCode sets, for a new toy only,
# type 40, adjective 6 at 0, flavor 10 and the size 100 (SetAdjValue, slot +0x23c), and draws adjective 9 from 35, the
# friction from 30 plus (rand() >> 2) % 5, adjective 19 from 75, adjective 23 from 90, adjective 24 from 15 and the
# bounce from 15, each other plus (rand() >> 2) % 11. The Blue Pillow's module differs only in adjective 6, 5.
INIT_CODE = (0x100012d0,
             "8a4424045684c08bf10f84ee0000008b0653576a286a02ff903c0200008b166a006a068bceff923c0200008b066a0a6a078b"
             "ceff903c0200008b166a646a088bceff923c0200008b3da82400108b1effd7c1f80299b90b000000f7f98bce83c223526a09"
             "ff933c0200008b1effd7c1f80299b905000000f7f98bce83c21e526a0aff933c0200008b1effd7c1f80299b90b000000f7f9"
             "8bce83c24b526a13ff933c0200008b1effd7c1f80299b90b000000f7f98bce83c25a526a17ff933c0200008b1effd7c1f802"
             "99b90b000000f7f98bce83c20f526a18ff933c0200008b1effd7c1f80299b90b000000f7f98bce83c20f526a1aff933c0200"
             "005f5b5ec20800")
BLUE_DIFFERENCES = {0x100012f0: (0, 5)}
# The main vtable's drop test, rest, SetUsed and InitToyExtraCode, and the Host part's update, each a jump through an
# import slot but InitToyExtraCode.
MODULE_SLOTS = {0x100025fc: {0x260: 0x10001b22, 0x2dc: 0x10001a68, 0x354: 0x100019b4, 0x3e8: 0x100012d0},
                0x100025c4: {0x8: 0x100018ca}}
MODULE_THUNKS = {0x10001b22: 0x10002238, 0x10001a68: 0x100021bc, 0x100019b4: 0x10002144, 0x100018ca: 0x100020a8}
MODULE_IMPORTS = {0x10002020: "??0Sprite_Pill@@QAE@XZ",
                  0x10002238: "?GetDropTest@Sprite_Pill@@UBE?AW4EDrop@@ABVAlpoSprite@@@Z",
                  0x100021bc: "?RemInHostExtraCode@Sprite_Pill@@UAEXAAVHost@@PBD1@Z",
                  0x10002144: "?SetUsed@AlpoSprite@@UAEXPAV1@@Z", 0x100020a8: "?RunUpdate@Sprite_Pill@@UAEXXZ",
                  0x100024a8: "rand"}
# Each pillow: its kind on the pages, its class and ID, its filmstrip, the frames of UsedA and its resting frame.
PILLOWS = {"White Pillow": ("white-pillow", "Sprite_Pill_W1", 10054, "PILL_W1", 7, (65, 167, 184, 205)),
           "Blue Pillow": ("blue-pillow", "Sprite_Pill_B1", 10053, "PILL_B1", 8, (55, 170, 201, 218))}
GROUPS = {"TakeOutA": 2, "GrabbedA": 16, "DroppedA": 10, "RestingA": 1, "PickUpA": 2}
ADJECTIVES = {2: 40, 7: 10, 8: 100, 21: 50}
SHADES = {"White Pillow": 0, "Blue Pillow": 5}
DRAWS = {9: range(35, 46), 10: range(30, 35), 19: range(75, 86), 23: range(90, 101), 24: range(15, 26),
         26: range(15, 26)}
# The page lines that play flavor 10's cloth sounds for a pillow.
CLOTH_LINES = {"pickup": 'playFoley(toySounds.clothPickup, "pickup")', "drop": 'playFoley(toySounds.cloth, "contact")',
               "contact": 'playFoley(toySounds.cloth, "contact")'}


@unittest.skipUnless(GAME_DIR and (Path(GAME_DIR) / "Babyz.exe").is_file(),
                     "Set BABYZ_GAME_DIR to a Babyz installation with Babyz.exe.")
class InstalledPillowTests(unittest.TestCase):
    def test_pillow_code_of_babyz_exe(self):
        exe = pefile.PE(str(Path(GAME_DIR) / "Babyz.exe"))
        base = exe.OPTIONAL_HEADER.ImageBase
        for address, expected in EXE_CODE:
            self.assertEqual(exe.get_data(address - base, len(expected) // 2).hex(), expected, hex(address))
        for address, text in EXE_STRINGS.items():
            self.assertEqual(exe.get_data(address - base, len(text) + 1), text.encode("ascii") + b"\0", hex(address))
        exports = {symbol.name.decode(): base + symbol.address for symbol in exe.DIRECTORY_ENTRY_EXPORT.symbols
                   if symbol.name}
        self.assertEqual({name: exports.get(name) for name in EXE_EXPORTS}, EXE_EXPORTS)
        # Every instruction that names byte 0x3ddc reads it into a register or writes a value to it.
        text, = [section for section in exe.sections if section.Name.rstrip(b"\0") == b".text"]
        code = text.get_data()[:text.Misc_VirtualSize]
        start = base + text.VirtualAddress
        reads = re.findall(rb"\x8a[\x80-\xbf]\xdc\x3d\x00\x00", code)
        writes = {start + match.start(): match[1][0]
                  for match in re.finditer(rb"\xc6[\x80-\x87]\xdc\x3d\x00\x00(.)", code, re.S)}
        self.assertEqual((len(reads), writes), (FLAG_READS, FLAG_WRITES))
        self.assertEqual(code.count(b"\xdc\x3d\x00\x00"), FLAG_READS + len(FLAG_WRITES))
        self.assertEqual(struct.unpack("<II", exe.get_data(0x794694 + 4 * 16 - base, 8)), (4, 70))


@unittest.skipUnless(GAME_DIR, "Set BABYZ_GAME_DIR to rebuilt Babyz files or an installation.")
class RebuiltPillowTests(unittest.TestCase):
    def test_the_pillows_share_the_house_seating_and_sleeping_actions(self):
        game = Path(GAME_DIR)
        module = PeFile(game / "Resource/BabyzRez.dll")
        commands = script_source(game)
        for house in (False, True):
            with self.subTest(house=house):
                entry = entry_animation(module, commands, 0, 0, pose_variant=0, include_held=True, include_crib=house,
                                        include_couch=house, include_table=house, include_reach=True, include_pillow=True)
                candidate = entry["candidates"][0]
                self.assertTrue(candidate["scripts"]["pillow"])
                self.assertEqual(len(candidate["scripts"]["actions"]["577"]), 6)
                self.assertEqual(len(candidate["scripts"]["actions"]["578"]), 4)
                self.assertLessEqual({"34", "111", "118"}, candidate["vocalActions"].keys())
                for group in ("table-drop-", "landing-", "crib-27-50-", "crib-sleep-tummy-"):
                    self.assertEqual(candidate["heldIds"].count(group + "0"), 1)
                frames = [frame for name, (frame, _) in zip(candidate["heldIds"], candidate["heldFrames"], strict=True)
                          if name.startswith("table-drop-")]
                self.assertEqual(frames, list(range(2301, 2318)))

    @patch("tools.babyz.closet.closet_names", attic_names)
    def test_pillow_modules(self):
        game = Path(GAME_DIR)
        texts = {}
        for name, (_, cls, toy_id, film, used, rect) in PILLOWS.items():
            with self.subTest(toy=name):
                module = pefile.PE(str(game / "Resource/Toyz" / f"{name}.toy"))
                base = module.OPTIONAL_HEADER.ImageBase
                self.assertEqual(base, 0x10000000)
                for table, slots in MODULE_SLOTS.items():
                    for slot, routine in slots.items():
                        self.assertEqual(struct.unpack("<I", module.get_data(table - base + slot, 4))[0], routine,
                                         f"{table:#x}+{slot:#x}")
                for thunk, entry in MODULE_THUNKS.items():
                    self.assertEqual(module.get_data(thunk - base, 6), b"\xff\x25" + struct.pack("<I", entry))
                imports = {item.address: item.name.decode() for entry in module.DIRECTORY_ENTRY_IMPORT
                           for item in entry.imports if item.name}
                self.assertEqual({address: imports.get(address) for address in MODULE_IMPORTS}, MODULE_IMPORTS)
                section, = [section for section in module.sections if section.Name.rstrip(b"\0") == b".text"]
                texts[name] = (section.VirtualAddress, section.get_data()[:section.Misc_VirtualSize])
                # The module's own code never names byte 0x3ddc.
                self.assertNotIn(b"\xdc\x3d\x00\x00", texts[name][1])
                toy = PeFile(game / "Resource/Toyz" / f"{name}.toy")
                # Its LoadInfo flags hold the Attic closet's category, 0x40000.
                record, = catalogue(toy)
                self.assertEqual((record["name"], record["id"], record["flags"]), (cls, toy_id, 0x40003))
                self.assertEqual(record["flags"] & CLOSETS["attic-closet"].category, 0x40000)
                frames = decode_legacy_filmstrip(toy.get("FLH", film), toy.get("FLM", film))["frames"]
                counts = {**GROUPS, "UsedA": used, "UsedB": used + 1}
                self.assertEqual({group: len(filmstrip_group(frames, named_frame(frames, film, group)))
                                  for group in counts}, counts)
                rest = frames[named_frame(frames, film, "RestingA")]
                self.assertEqual((rest["left"], rest["top"], rest["right"], rest["bottom"]), rect)
        white = pefile.PE(str(game / "Resource/Toyz/White Pillow.toy"))
        address, expected = INIT_CODE
        self.assertEqual(white.get_data(address - 0x10000000, len(expected) // 2).hex(), expected)
        # The two modules' code is the same but for adjective 6.
        (rva, white_code), (blue_rva, blue_code) = texts["White Pillow"], texts["Blue Pillow"]
        self.assertEqual((rva, len(white_code)), (blue_rva, len(blue_code)))
        self.assertEqual({0x10000000 + rva + offset: (a, b) for offset, (a, b) in enumerate(zip(white_code, blue_code))
                          if a != b}, BLUE_DIFFERENCES)
        # The Attic's closet holds both, before the picture frames the pages carry from it.
        self.assertEqual(closet_toys(game, "Attic", room_module(game, "Attic"))[:2], ["White Pillow", "Blue Pillow"])

    @patch("tools.babyz.closet.closet_names", attic_names)
    def test_attic_pages_carry_the_pillows(self):
        game = Path(GAME_DIR)
        points = dict(ROOMS["Attic"].larger)
        # Both layouts use the same baby and pillow actions.
        colors = indexed_bitmap(room_module(game, "Attic").get("BMP", ROOMS["Attic"].backdrop))[3]
        pose = entry_pose_view(game, colors, 0, 0, 0, room_pose=True, interactive=True, reach=True,
                               live=True, pillow=True)
        pages = {}
        with TemporaryDirectory() as temp:
            for layout in ("larger", "smaller"):
                page = Path(temp) / f"attic-{layout}.html"
                # Check the house parts without embedding and encoding the full pose library twice.
                rooms = []
                write_room_page(game, "Attic", page, smaller_layout=layout == "smaller", pose_view=pose, house=rooms)
                room, = rooms
                self.assertIn('"data-pillow-ball":4', room.pose_view)
                parts = room.parts
                pages[layout] = "\n".join((parts.instructions, parts.scene, parts.data, parts.lines))
        for layout, html in pages.items():
            for name, (kind, _, _, film, used, _) in PILLOWS.items():
                with self.subTest(layout=layout, toy=name):
                    start = html.index(f'id="attic-{kind}"')
                    element = html[start:html.index("</svg>", start)]
                    self.assertIn(f'data-toy-kind="{kind}" tabindex="0" role="button" aria-label="{name}" '
                                  'aria-pressed="false" data-room="Attic" data-toy-size="100" ', element)
                    self.assertEqual(re.findall(r'data-toy-frame="([^"]+)"', element),
                                     ["RestingA", *["GrabbedA"] * 16, *["DroppedA"] * 10, *["TakeOutA"] * 2,
                                      *["UsedA"] * used])
                    hidden = 'display="none"' in html[html.rindex("<svg", 0, start):start]
                    # The larger layout's first fill places both, and the smaller one's places neither, so there each
                    # is the hidden model of the closet's copies.
                    self.assertEqual(hidden, layout == "smaller")
                    if not hidden:
                        toy = PeFile(game / "Resource/Toyz" / f"{name}.toy")
                        frames = decode_legacy_filmstrip(toy.get("FLH", film), toy.get("FLM", film))["frames"]
                        dx, dy = centering_offset(frames[named_frame(frames, film, "RestingA")], points[name])
                        self.assertIn(f'transform="translate({dx} {dy})"', element)
                    self.assertRegex(html, f'data-closet-item="{kind}"[^>]*data-takes="{kind}"')
                    for event, call in CLOTH_LINES.items():
                        self.assertIn(f'toyScene.addEventListener("babyz-{kind}-{event}", () => {call});', html)
            with self.subTest(layout=layout):
                self.assertRegex(html, r' data-keeps="[^"]*\bblue-pillow,[^"]*\bwhite-pillow\b')
                sounds = json.loads(re.search(r'id="attic-toy-audio">(.*?)</script>', html)[1])
                self.assertEqual({bank: len(sounds[bank]["clips"]) for bank in ("cloth", "clothPickup")},
                                 {"cloth": 7, "clothPickup": 4})
                self.assertEqual((sounds["cloth"]["contact"], sounds["clothPickup"]["pickup"]),
                                 (list(range(7)), list(range(4))))
                self.assertIn("Drag the white pillow, the blue pillow, ", html)
                self.assertIn(PILLOW_INSTRUCTIONS.strip(), html)
                self.assertIn("Lower the baby close to the floor over a pillow", html)
                carry = ("Press the brown rag doll, the blue pillow, the stuffed man or the white pillow "
                         "and drag to carry it.")
                self.assertEqual(carry in html, layout == "larger")
                # A smaller house needs a hidden model and the same squeaks to restore a moved toy.
                self.assertEqual(html.count('id="attic-stuffed-man"'), 1)
                start = html.index('id="attic-stuffed-man"')
                view, man = toy_attributes(html[html.rindex("<svg", 0, start):html.index(">", start) + 1])
                self.assertEqual(view.get("display"), "none" if layout == "smaller" else None)
                self.assertEqual("data-larger-only" in man, layout == "smaller")
                bank = sounds["stuffedMan"]
                self.assertEqual((bank["squeak"], len(bank["clips"])), ([0, 1], 2))
        # Host::FixZOrder puts Stuffed Man between the pillows by the bottom of each rectangle.
        larger = pages["larger"]
        start = larger.index('id="attic-stuffed-man"')
        self.assertLess(larger.index('id="attic-blue-pillow"'), start)
        self.assertLess(start, larger.index('id="attic-white-pillow"'))
        toy = larger[start:larger.index("</svg>", start)]
        _, man = toy_attributes(larger[larger.rindex("<svg", 0, start):larger.index(">", start) + 1])
        self.assertEqual(man["data-room"], "Attic")
        self.assertEqual(man["transform"], "translate(663 517)")
        self.assertEqual(re.findall(r'data-toy-frame="([^"]+)"', toy),
                         ["RestingA", "GrabbedA", *["DroppedA"] * 9, *["UsedA"] * 16])

    def test_saved_attic_keeps_the_pillows_where_the_first_fill_puts_them(self):
        game = Path(GAME_DIR)
        data = room_records("Attic")
        records = saved_toy_placements(data, PILLOWS, "Attic")
        self.assertEqual(set(records), set(PILLOWS))
        points = dict(ROOMS["Attic"].larger)
        for name, (_, _, _, _, _, (left, top, right, bottom)) in PILLOWS.items():
            with self.subTest(toy=name):
                # The resting frame centred on the larger layout's first-fill point, with the adjectives of
                # InitToyExtraCode.
                dx, dy = centering_offset({"left": left, "top": top, "right": right, "bottom": bottom}, points[name])
                record, = records[name]
                self.assertEqual(record.rect, (left + dx, top + dy, right + dx, bottom + dy))
                layer = toy_layer(game, [], name, points[name], 1024, 768, saved_rect=record.rect)
                self.assertEqual(layer["rect"], record.rect)
                adjectives = struct.unpack_from("<39i", data, record.record * 736 + 0x220)
                self.assertEqual((record.size, record.friction, record.gravity, record.elasticity),
                                 tuple(adjectives[index] for index in (8, 10, 21, 26)))
                self.assertEqual({number: adjectives[number] for number in (*ADJECTIVES, 6)},
                                 {**ADJECTIVES, 6: SHADES[name]})
                for number, values in DRAWS.items():
                    self.assertIn(adjectives[number], values, number)


if __name__ == "__main__":
    unittest.main()
