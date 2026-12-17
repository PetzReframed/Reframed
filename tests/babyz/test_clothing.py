"""The flat garments on the pages, from authored clothing modules (tools/babyz/clothing.py,
babyz/clothing.md#in-the-browser): the description's conversion, the rows of a baby that wears garments, and the live
drawing of a dressed baby, which shows what its prepared frames show."""
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from server.petz.assets import AssetError
from tests.babyz.clothing_fixture import write_garment
from tests.babyz.test_baby_drawing import COLORS
from tests.babyz.test_doll_drawing import NODE
from tests.babyz.test_live_models import compare_frame, frames_of, live_drawings, live_form, live_frame_numbers
from tests.babyz.test_saved_appearance import SAVED, write_saved_baby
from tools.babyz.clothing import Garment, dressed_sections, read_garment, read_garments, saved_clothes
from tools.babyz.pose_preview import entry_pose_view

# A shirt for the authored baby's head, ball 1, and its hand, ball 10, with a texture for the hand, which recolors by
# the hand's color, and a paint ball with another on it, and pants for its body, ball 0.
SHIRT = {"balls": ("1 60 53 0 -1 2 0 -1", "10, 70, 244, 2, 1, -1, 0, 1"), "textures": (r"\art\spots.bmp 0",
         r"\art\hair.bmp 1"), "paints": ("10 50 0 0 -1 80 -1 0 -1 0 0",)}
PANTS = {"balls": ("0 90 53 0 -1 4 0 -1",)}


