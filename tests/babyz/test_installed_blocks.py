"""Compare the blocks of the Block Bucket with a supplied Babyz installation (babyz/toys.md#the-blocks).

Run with `BABYZ_GAME_DIR` set: `python -m unittest tests.babyz.test_installed_blocks`. The cases compare the bytes of
`Babyz.exe`'s `Sprite_Block_X1` at the addresses the page cites, the copy of the class that `Block.toy` carries, the
module's twelve filmstrips, and the block models of the Playroom's pages in both window layouts, so a different build
fails instead of passing silently. Nothing is written to the installation.
"""
import hashlib
import os
from pathlib import Path
import re
import struct
import unittest
from unittest.mock import patch

import pefile

from server.petz.assets import PeFile
from server.petz.legacy_filmstrip import decode_legacy_filmstrip
from tests.babyz.room_fixture import attic_names, playroom_toy_pages
from tools.babyz.nursery_browser import filmstrip_group
from tools.babyz.nursery_preview import named_frame

GAME_DIR = os.environ.get("BABYZ_GAME_DIR")
MODULE = "Resource/Toyz/Block.toy"
LETTERS = "123456ABCDEF"
# Babyz.exe, by virtual address at its image base 0x400000: the routines of Sprite_Block_X1 that the page describes
# from the decompiled reading aid, each by its first address, its length up to the next routine and its SHA-256.
EXE_ROUTINES = (
    (0x61634d, 382, "f451ba064cb71e68ac5a8dd774ddbee0d61add7655232c4bb126058837de2e48"),   # the constructor
    (0x6164cb, 342, "ddd3d16361941e8b93b4c5680da9d10772d0f3285857f20bfef68294708ed8c6"),   # InitToyExtraCode
    (0x616621, 510, "dde62ec9f3020a581c7ced6c5cb5de6bd7391c90227dca76266bc34daf43e02a"),   # InitToyResources
    (0x6168d0, 2649, "49fbaad2352f5295139c60fa06bf6e31c7c3034b4c0f1915fa18812fb204e659"),  # RunUpdate
    (0x617329, 1711, "55ef24f899a62f14ca513d3ca0e15bbe86c5979a833da5b45c3988b750f7ae27"),  # ReHost
    (0x6179d8, 481, "0526009190bf7f6fd92da0204b6c4467bc54ba04ed3f99653939557bf3e3f40f"),   # GetDropTest
    (0x617bb9, 1823, "91945c5ee3955a81667bfd3fdd0ce5fbab7278f63e8ade41160527b1da513556"),  # CanStackOnTop
    (0x6182d8, 2311, "23de59c0e14d752fbc4b8d4997f0feb78177ecba0c0f2a3b0548a5ddcfa1e7bd"),  # CanStackToTheSide
    (0x618bdf, 1698, "a88f36ea3da01cdd5ef1d72ea5916a6dd690019ef1a0cb229a3901bef59fea06"),  # MoveAlpoInside
    (0x619281, 102, "ffab5cacc3d3731e919468d7e1e3da7a6e2c076d55182dd0bd7f125eab07eede"),   # AddAlpoExtraCode
    (0x6192e7, 102, "6ad21197c4d70953082d222de6669374372ac055e2f52e23e4f677c11b036802"),   # RemAlpoExtraCode
    (0x61934d, 305, "5a7cf626480ed7afc68a2f187ca2f5b49136767673be2f020cedbc596a335f78"),   # RemInHostExtraCode
    (0x61947e, 173, "b9424b087ecdfbcf9dd477a4fa147f8b737ac6f75a5369a5c411e9c9c266495e"),   # RunClicksGrabbed
    (0x61952b, 232, "b6152bfe336267f2ba77cbda32a5a44460ac1b1264907c321547418b11b67eaf"),   # SetUsed
    (0x619613, 258, "232601ca4e4f09457caeb2556eb4e4119f96025d8bdd767e75a0be65aad9656a"),   # SetGrabbing
    (0x619efe, 726, "4c04b2470b6c14d6b5d154507c93d7f89f6f9f31a9b8a3d3c4aa147e141341f8"),   # FixBounce
    (0x61a1d4, 610, "18992ca378210d5c187736787cfbdecc989b6976a0dbbf626aa59a75ba5b2610"),   # GetLowestHorizonAt
    (0x61a843, 1606, "f33abf1f7bfb10d98be3acd46fbeb119815e39a9ca39b60c6d69cc42d78038e1"),  # Draw
    (0x61ae89, 1225, "6272e87e67b175a2e2eed624ee4db1c525e6bfd70cb8d4ce4e5fe44226732662"),  # GetFloorHeight
    (0x61b352, 7602, "d05eb9e4fde7475f98aa2f8053e65a8de1f59326b129b24964cd444a05f0abb6"),  # CheckStability
    (0x61d104, 2301, "3c2d01be3d85d66515cbdab2814339f98a23e4f510eb86c31e0e7d5a3b312119"),  # CheckJoinStructures
    (0x61e86f, 463, "e000efd7148628e2dc9856240524e760b817bf7cd4cb0661e62c14067f7b6613"),   # IsNeutralFrame
    (0x61ea3e, 425, "b2f0d71ae3467a1e1acce41c64972388532a7306d0477c951b0be03d954c5460"),   # PickNeutralFrame
    (0x554d80, 144, "3fbb46fecf19ed0c6d52e5ab11b6dfc7d0d8a4b4e36a42b2e8e9362958bc18ab"),   # GetDropped
    (0x555010, 336, "d3cc1f346bcf554115664bbc628a70aaccd613793db9234d2b0b546260829e88"),   # GetBlockPhysicsRect
)
# PlayFoleySound plays slot (rand() >> 2) % 10 of the block's list for foley type 5 and slot 10 + (rand() >> 2) % 9
# for type 7, through slot +0x380, and gives every other type to AlpoSprite::PlayFoleySound.
PLAY_FOLEY = (0x61681f, "558bec83ec30894dd48b45088945d0837dd0057408837dd0077430eb5f6a006a006a646a00ff152c846c00c1f802"
                        "99b90a000000f7f9528d55ec528b45d48b108b4dd4ff9280030000eb416a006a006a646a00ff152c846c00c1f802"
                        "99b909000000f7f983c20a528d55d8528b45d48b108b4dd4ff9280030000eb108b450c508b4d08518b4dd4e8e6ce"
                        "02008be55dc20800")
