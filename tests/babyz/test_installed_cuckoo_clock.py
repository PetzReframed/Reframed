"""Compare the Cuckoo Clock with a supplied Babyz installation (babyz/toys.md#the-cuckoo-clock).

Run with `BABYZ_GAME_DIR` set: `python -m unittest tests.babyz.test_installed_cuckoo_clock`. The cases compare the
bytes of the clock's module, of `Babyz.exe` and of the Family Room's module at the addresses the pages cite, the
clock's imports, catalogue, filmstrip and sound list, so a different build fails instead of passing silently, and
build the Family Room's and the Attic's pages. Nothing is written to the installation.
"""
import hashlib
import json
import math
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
from tests.babyz.room_fixture import attic_names
from tests.babyz.test_house_travel import Page
from tools.babyz.closet import CLOSETS, closet_entries, closet_toys
from tools.babyz.kitchen_fridge import bounds, frames_of
from tools.babyz.nursery_browser import CLOCK_FACE_STEP, CLOCK_SOUNDS, filmstrip_group
from tools.babyz.nursery_preview import centering_offset, named_frame
from tools.babyz.pose_preview import SHORT_LEDGES
from tools.babyz.record_player import COLORS, HOLD_MAGIC, RECORD
from tools.babyz.room_browser import (CARRIED, CLOCK_INSTRUCTIONS, NO_WALL_INSTRUCTIONS, WALL_INSTRUCTIONS, WALLS,
                                      write_room_page)
from tools.babyz.room_inventory import catalogue, sound_paths
from tools.babyz.room_preview import ROOMS, first_fill_points, room_module

GAME_DIR = os.environ.get("BABYZ_GAME_DIR")
MODULE = "Resource/Toyz/Cuckoo Clock.toy"
MODULE_HASH = "dc3e7724c3ff67f982b3755d427962769aec58ed71a3c53b00af08e67566a1b8"
FILM = "CLOC_C1"
# The module's routines, each from its address to the next routine's, by virtual address at its image base
# 0x10000000.
MODULE_ROUTINES = (
    # The constructor calls Sprite_Cloc's, sets the main vtable, 0x100035b4, and the Host part's, 0x1000357c, clears
    # the words 0x4538, 0x453a and 0x453c and the dwords 0x4540 and 0x4558 and sets the byte 0x4554, the armed flag.
    (0x10001120, 0x10001240, "a76f9357acb20d5a62d89be34391f7235f15f190bbf76b5aa57eafaf134eae23"),
    # InitToyExtraCode: a new clock takes type 15, adjective 6 at 9, flavor 12, size 100, adjective 9 at 90 +
    # (rand() >> 2) % 11, friction 28 + % 5 and bounce 15 + % 11. Then it keeps the indexes of HangingA, at 0x4538, and
    # of TimeA, at 0x453a, and TimeA's count, at 0x4540, and calls Sprite_Cloc::InitToyExtraCode.
    (0x10001240, 0x10001350, "233244997b43178001be4d42e1063802d3f2059e052e025109bd517bc075176f"),
    # RunUpdate: Sprite_Cloc::RunUpdate, then nothing more in the hand. A count of calls above 0 plays foley type 7
    # whenever it is a multiple of 13 and steps down. A frame below HangingA ends the update. The pendulum's counter
    # steps through TimeA's count and plays slot 4 at volume 100 when it starts over. time and localtime give the
    # minute: one that is no multiple of 15 sets the armed flag, and otherwise an armed clock clears it, counts 13,
    # pushes BirdA and, in a minute that is a multiple of 60, counts 13 and pushes BirdA again for each further hour
    # of twelve, and pushes HangingA.
    (0x10001350, 0x100015c0, "74c7cc5cbb45469e272b2f490a898c741417690d3ededa4c5a7b6b14747c2536"),
    # RunClicksDropped: Sprite_Cloc::RunClicksDropped, then the pendulum's counter at 0.
    (0x100015c0, 0x100015f0, "819959ab4ba116fa46dc1fda370dbdf435bc15ddc0c7d3f1455da781180767f0"),
    # PlayFoleySound: type 5 plays slot 1 + (rand() >> 2) % 3 at volume 100, type 7 slot 0, and any other type goes to
    # AlpoSprite::PlayFoleySound.
    (0x100015f0, 0x10001670, "38da8b64e00a2e359bc0d6dcb34ab64e7619064b448b201654dd9ee3aee630fa"),
)
# Draw: Sprite_Cloc::Draw, then for a frame at or after HangingA's index, Filmstrip::DrawFilmstripImage of frame
# TimeA's index + counter into the rectangle at 0x4544, with the transparent index 0xfd.
MODULE_DRAW = (0x10001670, "8b4424108b54240456578b7c24148bf18b4c2410505751528bceff15243000108b8eb4440000668b411e663b8638"
                           "4500007c25668b963c4500008d86444500006603963a4500006a0068fd00000050505752ff15283000105f5ec2"
                           "1000")