class GarmentTests(unittest.TestCase):
    def setUp(self):
        folder = TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.root = Path(folder.name)

    def garment(self, *args, **options) -> Garment | None:
        write_garment(self.root, "Plaid Shirt", "Clot_Shirt", *args, **options)
        return read_garment(self.root / "Resource/Clothes/Plaid Shirt.clo")

    def test_a_flat_description_gives_its_kind_and_rows(self):
        # FlatClothingInfo::Parse (VA 0x43d40b) changes the colors 0, 255, 8 and 9 of a ball and of its outline.
        self.assertEqual(self.garment("Shirt", ("4, 0, 255, 1, 0, -2, 3, 0", "5 8 9 0 -2 0 0 -1"),
                                      (r"\art\plaid.bmp 1 32 32",), ("4 20 0 0 -1 150 -1 0 -1 0 0",)),
                         Garment(6, [r"\art\plaid.bmp 1 32 32"],
                                 [(4, 0xf4, 0xf5, 1, 0, -2, 3, 0), (5, 0xf8, 7, 0, -2, 0, 0, -1)],
                                 ["4 20 0 0 -1 150 -1 0 -1 0 0"]))

    def test_an_added_garment_is_left_out_and_an_unsupported_one_refused(self):
        self.assertIsNone(self.garment("Hat", (), section="[Add Clothing]"))
        for kind, balls, paints in (("Scarf", ("4 1 2 0 0 0 0 -1",), ()), ("Shirt", ("4 1 2 0 0 0 0",), ()),
                                    ("Shirt", ("4 1 2 0 2 0 0 -1",), ()),
                                    ("Shirt", ("4 1 2 0 0 0 0 -1", "4 1 2 0 0 0 0 -1"), ()),
                                    ("Shirt", ("4 1 2 0 0 0 0 -1",), ("3 20 0 0 -1 150 -1 0 -1 0 0",))):
            with self.subTest(kind=kind, balls=balls, paints=paints), self.assertRaises(AssetError):
                self.garment(kind, balls, paints=paints)
        # A module that does not convert does not keep the others from the pages.
        write_garment(self.root, "Blue Socks", "Clot_Socks", "Socks", ("59 1 2 0 0 0 0 -1",))
        self.assertEqual(list(read_garments(self.root)), ["Blue Socks"])
        self.assertEqual(read_garments(self.root, ["Plaid Shirt"]), {})

    def test_a_worn_garment_restyles_its_balls_and_brings_its_textures_and_paint_balls(self):
        rows = ["45, 244, 7, 3, 1, 2, 8, 0"] * 71
        sections = {"ballz info": [*rows[:8], "33, 244, 7, 3, 1, 2, 8, 0", *rows[9:]], "texture list": ["skin.bmp 1"],
                    "paint ballz": ["4, 10, 0, 0, -1, 90, -1, 0, -1, 0, -1", "5, 10, 0, 0, -1, 90, -1, 0, -1, 0, 0"]}
        shirt = Garment(6, ["plaid.bmp 0", "dots.bmp 0"], [(4, 60, 53, 0, -1, -3, 1, 1)],
                        ["4 20 0 0 -1 80 -1 0 -1 0 1"])
        dressed = dressed_sections(sections, [shirt])
        # The ball keeps its third field, the speckle color, and its size difference gains the garment's. Its texture
        # numbers count on from the baby's own list.
        self.assertEqual(dressed["ballz info"][4], "60, 53, 7, 0, -1, -1, 1, 2")
        self.assertEqual(dressed["texture list"], ["skin.bmp 1", "plaid.bmp 0", "dots.bmp 0"])
        self.assertEqual(dressed["paint ballz"], [sections["paint ballz"][1], "4, 20, 0, 0, -1, 80, -1, 0, -1, 0, 2"])
        # Without a garment of kinds 1 to 5 the diaper's balls have the color of ball 8 (VA 0x598802).
        bare = {ball for ball, row in enumerate(dressed["ballz info"]) if row.startswith("33,")}
        self.assertEqual(bare, {8, 66, 67, 70})
        for kind in range(1, 6):
            worn = dressed_sections(sections, [Garment(kind, [], [(1, 60, 53, 0, -1, 0, 1, -1)], [])])
            self.assertEqual(worn["ballz info"][66], rows[66])
        with self.assertRaises(AssetError):
            dressed_sections(sections, [Garment(6, [], [(71, 60, 53, 0, -1, 0, 1, -1)], [])])

    def test_a_ball_that_names_an_entry_past_the_babys_textures_stays_plain(self):
        sections = {"ballz info": [f"15, 53, 0, 0, -1, 1, 1, {texture}" for texture in range(3)],
                    "texture list": ["own.bmp 0"]}
        dressed = dressed_sections(sections, [Garment(6, ["one.bmp 0", "two.bmp 0"],
                                                      [(0, 60, 53, 0, -1, 0, 1, 1)], [])])
        self.assertEqual([int(row.split(",")[7]) for row in dressed["ballz info"]], [2, -1, -1])

    def test_a_saved_baby_wears_the_garments_of_its_records(self):
        cache, end = b"[Texture List]", b"\0\xaa\xcc\xbb\x03"

        def body(records: dict[int, str]) -> bytes:
            garments = [b"".join((kind.to_bytes(4, "little"),
                                  f"\\Resource\\Clothes\\{records[kind]}.clo".encode().ljust(64, b"\0"),
                                  b"\\Art\\any.clz".ljust(128, b"\0"))) if kind in records else bytes(196)
                        for kind in range(21)]
            return b"pfmagic1\0" + (cache + end) * 2 + b"four" + b"".join(garments)

        self.assertEqual(saved_clothes(body({1: "Blue Diaper", 6: "Plaid Shirt", 9: "Hat"}), cache),
                         ["Blue Diaper", "Plaid Shirt"])
        self.assertEqual(saved_clothes(body({5: "Plain Pants", 7: "Blue Socks"}), cache), ["Plain Pants", "Blue Socks"])
        # Nothing over the diaper's balls: the baby gets the White Diaper as it arrives (VA 0x58e93a).
        self.assertEqual(saved_clothes(body({7: "Blue Socks"}), cache), ["Blue Socks", "White Diaper"])
        self.assertEqual(saved_clothes(b"a body without caches", None), ["White Diaper"])

    @unittest.skipUnless(NODE, "Node.js draws the dressed baby with web/babyz/live-models.mjs")
    def test_the_page_draws_a_dressed_baby_live_as_its_prepared_frames(self):
        write_saved_baby(self.root)
        write_garment(self.root, "Plaid Shirt", "Clot_Shirt", "Shirt", **SHIRT)
        write_garment(self.root, "Plain Pants", "Clot_Pants", "Pants", **PANTS)
        options = {"room_pose": True, "interactive": True, "saved_appearance": SAVED}
        bare = entry_pose_view(self.root, COLORS, 0, 0, 0, worn=(), **options)
        views = {}
        for worn in (("Plaid Shirt",), ("Plaid Shirt", "Plain Pants"), ("Plain Pants", "Plaid Shirt")):
            with self.subTest(worn=worn):
                prepared = entry_pose_view(self.root, COLORS, 0, 0, 0, worn=worn, **options)
                live = entry_pose_view(self.root, COLORS, 0, 0, 0, worn=worn, live=True, **options)
                form = live_form(self, prepared, live)
                self.assertEqual((form["clothing"]["worn"], list(form["clothing"]["garments"])),
                                 (list(worn), sorted(worn)))
                numbers = live_frame_numbers(self, prepared, live, form)
                groups = frames_of(prepared)
                for name, drawing in zip(numbers, live_drawings(form, list(numbers.values())), strict=True):
                    compare_frame(self, drawing, groups[name])
                # The form keeps the undressed baby, so that the page can take the garments off.
                undressed = entry_pose_view(self.root, COLORS, 0, 0, 0, worn=(), live=True, **options)
                naked = live_form(self, bare, undressed)
                self.assertNotIn("clothing", naked)
                rest = {"clothing": None, "origin": None}
                self.assertEqual({**form, **rest}, {**naked, **rest})
                views[worn] = groups["entry-reference-0"]
        one, both, turned = (json.dumps([child.attrib for child in group]) for group in views.values())
        self.assertNotEqual(one, both)
        self.assertEqual(both, turned)

    def test_a_worn_garment_the_installation_lacks_is_left_out(self):
        write_saved_baby(self.root)
        options = {"room_pose": True, "interactive": True}
        self.assertEqual(entry_pose_view(self.root, COLORS, 0, 0, 0, **options),
                         entry_pose_view(self.root, COLORS, 0, 0, 0, worn=(), **options))


if __name__ == "__main__":
    unittest.main()
