"""The prepared Attic, Back Yard, Clothes Closet, Family Room and Playroom from authored resources (babyz/rooms.md)."""

import json
from pathlib import Path
import re
import struct
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

from server.petz.assets import PeFile
from tests.babyz.test_installed_rooms import ENTRY_TOYS, FIRST_FILL, LEDGE_LIST, LEDGES
from tests.babyz.test_kitchen_scene import filmstrip, module
from tests.babyz.test_nursery_inventory import pcm_clip
from tests.babyz.test_nursery_props import DOLL, bitmap, doll_skeleton
from tests.petz.fixtures.resource_pe import resource_pe
from tests.shared.scp_fixture import END, START, descriptors, fixture as script_fixture
from tools.babyz.changing_table import table_attribute
from tools.babyz.kitchen_preview import draw_layers
from tools.babyz.nursery_preview import RESTING_3D_TOYS, resting_3d_toy
from tools.babyz.pose_preview import ROOM_LEDGES, SHORT_LEDGES
from tools.babyz.room_browser import write_room_page
from tools.babyz.room_preview import ROOMS, first_fill_points, room_layers, toy_layer
from tools.petz.assets.kinds.surface_maps import encode as surface_map

COLORS = [f"#{index:02x}{index:02x}{index:02x}" for index in range(256)]
# Family Room props, each in its own color, with a decoy frame where the drawn frame is not the first. Rectangle
# bottoms: the mask 6, the window and the fire 8. The fire has a frame for each of its groups, and the fireplace switch
# its one frame, which the room's image leaves out.
FAMILY_ROOM = {
    "RECORD_CLOSET_MASK": (("Mask", (10, 0, 12, 6), 11),),
    "FAMILYROOM_WIND": (("Window_State1", (0, 0, 4, 8), 1), ("Window_State0", (1, 1, 5, 9), 12)),
    "FAMILYROOM_FIRE": (("FireA", (20, 2, 30, 8), 2), ("FireB", (20, 2, 30, 8), 3), ("FireOn", (20, 3, 30, 8), 4),
                        ("FireOff", (20, 3, 30, 8), 5), ("FireNormal", (20, 4, 30, 8), 13)),
    "FAMILYROOM_FIREPLACE_KEY": (("Key_State1", (14, 1, 17, 4), 14),),
}


def pixel_filmstrip(name: str, label: str, rect, rows) -> dict:
    """FLH and FLM resources of one version-101 frame whose rows, from the top, hold the given palette indices."""
    left, top, right, bottom = rect
    stride = (right - left + 3) & ~3
    header = struct.pack("<I4H", 101, 1, right - left, bottom - top, 0)
    header += struct.pack("<4h8x16sII", left, top, right, bottom, label.encode(), 0, 0)
    return {("FLH", name): header, ("FLM", name): b"".join(bytes(row).ljust(stride, b"\0") for row in reversed(rows))}


