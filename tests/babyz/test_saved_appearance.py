"""A baby drawn from a saved appearance (babyz/poses-and-saves.md#the-saved-appearance). The authored baby of
tests/babyz/test_baby_drawing.py gets an appearance text of its own, written here as a saved baby holds one: a texture
that recolors and one with transparent pixels, textured balls, textured added balls, paint balls, lines of every draw
mode and irises with a ring. The cases check which of the text's sections tools/babyz/baby_appearance.py takes in
place of the stock ones, what the pages draw from them, and each frame the page draws live against the prepared
picture of the same frame, unturned and turned (babyz/live-drawing.md#a-saved-appearance). No saved baby file is read.
Run with `python -m unittest tests.babyz.test_saved_appearance`."""
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch
import xml.etree.ElementTree as ET

from server.petz.assets import AssetError, PeFile, lnz_sections
from tests.babyz.test_baby_drawing import BALLS, COLORS, CU, HEAD, MASTER, prepared_frame, primitives, write_baby
from tests.babyz.test_doll_drawing import NODE
from tests.babyz.test_face_layers import moves, write_layer_frames
from tests.babyz.test_live_models import compare_frame, frames_of, live_drawings, live_form, live_frame_numbers
from tests.babyz.test_nursery_props import bitmap
from tests.petz.fixtures.resource_pe import resource_pe
from tools.babyz.baby_appearance import (baby_attachments, baby_eyelashes, baby_paints, baby_sections, baby_spots,
                                         baby_textures, shown_texture)
from tools.babyz.baby_model import layer_frames
from tools.babyz.pose_preview import entry_pose_view

# The hair's bitmap holds palette indices 10 to 19, which a texture of mode 1 recolors into the ten colors of its
# ball's color. The spots' bitmap holds the transparent index 253 beside indices 70 to 79, and the third bitmap holds
# nothing else.
HAIR = bitmap(4, 4, [bytes([10, 13, 16, 19]), bytes([12, 15, 18, 11]), bytes([14, 17, 10, 13]),
                     bytes([16, 19, 12, 15])])
SPOTS = bitmap(8, 4, [bytes([253, 253, 70, 70, 253, 253, 72, 72]), bytes([253, 74, 74, 253, 253, 76, 76, 253]),
                      bytes([78, 78, 253, 253, 79, 79, 253, 253]), bytes([253, 253, 253, 71, 253, 253, 253, 73])])
CLEAR = bitmap(2, 2, [bytes([253, 253]), bytes([253, 253])])
# The authored baby's own appearance.
# [Ballz Info]: the body with an outline of two pixels (mode 3), the head with the hair, the irises with rings of two
# and of three pixels in color 134, and ball 12 with the hair on color 245, which shows no texture.
# [Add Ball]: 13, a fuzzy tuft with the hair on the head, 14, a ball with the spots on the hand, 15, with the hair on
# color 245, and 16, of group 1.
# [Paint Ballz]: one with the spots, a fuzzy one that is not projected, one on the body, one of a negative size, one
# with the hair on the tuft, one at the head's side that is not projected, one with the hair on the hand, one with an
# outline and one wider than its ball.
# [Linez]: draw mode 0, mode 3 from the head to the hand, mode 2 from the body to the hand, the default mode from the
# spotted ball to the head, mode 1 from the head to the tuft in the tuft's color, mode 1 from an eye to the mouth, a
# line to an iris and a line of an outline mode that draws nothing.
SAVED = b"""[Texture List]
\\art\\hair.bmp 1
\\art\\spots.bmp 0
[Default Scales]
128
256
[Draw Linez Before Ballz]
1
[Omissions]
11
[Move]
10, 4, 0, 0
[Project Ball]
0, 12, 50
[Ballz Info]
45, 244, -1, -1, 3, 0, 8, -1
65, 244, -1, 0, 1, 0, 8, 0
15, 244, -1, -1, 1, 0, 8, -1
15, 244, -1, -1, 1, 0, 8, -1
200, 134, -1, -1, 3, 0, 8, -1
200, 134, -1, -1, 4, 0, 8, -1
49, 244, -1, -1, -1, 0, 8, -1
49, 244, -1, -1, -1, 0, 8, -1
49, 244, -1, -1, -1, 0, 8, -1
49, 244, -1, -1, -1, 0, 8, -1
44, 244, -1, -1, -1, 4, 8, -1
45, 244, -1, -1, -1, 0, 8, -1
245, -1, -1, -1, -1, 0, 8, 0
[Add Ball]
1, 0, -22, 2, 66, 244, 0, 2, 0, -1, 24, 8, 0, 0
10, 8, 0, -4, 150, 244, 0, 0, 0, 1, 12, 8, 0, 1
1, 4, 8, 10, 245, 244, 0, 0, 0, -1, 20, 8, 0, 0
1, 0, 30, -60, 45, 244, 0, 0, 0, 1, 18, 0, 1, -1
[Paint Ballz]
1, 40, 0.3, -0.2, -0.9, 80, -1, 0, -1, 0, 1
1, 30, -0.5, 0.1, -0.8, 90, -1, 2, -1, 0, -1, 0
0, 35, 0, -0.2, -1, 100, -1, 0, -1, 0, -1
1, -20, 0.4, 0.4, -0.8, 110, -1, 0, -1, 0, -1
13, 50, 0, 0, -1, 70, -1, 0, -1, 0, 0
1, 20, 1, 0, 0.2, 120, -1, 0, -1, 0, -1, 0
10, 60, 0, 0, -1, 75, -1, 0, -1, 0, 0
1, 30, 0, 0, -1, 125, 244, 0, 1, 0, -1
1, 150, 0, 0, -1, 126, -1, 0, -1, 0, -1
[Linez]
0, 1, 0, -1, 244, 244, 100, 100, 1, 0
1, 10, 0, -1, -1, -1, 40, 60, -1, 3
0, 10, 0, 100, -1, -1, 30, 50, -1, 2
14, 1, 0, -1, -1, -1, 50, 50, -1
1, 13, 0, -2, -1, -1, 30, 100, -1, 1
2, 6, 0, 240, -1, -1, 30, 100, 1, 1
1, 4, 0, -1, -1, -1, 100, 100, 1
0, 12, 0, -1, 244, 244, 100, 100, 2
[Polygons]
6, 7, 8, 9, 50, -1, -1, 0, -1
[Eyes]
2, 3
4, 5
"""
# Lashes as an adoptable girl's appearance holds them, with values of their own (babyz/live-drawing.md#the-lashes):
# three lengths, the spread of the outer ones, how far apart they lie, their color and the brows of each eye. LASHED
# is what the live form holds of them.
LASHES = b"[Eyelash Info]\n3, 7, 2\n20\n40\n60\n6, 7\n8, 9\n"
LASHED = {"lengths": [3, 7, 2], "angle": 20, "spacing": 40, "color": 60, "brows": [[6, 7], [8, 9]]}
# The six tear balls of a stock appearance, rows 12 to 17 of [Add Ball] in groups 4 and 5
# (tools/babyz/pose_tears.py tear_balls), behind the authored CU's four added balls and eight more of group 1.
TEARS = b"".join(b"1, 0, 0, 0, 108, 244, 0, 0, 0, -1, 0, 8, %d, -1\n" % group for group in (4, 4, 4, 5, 5, 5))
CRYING_CU = CU.replace(b"[Linez]", b"1, 0, 0, 0, 45, 244, 0, 0, 0, -1, 0, 8, 1, -1\n" * 8 + TEARS + b"[Linez]")


