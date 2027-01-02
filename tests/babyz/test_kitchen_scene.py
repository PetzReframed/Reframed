"""The prepared Kitchen from authored resources: props, first fill, magnets, high chair, page and feeding parts
(babyz/kitchen.md, babyz/feeding.md)."""

from html import unescape
import json
from pathlib import Path
import re
import struct
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

from server.petz.assets import AssetError, PeFile
from tests.babyz.test_care_fields import authored_save
from tests.babyz.test_nursery_inventory import pcm_clip
from tests.babyz.test_nursery_props import MILK, bitmap, single_pose
from tests.babyz.test_room_inventory import catalogue, saved
from tests.petz.fixtures.resource_pe import resource_pe
from tools.babyz.chest import chest_pictures
from tools.babyz.kitchen_browser import saved_foods, write_kitchen_page
from tools.babyz.nursery_browser import saved_toy_placements
from tools.babyz.kitchen_closet import catalogue_order, closet_view
from tools.babyz.kitchen_closet import door_regions as closet_door_regions, slot_rects as closet_slot_rects
from tools.babyz.kitchen_feeding import bottle_view, care_output, feeding_scripts, spoon_view, stain_view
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


def string_block(text: str) -> bytes:
    """Block 63 of a string table, whose eleventh string is string 1002."""
    return b"\0\0" * 10 + struct.pack("<H", len(text)) + text.encode("utf-16-le") + b"\0\0" * 5


# A Spoon module: its catalogue record, string 1002 and an away filmstrip of three frames.
SPOON = {(10, 1003): catalogue(("Sprite_Spoon_X1", 10071, 0x8003)), (6, 63): string_block("Spoon_X1"),
         **filmstrip("SPOON_X1_AWAY", (("AwayA", (0, 0, 4, 6), 80), ("", (1, 0, 5, 7), 81), ("", (2, 0, 6, 8), 82)))}
# The installed right cabinet door's rectangle is (681, 210)-(923, 358). The authored one is smaller.
RIGHT_CABINET = filmstrip("KITCHEN_R_CAB", (("R_Cab_State1", (0, 20, 140, 120), 1),))


def write_cookie_jar(toys):
    # A Cookie Jar the food closet lists: its catalogue record, string 1002, DroppedA of two frames, GrabbedA,
    # FloorLidOpen and RestingA, each group ending on its flag 4, its away filmstrip, its cookie's filmstrip and its
    # twelve recordings, eight drops and four pickups.
    rows = ["Sounds root path=.", *(f"j{slot}.wav" for slot in range(12))]
    (toys / "Cookie Jar.toy").write_bytes(resource_pe({
        (10, 1003): catalogue(("Sprite_Cookie_Jar_X1", 10016, 0x8083)), (6, 63): string_block("Cookie_Jar_X1"),
        **filmstrip("COOKIE_JAR_X1", (("DroppedA", (0, 2, 8, 8), 120), ("", (0, 2, 8, 8), 121, 4),
                                      ("GrabbedA", (0, 2, 8, 8), 122, 4), ("FloorLidOpen", (0, 0, 8, 8), 123, 4),
                                      ("RestingA", (0, 2, 8, 8), 124, 4))),
        **filmstrip("COOKIE_JAR_X1_AWAY", (("AwayA", (0, 0, 4, 6), 125, 4),)),
        **filmstrip("COOKIE_X1", (("DroppedA", (0, 0, 4, 4), 130, 4), ("GrabbedA", (0, 0, 4, 4), 131, 4),
                                  ("RestingA", (0, 0, 4, 2), 132, 4))),
        ("TXT", "SOUNDS_COOKIE_JAR_X1"): "\r\n".join(rows).encode(),
        **{("WAV", f"J{slot}"): pcm_clip(bytes([slot, 5])) for slot in range(12)}})[0])


def toy_attributes(test, scene, ident, size, hidden):
    start = scene.index(f'<g id="{ident}" ')
    svg = scene[scene.rindex("<svg", 0, start):start]
    test.assertIn('class="movable-toy"', svg)
    test.assertIn(f'viewBox="0 0 {size}"', svg)
    test.assertEqual('display="none"' in svg, hidden)
    attrs = dict(re.findall(r'([\w-]+)="([^"]*)"', scene[start:scene.index(">", start)]))
    return attrs


def check_treat_models(test, scene, kind, size):
    """Check each hidden copy before the first treat is taken."""
    prefix = f"kitchen-{kind}"
    ids = re.findall(rf'<g id="({prefix}(?:-\d+)?)" ', scene)
    test.assertEqual(ids, [prefix] if kind == "cookie" else [f"{prefix}-{n}" for n in range(1, 5)])
    frames = []
    for ident in ids:
        attrs = toy_attributes(test, scene, ident, size, True)
        expected = {"data-toy-kind": kind, "tabindex": "0", "role": "button", "aria-label": kind.capitalize(),
                    "aria-pressed": "false", "data-room": "Kitchen", "data-edible": "100", "data-flavor": "-1"}
        for key, value in expected.items():
            test.assertEqual(attrs.get(key), value, (ident, key))
        test.assertIn("transform", attrs)
        ratings = [int(value) for value in attrs["data-toy-adjectives"].split(",")]
        test.assertEqual([ratings[i] for i in (0, 2, 6, 12)], [6, 55, 9, 100])
        start = scene.index(f'<g id="{ident}" ')
        frames.append(scene[start:scene.index("</g></svg>", start)])
    return frames


def check_toy_model(test, scene, room, kind, name, size, *, toy_class=None, hidden=False, position=None,
                    toy_size="100"):
    """Check the view and button independently of the order of their attributes."""
    attrs = toy_attributes(test, scene, f'{room.lower().replace(" ", "-")}-{kind}', size, hidden)
    for attr, value in {"data-toy-kind": kind, "data-toy-module": name, "tabindex": "0", "role": "button",
                        "aria-label": name, "aria-pressed": "false", "data-room": room}.items():
        test.assertEqual(attrs[attr], value, attr)
    test.assertEqual(attrs.get("data-toy-size"), toy_size)
    test.assertEqual("data-closet-model" in attrs, hidden)
    if toy_class:
        test.assertEqual(attrs["data-toy-class"], toy_class)
    if position:
        test.assertEqual(attrs["transform"], f"translate({position[0]} {position[1]})")
    else:
        test.assertIn("transform", attrs)