# The import slots the routines call, with a part of each name.
MODULE_IMPORTS = {0x10003434: "??0Sprite_Cloc@@", 0x10003468: "?InitToyExtraCode@Sprite_Cloc@@",
                  0x1000325c: "?RunUpdate@Sprite_Cloc@@", 0x10003258: "?RunClicksDropped@Sprite_Cloc@@",
                  0x10003024: "?Draw@Sprite_Cloc@@", 0x10003028: "?DrawFilmstripImage@Filmstrip@@",
                  0x1000302c: "?PlayFoleySound@AlpoSprite@@", 0x10003030: "?GetBounds@Filmstrip@@",
                  0x1000346c: "?GetCommentCount@Filmstrip@@", 0x10003470: "?GetCommentIndex@Filmstrip@@",
                  0x10003474: "?PushGroup@Filmstrip@@", 0x100034ac: "rand"}
MODULE_CLOCK_IMPORTS = {0x10003484, 0x100034a4}
MODULE_STRINGS = {0x10008458: b"TimeA\0", 0x10008460: b"HangingA\0", 0x1000846c: b"BirdA\0"}
# Babyz.exe's routines of Sprite_Cloc, each from its address to the next one's, by virtual address at its image base
# 0x400000.
EXE_ROUTINES = (
    # RunUpdate: AlpoSprite::RunUpdate, then the face's rectangle and slot +0x2d4.
    (0x697b4c, 0x697b97, "ee16027e15cf24eb32edc2607198665d091d36da7c95a4e23de1e7def4c27283"),
    # RunClicksDropped: the sprites that block the clock, the speed above 1.0, the room's region row 3, and the two
    # releases, physical with the caller's groups or not physical with MountedA and HangingA after foley type 5.
    (0x697b97, 0x6980d3, "80d8a2b31d0382180c3cfe517c1b0900648329c2ed63ce41a8b6f55e141abcf2"),
    # FixRects: the face is the rectangle of the frame 14 after the shown one, or after HangingA for a later frame.
    (0x6980d3, 0x69833d, "7de1a20eef5e50e3afc85ac1b4e77f0a273ce527ce8149a3bcc86c04a4dd1611"),
    # RemInHostExtraCode: GrabbedA and RestingA for a physical clock, MountedA and HangingA otherwise.
    (0x69833d, 0x6983ae, "3fcfce1e2c180d3b254535ce58c0c4413ad23949e0c474b8278eabbf12a6c3b3"),
    # DrawFace: time and localtime, the unit, the two hands and their XDrawLine in palette index 0xf4.
    (0x6983ae, 0x698859, "4cdd7c49f77807f64e3d606a01b1ede05eaeb3b2905ebc366385549fd269f4ee"),
    # XDrawPort::XDrawLine.
    (0x4a5f7e, 0x4a621a, "fe23fa44eed83c9af06826bf2f03bfdbfb1598938bf5d41adc2660ab5f9071ad"),
)
# Sprite_Cloc's constructor sets the dword 0x3de4 to 5 and clears the physical flag, byte 0x3ddf.
EXE_CONSTRUCTOR = (0x6977e0, "e43d0000050000008b4de4c681df3d0000008b55e481c228")
# The doubles DrawFace and the releases read: 3.0, 2.0, 60.0, 12.0, 0.5, 1.0, pi, pi / 2 and the speed of a slow
# drop, 30.0.
EXE_DOUBLES = {0x6d2b48: 3.0, 0x6caf10: 2.0, 0x6c8b40: 60.0, 0x6daea8: 12.0, 0x6cae98: 0.5, 0x6caee8: 1.0,
               0x6e8b30: math.pi, 0x6e8b38: math.pi / 2, 0x6daa08: 30.0}
