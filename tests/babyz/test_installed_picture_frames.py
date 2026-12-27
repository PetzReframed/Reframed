"""Compare the Yellow, Red and Blue Picture Frames with the rebuilt modules or a Babyz installation
(babyz/toys.md#the-yellow-red-and-blue-picture-frame).

Run `python -m unittest tests.babyz.test_installed_picture_frames` with `BABYZ_GAME_DIR` set. Only the camera placement
and executable code comparisons need Babyz.exe. The rebuilt modules supply the poses, pictures, hook sounds, room
regions and both layouts of the Attic.
"""
import base64
import json
import os
from pathlib import Path, PureWindowsPath
import re
import struct
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch
import zlib

import pefile

from server.petz.assets import PeFile
from server.petz.legacy_filmstrip import decode_legacy_filmstrip
from server.petz.textures import indexed_bitmap
from tests.babyz.room_fixture import attic_names, room_records
from tests.babyz.test_room_toys import toy_attributes
from tools.babyz.closet import CLOSETS, closet_toys
from tools.babyz.nursery_browser import filmstrip_group, frame_hook_audio, movable_toy_view, saved_toy_placements
from tools.babyz.nursery_picture import frame_photo
from tools.babyz.nursery_preview import named_frame
from tools.babyz.room_browser import write_room_page
from tools.babyz.room_inventory import catalogue, coff_symbols, sound_paths
from tools.babyz.room_preview import ROOMS, room_module