class RoomSceneTests(unittest.TestCase):
    def setUp(self):
        temp = TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.toys = self.root / "Resource/Toyz"
        self.toys.mkdir(parents=True)
        (self.root / "Resource/Area").mkdir()

    def room(self, name: str, films: dict, extra=None) -> PeFile:
        entries = dict(extra or {})
        for film, frames in films.items():
            entries.update(filmstrip(film, frames))
        path = self.root / f"Resource/Area/{name}.env"
        path.write_bytes(resource_pe(entries)[0])
        return PeFile(path)

    @staticmethod
    def drawn(layers):
        return [(layer["name"], layer["rect"]) for layer in layers]

    def test_rooms_place_the_first_fill_and_entry_toys_the_room_inventory_decodes(self):
        for room, spec in ROOMS.items():
            with self.subTest(room=room):
                rows = FIRST_FILL[room]
                self.assertEqual(spec.larger, tuple((toy, (x, y)) for toy, layout, _, _, x, _, y in rows
                                                    if layout in ("larger", "both")))
                self.assertEqual(spec.smaller, tuple((toy, (x, y)) for toy, layout, _, _, x, _, y in rows
                                                     if layout in ("other", "both")))
                entry = [(toy, (x, y)) for name, toy, _, _, x, _, y in ENTRY_TOYS if name == room]
                self.assertEqual([(toy, larger, other) for toy, larger, other in spec.entry],
                                 [(entry[0][0], entry[0][1], entry[1][1])] if entry else [])
        # The entry toys follow the first fill, at the point of the chosen layout.
        self.assertEqual(first_fill_points("Clothes Closet", False)[-1], ("BathTub", (402, 465)))
        self.assertEqual(first_fill_points("Family Room", True)[-1], ("Record Player", (629, 490)))

    def test_pages_carry_the_short_ledges_each_room_appends(self):
        # The installed comparison checks LEDGES against each room's RealInitArea. ROOM_LEDGES keeps those exact
        # original entries first and extends the playable house with Petz-style room ledges.
        ledges = {room: tuple(row[1] for row in rows if row[0] == LEDGE_LIST) for room, rows in LEDGES.items()}
        self.assertEqual(SHORT_LEDGES, {room: rows for room, rows in ledges.items() if rows})
        for room, rows in SHORT_LEDGES.items():
            self.assertEqual(ROOM_LEDGES[room][:len(rows)], rows)
        self.assertEqual(set(ROOM_LEDGES),
                         {"Attic", "Back Yard", "Clothes Closet", "Family Room", "Kitchen", "Nursery", "Playroom"})

    def test_family_room_props_draw_at_rest_by_bottom_then_creation(self):
        room = self.room("Family Room", FAMILY_ROOM)
        # No toy module exists, so InitFillToyz creates none, and the fireplace switch draws nothing in state 0.
        layers = room_layers(self.root, "Family Room", room, COLORS, 32, 10, True)
        self.assertEqual(self.drawn(layers), [
            ("RECORD_CLOSET_MASK", (10, 0, 12, 6)),
            # Window_State0 takes Window_State1's top-left. The window and the fire tie and keep creation order.
            ("FAMILYROOM_WIND", (0, 0, 4, 8)), ("FAMILYROOM_FIRE", (20, 4, 30, 8))])
        indices = bytearray(32 * 10)
        draw_layers(indices, 32, 10, layers)
        self.assertEqual([indices[y * 32 + x] for x, y in ((10, 0), (0, 0), (4, 8), (20, 3), (20, 4))],
                         [11, 12, 0, 0, 13])

    def test_clothes_closet_closets_genie_and_mirror_reflecting_the_strip_to_its_left(self):
        films = {
            "CHANGEROOM_DIAPER_GENIE": (("Genie_State1", (40, 0, 44, 8), 3), ("Closed", (40, 2, 44, 5), 14)),
            "CHANGEROOM_CLOTHESCLOS": (("NewLabel", (0, 0, 2, 2), 4), ("EntireArea", (16, 3, 18, 5), 15)),
            "CHANGEROOM_CLOTHESCLOS_BOTTOM": (("EntireArea", (50, 6, 54, 10), 16),),
            # The shut cabinet draws CabClosed at EntireArea's top-left, one pixel left of its own bounds.
            "CHANGEROOM_MEDCAB": (("CabClosed", (61, 1, 64, 4), 17), ("EntireArea", (60, 1, 66, 4), 5)),
        }
        # Every backdrop pixel holds its column. The mirror's glass is index 253 and its strip lies 215 pixels left.
        glass = (9, 253, 253, 9)
        mirror = pixel_filmstrip("CHANGEROOM_MIRROR", "EntireArea", (230, 2, 234, 6), (glass, glass, glass, (9,) * 4))
        room = self.room("Clothes Closet", films, {("BMP", "CLOTHESCLOSET"): bitmap(240, 8, [bytes(range(240))] * 8),
                                                   **mirror})
        layers = room_layers(self.root, "Clothes Closet", room, COLORS, 240, 8, True)
        self.assertEqual(self.drawn(layers), [
            ("CHANGEROOM_MEDCAB", (60, 1, 63, 4)), ("CHANGEROOM_DIAPER_GENIE", (40, 2, 44, 5)),
            ("CHANGEROOM_CLOTHESCLOS", (16, 3, 18, 5)), ("CHANGEROOM_MIRROR", (230, 2, 234, 6)),
            ("CHANGEROOM_CLOTHESCLOS_BOTTOM", (50, 6, 54, 10))])
        composite = bytearray(bytes(range(240)) * 8)
        foreground = [None] * (240 * 8)
        for indices in (composite, foreground):
            draw_layers(indices, 240, 8, layers)
            # The glass shows the strip from x 15 to 18 flipped: the backdrop in row 2 and the closet drawn before the
            # mirror in rows 3 and 4. The frame keeps its own pixels.
            self.assertEqual([indices[y * 240 + x] for x, y in ((231, 2), (232, 2), (231, 3), (232, 4), (230, 2),
                                                                (233, 5))], [17, 16, 15, 15, 9, 9])
        self.assertEqual([composite[1 * 240 + x] for x in (59, 60, 62, 63)], [59, 17, 17, 63])
        self.assertEqual((composite[2 * 240 + 40], composite[1 * 240 + 40]), (14, 40))

    def test_toys_rest_hang_and_draw_their_needle_and_front(self):
        module(self.toys / "Tall Green Plant.toy",
               {"PLANT_X1": (("DroppedA", (0, 0, 4, 4), 20), ("RestingA", (0, 0, 10, 20), 21))})
        module(self.toys / "Cuckoo Clock.toy", {"CLOC_C1": (("RestingA", (0, 0, 10, 10), 22),
                                                            ("HangingA", (0, 0, 6, 8), 23))})
        module(self.toys / "Plane.toy", {"PLANE_X1": (("RestingA", (0, 0, 8, 4), 24),)})
        module(self.toys / "Record Player.toy", {
            "RECORD_PLAYER_X1": (("DroppedA", (0, 0, 4, 4), 1), ("RestingA", (0, 0, 20, 10), 25)),
            "RECORD_PLAYER_NEEDLE_X1": (("DroppedA", (0, 0, 2, 2), 1), ("RestingA", (0, 0, 6, 4), 26))})
        module(self.toys / "BathTub.toy", {"BATHTUB_X1_BACK": (("Back", (0, 0, 20, 12), 30),),
                                           "BATHTUB_X1_FRONT": (("SloshBig", (0, 0, 4, 4), 31),
                                                                ("SloshSmall", (0, 3, 20, 12), 32))})
        room = self.room("Family Room", FAMILY_ROOM)
        layers = room_layers(self.root, "Family Room", room, COLORS, 1024, 768, True)
        # The Teddy Bear and the Train have no module. The hanging clock's depth offset puts it after the props and
        # before the toys, and the Record Player follows the first fill.
        self.assertEqual(self.drawn(layers)[3:], [
            ("Cuckoo Clock", (927, 44, 933, 52)), ("Tall Green Plant", (934, 268, 944, 288)),
            ("Plane", (866, 435, 874, 439)), ("Record Player", (619, 485, 639, 495))])
        self.assertEqual(self.drawn(room_layers(self.root, "Family Room", room, COLORS, 1024, 768, False))[3:],
                         [("Record Player", (435, 434, 455, 444))])
        indices = bytearray(1024 * 768)
        draw_layers(indices, 1024, 768, layers)

        def at(x, y):
            return indices[y * 1024 + x]

        # The needle's top-right corner lies 54 right of and 35 above the player's middle, (629, 490).
        self.assertEqual([at(927, 44), at(619, 485), at(677, 455), at(682, 458), at(683, 455), at(676, 455)],
                         [23, 25, 26, 26, 0, 0])
        tub = toy_layer(self.root, COLORS, "BathTub", (500, 600), 1024, 768)
        self.assertEqual(tub["rect"], (490, 594, 510, 606))
        indices = bytearray(1024 * 768)
        draw_layers(indices, 1024, 768, [tub])
        # The first SloshSmall frame lies 15 below the tub's top-left, whatever its own bounds.
        self.assertEqual([at(490, 594), at(490, 608), at(490, 609), at(509, 617)], [30, 0, 32, 32])

    def test_saved_still_toys_are_clipped_and_sorted_without_repeating_the_entry_furniture(self):
        module(self.toys / "Tall Green Plant.toy", {"PLANT_X1": (("RestingA", (0, 0, 10, 20), 21),)})
        module(self.toys / "Record Player.toy", {
            "RECORD_PLAYER_X1": (("RestingA", (0, 0, 20, 10), 25),),
            "RECORD_PLAYER_NEEDLE_X1": (("RestingA", (0, 0, 6, 4), 26),)})
        room = self.room("Family Room", FAMILY_ROOM)
        # The smaller layout has no plant. Restore both copies around its Record Player, a saved point and a
        # full rectangle, and keep the player even when the room file is empty.
        saved = [("Tall Green Plant", (1023, 760), (1023, 760, 1023, 760)),
                 ("Tall Green Plant", (12, 110), (7, 100, 17, 120))]
        layers = room_layers(self.root, "Family Room", room, COLORS, 1024, 768, False, saved=saved)
        self.assertEqual(self.drawn(layers)[3:], [("Tall Green Plant", (7, 100, 17, 120)),
                                                 ("Record Player", (435, 434, 455, 444)),
                                                 ("Tall Green Plant", (1014, 748, 1024, 768))])
        empty = room_layers(self.root, "Family Room", room, COLORS, 1024, 768, True, saved=[])
        self.assertEqual(self.drawn(empty)[3:], [("Record Player", (619, 485, 639, 495))])

    def test_dolls_rest_through_the_shared_renderer_with_their_own_models(self):
        script = script_fixture([[START, 1, 2, END]])
        struct.pack_into("<I", script, 82, 4)
        entries = {("SCP", "DOLL"): bytes(script)}
        entries["BHD", "DOLL"], entries["BDT", "DOLL1"] = doll_skeleton(
            ((99, 99, 99, 0, 0),) * 4, ((0, 0, 0, 0, 0), (0, -40, 0, 0, 64), (30, -10, -10, 0, 0), (0, 10, 0, 0, 0)))
        for toy in ("Brown Rag Doll", "Teddy Bear", "Big Teddy Bear"):
            entries["LNZ", RESTING_3D_TOYS[toy][0]] = DOLL
            (self.toys / f"{toy}.toy").write_bytes(resource_pe({("TXT", "AUTHORED"): b"toy"})[0])
        (self.root / "Resource/BabyzRez.dll").write_bytes(resource_pe(entries)[0])
        (self.root / "Babyz.exe").write_bytes(descriptors())
        self.assertEqual({toy: RESTING_3D_TOYS[toy][0] for toy in ("Brown Rag Doll", "Teddy Bear", "Big Teddy Bear")},
                         {"Brown Rag Doll": "DOLLY2", "Teddy Bear": "BROWNTEDDY", "Big Teddy Bear": "BIGWHITETEDDY"})
        room = self.room("Attic", {"ATTIC_WINDOW": (("Window_State1", (0, 0, 4, 4), 1),
                                                    ("Window_State0", (0, 0, 4, 4), 2))})
        layers = room_layers(self.root, "Attic", room, COLORS, 1024, 768, False)
        doll = resting_3d_toy(self.root, COLORS, "Brown Rag Doll", (473, 448), 1024, 768)
        self.assertEqual(self.drawn(layers), [("ATTIC_WINDOW", (0, 0, 4, 4)), ("Brown Rag Doll", doll["rect"])])
        for toy, point in (("Teddy Bear", (225, 392)), ("Big Teddy Bear", (800, 275))):
            with self.subTest(toy=toy):
                left, top, right, bottom = resting_3d_toy(self.root, COLORS, toy, point, 1024, 768)["rect"]
                self.assertLessEqual(max(abs((left + right) / 2 - point[0]), abs((top + bottom) / 2 - point[1])), 1)

    def test_the_clothes_closet_scene_names_the_changing_table_only_with_its_frames(self):
        # Area_ClothesCloset::RealInitArea's ledge: its bounds and its sit point (babyz/rooms.md).
        pose = '<section><g id="table-drop-0"></g></section>'
        self.assertEqual(table_attribute("Clothes Closet", pose), ' data-changing-table="0,0,265,235,80,187,60"')
        self.assertEqual(table_attribute("Clothes Closet", '<section><g id="crib-sit-0"></g></section>'), "")
        self.assertEqual(table_attribute("Back Yard", pose), "")
        # A table's group drawn live is one the page makes from the live frames' list.
        live = '<script type="application/json" id="baby-live">{"groups":[["table-drop-0",5691,{}]]}</script>'
        self.assertEqual(table_attribute("Clothes Closet", live), table_attribute("Clothes Closet", pose))

    def test_page_places_the_baby_on_the_room_floor_and_keeps_it_in_that_room(self):
        surface = surface_map({"cellSize": 8, "materials": ["00"], "horizon": [6, 2], "lowest": [0, 0]})
        self.room("Back Yard", {"BACKYARD_DINO": (("Dino", (2, 2, 6, 6), 9),)},
                  {("BMP", "BACKYARD"): bitmap(16, 8, [bytes(16)] * 8), ("SRF", "BACKYARD"): surface})
        page = self.root / "back-yard.html"
        site = self.root / "back-yard"
        with patch("tools.babyz.room_browser.entry_pose_view",
                   return_value='<section id="pose"></section>') as pose_view:
            write_room_page(self.root, "Back Yard", page)
            pose_view.return_value = ('<script type="application/json" id="baby-live">'
                                      '{"groups":[["slide-down-0",6135,{}]]}</script>')
            write_room_page(self.root, "Back Yard", site, hosted=True)
        html = page.read_text(encoding="utf-8")
        # Only the Clothes Closet's pose view holds the changing table.
        self.assertFalse(pose_view.call_args.kwargs["table"])
        self.assertTrue(pose_view.call_args.kwargs["slide"])
        self.assertTrue(pose_view.call_args.kwargs["reach"])
        self.assertIn('<div class="scene" data-room="Back Yard">', html)
        self.assertNotIn("top of the dinosaur slide", html)
        self.assertIn("<title>Babyz Back Yard</title>", html)
        self.assertIn("<h1>Back Yard</h1>", html)
        self.assertIn("in the smaller window layout", html)
        self.assertIn('aria-label="Baby in the Back Yard"', html)
        # The storage panel keeps the baby in this room.
        self.assertIn('<p id="babyz-storage" data-room="Back Yard">', html)
        # The 16-pixel room centres the 51 entry columns on x 8 and reads the Back Yard's own horizons.
        self.assertEqual(re.search(r'data-first-x="([^"]+)"', html)[1], "-17")
        self.assertEqual(re.search(r'data-entry-floors="([^"]+)"', html)[1], ",".join(["6"] * 25 + ["2"] * 26))
        self.assertEqual(re.search(r'data-room-floors="([^"]+)"', html)[1], "6,2")
        # The Back Yard carries its mapped stone-wall and tree-limb Petz ledges.
        self.assertEqual(re.search(r'data-room-ledges="([^"]+)"', html)[1],
                         ";".join(",".join(map(str, row)) for row in ROOM_LEDGES["Back Yard"]))
        self.assertIn('<script type="application/json" id="held-audio" data-diaper-status="0">{}</script>', html)
        self.assertIn('console.warn("Back Yard audio:", error)', html)
        hosted = (site / "index.html").read_text(encoding="utf-8")
        self.assertIn(' data-slide="150,100,325,225,250,220,-26"', hosted)
        self.assertIn("top of the dinosaur slide", hosted)
        backdrop = re.search(r'<img class="backdrop"[^>]*src="\./assets/([0-9a-f]{64})\.png"', hosted)
        self.assertIsNotNone(backdrop)
        self.assertTrue((site / "assets" / f"{backdrop[1]}.png").is_file())
        self.assertNotIn("data:image/png", hosted)

    def test_the_family_room_offers_its_three_couch_seats_only_with_their_actions(self):
        surface = surface_map({"cellSize": 8, "materials": ["00"], "horizon": [6, 2], "lowest": [0, 0]})
        backdrop = ROOMS["Family Room"].backdrop
        self.room("Family Room", FAMILY_ROOM, {
            ("BMP", backdrop): bitmap(16, 8, [bytes(16)] * 8), ("SRF", backdrop): surface})
        ledges = "100,120,290,300,195,275,-26;0,135,200,315,105,290,-32;0,170,140,350,50,325,-36"
        for ready in (False, True):
            page = self.root / f"couch-{ready}.html"
            pose = '<section id="pose">' + ('<g id="couch-actions"></g>' if ready else '') + '</section>'
            with patch("tools.babyz.room_browser.entry_pose_view", return_value=pose) as prepare:
                write_room_page(self.root, "Family Room", page)
            self.assertTrue(prepare.call_args.kwargs["couch"])
            self.assertTrue(prepare.call_args.kwargs["reach"])
            html = page.read_text(encoding="utf-8")
            self.assertEqual(f' data-couch="{ledges}"' in html, ready)
            self.assertEqual("over the couch" in html, ready)

    def test_each_window_swaps_its_two_frames_at_the_open_rectangle_and_plays_its_own_sounds(self):
        surface = surface_map({"cellSize": 8, "materials": ["00"], "horizon": [6, 2], "lowest": [0, 0]})
        frames = FAMILY_ROOM["FAMILYROOM_WIND"]
        for room, name, films in (
            ("Family Room", "FAMILYROOM_WIND", FAMILY_ROOM),
            ("Attic", "ATTIC_WINDOW", {"ATTIC_WINDOW": frames}),
            ("Playroom", "PLAYROOM_WIND", {"PLAYROOM_WIND": frames,
                                          "PLAYROOM_STATIC_WINDOW": (("Static_Wind", (8, 0, 12, 4), 3),)}),
        ):
            with self.subTest(room=room):
                backdrop = ROOMS[room].backdrop
                rows = ["Sounds root path=."] + ["open.wav"] * 4 + ["close.wav"] * 3
                self.room(room, films, {
                    ("BMP", backdrop): bitmap(16, 8, [bytes(16)] * 8), ("SRF", backdrop): surface,
                    ("TXT", f"SOUNDS_AREA_{backdrop}_WINDOW"): "\r\n".join(rows).encode(),
                    ("WAV", "OPEN"): pcm_clip(bytes([1, 2])), ("WAV", "CLOSE"): pcm_clip(bytes([2, 1])),
                })
                page = self.root / f"{backdrop}.html"
                with patch("tools.babyz.room_browser.entry_pose_view", return_value='<section id="pose"></section>'):
                    write_room_page(self.root, room, page)
                html = page.read_text(encoding="utf-8")
                self.assertEqual(html.count('data-nursery-window="'), 1)
                hit = 'style="left:0.0%;top:0.0%;width:25.0%;height:100.0%"'
                audio = f"{backdrop}-window-audio"
                control = (f'<input type="checkbox" aria-label="{room} window" data-nursery-window="{name}" '
                           f'data-window-audio="{audio}" data-stain-area="0,0,4,8" {hit}>')
                images = re.findall(f'<img {hit} src="([^"]+)"', html.split(control)[1])
                self.assertEqual(len(set(images)), 2)
                sounds = json.loads(re.search(f'id="{audio}">(.*?)</script>', html)[1])
                self.assertEqual((sounds["open"], sounds["close"]), ([0] * 4, [1] * 3))
                self.assertIn("Press the window to open or close it.", html)
                self.assertIn("restoreNurseryWindows(document", html)

    def test_attic_page_flies_the_flowers_butterflies_behind_its_props(self):
        surface = surface_map({"cellSize": 8, "materials": ["00"], "horizon": [6, 2], "lowest": [0, 0]})
        self.room("Attic", {"ATTIC_WINDOW": (("Window_State1", (0, 0, 4, 4), 1), ("Window_State0", (0, 0, 4, 4), 2))},
                  {("BMP", "ATTIC"): bitmap(16, 8, [bytes(16)] * 8), ("SRF", "ATTIC"): surface})
        self.room("Back Yard", {"BACKYARD_DINO": (("Dino", (2, 2, 6, 6), 9),)},
                  {("BMP", "BACKYARD"): bitmap(16, 8, [bytes(16)] * 8), ("SRF", "BACKYARD"): surface})

        def page(room, name):
            with patch("tools.babyz.room_browser.entry_pose_view", return_value='<section id="pose"></section>'):
                write_room_page(self.root, room, self.root / name)
            return (self.root / name).read_text(encoding="utf-8")

        sentence = "Once in a while a butterfly comes to the window and flutters outside it."
        # Without Flowers.toy no butterfly comes.
        bare = page("Attic", "attic-bare.html")
        # The room's floor names the Attic's original short ledges followed by its mapped box and TV ledges.
        self.assertEqual(re.search(r'data-room-ledges="([^"]+)"', bare)[1],
                         ";".join(",".join(map(str, row)) for row in ROOM_LEDGES["Attic"]))
        for text in ('class="butterflies"', "babyz/butterflies.mjs", sentence):
            self.assertNotIn(text, bare)
        # Each kind's two resting groups, FlyA's two frames and FlyB's one, each frame in its own color.
        films = {}
        for kind, color in (("BFLY_O1", 40), ("BFLY_Y1", 50)):
            films.update(filmstrip(kind, (("RestingA", (0, 0, 3, 5), color, 6), ("RestingB", (2, 2, 6, 6), color + 4, 6),
                                          ("FlyA", (1, 2, 5, 6), color + 1, 2),
                                          ("", (0, 2, 6, 6), color + 2, 4), ("FlyB", (0, 1, 8, 4), color + 3, 6))))
        (self.toys / "Flowers.toy").write_bytes(resource_pe(films)[0])
        html = page("Attic", "attic.html")
        # The layer lies between the room's picture and its props, as wide as the room, and names the window's
        # rectangle and the points on its sill.
        layer = html.index('<svg class="butterflies" viewBox="0 0 16 8" aria-hidden="true"><g id="attic-butterflies" '
                           'data-butterfly-layer="" data-room="Attic" data-window="395,18,631,180" '
                           'data-sill="465,176 512,176 565,176">')
        self.assertLess(html.index('<img class="backdrop"'), layer)
        control = html.index('data-nursery-window="ATTIC_WINDOW"')
        self.assertLess(layer, control)
        self.assertLess(control, html.index('<img style="inset:0;width:100%;height:100%"'))
        models = re.findall(r'<g data-butterfly-variety="(\d)" display="none">(.*?)</g>', html)
        self.assertEqual([variety for variety, _ in models], ["0", "1"])
        frame = re.compile(r'<image data-butterfly-frame="(\w+)" display="none" x="(\d+)" y="(\d+)" width="(\d+)" '
                           r'height="(\d+)" href="([^"]+)"/>')
        kinds = [frame.findall(images) for _, images in models]
        for images in kinds:
            # Both flight and resting groups are hidden at their own rectangles.
            self.assertEqual([image[:5] for image in images],
                             [("FlyA", "1", "2", "4", "4"), ("FlyA", "0", "2", "6", "4"), ("FlyB", "0", "1", "8", "3"),
                              ("RestingA", "0", "0", "3", "5"), ("RestingB", "2", "2", "4", "4")])
        # Each kind draws its own pictures.
        self.assertTrue({image[5] for image in kinds[0]}.isdisjoint(image[5] for image in kinds[1]))
        self.assertIn('<script type="module">import "babyz-module/babyz/butterflies.mjs";</script>', html)
        imports = json.loads(re.search(r'<script type="importmap">(.*?)</script>', html)[1])["imports"]
        self.assertLessEqual({"babyz-module/babyz/butterflies.mjs", "babyz-module/babyz/bubbles.mjs"}, set(imports))
        self.assertIn(sentence, html)
        # A room with an edge window has just one sill point. The Playroom's static window has no visitor.
        for room, name, films, rect, sill in (
            ("Family Room", "FAMILYROOM_WIND", FAMILY_ROOM, "-50,49,91,176", "43,176"),
            ("Playroom", "PLAYROOM_WIND", {
                "PLAYROOM_WIND": FAMILY_ROOM["FAMILYROOM_WIND"],
                "PLAYROOM_STATIC_WINDOW": (("Static_Wind", (8, 0, 12, 4), 3),)}, "927,47,1075,192", "976,192"),
        ):
            with self.subTest(room=room):
                backdrop = ROOMS[room].backdrop
                self.room(room, films, {("BMP", backdrop): bitmap(16, 8, [bytes(16)] * 8), ("SRF", backdrop): surface})
                html = page(room, f"{backdrop}.html")
                self.assertEqual(html.count(' data-butterfly-layer=""'), 1)
                layer = html.index(f'data-room="{room}" data-window="{rect}" data-sill="{sill}"')
                self.assertLess(html.index('<img class="backdrop"'), layer)
                self.assertLess(layer, html.index(f'data-nursery-window="{name}"'))
                self.assertEqual(re.findall(r'<g data-butterfly-variety="(\d)" display="none">(.*?)</g>', html), models)
                self.assertIn(sentence, html)
                self.assertIn('<script type="module">import "babyz-module/babyz/butterflies.mjs";</script>', html)
        # The yard starts its visitors in the foreground without a window or sill. It uses both kinds of the
        # same butterfly and the same script.
        back_yard = page("Back Yard", "back-yard.html")
        self.assertIn('<svg class="butterflies" data-butterfly-foreground viewBox="0 0 16 8" aria-hidden="true">'
                      '<g id="back-yard-butterflies" data-butterfly-layer="" data-room="Back Yard">', back_yard)
        self.assertNotIn("data-sill=", back_yard)
        self.assertEqual(re.findall(r'<g data-butterfly-variety="(\d)" display="none">(.*?)</g>', back_yard), models)
        self.assertIn('<script type="module">import "babyz-module/babyz/butterflies.mjs";</script>', back_yard)
        self.assertIn("Once in a while a butterfly flies into the yard.", back_yard)
        self.assertNotIn(sentence, back_yard)


if __name__ == "__main__":
    unittest.main()
