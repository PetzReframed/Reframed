"""Compare the Block Bucket with a supplied Babyz installation (babyz/toys.md#the-block-bucket).

Run with `BABYZ_GAME_DIR` set: `python -m unittest tests.babyz.test_installed_block_bucket`. The cases compare the
bytes of `Babyz.exe`'s `Sprite_Block_Bucket_X1` at the addresses the page cites, the bucket's and the block's
catalogues, the bucket's filmstrip and the block's sound list, so a different build fails instead of passing silently,
and build the Playroom's pages in both window layouts. Nothing is written to the installation.
"""
import hashlib
import os
from pathlib import Path, PureWindowsPath
import re
from tempfile import TemporaryDirectory
import unittest

import pefile

from server.petz.assets import PeFile
from server.petz.legacy_filmstrip import decode_legacy_filmstrip
from tools.babyz.closet import CLOSETS, closet_entries, closet_toys
from tools.babyz.nursery_browser import filmstrip_group
from tools.babyz.nursery_preview import named_frame
from tools.babyz.room_browser import write_room_page
from tools.babyz.room_inventory import catalogue, sound_paths
from tools.babyz.room_preview import room_module

GAME_DIR = os.environ.get("BABYZ_GAME_DIR")
MODULE = "Resource/Toyz/Block Bucket.toy"
FILM = "BLOCK_BUCKET_X1"
# Babyz.exe, by virtual address at its image base 0x400000.
EXE_CODE = (
    # InitToyExtraCode for a new bucket (slot +0x23c, SetAdjValue): adjective 2 to 7, 6 to 0, the flavor (7) to 8, the
    # size (8) to 100, adjective 9 to 60 + (rand() >> 2) % 11, the friction (10) to 60 + % 5, adjective 19 to 50 + % 11,
    # 23 to 15 + % 11, 24 to 20 + % 11 and the bounce (26) to 50 + % 11.
    (0x615a13, "558bec51894dfc8b450825ff00000085c00f84260100006a076a028b4dfc8b118b4dfcff923c0200006a006a068b45fc8b10"
               "8b4dfcff923c0200006a086a078b45fc8b108b4dfcff923c0200006a646a088b45fc8b108b4dfcff923c020000ff152c846c"
               "00c1f80299b90b000000f7f983c23c526a098b55fc8b028b4dfcff903c020000ff152c846c00c1f80299b905000000f7f983"
               "c23c526a0a8b55fc8b028b4dfcff903c020000ff152c846c00c1f80299b90b000000f7f983c232526a138b55fc8b028b4dfc"
               "ff903c020000ff152c846c00c1f80299b90b000000f7f983c20f526a178b55fc8b028b4dfcff903c020000ff152c846c00c1"
               "f80299b90b000000f7f983c214526a188b55fc8b028b4dfcff903c020000ff152c846c00c1f80299b90b000000f7f983c232"
               "526a1a8b55fc8b028b4dfcff903c0200008be55dc20800"),
    # GetDropTest answers 2 for a sprite whose adjective 2 is 6, a block, and whose rectangle overlaps the bucket's,
    # and 0 for any other.
    (0x615b7d, "558bec83ec1c894de88b45e88b108b4de8ff52388b08894df08b50048955f48b4808894df88b500c8955fc6a028b45088b10"
               "8b4d08ff923802000083f80675638b45088b108b4d08ff52388945ec8b45ec8b4df03b48087d298b55ec8b45f43b420c7d1e"
               "8b4dec8b55f83b117e148b45ec8b4dfc3b48047e09c745e400000000eb07c745e40100000033d2837de4000f94c281e2ff00"
               "000085d27407b802000000eb0233c08be55dc20400"),
    # RemAlpoExtraCode makes a new block when the bucket's host list is empty, then runs AlpoSprite's.
    (0x615cd9, "558bec51894dfc6a008b4dfce87659dfff85c0750e8b4dfc81e9503b0000e8880200008b4508508b4dfce8d4be02008be55d"
               "c20400"),
    # get_new_block loads \Resource\Toyz\Block.toy (0x79dd4c), initialises the toy (slot +0x3c8) and adds it to the
    # bucket's host part (slot +0x18). A bucket whose rectangle ends above the bottom of the shell's rectangle then
    # calls its slot +0x354 with itself.
    (0x615f84, "558bec83ec0c894df46a006898b877006820b877006a006a00684cdd79006a02e8f99de8ff83c40c50e82cf0090083c41489"
               "45fc837dfc0074646a006a018b45fc8b108b4dfcff92c80300006a008b45fc508b4df481c1503b00008b55f48b82503b0000"
               "ff50188b0d58487c0081c1c0050000894df88b55f48b028b4df4ff50388b4df88b500c3b510c7d128b45f4508b4df48b118b"
               "4df4ff92540300008be55dc3"),
    # Sprite_Drum::GetHoldMagic, which the bucket's slot holds, answers (300, 300).
    (0x598b90, "558bec83ec0c894df4c745f82c010000c745fc2c0100008b45f88b4dfc8b55088902894a048b4508"),
)
# The routines the page describes from the decompiled reading aid, each by its first address, its length and its
# SHA-256: the constructor, MoveAlpoInside and FixRects.
EXE_ROUTINES = (
    (0x6158a8, 363, "b93fcec0fe44cf74d97d25cf97f1b9ec0cca0c12ae1edbe9c24db6af8824b1b9"),
    (0x615c28, 177, "8faba00904d1f155eba7a5d7936a53d0df28dfb022e8070c1b85cf6aecace9f4"),
    (0x615d0e, 630, "e9b2f9c0314218d3c44f8eaa0b042b4b9398e1fd11458864a6af0b2d2339ea35"),
)
# FixRects adds 35 to the top of the bucket's rectangle for the bottom of the block's band (add edx, 0x23).
FIX_RECTS_BAND = (0x615d0e + 303, "83c223")
BLOCK_MODULE = (0x79dd4c, "\\Resource\\Toyz\\Block.toy")
# The names of the block's twelve filmstrips, ten bytes apart, of which InitToyResources draws one.
BLOCK_FILMS = (0x79de9c, [f"Block_{n}" for n in "123456ABCDEF"])
# The bucket's groups: the first frame and the count of each. Its filmstrip holds nine frames.
GROUPS = {"DroppedA": (0, 7), "GrabbedA": (7, 1), "RestingA": (8, 1)}
RESTING = (236, 265, 315, 366)
GRABBED = (236, 252, 315, 353)
# The block's sound list: ten recordings for foley type 5 and nine for type 7.
BLOCK_SOUNDS = [*(f"BLOCK{n}" for n in range(1, 11)), *(f"BLOCKSFALL{n}" for n in range(1, 10))]
# The recordings of the bucket's module, which its sound list does not name.
BUCKET_WAVES = [*(f"BLB_DROPBOX0{n}" for n in range(1, 5)), "BLB_PICKBOX01", "BLB_PICKBOX02"]
LINES = (("pickup", 'toySounds.plasticPickup, "pickup"'), ("drop", 'toySounds.plastic, "contact"'),
         ("contact", 'toySounds.plastic, "contact"'))