# The Family Room's SetAdjRegion fills region row 3, at offset 0x84 of the room's regions, with three rectangles
# (RVA 0x2360).
ROOM_HASH = "cb3f801ca5865cf0d869db9d63fee1bcc4126352b7c1b9bb5488a8bab93525f6"
ROOM_WALLS = (0x2360, "83ec105356576a668bf168f80200006a9c689a0100008d4c241ce8410d00008b8e9c0700008b3db45500108d44240c"
                      "81c18400000050ffd7bbff0300006809010000536a9c68f90200008d4c241ce80d0d00008d4c240c518b8e9c0700"
                      "0081c184000000ffd7686e01000053680a01000068590300008d4c241ce8e10c00008b8e9c0700008d54240c5281"
                      "c184000000ffd7")
# The filmstrip's groups, each with its first frame and its length, and the rectangles the pages read.
GROUPS = {"GrabbedA": (0, 1), "DroppedA": (1, 10), "RestingA": (11, 1), "MountedA": (12, 1), "HangingA": (13, 1),
          "TimeA": (28, 28), "BirdA": (56, 12)}
RECTS = {0: (97, 41, 160, 142), 11: (97, 59, 166, 139), 12: (97, 41, 160, 142), 13: (97, 41, 160, 112),
         14: (116, 75, 142, 100), 25: (116, 93, 142, 118), 26: (116, 75, 142, 100), 27: (116, 75, 142, 100)}
SOUNDS = ["CUCKOO1", "CKHOOK1", "CKHOOK2", "CKHOOK3", "TICK"]
# The page's lines, each event with the call that plays it.
LINES = (("pickup", 'toySounds.woodPickup, "pickup"'), ("drop", 'toySounds.wood, "contact"'),
         ("contact", 'toySounds.wood, "contact"'), ("hook", 'toySounds.cuckooClock, "hook"'),
         ("cuckoo", 'toySounds.cuckooClock, "cuckoo", 0'), ("tick", 'toySounds.cuckooClock, "tick", 0'))
# The frames the clock's element holds, in the order the page writes them.
PAGE_GROUPS = ("HangingA", "GrabbedA", "DroppedA", "RestingA", "MountedA", "BirdA")


def sha256(module: pefile.PE, start: int, end: int) -> str:
    return hashlib.sha256(module.get_data(start - module.OPTIONAL_HEADER.ImageBase, end - start)).hexdigest()


@unittest.skipUnless(GAME_DIR and (Path(GAME_DIR) / "Babyz.exe").is_file(),
                     "Set BABYZ_GAME_DIR to the Babyz installation to compare the Cuckoo Clock.")