# The slots of the block's main vtable that hold routines of its own, and the Drum's hold anchor at +0x2e8.
VTABLE = 0x6d2734
SLOTS = {0x84: 0x61a843, 0x1ac: 0x40e570, 0x1b0: 0x40e570, 0x204: 0x40e7a0,
         0x224: 0x554e10, 0x250: 0x61947e, 0x260: 0x6179d8, 0x268: 0x619715, 0x290: 0x619613,
         0x2a0: 0x554d80, 0x2ac: 0x619efe, 0x2c4: 0x619bce, 0x2dc: 0x61934d, 0x2e8: 0x598b90, 0x354: 0x61952b,
         0x384: 0x61681f, 0x3c4: 0x61a1d4, 0x3c8: 0x6790e7, 0x3e4: 0x616621}
# The doubles the routines read: a hundredth, the speed below which a rolling block stops, 3, 1000, the factor of a
# bounce's speed, and pi.
EXE_DOUBLES = {0x6d2b38: 0.01, 0x6d2b40: 7.5, 0x6d2b48: 3.0, 0x6d2b50: 1000.0, 0x6d2b58: 15.0,
               0x6d26b8: 3.141592653589793}
# The names FixBounce joins: ShortRoll, one of R, L, F and B, and 29.
EXE_NAMES = (0x79e174, b"ShortRoll\0\0\0R\0\0\0L\0\0\0F\0\0\0B\0\0\x0029\0\0")
# Block.toy, by relative virtual address. Its code section holds the module's own compiled copy of the class.
TEXT = (0x1000, 0x64ab, "ab8fff61f65592e12c29f2c77dea11dbe5cab092b8e3d3658b9dd8e1592c326e")
# The copy's FixBounce after it reads the heading back (slot +0x360): R for a heading from -pi/4 up to pi/4, L for one
# at or below -pi/4, B for one above -pi/4 and below pi/4, which the first test has already taken, and L for any
# other. It holds no F.
MODULE_BOUNCE = (0x3368, "8b1383c4088bcbff9260030000dd0500e60010dc0d10860010d9c1d8d9dfe0f6c4017526dd0500e60010dc0d08"
                         "860010d9c2ded9dfe0f6c401740fddd8ddd88d542428bfa0e40010eb45d9c1d8d9dfe0f6c441ddd87522dd0500"
                         "e60010dc0d08860010d9c9ded9dfe0f6c40175188d542428bf9ce40010eb16ddd88d542428bf9ce40010eb098d"
                         "542428bf98e40010")
