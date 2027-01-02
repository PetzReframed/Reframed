"""The category closets on authored modules (babyz/rooms.md#the-closets)."""

import json
from pathlib import Path
import re
from tempfile import TemporaryDirectory
import unittest

from server.petz.assets import PeFile
from tests.babyz.test_kitchen_scene import COLORS, filmstrip, string_block
from tests.babyz.test_room_inventory import catalogue
from tests.petz.fixtures.resource_pe import resource_pe
from tools.babyz.closet import (CLOSETS, Entry, closet_entries, closet_order, closet_scripts, closet_search_bar,
                                garment_category, placed, room_closets, scroll_limit)
from tools.babyz.clothing import KINDS, AddedGarment, Garment

# The Attic's buttons as the installed filmstrip draws them. The room moves the Up button's right edge and the Down
# button's left edge in by 3 (Attic RVA 0x1ac5).
BUTTONS = filmstrip("ATTIC_CLOSET_BUTTONS", (
    ("Up_Lit", (220, 124, 242, 151), 1), ("Up_Depressed", (220, 124, 242, 151), 2),
    ("Down_Lit", (236, 124, 262, 151), 3), ("Down_Depressed", (236, 124, 262, 151), 4)))
CLOSET = filmstrip("ATTIC_CLOSET", (("EntireArea", (100, 50, 260, 300), 5),))