GAME_DIR = os.environ.get("BABYZ_GAME_DIR")
# Babyz.exe, by virtual address.
EXE_CODE = (
    # Sprite_Pict's constructor makes the frame caseable, byte 0x3dcd, and not physical, byte 0x3ddf at 0.
    (0x6a2911, "c682cd3d000001"),
    (0x6a2928, "c681df3d000000"),
    # Sprite_Pict::InitToyExtraCode reads "%s %d's Physical" into byte 0x3ddf. A frame that is not physical pushes
    # HangingA, sorts at the depth -40,000 (field 0x43f8) and sets byte 0x4404. Then it reads "%s %d's PictFile" into
    # field 0x4538 and loads that picture (slot +0x3f0).
    (0x6a2c71, "558bec81ec10010000898df0feffff8b85f0feffff668b88103e000066898dfcfeffff0fbf95fcfeffff528b85f0feffff0512"
               "3e0000506870d06e008d8d00ffffff51ff15e0836c0083c4106a006a036a018b95f0feffff81c2df3d0000528d8500ffffff50"
               "b990167c00e89670e2ff8b8df0feffff33d28a91df3d000085d275648b85f0feffff8b88b4440000898df8feffff68dc467b00"
               "8b8df8feffffe85e83e0ff0fbfd085d27c1e6a0068dc467b008b8df8feffffe84583e0ff508b8df8feffffe85d85e0ff8b85f0"
               "feffffc780f8430000c063ffff8b8df0feffffc68104440000018b95f0feffff668b82103e0000668985f4feffff0fbf8df4fe"
               "ffff518b95f0feffff81c2123e0000526884d06e008d8500ffffff50ff15e0836c0083c4106a0068040100008b8df0feffff81"
               "c138450000518d9500ffffff52b990167c00e85a72e2ff6a008b85f0feffff0538450000508b8df0feffff8b118b8df0feffff"
               "ff92f00300008be55dc20800"),
    # Its destructor keeps byte 0x3ddf under "%s %d's Physical" when byte 0x2d of the shell's globals, g_ShlGlobals at
    # 0x7c4858, is set.
    (0x6a2b8e, "8b0d58487c0033d28a512d85d274686a036a018b85e8fdffff05df3d0000508d8df4fdffff51b990167c00e8796ee2ff"),
    # Sprite_Pict::RunClicksDropped takes the draw rectangle with its bottom 7 lower. It goes over the sprites of the
    # list at 0x7c7420 but the frame itself, the hand (0x7c71a0) and a sprite whose adjective 0 (slot +0x238) is 4 or 5,
    # and one whose rectangle overlaps that one, edges apart, keeps the frame off the wall.
    (0x6a2eab, "8b55f083c2078955f0"),
    (0x6a2ed4, "8b0d20747c00894dac6a006a008b9554ffffff528d45d4508b4dac51e84b32e6ff83c4148945c0c645fc008d4db0e8f929d6ff"
               "c745e000000000eb098b55e083c2018955e08b45d88945a88b4de03b4da80f8d0b0100008b55e08b45d48b0c903b8d5cffffff"
               "0f84f10000008b55e08b45d48b0c903b0da0717c000f84dc0000006a008b55e08b45d48b0c90898d50ffffff8b9550ffffff8b"
               "028b8d50ffffffff903802000083f8040f84ae0000006a008b4de08b55d48b048a89854cffffff8b8d4cffffff8b118b8d4cff"
               "ffffff923802000083f8050f84800000008b45e08b4dd48b1481899548ffffff8b8548ffffff8b108b8d48ffffffff52388945"
               "a48b45a48b083b4dec7d2d8b55a48b42043b45f07d228b4da48b51083b55e47e178b45a48b480c3b4de87e0cc78544ffffff00"
               "000000eb0ac78544ffffff0100000033d283bd44ffffff000f94c281e2ff00000085d27406c645d001eb05e9dafeffff8b45d0"
               "25ff00000085c00f8573010000"),
    # A frame let go faster than 1.0 (field 0x4460, the double at 0x6caee8) stays off the wall too.
    (0x6a3046, "8b8d5cffffffdd8160440000dc1de8ae6c00dfe0f6c4410f8456010000"),
    # Otherwise it asks its host, an Area, for region 3 (slot +0x54). The rectangle must lie inside the region's bounds
    # (at +0x1c) and the region's rectangles must cover it, their intersections with it adding up to its area.
    (0x6a30b3, "6a038b8d40ffffff898d3cffffff8b953cffffff8b028b8d3cffffffff5054898574ffffff8d4de4518b8d74ffffff83c11ce8"
               "e65bf8ff25ff00000085c00f84ac000000c74580000000008b55f02b55e88b45ec2b45e40fafc2894584c7459800000000eb09"
               "8b4d9883c101894d988b9574ffffff8b420489857cffffff8b4d983b8d7cffffff7d678b5598c1e2048b8574ffffff8b0803ca"
               "518d55e4528d4d88e877bae2ff898578ffffff8b8578ffffff8b8d78ffffff8b500c2b51048b8578ffffff8b8d78ffffff8b40"
               "082b010fafc28b4d8003c8894d808b55803b55847c09c68570ffffff01eb0ce976ffffffc68570ffffff008b8570ffffff25ff"
               "00000085c0753b"),
    # Off the wall the frame becomes physical (slot +0x200), sorts at the depth 0 and takes ToySprite's release with
    # its caller's groups, DroppedA and RestingA.
    (0x6a31b9, "6a018b8d5cffffff8b118b8d5cffffffff92000200008b855cffffffc780f8430000000000008b4d0c518b5508528b8d5cffff"
               "ffe8cf6bfdffeb60"),
    # On the wall it stays not physical, sorts at -40,000, sets byte 0x4404, plays foley type 5 (slot +0x384) and takes
    # ToySprite's release with MountedA and HangingA.
    (0x6a31f4, "6a008b855cffffff8b108b8d5cffffffff92000200008b855cffffffc780f8430000c063ffff8b8d5cffffffc6810444000001"
               "6aff6a058b955cffffff8b028b8d5cffffffff908403000068e8467b0068f4467b008b8d5cffffffe86d6bfdff"),
    # Area::GetAdjRegion answers the region of that number in the array at field 0x79c, 0x2c bytes each.
    (0x414850, "558bec51894dfc8b45086bc02c8b4dfc8b919c07000003c28be55dc20400"),
    # Sprite_Pict::FixRects takes the inset from the bounds of the filmstrip's frame nine places on.
    (0x6a340d, "0fbf55fc83c209528d45bc508b8d70ffffff8b89b4440000e8cd79e0ff"),
    # Sprite_Pict::LoadPicture, for a frame without a picture, loads Picture2.bmp for variant 1 (field 0x488c),
    # Picture3.bmp for 2 and Picture.bmp for any other.
    (0x6a3791, "8b888c480000898d70feffff83bd70feffff01740b83bd70feffff02741feb3a68fa0000006800477b008b8d80feffff81c13c"
               "460000e80c93e0ffeb3868fa000000681c477b008b8d80feffff81c13c460000e8ef92e0ffeb1b68fa0000006838477b008b8d"
               "80feffff81c13c460000e8d292e0ff"),
    # Sprite_Pict::RemInHostExtraCode gives ToySprite::RemInHostExtraCode GrabbedA for the hand and RestingA for a rest
    # when the frame is physical (slot +0x1fc), and MountedA and HangingA when it is not.
    (0x6a3852, "558bec83ec0c894dfc8b45fc8b108b4dfcff92fc01000025ff00000085c07409c745f854477b00eb07c745f860477b008b45fc"
               "8b108b4dfcff92fc01000025ff00000085c07409c745f46c477b00eb07c745f478477b008b45f8508b4df4518b5508528b4dfc"
               "e8ec68fdff8be55dc20c00"),
    # AlpoSprite::RunClicks passes a new right press, shell byte 0x5ec set and 0x5ed clear, to slot +0x24c, for a frame
    # Sprite_Pict::RunClicksClicked, which opens the picture chooser.
    (0x64053f, "a158487c0033c98a88ec05000085c974308b1558487c0033c08a82ed05000085c0751e8b8d18ffffff81e9503b00008b9518"
               "ffffff8b82b0c4ffffff904c020000"),
    # DoLoadPictureDialog starts in BabyPix when the previous folder is empty.
    # Only a successful selection calls this frame's LoadPicture slot (+0x3f0).
    (0x5224cb, "8b0d58487c0083c138516848d678008d9570fdffff52ff15e0836c0083c40c"),
    (0x52265f, "85d274658d853cfbffff50684c627c00"),
    (0x5226ab, "6a018d8d3cfbffff518b9508fbffff8b028b8d08fbffffff90f0030000"),
    # AlpoSprite::PlayFoleySound takes the flavor less 8 through the byte table at 0x643f2a to the routines at 0x643f16,
    # and flavors 11, 12 and 23 then take the foley type through the table at 0x643f62. A pickup plays global slot 45 +
    # (rand() >> 2) % 3, and a slow drop and a contact slot 32 + (rand() >> 2) % 3.
    (0x643808, "8b450c8985a0fdffff8b8da0fdffff83e908898da0fdffff83bda0fdffff0f0f87d40400008b85a0fdffff33d28a902a3f6400"
               "ff2495163f6400"),
    (0x643a99, "8b4508898594fdffff83bd94fdffff040f87190100008b8d94fdffffff248d623f6400"),
    (0x643abc, "6a008b95a4fdffff83c20852ff152c846c00c1f80299b903000000f7f983c22d528d9524ffffff52b920847c00e811efeaffe9"
               "d5000000"),
    (0x643af3, "6a008b85a4fdffff83c00850ff152c846c00c1f80299b903000000f7f983c220528d9510ffffff52b920847c00e8daeeeaffe9"
               "9e000000"),
    (0x643b96, "6a008b95a4fdffff83c20852ff152c846c00c1f80299b903000000f7f983c220528d95d4feffff52b920847c00e837eeeaffe9"
               "43030000"),
)
EXE_STRINGS = {0x78d604: "Select a Picture", 0x78d618: "Picture files (*.BMP)", 0x78d648: r"%s\BabyPix\.",
               0x7b46dc: "HangingA", 0x7b46e8: "HangingA", 0x7b46f4: "MountedA",
               0x7b4700: "\\Art\\AutoBuild\\Picture2.bmp", 0x7b471c: "\\Art\\AutoBuild\\Picture3.bmp",
               0x7b4738: "\\Art\\AutoBuild\\Picture.bmp", 0x7b4754: "RestingA", 0x7b4760: "HangingA",
               0x7b476c: "GrabbedA", 0x7b4778: "MountedA", 0x6ed070: "%s %d's Physical", 0x6ed084: "%s %d's PictFile"}
