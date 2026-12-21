"""Compare the Bubble Machine and its bubbles with a supplied Babyz installation (babyz/toys.md#the-bubble-machine).

Run with `BABYZ_GAME_DIR` set: `python -m unittest tests.babyz.test_installed_bubble_machine`. The cases compare the
bytes of the machine's module and of `Babyz.exe` at the addresses the pages cite, the machine's catalogue, filmstrips
and sound lists and a bubble's, so a different build fails instead of passing silently, and build the Playroom's pages
in both window layouts. Nothing is written to the installation.
"""
import hashlib
import json
import math
import os
from pathlib import Path, PureWindowsPath
import re
import struct
import unittest
from unittest.mock import patch

import pefile

from server.petz.assets import PeFile
from server.petz.legacy_filmstrip import decode_legacy_filmstrip
from tests.babyz.room_fixture import attic_names, playroom_toy_pages
from tools.babyz.closet import CLOSETS, closet_entries, closet_toys
from tools.babyz.nursery_browser import filmstrip_group
from tools.babyz.nursery_preview import named_frame
from tools.babyz.room_browser import BUBBLE_INSTRUCTIONS
from tools.babyz.room_inventory import catalogue, sound_paths
from tools.babyz.room_preview import room_module

GAME_DIR = os.environ.get("BABYZ_GAME_DIR")
MODULE = "Resource/Toyz/Bubble Machine.toy"
FILM = "BMACHINE_X1"
# The machine's module, by virtual address at its image base 0x10000000.
MODULE_CODE = (
    # The module's start-up copies pi, the double at 0x10003590, to 0x100085a8.
    (0x10001010, "a1903500108b0d94350010a3a8850010890dac"),
    # The constructor sets the main vtable, 0x10003624, the Host part's, 0x100035ec at 0x3b50, and two more, and sets
    # the bytes 0x3dcc, 0x3dcd, 0x3dce and 0x3dd0 to 1.
    (0x10001196, "30010000c70624360010c786503b0000ec350010c786883d0000dc3500108b48048bc6c7843130010000cc3500108b4c2410"
                 "889ecc3d0000889ecd3d0000889ece3d0000889ed03d0000"),
    # InitToyExtraCode for a new machine (slot +0x23c, SetAdjValue): adjective 2 to -1, 6 to 5, the flavor (7) to 8,
    # the size (8) to 100, adjective 9 to 35 + (rand() >> 2) % 11, the friction (10) to 21 + % 5, the bounce (26) to
    # 25 + % 11, adjective 33 to 50 + % 11 and adjective 27 to 75 + % 11.
    (0x10001370, "8a4424045684c08bf10f84d10000008b0653576aff6a02ff903c0200008b166a056a068bceff923c0200008b066a086a078b"
                 "ceff903c0200008b166a646a088bceff923c0200008b3d143500108b1effd7c1f80299b90b000000f7f98bce83c223526a09"
                 "ff933c0200008b1effd7c1f80299b905000000f7f98bce83c215526a0aff933c0200008b1effd7c1f80299b90b000000f7f9"
                 "8bce83c219526a1aff933c0200008b1effd7c1f80299b90b000000f7f98bce83c232526a21ff933c0200008b1effd7c1f802"
                 "99b90b000000f7f98bce83c24b526a1bff933c0200005f5b5ec20800"),
    # PlayFoleySound: type 0, a pickup, plays slot 0 of the machine's list at volume 100 (slot +0x380). Types 1 and 4,
    # a slow drop and a contact, call PlaySurfaceContactSound (slot +0x388) and then play slot 1. Any other type goes
    # to AlpoSprite::PlayFoleySound.
    (0x100016a0, "83ec28568bf18b4c24308bc183e800744748741a83e80374158b44243450518bceff151c3000105e83c428c208008b168bce"
                 "ff92880300008b066a006a006a646a008d4c24146a01518bceff90800300005e83c428c208008b166a006a006a646a008d44"
                 "24286a00508bceff92800300005e83c428c20800"),
)
# RunUpdate, 0x10001460 to 0x1000166d: with no frames to come it pushes UsedA and, on a host that is no sprite and
# while Sprite_Bubble::AnyLeft answers, makes a bubble 10 to the left of its draw point and 18 above it (0x10001592-
# 0x10001597), gives it the speed 7.0 at pi + 0.1 * ((rand() >> 2) % 3) (0x100015ae-0x100015e9) and tells the
# characters with one chance in five. Then, bubble or not, it plays slot 2 + (rand() >> 2) % 2 of its list at volume
# 100 (0x1000161c-0x10001647).
MODULE_UPDATE = (0x10001460, 0x20e, "1fc2b3051269ec97079e1ee76a720440924f48af605e6359f18105e13bc2365b")
# The module's doubles: pi, pi / 2, 2 pi, 180.0, 1 / 180, 256.0 and 1 / 256 from 0x10003590, and 0.1 at 0x10003a50.
MODULE_DOUBLES = {0x10003590: math.pi, 0x10003598: math.pi / 2, 0x100035a0: 2 * math.pi, 0x100035a8: 180.0,
                  0x100035b0: 1 / 180, 0x100035b8: 256.0, 0x100035c0: 1 / 256, 0x10003a50: 0.1}