class KitchenSceneTests(unittest.TestCase):
    def setUp(self):
        temp = TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.toys = self.root / "Resource/Toyz"
        self.toys.mkdir(parents=True)
        (self.root / "Resource/Area").mkdir()

    def write_toys(self, library=None):
        # A decoy frame comes first, so each toy has to pick its named frame. `library` adds entries to BabyzRez.dll.
        module(self.toys / "Cracker Box.toy",
               {"CRACKER_BOX_X1": (("DroppedA", (0, 0, 4, 4), 20), ("RestingA", (0, 0, 10, 6), 21))})
        module(self.toys / "Yellow Flowers Plant.toy",
               {"PLANT_X2": (("RestingA", (0, 0, 6, 20), 22, 4), ("GrabbedA", (0, -2, 6, 18), 23, 4),
                             ("DroppedA", (0, -2, 6, 18), 24, 2), ("", (0, 0, 6, 20), 25, 4))})
        # Each letter's Stuck frame lies above its RestingA frame, like the installed magnets.
        module(self.toys / "Kitchen Magnet.toy", {
            name: (("RestingA", (0, 20, 10, 26), 30 + letter, 6), ("Stuck", (2, 0, 8, 12), 40 + letter, 7),
                   ("GrabbedA", (1, 1, 9, 13), 20 + letter, 6), ("DroppedA", (1, 1, 9, 13), 25 + letter, 2),
                   ("", (0, 20, 10, 26), 30 + letter, 4))
            for letter, name in enumerate(MAGNET_FILMSTRIPS)})
        module(self.toys / "High Chair.toy", {
            "HIGHCHAIR_X1": (("GrabbedA", (0, 0, 4, 4), 50), ("RestingA", (10, 10, 30, 50), 51)),
            "HIGHCHAIR_TRAY_X1": (("Banging", (12, 5, 28, 9), 52), *(("", (10, 3, 30, 11), 52),) * 10,
                                    ("RestingA", (12, 5, 28, 9), 53))})
        # The Milk Bottle's model comes from BabyzRez.dll. Its module only has to exist. The Pink Rag Doll's does not.
        entries = {("LNZ", "MILK"): MILK, **(library or {})}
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

    def test_saved_foods_keep_each_room_copy_and_each_shelf_slot_separate(self):
        def row(name, rect=(0, 0, 0, 0), gravity=50, offset=0, elasticity=83, friction=40):
            data = bytearray(736)
            path = rf"\Resource\Toyz\{name}.toy".encode("ascii")
            data[:len(path)] = path
            struct.pack_into("<4i", data, 0x210, *rect)
            struct.pack_into("<i", data, 0x248, friction)
            struct.pack_into("<ii", data, 0x274, gravity, offset)
            struct.pack_into("<i", data, 0x288, elasticity)
            return data

        data = (row("Milk Bottle", (5, 6, 44, 82), 30, -6) + row("Milk Bottle", (50, 51, 50, 51))
                + row("Spoon", (72, 84, 124, 93)) + row("Banana Food Jar", (41, 5, 84, 53), 32, 8, 22, 31))
        room = saved_toy_placements(data, ("Milk Bottle", "Spoon", "Banana Food Jar"), "Kitchen")
        fridge = (row("Milk Bottle") + bytes(736) + row("Banana Food Jar") + row("Banana Food Jar")
                  + row("Peas Food Jar") + bytes(736 * 3) + row("Milk Bottle"))
        entries = {entry["id"]: entry for entry in saved_foods(room, fridge)}
        self.assertEqual(entries["milk-bottle"]["slots"], [0, 8])
        motion = {"gravity": 50, "floorOffset": 0, "elasticity": 83, "friction": 40}
        self.assertEqual(entries["milk-bottle"]["room"], [{**motion, "center": (24, 44), "gravity": 30, "floorOffset": -6},
                                                          {**motion, "center": (50, 51)}])
        self.assertEqual(entries["spoon"]["room"], [{**motion, "center": (98, 88)}])
        self.assertEqual(entries["banana-food-jar"]["slot"], 2)
        self.assertEqual(entries["banana-food-jar-closet-1"]["slot"], 3)
        self.assertEqual(entries["banana-food-jar-closet-2"], {"id": "banana-food-jar-closet-2", "center": (62, 29),
                                                               "gravity": 32, "floorOffset": 8,
                                                               "elasticity": 22, "friction": 31})
        self.assertEqual(entries["peas-food-jar-closet-1"]["slot"], 4)
        self.assertEqual(len(entries), 6)
        freezer = row("Milk Bottle") + row("Banana Food Jar") + row("Peas Food Jar")
        entries = {entry["id"]: entry for entry in saved_foods(room, fridge, freezer)}
        self.assertEqual(entries["milk-bottle"]["slots"], [0, 8, 9])
        self.assertEqual(entries["banana-food-jar-closet-2"]["slot"], 10)
        self.assertEqual(entries["banana-food-jar-closet-3"]["center"], (62, 29))
        self.assertEqual(entries["peas-food-jar-closet-2"]["slot"], 11)
        # The two single slots follow the cold shelves. A repeated type still has a distinct room or shelf copy.
        entries = {entry["id"]: entry for entry in saved_foods(
            room, fridge, row("Spoon") + row("Rag") + row("Medicine Bottle"),
            left=row("Banana Food Jar"), middle=row("Rag"))}
        self.assertEqual(entries["banana-food-jar-closet-2"]["slot"], 12)
        self.assertEqual(entries["banana-food-jar-closet-3"]["center"], (62, 29))
        self.assertEqual(entries["spoon"]["room"], [{**motion, "center": (98, 88)}])
        self.assertEqual(entries["cabinet-toys"]["items"],
                         [{"kind": "spoon", "slot": 9}, {"kind": "rag", "slot": 10},
                          {"kind": "medicine-bottle", "slot": 11}, {"kind": "rag", "slot": 13}])
        entries = saved_foods(None, None, left=row("Milk Bottle"), middle=bytes(736))
        self.assertIn({"id": "milk-bottle", "slots": [0, 12]}, entries)
        self.assertIn({"id": "cabinet-toys", "items": []}, entries)

    def test_absent_and_empty_kitchen_saves_have_different_meanings(self):
        only_shelves = saved_foods(None, bytes(736 * 9))
        self.assertEqual(only_shelves, [{"id": "milk-bottle", "slots": []}])
        only_floor = saved_foods({}, None)
        self.assertIn({"id": "milk-bottle", "slots": [0], "room": []}, only_floor)
        self.assertIn({"id": "veggies-food-bowl", "slot": 2}, only_floor)
        with self.assertRaisesRegex(AssetError, "refrigerator"):
            saved_foods({}, bytes(736 * 8))
        with self.assertRaisesRegex(AssetError, "refrigerator"):
            saved_foods({}, bytes(736 * 9 + 1))
        self.assertEqual(saved_foods(None, None, bytes(736 * 3)), saved_foods(None, None))
        for malformed in (b"", bytes(736 * 2), bytes(736 * 3 + 1)):
            with self.assertRaisesRegex(AssetError, "freezer"):
                saved_foods(None, None, malformed)

    def test_empty_wall_files_only_clear_their_own_slot(self):
        for name, other, slot in (("left", "sponge", 13), ("middle", "medicine-bottle", 12)):
            entries = saved_foods(None, None, **{name: bytes(736)})
            self.assertIn({"id": "cabinet-toys", "items": [{"kind": other, "slot": slot}]}, entries)
            for malformed in (b"", bytes(735), bytes(737), bytes(1472)):
                with self.assertRaisesRegex(AssetError, f"{name} cabinet"):
                    saved_foods(None, None, **{name: malformed})
        self.assertIn({"id": "cabinet-toys", "items": []}, saved_foods(None, None, left=bytes(736), middle=bytes(736)))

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
            ("High Chair", (573, 401, 593, 441)), ("Milk Bottle", (377, 501, 397, 535))])
        self.assertEqual([(layer["name"], layer["rect"]) for layer in toys(False)], [
            ("Cracker Box", (282, 361, 292, 367)), ("Milk Bottle", (354, 366, 374, 400)),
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
        # A press in the room starts no selection, so the browser paints no selection over the room while the hand
        # carries a toy (babyz/bugs/port/dragging-a-toy-out-of-the-food-closet-selected-the-room.md).
        self.assertRegex(html, r"\.scene \{[^}]*user-select:none; -webkit-user-select:none \}")
        # A toy that a press focused shows no ring. The keyboard's focus keeps the page's ring
        # (babyz/bugs/port/a-toy-carried-with-the-mouse-kept-a-focus-ring.md).
        self.assertIn(".scene :focus-visible { outline:3px solid #235adb; outline-offset:-3px; z-index:1 }\n"
                      ".scene :focus:not(:focus-visible) { outline:none }\n", html)
        hosted = (site / "index.html").read_text(encoding="utf-8")
        backdrop = re.search(r'<img class="backdrop"[^>]*src="\./assets/([0-9a-f]{64})\.png"', hosted)
        self.assertIsNotNone(backdrop)
        self.assertTrue((site / "assets" / f"{backdrop[1]}.png").is_file())
        self.assertNotIn("data:image/png", hosted)
        # Without the chair's frames the page has no seat, care fields or bottle to carry.
        self.assertNotIn('id="kitchen-sink"', html)
        self.assertNotIn('id="kitchen-butterflies"', html)
        self.assertIn('data-nursery-window="KITCHEN_R_WIND"', hosted)
        self.assertNotIn('data-microwave="', html)
        self.assertNotIn("data-chair-sit", html)
        self.assertNotIn('id="baby-care"', html)

    def test_kitchen_windows_draw_the_full_frames_and_give_visitors_two_sills(self):
        surface = surface_map({"cellSize": 8, "materials": ["0" * 10], "horizon": [58] * 10, "lowest": [0] * 10})
        rows = ["Sounds root path=.", *(["open.wav"] * 4), *(["shut.wav"] * 3)]
        self.room({
            ("BMP", "KITCHEN"): bitmap(80, 64, [bytes(80)] * 64), ("SRF", "KITCHEN"): surface,
            ("TXT", "SOUNDS_AREA_KITCHEN_WINDOW"): "\r\n".join(rows).encode(),
            ("WAV", "OPEN"): pcm_clip(bytes([1, 35])), ("WAV", "SHUT"): pcm_clip(bytes([2, 35])),
        })
        module(self.toys / "Flowers.toy", {
            name: [(group, (1, 2, 5, 6), color + i, 6)
                   for i, group in enumerate(("FlyA", "FlyB", "RestingA", "RestingB"))]
            for name, color in (("BFLY_O1", 40), ("BFLY_Y1", 50))})
        page = self.root / "kitchen-windows.html"
        house = []
        with patch("tools.babyz.kitchen_browser.entry_pose_view", return_value='<section id="pose"></section>'):
            write_kitchen_page(self.root, page)
            write_kitchen_page(self.root, page, house=house)
        html = page.read_text(encoding="utf-8")
        controls = re.findall(r'data-nursery-window="(\w+)" data-window-audio="kitchen-window-audio" style="([^"]+)">'
                              r'<img style="([^"]+)"[^>]+><img style="([^"]+)"', html)
        far = "left:50.0%;top:0.0%;width:5.0%;height:9.375%"
        middle = "left:12.5%;top:15.625%;width:7.5%;height:6.25%"
        left = "left:17.5%;top:15.625%;width:7.5%;height:6.25%"
        # FR_Wind_State0 moves to State1's corner. The middle pane draws all six columns but only four take a press.
        self.assertEqual(controls, [("KITCHEN_FR_WIND", far, far, far),
                                   ("KITCHEN_R_WIND", middle.replace("width:7.5%", "width:5.0%"), middle, middle),
                                   ("KITCHEN_L_WIND", left, left, left)])
        bank = json.loads(re.search(r'id="kitchen-window-audio">(.*?)</script>', html)[1])
        self.assertEqual((bank["open"], bank["close"], len(bank["clips"])), ([0] * 4, [1] * 3, 2))
        self.assertLess(html.index('class="backdrop"'), html.index('id="kitchen-butterflies"'))
        self.assertLess(html.index('id="kitchen-butterflies"'), html.index('data-nursery-window="KITCHEN_FR_WIND"'))
        self.assertEqual(json.loads(re.search(r"data-windows='([^']+)'", html)[1]), [
            ["KITCHEN_FR_WIND", [912, 0, 1075, 145], [[995, 139]]],
            ["KITCHEN_R_WIND", [310, 0, 721, 126], [[550, 125], [590, 125]]]])
        self.assertEqual(html.count('data-butterfly-frame="FlyA"'), 2)
        self.assertIn('<script type="module">import "babyz-module/babyz/butterflies.mjs";</script>', html)
        self.assertIn('function restoreNurseryWindows(', html)
        self.assertEqual(re.findall(r'data-nursery-window="(\w+)"', house[0].parts.scene), [c[0] for c in controls])
        self.assertIn('id="kitchen-butterflies"', house[0].parts.scene)
        # The Nursery's window module also binds the Kitchen in the house.
        self.assertNotIn('function restoreNurseryWindows(', house[0].parts.scripts)

    def test_microwave_layers_the_light_food_and_doors_and_uses_its_own_sound_list(self):
        surface = surface_map({"cellSize": 8, "materials": ["0" * 10], "horizon": [58] * 10, "lowest": [0] * 10})
        rows = ["Sounds root path=.", *(f"oven{i}.wav" for i in range(9))]
        parts = (*PROPS["KITCHEN_MWAVE"], ("MWave_On", (7, 2, 11, 5), 23), ("MWave_Open", (3, 9, 7, 12), 24))
        with patch.dict(PROPS, KITCHEN_MWAVE=parts):
            self.room({
                ("BMP", "KITCHEN"): bitmap(80, 64, [bytes(80)] * 64), ("SRF", "KITCHEN"): surface,
                ("TXT", "SOUNDS_AREA_KITCHEN_MICROWAVE"): "\r\n".join(rows).encode(),
                **{("WAV", f"OVEN{i}"): pcm_clip(bytes([i, 35])) for i in range(9)},
            })
        steam = filmstrip("STEAMLINES", (("Start", (1, 8, 4, 10), 25, 2), ("", (1, 6, 5, 10), 26, 4),
                                        ("Loop", (1, 2, 6, 10), 27, 6), ("Stop", (1, 1, 5, 6), 28, 6)))
        (self.root / "Resource/BabyzRez.dll").write_bytes(resource_pe(steam)[0])
        page = self.root / "kitchen-microwave.html"
        with patch("tools.babyz.kitchen_browser.entry_pose_view", return_value='<section id="pose"></section>'):
            write_kitchen_page(self.root, page)
        html = page.read_text(encoding="utf-8")
        self.assertIn('data-microwave="0,0,46,20" data-mode="off"', html)
        self.assertEqual(re.findall(r'data-oven-frame="(\w+)" transform="translate\(([^)]+)\)"( display="none")?', html),
                         [("On", "30 6", ' display="none"'), ("Open", "1 -1", ' display="none"'), ("Closed", "35 8", "")])
        self.assertLess(html.index('data-oven-frame="On"'), html.index('data-oven-food=""'))
        self.assertLess(html.index('data-oven-food=""'), html.index('data-oven-frame="Closed"'))
        bank = json.loads(re.search(r'id="fridge-audio">(.*?)</script>', html)[1])["microwave"]
        self.assertEqual(len(bank.pop("clips")), 9)
        self.assertEqual(bank, {"beep": [0], "close": [1, 2], "hum": [3], "off": [4], "on": [5], "open": [6, 7, 8],
                                "areaSound": True})
        self.assertIn("Press the microwave to open it.", html)
        self.assertEqual(re.findall(r'data-steam-frame="(\w+)" pointer-events="none"', html),
                         ["Start", "Start", "Loop", "Stop"])

    def test_sink_separates_the_two_faucets_and_keeps_the_water_frames_and_area_sounds(self):
        surface = surface_map({"cellSize": 8, "materials": ["00"], "horizon": [6, 6], "lowest": [0, 0]})
        rows = ["Sounds root path=."] + ["unused.wav"] * 262 + [f"sink{i}.wav" for i in range(6)]
        self.room({
            ("BMP", "KITCHEN"): bitmap(16, 8, [bytes(16)] * 8), ("SRF", "KITCHEN"): surface,
            **filmstrip("KITCHEN_FAUCET", (("RFaucet_State1", (12, 1, 16, 4), 2), ("LFaucet_State1", (0, 1, 4, 4), 3))),
            **filmstrip("KITCHEN_FAUCET_WATER", (
                ("Water_Start", (7, 1, 9, 2), 4, 6), ("Water_Stop", (7, 4, 9, 6), 5, 6),
                ("Water_State1", (7, 1, 9, 6), 6, 2), ("", (7, 1, 9, 6), 7, 4),
                ("Water_Dripping", (7, 3, 9, 4), 8, 2), ("", (0, 0, 0, 0), 0), ("", (6, 5, 10, 6), 9, 4),
                ("Water_Fix", (7, 1, 9, 7), 10, 7))),
            ("TXT", "SOUNDS_AREA_KITCHEN"): "\r\n".join(rows).encode(),
            **{("WAV", f"SINK{i}"): pcm_clip(bytes([i, 21])) for i in range(6)},
        })
        page = self.root / "kitchen-sink.html"
        with patch("tools.babyz.kitchen_browser.entry_pose_view", return_value='<section id="pose"></section>'):
            write_kitchen_page(self.root, page)
        html = page.read_text(encoding="utf-8")
        self.assertEqual(re.findall(r'data-faucet="([^"]+)" aria-label="([^"]+)" aria-pressed="false" '
                                    r'style="left:([.0-9]+)%;top:12.5%;width:25.0%;height:37.5%"', html),
                         [("LFaucet", "Left faucet", "0.0"), ("RFaucet", "Right faucet", "75.0")])
        self.assertEqual(re.findall(r'data-faucet-on="(\w+)" display="none" x="(\d+)"', html),
                         [("LFaucet", "0"), ("RFaucet", "12")])
        frames = re.findall(r'<(image|g) data-water-frame="Water_(\w+)" display="none"', html)
        self.assertEqual(frames, [("image", "Start"), ("image", "State1"), ("image", "State1"), ("image", "Stop"),
                                  ("image", "Dripping"), ("g", "Dripping"), ("image", "Dripping"), ("image", "Fix")])
        bank = json.loads(re.search(r'id="sink-audio">(.*?)</script>', html)[1])
        self.assertEqual(len(bank.pop("clips")), 6)
        self.assertEqual(bank, {"on": [0], "flow": [1], "off": [2, 3], "drip": [4, 5], "areaSound": True})
        self.assertIn("Press either faucet to run the water.", html)
        self.assertEqual(html.count("export function bindKitchenSink("), 1)

    def test_chair_tray_lists_only_the_six_type_five_recordings(self):
        self.write_toys()
        path = self.toys / "High Chair.toy"
        rows = ["Sounds root path=.", *(f"c{slot}.wav" for slot in range(13))]
        path.write_bytes(resource_pe({
            ("TXT", "SOUNDS_HIGHCHAIR_X1"): "\r\n".join(rows).encode(),
            **{("WAV", f"C{slot}"): pcm_clip(bytes([slot, 9])) for slot in range(13)}})[0])
        # A sound bank indexes its own clips. Adding the Food Blob must leave all tray sounds intact.
        (self.toys / "Food Blob.toy").write_bytes(resource_pe({
            ("TXT", "SOUNDS_FOODBLOB_X1"): "\r\n".join(rows).encode(),
            **{("WAV", f"C{slot}"): pcm_clip(bytes([slot, 4])) for slot in range(9)}})[0])
        html = feeding_scripts(self.root, PeFile(path).resources[0].language)
        food = json.loads(re.search(r'id="portion-audio">(.*?)</script>', html)[1])
        self.assertEqual(food["grab"], [0, 1, 2])
        self.assertEqual(food["splat"], list(range(3, 9)))
        self.assertEqual(len(food["clips"]), 9)
        sounds = json.loads(re.search(r'<script type="application/json" id="chair-audio">(.*?)</script>', html)[1])
        self.assertEqual(sounds["tray"], list(range(6)))
        self.assertEqual(sounds["pickup"], list(range(6, 10)))
        self.assertEqual(sounds["drop"], list(range(10, 13)))
        self.assertEqual(len(sounds["clips"]), 13)
        self.assertIn('document.addEventListener("babyz-chair-tray", () => playFoley(chairSounds, "tray"));', html)

    def test_spoon_sounds_come_from_the_global_list_for_empty_and_loaded_spoons(self):
        self.write_toys()
        root = self.root / "Resource"
        waves = root / "BabyzSnd.dll"
        rows = ["Sounds root path=.", *(f"s{slot}.wav" for slot in range(42))]
        (root / "BabyzRez.dll").write_bytes(resource_pe({("TXT", "SOUNDS_GLOBAL"): "\r\n".join(rows).encode()})[0])
        waves.write_bytes(resource_pe({("WAV", f"S{slot}"): pcm_clip(bytes([slot, 9]))
                                       for slot in (23, 24, 25, 26, 27, 39, 40, 41)})[0])
        html = feeding_scripts(self.root, PeFile(waves).resources[0].language, spoon=True)
        sounds = json.loads(re.search(r'<script type="application/json" id="spoon-audio">(.*?)</script>', html)[1])
        self.assertEqual(len(sounds.pop("clips")), 8)
        self.assertEqual(sounds, {"pickup": [0, 1, 2], "drop": [3, 4, 5], "food": [6, 7]})
        self.assertIn('document.addEventListener("babyz-spoon-sound", event => playFoley(spoonSounds, event.detail));', html)

    def test_the_live_bottle_keeps_its_grip_alignment_and_nipple_points(self):
        self.write_toys()
        view = bottle_view(self.root, COLORS, 400, 410, (364, 383), live=True)
        model = json.loads(re.search(r"""<g id="bottle-live" data-model='([^']+)' display="none">""", view)[1])
        self.assertEqual(model["roll"], 64)
        self.assertEqual([model["frame"][i][:3] for i in (0, 1, 3)], [[0, 0, 0], [-10, 0, 0], [4, 0, -2]])
        self.assertTrue(model["balls"][3]["shown"])
        self.assertEqual(view.count('id="bottle-live"'), 1)

    def test_large_house_has_a_hidden_reversed_chair_with_its_own_seat_and_tray(self):
        self.write_toys()
        module(self.toys / "High Chair.toy", {
            "HIGHCHAIR_X1": (("RestingA", (10, 10, 30, 50), 51, 4), ("GrabbedA", (9, 7, 31, 47), 50, 4),
                             ("DroppedA", (10, 8, 30, 48), 49, 4)),
            "HIGHCHAIR_X1_REV": (("RestingA", (12, 6, 92, 86), 54, 4), ("GrabbedA", (11, 6, 92, 86), 53, 4),
                                 ("DroppedA", (11, 4, 93, 84), 52, 4)),
            "HIGHCHAIR_TRAY_X1": (("Banging", (12, 5, 28, 9), 52), *(("", (10, 3, 30, 11), 52),) * 10,
                                    ("RestingA", (12, 5, 28, 9), 53), ("BangingRev", (30, 20, 90, 32), 55),
                                    *(("", (30, 20, 91, 33), 56),) * 10, ("RestingARev", (32, 22, 92, 34), 57))})
        surface = surface_map({"cellSize": 8, "materials": ["0" * 50], "horizon": [300] * 50, "lowest": [0] * 50})
        self.room({("BMP", "KITCHEN"): bitmap(400, 410, [bytes(400)] * 410), ("SRF", "KITCHEN"): surface})
        # Use the small fixture's backdrop and select each first-fill layout.
        rooms = []
        with (patch("tools.babyz.kitchen_browser.entry_pose_view", return_value='<g id="chair-drop-0"></g>'),
              patch("tools.babyz.kitchen_browser.larger_layout", return_value=True),
              patch("tools.babyz.kitchen_browser.draw_layers", wraps=draw_layers) as drawn,
              patch("tools.babyz.kitchen_browser.held_audio", return_value={}),
              patch("tools.babyz.kitchen_browser.feeding_scripts", return_value="")):
            for small in (True, False):
                write_kitchen_page(self.root, None, smaller_layout=small, house=rooms)
                # Neither the chair nor its tray can leave a second copy in the static picture.
                self.assertEqual(next(layer["draws"] for layer in drawn.call_args.args[3]
                                      if layer["name"] == "High Chair"), [])
        small, large = [room.parts.scene for room in rooms]
        # Both layouts can include the toy script that looks for a second chair.
        # Check the seat, tray and reversed chair in the markup itself.
        self.assertIn('data-chair-sit="583,371" data-chair-tray="543,421,593,481"', small)
        self.assertEqual(small.count("<image data-chair-frame="), 12)
        self.assertNotIn('id="second-chair', small)
        self.assertNotIn('data-second-chair-', small)
        self.assertNotIn('href="#second-chair-tray-frames"', small)
        self.assertIn('data-second-chair-sit="200,500" data-second-chair-tray="190,530,240,590" '
                      'data-second-chair-rect="160,510,240,590"', large)
        self.assertIn('id="second-chair" display="none"', large)
        self.assertIn('<g transform="translate(148 504)"><image data-chair-pose="RestingA"', large)
        self.assertIn('data-chair-grab="" x="12" y="6" width="80" height="40"', large)
        for page, count in ((small, 1), (large, 2)):
            self.assertIn('<g transform="translate(563 391)"><image data-chair-pose="RestingA"', page)
            self.assertIn('data-chair-grab="" x="10" y="10" width="20" height="40"', page)
            for pose in ("GrabbedA", "DroppedA"):
                self.assertEqual(page.count(f'data-chair-pose="{pose}" display="none"'), count)
        self.assertEqual(large.count("<image data-chair-frame="), 12)
        self.assertEqual(large.count("<image data-second-chair-frame="), 12)
        # The right and bottom stay at (227,569), including the 7 pixel shift of the reversed tray.
        self.assertIn('data-second-chair-frame="0" transform="translate(137 537)" display="none"', large)
        self.assertIn('data-second-chair-frame="11" transform="translate(135 535)" x="32" y="22"', large)
        self.assertIn('<use href="#second-chair-tray-frames"/>', large)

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
        # The page draws the baby's frames live where they convert (babyz/live-drawing.md#on-the-pages).
        self.assertTrue(pose_view.call_args.kwargs["live"])
        # A Kitchen page on its own holds no crawl. The house page's does (tests/babyz/test_house_travel.py).
        self.assertFalse(pose_view.call_args.kwargs["crawl"])
        self.assertEqual(held.call_args.kwargs["script_sounds"], [(2395, 2396)])
        # The bottle leaves the props' image, and the chair stays in it.
        names = [layer["name"] for layer in drawn.call_args.args[3]]
        self.assertIn("High Chair", names)
        self.assertNotIn("Milk Bottle", names)
        # The chair's RestingA lies at (573, 401)-(593, 441), so its draw point is (583, 421) and the seat 50 above it.
        # A toy that falls over that rectangle falls in front of the chair.
        self.assertIn('<div class="scene" data-room="Kitchen" data-chair-sit="583,371" '
                      'data-chair-tray="543,421,593,481" data-chair-rect="573,401,593,441">', html)
        # The room's floor names the Kitchen's three original short ledges followed by its stove, sill and counter ledges.
        self.assertEqual(
            re.search(r'data-room-ledges="([^"]+)"', html)[1],
            "712,54,832,74;641,164,704,184;295,170,437,190;0,192,56,212;340,124,668,144;826,164,888,184;928,136,1024,156",
        )
        # The moving tray draws just once, separately from the static chair. Its lower right stays at (589, 452).
        chair = next(layer for layer in drawn.call_args.args[3] if layer["name"] == "High Chair")
        self.assertEqual(len(chair["draws"]), 1)
        self.assertEqual(html.count("<image data-chair-frame="), 12)
        self.assertIn('data-chair-frame="1" transform="translate(559 441)" display="none" x="10" y="3"', html)
        self.assertIn('data-chair-frame="11" transform="translate(561 443)" x="12" y="5"', html)
        # The frames are defined once and drawn through a <use> in the layer just below the baby's place, which has
        # the layer's coordinates: the playback draws them again after a baby the chair holds
        # (babyz/kitchen.md#the-prepared-kitchen). In <defs> the group is no sprite of the layer for the camera.
        tray = re.search(r'<svg class="nursery-prop" aria-hidden="true" viewBox="0 0 400 410"><defs>'
                         r'<g id="chair-tray-frames" style="image-rendering:pixelated">(.+?)</g></defs>'
                         r'<use href="#chair-tray-frames"/></svg>\n<svg class="entry-centers" viewBox="0 0 400 410"',
                         html)
        self.assertEqual(tray[1].count("<image data-chair-frame="), 12)
        # The authored bottle at (364, 383) in the smaller layout: its tilted frame spans (-10, -15)-(10, 19) about the
        # origin. Rolled a quarter turn, ball 0 lies on the origin and ball 3 at (0, -4).
        bottle = re.search(r'<g id="milk-bottle" ([^>]*)>', html)[1]
        self.assertIn('data-hold-ball="0,0" data-nipple-ball="0,-4" data-suckle="" data-flavor="5" '
                      'data-medicine="-1" transform="translate(364 381)"', bottle)
        self.assertIn('<rect x="-10" y="-15" width="20" height="34" fill="none" pointer-events="all"', html)
        # The second pose leaves out ball 3, which the suckle state hides.
        self.assertEqual([call.kwargs.get("hidden", ()) for call in toy.call_args_list], [(), (3,)])
        self.assertRegex(html, r'<g data-bottle-pose="whole">.+</g><g data-bottle-pose="suckled" display="none">.+</g></g>')
        # Without a save the meals start from the brain default and no meal time.
        self.assertIn('<output id="baby-care" aria-live="polite" data-fullness="50" data-fatness="50" '
                      'data-last-meal-time="0"></output>', html)
        self.assertIn("bindMilkBottle(document)", html)
        self.assertNotIn('id="bottle-live"', html)
        self.assertNotIn('from "./ball-model-drawing.mjs"', html)
        self.assertIn("bindMeals(document)", html)
        sounds = json.loads(re.search(r'<script type="application/json" id="bottle-audio">(.*?)</script>', html)[1])
        self.assertEqual({key: sounds[key] for key in ("pickup", "drop", "popout")},
                         {"pickup": [0, 1, 2], "drop": [3, 4, 5], "popout": [6]})
        self.assertEqual(len(sounds["clips"]), 7)
        self.assertIn('document.addEventListener("babyz-suckle-end", () => playFoley(bottleSounds, "popout", 0));', html)
        # A floor contact of the falling bottle plays the recordings of its drop.
        self.assertIn('document.addEventListener("babyz-milk-bottle-contact", () => playFoley(bottleSounds, "drop"));',
                      html)
        # The feeding's script sounds play through the pose view's one listener (pose_preview.py), which this pose
        # view leaves out: the feeding adds none of its own, so the Kitchen and the house page play each sound once.
        self.assertNotIn('document.addEventListener("babyz-script-sound"', html)

    def test_fridge_door_regions_slots_and_stored_places(self):
        # The installed door spans (0, 85)-(298, 448): shut, a press opens it from x 75, and open, its strips are 42
        # wide.
        self.assertEqual(door_regions((0, 85, 298, 448)),
                         ((75, 85, 298, 448), ((0, 85, 42, 448), (256, 85, 298, 448))))
        self.assertEqual(door_regions((1, 0, 293, 86), freezer=True),
                         ((60, 0, 293, 86), ((1, 0, 42, 86), (252, 0, 293, 86))))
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
        # The freezer uses AwayA itself for all three slots.
        self.assertEqual(away_place(frames, 9, (68, 3, 130, 77)), (0, 84, 47))
        self.assertEqual(away_place(frames, 12, (345, 243, 415, 345)), (2, 363, 313))
        self.assertEqual(away_place(frames[:1], 13, (551, 269, 653, 339)), (0, 587, 309))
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

    def test_kitchen_restores_a_train_and_jar_even_without_a_food_closet(self):
        self.write_toys()
        write_cookie_jar(self.toys)
        module(self.toys / "Train.toy",
               {"TRAIN_X1": [(group, (0, 0, 6, 4), n, 4)
                             for n, group in enumerate(("RestingA", "GrabbedA", "DroppedA"), 1)]})
        surface = surface_map({"cellSize": 8, "materials": ["0" * 8], "horizon": [30] * 8, "lowest": [0] * 8})
        self.room({("BMP", "KITCHEN"): bitmap(64, 48, [bytes(64)] * 48), ("SRF", "KITCHEN"): surface})
        host = self.root / "kitchen.lkv"
        host.write_bytes(saved(r"\Resource\Toyz\Train.toy", "Train", 42, (8, 30, 14, 34)) +
                         saved(r"\Resource\Toyz\Cookie Jar.toy", "Cookie Jar", 9, (23, 34, 31, 40)))
        with patch("tools.babyz.kitchen_browser.entry_pose_view", return_value=""):
            rooms = []
            write_kitchen_page(self.root, None, toy_placements=host, house=rooms)
        room = rooms[0].parts
        self.assertIn('id="kitchen-train-42"', room.scene)
        self.assertIn('id="kitchen-cookie-jar-9"', room.scene)
        self.assertIn('id="kitchen-cookie" data-toy-kind="cookie"', room.scene)
        self.assertEqual(room.lines.count('"babyz-cookie-jar-pickup"'), 1)

    def test_saved_yellow_flowers_plants_leave_the_counter_and_keep_separate_physics(self):
        self.write_toys()
        surface = surface_map({"cellSize": 8, "materials": ["0" * 8], "horizon": [30] * 8, "lowest": [0] * 8})
        self.room({("BMP", "KITCHEN"): bitmap(64, 48, [bytes(64)] * 48), ("SRF", "KITCHEN"): surface})
        host = self.root / "kitchen.lkv"
        name = rb"\Resource\Toyz\Yellow Flowers Plant.toy"
        records = bytearray(736 * 2)
        for offset, session, x, friction in ((0, 7, 10, 73), (736, 8, 32, 71)):
            records[offset:offset + len(name)] = name
            struct.pack_into("<h", records, offset + 0x20c, session)
            struct.pack_into("<4i", records, offset + 0x210, x, 10, x + 6, 30)
            for adj, value in ((8, 100), (10, friction), (21, 50), (26, 12)):
                struct.pack_into("<i", records, offset + 0x220 + 4 * adj, value)
        host.write_bytes(records)
        page = self.root / "kitchen.html"
        with (patch("tools.babyz.kitchen_browser.entry_pose_view", return_value=""),
              patch("tools.babyz.kitchen_browser.draw_layers", wraps=draw_layers) as drawn):
            write_kitchen_page(self.root, page, toy_placements=host)
        html = page.read_text(encoding="utf-8")
        self.assertNotIn("Yellow Flowers Plant", [layer["name"] for layer in drawn.call_args.args[3]])
        self.assertEqual(html.count('data-toy-kind="yellow-flowers-plant"'), 2)
        for session, x, friction in ((7, 10, 73), (8, 32, 71)):
            plant = re.search(rf'<g id="kitchen-yellow-flowers-plant-{session}"[^>]*>', html)[0]
            self.assertIn(f'data-placement="{x},10,{x + 6},30,{friction},12"', plant)
            self.assertIn(f'transform="translate({x} 10)"', plant)

    def test_page_shows_the_fridge_contents_and_the_food_the_hand_takes_out(self):
        rows = ["Sounds root path=.", *(f"g{slot}.wav" for slot in range(28))]
        self.write_toys({("TXT", "SOUNDS_GLOBAL"): "\r\n".join(rows).encode()})
        (self.root / "Resource/BabyzSnd.dll").write_bytes(resource_pe({
            ("WAV", f"G{slot}"): pcm_clip(bytes([slot, 8])) for slot in (26, 27)})[0])
        self.write_jar()
        # The refrigerator's list repeats its third opening sound, as the installed list does.
        rows = ["Sounds root path=.", *(f"f{slot}.wav" for slot in (0, 1, 2, 2, 4, 5, 6, 7, 8))]
        area = ["Sounds root path=."] + ["unused.wav"] * 259 + ["motor.wav", "hum.wav", "off.wav"]
        surface = surface_map({"cellSize": 8, "materials": ["0" * 50], "horizon": [250] * 50, "lowest": [0] * 50})
        self.room({("BMP", "KITCHEN"): bitmap(400, 300, [bytes(400)] * 300), ("SRF", "KITCHEN"): surface,
                   ("TXT", "SOUNDS_AREA_KITCHEN"): "\r\n".join(area).encode(),
                   **{("WAV", name): pcm_clip(bytes([i, 12])) for i, name in enumerate(("MOTOR", "HUM", "OFF"))},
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
            *(tag for letter in ("y", "b1", "b2", "a", "z")
              for tag in ('<svg class="movable-toy"', f'<g id="kitchen-magnet-{letter}"')),
            '<img style="inset:0;width:100%;height:100%"', '<svg class="entry-centers"',
            '<svg class="movable-toy"', '<g id="milk-bottle"', '<svg class="movable-toy"', '<g id="banana-food-jar"',
            '<svg class="movable-toy"', '<g id="kitchen-yellow-flowers-plant"'])
        plant = re.search(r'<g id="kitchen-yellow-flowers-plant".*?</g>', scene)[0]
        self.assertIn('data-toy-size="100"', plant)
        self.assertIn('data-toy-module="Yellow Flowers Plant"', plant)
        self.assertIn('transform="translate(340 170)"', plant)
        self.assertEqual(re.findall(r'data-toy-frame="(\w+)"', plant),
                         ["RestingA", "GrabbedA", "DroppedA", "DroppedA"])
        self.assertEqual([[layer["name"] for layer in call.args[3]] for call in drawn.call_args_list], [
            ["KITCHEN_MWAVE", "KITCHEN_L_CABINET", "KITCHEN_M_CABINET", "KITCHEN_CLOSET"],
            ["Cracker Box", "High Chair"]])

        def placed(attributes):
            style = re.search(rf'<img {re.escape(attributes)} style="left:([\d.]+)%;top:([\d.]+)%;width:([\d.]+)%;'
                              r'height:([\d.]+)%"', scene).groups()
            return tuple(round(float(value) * size / 100) for value, size in zip(style, (400, 300, 400, 300)))

        # CabClosed and EntireArea at the cabinet's rectangle. Each letter keeps the preview's artwork origin.
        self.assertEqual(placed('data-freezer-shown="shut"'), (20, 20, 10, 5))
        self.assertEqual(placed('data-freezer-shown="open" hidden'), (20, 20, 10, 5))
        self.assertEqual(placed('data-fridge-shown="shut"'), (20, 22, 10, 9))
        self.assertEqual(placed('data-fridge-shown="open" hidden'), (20, 22, 10, 9))
        self.assertEqual(scene.count('data-magnet="fridge"'), 5)
        self.assertEqual(scene.count('data-toy-frame="Stuck" x="2" y="0"'), 5)
        self.assertEqual(scene.count('data-toy-frame="DroppedA" display="none"'), 10)
        self.assertEqual(scene.count('data-toy-frame="GrabbedA" display="none"'), 5)
        self.assertEqual(re.findall(r'<g id="kitchen-magnet-\w+" [^>]*transform="translate\((\d+ \d+)\)"', scene),
                         ["214 122", "131 136", "184 144", "155 148", "234 163"])
        # The fixture's door, of the cabinet's size, opens from x 23 and shuts on its one-pixel strips. The slots
        # count from EntireArea's top-left, (20, 22).
        fridge = re.search(r'<svg class="fridge-contents" id="kitchen-fridge" ([^>]*)>', scene)[1]
        self.assertIn('data-open="false" data-container="20,22,30,31" data-opening="23,22,30,31" '
                      'data-closing="20,22,21,31;29,22,30,31" data-slots="96,42,156,114;157,42,226,113;', fridge)
        self.assertIn('<clipPath id="fridge-clip"><rect x="20" y="22" width="10" height="9"/></clipPath>', scene)
        self.assertIn('data-freezer-open="false" data-freezer-container="20,20,30,25" '
                      'data-freezer-opening="22,20,30,25" data-freezer-closing="20,20,21,25;29,20,30,25" '
                      'data-freezer-slots="87,23,149,97;150,23,220,97;221,23,287,97"', fridge)
        self.assertIn('<clipPath id="freezer-clip"><rect x="20" y="20" width="10" height="5"/></clipPath>', scene)
        self.assertIn('<g data-freezer-shown="open" display="none" clip-path="url(#freezer-clip)"></g>', scene)
        # Both the stored bottle and the jar can go back into either cabinet. Each carries all three row frames.
        self.assertRegex(scene, r'<g data-fridge-shown="open" display="none" clip-path="url\(#fridge-clip\)">'
                                r'<g data-stored="milk-bottle" data-slot="0" data-places="\[\[1,123,107\],'
                                r'\[1,188,106\],\[1,254,105\],\[2,125,197\],\[2,190,195\],\[2,256,193\],'
                                r'\[2,130,289\],\[2,195,285\],\[2,262,281\],\[0,116,91\],\[0,183,91\],\[0,252,91\]\]" '
                                r'transform="translate\(123 107\)">'
                                r'<image data-away-frame="0" display="none" x="0" y="0" width="4" height="6" '
                                r'href="data:image/png;base64,[^"]+"/>'
                                r'<image data-away-frame="1" x="1" y="0" width="4" height="7" href="data:image/png;'
                                r'base64,[^"]+"/><image data-away-frame="2" display="none" x="2" y="0" width="4" '
                                r'height="8" href="data:image/png;'
                                r'base64,[^"]+"/></g><g data-stored="banana-food-jar"')
        self.assertIn('<g data-stored="banana-food-jar" data-slot="4" data-food="banana-food-jar" data-places="'
                      '[[1,122,107],[1,187,106],[1,253,105],[2,124,197],[2,189,195],[2,255,193],[2,129,289],'
                      '[2,194,285],[2,261,281],[0,115,91],[0,182,91],[0,251,91]]" transform="translate(189 195)">'
                      '<image data-away-frame="0" display="none" x="0" y="0" width="6" height="6" href=', scene)
        self.assertIn('<image data-away-frame="1" display="none" x="1" y="0" width="6" height="7" href=', scene)
        self.assertRegex(scene, r'base64,[^"]+"/><image data-away-frame="2" x="2" y="0" width="6" height="8" href=')
        # The jar out of the refrigerator: hidden, held at (300, 300), with its ten portions, grabbed by its resting
        # rectangle, with its Grabbed0, Dropped0 and Resting0 groups.
        self.assertIn('<g id="banana-food-jar" role="img" aria-label="Banana Food Jar" data-hold-magic="300,300" '
                      'data-flavor="0" data-capacity="10" data-taken="0" data-food-kind="banana-food-jar" '
                      'display="none" transform="translate(0 0)">'
                      '<rect x="0" y="2" width="8" height="8" fill="none" pointer-events="all" cursor="grab"/>', scene)
        self.assertEqual(re.findall(r'data-food-frame="(\w+)" display="none" x="(\d+)"', scene),
                         [("grabbed", "0"), ("grabbed", "1"), ("dropped", "0"), ("resting", "0")])
        sounds = json.loads(re.search(r'<script type="application/json" id="fridge-audio">(.*?)</script>', html)[1])
        self.assertEqual({key: sounds["door"][key] for key in ("open", "close")},
                         {"open": [0, 1, 2, 2], "close": [3, 4, 5]})
        self.assertEqual(len(sounds["door"]["clips"]), 6)
        motor = sounds["compressor"]
        self.assertEqual((motor["start"], motor["hum"], motor["stop"], len(motor["clips"])), ([0], [1], [2], 3))
        self.assertTrue(motor["areaSound"])
        self.assertEqual(html.count("bindCompressor(document, fridgeSounds.compressor)"), 1)
        # The jar's pickup, drop and the spoon's dip, slots 10 to 12 of its list.
        jar = sounds["foods"]["banana-food-jar"]
        self.assertEqual((jar["pickup"], jar["drop"], jar["dip"], len(jar["clips"])),
                         ([0, 1, 2, 3], [4, 5, 6, 7, 8, 9], [10, 11, 12], 13))
        self.assertEqual(list(sounds["foods"]), ["banana-food-jar"])
        # Every food's floor contact plays slot 26 or 27 of the global list, and this Kitchen, which carries none of the
        # movable toys, holds their module for the fall (babyz/kitchen.md#the-fall-of-the-kitchens-toys).
        self.assertEqual((sounds["contact"]["contact"], len(sounds["contact"]["clips"])), ([0, 1], 2))
        self.assertIn('document.addEventListener("babyz-fridge-food-contact", () => playFoley(fridgeSounds.contact, '
                      '"contact"));', html)
        self.assertEqual(html.count("bindMovableToys(document)"), 1)
        self.assertIn("bindKitchenFridge(document)", html)
        self.assertIn('document.addEventListener("babyz-fridge-door", event => playFoley(fridgeSounds.door, '
                      'event.detail.open ? "open" : "close"));', html)
        self.assertIn('document.addEventListener("babyz-food-dip", event => playFoley(foodSounds(event), "dip"));', html)
        self.assertIn("Press the refrigerator door to open or shut it", html)
        # Without the spoon's bite in the pose view, the food closet stays one of the props and has no module.
        self.assertNotIn('id="kitchen-closet"', html)
        self.assertNotIn("bindKitchenCloset(document)", html)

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
        # The resting roll and the after-tilt bring (-10, 0, 0), (8, 0, -2) and (4, 0, -2) to these points.
        self.assertEqual(whole["points"], [(0, 0), (0, 9), (0, -7), (0, -4)])
        self.assertNotEqual(without["shapes"], whole["shapes"])

    def test_food_closet_door_slots_catalogue_and_toys(self):
        # The installed door: shut, a press anywhere opens it, and open, it shuts on its left ninth, from width / 2 +
        # width / 5 to width / 2 + width / 4, and on the right fourteenth, each width truncated.
        self.assertEqual(closet_door_regions((681, 210, 923, 358)),
                         ((681, 210, 923, 358), ((681, 210, 707, 358), (850, 210, 862, 358), (906, 210, 923, 358))))
        self.assertEqual(closet_slot_rects({"left": 681, "top": 210})[0], (698, 220, 751, 264))
        self.write_toys()
        # The highest ID comes first. A record without the category bit, one with flag 0x1000000, a clothing ID and
        # the Cookie Jar's second record stay out. The Cookie Jar has no string table, so the closet draws nothing for
        # it.
        sponge = {(10, 1003): catalogue(("Sprite_Sponge_X1", 10070, 0x8003)), (6, 63): string_block("Sponge_X1"),
                  **filmstrip("SPONGE_X1_AWAY", (("AwayA", (0, 0, 4, 6), 83), ("", (1, 0, 5, 7), 84)))}
        bottle = {(10, 1003): catalogue(("Sprite_Milk_X1", 10043, 0x8003)), (6, 63): string_block("MILK_X1"), **MILK_AWAY}
        for toy, entries in (("Spoon", SPOON), ("Sponge", sponge), ("Milk Bottle", bottle),
                             ("Cookie Jar", {(10, 1003): catalogue(("Sprite_Cookie_Jar_X1", 10016, 0x8083),
                                                                   ("Sprite_Cookie_X1", 10017, 1))}),
                             ("Block", {(10, 1003): catalogue(("Sprite_Block", 10080, 0x1008001))}),
                             ("Ball", {(10, 1003): catalogue(("Sprite_Ball", 10090, 0x1001))}),
                             ("Bib", {(10, 1003): catalogue(("Sprite_Clot_Bib", 15020, 0x8001))})):
            (self.toys / f"{toy}.toy").write_bytes(resource_pe(entries)[0])
        self.assertEqual(catalogue_order(self.root), ["Spoon", "Sponge", "Milk Bottle", "Cookie Jar"])
        # The travelling chest uses the first AwayA frame. The refrigerator uses the later frames.
        self.assertIn('id="chest-picture-milk-bottle"><image x="0" y="0" width="4" height="6"',
                      chest_pictures(self.root, COLORS))
        room = self.room(RIGHT_CABINET)
        closet = next(layer for layer in kitchen_layers(self.root, room, COLORS, 400, 300, False)
                      if layer["name"] == "KITCHEN_CLOSET")
        view = closet_view(self.root, room, COLORS, 400, 300, closet)
        # The door of width 140 shuts on 15, from 98 to 105 and from 130. The slots count from EntireArea's top-left,
        # (0, 20).
        self.assertIn('<svg class="closet-contents" id="kitchen-closet" viewBox="0 0 400 300" data-open="false" '
                      'data-opening="0,20,140,120" data-closing="0,20,15,120;98,20,105,120;130,20,140,120" '
                      'data-slots="17,30,70,74;70,27,123,71;123,24,176,68;15,94,68,139;68,91,121,136;121,88,174,133" '
                      'data-columns="3" data-limit="1" data-keeps="cookie-jar,milk-bottle,sponge,spoon" '
                      'data-drop="0,20,10,30">', view)
        self.assertIn('<clipPath id="closet-clip"><rect x="0" y="20" width="10" height="10"/></clipPath>', view)
        self.assertTrue(view.startswith('<img data-closet-shown="shut" style='))
        self.assertIn('<img data-closet-shown="open" hidden style=', view)
        # Each toy shows AwayA plus 2, at most its last frame, standing on its slot's bottom with the middles halved
        # toward zero. The Spoon, Sponge and Milk Bottle fill the first row. The Cookie Jar counts toward
        # the scroll limit even though its missing string table leaves the second row blank.
        self.assertRegex(view, r'<g id="kitchen-closet-0-2"><image\s+x="2" y="0" width="4" height="8" href=')
        self.assertRegex(view, r'<g id="kitchen-closet-1-1"><image\s+x="1" y="0" width="4" height="7" href=')
        self.assertIn('<use data-closet-item="spoon" data-slot="0" data-entry="0" data-takes="spoon" '
                      'href="#kitchen-closet-0-2" transform="translate(39 66)"/>', view)
        self.assertIn('<use data-closet-item="sponge" data-slot="1" data-entry="1" data-takes="sponge" '
                      'href="#kitchen-closet-1-1" transform="translate(93 64)"/>', view)
        self.assertIn('<use data-closet-item="milk-bottle" data-slot="2" data-entry="2" data-takes="milk-bottle" '
                      'href="#kitchen-closet-2-2" transform="translate(145 60)"/>', view)
        self.assertEqual(view.count("data-closet-item="), 3)
        # The authored Kitchen has no closet buttons.
        self.assertNotIn("data-closet-button=", view)
        # Without the right cabinet door, or without a Spoon to take, there is no closet to open.
        self.assertEqual(closet_view(self.root, self.room(), COLORS, 400, 300, closet), "")
        (self.toys / "Spoon.toy").unlink()
        self.assertEqual(closet_view(self.root, self.room(RIGHT_CABINET), COLORS, 400, 300, closet), "")

    def test_the_spoon_carries_its_balls_its_draw_rectangle_and_its_poses(self):
        calls = []

        def toy(game_dir, colors, name, point, width, height, hidden=(), groups=(0,), fills=None):
            calls.append((name, point, hidden, groups, fills))
            return {"rect": (90, 80, 110, 130), "origin": (100, 100), "points": [(0, ball) for ball in range(23)],
                    "shapes": f'<circle r="{len(calls)}"/>'}

        with patch("tools.babyz.kitchen_feeding.resting_3d_toy", side_effect=toy):
            view = spoon_view(self.root, COLORS, 400, 300, (50, 60), {"banana-food-jar": 160})
        # The empty spoon, the bitten one without balls 5 to 18, and one full of each food, its four food balls in the
        # food's color.
        self.assertEqual(calls, [("Spoon", (50, 60), (), (0,), None),
                                 ("Spoon", (50, 60), tuple(range(5, 19)), (0,), None),
                                 ("Spoon", (50, 60), (), (0, 1), {19: 160, 20: 160, 21: 160, 22: 160}),
                                 ("Spoon", (50, 60), (), (0, 1), {19: 184, 20: 184, 21: 184, 22: 184})])
        # The hand holds ball 2, the mouth tests ball 4 and the dip ball 18.
        self.assertEqual(view, '<svg class="movable-toy" viewBox="0 0 400 300"><g id="spoon" role="img" '
                               'aria-label="Spoon" display="none" data-hold-ball="0,2" data-mouth-ball="0,4" '
                               'data-dip-ball="0,18" data-draw-rect="-10,-20,10,30" data-food="" '
                               'transform="translate(100 100)"><rect x="-10" y="-20" width="20" height="50" '
                               'fill="none" pointer-events="all" cursor="grab"/><g data-spoon-pose="empty">'
                               '<circle r="1"/></g><g data-spoon-pose="bitten" display="none"><circle r="2"/></g>'
                               '<g data-spoon-pose="full-banana-food-jar" display="none"><circle r="3"/></g>'
                               '<g data-spoon-pose="full-treat" display="none"><circle r="4"/></g></g></svg>')
        with patch("tools.babyz.kitchen_feeding.resting_3d_toy", return_value=None):
            self.assertEqual(spoon_view(self.root, COLORS, 400, 300, (50, 60), {}), "")

    def test_page_opens_the_food_closet_for_the_spoon(self):
        self.write_toys()
        (self.toys / "Spoon.toy").write_bytes(resource_pe(SPOON)[0])
        surface = surface_map({"cellSize": 8, "materials": ["0" * 50], "horizon": [300] * 50, "lowest": [0] * 50})
        # The right cabinet door's list holds four recordings for opening and three for shutting, then two rows
        # without one, as the installed list does.
        rows = ["Sounds root path=.", *(f"c{slot}.wav" for slot in range(7)), "none.wav", "none.wav"]
        self.room({("BMP", "KITCHEN"): bitmap(400, 410, [bytes(400)] * 410), ("SRF", "KITCHEN"): surface,
                   **RIGHT_CABINET, ("TXT", "SOUNDS_AREA_KITCHEN_CABINET"): "\r\n".join(rows).encode(),
                   **{("WAV", f"C{slot}"): pcm_clip(bytes([slot, 8])) for slot in range(7)}})
        page = self.root / "kitchen.html"
        pose = '<section><g id="chair-drop-0"></g><g id="layered-bite" data-frames="0"></g></section>'
        carried = '<svg class="movable-toy" id="spoon-view"></svg>'
        with (patch("tools.babyz.kitchen_browser.entry_pose_view", return_value=pose),
              patch("tools.babyz.kitchen_browser.held_audio", return_value={}),
              patch("tools.babyz.kitchen_browser.spoon_view", return_value=carried) as spoon,
              patch("tools.babyz.kitchen_browser.draw_layers", wraps=draw_layers) as drawn):
            write_kitchen_page(self.root, page)
        html = page.read_text(encoding="utf-8")
        # The closet leaves the props' image and draws shut, then open with its toys, before the refrigerator. The
        # Spoon draws after the toys the hand carries.
        self.assertNotIn("KITCHEN_CLOSET", [layer["name"] for layer in drawn.call_args_list[0].args[3]])
        scene = re.search(r'<div class="scene"[^>]*>(.*?)</div>', html, re.S)[1]
        self.assertEqual(re.findall(r'<img data-closet-shown="\w+"(?: hidden)?|<svg class="closet-contents"|'
                                    r'<img data-fridge-shown="shut"|<svg class="movable-toy" id="spoon-view"', scene),
                         ['<img data-closet-shown="shut"', '<img data-closet-shown="open" hidden',
                          '<svg class="closet-contents"', '<img data-fridge-shown="shut"',
                          '<svg class="movable-toy" id="spoon-view"'])
        self.assertIn('<use data-closet-item="spoon" data-slot="0" data-entry="0" data-takes="spoon"', scene)
        # The Spoon starts at the middle of the closet's shut frame, (0, 20)-(9, 30), and no food of the authored
        # refrigerator gives it a full pose.
        self.assertEqual(spoon.call_args.args[4:], ((4, 25), {}))
        self.assertIn("bindKitchenCloset(document)", html)
        # The module written into the page imports the shared closet through the page's import map.
        self.assertIn('from "babyz-module/babyz/closet.mjs"', html)
        # The authored installation has no recordings, so the sound of a slot filling again has none to play.
        self.assertIn('<script type="application/json" id="closet-audio">{}</script>', html)
        self.assertIn('document.addEventListener("babyz-closet-refill", () => playFoley(closetSounds, "refill", 0));',
                      html)
        # The door plays a sound of the first four slots of its list as it opens and of the next three as it shuts.
        door = json.loads(re.search(r'id="kitchen-door-audio">(.*?)</script>', html)[1])
        self.assertEqual((len(door["clips"]), door["open"], door["close"]), (7, [0, 1, 2, 3], [4, 5, 6]))
        self.assertIn('doorScene.addEventListener("babyz-closet-door-open", () => playFoley(doorSounds, "open"));',
                      html)
        self.assertIn('doorScene.addEventListener("babyz-closet-door-close", () => playFoley(doorSounds, "close"));',
                      html)
        # The refrigerator restores all copies on startup. Both listeners must already be bound.
        restore = html.index("bindKitchenFridge(document)")
        self.assertLess(html.index("bindSpoon(document)"), restore)
        self.assertLess(html.index("bindMilkBottle(document)"), restore)
        self.assertIn('from "babyz-module/babyz/ball-model-drawing.mjs"', html)
        self.assertIn('from "babyz-module/babyz/live-models.mjs"', html)
        self.assertIn("Open the food closet under the microwave", html)

    def test_page_gives_the_closet_foods_from_hidden_models(self):
        self.write_toys()
        (self.toys / "Spoon.toy").write_bytes(resource_pe(SPOON)[0])
        # A Peas Food Jar the food closet lists, which the refrigerator does not hold: its catalogue record, string
        # 1002, Dropped0, Grabbed0 and Resting0, its away filmstrip and its thirteen sounds.
        rows = ["Sounds root path=.", *(f"p{slot}.wav" for slot in range(13))]
        (self.toys / "Peas Food Jar.toy").write_bytes(resource_pe({
            (10, 1003): catalogue(("Sprite_Jar_X3", 10040, 0x8083)), (6, 63): string_block("Jar_X3"),
            **filmstrip("JAR_X3", (("Dropped0", (0, 0, 8, 8), 90, 4), ("Grabbed0", (0, 0, 8, 8), 91, 4),
                                   ("Resting0", (0, 2, 8, 10), 92, 4))),
            **filmstrip("JAR_X3_AWAY", (("AwayA", (0, 0, 6, 6), 93), ("", (1, 0, 7, 7), 94), ("", (2, 0, 8, 8), 95))),
            ("TXT", "SOUNDS_JAR_X3"): "\r\n".join(rows).encode(),
            **{("WAV", f"P{slot}"): pcm_clip(bytes([slot, 9])) for slot in range(13)}})[0])
        surface = surface_map({"cellSize": 8, "materials": ["0" * 50], "horizon": [300] * 50, "lowest": [0] * 50})
        self.room({("BMP", "KITCHEN"): bitmap(400, 410, [bytes(400)] * 410), ("SRF", "KITCHEN"): surface,
                   **RIGHT_CABINET})
        page = self.root / "kitchen.html"
        pose = '<section><g id="chair-drop-0"></g><g id="layered-bite" data-frames="0"></g></section>'
        carried = '<svg class="movable-toy" id="spoon-view"></svg>'
        with (patch("tools.babyz.kitchen_browser.entry_pose_view", return_value=pose),
              patch("tools.babyz.kitchen_browser.held_audio", return_value={}),
              patch("tools.babyz.kitchen_browser.spoon_view", return_value=carried) as spoon):
            write_kitchen_page(self.root, page)
        html = page.read_text(encoding="utf-8")
        scene = re.search(r'<div class="scene"[^>]*>(.*?)</div>', html, re.S)[1]
        self.assertIn('id="chest-picture-peas-food-jar"><image x="0" y="0" width="6" height="6"',
                      chest_pictures(self.root, COLORS))
        # The closet gives the jar from its slot and takes it back, as it does the Spoon.
        self.assertIn('<use data-closet-item="peas-food-jar" data-slot="1" data-entry="1" data-takes="peas-food-jar"',
                      scene)
        self.assertIn('data-keeps="peas-food-jar,spoon" data-drop="0,20,10,30">', scene)
        # The jar's model, hidden and drawn before the Spoon, with its stored frames for every slot of the refrigerator.
        self.assertEqual(re.findall(r'<g id="(peas-food-jar)"|<svg class="movable-toy" id="(spoon-view)"', scene),
                         [("peas-food-jar", ""), ("", "spoon-view")])
        self.assertIn('<g id="peas-food-jar" role="img" aria-label="Peas Food Jar" data-hold-magic="300,300" '
                      'data-flavor="0" data-capacity="10" data-taken="0" data-food-kind="peas-food-jar" '
                      'data-food-model="" display="none" transform="translate(0 0)" data-toy-class="10040">', scene)
        self.assertEqual(re.findall(r'data-food-frame="(\w+)"', scene), ["grabbed", "dropped", "resting"])
        self.assertIn('<g data-food="peas-food-jar" data-places="[[1,122,107],[1,187,106],[1,253,105],[2,124,197],'
                      '[2,189,195],[2,255,193],[2,129,289],[2,194,285],[2,261,281],[0,115,91],[0,182,91],[0,251,91]]" '
                      'display="none"><image data-away-frame="0" display="none" x="0" y="0" width="6" height="6" href=',
                      scene)
        self.assertIn('<image data-away-frame="1" display="none" x="1" y="0" width="6" height="7" href=', scene)
        self.assertRegex(scene, r'<image data-away-frame="2" display="none" x="2" y="0" width="6" height="8" href='
                                r'"data:image/png;base64,[^"]+"/></g></svg>')
        # Its pickup, drop and dip sounds, and the Spoon's full pose in its color.
        sounds = json.loads(re.search(r'<script type="application/json" id="fridge-audio">(.*?)</script>', html)[1])
        jar = sounds["foods"]["peas-food-jar"]
        self.assertEqual((jar["pickup"], jar["drop"], jar["dip"], len(jar["clips"])),
                         ([0, 1, 2, 3], [4, 5, 6, 7, 8, 9], [10, 11, 12], 13))
        self.assertEqual(spoon.call_args.args[5], {"peas-food-jar": 152})
        self.assertIn("drag out a Milk Bottle, the Spoon or a jar or bowl of food. Release it slowly over the open "
                      "closet to put it away.", html)


    def test_stains_use_the_serving_palette_and_end_each_drip_with_its_last_group(self):
        library = self.root / "Resource/BabyzRez.dll"
        self.write_toys()
        colors = [f"#{index:06x}" for index in range(256)]
        self.assertEqual(stain_view(PeFile(library), colors, 400, 300, {}), "")
        groups = []
        for n in range(1, 4):
            groups.extend(((f"AnimDrip{n}", (5, 6, 9, 8), 135, 2), ("", (5, 6, 9, 9), 135, 4),
                           (f"AnimDrip{n}Last", (5, 6, 9, 10), 135, 6)))
        groups.extend((f"Splat{n}", (5, 6, 10, 8), 135, 6) for n in range(1, 7))
        groups.extend((f"FloorSplat{n}", (5, 8, 10, 9), 135, 6) for n in range(1, 3))
        self.write_toys(filmstrip("SPLAT_X1", groups))
        with patch("tools.babyz.kitchen_feeding.frame_source", side_effect=lambda frame, palette: palette[135]):
            markup = stain_view(PeFile(library), colors, 400, 300, {"veggies-food-bowl": 138, "banana-food-jar": 160})
        self.assertIn('id="kitchen-stains" class="food-stains" viewBox="0 0 400 300"', markup)
        pictures = json.loads(re.search(r'id="food-stain-frames">(.*?)</script>', markup)[1])
        # Remapping 135 to 138 is followed by the replacements at 138, 141 and 144.
        for key, target in (("138", 147), ("160", 160), ("184", 184)):
            frames = pictures[key]
            self.assertEqual(list(map(len, frames)), [3] * 3 + [1] * 8)
            self.assertEqual(frames[0], [[5, 6, 4, h, colors[target]] for h in (2, 3, 4)])
            self.assertEqual(frames[8], [[5, 6, 5, 2, colors[target]]])
            self.assertEqual(frames[9], [[5, 8, 5, 1, colors[target]]])

    def test_page_gives_the_sponge_from_a_hidden_model_with_its_sounds(self):
        self.write_toys()
        (self.toys / "Spoon.toy").write_bytes(resource_pe(SPOON)[0])
        # A Sponge the food closet lists: its catalogue record, string 1002, GrabbedA of two frames, DroppedA and
        # RestingA, each group ending on its flag 4, its away filmstrip and its eleven recordings, five drops and six
        # wipes.
        rows = ["Sounds root path=.", *(f"s{slot}.wav" for slot in range(11))]
        (self.toys / "Sponge.toy").write_bytes(resource_pe({
            (10, 1003): catalogue(("Sprite_Sponge_X1", 10070, 0x8003)), (6, 63): string_block("Sponge_X1"),
            **filmstrip("SPONGE_X1", (("GrabbedA", (0, 0, 8, 8), 100), ("", (0, 0, 8, 8), 101, 4),
                                      ("DroppedA", (0, 0, 8, 8), 102, 4), ("RestingA", (0, 2, 8, 10), 103, 4),
                                      ("Scrubbing", (0, 0, 8, 8), 107), ("", (0, 0, 8, 8), 108, 4))),
            **filmstrip("SPONGE_X1_AWAY", (("AwayA", (0, 0, 4, 6), 104), ("", (1, 0, 5, 7), 105),
                                           ("", (2, 0, 6, 8), 106))),
            ("TXT", "SOUNDS_SPONGE_X1"): "\r\n".join(rows).encode(),
            **{("WAV", f"S{slot}"): pcm_clip(bytes([slot, 9])) for slot in range(11)}})[0])
        surface = surface_map({"cellSize": 8, "materials": ["0" * 50], "horizon": [300] * 50, "lowest": [0] * 50})
        self.room({("BMP", "KITCHEN"): bitmap(400, 410, [bytes(400)] * 410), ("SRF", "KITCHEN"): surface,
                   **RIGHT_CABINET})
        page = self.root / "kitchen.html"
        pose = '<section><g id="chair-drop-0"></g><g id="layered-bite" data-frames="0"></g></section>'
        carried = '<svg class="movable-toy" id="spoon-view"></svg>'
        with (patch("tools.babyz.kitchen_browser.entry_pose_view", return_value=pose),
              patch("tools.babyz.kitchen_browser.held_audio", return_value={}),
              patch("tools.babyz.kitchen_browser.spoon_view", return_value=carried)):
            write_kitchen_page(self.root, page)
        html = page.read_text(encoding="utf-8")
        self.assertIn('<div class="scene" data-room="Kitchen" data-chair-sit=', html)
        scene = re.search(r'<div class="scene"[^>]*>(.*?)</div>', html, re.S)[1]
        # The closet gives the Sponge from its slot and takes it back.
        self.assertIn('<use data-closet-item="sponge" data-slot="1" data-entry="1" data-takes="sponge"', scene)
        self.assertIn('data-keeps="sponge,spoon" data-drop="0,20,10,30">', scene)
        # The Sponge's model, hidden and drawn before the Spoon, in the Kitchen, with the size 100 of a new Sponge and
        # its resting, grabbed and dropped frames.
        self.assertEqual(re.findall(r'<g id="(kitchen-sponge)"|<svg class="movable-toy" id="(spoon-view)"', scene),
                         [("kitchen-sponge", ""), ("", "spoon-view")])
        check_toy_model(self, scene, "Kitchen", "sponge", "Sponge", "400 410", toy_class="10070", hidden=True)
        self.assertEqual(re.findall(r'<image data-toy-frame="(\w+)"', scene),
                         ["RestingA", "GrabbedA", "GrabbedA", "DroppedA", "Scrubbing", "Scrubbing"])
        self.assertEqual(html.count("bindMovableToys(document)"), 1)
        # One of its five drops for a pickup and a slow drop, and flavor 8's contact, which the authored installation
        # does not hold.
        sounds = json.loads(re.search(r'<script type="application/json" id="kitchen-toy-audio">(.*?)</script>',
                                      html)[1])
        self.assertEqual((sounds["sponge"]["own"], sounds["sponge"]["wipe"], len(sounds["sponge"]["clips"]),
                          sounds["plastic"]), ([0, 1, 2, 3, 4], [5, 6, 7, 8, 9, 10], 11, {}))
        self.assertIn("""const toyScene = document.querySelector('.scene[data-room="Kitchen"]');""", html)
        for event, call in (("sponge-pickup", 'toySounds.sponge, "own"'), ("sponge-drop", 'toySounds.sponge, "own"'),
                            ("sponge-scrub", 'toySounds.sponge, "wipe"'), ("sponge-contact", 'toySounds.plastic, "contact"')):
            self.assertIn(f'toyScene.addEventListener("babyz-{event}", () => playFoley({call}));', html)
        self.assertIn("Drag the sponge out of the open food closet too, and release it slowly over the closet to put "
                      "it back.", html)

    def test_page_gives_the_rag_from_a_hidden_model_with_its_scrubbing_and_sounds(self):
        self.write_toys()
        (self.toys / "Spoon.toy").write_bytes(resource_pe(SPOON)[0])
        # A Rag the food closet lists, with flags of the food closet and the medicine cabinet: its catalogue record,
        # string 1002, Scrubbing of two frames, DroppedA, GrabbedA and RestingA, each group ending on its flag 4, its
        # away filmstrip and its eleven recordings, five drops and six wipes.
        rows = ["Sounds root path=.", *(f"r{slot}.wav" for slot in range(11))]
        (self.toys / "Rag.toy").write_bytes(resource_pe({
            (10, 1003): catalogue(("Sprite_Rag_X1", 10060, 0xC003)), (6, 63): string_block("Rag_X1"),
            **filmstrip("RAG_X1", (("Scrubbing", (0, 0, 8, 8), 110), ("", (0, 0, 8, 8), 111, 4),
                                   ("DroppedA", (0, 0, 8, 8), 112, 4), ("GrabbedA", (0, 0, 8, 8), 113, 4),
                                   ("RestingA", (0, 2, 8, 10), 114, 4))),
            **filmstrip("RAG_X1_AWAY", (("AwayA", (0, 0, 4, 6), 115, 4),)),
            ("TXT", "SOUNDS_RAG_X1"): "\r\n".join(rows).encode(),
            **{("WAV", f"R{slot}"): pcm_clip(bytes([slot, 7])) for slot in range(11)}})[0])
        surface = surface_map({"cellSize": 8, "materials": ["0" * 50], "horizon": [300] * 50, "lowest": [0] * 50})
        self.room({("BMP", "KITCHEN"): bitmap(400, 410, [bytes(400)] * 410), ("SRF", "KITCHEN"): surface,
                   **RIGHT_CABINET})
        page = self.root / "kitchen.html"
        pose = '<section><g id="chair-drop-0"></g><g id="layered-bite" data-frames="0"></g></section>'
        carried = '<svg class="movable-toy" id="spoon-view"></svg>'
        with (patch("tools.babyz.kitchen_browser.entry_pose_view", return_value=pose),
              patch("tools.babyz.kitchen_browser.held_audio", return_value={}),
              patch("tools.babyz.kitchen_browser.spoon_view", return_value=carried)):
            write_kitchen_page(self.root, page)
        html = page.read_text(encoding="utf-8")
        scene = re.search(r'<div class="scene"[^>]*>(.*?)</div>', html, re.S)[1]
        # The closet gives the Rag from its slot, after the Spoon's, and takes it back.
        self.assertIn('<use data-closet-item="rag" data-slot="1" data-entry="1" data-takes="rag"', scene)
        self.assertIn('data-keeps="rag,spoon" data-drop="0,20,10,30">', scene)
        # The Rag's model, hidden and drawn before the Spoon, in the Kitchen, without a size, which each copy draws,
        # with its resting, grabbed, dropped and scrubbing frames.
        self.assertEqual(re.findall(r'<g id="(kitchen-rag)"|<svg class="movable-toy" id="(spoon-view)"', scene),
                         [("kitchen-rag", ""), ("", "spoon-view")])
        check_toy_model(self, scene, "Kitchen", "rag", "Rag", "400 410", toy_class="10060", hidden=True,
                        toy_size=None)
        self.assertEqual(re.findall(r'<image data-toy-frame="(\w+)"', scene),
                         ["RestingA", "GrabbedA", "DroppedA", "Scrubbing", "Scrubbing"])
        # One of its five drops for a pickup and a slow drop, one of its six wipes for a scrub, and flavor 8's
        # contact, which the authored installation does not hold.
        sounds = json.loads(re.search(r'<script type="application/json" id="kitchen-toy-audio">(.*?)</script>',
                                      html)[1])
        self.assertEqual((sounds["rag"]["own"], sounds["rag"]["wipe"], len(sounds["rag"]["clips"]), sounds["plastic"]),
                         ([0, 1, 2, 3, 4], [5, 6, 7, 8, 9, 10], 11, {}))
        for event, call in (("rag-pickup", 'toySounds.rag, "own"'), ("rag-drop", 'toySounds.rag, "own"'),
                            ("rag-scrub", 'toySounds.rag, "wipe"'), ("rag-contact", 'toySounds.plastic, "contact"')):
            self.assertIn(f'toyScene.addEventListener("babyz-{event}", () => playFoley({call}));', html)
        self.assertIn("Take the rag from the food closet too, and hold it over the baby to give the baby a wipe.", html)
        self.assertNotIn("Drag the sponge", html)

    def test_chest_uses_the_box_and_jar_away_pictures_without_offering_loose_treats(self):
        for name, strip in (("Cracker Box", "Cracker_Box_X1"), ("Cookie Jar", "Cookie_Jar_X1")):
            (self.toys / f"{name}.toy").write_bytes(resource_pe({
                (6, 63): string_block(strip),
                **filmstrip(strip.upper() + "_AWAY", (("AwayA", (0, 0, 4, 6), 125, 4),))})[0])
        pictures = chest_pictures(self.root, COLORS)
        for kind in ("cracker-box", "cookie-jar"):
            self.assertIn(f'id="chest-picture-{kind}"><image x="0" y="0" width="4" height="6"', pictures)
        self.assertNotIn('id="chest-picture-cracker"', pictures)
        self.assertNotIn('id="chest-picture-cookie"', pictures)

    def test_page_carries_the_first_fill_cracker_box_with_its_crackers_and_sounds(self):
        self.write_toys()
        (self.toys / "Spoon.toy").write_bytes(resource_pe(SPOON)[0])
        # A Cracker Box the food closet lists: its catalogue record, string 1002, DroppedA of two frames, GrabbedA and
        # RestingA, each group ending on its flag 4, its away filmstrip, its four crackers' filmstrips and its six
        # recordings, four drops and two pickups.
        rows = ["Sounds root path=.", *(f"c{slot}.wav" for slot in range(6))]
        (self.toys / "Cracker Box.toy").write_bytes(resource_pe({
            (10, 1003): catalogue(("Sprite_Cracker_Box_X1", 10018, 0x8083)), (6, 63): string_block("Cracker_Box_X1"),
            **filmstrip("CRACKER_BOX_X1", (("DroppedA", (0, 0, 8, 8), 120), ("", (0, 0, 8, 8), 121, 4),
                                           ("GrabbedA", (0, 0, 8, 8), 122, 4), ("RestingA", (0, 2, 10, 8), 123, 4))),
            **filmstrip("CRACKER_BOX_X1_AWAY", (("AwayA", (0, 0, 4, 6), 124, 4),)),
            **{key: value for n in range(1, 5) for key, value in filmstrip(f"CRACKER_X{n}", (
                ("DroppedA", (0, 0, 4, 4), 130 + n, 4), ("GrabbedA", (0, 0, 4, 4), 135 + n, 4),
                ("RestingA", (0, 0, 4, 2), 140 + n, 4))).items()},
            ("TXT", "SOUNDS_CRACKER_BOX_X1"): "\r\n".join(rows).encode(),
            **{("WAV", f"C{slot}"): pcm_clip(bytes([slot, 5])) for slot in range(6)}})[0])
        surface = surface_map({"cellSize": 8, "materials": ["0" * 50], "horizon": [300] * 50, "lowest": [0] * 50})
        self.room({("BMP", "KITCHEN"): bitmap(400, 410, [bytes(400)] * 410), ("SRF", "KITCHEN"): surface,
                   **RIGHT_CABINET})
        page = self.root / "kitchen.html"
        pose = '<section><g id="chair-drop-0"></g><g id="layered-bite" data-frames="0"></g></section>'
        carried = '<svg class="movable-toy" id="spoon-view"></svg>'
        drawn = []

        def record(indices, width, height, layers):
            drawn.append([layer["name"] for layer in layers])
            draw_layers(indices, width, height, layers)

        with (patch("tools.babyz.kitchen_browser.entry_pose_view", return_value=pose),
              patch("tools.babyz.kitchen_browser.held_audio", return_value={}),
              patch("tools.babyz.kitchen_browser.spoon_view", return_value=carried),
              patch("tools.babyz.kitchen_browser.draw_layers", side_effect=record)):
            write_kitchen_page(self.root, page)
            # The host can hold repeated copies, even with the same session number.
            row = bytearray(736)
            path = rb"\Resource\Toyz\Cracker Box.toy"
            row[:len(path)] = path
            struct.pack_into("<hxx4i", row, 0x20c, 23, 60, 200, 70, 206)
            other = row.copy()
            struct.pack_into("<4i", other, 0x210, 80, 220, 90, 226)
            host, fridge = self.root / "floor.lkv", self.root / "shelves.lkv"
            host.write_bytes(row + other)
            fridge.write_bytes(bytes(9 * 736))
            restored = self.root / "restored.html"
            write_kitchen_page(self.root, restored, toy_placements=host, fridge_placements=fridge)
        html = restored.read_text(encoding="utf-8")
        self.assertEqual(json.loads(unescape(re.search(r'data-kitchen-foods="([^"]+)"', html)[1])),
                         [{"id": "milk-bottle", "slots": [], "room": []}])
        self.assertIn('display="none" viewBox="0 0 400 410"><g id="kitchen-cracker-box"', html)
        self.assertEqual(re.findall(r'<g id="(kitchen-cracker-box-[\d-]+)"[^>]*transform="([^"]+)"', html),
                         [("kitchen-cracker-box-23", "translate(60 198)"),
                          ("kitchen-cracker-box-23-2", "translate(80 218)")])
        html = page.read_text(encoding="utf-8")
        scene = re.search(r'<div class="scene"[^>]*>(.*?)</div>', html, re.S)[1]
        # The closet gives the box from its slot and takes it back.
        self.assertIn('data-takes="cracker-box"', scene)
        self.assertIn('data-keeps="cracker-box,spoon" data-drop="0,20,10,30">', scene)
        # The first fill's box is carried in the Kitchen, with the size 100 of a new box, and left out of the image of
        # the other toys. Its four crackers follow as hidden models, edible at 100, before the Spoon.
        self.assertFalse(any("Cracker Box" in names for names in drawn))
        self.assertEqual(re.findall(r'<g id="(kitchen-cracker[\w-]*)"|<svg class="movable-toy" id="(spoon-view)"',
                                    scene),
                         [("kitchen-cracker-box", ""), ("kitchen-cracker-1", ""), ("kitchen-cracker-2", ""),
                          ("kitchen-cracker-3", ""), ("kitchen-cracker-4", ""), ("", "spoon-view")])
        check_toy_model(self, scene, "Kitchen", "cracker-box", "Cracker Box", "400 410", toy_class="10018")
        check_treat_models(self, scene, "cracker", "400 410")
        self.assertEqual(re.findall(r'<image data-toy-frame="(\w+)"', scene),
                         ["RestingA", "GrabbedA", "DroppedA", "DroppedA", *(["RestingA", "GrabbedA", "DroppedA"] * 4)])
        # One of the box's two pickups, and one of its four drops for a slow drop, a contact and a new treat. A
        # cracker's global slots 26 and 27 are not in the authored installation.
        sounds = json.loads(re.search(r'<script type="application/json" id="kitchen-toy-audio">(.*?)</script>',
                                      html)[1])
        self.assertEqual((sounds["crackerBox"]["drop"], sounds["crackerBox"]["pickup"],
                          len(sounds["crackerBox"]["clips"]), sounds["pickup"]), ([0, 1, 2, 3], [4, 5], 6, {}))
        for event, call in (("cracker-box-pickup", 'toySounds.crackerBox, "pickup"'),
                            ("cracker-box-drop", 'toySounds.crackerBox, "drop"'),
                            ("cracker-box-contact", 'toySounds.crackerBox, "drop"'),
                            ("cracker-pickup", 'toySounds.pickup, "pickup"'),
                            ("cracker-drop", 'toySounds.pickup, "pickup"'),
                            ("cracker-contact", 'toySounds.pickup, "pickup"')):
            self.assertIn(f'toyScene.addEventListener("babyz-{event}", () => playFoley({call}));', html)
        self.assertIn("Press the top of the cracker box to take out a cracker. The box always has another one. "
                      "Release a cracker slowly over the top of a box to put it back.", html)

    def test_page_carries_the_cookie_jar_with_its_lid_and_cookie_as_hidden_models(self):
        self.write_toys()
        (self.toys / "Spoon.toy").write_bytes(resource_pe(SPOON)[0])
        write_cookie_jar(self.toys)
        surface = surface_map({"cellSize": 8, "materials": ["0" * 50], "horizon": [300] * 50, "lowest": [0] * 50})
        self.room({("BMP", "KITCHEN"): bitmap(400, 410, [bytes(400)] * 410), ("SRF", "KITCHEN"): surface,
                   **RIGHT_CABINET})
        page = self.root / "kitchen.html"
        pose = '<section><g id="chair-drop-0"></g><g id="layered-bite" data-frames="0"></g></section>'
        carried = '<svg class="movable-toy" id="spoon-view"></svg>'
        with (patch("tools.babyz.kitchen_browser.entry_pose_view", return_value=pose),
              patch("tools.babyz.kitchen_browser.held_audio", return_value={}),
              patch("tools.babyz.kitchen_browser.spoon_view", return_value=carried)):
            write_kitchen_page(self.root, page)
        html = page.read_text(encoding="utf-8")
        scene = re.search(r'<div class="scene"[^>]*>(.*?)</div>', html, re.S)[1]
        # The closet gives the jar from its slot and takes it back.
        self.assertIn('data-takes="cookie-jar"', scene)
        self.assertIn('data-keeps="cookie-jar,spoon" data-drop="0,20,10,30">', scene)
        # The first fill places no jar, so the jar comes as a hidden model with the size 100 of a new jar, and its
        # cookie as a hidden model, edible at 100, before the Spoon. The jar holds its lid's FloorLidOpen frame.
        self.assertEqual(re.findall(r'<g id="(kitchen-cookie[\w-]*)"|<svg class="movable-toy" id="(spoon-view)"',
                                    scene),
                         [("kitchen-cookie-jar", ""), ("kitchen-cookie", ""), ("", "spoon-view")])
        check_toy_model(self, scene, "Kitchen", "cookie-jar", "Cookie Jar", "400 410", toy_class="10016", hidden=True)
        check_treat_models(self, scene, "cookie", "400 410")
        self.assertEqual(re.findall(r'<image data-toy-frame="(\w+)"', scene),
                         ["RestingA", "GrabbedA", "DroppedA", "DroppedA", "FloorLidOpen", "RestingA", "GrabbedA",
                          "DroppedA"])
        # One of the jar's four pickups, and one of its eight drops for a slow drop, a contact and a new cookie. The
        # cookie's global slots 26 and 27 are not in the authored installation.
        sounds = json.loads(re.search(r'<script type="application/json" id="kitchen-toy-audio">(.*?)</script>',
                                      html)[1])
        self.assertEqual((sounds["cookieJar"]["drop"], sounds["cookieJar"]["pickup"],
                          len(sounds["cookieJar"]["clips"]), sounds["pickup"]), (list(range(8)), [8, 9, 10, 11], 12, {}))
        for event, call in (("cookie-jar-pickup", 'toySounds.cookieJar, "pickup"'),
                            ("cookie-jar-drop", 'toySounds.cookieJar, "drop"'),
                            ("cookie-jar-contact", 'toySounds.cookieJar, "drop"'),
                            ("cookie-pickup", 'toySounds.pickup, "pickup"'),
                            ("cookie-drop", 'toySounds.pickup, "pickup"'),
                            ("cookie-contact", 'toySounds.pickup, "pickup"')):
            self.assertIn(f'toyScene.addEventListener("babyz-{event}", () => playFoley({call}));', html)
        self.assertIn("Take the cookie jar from the food closet too. Press the top of the jar to open or shut its lid, "
                      "and press just below the open lid to take out a cookie. Release a cookie slowly there to put it "
                      "back.", html)
        self.assertNotIn("Press the top of the cracker box", html)

if __name__ == "__main__":
    unittest.main()
