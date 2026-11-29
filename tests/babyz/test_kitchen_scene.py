"""The prepared Kitchen from authored resources: props, first fill, magnets, high chair, page and feeding parts
(babyz/kitchen.md, babyz/feeding.md)."""

import json
from pathlib import Path
import re
import struct
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

from server.petz.assets import PeFile
from tests.babyz.test_care_fields import authored_save
from tests.babyz.test_nursery_inventory import pcm_clip
from tests.babyz.test_nursery_props import MILK, bitmap, single_pose
from tests.petz.fixtures.resource_pe import resource_pe
from tools.babyz.kitchen_browser import write_kitchen_page
from tools.babyz.kitchen_feeding import care_output
from tools.babyz.kitchen_fridge import away_place, door_regions, slot_rects
from tools.babyz.kitchen_preview import MAGNET_FILMSTRIPS, draw_layers, first_fill_points, kitchen_layers, larger_layout
from tools.babyz.nursery_preview import resting_3d_toy
from tools.petz.assets.kinds.surface_maps import encode as surface_map

COLORS = [f"#{index:02x}{index:02x}{index:02x}" for index in range(256)]
# Each prop draws apart from the frame that gives its rectangle, so the test sees where the rule puts it. Draw
# rectangle bottoms: FR_Wind 6, both other windows 14, the microwave 20, the cabinets 24, 25 and 26, the closet 30 and
# the refrigerator 31.
PROPS = {
    "KITCHEN_MWAVE": (("MWave_Entire", (0, 0, 46, 20), 1), ("MWave_Closed", (2, 0, 5, 3), 10)),
    "KITCHEN_FR_WIND": (("FR_Wind_State1", (40, 0, 44, 6), 1), ("FR_Wind_State0", (41, 1, 45, 7), 11)),
    "KITCHEN_R_WIND": (("R_Wind_State0", (10, 10, 16, 14), 12), ("R_Wind_State1", (10, 10, 16, 14), 1)),
    "KITCHEN_L_WIND": (("L_Wind_State0", (14, 10, 20, 14), 13), ("L_Wind_State1", (14, 10, 20, 14), 1)),
    "KITCHEN_CLOSET": (("EntireArea", (0, 20, 10, 30), 1), ("CabClosed", (1, 20, 10, 30), 14)),
    "KITCHEN_FREEZER_CABINET": (("EntireArea", (20, 20, 30, 25), 1), ("CabClosed", (20, 20, 30, 25), 15)),
    "KITCHEN_FRIDGE_CABINET": (("EntireArea", (20, 22, 30, 31), 1), ("CabClosed", (20, 22, 30, 31), 16)),
    "KITCHEN_L_CABINET": (("EntireArea", (32, 20, 36, 24), 1), ("CabClosed", (32, 20, 36, 24), 17)),
    "KITCHEN_M_CABINET": (("EntireArea", (32, 22, 36, 26), 1), ("CabClosed", (32, 22, 36, 26), 18)),
    # The refrigerator door draws nothing itself. Its State1 frame gives the rectangle its presses are tested against.
    "KITCHEN_FRIDGE": (("Fridge_State1", (20, 22, 30, 31), 19),),
}


def filmstrip(name: str, frames) -> dict:
    """FLH and FLM resources of version-101 frames, each (label, (left, top, right, bottom), color) in one color,
    optionally followed by the frame's flags."""
    width = max(frame[1][2] - frame[1][0] for frame in frames)
    height = max(frame[1][3] - frame[1][1] for frame in frames)
    header, pixels = struct.pack("<I4H", 101, len(frames), width, height, 0), b""
    for label, (left, top, right, bottom), color, *flags in frames:
        header += struct.pack("<4h8x16sII", left, top, right, bottom, label.encode(), *(flags or [0]), len(pixels))
        pixels += bytes([color]) * (((right - left + 3) & ~3) * (bottom - top))
    return {("FLH", name): header, ("FLM", name): pixels}