@unittest.skipUnless(GAME_DIR, "Set BABYZ_GAME_DIR to the Babyz installation to compare the Block Bucket.")
class InstalledBlockBucketTests(unittest.TestCase):
    def test_block_bucket_code_of_babyz_exe(self):
        exe = pefile.PE(str(Path(GAME_DIR) / "Babyz.exe"))
        base = exe.OPTIONAL_HEADER.ImageBase
        self.assertEqual(base, 0x400000)
        for address, expected in EXE_CODE:
            self.assertEqual(exe.get_data(address - base, len(expected) // 2).hex(), expected, hex(address))
        for address, size, digest in EXE_ROUTINES:
            self.assertEqual(hashlib.sha256(exe.get_data(address - base, size)).hexdigest(), digest, hex(address))
        address, expected = FIX_RECTS_BAND
        self.assertEqual(exe.get_data(address - base, 3).hex(), expected)
        address, text = BLOCK_MODULE
        self.assertEqual(exe.get_data(address - base, len(text) + 1), text.encode("ascii") + b"\0")
        address, names = BLOCK_FILMS
        self.assertEqual([exe.get_data(address - base + 10 * number, 10).partition(b"\0")[0].decode("ascii")
                          for number in range(12)], names)

    def test_playroom_pages_carry_the_block_bucket_from_the_closet(self):
        game = Path(GAME_DIR)
        expected = [group for group in ("RestingA", "GrabbedA", "DroppedA") for _ in range(GROUPS[group][1])]
        pages = {}
        with TemporaryDirectory() as temp:
            for layout in ("larger", "smaller"):
                page = Path(temp) / f"playroom-{layout}.html"
                write_room_page(game, "Playroom", page, smaller_layout=layout == "smaller")
                pages[layout] = page.read_text(encoding="utf-8")
        for layout, html in pages.items():
            with self.subTest(layout=layout):
                start = html.index('id="playroom-block-bucket"')
                element = html[start:html.index("</svg>", start)]
                # No first fill places a bucket, so the element is the hidden model of the closet's copies.
                tag = html[html.rindex("<g", 0, start):html.index(">", start)]
                for attribute in ('data-toy-kind="block-bucket"', 'aria-label="Block Bucket"',
                                  'data-room="Playroom"', 'data-toy-size="100"'):
                    self.assertIn(attribute, tag)
                self.assertIn('display="none"', html[html.rindex("<svg", 0, start):start])
                self.assertEqual(re.findall(r'data-toy-frame="([^"]+)"', element), expected)
                self.assertEqual(element.count('display="none"'), len(expected) - 1)
                self.assertRegex(html, 'data-closet-item="block-bucket"[^>]*data-takes="block-bucket"')
                self.assertRegex(html, r' data-keeps="[^"]*\bblock-bucket\b')
                for event, call in LINES:
                    self.assertIn(f'toyScene.addEventListener("babyz-block-bucket-{event}", () => '
                                  f'playFoley({call}));', html)
                self.assertRegex(html, r"Drag [^.]*\bthe block bucket\b[^.]* out of the closet to take one\.")
                # The bucket gives the hand the blocks of Block.toy (tests/babyz/test_installed_blocks.py).
                self.assertIn(" Press the top of the block bucket to take a block out,", html)


@unittest.skipUnless(GAME_DIR, "Set BABYZ_GAME_DIR to rebuilt Babyz files or an installation.")
class RebuiltBlockBucketTests(unittest.TestCase):
    def test_block_bucket_and_block_catalogues_filmstrip_and_sounds(self):
        game = Path(GAME_DIR)
        toy = PeFile(game / MODULE)
        # Its LoadInfo flags hold the Playroom closet's category, 0x1000, and the closet lists it.
        record, = catalogue(toy)
        self.assertEqual((record["name"], record["id"], record["flags"]), ("Sprite_Block_Bucket_X1", 10005, 0x1003))
        self.assertEqual(record["flags"] & CLOSETS["playroom-closet"].category, 0x1000)
        entries = [entry.path.stem for entry in closet_entries(game, CLOSETS["playroom-closet"])]
        self.assertIn("Block Bucket", entries)
        self.assertIn("Block Bucket", closet_toys(game, "Playroom", room_module(game, "Playroom")))
        frames = decode_legacy_filmstrip(toy.get("FLH", FILM), toy.get("FLM", FILM))["frames"]
        self.assertEqual(len(frames), 9)
        self.assertEqual({group: (named_frame(frames, FILM, group),
                                  len(filmstrip_group(frames, named_frame(frames, FILM, group)))) for group in GROUPS},
                         GROUPS)
        for group, rect in (("RestingA", RESTING), ("GrabbedA", GRABBED)):
            frame = frames[named_frame(frames, FILM, group)]
            self.assertEqual((frame["left"], frame["top"], frame["right"], frame["bottom"]), rect, group)
        # The bucket's list names no recording: its only row is NONE. The module holds six recordings all the same.
        listing = next(r for r in toy.resources if (r.kind, r.name) == ("TXT", f"SOUNDS_{FILM}"))
        self.assertEqual([PureWindowsPath(path.strip()).stem.upper() for path in sound_paths(toy, listing)[1]],
                         ["NONE"])
        self.assertEqual(sorted({r.name for r in toy.resources if r.kind == "WAV"}), BUCKET_WAVES)
        # The block's module holds its list, and its flags keep it out of the closet.
        block = PeFile(game / "Resource/Toyz/Block.toy")
        record, = catalogue(block)
        self.assertEqual((record["name"], record["id"], record["flags"]), ("Sprite_Block_X1", 10006, 0x1001083))
        self.assertNotIn("Block", entries)
        listing = next(r for r in block.resources if (r.kind, r.name) == ("TXT", "SOUNDS_BLOCK_X1"))
        # The list ends with an empty row.
        self.assertEqual([PureWindowsPath(path.strip()).stem.upper() for path in sound_paths(block, listing)[1]],
                         [*BLOCK_SOUNDS, ""])


if __name__ == "__main__":
    unittest.main()