MODULE_NAMES = (0xe494, b"29\0\0B\0\0\0L\0\0\0R\0\0\0ShortRoll\0\0\0KnockB\0\0KnockR\0\0KnockL\0\0KnockF\0\0"
                        b"ShortRollR29\0\0\0\0ShortRollL29\0\0\0\0ShortRollB29\0\0\0\0ShortRollF29\0\0\0\0")
# The names of the twelve filmstrips, ten bytes apart.
MODULE_FILMS = (0xe104, [f"Block_{letter}" for letter in LETTERS])
MODULE_DOUBLES = {0x8580: 3.141592653589793, 0x85f0: 0.01, 0x85f8: 1.0, 0x8600: 7.5, 0x8608: 0.25, 0x8610: -0.25,
                  0x8618: 0.001, 0x8620: 1000.0, 0x8628: 15.0}
# The groups the class names, with the frames of each.
GROUPS = {"StackNeutral": 1, **{f"Knock{way}": 4 for way in "LRBF"}, **{f"ShortRoll{way}29": 11 for way in "BFLR"}}
# The frame a new block shows in the filmstrips of 61 frames.
NEW_BLOCK = (277, 288, 309, 321)
FACES = (1, 4, 7, 10)
# The frames of a block's model on the pages: every group but the rolls that never play, of which it keeps the faces.
MODEL = [("StackNeutral", False), *((f"Knock{way}", False) for way in "LRBF" for _ in range(4)),
         *((f"ShortRoll{way}29", True) for way in "BF" for _ in FACES),
         *((f"ShortRoll{way}29", index in FACES) for way in "LR" for index in range(11))]
LINES = (("pickup", 'toySounds.plasticPickup, "pickup"'), ("drop", 'toySounds.plastic, "contact"'),
         ("contact", 'toySounds.plastic, "contact"'), ("stack", 'toySounds.block, "stack"'),
         ("fall", 'toySounds.block, "fall"'))