def write_saved_baby(root: Path) -> PeFile:
    """The authored installation of tests/babyz/test_baby_drawing.py, whose entry shows its one frame twice, with
    the textures' bitmaps among the baby's resources. Answers the baby's module."""
    write_baby(root, frames=(0, 0))
    path = root / "Resource/BabyzRez.dll"
    module = PeFile(path)
    entries = {(resource.kind, resource.name): module.get(resource.kind, resource.name)
               for resource in module.resources}
    path.write_bytes(resource_pe({**entries, ("BMP", "HAIR"): HAIR, ("BMP", "SPOTS"): SPOTS,
                                  ("BMP", "CLEAR"): CLEAR})[0])
    return PeFile(path)


def named(item: ET.Element) -> str:
    """A primitive of a prepared frame by what it draws: "ball 1", "paint 1", "line 0 1", "face 0", "iris 4",
    "outline", or its tag for an eye's clip path."""
    if item.get("data-eye"):
        (item,) = item
    for key in ("ball", "paint", "line", "face", "iris", "outline"):
        if item.get(f"data-{key}") is not None:
            return f"{key} {item.get(f'data-{key}')}".strip()
    return item.tag


class SavedSectionTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.folder = TemporaryDirectory()
        cls.addClassCleanup(cls.folder.cleanup)
        cls.module = write_saved_baby(Path(cls.folder.name))
        cls.stock = baby_sections(cls.module, COLORS)

    def test_the_stock_baby_is_drawn_from_babymaster_with_the_sections_of_cu_in_their_place(self):
        master, appearance = lnz_sections(MASTER), lnz_sections(CU)
        self.assertEqual(self.stock, {**master, **appearance})
        # CU's [Move] stands in place of BABYMASTER's, whose [Project Ball] stays, as CU has none.
        self.assertEqual((self.stock["move"], self.stock["project ball"]), (appearance["move"], master["project ball"]))
        self.assertNotEqual(master["move"], appearance["move"])
        for saved in (None, b""):
            self.assertEqual(baby_sections(self.module, COLORS, saved), self.stock)

    def test_each_section_of_a_saved_text_that_reads_takes_the_place_of_the_stock_one(self):
        own = lnz_sections(SAVED)
        self.assertEqual(baby_sections(self.module, COLORS, SAVED), {**self.stock, **own})
        self.assertNotEqual(own["ballz info"], self.stock["ballz info"])
        # Keep the body size changes with the saved skeleton. The portrait's pose stays out.
        more = (SAVED + b"[Key Balls]\n0\n1\n1\n[256 Eyelid Color]\n48\n[Head Rotation Limits]\n-30 35\n"
                b"[Head Tilt Limits]\n-20, 5\n[Thin/Fat]\n0, 5, 5\n[Head Shot]\n1123, -43\n")
        self.assertEqual(baby_sections(self.module, COLORS, more),
                         {**self.stock, **own, "key balls": ["0", "1", "1"], "256 eyelid color": ["48"],
                          "head rotation limits": ["-30 35"], "head tilt limits": ["-20, 5"],
                          "thin/fat": ["0, 5, 5"]})

    def test_a_texture_lock_names_individual_balls_or_the_whole_appearance(self):
        def read(rows):
            return baby_sections(self.module, COLORS, b"[No Texture Rotate]\n" + rows + b"\n")

        self.assertEqual(read(b"0\n644")["no texture rotate"], ["0", "644"])
        self.assertEqual(read(b"-1")["no texture rotate"], ["-1"])
        for bad in (b"", b"-2", b"0\n645", b"1,0", b"1.5", b"-1\n0", b"0\n-1", b"1\n" * 646):
            with self.subTest(bad=bad):
                self.assertEqual(read(bad), self.stock)

    def test_the_two_body_enlargements_are_checked_independently(self):
        feet = b"[Feet Enlargement]\n90\n-10\n"
        own = baby_sections(self.module, COLORS, b"[Head Enlargement]\n95\n20\n" + feet)
        self.assertEqual(own, {**self.stock, "head enlargement": ["95", "20"], "feet enlargement": ["90", "-10"]})
        for bad in (b"120", b"90\n10\n5", b"120\n31", b"90\n-41", b"80\n11.5", b"bad\n20"):
            with self.subTest(bad=bad):
                read = baby_sections(self.module, COLORS, b"[Head Enlargement]\n" + bad + b"\n" + feet)
                self.assertEqual(read, {**self.stock, "feet enlargement": ["90", "-10"]})

    def test_a_saved_section_that_does_not_read_keeps_the_stock_one(self):
        count = len(BALLS)
        unread = (
            b"[Thin/Fat]\n0, 5\n", b"[Thin/Fat]\n-1, -2, 1\n", b"[Thin/Fat]\n1, 0, 0.5\n",
            # [Ballz Info]: another number of rows than the skeleton's balls, a color outside the palette and rows of
            # seven fields.
            b"[Ballz Info]\n45, 244, -1, -1, 3, 0, 8, -1\n",
            b"[Ballz Info]\n" + b"256, 244, -1, -1, -1, 0, 8, -1\n" * count,
            b"[Ballz Info]\n" + b"45, 244, -1, -1, -1, 0, 8\n" * count,
            # [Linez]: a color and an edge color outside the palette, and a draw mode above 3.
            b"[Linez]\n0, 1, 0, 300, 244, 244, 100, 100, 1, 0\n",
            b"[Linez]\n0, 1, 0, -1, 244, 256, 100, 100, 1, 0\n",
            b"[Linez]\n0, 1, 0, -1, 244, 244, 100, 100, 1, 4\n",
            # [Texture List]: a row without a mode.
            b"[Texture List]\n\\art\\hair.bmp\n",
            # [Paint Ballz]: ten fields, a ball the baby does not have, a color outside the palette and no direction.
            b"[Paint Ballz]\n1, 40, 0.3, -0.2, -0.9, 80, -1, 0, -1, 0\n",
            b"[Paint Ballz]\n17, 40, 0.3, -0.2, -0.9, 80, -1, 0, -1, 0, -1\n",
            b"[Paint Ballz]\n1, 40, 0.3, -0.2, -0.9, 256, -1, 0, -1, 0, -1\n",
            b"[Paint Ballz]\n1, 40, 0, 0, 0, 80, -1, 0, -1, 0, -1\n",
            # [Omissions], [Move] and [Project Ball] that name a ball the baby does not have.
            b"[Omissions]\n17\n", b"[Move]\n13, 4, 0, 0\n", b"[Project Ball]\n0, 17, 50\n",
            # One scale, a flag that is no number and a line order that is neither 0 nor 1.
            b"[Default Scales]\n128\n", b"[Draw Small Balls]\nyes\n", b"[Draw Linez Before Ballz]\n2\n",
            # An iris, a key ball and a head that are no ball of the baby, and a face color and an eyelid color outside
            # the palette.
            b"[Eyes]\n2, 3\n4, 13\n", b"[Key Balls]\n0\n13\n", b"[Key Balls]\n13\n",
            b"[Polygons]\n6, 7, 8, 9, 300, -1, -1, 0, -1\n", b"[256 Eyelid Color]\n256\n",
            # A turn of the head with one limit, with both on one side and beyond half a turn.
            b"[Head Rotation Limits]\n35\n", b"[Head Rotation Limits]\n5, 35\n", b"[Head Tilt Limits]\n-20, 130\n")
        for text in unread:
            with self.subTest(text=text):
                self.assertEqual(baby_sections(self.module, COLORS, text), self.stock)
        # The last ball of the baby, added ball 16, is one a section can name.
        for text in (b"[Omissions]\n16\n", b"[Paint Ballz]\n16, 40, 0.3, -0.2, -0.9, 80, -1, 0, -1, 0, -1\n",
                     b"[Linez]\n0, 16, 0, -1, 244, 244, 100, 100, 1, 3\n"):
            with self.subTest(text=text):
                self.assertEqual(baby_sections(self.module, COLORS, text), {**self.stock, **lnz_sections(text)})

    def test_a_saved_eyelash_info_gives_the_lashes_the_page_draws_with_the_lids(self):
        sections = baby_sections(self.module, COLORS, SAVED + LASHES)
        self.assertEqual(sections, {**self.stock, **lnz_sections(SAVED + LASHES)})
        self.assertEqual(sections["eyelash info"], ["3, 7, 2", "20", "40", "60", "6, 7", "8, 9"])
        self.assertEqual(baby_eyelashes(sections, COLORS), LASHED)
        self.assertIsNone(baby_eyelashes(self.stock, COLORS))

        def read(*rows):
            return baby_eyelashes({"eyelash info": list(rows)}, COLORS)

        # A list ends at -1 or at its first item that is no integer, passing over a comma after each item, and a single
        # value is the integer its row starts with (Linez::ReallyLoadLinezFile, VA 0x4bc096).
        self.assertEqual(read("3 7 2 -1 9", "20 apart", "+40", "60", "6,7,", "8 , 9 x 10"), LASHED)
        self.assertEqual(read("3, 7, 2.5, 4", "20", "40", "60", "6", "8")["lengths"], [3, 7, 2])
        # Without a color or without a lash nothing is drawn.
        for rows in (("3, 7, 2", "20", "40", "-1", "6", "8"), ("3, 7, 2", "20", "40", "none", "6", "8"),
                     ("-1, 3, 7", "20", "40", "60", "6", "8")):
            with self.subTest(rows=rows):
                self.assertIsNone(read(*rows))
        # The most the game keeps and draws.
        self.assertEqual(read(", ".join(["3"] * 30), "-64", "40", "255", "0", "644"),
                         {"lengths": [3] * 30, "angle": -64, "spacing": 40, "color": 255, "brows": [[0], [644]]})
        self.assertEqual(read("3, 7", "64", "40", "60", "6", "8")["angle"], 64)
        # Fewer than six rows, a single lash, more than 30 lengths, a spread beyond a quarter turn either way, a color
        # outside the palette and a brow outside the 645 marks are refused, and the stock appearance stays.
        for rows in (("3, 7", "20", "40", "60", "6"), ("5", "20", "40", "60", "6", "8"),
                     (", ".join(["3"] * 31), "20", "40", "60", "6", "8"), ("3, 7", "65", "40", "60", "6", "8"),
                     ("3, 7", "-65", "40", "60", "6", "8"), ("3, 7", "20", "40", "256", "6", "8"),
                     ("3, 7", "20", "40", "60", "645", "8"), ("3, 7", "20", "40", "60", "6", "-2")):
            with self.subTest(rows=rows):
                with self.assertRaises(AssetError):
                    read(*rows)
                text = b"[Eyelash Info]\n" + "\n".join(rows).encode() + b"\n"
                self.assertEqual(baby_sections(self.module, COLORS, text), self.stock)

    def test_the_balls_of_a_section_are_counted_in_the_sections_taken(self):
        # The stock baby has 13 base balls and four added ones. A saved [Add Ball] of five rows makes ball 17, which
        # the saved [Omissions] can then name.
        omitted = b"[Omissions]\n17\n"
        added = b"[Add Ball]\n" + b"1, 0, 0, 0, 45, 244, 0, 0, 0, -1, 9, 8, 0, -1\n" * 5
        self.assertEqual(baby_sections(self.module, COLORS, omitted)["omissions"], self.stock["omissions"])
        self.assertEqual(baby_sections(self.module, COLORS, omitted + added)["omissions"], ["17"])

    def test_a_saved_add_ball_without_the_tears_stays_out_where_the_stock_one_holds_them(self):
        path = Path(self.folder.name) / "crying.dll"
        path.write_bytes(resource_pe({("LNZ", "BABYMASTER"): MASTER, ("LNZ", "CU"): CRYING_CU})[0])
        module = PeFile(path)
        stock = baby_sections(module, COLORS)
        self.assertEqual(len(stock["add ball"]), 18)
        tuft = b"1, 0, -22, 2, 66, 244, 0, 2, 0, -1, 24, 8, 0, -1\n"
        # One section answers the added balls and the tears: a saved one whose tear rows do not read stays out.
        self.assertEqual(baby_sections(module, COLORS, b"[Add Ball]\n" + tuft), stock)
        with_tears = b"[Add Ball]\n" + tuft * 12 + TEARS
        self.assertEqual(baby_sections(module, COLORS, with_tears)["add ball"], lnz_sections(with_tears)["add ball"])
        short = b"[Add Ball]\n" + tuft * 12 + TEARS.replace(b", -1\n", b"\n")
        self.assertEqual(baby_sections(module, COLORS, short)["add ball"], lnz_sections(short)["add ball"])
        missing_group = short.replace(b", 8, 4\n", b", 8\n", 1)
        self.assertEqual(baby_sections(module, COLORS, missing_group), stock)
        # The authored CU holds no tears, so the same section takes its place.
        self.assertEqual(baby_sections(self.module, COLORS, b"[Add Ball]\n" + tuft)["add ball"],
                         lnz_sections(b"[Add Ball]\n" + tuft)["add ball"])

    def test_the_pages_draw_a_texture_on_colors_10_to_229_and_leave_out_what_neither_side_draws(self):
        sections = baby_sections(self.module, COLORS, SAVED)
        textures = baby_textures(self.module, COLORS, sections)
        # The hair recolors and the spots hold transparent pixels.
        self.assertEqual([(texture.width, texture.height, texture.remap, texture.transparent) for texture in textures],
                         [(4, 4, True, False), (8, 4, False, True)])
        self.assertEqual([shown_texture(textures, 0, color) is not None for color in (9, 10, 229, 230, 245)],
                         [False, True, True, False, False])
        # An index outside the list names no texture.
        self.assertEqual([shown_texture(textures, number, 65) is not None for number in (-1, 0, 1, 2)],
                         [False, True, True, False])
        # An entry without its bitmap and an entry of another tile than 256 by 256 pixels draw nothing.
        listed = {"texture list": ["\\art\\missing.bmp 0", "\\art\\hair.bmp 1 64 64", "\\art\\clear.bmp 0"]}
        missing, small, clear = baby_textures(self.module, COLORS, listed)
        self.assertEqual((missing, small), (None, None))
        # The tuft and the spots use their textures. Ball 15 uses plain color 245 and ball 16 is in group 1.
        count = len(BALLS)
        self.assertEqual([(ball.index, ball.parent, ball.diameter, ball.color, ball.texture, ball.fuzz, ball.outline)
                          for ball in baby_attachments(sections, count, COLORS, textures)],
                         [(13, 1, 24, 66, 0, 2, -1), (14, 10, 12, 150, 1, 0, 1), (15, 1, 20, 245, 0, 0, -1)])
        # A ball whose texture is transparent at every pixel shows nothing and is left out, as the stock baby's
        # ball 123 is. The same ball without a texture is drawn.
        for texture, drawn in ((0, [13]), (2, []), (-1, [13])):
            row = f"1, 0, -22, 2, 66, 244, 0, 0, 0, -1, 24, 8, 0, {texture}"
            self.assertEqual([ball.index for ball in baby_attachments({"add ball": [row]}, count, COLORS,
                                                                       [missing, small, clear])], drawn)
        # The paint balls that are drawn: not the one of a negative size, the outlined one and the one wider than
        # its ball.
        self.assertEqual([(paint["ball"], paint["diameterPercent"], paint["fill"], paint["texture"], paint["project"])
                          for paint in baby_paints(sections, count + 4, COLORS)],
                         [(1, 40, 80, 1, True), (1, 30, 90, -1, False), (0, 35, 100, -1, True), (13, 50, 70, 0, True),
                          (1, 20, 120, -1, False), (10, 60, 75, 0, True)])
        # The one of a negative size is a spot of the chicken pox, at its size, which the page draws after the three
        # paint balls drawn before it while the level shows it (babyz/illness.md#the-spots).
        self.assertEqual([(spot["ball"], spot["diameterPercent"], spot["fill"], spot["texture"], spot["at"])
                          for spot in baby_spots(sections, count + 4, COLORS)], [(1, 20, 110, -1, 3)])

    def test_the_spots_are_the_paint_balls_of_a_negative_size_up_to_one_of_size_0_and_seventeen_at_most(self):
        # SetChickenPoxLevel's search ends at a paint ball of size 0. A spot that neither side draws, with an outline
        # mode or wider than its ball, keeps its place as None, and a paint ball that is not drawn counts for no `at`.
        rows = ["1, 40, 0, 0, -1, 80, -1, 0, -1, 0, -1", "1, -20, 0, 0, -1, 110, -1, 0, 1, 0, -1",
                "1, 150, 0, 0, -1, 90, -1, 0, -1, 0, -1", "0, -30, 0, 0, -1, 120, -1, 0, -1, 0, -1",
                "0, -130, 0, 0, -1, 120, -1, 0, -1, 0, -1", "0, 0, 0, 0, -1, 120, -1, 0, -1, 0, -1",
                "0, -30, 0, 0, -1, 120, -1, 0, -1, 0, -1"]
        spots = baby_spots({"paint ballz": rows}, len(BALLS), COLORS)
        self.assertEqual([spot and (spot["ball"], spot["diameterPercent"], spot["at"]) for spot in spots],
                         [None, (0, 30, 1), None])
        # The routine keeps seventeen sizes, so an eighteenth spot is left out. The stock appearance holds none.
        many = baby_spots({"paint ballz": ["1, -10, 0, 0, -1, 80, -1, 0, -1, 0, -1"] * 18}, len(BALLS), COLORS)
        self.assertEqual((len(many), many[-1]["at"]), (17, 0))
        self.assertEqual(baby_spots(self.stock, len(BALLS), COLORS), [])