# Babyz.exe, by virtual address at its image base 0x400000.
EXE_CODE = (
    # CShlGlobals defaults Turn off bubbles to false and loads and saves byte 0x6af by name.
    (0x4cafe6, "c681af06000000"),
    (0x4cc6c6, "81c1af0600005168f4497800"),
    (0x4cd1d1, "05af0600005068f84d7800"),
    # General Options reads that byte into control 0x3f9 on opening and copies it back on OK.
    (0x45b9f9, "8a91af0600005268f90300008b450850ff1500876c00"),
    (0x45bf23, "68f90300008b4d0851ff15fc866c0085c00f95c2a158487c008890af060000"),
    # The shell's other gate starts at zero and samples the update count at +0x688 against timeGetTime / 17.
    (0x4caf04, "c7808c06000000000000"),
    (0x6116e2, "8b828806000083c0018b0d58487c00898188060000ff1510876c0033d2b911000000f7f1"),
    (0x611736, "2b8a8406000083c13c8b1558487c008b82880600006bc03c6bc00a33d2f7f18b0d58487c0089818c060000"),
    # Sprite_Bubble::AnyLeft answers no while byte 0x6af of the shell's globals is set, and otherwise whether the
    # count of bubbles at 0x7c8780 is below 40, or below 10 while the dword at 0x68c of the globals is below 150.
    (0x65ab55, "558bec83ec10833d58487c00007415a158487c0033c98a88af06000085c9740432c0eb53c745fc280000008b1558487c0081"
               "ba8c06000096000000732bc745f80a0000008b45f83b45fc7d088d4df8894df0eb068d55fc8955f08b45f08945f48b4df48b"
               "118955fca180877c0033c93b45fc0f9cc18ac18be55dc3"),
    # InitBubble sets adjective 2 to toy type 10. RealExitArea requests GetHostList
    # with flag 2, clears its count and marks each bubble after the fourth for deletion.
    (0x65a072, "6a0a6a02"),
    (0x65a084, "ff903c020000"),
    (0x687eb3, "6a02"),
    (0x687ed7, "e8c3bbf5ff"),
    (0x687eeb, "c745e000000000"),
    (0x687f73, "6a028b55f08b45e48b0c90894d848b55848b028b4d84ff903802000083f80a7528"
               "8b4de083c101894de0837de0047e196a018b55f08b45e48b0c90894d808b55808b028b4d80ff507c"),
    # The destructor returns one slot to s_BublCount, the counter read by AnyLeft above.
    (0x659f12, "8b0d80877c0083e901890d80877c00"),
    # GetPhysical answers byte 0x3ddf, which the bubble's constructor clears.
    (0x40e760, "558bec51894dfc8b45fc8a80df3d00008be55dc3"),
    # percentChance(n) answers (rand() >> 2) % 100 < n.
    (0x4113d0, "558bec51894dfcff152c846c00c1f80299b964000000f7f933c03b55080f9cc08be55dc20400"),
    # The bubble's GetSpeed answers the double at 0x6caee8, 1.0.
    (0x615640, "558bec51894dfcdd05e8ae6c008be55dc3"),
    # RunUpdate keeps the shared wind's speed, the double at 0x7c8770, at most 3.0 and at least 0.0, and stores both.
    (0x65a777, "45e000000000c745e400000840dd0570877c00dc5de0dfe0f6c401740cc78558ffffff70877c00eb098d4de0898d58ffffff"
               "8b9558ffffff8955bc8b45bc8b08890d70877c008b5004891574877c00c745d800000000c745dc00000000dd0570877c00dc"
               "5dd8dfe0f6c441750cc78554ffffff70877c00eb098d45d8898554ffffff8b8d54ffffff894db88b55b88b02a370877c008b"
               "4a04890d74877c00dd"),
    # The bubble's PlayFoleySound is silent for types 0, 1 and 4 and passes any other to AlpoSprite::PlayFoleySound.
    (0x65ac7f, "558bec83ec08894dfc8b45088945f8837df8007c10837df8017e08837df8047402eb02eb108b4d0c518b5508528b4dfce8dd"
               "8afeff8be55dc20800"),
    # SetUsed pops the bubble (slot +0x3d0) when byte 0x4508 is clear or percentChance(90) (slot +0x394) fails.
    (0x65ab10, "558bec51894dfc8b45fc33c98a880845000085c9741b6a5a8b55fc8b028b4dfcff909403000025ff00000085c07402eb0e8b"
               "4dfc8b118b4dfcff92d00300008be55dc20400"),
)
# The routines of Babyz.exe the page describes in full, each by its first address, its length and its SHA-256:
# Sprite_Bubble's constructor, InitBubble, RunUpdate and Pop, and AlpoSprite::SmoothPolarOffset.
EXE_ROUTINES = (
    (0x659d48, 390, "91080c4191d797643854be80a2cfa89c7e199521bde9961fe9647e9026d37074"),
    (0x659f2d, 1007, "d07d10692fbd599b203631d82aeee4381758762919d23cd03e94a4d3fc07fa01"),
    (0x65a31c, 1998, "bc6335b4b1a5be4831f97c07b142a5481152bc4c8de9af8d4b8e4ecf05967726"),
    (0x65abd0, 175, "323cc730f6cfc0eea866167edf6edca49c9833a71b5afcfb865f885ff4c51ffe"),
    (0x648fd4, 590, "cf07317ea6093e56eee65716de4715e438a6ac22745ad439d50e707271203709"),
)
# InitBubble's table of size classes at 0x6dc0b0, which it reads at (rand() >> 2) % 10.
EXE_CLASSES = (0x6dc0b0, (0, 0, 1, 1, 2, 2, 2, 3, 3, 3))
# The machine's groups: the first frame and the count of each. Its filmstrip holds 14 frames.
GROUPS = {"GrabbedA": (0, 1), "DroppedA": (1, 6), "RestingA": (7, 1), "UsedA": (8, 6)}
RESTING = (95, 59, 161, 125)
GRABBED = (94, 53, 160, 119)
# A bubble's filmstrip, BUBBLE of BabyzRez.dll: for each size class the count of frames of its Resting, Used and Pop
# groups and the rectangle of its resting frame. Each rectangle is centred on (128, 89).
BUBBLE_GROUPS = {"Resting": 1, "Used": 4, "Pop": 1}
BUBBLE_RECTS = {"A": (125, 86, 131, 92), "B": (124, 85, 132, 93), "C": (122, 83, 134, 95), "D": (118, 79, 138, 99)}
# The machine's sound list, whose recordings its module holds, and a bubble's, SOUNDS_BUBBLE of BabyzRez.dll, whose
# recordings BabyzSnd.dll holds.
SOUNDS = ["BUBL_PICKUP", "BUBL_DROP", "BUBL_PUMP1", "BUBL_PUMP2"]
BUBBLE_SOUNDS = [*(f"BUBL_SMALLPOP{n}" for n in range(1, 5)), "BUBL_BIGPOP1", "BUBL_BIGPOP2", "BUBL_FLOAT1",
                 "BUBL_FLOAT2"]