@unittest.skipUnless(GAME_DIR, "Set BABYZ_GAME_DIR to the Babyz installation to compare the blocks.")
class InstalledBlockTests(unittest.TestCase):
    def test_block_code_of_babyz_exe(self):
        exe = pefile.PE(str(Path(GAME_DIR) / "Babyz.exe"))
        base = exe.OPTIONAL_HEADER.ImageBase
        self.assertEqual(base, 0x400000)
        for address, size, digest in EXE_ROUTINES:
            self.assertEqual(hashlib.sha256(exe.get_data(address - base, size)).hexdigest(), digest, hex(address))
        address, expected = PLAY_FOLEY
        self.assertEqual(exe.get_data(address - base, len(expected) // 2).hex(), expected)
        for slot, routine in SLOTS.items():
            self.assertEqual(struct.unpack("<I", exe.get_data(VTABLE + slot - base, 4))[0], routine, hex(slot))
        for address, value in EXE_DOUBLES.items():
            self.assertEqual(struct.unpack("<d", exe.get_data(address - base, 8))[0], value, hex(address))
        # Both per-sprite save calls return immediately. InitToy calls InitToyResources
        # again on load, which draws another of the twelve designs from Block.toy.
        self.assertEqual(exe.get_data(0xe570, 13).hex(), "558bec51894dfc8be55dc20400")
        self.assertEqual(exe.get_data(0x279142, 6).hex(), "ff92e4030000")
        address, names = EXE_NAMES
        self.assertEqual(exe.get_data(address - base, len(names)), names)

    def test_crawling_into_a_block_structure(self):
        exe = PeFile(Path(GAME_DIR) / "Babyz.exe")

        def same(address, code):
            size = len(code) // 2
            p = exe.rva_offset(address - 0x400000, size)
            self.assertEqual(exe.data[p:p + size].hex(), code, hex(address))

        # HandleCollisions skips type 6 for goal 21 or state 8. Otherwise the sprite's host must be an Area.
        same(0x559696, "83780415741b8b8560feffff83b8b445000008740c")
        same(0x559b4e, "743c")
        same(0x559b7f, "ff923802000083f8067502eb84")
        same(0x559cec, "68d0b87700")
        same(0x559d19, "83bd00feffff000f8455040000")
        # Both bump flags start set. GetBumpable also requires GetHostSize(0) > 0. A failure skips the
        # velocity but leaves the separate GetBumpuseable and percentChance(80) test of SetUsed.
        same(0x63f143, "c680d73d0000018b8d24ffffffc681d83d000001")
        same(0x554e1e, "8a88d73d000085c9742a")
        same(0x554e2d, "81c1503b0000e82868ebff33d285c00f9fc2")
        same(0x559fc9, "ff922402000025ff00000085c00f840a010000")
        same(0x55a0e0, "ff9274030000")
        same(0x55a113, "ff9228020000")
        same(0x55a122, "6a50")
        same(0x55a175, "ff9054030000")
        # SetUsed calls ReHost(1). Otherwise, once the host's draw point changes, FixRects returns its
        # members to the room with MoveAlpoToHere(-1). It lowers the counter that guards both checks.
        # The shell starts the counter at one. SetRects is empty, so moving the base
        # does not shift a member's rectangle with it.
        same(0x4cb289, "c7817805000001000000")
        same(0x4cddf7, "891558487c00")
        same(VTABLE + 0x3f0, "c19b6100")
        same(0x619bc1, "558bec51894dfc8be55dc20800")
        same(0x619555, "6a018b4dece8caddffff")
        same(0x6197ce, "ff920c03000025ff00000085c00f8431010000")
        same(0x619833, "ff50408945888b4d888b51042b55d089558c8b45888b082b4dcc")
        same(0x619874, "837ddc007512837de000750c")
        same(0x6198d1, "83e9018b1558487c00898a780500006aff")
        same(0x6198f1, "e87da1fdffa158487c008b887805000083c1018b1558487c00898a78050000")
        same(0x61b37b, "83b878050000017d05e96b1d0000")
        same(0x61d12d, "83b878050000017d05e9b8080000")

    def test_bubbles_against_block_structures(self):
        game = Path(GAME_DIR)

        def same(module, address, code):
            data = module.get_data(address - module.OPTIONAL_HEADER.ImageBase, len(code) // 2)
            self.assertEqual(data.hex(), code, hex(address))

        # The installed Block.toy checks the room's sprites for speed >= 1, no grabber and mode other than 3.
        block = pefile.PE(str(game / MODULE), fast_load=True)
        same(block, 0x100017f3, "ff15c0800010")
        same(block, 0x10001877, "ff9058030000dc1df8850010dfe0f6c4010f85bb020000")
        same(block, 0x100085f8, struct.pack("<d", 1.0).hex())
        same(block, 0x10001897, "ff928c02000085c00f85a4020000")
        same(block, 0x100018ae, "ff921c02000083f8030f848c020000")
        # Mode 1 must match the floor row. The push takes speed and angle separately.
        same(block, 0x1000190d, "ff921c0200008a4c241383f8010f94c03ac10f8524020000")
        same(block, 0x10001956, "ff92580300008b44243c8b4c2414dc4c2424")
        same(block, 0x10001971, "ff9260030000dd5c2424")

        exe = pefile.PE(str(game / "Babyz.exe"), fast_load=True)
        # Sprite_Bubble overrides GetSpeed. GetPhysicsMode and GetAngle are still AlpoSprite's.
        for slot, address in ((0x1fc, 0x40e760), (0x21c, 0x40f070), (0x28c, 0x40fe20), (0x358, 0x615640),
                              (0x360, 0x4111e0), (0x36c, 0x643467), (0x374, 0x643285)):
            same(exe, 0x6dc134 + slot, struct.pack("<I", address).hex())
        same(exe, 0x615640, "558bec51894dfcdd05e8ae6c008be55dc3")
        same(exe, 0x6caee8, struct.pack("<d", 1.0).hex())
        same(exe, 0x63f839, "c781a044000001000000")  # Mode 1 at construction.
        same(exe, 0x659e20, "c680df3d000000")  # The bubble switches physics off.
        same(exe, 0x40f070, "558bec51894dfc8b45fc8b80a04400008be55dc3")
        same(exe, 0x4111e0, "558bec51894dfc8b45fcdd80684400008be55dc3")

        # SetVelocity then MoveAlpoToHere for the suit, machine and tub.
        same(exe, 0x65b4d7, "ff92740300006aff8b45f050b910747c00e88685f9ff")
        pump = pefile.PE(str(game / "Resource/Toyz/Bubble Machine.toy"), fast_load=True)
        same(pump, 0x100015e4, "ff956c0300008b0ddc3400106aff56ff15d8340010")
        tub = pefile.PE(str(game / "Resource/Toyz/BathTub.toy"), fast_load=True)
        same(tub, 0x10002c84, "ff92740300008b0d745400106aff56ff15ec540010")

    def test_block_module_carries_its_own_copy_of_the_class(self):
        module = pefile.PE(str(Path(GAME_DIR) / MODULE))
        address, size, digest = TEXT
        text = module.sections[0]
        self.assertEqual((text.Name.rstrip(b"\0"), text.VirtualAddress, text.Misc_VirtualSize),
                         (b".text", address, size))
        self.assertEqual(hashlib.sha256(module.get_data(address, size)).hexdigest(), digest)
        address, expected = MODULE_BOUNCE
        self.assertEqual(module.get_data(address, len(expected) // 2).hex(), expected)
        address, names = MODULE_NAMES
        self.assertEqual(module.get_data(address, len(names)), names)
        address, films = MODULE_FILMS
        self.assertEqual([module.get_data(address + 10 * number, 10).partition(b"\0")[0].decode("ascii")
                          for number in range(12)], films)
        for address, value in MODULE_DOUBLES.items():
            self.assertEqual(struct.unpack("<d", module.get_data(address, 8))[0], value, hex(address))


@unittest.skipUnless(GAME_DIR, "Set BABYZ_GAME_DIR to rebuilt Babyz files or an installation.")
@patch("tools.babyz.closet.closet_names", attic_names)
class RebuiltBlockTests(unittest.TestCase):
    def test_playroom_pages_hold_a_hidden_model_of_each_block(self):
        game = Path(GAME_DIR)
        rules = (Path(__file__).resolve().parents[2] / "web/babyz/blocks.mjs").read_text(encoding="utf-8")
        for layout, html in playroom_toy_pages(game):
            with self.subTest(layout=layout):
                for letter in LETTERS:
                    start = html.index(f'id="playroom-block-{letter.lower()}"')
                    tag = html[html.rindex("<g", 0, start):html.index(">", start)]
                    for attribute in ('data-toy-kind="block"', 'aria-label="Block"', 'data-room="Playroom"'):
                        self.assertIn(attribute, tag)
                    self.assertNotIn("data-toy-size", tag)
                    self.assertIn('display="none"', html[html.rindex("<svg", 0, start):start])
                    element = html[start:html.index("</svg>", start)]
                    self.assertEqual([(group, bool(face)) for group, face in
                                      re.findall(r'<image data-toy-frame="([^"]+)"( data-neutral="")?', element)],
                                     MODEL, letter)
                    self.assertEqual(element.count('display="none"'), len(MODEL) - 1)
                # Twelve models and no more, and the closet does not list a block.
                self.assertEqual(len(re.findall(r'<g id="[^"]+" data-toy-kind="block" ', html)), 12)
                self.assertNotIn('data-closet-item="block"', html)
                for event, call in LINES:
                    self.assertIn(f'toyScene.addEventListener("babyz-block-{event}", () => playFoley({call}));', html)
                self.assertIn(" Press the top of the block bucket to take a block out,", html)
                self.assertEqual(html.count(f'<script type="module">{rules}</script>'), 1)

    def test_block_filmstrips_hold_the_groups_the_class_names(self):
        toy = PeFile(Path(GAME_DIR) / MODULE)
        for letter in LETTERS:
            name = f"BLOCK_{letter}"
            frames = decode_legacy_filmstrip(toy.get("FLH", name), toy.get("FLM", name))["frames"]
            self.assertEqual(len(frames), 141 if letter == "1" else 61, name)
            self.assertEqual({group: len(filmstrip_group(frames, named_frame(frames, name, group)))
                              for group in GROUPS}, GROUPS, name)
            self.assertEqual(named_frame(frames, name, "StackNeutral"), 0, name)
            first = frames[0]
            bounds = tuple(first[field] for field in ("left", "top", "right", "bottom"))
            self.assertEqual(bounds, (281, 288, 313, 320) if letter == "1" else NEW_BLOCK, name)
            if letter != "1":
                # The groups in the filmstrip's order, and the frame a new block shows.
                self.assertEqual([frame["name"] for frame in frames if frame["name"]], list(GROUPS), name)


if __name__ == "__main__":
    unittest.main()