EXE_EXPORTS = {"??0Sprite_Pict@@QAE@XZ": 0x6a2818, "??1Sprite_Pict@@UAE@XZ": 0x6a2993,
               "?DoLoadPictureDialog@@YAXV?$XTSmartPtr@PAVSprite_Pict@@@@@Z": 0x522319,
               "?InitToyExtraCode@Sprite_Pict@@UAEX_NPAVHost@@@Z": 0x6a2c71,
               "?RunClicksClicked@Sprite_Pict@@UAEXXZ": 0x6a2de2,
               "?RunClicksDropped@Sprite_Pict@@UAEXPBD0@Z": 0x6a2e12, "?FixRects@Sprite_Pict@@UAEX_N@Z": 0x6a32da,
               "?LoadPicture@Sprite_Pict@@UAEXPBD_N@Z": 0x6a34f1,
               "?RemInHostExtraCode@Sprite_Pict@@UAEXAAVHost@@PBD1@Z": 0x6a3852,
               "?DrawPictureTo@Sprite_Pict@@UAEXAAVXAbstractDraw@@ABU?$XTRect@HJ@@@Z": 0x6a38c3,
               "?Draw@Sprite_Pict@@UAEXPAU?$XTRect@HJ@@0PAVXDrawPort@@W4EStackDraw@@@Z": 0x6a3cfa,
               "?GetAdjRegion@Area@@UBEABVXRegion@@W4EAreaAdj@@@Z": 0x414850,
               "?PlayFoleySound@AlpoSprite@@UAEXW4EFoleySound@@W4EFlavor@@@Z": 0x643791,
               "?RunClicksGrabbed@ToySprite@@UAEXPBD@Z": 0x679cce, "?RunClicksDropped@ToySprite@@UAEXPBD0@Z": 0x679dc1,
               "?RemInHostExtraCode@ToySprite@@UAEXAAVHost@@PBD1@Z": 0x67a1a9,
               "?GetHoldMagic@AlpoSprite@@UBE?AU?$XTPoint@H@@XZ": 0x410690}