class InstalledCuckooClockTests(unittest.TestCase):
    def test_clock_code_of_babyz_exe(self):
        exe = pefile.PE(str(Path(GAME_DIR) / "Babyz.exe"))
        base = exe.OPTIONAL_HEADER.ImageBase
        self.assertEqual(base, 0x400000)
        for start, end, digest in EXE_ROUTINES:
            self.assertEqual(sha256(exe, start, end), digest, hex(start))
        address, expected = EXE_CONSTRUCTOR
        self.assertEqual(exe.get_data(address - base, len(expected) // 2).hex(), expected)
        for address, value in EXE_DOUBLES.items():
            self.assertEqual(struct.unpack("<d", exe.get_data(address - base, 8)), (value,), hex(address))


@unittest.skipUnless(GAME_DIR, "Set BABYZ_GAME_DIR to rebuilt Babyz files or an installation.")
class RebuiltCuckooClockTests(unittest.TestCase):
    @patch("tools.babyz.closet.closet_names", attic_names)
    def test_family_room_page_hangs_the_clock_and_the_attic_closet_gives_one(self):
        game = Path(GAME_DIR)
        driver = (Path(__file__).resolve().parents[2] / "web/babyz/cuckoo-clock.mjs").read_text(encoding="utf-8")
        toy = PeFile(game / MODULE)
        frames = decode_legacy_filmstrip(toy.get("FLH", FILM), toy.get("FLM", FILM))["frames"]
        expected = [group for group in PAGE_GROUPS for _ in range(GROUPS[group][1])]
        pages = {}
        with TemporaryDirectory() as temp:
            for name, room, smaller in (("family", "Family Room", False), ("smaller", "Family Room", True),
                                        ("attic", "Attic", False)):
                page = Path(temp) / f"{name}.html"
                write_room_page(game, room, page, smaller_layout=smaller, pose_view="")
                pages[name] = page.read_text(encoding="utf-8")
        for name, slug in (("family", "family-room"), ("attic", "attic")):
            with self.subTest(page=name):
                html = pages[name]
                start = html.index(f'id="{slug}-cuckoo-clock"')
                view = html[html.rindex("<svg", 0, start):html.index("</svg>", start)]
                self.assertIn('data-toy-kind="cuckoo-clock" tabindex="0" role="button" aria-label="Cuckoo Clock" '
                              'aria-pressed="false" ', view)
                self.assertIn(' data-toy-size="100" ', view)
                self.assertEqual(re.findall(r'data-toy-frame="([^"]+)"', view), expected)
                # Only HangingA shows, with the face of the frame 14 places on, as RestingA has its own.
                shown = re.findall(r'<image data-toy-frame="(\w+)"[^>]*?(?<!display="none")/>', view)
                self.assertEqual(shown, ["HangingA"])
                self.assertIn('<image data-toy-frame="HangingA" data-face="116,75,142,100" ', view)
                self.assertIn('<image data-toy-frame="RestingA" data-face="116,93,142,118" ', view)
                self.assertEqual(len(re.findall(r'<image data-toy-frame="BirdA" data-face="116,75,142,100" ', view)), 12)
                # The hands' path, empty until the update draws it, and the pendulum's 28 frames, all hidden.
                self.assertEqual(len(re.findall(r'<path data-clock-hands="" fill="#?\w+" d=""/>', view)), 1)
                self.assertEqual(len(re.findall(r'<image data-clock-swing="" [^>]*display="none"/>', view)), 28)
                self.assertEqual(len(re.findall(r"<image data-clock-swing", view)), 28)
                self.assertEqual(html.count(f'<script type="module">{driver}</script>'), 1)
                self.assertIn(".movable-toy [data-clock-swing] { pointer-events:none }", html)
                sounds = json.loads(re.search(rf'id="{slug}-toy-audio">(.*?)</script>', html)[1])
                self.assertEqual({action: sounds["cuckooClock"][action] for action in CLOCK_SOUNDS},
                                 {"cuckoo": [0], "hook": [1, 2, 3], "tick": [4]})
                self.assertEqual([len(sounds[bank]["clips"]) for bank in ("cuckooClock", "wood", "woodPickup")],
                                 [5, 3, 3])
                for event, call in LINES:
                    self.assertIn(f'toyScene.addEventListener("babyz-cuckoo-clock-{event}", () => playFoley({call}));',
                                  html)
                self.assertIn(CLOCK_INSTRUCTIONS, html)
        # The larger Family Room's first fill hangs the clock: HangingA centred on its point, in the hand's reach.
        family = pages["family"]
        start = family.index('id="family-room-cuckoo-clock"')
        view = family[family.rindex("<svg", 0, start):family.index("</svg>", start)]
        self.assertTrue(view.startswith('<svg class="movable-toy" viewBox='))
        dx, dy = centering_offset(frames[GROUPS["HangingA"][0]], (930, 48))
        self.assertEqual((dx + 97, dy + 41, dx + 160, dy + 112), (899, 13, 962, 84))
        self.assertIn(f'transform="translate({dx} {dy})"', view)
        # It draws before the room's other carried toys, and the scene names the walls and the toys of the room's
        # image, which block a clock.
        self.assertLess(start, family.index('id="family-room-plane"'))
        self.assertIn("Press the cuckoo clock, the tall green plant, the teddy bear, the plane or the train "
                      "and drag to carry it.", family)
        self.assertIn('id="family-room-tall-green-plant"', family)
        self.assertIn(CLOCK_INSTRUCTIONS + WALL_INSTRUCTIONS, family)
        scene = re.search(r'<div class="scene" data-room="Family Room"[^>]*>', family)[0]
        self.assertIn(' data-wall="410,-100,760,102;761,-100,1023,265;857,266,1023,366" ', scene)
        blockers = re.findall(r'[^;]+', re.search(r' data-wall-blockers="([^"]*)"', scene)[1])
        fixed = [toy for toy, _ in first_fill_points("Family Room", True)
                 if toy not in CARRIED and (game / "Resource/Toyz" / f"{toy}.toy").is_file()]
        self.assertEqual(len(blockers), len(fixed))
        for rect in blockers:
            self.assertRegex(rect, r"^-?\d+,-?\d+,-?\d+,-?\d+$")
        # The clock's own place is clear of them and on the wall.
        clock = (899, 13, 962, 114)
        for rect in blockers:
            left, top, right, bottom = map(int, rect.split(","))
            self.assertFalse(clock[0] < right and clock[1] < bottom and left < clock[2] and top < clock[3], rect)
        # The wall hit test mentions the clock in its script even if the room contains none.
        smaller = Page(pages["smaller"])
        self.assertEqual(smaller.having("data-toy-kind", "cuckoo-clock"), [])
        self.assertNotIn(CLOCK_INSTRUCTIONS, pages["smaller"])
        # The Attic's closet gives the clock, the hidden model of its copies, and the Attic has no wall for it.
        attic = pages["attic"]
        start = attic.index('id="attic-cuckoo-clock"')
        self.assertTrue(attic[attic.rindex("<svg", 0, start):].startswith('<svg class="movable-toy" display="none" '))
        self.assertRegex(attic, 'data-closet-item="cuckoo-clock"[^>]*data-takes="cuckoo-clock"')
        self.assertRegex(attic, r' data-keeps="[^"]*\bcuckoo-clock\b')
        self.assertRegex(attic, r'<div class="scene" data-room="Attic"(?![^>]*data-wall)')
        self.assertIn(CLOCK_INSTRUCTIONS + NO_WALL_INSTRUCTIONS, attic)
        self.assertIn("the box of rose seeds, the cuckoo clock or the bowl of flowers out of the closet to take one.",
                      attic)

    def test_cuckoo_clock_module(self):
        path = Path(GAME_DIR) / MODULE
        self.assertEqual(hashlib.sha256(path.read_bytes()).hexdigest(), MODULE_HASH)
        module = pefile.PE(str(path))
        base = module.OPTIONAL_HEADER.ImageBase
        self.assertEqual(base, 0x10000000)
        for start, end, digest in MODULE_ROUTINES:
            self.assertEqual(sha256(module, start, end), digest, hex(start))
        address, expected = MODULE_DRAW
        self.assertEqual(module.get_data(address - base, len(expected) // 2).hex(), expected)
        names = {entry.address: entry.name.decode("ascii") for library in module.DIRECTORY_ENTRY_IMPORT
                 for entry in library.imports if entry.name}
        for address, part in MODULE_IMPORTS.items():
            self.assertIn(part, names[address], hex(address))
        self.assertEqual({names[address] for address in MODULE_CLOCK_IMPORTS}, {"time", "localtime"})
        for address, text in MODULE_STRINGS.items():
            self.assertEqual(module.get_data(address - base, len(text)), text, hex(address))

    def test_family_room_walls(self):
        path = Path(GAME_DIR) / "Resource/Area/Family Room.env"
        self.assertEqual(hashlib.sha256(path.read_bytes()).hexdigest(), ROOM_HASH)
        room = pefile.PE(str(path))
        rva, expected = ROOM_WALLS
        self.assertEqual(room.get_data(rva, len(expected) // 2).hex(), expected)
        # The rectangles the code builds, each from the four values it pushes last to first, are the page's walls.
        self.assertEqual(WALLS["Family Room"], ((0x19a, -100, 0x2f8, 0x66), (0x2f9, -100, 0x3ff, 0x109),
                                                (0x359, 0x10a, 0x3ff, 0x16e)))
        # The first fill of the larger layout hangs the clock inside them.
        point = dict(ROOMS["Family Room"].larger)["Cuckoo Clock"]
        self.assertEqual(point, (930, 48))

    def test_record_on_family_room_ledge_can_block_a_clock(self):
        game = Path(GAME_DIR)
        ledge = SHORT_LEDGES["Family Room"][1]
        self.assertEqual(ledge, (637, 254, 827, 274))
        # A stationary release at (817,234) catches that ledge in the first DroppedS frame.
        disc = frames_of(PeFile(game / RECORD), COLORS[0])
        drop = filmstrip_group(disc, named_frame(disc, COLORS[0], "DroppedS"))
        x, y = 817 - HOLD_MAGIC[0], 234 - HOLD_MAGIC[1]
        left, _, right, bottom = bounds(drop[0])
        self.assertEqual((left + x, right + x, bottom + y), (768, 828, 248))
        # The first slide update aligns the second frame's bottom with the ledge.
        y = ledge[3] - drop[1]["bottom"]
        left, top, right, bottom = bounds(disc[named_frame(disc, COLORS[0], "RestingS")])
        self.assertEqual((left + x, top + y, right + x, bottom + y), (767, 254, 826, 274))
        # The clock held at (802,203) is within the second wall and covers one row of the disc.
        clock = frames_of(PeFile(game / MODULE), FILM)
        l, t, r, b = bounds(clock[named_frame(clock, FILM, "GrabbedA")])
        dx, dy = 802 - 128, 203 - 90
        self.assertEqual((l + dx, t + dy, r + dx, b + dy), (771, 154, 834, 255))
        wl, wt, wr, wb = WALLS["Family Room"][1]
        self.assertTrue(wl <= l + dx < right + x <= r + dx <= wr)
        self.assertTrue(wt <= t + dy < top + y == b + dy - 1 < wb)

    def test_wall_regions_for_clocks_and_pictures_carried_to_other_rooms(self):
        # SetAdjRegion adds 3 * 0x2c to the area region pointer, then calls XRegion::RealAppend.
        # Read each rectangle at its four immediates. Back Yard pushes the edges in reverse order.
        # The other two modules write them into the stack rectangle. Playroom takes zero from ebx.
        rows = {
            "Back Yard": [(0x1ac0, 0x1ac6, (0x1aa8, 0x1aa3, 0x1a9e, 0x1a99)),
                          (0x1af0, 0x1af6, (0x1ad8, 0x1ad3, 0x1ace, 0x1ac9)),
                          (0x1b20, 0x1b26, (0x1b08, 0x1b03, 0x1afe, 0x1af9))],
            "Clothes Closet": [(0x2a78, 0x2a9e, (0x2a82, 0x2a8a, 0x2a92, 0x2a9a)),
                               (0x2aab, 0x2ad1, (0x2ab5, 0x2abd, 0x2ac5, 0x2acd))],
            "Playroom": [(0x15ac, 0x15c6, (0x15a1, None, 0x15ba, 0x15c2)),
                         (0x15d3, 0x15f5, (0x15dd, None, 0x15e9, 0x15f1))],
        }
        for name, entries in rows.items():
            with self.subTest(room=name):
                room = pefile.PE(str(Path(GAME_DIR) / "Resource/Area" / f"{name}.env"), fast_load=True)
                if name == "Playroom":
                    self.assertEqual(room.get_data(0x14e2, 2).hex(), "33db")
                    for top in (0x15b2, 0x15e1):
                        self.assertEqual(room.get_data(top, 4).hex(), "895c2414")
                walls = []
                for add, append, edges in entries:
                    self.assertEqual(room.get_data(add, 6).hex(), "81c184000000")
                    self.assertEqual(room.get_data(append, 2).hex(), "ffd7")
                    walls.append(tuple(room.get_dword_at_rva(rva) if rva is not None else 0 for rva in edges))
                self.assertEqual(WALLS.get(name), tuple(walls))

    @patch("tools.babyz.closet.closet_names", attic_names)
    def test_cuckoo_clock_catalogue_filmstrip_and_sounds(self):
        game = Path(GAME_DIR)
        toy = PeFile(game / MODULE)
        # Its LoadInfo flags hold the Attic closet's category, 0x40000, and the closet lists it.
        record, = catalogue(toy)
        self.assertEqual((record["name"], record["id"], record["flags"]), ("Sprite_Cloc_C1", 10015, 0x40003))
        self.assertEqual(record["flags"] & CLOSETS["attic-closet"].category, 0x40000)
        self.assertIn("Cuckoo Clock", [entry.path.stem for entry in closet_entries(game, CLOSETS["attic-closet"])])
        self.assertEqual(closet_toys(game, "Attic", room_module(game, "Attic"))[-2:], ["Cuckoo Clock", "Flowers"])
        frames = decode_legacy_filmstrip(toy.get("FLH", FILM), toy.get("FLM", FILM))["frames"]
        self.assertEqual(len(frames), 68)
        self.assertEqual({group: (named_frame(frames, FILM, group),
                                  len(filmstrip_group(frames, named_frame(frames, FILM, group)))) for group in GROUPS},
                         GROUPS)
        for index, rect in RECTS.items():
            frame = frames[index]
            self.assertEqual((frame["left"], frame["top"], frame["right"], frame["bottom"]), rect, index)
        # Restore can recognize a fallen clock by its size. Only the last
        # five DroppedA frames and RestingA share these dimensions.
        self.assertEqual([i for i, frame in enumerate(frames) if (frame["width"], frame["height"]) == (69, 80)],
                         [6, 7, 8, 9, 10, 11])
        # The pendulum hangs below the body of a clock that hangs.
        hanging = frames[GROUPS["HangingA"][0]]
        for frame in filmstrip_group(frames, GROUPS["TimeA"][0]):
            self.assertGreaterEqual(frame["top"], hanging["bottom"])
        self.assertEqual(CLOCK_FACE_STEP, 14)
        listing = next(r for r in toy.resources if (r.kind, r.name) == ("TXT", f"SOUNDS_{FILM}"))
        names = [PureWindowsPath(path.strip()).stem.upper() for path in sound_paths(toy, listing)[1]]
        self.assertEqual(names, SOUNDS)
        self.assertEqual(sorted(r.name.upper() for r in toy.resources if r.kind == "WAV"), sorted(SOUNDS))
        self.assertEqual({action: list(slots) for action, slots in CLOCK_SOUNDS.items()},
                         {"cuckoo": [0], "hook": [1, 2, 3], "tick": [4]})


if __name__ == "__main__":
    unittest.main()