class ClosetTests(unittest.TestCase):
    def setUp(self):
        temp = TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        toys = self.root / "Resource/Toyz"
        toys.mkdir(parents=True)
        # Ten Attic toys with IDs 10000 to 10009, the highest a Rubber Star Ball. Each away filmstrip has a decoy
        # frame, AwayA and one more frame. A toy of another closet and a clothing ID stay out.
        self.names = [f"Toy {number}" for number in range(9)] + ["Rubber Star Ball"]
        for number, name in enumerate(self.names):
            strip = f"TOY_{number}"
            (toys / f"{name}.toy").write_bytes(resource_pe({
                (10, 1003): catalogue((f"Sprite_{number}", 10000 + number, 0x40003)),
                (6, 63): string_block(strip.title()),
                **filmstrip(strip + "_AWAY", (("", (0, 0, 2, 2), 6), ("AwayA", (0, 0, 4, 6), 7),
                                              ("", (0, 0, 6, 8), 8)))})[0])
        (toys / "Ball.toy").write_bytes(resource_pe({(10, 1003): catalogue(("Sprite_Ball", 10090, 0x1001))})[0])
        (toys / "Hat.toy").write_bytes(resource_pe({(10, 1003): catalogue(("Sprite_Hat", 15001, 0x40001))})[0])

    def room(self, entries) -> PeFile:
        path = self.root / "Resource/Area/Attic.env"
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(resource_pe(entries)[0])
        return PeFile(path)

    def test_the_order_puts_new_entries_between_the_halves_of_the_saved_ones(self):
        entries = [Entry(Path(name), name, 0, 0) for name in "abcde"]
        self.assertEqual([entry.native for entry in closet_order(entries, [])], list("abcde"))
        # Of the three saved entries the first two come first, then the new ones, then the third.
        self.assertEqual([entry.native for entry in closet_order(entries, ["e", "b", "d", "z"])], list("bdace"))
        keys = self.root / "Resource/Keys"
        keys.mkdir(parents=True)
        saved = [f"\\Resource\\Toyz\\{name}.toy" for name in ("Toy 8", "Toy 7", "Toy 6")]
        (keys / "Toy Closet's NameInfo.lkv").write_bytes(b"".join(name.encode().ljust(260, b"\0") for name in saved))
        self.assertEqual([entry.path.stem for entry in closet_entries(self.root, CLOSETS["attic-closet"])],
                         ["Toy 8", "Toy 7", "Rubber Star Ball", *(f"Toy {number}" for number in range(5, -1, -1)),
                          "Toy 6"])

    def test_each_visible_class_uses_its_own_away_strip_and_hand_model(self):
        # On a modified catalogue the seed too can have the Attic's bit. Its higher ID puts it before its box.
        path = self.root / "Resource/Toyz/Daisy Seeds.toy"
        box = filmstrip("SBOX_D1_AWAY", (("AwayA", (0, 0, 30, 30), 10),))
        seed = filmstrip("SEED_D1_AWAY", (("", (0, 0, 3, 3), 11), ("AwayA", (1, 2, 7, 12), 12)))
        records = catalogue(("Sprite_SBox_D1", 10064, 0x40003), ("Sprite_Seed_D1", 10065, 0x40001))
        path.write_bytes(resource_pe({(10, 1003): records, (6, 63): string_block("SBox_D1"), **box, **seed})[0])
        room = self.room(CLOSET)
        view = room_closets(self.root, "Attic", room, COLORS, 400, 300, ["Daisy Seeds"])
        self.assertIn('data-keeps="daisy-seed,daisy-seeds"', view)
        self.assertIn('data-closet-item="daisy-seeds-1" data-slot="0" data-entry="0" data-takes="daisy-seed" '
                      'href="#attic-closet-0-1" transform="translate(131 119)"', view)
        self.assertIn('data-closet-item="daisy-seeds" data-slot="1" data-entry="1" data-takes="daisy-seeds" '
                      'href="#attic-closet-1-0" transform="translate(166 101)"', view)
        # An unloaded second strip still occupies its catalogue place. It cannot borrow the box's picture.
        path.write_bytes(resource_pe({(10, 1003): records, (6, 63): string_block("SBox_D1"), **box})[0])
        view = room_closets(self.root, "Attic", room, COLORS, 400, 300, ["Daisy Seeds"])
        self.assertNotIn('data-closet-item="daisy-seeds-1"', view)
        self.assertIn('data-closet-item="daisy-seeds" data-slot="1" data-entry="1"', view)

    def test_filtering_the_primary_class_does_not_renumber_or_give_it_for_an_extra_entry(self):
        path = self.root / "Resource/Toyz/Flowers.toy"
        path.write_bytes(resource_pe({
            (10, 1003): catalogue(("Sprite_Bowl_F1", 10050, 1), ("Sprite_BFly_X1", 10051, 0x40001)),
            (6, 63): string_block("Bowl_F1"),
            **filmstrip("BFLY_X1_AWAY", (("AwayA", (1, 2, 7, 12), 12),))})[0])
        view = room_closets(self.root, "Attic", self.room(CLOSET), COLORS, 400, 300, ["Flowers"])
        self.assertIn('data-closet-item="flowers-1" data-slot="0" data-entry="0" href="#attic-closet-0-0"', view)
        self.assertNotIn('data-takes="flowers"', view)
        self.assertNotIn('data-keeps="flowers"', view)

    def test_the_limit_and_where_a_frame_stands(self):
        attic = CLOSETS["attic-closet"]
        # Rows of three, three shown: ten entries need four rows, so two positions.
        self.assertEqual([scroll_limit(count, attic) for count in (0, 7, 9, 10, 19)], [-2, 1, 1, 2, 5])
        frame = {"left": -3, "top": 1, "right": 4, "bottom": 6}
        # Middles halved toward zero: the slot's 135 and the frame's 0.
        self.assertEqual(placed(frame, (112, 54, 158, 131), True), (135, 125))
        self.assertEqual(placed(frame, (112, 54, 158, 131), False), (135, 53))

    def test_a_room_closet_draws_every_position_and_its_buttons(self):
        view = room_closets(self.root, "Attic", self.room({**CLOSET, **BUTTONS}), COLORS, 400, 300,
                            ["Rubber Star Ball", "Rattle"])
        self.assertTrue(view.startswith(
            '<svg class="closet-contents" id="attic-closet" data-room-closet="" viewBox="0 0 400 300" '
            'data-slots="112,54,158,131;159,54,204,131;205,54,249,131;114,138,160,215;161,138,206,214;'
            '207,138,251,213;117,223,162,289;163,222,207,287;208,221,252,285" data-columns="3" data-limit="2" '
            # The authored ball's flags hold the Attic's category, so the closet takes it back over its EntireArea
            # frame. The page carries no Rattle module here.
            'data-keeps="star-ball" data-drop="100,50,260,300"><defs>'))
        # The first position shows the highest IDs, each row its own frame past AwayA: row 0 AwayA, row 1 the next
        # frame and row 2 the same, the last. The second position brings entries 3 to 9 a row up, hidden at first.
        self.assertIn('<use data-closet-item="rubber-star-ball" data-slot="0" data-entry="0" data-takes="star-ball" '
                      'href="#attic-closet-0-1" transform="translate(133 125)"/>', view)
        self.assertIn('<use data-closet-item="toy-6" data-slot="3" data-entry="3" href="#attic-closet-3-2" '
                      'transform="translate(134 207)"/>', view)
        self.assertIn('<use data-closet-item="toy-6" data-slot="0" data-entry="3" href="#attic-closet-3-1" '
                      'transform="translate(133 125)" display="none"/>', view)
        self.assertIn('<use data-closet-item="toy-0" data-slot="6" data-entry="9" href="#attic-closet-9-2" ', view)
        self.assertEqual(view.count("<use "), 16)
        # Each entry defines one image of every away offset any row can show so filtered results draw at any row.
        self.assertEqual(view.count('<g id="attic-closet-'), 20)
        catalog_json = re.search(r'<script type="application/json" data-closet-catalog="attic-closet">(.*?)</script>', view)[1]
        catalog = json.loads(catalog_json)
        self.assertTrue(catalog["standing"])
        self.assertEqual(len(catalog["entries"]), 10)
        self.assertEqual(catalog["entries"][0]["name"], "Rubber Star Ball")
        self.assertEqual(catalog["entries"][0]["takes"], "star-ball")
        self.assertIn('id="attic-closet-search"', view)
        self.assertIn('data-closet-search="attic-closet"', view)
        self.assertIn('data-closet-search-empty="attic-closet-search"', view)
        self.assertIn('<g data-closet-button="up" data-hit="220,124,239,151"><image data-button-state="1" '
                      'display="none" x="220" y="124"', view)
        self.assertIn('<g data-closet-button="down" data-hit="239,124,262,151">', view)
        self.assertEqual(view.count('data-button-state="2"'), 2)
        # Without its toys and its buttons a closet gives nothing, and a room without the closet's filmstrip none.
        for path in (self.root / "Resource/Toyz").iterdir():
            path.unlink()
        self.assertEqual(room_closets(self.root, "Attic", self.room(CLOSET), COLORS, 400, 300, []), "")
        self.assertIn('data-closet-button="up"', room_closets(self.root, "Attic", self.room({**CLOSET, **BUTTONS}),
                                                              COLORS, 400, 300, []))
        self.assertEqual(room_closets(self.root, "Attic", self.room(BUTTONS), COLORS, 400, 300, []), "")

    def test_the_closets_sound_once_and_run_the_shared_module(self):
        scripts = closet_scripts(self.root, "1033")
        # The authored installation has no recordings.
        self.assertIn('<script type="application/json" id="closet-audio">{}</script>', scripts)
        self.assertIn('if (!document.documentElement.hasAttribute("data-closet-sounds")) {', scripts)
        self.assertIn('document.addEventListener("babyz-closet-scroll", () => playFoley(closetSounds, "scroll", 0));',
                      scripts)
        self.assertTrue(scripts.endswith('<script type="module">import "babyz-module/babyz/closet.mjs";</script>'))

    def test_garment_categories_and_search_bar_markup(self):
        flat = lambda name: Garment(KINDS.index(name) + 1, [], [], [])
        added = lambda name, parent: AddedGarment(KINDS.index(name) + 1, [], parent, (256, 256, 0), [], [])
        self.assertEqual(garment_category(flat("Shirt")), "shirts")
        self.assertEqual(garment_category(flat("Onesie")), "onesies")
        self.assertEqual(garment_category(flat("Pants")), "pants")
        self.assertEqual(garment_category(flat("Jumper")), "jumpers")
        self.assertEqual(garment_category(flat("Coveralls")), "coveralls")
        self.assertEqual(garment_category(flat("Socks")), "socks")
        self.assertEqual(garment_category(flat("Diaper")), "diapers")
        self.assertEqual(garment_category(added("Hat", 63)), "hats")
        self.assertEqual(garment_category(added("Hat2", 81)), "accessories")
        self.assertEqual(garment_category(added("Glasses", 83)), "glasses")
        self.assertEqual(garment_category(added("NoseThing", 81)), "accessories")
        self.assertEqual(garment_category(added("Tail", 70)), "accessories")
        self.assertEqual(garment_category(Garment(99, [], [], [])), "other")

        self.assertEqual(closet_search_bar("Nursery"), "")
        kitchen = closet_search_bar("Kitchen")
        self.assertIn('data-closet-door="kitchen-closet" hidden', kitchen)
        self.assertIn('data-closet-theme="kitchen"', kitchen)
        self.assertIn('data-closet-search-toggle=""', kitchen)
        self.assertIn('data-closet-search-panel=""', kitchen)
        self.assertNotIn("<div", kitchen)
        clothes = closet_search_bar("Clothes Closet", {"hats", "shirts"})
        self.assertIn('data-closet-search="clothes-closet,bottom-clothes-closet,socks-closet,misc-closet,diaper-closet"',
                      clothes)
        self.assertIn('data-closet-search-toggle=""', clothes)
        self.assertIn('data-closet-search-panel=""', clothes)
        self.assertIn('<option value="">All clothes</option>', clothes)
        self.assertIn('<option value="shirts">Shirts</option>', clothes)
        self.assertIn('<option value="hats">Hats</option>', clothes)
        self.assertNotIn('<option value="socks">', clothes)


if __name__ == "__main__":
    unittest.main()