# The cabinet draws a stored Milk Bottle from its away filmstrip: AwayA and two more frames.
MILK_AWAY = filmstrip("MILK_X1_AWAY", (("AwayA", (0, 0, 4, 6), 60), ("", (1, 0, 5, 7), 61), ("", (2, 0, 6, 8), 62)))


def module(path: Path, films: dict) -> None:
    entries = {}
    for name, frames in films.items():
        entries.update(filmstrip(name, frames))
    path.write_bytes(resource_pe(entries)[0])


class KitchenSceneTests(unittest.TestCase):
    def setUp(self):
        temp = TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.toys = self.root / "Resource/Toyz"
        self.toys.mkdir(parents=True)
        (self.root / "Resource/Area").mkdir()

    def write_toys(self):
        # A decoy frame comes first, so each toy has to pick its named frame.
        module(self.toys / "Cracker Box.toy",
               {"CRACKER_BOX_X1": (("DroppedA", (0, 0, 4, 4), 20), ("RestingA", (0, 0, 10, 6), 21))})
        module(self.toys / "Yellow Flowers Plant.toy", {"PLANT_X2": (("RestingA", (0, 0, 6, 20), 22),)})
        # Each letter's Stuck frame lies above its RestingA frame, like the installed magnets.
        module(self.toys / "Kitchen Magnet.toy", {
            name: (("RestingA", (0, 20, 10, 26), 30 + letter), ("Stuck", (2, 0, 8, 12), 40 + letter))
            for letter, name in enumerate(MAGNET_FILMSTRIPS)})
        module(self.toys / "High Chair.toy", {
            "HIGHCHAIR_X1": (("GrabbedA", (0, 0, 4, 4), 50), ("RestingA", (10, 10, 30, 50), 51)),
            "HIGHCHAIR_TRAY_X1": (("Banging", (0, 0, 4, 4), 52), ("RestingA", (12, 5, 28, 9), 53))})
        # The Milk Bottle's model comes from BabyzRez.dll. Its module only has to exist. The Pink Rag Doll's does not.
        entries = {("LNZ", "MILK"): MILK}
        entries["BHD", "MILK"], entries["BDT", "MILK0"] = single_pose(
            (4, 6, 3, 2), ((0, 0, 0), (-10, 0, 0), (8, 0, -2), (4, 0, -2)))
        (self.root / "Resource/BabyzRez.dll").write_bytes(resource_pe(entries)[0])
        (self.toys / "Milk Bottle.toy").write_bytes(resource_pe({("TXT", "AUTHORED"): b"toy", **MILK_AWAY})[0])

    def room(self, extra=None) -> PeFile:
        path = self.root / "Resource/Area/Kitchen.env"
        entries = dict(extra or {})
        for name, frames in PROPS.items():
            entries.update(filmstrip(name, frames))
        path.write_bytes(resource_pe(entries)[0])
        return PeFile(path)

    def test_first_fill_follows_both_shell_thresholds(self):
        self.assertTrue(larger_layout(1001, 681))
        for width, height in ((1000, 681), (1001, 680), (800, 600)):
            with self.subTest(width=width, height=height):
                self.assertFalse(larger_layout(width, height))
        self.assertEqual(first_fill_points(True), [("Cracker Box", (848, 407)), ("Pink Rag Doll", (799, 536)),
                                                   ("Milk Bottle", (387, 518)), ("Yellow Flowers Plant", (343, 190))])
        self.assertEqual(first_fill_points(False), [("Cracker Box", (287, 364)), ("Milk Bottle", (364, 383))])

    def test_shut_props_draw_at_their_rectangles_by_bottom_then_creation(self):
        room = self.room()
        layers = kitchen_layers(self.root, room, COLORS, 48, 32, False)
        self.assertEqual([(layer["name"], layer["rect"]) for layer in layers], [
            # FR_Wind_State0 takes FR_Wind_State1's top-left. R_Wind and L_Wind tie and keep creation order.
            ("KITCHEN_FR_WIND", (40, 0, 44, 6)), ("KITCHEN_R_WIND", (10, 10, 16, 14)),
            ("KITCHEN_L_WIND", (14, 10, 20, 14)),
            # MWave_Closed lies 37 right and 8 down from MWave_Entire's top-left.
            ("KITCHEN_MWAVE", (37, 8, 40, 11)),
            ("KITCHEN_L_CABINET", (32, 20, 36, 24)), ("KITCHEN_FREEZER_CABINET", (20, 20, 30, 25)),
            ("KITCHEN_M_CABINET", (32, 22, 36, 26)),
            # CabClosed takes EntireArea's top-left, one pixel left of its own bounds.
            ("KITCHEN_CLOSET", (0, 20, 9, 30)), ("KITCHEN_FRIDGE_CABINET", (20, 22, 30, 31))])
        indices = bytearray(48 * 32)
        draw_layers(indices, 48, 32, layers)

        def at(x, y):
            return indices[y * 48 + x]

        # The later of two overlapping props covers the other, and the frames of the rectangle never draw.
        self.assertEqual((at(12, 12), at(14, 12), at(38, 9), at(0, 25), at(25, 23), at(33, 23), at(40, 0), at(44, 1)),
                         (12, 13, 10, 14, 16, 18, 11, 0))

    def test_first_fill_toys_rest_on_their_points_by_bottom(self):
        self.write_toys()
        room = self.room()

        def toys(larger):
            return [layer for layer in kitchen_layers(self.root, room, COLORS, 1024, 768, larger)
                    if layer["name"] not in PROPS]

        larger = toys(True)
        self.assertEqual([(layer["name"], layer["rect"]) for layer in larger], [
            # Each magnet's Stuck frame moves with its RestingA frame centred on the magnet's point.
            ("KITCHEN_MAGNET_Y", (216, 122, 222, 134)), ("KITCHEN_MAGNET_B1", (133, 136, 139, 148)),
            ("KITCHEN_MAGNET_B2", (186, 144, 192, 156)), ("KITCHEN_MAGNET_A", (157, 148, 163, 160)),
            ("KITCHEN_MAGNET_Z", (236, 163, 242, 175)),
            # The plant stands on its point. The box and the chair centre RestingA on theirs.
            ("Yellow Flowers Plant", (340, 170, 346, 190)), ("Cracker Box", (843, 404, 853, 410)),
            ("High Chair", (573, 401, 593, 441)), ("Milk Bottle", (377, 500, 397, 536))])
        self.assertEqual([(layer["name"], layer["rect"]) for layer in toys(False)], [
            ("Cracker Box", (282, 361, 292, 367)), ("Milk Bottle", (354, 365, 374, 401)),
            ("High Chair", (573, 401, 593, 441))])
        indices = bytearray(1024 * 768)
        draw_layers(indices, 1024, 768, larger)

        def at(x, y):
            return indices[y * 1024 + x]

        # Magnets show their Stuck colors. The tray's RestingA sits 47 pixels below the chair's top-left.
        self.assertEqual((at(133, 136), at(236, 174), at(843, 404), at(345, 189)), (40, 44, 21, 22))
        self.assertEqual((at(573, 401), at(573, 440), at(573, 448), at(588, 451), at(589, 448), at(573, 447)),
                         (51, 51, 53, 53, 0, 0))

    def test_page_places_the_baby_on_the_kitchen_floor_and_hosts_its_resources(self):
        surface = surface_map({"cellSize": 8, "materials": ["00"], "horizon": [3, 5], "lowest": [0, 0]})
        self.room({("BMP", "KITCHEN"): bitmap(16, 8, [bytes(16)] * 8), ("SRF", "KITCHEN"): surface})
        page = self.root / "kitchen.html"
        site = self.root / "kitchen"
        with patch("tools.babyz.kitchen_browser.entry_pose_view", return_value='<section id="pose"></section>'):
            write_kitchen_page(self.root, page)
            write_kitchen_page(self.root, site, hosted=True)
        html = page.read_text(encoding="utf-8")
        self.assertIn("<title>Babyz Kitchen</title>", html)
        self.assertIn("in the smaller window layout", html)
        self.assertIn('aria-label="Baby in the Kitchen"', html)
        # The 16-pixel room centres the 51 entry columns on x 8 and reads the Kitchen's own horizons.
        self.assertEqual(re.search(r'data-first-x="([^"]+)"', html)[1], "-17")
        self.assertEqual(re.search(r'data-entry-floors="([^"]+)"', html)[1], ",".join(["3"] * 25 + ["5"] * 26))
        self.assertEqual(re.search(r'data-room-floors="([^"]+)"', html)[1], "3,5")
        self.assertIn('<script type="application/json" id="held-audio" data-diaper-status="0">{}</script>', html)
        self.assertIn('console.warn("Kitchen audio:", error)', html)
        hosted = (site / "index.html").read_text(encoding="utf-8")
        backdrop = re.search(r'<img class="backdrop"[^>]*src="\./assets/([0-9a-f]{64})\.png"', hosted)
        self.assertIsNotNone(backdrop)
        self.assertTrue((site / "assets" / f"{backdrop[1]}.png").is_file())
        self.assertNotIn("data:image/png", hosted)
        # Without the chair's frames the page has no seat, care fields or bottle to carry.
        self.assertNotIn("data-chair-sit", html)
        self.assertNotIn('id="baby-care"', html)

    def test_page_hands_the_bottle_and_the_seat_to_the_feeding_modules(self):
        self.write_toys()
        rows = ["Sounds root path=.", *(f"s{slot}.wav" for slot in range(7))]
        (self.toys / "Milk Bottle.toy").write_bytes(resource_pe({
            ("TXT", "SOUNDS_MILK_X1"): "\r\n".join(rows).encode(), **MILK_AWAY,
            **{("WAV", f"S{slot}"): pcm_clip(bytes([slot, 9])) for slot in range(7)}})[0])
        surface = surface_map({"cellSize": 8, "materials": ["0" * 50], "horizon": [300] * 50, "lowest": [0] * 50})
        self.room({("BMP", "KITCHEN"): bitmap(400, 410, [bytes(400)] * 410), ("SRF", "KITCHEN"): surface})
        page = self.root / "kitchen.html"
        pose = '<section><g id="chair-drop-0" data-sound="2395,2396"></g></section>'
        with (patch("tools.babyz.kitchen_browser.entry_pose_view", return_value=pose) as pose_view,
              patch("tools.babyz.kitchen_browser.draw_layers", wraps=draw_layers) as drawn,
              patch("tools.babyz.kitchen_browser.held_audio", return_value={}) as held,
              patch("tools.babyz.kitchen_feeding.resting_3d_toy", wraps=resting_3d_toy) as toy):
            write_kitchen_page(self.root, page)
        html = page.read_text(encoding="utf-8")
        self.assertTrue(pose_view.call_args.kwargs["chair"])
        self.assertEqual(held.call_args.kwargs["script_sounds"], [(2395, 2396)])
        # The bottle leaves the props' image, and the chair stays in it.
        names = [layer["name"] for layer in drawn.call_args.args[3]]
        self.assertIn("High Chair", names)
        self.assertNotIn("Milk Bottle", names)
        # The chair's RestingA lies at (573, 401)-(593, 441), so its draw point is (583, 421) and the seat 50 above it.
        self.assertIn('<div class="scene" data-chair-sit="583,371">', html)
        # The authored bottle at (364, 383) in the smaller layout: its frame spans (-10, -16)-(10, 20) about the
        # origin. Rolled a quarter turn, ball 0 lies on the origin and ball 3 at (0, -4).
        bottle = re.search(r'<g id="milk-bottle" ([^>]*)>', html)[1]
        self.assertIn('data-hold-ball="0,0" data-nipple-ball="0,-4" data-flavor="5" data-medicine="-1" '
                      'transform="translate(364 381)"', bottle)
        self.assertIn('<rect x="-10" y="-16" width="20" height="36" fill="none" pointer-events="all"', html)
        # The second pose leaves out ball 3, which the suckle state hides.
        self.assertEqual([call.kwargs.get("hidden", ()) for call in toy.call_args_list], [(), (3,)])
        self.assertRegex(html, r'<g data-bottle-pose="whole">.+</g><g data-bottle-pose="suckled" display="none">.+</g></g>')
        # Without a save the meals start from the brain default and no meal time.
        self.assertIn('<output id="baby-care" aria-live="polite" data-fullness="50" data-fatness="50" '
                      'data-last-meal-time="0"></output>', html)
        self.assertIn("bindMilkBottle(document)", html)
        self.assertIn("bindMeals(document)", html)
        sounds = json.loads(re.search(r'<script type="application/json" id="bottle-audio">(.*?)</script>', html)[1])
        self.assertEqual({key: sounds[key] for key in ("pickup", "drop", "popout")},
                         {"pickup": [0, 1, 2], "drop": [3, 4, 5], "popout": [6]})
        self.assertEqual(len(sounds["clips"]), 7)
        self.assertIn('document.addEventListener("babyz-suckle-end", () => playFoley(bottleSounds, "popout", 0));', html)

    def test_fridge_door_regions_slots_and_stored_places(self):
        # The installed door spans (0, 85)-(298, 448): shut, a press opens it from x 75, and open, its strips are 42
        # wide.
        self.assertEqual(door_regions((0, 85, 298, 448)),
                         ((75, 85, 298, 448), ((0, 85, 42, 448), (256, 85, 298, 448))))
        # Both widths truncate toward zero: three quarters of -13 is -9.75 and a seventh of 13 is 1.
        self.assertEqual(door_regions((5, 0, 18, 10)), ((9, 0, 18, 10), ((5, 0, 6, 10), (17, 0, 18, 10))))
        slots = slot_rects({"left": 0, "top": 85})
        self.assertEqual((len(slots), slots[0], slots[4], slots[8]),
                         (9, (76, 105, 136, 177), (140, 195, 209, 266), (215, 285, 278, 352)))
        frames = [{"name": "AwayA", "left": 10, "top": 10, "right": 20, "bottom": 30},
                  {"name": "", "left": 11, "top": 10, "right": 21, "bottom": 31},
                  {"name": "", "left": 12, "top": 10, "right": 23, "bottom": 32}]
        # The first row shows the frame after AwayA and the other rows the one after that. Each stands on the slot's
        # bottom with the two middles halved toward zero: the slot from -5 to 0 has its middle at -2.
        self.assertEqual(away_place(frames, 0, slots[0]), (1, 90, 146))
        self.assertEqual(away_place(frames, 4, slots[4]), (2, 157, 234))
        self.assertEqual(away_place(frames, 8, (-5, 0, 0, 10)), (2, -19, -22))
        # A filmstrip without the frame a row asks for shows its last one.
        self.assertEqual(away_place(frames[:2], 4, slots[4])[0], 1)

    def write_jar(self):
        """An authored Banana Food Jar: Dropped0, a two-frame Grabbed0 group and Resting0, its away filmstrip and its
        thirteen sounds."""
        rows = ["Sounds root path=.", *(f"j{slot}.wav" for slot in range(13))]
        (self.toys / "Banana Food Jar.toy").write_bytes(resource_pe({
            **filmstrip("JAR_X1", (("Dropped0", (0, 0, 8, 8), 70, 4), ("Grabbed0", (0, 0, 8, 8), 71),
                                   ("", (1, 0, 9, 8), 72, 4), ("Resting0", (0, 2, 8, 10), 73, 4))),
            **filmstrip("JAR_X1_AWAY", (("AwayA", (0, 0, 6, 6), 74), ("", (1, 0, 7, 7), 75), ("", (2, 0, 8, 8), 76))),
            ("TXT", "SOUNDS_JAR_X1"): "\r\n".join(rows).encode(),
            **{("WAV", f"J{slot}"): pcm_clip(bytes([slot, 7])) for slot in range(13)}})[0])

    def test_page_shows_the_fridge_contents_and_the_food_the_hand_takes_out(self):
        self.write_toys()
        self.write_jar()
        # The refrigerator's list repeats its third opening sound, as the installed list does.
        rows = ["Sounds root path=.", *(f"f{slot}.wav" for slot in (0, 1, 2, 2, 4, 5, 6, 7, 8))]
        surface = surface_map({"cellSize": 8, "materials": ["0" * 50], "horizon": [250] * 50, "lowest": [0] * 50})
        self.room({("BMP", "KITCHEN"): bitmap(400, 300, [bytes(400)] * 300), ("SRF", "KITCHEN"): surface,
                   ("TXT", "SOUNDS_AREA_KITCHEN_FRIDGE"): "\r\n".join(rows).encode(),
                   **{("WAV", f"F{slot}"): pcm_clip(bytes([slot, 8])) for slot in range(9)}})
        page = self.root / "kitchen.html"
        # The larger layout puts the magnets on the refrigerator door.
        with (patch("tools.babyz.kitchen_browser.entry_pose_view", return_value='<section id="pose"></section>'),
              patch("tools.babyz.kitchen_browser.larger_layout", return_value=True),
              patch("tools.babyz.kitchen_browser.draw_layers", wraps=draw_layers) as drawn):
            write_kitchen_page(self.root, page)
        html = page.read_text(encoding="utf-8")
        scene = re.search(r'<div class="scene"[^>]*>(.*?)</div>', html, re.S)[1]
        # The props below the refrigerator, its cabinet shut and open, its contents, the magnets while it is shut, the
        # toys the hand does not carry, the baby, then the bottle and the jar the hand carries.
        self.assertEqual(re.findall(r'<img class="backdrop"|<img style="inset:0[^"]*"|<img data-fridge-shown="\w+"'
                                    r'(?: hidden)?|<svg class="[\w-]+"(?: id="[\w-]+")?|<g id="[\w-]+"', scene), [
            '<img class="backdrop"', '<img style="inset:0;width:100%;height:100%"', '<img data-fridge-shown="shut"',
            '<img data-fridge-shown="open" hidden', '<svg class="fridge-contents" id="kitchen-fridge"',
            '<img data-fridge-shown="shut"', '<img style="inset:0;width:100%;height:100%"', '<svg class="entry-centers"',
            '<svg class="movable-toy"', '<g id="milk-bottle"', '<svg class="movable-toy"', '<g id="banana-food-jar"'])
        self.assertEqual([[layer["name"] for layer in call.args[3]] for call in drawn.call_args_list], [
            ["KITCHEN_FR_WIND", "KITCHEN_R_WIND", "KITCHEN_L_WIND", "KITCHEN_MWAVE", "KITCHEN_L_CABINET",
             "KITCHEN_FREEZER_CABINET", "KITCHEN_M_CABINET", "KITCHEN_CLOSET"],
            ["Yellow Flowers Plant", "Cracker Box", "High Chair"]])

        def placed(attributes):
            style = re.search(rf'<img {re.escape(attributes)} style="left:([\d.]+)%;top:([\d.]+)%;width:([\d.]+)%;'
                              r'height:([\d.]+)%"', scene).groups()
            return tuple(round(float(value) * size / 100) for value, size in zip(style, (400, 300, 400, 300)))

        # CabClosed and EntireArea at the cabinet's rectangle, and the magnets' Stuck frames from (133, 122) to
        # (242, 175).
        self.assertEqual(placed('data-fridge-shown="shut"'), (20, 22, 10, 9))
        self.assertEqual(placed('data-fridge-shown="open" hidden'), (20, 22, 10, 9))
        magnets = re.findall(r'<img data-fridge-shown="shut" style="([^"]+)"', scene)[1]
        self.assertEqual(magnets, f"left:{100 * 133 / 400}%;top:{100 * 122 / 300}%;width:{100 * 109 / 400}%;"
                                  f"height:{100 * 53 / 300}%")
        # The fixture's door, of the cabinet's size, opens from x 23 and shuts on its one-pixel strips. The slots
        # count from EntireArea's top-left, (20, 22).
        fridge = re.search(r'<svg class="fridge-contents" id="kitchen-fridge" ([^>]*)>', scene)[1]
        self.assertIn('data-open="false" data-container="20,22,30,31" data-opening="23,22,30,31" '
                      'data-closing="20,22,21,31;29,22,30,31" data-slots="96,42,156,114;157,42,226,113;', fridge)
        self.assertIn('<clipPath id="fridge-clip"><rect x="20" y="22" width="10" height="9"/></clipPath>', scene)
        # The stored bottle shows only the frame of its own slot. The jar can go back into any slot, so it carries
        # frames 1 and 2 and its place in each slot.
        self.assertRegex(scene, r'<g data-fridge-shown="open" display="none" clip-path="url\(#fridge-clip\)">'
                                r'<g data-stored="milk-bottle" data-slot="0" transform="translate\(123 107\)">'
                                r'<image data-away-frame="1" x="1" y="0" width="4" height="7" href="data:image/png;'
                                r'base64,[^"]+"/></g><g data-stored="banana-food-jar"')
        self.assertIn('<g data-stored="banana-food-jar" data-slot="4" data-food="banana-food-jar" data-places="'
                      '[[1,122,107],[1,187,106],[1,253,105],[2,124,197],[2,189,195],[2,255,193],[2,129,289],'
                      '[2,194,285],[2,261,281]]" transform="translate(189 195)"><image data-away-frame="1" '
                      'display="none" x="1" y="0" width="6" height="7" href=', scene)
        self.assertRegex(scene, r'base64,[^"]+"/><image data-away-frame="2" x="2" y="0" width="6" height="8" href=')
        # The jar out of the refrigerator: hidden, held at (300, 300), grabbed by its resting rectangle, with its
        # Grabbed0, Dropped0 and Resting0 groups.
        self.assertIn('<g id="banana-food-jar" role="img" aria-label="Banana Food Jar" data-hold-magic="300,300" '
                      'data-flavor="0" display="none" transform="translate(0 0)"><rect x="0" y="2" width="8" '
                      'height="8" fill="none" pointer-events="all" cursor="grab"/>', scene)
        self.assertEqual(re.findall(r'data-food-frame="(\w+)" display="none" x="(\d+)"', scene),
                         [("grabbed", "0"), ("grabbed", "1"), ("dropped", "0"), ("resting", "0")])
        sounds = json.loads(re.search(r'<script type="application/json" id="fridge-audio">(.*?)</script>', html)[1])
        self.assertEqual({key: sounds["door"][key] for key in ("open", "close")},
                         {"open": [0, 1, 2, 2], "close": [3, 4, 5]})
        self.assertEqual(len(sounds["door"]["clips"]), 6)
        jar = sounds["foods"]["banana-food-jar"]
        self.assertEqual((jar["pickup"], jar["drop"], len(jar["clips"])), ([0, 1, 2, 3], [4, 5, 6, 7, 8, 9], 10))
        self.assertEqual(list(sounds["foods"]), ["banana-food-jar"])
        self.assertIn("bindKitchenFridge(document)", html)
        self.assertIn('document.addEventListener("babyz-fridge-door", event => playFoley(fridgeSounds.door, '
                      'event.detail.open ? "open" : "close"));', html)
        self.assertIn("Press the refrigerator door to open or shut it", html)

    def test_meals_start_from_the_care_fields_of_a_given_save(self):
        save = authored_save(brains=(99, 61, 52, 0, 0, 0, 0, 0, 0), last_meal=1_200_000_000)
        self.assertEqual(care_output(save), '<output id="baby-care" aria-live="polite" data-fullness="61" '
                                            'data-fatness="52" data-last-meal-time="1200000000"></output>')

    def test_a_hidden_ball_leaves_the_rest_of_a_3d_toy_in_place(self):
        self.write_toys()
        whole = resting_3d_toy(self.root, COLORS, "Milk Bottle", (100, 100), 200, 200)
        without = resting_3d_toy(self.root, COLORS, "Milk Bottle", (100, 100), 200, 200, hidden=(1,))
        self.assertEqual((without["rect"], without["origin"], without["points"]),
                         (whole["rect"], whole["origin"], whole["points"]))
        self.assertEqual(whole["points"], [(0, 0), (0, 10), (0, -8), (0, -4)])
        self.assertNotEqual(without["shapes"], whole["shapes"])


if __name__ == "__main__":
    unittest.main()