# Flavors 8 to 23 to the routines of AlpoSprite::PlayFoleySound, and of flavors 11, 12 and 23 the foley types 0 to 4.
FLAVOR_INDEX = [0, 4, 1, 2, 2, 3, 4, 4, 4, 1, 4, 1, 4, 1, 4, 2]
FLAVOR_ROUTINES = (0x643842, 0x643967, 0x643a99, 0x643bcd, 0x643d01)
WOOD_TYPES = (0x643abc, 0x643af3, 0x643b2a, 0x643b5e, 0x643b96)
# The frame modules, by virtual address at their image base 0x10000000. InitToyExtraCode sets the picture variant,
# field 0x488c, and for a new toy only type 38, adjective 6, flavor 12 and the size 100 (SetAdjValue, slot +0x23c), and
# draws adjective 9 from 80 plus (rand() >> 2) % 11, the friction from 28 plus (rand() >> 2) % 5 and the bounce from 15
# plus (rand() >> 2) % 11. Then it runs Sprite_Pict::InitToyExtraCode.
INIT_CODE = (0x10001120,
             "538b5c2408568bf184dbc7868c480000000000000f84970000008b0655576a266a02ff903c0200008b166a046a068bceff923c02"
             "00008b066a0c6a078bceff903c0200008b166a646a088bceff923c0200008b3d982400108b2effd7c1f80299b90b000000f7f98b"
             "ce83c250526a09ff953c0200008b2effd7c1f80299b905000000f7f98bce83c21c526a0aff953c0200008b2effd7c1f80299b90b"
             "000000f7f98bce83c20f526a1aff953c0200005f5d8b5424108bce5253ff15282000105e5bc20800")
# PlayFoleySound plays slot (rand() >> 2) % 3 of the module's own list for foley type 5 only, and passes every other
# type to AlpoSprite::PlayFoleySound.
FOLEY_CODE = (0x100011f0,
              "8b44240483ec1483f805568bf174158b4c242051508bceff152c2000105e83c414c20800578b3e6a006a006a646a00ff15982400"
              "10c1f80299b903000000f7f98bce528d54241c52ff97800300005f5e83c414c20800")
# The main vtable's clicks, grab, release, inset, rest, hold anchor, foley, physics and InitToyExtraCode, and the Host
# part's clicks and update, each a jump through an import slot but the foley and InitToyExtraCode.
MODULE_SLOTS = {0x100025b0: {0x24c: 0x10001970, 0x250: 0x1000196a, 0x254: 0x10001964, 0x268: 0x10001946,
                             0x2dc: 0x10001898, 0x2e8: 0x10001886, 0x384: 0x100011f0, 0x398: 0x10001784,
                             0x3e8: 0x10001120},
                0x10002578: {0x0: 0x100016ee, 0x8: 0x100016e2}}
MODULE_THUNKS = {0x10001970: 0x10002220, 0x1000196a: 0x1000221c, 0x10001964: 0x10002218, 0x10001946: 0x10002204,
                 0x10001898: 0x10002190, 0x10001886: 0x10002184, 0x10001784: 0x100020d8, 0x100016ee: 0x10002074,
                 0x100016e2: 0x1000206c}
MODULE_IMPORTS = {0x10002220: "?RunClicksClicked@Sprite_Pict@@UAEXXZ",
                  0x1000221c: "?RunClicksGrabbed@ToySprite@@UAEXPBD@Z",
                  0x10002218: "?RunClicksDropped@Sprite_Pict@@UAEXPBD0@Z",
                  0x10002204: "?FixRects@Sprite_Pict@@UAEX_N@Z",
                  0x10002190: "?RemInHostExtraCode@Sprite_Pict@@UAEXAAVHost@@PBD1@Z",
                  0x10002184: "?GetHoldMagic@AlpoSprite@@UBE?AU?$XTPoint@H@@XZ",
                  0x100020d8: "?DoPhysics@AlpoSprite@@UAEXXZ", 0x10002074: "?RunClicks@AlpoSprite@@UAEXXZ",
                  0x1000206c: "?RunUpdate@ToySprite@@UAEXXZ",
                  0x10002028: "?InitToyExtraCode@Sprite_Pict@@UAEX_NPAVHost@@@Z",
                  0x1000202c: "?PlayFoleySound@AlpoSprite@@UAEXW4EFoleySound@@W4EFlavor@@@Z", 0x10002498: "rand"}