class SavedLayerTests(unittest.TestCase):
    def test_a_saved_babys_layer_frames_move_by_its_own_moves_and_projections(self):
        # Frame 2 has ball 12 moved by 8, and frame 3 has ball 10 where frame 1 has it, with other frame angles
        # (tests/babyz/test_face_layers.py write_layer_frames). The stock [Project Ball] leaves half of ball 12's
        # move and CU's [Move] shifts ball 10 by 4. The saved rows leave a quarter and shift it by 6.
        with TemporaryDirectory() as folder:
            module = PeFile(write_layer_frames(Path(folder)))
            own = baby_sections(module, COLORS, b"[Move]\n10, 6, 0, 0\n[Project Ball]\n0, 12, 25\n")
            pairs = [(1, 2), (1, 3)]
            stock, saved = layer_frames(module, pairs), layer_frames(module, pairs, own)
        self.assertEqual({pair: moves(text) for pair, text in stock.items()},
                         {"1:2": [(12, 4, 0, 0)], "1:3": [(1, -3, 2, 1), (10, 4, 4, 0)]})
        self.assertEqual({pair: moves(text) for pair, text in saved.items()},
                         {"1:2": [(12, 2, 0, 0)], "1:3": [(1, -3, 2, 1), (10, 6, 6, 0)]})