# The page's lines, each event with the call that plays it.
LINES = (("bubble-machine-pickup", 'toySounds.bubbleMachine, "pickup", 0'),
         ("bubble-machine-drop", 'toySounds.bubbleMachine, "drop", 0'),
         ("bubble-machine-contact", 'toySounds.bubbleMachine, "drop", 0'),
         ("bubble-machine-pump", 'toySounds.bubbleMachine, "pump"'),
         ("bubble-small-pop", 'toySounds.bubble, "smallPop"'), ("bubble-pop", 'toySounds.bubble, "pop"'))


def sound_names(module: PeFile, name: str) -> list[str]:
    listing = next(r for r in module.resources if (r.kind, r.name) == ("TXT", name))
    return [PureWindowsPath(path.strip()).stem.upper() for path in sound_paths(module, listing)[1]]


@unittest.skipUnless(GAME_DIR, "Set BABYZ_GAME_DIR to the Babyz installation to compare the Bubble Machine.")
class InstalledBubbleMachineTests(unittest.TestCase):
    def test_bubble_code_of_babyz_exe(self):
        exe = pefile.PE(str(Path(GAME_DIR) / "Babyz.exe"))
        base = exe.OPTIONAL_HEADER.ImageBase
        self.assertEqual(base, 0x400000)
        for address in (0x7849f4, 0x784df8):
            self.assertEqual(exe.get_string_at_rva(address - base), b"Turn off bubbles")
        self.assertEqual(exe.get_string_at_rva(exe.get_dword_at_rva(0x6c8710 - base) + 2), b"timeGetTime")
        # Sprite_Bubble inherits SetShouldIBeDeleted, GetAdjValue and SetAdjValue from AlpoSprite.
        for slot, address in ((0x7c, 0x642af6), (0x238, 0x40f340), (0x23c, 0x40f360)):
            self.assertEqual(exe.get_dword_at_rva(0x6dc134 + slot - base), address)
        for address, expected in EXE_CODE:
            self.assertEqual(exe.get_data(address - base, len(expected) // 2).hex(), expected, hex(address))
        for address, size, digest in EXE_ROUTINES:
            self.assertEqual(hashlib.sha256(exe.get_data(address - base, size)).hexdigest(), digest, hex(address))
        address, classes = EXE_CLASSES
        self.assertEqual(struct.unpack("<10I", exe.get_data(address - base, 40)), classes)
        self.assertEqual(struct.unpack("<d", exe.get_data(0x6caee8 - base, 8)), (1.0,))


@unittest.skipUnless(GAME_DIR, "Set BABYZ_GAME_DIR to rebuilt Babyz files or an installation.")
@patch("tools.babyz.closet.closet_names", attic_names)
class RebuiltBubbleMachineTests(unittest.TestCase):
    def test_playroom_pages_carry_the_bubble_machine_from_the_closet(self):
        game = Path(GAME_DIR)
        driver = (Path(__file__).resolve().parents[2] / "web/babyz/bubbles.mjs").read_text(encoding="utf-8")
        expected = [group for group in ("RestingA", "GrabbedA", "DroppedA", "UsedA") for _ in range(GROUPS[group][1])]
        for layout, html in playroom_toy_pages(game):
            with self.subTest(layout=layout):
                start = html.index('id="playroom-bubble-machine"')
                element = html[start:html.index("</svg>", start)]
                # No first fill places a machine, so the element is the hidden model of the closet's copies. It draws
                # at the size 100 its InitToyExtraCode gives it.
                tag = html[html.rindex("<g", 0, start):html.index(">", start)]
                for attribute in ('data-toy-kind="bubble-machine"', 'aria-label="Bubble Machine"',
                                  'data-room="Playroom"', 'data-toy-size="100"'):
                    self.assertIn(attribute, tag)
                self.assertIn('display="none"', html[html.rindex("<svg", 0, start):start])
                self.assertEqual(re.findall(r'data-toy-frame="([^"]+)"', element), expected)
                self.assertEqual(element.count('display="none"'), len(expected) - 1)
                self.assertRegex(html, 'data-closet-item="bubble-machine"[^>]*data-takes="bubble-machine"')
                self.assertRegex(html, r' data-keeps="[^"]*\bbubble-machine\b')
                # The bubbles' layer: one layer, no movable toy and no toy kind, and for each class a hidden group of
                # its four Used frames and its Pop frame, each at its own rectangle.
                self.assertEqual(html.count(' data-bubble-layer=""'), 1)
                start = html.index('<svg class="toy-bubbles"')
                layer = html[start:html.index("</svg>", start)]
                self.assertIn('<g id="playroom-bubbles" data-bubble-layer="" data-room="Playroom" aria-hidden="true">',
                              layer)
                self.assertNotIn("data-toy-kind", layer)
                self.assertNotIn("movable-toy", layer)
                groups = re.findall(r'<g data-bubble-class="(\d)" display="none">(.*?)</g>', layer)
                self.assertEqual([number for number, _ in groups], ["0", "1", "2", "3"])
                for (_, images), (left, top, right, bottom) in zip(groups, BUBBLE_RECTS.values()):
                    self.assertEqual(re.findall(r'data-bubble-frame="([^"]+)"', images), ["Used"] * 4 + ["Pop"])
                    self.assertEqual(images.count('display="none"'), 4)
                    # The first Used frame has the resting frame's rectangle. A Pop frame has its own.
                    self.assertTrue(images.startswith(
                        f'<image data-bubble-frame="Used" x="{left}" y="{top}" width="{right - left}" '
                        f'height="{bottom - top}"'), images[:120])
                sounds = json.loads(re.search(r'id="playroom-toy-audio">(.*?)</script>', html)[1])
                self.assertEqual({action: sounds["bubbleMachine"][action] for action in ("pickup", "drop", "pump")},
                                 {"pickup": [0], "drop": [1], "pump": [2, 3]})
                self.assertEqual(len(sounds["bubbleMachine"]["clips"]), 4)
                self.assertEqual({action: sounds["bubble"][action] for action in ("smallPop", "pop")},
                                 {"smallPop": [0, 1, 2, 3], "pop": [0, 1, 2, 3, 4, 5]})
                self.assertEqual(len(sounds["bubble"]["clips"]), 6)
                for event, call in LINES:
                    self.assertIn(f'toyScene.addEventListener("babyz-{event}", () => playFoley({call}));', html)
                # The driver follows the movable toy module, both written into the page as they are.
                self.assertLess(html.index("export function bindNurseryToy"),
                                html.index(f'<script type="module">{driver}</script>'))
                self.assertEqual(html.count("export function bindBubbleMachines"), 1)
                self.assertIn(BUBBLE_INSTRUCTIONS, html)
                self.assertRegex(html, r"Drag [^.]*\bthe bubble machine\b[^.]* out of the closet to take one\.")

    def test_bubble_machine_module(self):
        module = pefile.PE(str(Path(GAME_DIR) / MODULE))
        base = module.OPTIONAL_HEADER.ImageBase
        self.assertEqual(base, 0x10000000)
        for address, expected in MODULE_CODE:
            self.assertEqual(module.get_data(address - base, len(expected) // 2).hex(), expected, hex(address))
        address, size, digest = MODULE_UPDATE
        self.assertEqual(hashlib.sha256(module.get_data(address - base, size)).hexdigest(), digest)
        for address, value in MODULE_DOUBLES.items():
            self.assertEqual(struct.unpack("<d", module.get_data(address - base, 8)), (value,), hex(address))

    def test_bubble_machine_catalogue_filmstrips_and_sounds(self):
        game = Path(GAME_DIR)
        toy = PeFile(game / MODULE)
        # Its LoadInfo flags hold the Playroom closet's category, 0x1000, and the closet lists it.
        record, = catalogue(toy)
        self.assertEqual((record["name"], record["id"], record["flags"]), ("Sprite_BMachine_X1", 10007, 0x1003))
        self.assertEqual(record["flags"] & CLOSETS["playroom-closet"].category, 0x1000)
        self.assertIn("Bubble Machine",
                      [entry.path.stem for entry in closet_entries(game, CLOSETS["playroom-closet"])])
        self.assertIn("Bubble Machine", closet_toys(game, "Playroom", room_module(game, "Playroom")))
        frames = decode_legacy_filmstrip(toy.get("FLH", FILM), toy.get("FLM", FILM))["frames"]
        self.assertEqual(len(frames), 14)
        self.assertEqual({group: (named_frame(frames, FILM, group),
                                  len(filmstrip_group(frames, named_frame(frames, FILM, group)))) for group in GROUPS},
                         GROUPS)
        for group, rect in (("RestingA", RESTING), ("GrabbedA", GRABBED)):
            frame = frames[named_frame(frames, FILM, group)]
            self.assertEqual((frame["left"], frame["top"], frame["right"], frame["bottom"]), rect, group)
        self.assertEqual(sound_names(toy, f"SOUNDS_{FILM}"), SOUNDS)
        self.assertEqual(sorted(r.name for r in toy.resources if r.kind == "WAV"), sorted(SOUNDS))
        # A bubble's filmstrip and list come from BabyzRez.dll, and its recordings from BabyzSnd.dll.
        rez = PeFile(game / "Resource/BabyzRez.dll")
        frames = decode_legacy_filmstrip(rez.get("FLH", "BUBBLE"), rez.get("FLM", "BUBBLE"))["frames"]
        self.assertEqual(len(frames), 24)
        for letter, rect in BUBBLE_RECTS.items():
            for group, count in BUBBLE_GROUPS.items():
                first = named_frame(frames, "BUBBLE", group + letter)
                self.assertEqual(len(filmstrip_group(frames, first)), count, group + letter)
            frame = frames[named_frame(frames, "BUBBLE", "Resting" + letter)]
            self.assertEqual((frame["left"], frame["top"], frame["right"], frame["bottom"]), rect, letter)
            self.assertEqual((rect[0] + rect[2], rect[1] + rect[3]), (256, 178), letter)
        self.assertEqual(sound_names(rez, "SOUNDS_BUBBLE"), BUBBLE_SOUNDS)
        waves = {r.name.upper() for r in PeFile(game / "Resource/BabyzSnd.dll").resources if r.kind == "WAV"}
        self.assertLessEqual(set(BUBBLE_SOUNDS), waves)


if __name__ == "__main__":
    unittest.main()