# Each frame: its kind on the pages, its class and ID, its filmstrip, its stock picture, the picture variant and
# adjective 6 its module sets (module VA 0x10001130, 0x1000114b) and its resting frame.
FRAMES = {"Yellow Picture Frame": ("yellow-picture-frame", "Sprite_Pict_Y1", 10052, "PICT_Y1", "PICTURE", 0, 4,
                                   (67, 80, 192, 171)),
          "Red Picture Frame": ("red-picture-frame", "Sprite_Pict_R1", 10051, "PICT_R1", "PICTURE2", 1, 2,
                                (63, 76, 194, 175)),
          "Blue Picture Frame": ("blue-picture-frame", "Sprite_Pict_B1", 10050, "PICT_B1", "PICTURE3", 2, 5,
                                 (68, 81, 190, 171))}
GROUPS = {"GrabbedA": 1, "DroppedA": 1, "RestingA": 1, "MountedA": 5, "HangingA": 1, "GrabbedB": 1, "DroppedB": 1,
          "RestingB": 1, "MountedB": 5, "HangingB": 1}
# The Attic's own SetAdjRegion appends (35, 467)-(970, 728) to region 11 (+0x1e4) with XRegion::RealAppend, and no
# other region.
ATTIC_REGIONS = (0x10001600,
                 "83ec108b899c0700008d4424005081c1e4010000c744240423000000c7442408d3010000c744240cca030000c7442410d802"
                 "0000ff158431001083c410c3")
REAL_APPEND = 0x10003184
# The page lines that play flavor 12's wooden sounds for a frame.
WOOD_LINES = {"pickup": 'playFoley(toySounds.woodPickup, "pickup")', "drop": 'playFoley(toySounds.wood, "contact")',
              "contact": 'playFoley(toySounds.wood, "contact")'}


def png_rgba(source: str) -> tuple[int, int, bytes]:
    """The size and the RGBA rows of a page's PNG data URL, whose rows have no filter (server/petz/ui_assets.py)."""
    png = base64.b64decode(source.removeprefix("data:image/png;base64,"))
    width, height = struct.unpack(">II", png[16:24])
    data, at = b"", 8
    while at < len(png):
        length, = struct.unpack(">I", png[at:at + 4])
        if png[at + 4:at + 8] == b"IDAT":
            data += png[at + 8:at + 8 + length]
        at += 12 + length
    rows = zlib.decompress(data)
    stride = 1 + 4 * width
    return width, height, b"".join(rows[y * stride + 1:(y + 1) * stride] for y in range(height))


@unittest.skipUnless(GAME_DIR and (Path(GAME_DIR) / "Babyz.exe").is_file(),
                     "Set BABYZ_GAME_DIR to a Babyz installation with Babyz.exe.")