class SavedBabyPageTests(unittest.TestCase):
    def test_a_saved_tuft_without_a_texture_matches_the_plain_tuft(self):
        tuft = b"1, 0, -22, 2, 66, 244, 0, 2, 0, -1, 24, 8, 0"
        short = SAVED.replace(tuft + b", 0\n", tuft + b"\n")
        plain = SAVED.replace(tuft + b", 0\n", tuft + b", -1\n")
        self.assertNotEqual(short, plain)
        with TemporaryDirectory() as folder:
            root = Path(folder)
            write_saved_baby(root)
            for live in (False, True):
                with self.subTest(live=live):
                    options = {"room_pose": True, "interactive": True, "live": live}
                    actual = entry_pose_view(root, COLORS, 0, 0, 0, saved_appearance=short, **options)
                    self.assertEqual(actual, entry_pose_view(root, COLORS, 0, 0, 0, saved_appearance=plain, **options))
                    if not live:
                        self.assertIn('data-ball="13"', actual)

    def test_a_saved_tuft_can_take_its_radius_from_the_body_in_live_frames(self):
        # The tuft is attached to the head but follows the size of the body.
        tuft = b"1, 0, -22, 2, 66, 244, 0, 2, 0, -1, 24, 8, 0, 0\n"
        sized = SAVED.replace(tuft, tuft[:-1] + b", 0\n")
        self.assertNotEqual(sized, SAVED)
        with TemporaryDirectory() as folder:
            root = Path(folder)
            write_saved_baby(root)
            options = {"room_pose": True, "interactive": True, "saved_appearance": sized}
            prepared = entry_pose_view(root, COLORS, 0, 0, 0, **options)
            live = entry_pose_view(root, COLORS, 0, 0, 0, live=True, **options)
        self.assertIn('data-ball="13"', prepared)
        data = live.split('<script type="application/json" id="baby-live">', 1)[1].split("</script>", 1)[0]
        self.assertEqual(json.loads(data)["balls"][13]["sizeReference"], 0)

    def test_a_saved_text_of_which_no_section_reads_draws_the_stock_baby(self):
        with TemporaryDirectory() as folder:
            root = Path(folder)
            write_saved_baby(root)
            options = {"room_pose": True, "interactive": True}
            for live in (False, True):
                with self.subTest(live=live):
                    stock = entry_pose_view(root, COLORS, 0, 0, 0, live=live, **options)
                    self.assertEqual(entry_pose_view(root, COLORS, 0, 0, 0, live=live,
                                                     saved_appearance=b"[Ballz Info]\n45\n", **options), stock)
                    self.assertEqual('id="baby-live"' in stock, live)

    def test_saved_body_size_adjustments_reach_the_live_form(self):
        with TemporaryDirectory() as folder:
            root = Path(folder)
            write_saved_baby(root)
            page = entry_pose_view(root, COLORS, 0, 0, 0, room_pose=True, interactive=True, live=True,
                                   saved_appearance=SAVED + b"[Thin/Fat]\n0, -3, 7\n2, 0, 10\n")
        data = page.split('<script type="application/json" id="baby-live">', 1)[1].split("</script>", 1)[0]
        self.assertEqual(json.loads(data)["thinFat"], [[0, -3, 7], [2, 0, 10]])

    def test_the_live_form_alone_carries_the_lashes_of_a_saved_appearance(self):
        with TemporaryDirectory() as folder:
            root = Path(folder)
            write_saved_baby(root)
            options = {"room_pose": True, "interactive": True, "live": True}
            pages = [entry_pose_view(root, COLORS, 0, 0, 0, saved_appearance=text, **options)
                     for text in (SAVED, SAVED + LASHES)]
        start = '<script type="application/json" id="baby-live">'
        forms, rests = [], []
        for page in pages:
            before, rest = page.split(start, 1)
            data, after = rest.split("</script>", 1)
            forms.append(json.loads(data))
            rests.append((before, after))
        # The prepared frames and the rest of the page are the same with the lashes, which come with the lids that only
        # the page draws (babyz/live-drawing.md#the-lashes).
        self.assertEqual(rests[1], rests[0])
        plain, lashed = forms
        self.assertNotIn("eyelashes", plain)
        # The spot of the chicken pox goes with the paint balls' fields and its place among them.
        self.assertEqual([(spot["ball"], spot["size"], spot["fill"], spot["fuzz"], spot["texture"], spot["project"],
                           spot["at"]) for spot in plain["spots"]], [(1, 20, 110, 0, None, True, 3)])
        self.assertEqual(lashed.pop("eyelashes"), LASHED)
        self.assertEqual(lashed, plain)


@unittest.skipUnless(NODE, "Node.js draws the saved baby's live frames with web/babyz/live-models.mjs")
class SavedBabyDrawingTests(unittest.TestCase):
    def test_the_page_draws_a_saved_baby_live_as_its_prepared_frames(self):
        with TemporaryDirectory() as folder:
            root = Path(folder)
            write_saved_baby(root)
            options = {"room_pose": True, "interactive": True}
            stock = entry_pose_view(root, COLORS, 0, 0, 0, **options)
            options["saved_appearance"] = SAVED
            prepared = entry_pose_view(root, COLORS, 0, 0, 0, **options)
            turned = entry_pose_view(root, COLORS, 0, 0, 0, entry_rotation=30, **options)
            live = entry_pose_view(root, COLORS, 0, 0, 0, live=True, **options)
        form = live_form(self, prepared, live)
        numbers = live_frame_numbers(self, prepared, live, form)
        self.assertEqual(numbers, {"entry-reference-0": "0", "entry-reference-1": "0"})
        self.assertIs(form["outline"], True)

        # The form holds a bitmap once for each way a color recolors it, however many balls, paint balls and frames
        # show it: the hair for the head's color 65, the tuft's 66 and the two paint balls' 70 and 75, and the
        # spots, which do not recolor, once for the ball and the paint ball that show them.
        self.assertEqual([(texture["width"], texture["height"]) for texture in form["textures"]],
                         [(4, 4), (8, 4), (4, 4), (4, 4), (4, 4)])
        self.assertEqual([ball["texture"] for ball in form["balls"]], [None, 2, *[None] * 11, 0, 1, None, None])
        self.assertEqual([(paint["ball"], paint["size"], paint["fill"], paint["fuzz"], paint["texture"],
                           paint["project"]) for paint in form["paintBalls"]],
                         [(1, 40, 80, 0, 1, True), (1, 30, 90, 2, None, False), (0, 35, 100, 0, None, True),
                          (13, 50, 70, 0, 3, True), (1, 20, 120, 0, None, False), (10, 60, 75, 0, 4, True)])
        # Balls 12 and 15 name the hair on color 245 and are drawn plain. Ball 16 is in group 1.
        self.assertEqual([(ball["diameter"], ball["shown"]) for ball in form["balls"][12:]],
                         [(16, True), (24, True), (12, True), (20, True), (0, False)])
        self.assertEqual(form["attached"], {"13": [1, 0, -22, 2], "14": [10, 8, 0, -4], "15": [1, 4, 8, 10]})
        self.assertEqual((form["balls"][0]["outline"], form["balls"][13]["fuzz"], form["balls"][14]["outline"]),
                         (3, 2, 1))
        # The lines keep their draw modes. The line of outline mode 2 draws nothing and is left out.
        self.assertIs(form["drawLinesBeforeBalls"], True)
        self.assertEqual([(line["start"], line["end"], line["fill"], line["mode"]) for line in form["lines"]],
                         [(0, 1, -1, 0), (1, 10, -1, 3), (0, 10, 100, 2), (14, 1, -1, -1), (1, 13, -2, 1),
                          (2, 6, 240, 1), (1, 4, -1, -1)])

        groups = frames_of(prepared)
        group = groups["entry-reference-0"]
        self.assertNotEqual(ET.tostring(group), ET.tostring(frames_of(stock)["entry-reference-0"]))
        # The prepared frame in drawing order, deepest ball first. The line of mode 0 lies under its first ball and
        # the default one, by [Draw Linez Before Ballz], under the head. The line of mode 2 follows its first ball,
        # the body, with the hand not drawn yet, and the line of mode 3 its second ball, the hand, with the head not
        # drawn yet. The lines of mode 1 follow both their balls. A ball's paint balls follow it from the last row.
        self.assertEqual([named(item) for item in primitives(group)],
                         ["line 0 1", "ball 0", "paint 0", "line 0 10", "ball 12", "ball 10", "paint 10", "line 1 10",
                          "line 14 1", "ball 1", "paint 1", "paint 1", "paint 1", "ball 14", "ball 13", "paint 13",
                          "line 1 13", "ball 2", "clipPath", "iris 4", "ball 3", "clipPath", "iris 5", "line 2 6",
                          "face 0", "outline"])
        # The palette indices that each ball, paint ball and line of the frame shows.
        drawn = {}
        for item in primitives(group):
            if item.get("data-ball") or item.get("data-paint") or item.get("data-line"):
                drawn.setdefault(named(item), []).append({COLORS.index(path.get("fill"))
                                                          for path in item.iter("path")})
        hair, spots = set(range(60, 70)), set(range(70, 80))
        # The body's outline of two pixels, and ball 12 in its own color.
        self.assertEqual((drawn["ball 0"], drawn["ball 12"]), ([{45, 244}], [{245}]))
        # The head shows the hair in the ten colors of its color 65 with its outline, the tuft in those of 66, and
        # the spotted ball the spots' own indices with its outline and nothing of its color 150 where the texture is
        # transparent.
        self.assertEqual(drawn["ball 1"], [{*range(61, 70), 244}])
        self.assertEqual(drawn["ball 13"], [set(range(62, 70))])
        self.assertEqual(len(drawn["ball 14"]), 1)
        self.assertLessEqual(drawn["ball 14"][0], spots | {244})
        self.assertLess({244}, drawn["ball 14"][0])
        # The head's paint balls, from the last row: the one at its side, the fuzzy one and the one with the spots,
        # of whose color 80 nothing shows. The paint balls on the tuft and on the hand show the hair in the colors of
        # their own colors 70 and 75.
        side, fuzzy, spotted = drawn["paint 1"]
        self.assertEqual((side, fuzzy), ({120}, {90}))
        self.assertTrue(spotted and spotted <= spots)
        self.assertEqual((drawn["paint 0"], drawn["paint 13"], drawn["paint 10"]),
                         ([{100}], [set(range(70, 76))], [set(range(71, 80))]))
        # A line in the color of one of its balls shows that ball's texture: the head's, the spotted ball's and, for
        # the color -2, its second ball's, the tuft's.
        self.assertEqual((drawn["line 0 10"], drawn["line 2 6"]), ([{100}], [{240}]))
        self.assertTrue(drawn["line 1 10"][0] <= hair and drawn["line 1 13"][0] <= hair)
        self.assertTrue(drawn["line 14 1"][0] <= spots)
        # The right iris has a ring of two pixels in its outline color around its own color, as its outline mode 3
        # asks. The left one's ring of three pixels is as wide as the iris, which is drawn in the ring's color.
        self.assertEqual([(iris["iris"], iris["radius"], iris["color"], iris["ring"])
                          for iris in prepared_frame(group)["irises"]],
                         [(4, 3, COLORS[200], (COLORS[134], 2)), (5, 3, COLORS[134], (None, 0))])

        # The page's drawing of each frame is its prepared picture, unturned and at a turn, which also turns the
        # textures' windows and the paint balls.
        names = sorted(numbers)
        for yaw, view in ((0, prepared), (30, turned)):
            drawings = live_drawings(form, [numbers[name] for name in names], yaw=yaw)
            for name, drawing in zip(names, drawings, strict=True):
                with self.subTest(yaw=yaw, group=name):
                    compare_frame(self, drawing, frames_of(view)[name])
        self.assertNotEqual(ET.tostring(frames_of(turned)["entry-reference-0"]), ET.tostring(group))

    def test_a_tuft_with_a_negative_radius_offset_matches_the_prepared_pose(self):
        tuft = b"1, 0, -22, 2, 66, 244, 0, 2, 0, -1, 24, 8, 0, 0"
        style = SAVED.replace(tuft, b"1, 0, -22, 2, 66, 244, 0, 2, 0, -1, -3, 8, 0, 0, 0")
        with TemporaryDirectory() as folder:
            root = Path(folder)
            write_saved_baby(root)
            options = {"room_pose": True, "interactive": True, "saved_appearance": style}
            prepared = entry_pose_view(root, COLORS, 0, 0, 0, **options)
            live = entry_pose_view(root, COLORS, 0, 0, 0, live=True, **options)
        form = live_form(self, prepared, live)
        self.assertEqual(form["balls"][13]["sizeReference"], 0)
        compare_frame(self, live_drawings(form, ["0"])[0], frames_of(prepared)["entry-reference-0"])

    def test_a_strand_with_a_missing_bitmap_and_a_plain_color_both_show_the_saved_fill(self):
        # Move ball 15 out from behind the head so it contributes visible pixels.
        style = SAVED.replace(b"1, 4, 8, 10, 245", b"1, 92, 8, 10, 245").replace(b"hair.bmp", b"absent.bmp")
        with TemporaryDirectory() as folder:
            root = Path(folder)
            write_saved_baby(root)
            options = {"room_pose": True, "interactive": True, "saved_appearance": style}
            prepared = entry_pose_view(root, COLORS, 0, 0, 0, **options)
            live = entry_pose_view(root, COLORS, 0, 0, 0, live=True, **options)
        form = live_form(self, prepared, live)
        group = frames_of(prepared)["entry-reference-0"]
        for index, fill in ((13, 66), (15, 245)):
            ball = next(item for item in primitives(group) if item.get("data-ball") == str(index))
            self.assertEqual({COLORS.index(path.get("fill")) for path in ball.iter("path")}, {fill})
            self.assertIsNone(form["balls"][index]["texture"])
        compare_frame(self, live_drawings(form, ["0"])[0], group)

    def test_the_head_and_its_tuft_can_turn_without_turning_their_textures(self):
        with TemporaryDirectory() as folder:
            root = Path(folder)
            write_saved_baby(root)
            options = {"room_pose": True, "interactive": True, "saved_appearance": SAVED}
            moving = entry_pose_view(root, COLORS, 0, 0, 0, entry_rotation=30, **options)
            options["saved_appearance"] += b"[No Texture Rotate]\n1\n13\n"
            prepared = entry_pose_view(root, COLORS, 0, 0, 0, entry_rotation=30, **options)
            live = entry_pose_view(root, COLORS, 0, 0, 0, live=True, **options)
        form = live_form(self, prepared, live)
        self.assertEqual(form["fixedTextures"], [1, 13])
        group = "entry-reference-0"
        expected = frames_of(prepared)[group]
        self.assertNotEqual(ET.tostring(expected), ET.tostring(frames_of(moving)[group]))
        compare_frame(self, live_drawings(form, ["0"], yaw=30)[0], expected)

    def test_a_saved_babys_head_turns_within_its_own_limits_with_its_textures_and_paint_balls(self):
        with TemporaryDirectory() as folder, patch("tests.babyz.test_baby_drawing.MASTER", MASTER + HEAD):
            root = Path(folder)
            write_saved_baby(root)
            options = {"room_pose": True, "interactive": True,
                       "saved_appearance": SAVED + b"[Head Rotation Limits]\n-30 25\n"}
            prepared = entry_pose_view(root, COLORS, 0, 0, 0, **options)
            live = entry_pose_view(root, COLORS, 0, 0, 0, live=True, **options)
            turns = [(0, (25, 0, 0)), (0, (-30, 20, 6)), (-20, (18, -20, 0))]
            views = [entry_pose_view(root, COLORS, 0, 0, 0, entry_rotation=yaw, head_turn=head, **options)
                     for yaw, head in turns]
        form = live_form(self, prepared, live)
        # The tuft on the head turns with it, and so does the spotted ball on the hand, whose row names the head.
        self.assertEqual(form["head"], {"neck": 0, "balls": [*range(1, 10), 13, 14, 15, 16], "yaw": [-30, 25],
                                        "pitch": [-20, 25]})
        for (yaw, head), view in zip(turns, views, strict=True):
            with self.subTest(yaw=yaw, head=head):
                compare_frame(self, live_drawings(form, ["0"], yaw, head_turn=head)[0],
                              frames_of(view)["entry-reference-0"])


if __name__ == "__main__":
    unittest.main()