class InstalledPictureFrameTests(unittest.TestCase):
    def test_picture_frame_code_of_babyz_exe(self):
        exe = pefile.PE(str(Path(GAME_DIR) / "Babyz.exe"))
        base = exe.OPTIONAL_HEADER.ImageBase
        for address, expected in EXE_CODE:
            self.assertEqual(exe.get_data(address - base, len(expected) // 2).hex(), expected, hex(address))
        for address, text in EXE_STRINGS.items():
            self.assertEqual(exe.get_data(address - base, len(text) + 1), text.encode("ascii") + b"\0", hex(address))
        exports = {symbol.name.decode(): base + symbol.address for symbol in exe.DIRECTORY_ENTRY_EXPORT.symbols
                   if symbol.name}
        self.assertEqual({name: exports.get(name) for name in EXE_EXPORTS}, EXE_EXPORTS)
        self.assertEqual(struct.unpack("<d", exe.get_data(0x6caee8 - base, 8)), (1.0,))
        self.assertEqual(list(exe.get_data(0x643f2a - base, 16)), FLAVOR_INDEX)
        self.assertEqual(struct.unpack("<5I", exe.get_data(0x643f16 - base, 20)), FLAVOR_ROUTINES)
        self.assertEqual(struct.unpack("<5I", exe.get_data(0x643f62 - base, 20)), WOOD_TYPES)

    def test_camera_uses_the_red_frame_at_the_middle_horizon_plus_50(self):
        game = Path(GAME_DIR)
        exe = pefile.PE(str(game / "Babyz.exe"), fast_load=True)
        base = exe.OPTIONAL_HEADER.ImageBase
        try:
            self.assertEqual(exe.get_string_at_rva(0x78a9e4 - base), rb"\Resource\Toyz\Red Picture Frame.toy")
            # The camera halves the shell width, asks the room for the horizon and adds 50.
            self.assertEqual(exe.get_data(0x5040e0 - base, 2), bytes.fromhex("d1f8"))
            self.assertEqual(exe.get_data(0x50411e - base, 6), bytes.fromhex("ff527883c032"))
        finally:
            exe.close()


@unittest.skipUnless(GAME_DIR, "Set BABYZ_GAME_DIR to rebuilt Babyz files or an installation.")
class RebuiltPictureFrameTests(unittest.TestCase):
    def assert_frame_poses(self, model, *, nursery=False):
        self.assertIn('data-wall-frame=""', model)
        self.assertEqual('data-picture-inset=""' in model, nursery)
        poses = re.findall(r'<image data-toy-frame="([^"]+)"([^>]*)>', model)
        groups = ["RestingA", "GrabbedA", "DroppedA", *["MountedA"] * 5]
        self.assertEqual([name for name, _ in poses], ["HangingA", *groups] if nursery else [*groups, "HangingA"])
        self.assertEqual([name for name, attrs in poses if 'display="none"' not in attrs],
                         ["HangingA" if nursery else "RestingA"])

    def test_camera_frame_has_a_matching_inset_for_each_pose(self):
        game = Path(GAME_DIR)
        module = room_module(game, "Attic")
        colors = indexed_bitmap(module.get("BMP", ROOMS["Attic"].backdrop))[3]
        model = movable_toy_view(game, 1024, 768, colors, "Red Picture Frame", instance="-camera", center=(512, 384))
        self.assert_frame_poses(model)
        self.assertEqual(re.findall(r'data-inset="([^"]*)"', model),
                         [f"79,{top},100,70" for top in (91, 91, 91, 91, 94, 97, 98, 97, 97)])

    def test_nursery_wall_and_paired_picture_insets(self):
        game = Path(GAME_DIR)
        path = game / "Resource/Area/Nursery.env"
        nursery = pefile.PE(str(path), fast_load=True)
        try:
            # SetAdjRegion puts (548, 0, 992, 138) at +0x84, row 3 of the room's regions.
            self.assertEqual(nursery.get_data(0x1e00, 0x3c), bytes.fromhex(
                "83ec10535657688a00000033db8bf168e00300005368240200008d4c241ce82d0d00008b8e9c0700008b3dc4450010"
                "8d44240c81c18400000050ffd7"))
        finally:
            nursery.close()
        colors = indexed_bitmap(PeFile(path).get("BMP", "NURSERY"))[3]
        picture = PeFile(game / "Resource/BabyzRez.dll").get("BMP", "PICTURE2")
        model = movable_toy_view(game, 1024, 768, colors, "Red Picture Frame", center=(639, 68), nursery_picture=picture)
        self.assert_frame_poses(model, nursery=True)
        _, frame = toy_attributes(model)
        self.assertEqual(frame["data-wall-frame"], "")
        self.assertEqual(frame["transform"], "translate(511 -63)")
        self.assertEqual(re.findall(r'data-inset="([^"]*)"', model),
                         [f"79,{top},100,70" for top in (97, 91, 91, 91, 91, 94, 97, 98, 97)])

    def test_house_shares_one_hook_bank_per_color_and_the_nursery_uses_red(self):
        resources = Path(GAME_DIR) / "Resource"
        nursery = PeFile(resources / "Area/Nursery.env")
        language = next(r.language for r in nursery.resources if (r.kind, r.name) == ("BMP", "NURSERY"))
        for house in (False, True):
            with self.subTest(house=house):
                data, lines = frame_hook_audio(resources, language, house=house)
                banks = json.loads(re.search(r'id="frame-hook-audio">(.*?)</script>', data)[1])
                self.assertEqual(set(banks), {row[0] for row in FRAMES.values()} if house else {"red-picture-frame"})
                self.assertIn('document.addEventListener("babyz-" + kind + "-hook", () => playFoley(bank, "hook"))',
                              lines)
                for kind, bank in banks.items():
                    self.assertEqual(bank["hook"], [0, 1, 2], kind)
                    self.assertEqual(len(bank["clips"]), 3, kind)
                    self.assertTrue(all(source.startswith("data:audio/") for source in bank["clips"]), kind)

    def test_picture_frame_modules(self):
        game = Path(GAME_DIR)
        texts = {}
        for name, (_, cls, toy_id, film, _, variant, shade, rect) in FRAMES.items():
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
                address, expected = FOLEY_CODE
                self.assertEqual(module.get_data(address - base, len(expected) // 2).hex(), expected)
                self.assertEqual((module.get_data(0x10001130 - base, 1)[0], module.get_data(0x1000114b - base, 1)[0]),
                                 (variant, shade))
                section, = [section for section in module.sections if section.Name.rstrip(b"\0") == b".text"]
                texts[name] = (section.VirtualAddress, section.get_data()[:section.Misc_VirtualSize])
                toy = PeFile(game / "Resource/Toyz" / f"{name}.toy")
                # Its LoadInfo flags hold the Attic closet's category, 0x40000.
                record, = catalogue(toy)
                self.assertEqual((record["name"], record["id"], record["flags"]), (cls, toy_id, 0x40003))
                self.assertEqual(record["flags"] & CLOSETS["attic-closet"].category, 0x40000)
                frames = decode_legacy_filmstrip(toy.get("FLH", film), toy.get("FLM", film))["frames"]
                self.assertEqual(len(frames), 18)
                self.assertEqual({group: len(filmstrip_group(frames, named_frame(frames, film, group)))
                                  for group in GROUPS}, GROUPS)
                rest = frames[named_frame(frames, film, "RestingA")]
                self.assertEqual((rest["left"], rest["top"], rest["right"], rest["bottom"]), rect)
                # Each frame of the A groups has its inset nine places on, 100 by 70, the size of the stock pictures.
                for index in range(9):
                    self.assertEqual((frames[index + 9]["width"], frames[index + 9]["height"]), (100, 70))
                listing = next(r for r in toy.resources if (r.kind, r.name) == ("TXT", f"SOUNDS_{film}"))
                hooks = [f"{film[-2:]}HOOK{number}" for number in (1, 2, 3)]
                self.assertEqual([PureWindowsPath(path.strip()).stem.upper() for path in sound_paths(toy, listing)[1]],
                                 hooks)
                self.assertEqual(sorted(r.name for r in toy.resources if r.kind == "WAV"), hooks)
        yellow = pefile.PE(str(game / "Resource/Toyz/Yellow Picture Frame.toy"))
        address, expected = INIT_CODE
        self.assertEqual(yellow.get_data(address - 0x10000000, len(expected) // 2).hex(), expected)
        # The three modules' code is the same but for the variant and adjective 6.
        rva, code = texts["Yellow Picture Frame"]
        for name in ("Red Picture Frame", "Blue Picture Frame"):
            other_rva, other = texts[name]
            self.assertEqual((rva, len(code)), (other_rva, len(other)))
            *_, variant, shade, _ = FRAMES[name]
            self.assertEqual({0x10000000 + rva + offset: (a, b) for offset, (a, b) in enumerate(zip(code, other))
                              if a != b}, {0x10001130: (0, variant), 0x1000114b: (4, shade)})

    def test_the_attic_has_no_wall_region(self):
        game = Path(GAME_DIR)
        path = game / "Resource/Area/Attic.env"
        attic = pefile.PE(str(path))
        address, expected = ATTIC_REGIONS
        self.assertEqual(attic.get_data(address - 0x10000000, len(expected) // 2).hex(), expected)
        self.assertIn(("?SetAdjRegion@Area_Attic@@UAEXXZ", 0x1600),
                      [(symbol["name"], symbol["rva"]) for symbol in coff_symbols(PeFile(path))])
        imports = {item.address: item.name.decode() for entry in attic.DIRECTORY_ENTRY_IMPORT
                   for item in entry.imports if item.name}
        self.assertEqual(imports[REAL_APPEND], "?RealAppend@XRegion@@QAEABU?$XTRect@HJ@@ABU2@@Z")
        # The module's code names that import twice, in this call and in a thunk that no code calls.
        section, = [section for section in attic.sections if section.Name.rstrip(b"\0") == b".text"]
        code = section.get_data()[:section.Misc_VirtualSize]
        start = 0x10000000 + section.VirtualAddress
        pattern = rb"(\xff[\x15\x25])" + re.escape(struct.pack("<I", REAL_APPEND))
        uses = sorted((start + match.start(), match[1]) for match in re.finditer(pattern, code))
        self.assertEqual(len(uses), 2)
        (call, kind), (thunk, thunk_kind) = uses
        self.assertEqual((call, kind, thunk_kind), (0x10001634, b"\xff\x15", b"\xff\x25"))
        self.assertFalse([offset for offset in range(len(code) - 4) if code[offset] in (0xe8, 0xe9) and
                          start + offset + 5 + struct.unpack_from("<i", code, offset + 1)[0] == thunk])

    @patch("tools.babyz.closet.closet_names", attic_names)
    def test_attic_pages_carry_the_picture_frames_from_the_closet(self):
        game = Path(GAME_DIR)
        module = room_module(game, "Attic")
        colors = indexed_bitmap(module.get("BMP", ROOMS["Attic"].backdrop))[3]
        rez = PeFile(game / "Resource/BabyzRez.dll")
        pages = {}
        with TemporaryDirectory() as temp:
            for layout in ("larger", "smaller"):
                page = Path(temp) / f"attic-{layout}.html"
                write_room_page(game, "Attic", page, smaller_layout=layout == "smaller", pose_view="")
                pages[layout] = page.read_text(encoding="utf-8")
        for layout, html in pages.items():
            for name, (kind, _, _, _, picture, _, _, (left, top, _, _)) in FRAMES.items():
                with self.subTest(layout=layout, toy=name):
                    start = html.index(f'id="attic-{kind}"')
                    element = html[start:html.index("</svg>", start)]
                    self.assertIn(f'data-toy-kind="{kind}" tabindex="0" role="button" aria-label="{name}" '
                                  'aria-pressed="false" data-room="Attic" data-toy-size="100" ', element)
                    self.assert_frame_poses(element)
                    insets = re.findall(r'data-inset="([^"]*)"', element)
                    self.assertEqual(len(insets), 9)
                    self.assertEqual({tuple(inset.split(",")[2:]) for inset in insets}, {("100", "70")})
                    # No first fill places a frame, so each is the hidden model of the closet's copies.
                    self.assertIn('display="none"', html[html.rindex("<svg", 0, start):start])
                    # The resting frame shows the stock picture in its inset, RestingB's bounds, (79, 91)-(179, 161).
                    source = re.search(r'data-toy-frame="RestingA" [^>]*href="([^"]+)"', element)[1]
                    width, _, rgba = png_rgba(source)
                    photo = frame_photo(rez.get("BMP", picture), 100, 70, colors)
                    inset = b"".join(rgba[((91 - top + row) * width + 79 - left) * 4:
                                          ((91 - top + row) * width + 179 - left) * 4] for row in range(70))
                    self.assertEqual(inset, b"".join(bytes.fromhex(colors[index][1:]) + b"\xff" for index in photo))
                    self.assertRegex(html, f'data-closet-item="{kind}"[^>]*data-takes="{kind}"')
                    self.assertIsNotNone(re.search(rf' data-keeps="[^"]*\b{kind}\b', html), kind)
                    for event, call in WOOD_LINES.items():
                        self.assertIn(f'toyScene.addEventListener("babyz-{kind}-{event}", () => {call});', html)
            with self.subTest(layout=layout):
                sounds = json.loads(re.search(r'id="attic-toy-audio">(.*?)</script>', html)[1])
                self.assertEqual({bank: len(sounds[bank]["clips"]) for bank in ("wood", "woodPickup")},
                                 {"wood": 3, "woodPickup": 3})
                self.assertEqual((sounds["wood"]["contact"], sounds["woodPickup"]["pickup"]), ([0, 1, 2], [0, 1, 2]))
                self.assertEqual(html.count('id="picture-tools"'), 1)
                self.assertIn(f'<canvas data-palette="{",".join(colors)}">', html)
                self.assertIn("Right-click a picture frame", html)
                self.assertIn("Drag the white pillow, the blue pillow, the yellow picture frame, the red picture frame, "
                              "the blue picture frame, ", html)

    @patch("tools.babyz.closet.closet_names", attic_names)
    def test_the_attic_frames_come_from_the_closet_and_share_the_pictures_and_sounds(self):
        game = Path(GAME_DIR)
        # The larger first fill holds no picture frames. All three are available from the closet.
        data = room_records("Attic")
        placed = saved_toy_placements(data, (*dict(ROOMS["Attic"].larger), *FRAMES), "Attic")
        self.assertEqual(set(placed), dict(ROOMS["Attic"].larger).keys())
        self.assertTrue(placed.keys().isdisjoint(FRAMES))
        self.assertEqual(closet_toys(game, "Attic", room_module(game, "Attic"))[2:5], list(FRAMES))
        rez = PeFile(game / "Resource/BabyzRez.dll")
        for *_, picture, _, _, _ in FRAMES.values():
            with self.subTest(picture=picture):
                bitmap = rez.get("BMP", picture)
                self.assertEqual((len(bitmap), bitmap[:2], struct.unpack_from("<iiHH", bitmap, 18)),
                                 (8078, b"BM", (100, 70, 1, 8)))
        listing = next(r for r in rez.resources if (r.kind, r.name) == ("TXT", "SOUNDS_GLOBAL"))
        names = [PureWindowsPath(path.strip()).stem for path in sound_paths(rez, listing)[1]]
        self.assertEqual((names[32:35], names[45:48]), ([f"fo_dropwood0{n}" for n in (1, 2, 3)],
                                                        [f"fo_pickwood0{n}" for n in (4, 5, 6)]))


if __name__ == "__main__":
    unittest.main()
