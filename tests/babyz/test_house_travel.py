"""The house page from authored resources: the button bar and the house it opens, and the seven rooms on one page
with one baby (tools/babyz/house_browser.py, babyz/travel.md)."""

from collections import Counter
from html import escape
from html.parser import HTMLParser
import json
from pathlib import Path
import re
import struct
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

from server.petz.assets import AssetError, PeFile
from tests.babyz.baby_fixture import baby_name
from tests.babyz.test_baby_book import book_executable
from tests.babyz.test_kitchen_scene import MILK_AWAY, PROPS, SPOON, filmstrip, module
from tests.babyz.test_nursery_inventory import pcm_clip
from tests.babyz.test_nursery_props import MILK, bitmap, filmstrip_toy, single_pose
from tests.babyz.test_room_inventory import saved
from tests.petz.fixtures.resource_pe import resource_pe
from tools.babyz.baby_book import BOOK_BITMAPS, EXECUTABLE
from tools.babyz.chest import chest_view
from tools.babyz.house_browser import HOUSE_BUTTONS, house_baby, house_layout, placed, write_house_page
from tools.babyz.kitchen_browser import write_kitchen_page
from tools.babyz.nursery_browser import image_source, storage_panel, toy_banner
from tools.babyz.page_modules import HOUSE_MODULES, module_sources
from tools.babyz.room_preview import ROOMS, first_fill_points
from tools.petz.assets.kinds._graphics import png
from tools.petz.assets.kinds.surface_maps import encode as surface_map


def frame(name: str, left: int, top: int, right: int, bottom: int) -> dict:
    return {"name": name, "left": left, "top": top, "right": right, "bottom": bottom,
            "width": right - left, "height": bottom - top}


# The bounds of the reference installation's bar and house frames, which the installation comparison
# (test_installed_travel.py) reads from BabyzRez.dll.
BAR = [frame("LL", 193, 268, 440, 367), frame("Nav_LL_D", 282, 282, 319, 319), frame("Nav_LL_L", 282, 282, 319, 319),
       frame("TL", 260, 184, 358, 430), frame("Nav_TL_D", 283, 282, 319, 319), frame("Nav_TL_L", 282, 282, 319, 319),
       frame("TR", 241, 184, 340, 430), frame("LR", 161, 268, 408, 367)]
HOUSE = [frame("HouseNav", 58, 56, 200, 186)]
ROOM_NAMES = [room for room, *_ in HOUSE_BUTTONS]


class Page(HTMLParser):
    """Every start tag of a page with its attributes, in document order."""
    def __init__(self, html: str):
        super().__init__()
        self.tags = []
        self.feed(html)

    def handle_starttag(self, tag, attrs):
        self.tags.append((tag, dict(attrs)))

    def having(self, key: str, value: str | None = None) -> list[tuple[str, dict]]:
        return [(tag, attrs) for tag, attrs in self.tags if key in attrs and (value is None or attrs[key] == value)]


class HouseLayoutTests(unittest.TestCase):
    def test_toy_banner_uses_the_grabbed_sprite_within_a_shared_module(self):
        with TemporaryDirectory() as temp:
            path = Path(temp) / "treats"
            tail = b"\tX\t0\t0\t0\t0\t-1\t-1\t-1\t-1\t-1\t-1\t0\t1\t70\t0\r\n"
            path.write_bytes(resource_pe({("TXT", "BEVENT_BOX"): b"Open it" + tail,
                                          ("TXT", "BEVENT_TREAT"): b"Eat <one> & enjoy" + tail})[0])
            module = PeFile(path)
            self.assertEqual(toy_banner(module, "OTHER"), "")
            attr = toy_banner(module, "TREAT")
            self.assertNotIn("Open it", attr)
            self.assertIn("Eat &lt;one&gt; &amp; enjoy", attr)
            self.assertIn("&quot;ticks&quot;: 70", attr)
            self.assertIn("Open it", toy_banner(module, "BOX"))

    def test_each_corner_has_its_own_grip_button_and_house(self):
        cases = {
            "TL": ((-16, -3, 82, 243), (18, -3, 82, 29), (33, 33, 68, 68), (107, 22, 267, 182)),
            "TR": ((942, -3, 1041, 243), (942, -3, 1008, 29), (953, 33, 988, 68), (757, 22, 917, 182)),
            "LL": ((-3, 686, 244, 785), (-3, 686, 29, 752), (34, 697, 69, 732), (47, 521, 207, 681)),
            "LR": ((781, 686, 1028, 785), (996, 686, 1028, 752), (954, 697, 989, 732), (818, 521, 978, 681)),
        }
        for corner, expected in cases.items():
            with self.subTest(corner=corner):
                layout = house_layout(BAR, HOUSE, 1024, 768, corner)
                self.assertEqual(tuple(layout[name] for name in ("bar", "grip", "nav", "house")), expected)
                left, top, *_ = layout["house"]
                self.assertEqual(layout["buttons"][0], ("Attic", (left + 27, top + 17, left + 130, top + 49)))

    def test_larger_shell_puts_the_bar_at_the_lower_left_and_the_house_above_it(self):
        layout = house_layout(BAR, HOUSE, 1024, 768)
        # set_draw_position: the 247 by 99 bar's middle at (120, 735), so it reaches 17 pixels below the room.
        self.assertEqual((layout["orientation"], layout["bar"], layout["nav"], layout["pressed"]),
                         ("LL", (-3, 686, 244, 785), (34, 697, 69, 732), (0, 0)))
        # Five by five tiles cover the 143 by 131 picture and its margin, and the picture lies 8 and 14 inside them.
        # The house's middle lies 130 right of the bar's left edge and 85 above its top.
        self.assertEqual((layout["columns"], layout["rows"], layout["size"], layout["picture"], layout["house"]),
                         (5, 5, (160, 160), (8, 14), (47, 521, 207, 681)))
        self.assertEqual(layout["buttons"], [
            ("Attic", (74, 538, 177, 570)), ("Clothes Closet", (110, 572, 142, 606)),
            ("Family Room", (76, 608, 125, 642)), ("Kitchen", (128, 609, 177, 643)), ("Nursery", (76, 572, 108, 606)),
            ("Playroom", (144, 572, 176, 606)), ("Back Yard", (58, 638, 192, 663))])

    def test_smaller_shell_puts_the_bar_upright_at_the_top_left_and_the_house_beside_it(self):
        for width, height in ((1000, 768), (1024, 680), (800, 600)):
            with self.subTest(width=width, height=height):
                layout = house_layout(BAR, HOUSE, width, height)
                self.assertEqual((layout["orientation"], layout["bar"], layout["nav"], layout["pressed"]),
                                 ("TL", (-16, -3, 82, 243), (33, 33, 68, 68), (1, 0)))
                self.assertEqual(layout["house"], (107, 22, 267, 182))
                self.assertEqual(layout["buttons"][0], ("Attic", (134, 39, 237, 71)))

    def test_whole_tiles_cover_the_picture_and_centre_it_with_truncated_halves(self):
        # A 150 by 100 picture is measured as 151 by 101, which with its margin of 10 takes six by four tiles.
        layout = house_layout(BAR, [frame("HouseNav", 0, 0, 150, 100)], 1024, 768)
        self.assertEqual((layout["columns"], layout["rows"], layout["size"], layout["picture"]), (6, 4, (192, 128), (20, 13)))
        # A margin that ends on a tile's edge takes no further tile.
        layout = house_layout(BAR, [frame("HouseNav", 0, 0, 53, 21)], 1024, 768)
        self.assertEqual((layout["columns"], layout["rows"], layout["picture"]), (2, 1, (5, 5)))

    def test_controls_are_placed_in_percent_of_the_box_that_holds_them(self):
        self.assertEqual(placed((256, 192, 512, 384), (0, 0, 1024, 768)), "left:25.0%;top:25.0%;width:25.0%;height:25.0%")
        self.assertEqual(placed((40, 30, 50, 40), (30, 20, 70, 60)), "left:25.0%;top:25.0%;width:25.0%;height:25.0%")
        self.assertEqual(placed((-10, 0, 0, 10), (0, 0, 40, 40)), "left:-25.0%;top:0.0%;width:25.0%;height:25.0%")

    def test_each_room_keeps_one_place_for_the_baby(self):
        self.assertEqual(house_baby('<svg><use id="room-entry-pose" href="#entry-reference-0"/></svg>'),
                         '<svg><use data-house-baby="" display="none" href="#entry-reference-0"/></svg>')
        for scene in ("<svg></svg>", '<use id="room-entry-pose" /><use id="room-entry-pose" />'):
            with self.subTest(scene=scene), self.assertRaises(AssetError):
                house_baby(scene)


class HousePageTests(unittest.TestCase):
    def setUp(self):
        temp = TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        (self.root / "Resource/Area").mkdir(parents=True)
        toys = self.root / "Resource/Toyz"
        toys.mkdir()
        # Every room is 64 by 48 pixels over eight 8-pixel floor columns.
        room = {"SRF": surface_map({"cellSize": 8, "materials": ["0" * 8], "horizon": [30] * 8, "lowest": [0] * 8}),
                "BMP": bitmap(64, 48, [bytes(64)] * 48)}
        for name, backdrop, extra in [("Nursery", "NURSERY", {}), ("Kitchen", "KITCHEN", PROPS),
                                      *((name, spec.backdrop, {}) for name, spec in ROOMS.items())]:
            entries = {(kind, backdrop): data for kind, data in room.items()}
            for film, frames in extra.items():
                entries.update(filmstrip(film, frames))
            (self.root / f"Resource/Area/{name}.env").write_bytes(resource_pe(entries)[0])
        # The Nursery's movable toys, and a Milk Bottle that the Nursery and the Kitchen both place.
        filmstrip_toy(toys / "Rubber Star Ball.toy", "BALL_S1", b"RestingA", (0, 0, 6, 4), 30)
        filmstrip_toy(toys / "Intercom.toy", "INTERCOM_X1", b"OnResting", (0, 0, 6, 4), 40)
        (toys / "Milk Bottle.toy").write_bytes(resource_pe({("TXT", "AUTHORED"): b"toy", **MILK_AWAY})[0])
        library = {("LNZ", "MILK"): MILK}
        library["BHD", "MILK"], library["BDT", "MILK0"] = single_pose(
            (4, 6, 3, 2), ((0, 0, 0), (-10, 0, 0), (8, 0, -2), (4, 0, -2)))
        # The bar's and the house's frames, each in its own color, and the sound lists the two buttons play.
        bar = [("TL", (0, 0, 20, 40), 1), ("Nav_TL_L", (0, 0, 4, 4), 2), ("Nav_TL_D", (0, 0, 3, 4), 3),
               ("LL", (0, 0, 40, 20), 4), ("Nav_LL_L", (0, 0, 4, 4), 5), ("Nav_LL_D", (0, 0, 4, 4), 6)]
        bar += [(name.replace("LL", "LR").replace("TL", "TR"),
                 rect, color + 10) for name, rect, color in bar]
        # The microphone button's two frames and the meter's eight steps of each kind, which the voice page draws.
        bar += [(f"Mic_{corner}_{state}", (0, 0, 5, 5), 7) for corner in ("TL", "LL", "TR", "LR") for state in "LD"]
        bar += [(f"{kind}_{step}", (0, 0, 6, 3), 8) for kind in ("Horz", "Vert") for step in range(1, 9)]
        # The camera button's lit and pressed frames, 37 pixels square as in the reference library.
        bar += [(f"{name}_{corner}_{state}", (0, 0, 37, 37), 9) for name in ("Pic", "Adopt", "Web", "Help")
                for corner in ("TL", "LL", "TR", "LR") for state in "LD"]
        house = [("HouseNav", (0, 0, 60, 40), 10), *((name, (0, 0, 32, 32), 11 + index) for index, name in enumerate(
            ("HouseNav_TL", "HouseNav_TR", "HouseNav_BL", "HouseNav_BR", "HouseNav_T", "HouseNav_B", "HouseNav_L",
             "HouseNav_R", "HouseNav_Tile")))]
        # The Back Yard's pressed frame is wider and higher than its 134 by 25 button, as in the reference library.
        names = [name for _, _, _, lit, pressed, _ in HOUSE_BUTTONS for name in (lit, pressed)]
        house += [(name, (0, 0, 140, 30) if name == "HouseNavYard_L" else (0, 0, 8, 6), 30 + index)
                  for index, name in enumerate(names)]
        library.update(filmstrip("BBAR_X1", bar))
        library.update(filmstrip("HOUSENAV", house))
        library.update(filmstrip("FONTBAR", [("Left", (0, 0, 5, 4), 11), ("Middle", (5, 1, 8, 4), 12),
                                              ("Right", (8, 0, 14, 4), 13)]))
        line = b"\tX\t0 0 0 0 -1 -1 -1 -1 -1 -1 0 3 200 0\r\n"
        library["TXT", "BEVENT_GLOBAL"] = b"".join(b"Event " + str(i).encode() + line for i in range(4))
        library["TXT", "BCYCLE_GLOBAL"] = b"".join(b"Tip " + str(i).encode() + line for i in range(1, 48))
        library["TXT", "SOUNDS_BBAR_X1"] = b"Sounds root path=Art\\Sprites\\BBar_X1\\Sounds\r\nbutton01.wav\r\n"
        library["TXT", "SOUNDS_HOUSENAV"] = b"Sounds root path=Art\\Sprites\\HouseNav\\Sounds\r\nhousebutton.wav\r\n"
        # Both ends of each Intercom group. The cursor keeps the sounds in the same module as its list.
        cursor = [b"unused.wav"] * 81
        for slot in range(10, 14):
            cursor[slot] = f"PET{slot}.wav".encode()
            library["WAV", f"PET{slot}"] = pcm_clip(bytes([slot, slot + 1]))
        for index, (start, end, name) in enumerate(((18, 31, "GIGGLE"), (32, 43, "SNORE"), (44, 80, "WHINE"))):
            cursor[start] = cursor[end] = f"{name}.wav".encode()
            library["WAV", name] = pcm_clip(bytes([index, index + 1]))
        library["TXT", "SOUNDS_CURSOR"] = b"Sounds root path=Art\\Sprites\\Toyz\\Curs\r\n" + b"\r\n".join(cursor) + b"\r\n"
        # The global sound list, whose sound 62 is the camera's shutter.
        library["TXT", "SOUNDS_GLOBAL"] = (b"Sounds root path=Art\\Sounds\r\n" + b"unused.wav\r\n" * 62 +
                                           b"camera.wav\r\n")
        (self.root / "Resource/BabyzRez.dll").write_bytes(resource_pe(library)[0])
        (self.root / "Resource/BabyzSnd.dll").write_bytes(resource_pe({
            ("WAV", "BUTTON01"): pcm_clip(b"\x01\x02"), ("WAV", "HOUSEBUTTON"): pcm_clip(b"\x03\x04"),
            ("WAV", "CAMERA"): pcm_clip(b"\x05\x06")})[0])
        # The executable's Baby Book bitmaps (test_baby_book.py).
        (self.root / EXECUTABLE).write_bytes(book_executable())

    def add_chair(self):
        module(self.root / "Resource/Toyz/High Chair.toy", {
            "HIGHCHAIR_X1": (("RestingA", (0, 0, 10, 20), 50),),
            "HIGHCHAIR_TRAY_X1": (("RestingA", (0, 0, 10, 4), 51),)})

    def write(self, output: Path, *, live_feeding=False, **options) -> None:
        pose = ('<section id="pose"><g id="entry-reference-0"></g><g id="slide-down-0"></g>'
                '<g id="couch-actions"></g></section>')
        if (self.root / "Resource/Toyz/High Chair.toy").is_file():
            pose += '<g id="chair-drop-0"></g><g id="suckle-a-0"></g><g id="suckle-b-0"></g>'
        if live_feeding:
            pose += ('<script type="application/json" id="baby-live">'
                     '{"groups":[["music-3-16-0"],["music-16-3-0"],["walk-23-26-0"],["crib-24-3-0"]]}</script>')

        def undrawn_toys(game_dir, room, module, colors, width, height, larger, *, saved=None):
            if saved is not None:
                return []
            # The first-fill toys whose modules exist, in creation order and drawing nothing. The page orders the toys
            # it carries by their place in this list.
            return [{"name": toy, "draws": []} for toy, _ in first_fill_points(room, larger)
                    if (game_dir / "Resource/Toyz" / f"{toy}.toy").is_file()]

        with (patch("tools.babyz.kitchen_browser.entry_pose_view", return_value=pose) as pose_view,
              patch("tools.babyz.room_browser.entry_pose_view") as room_pose_view,
              patch("tools.babyz.nursery_browser.entry_pose_view") as nursery_pose_view,
              patch("tools.babyz.room_browser.room_layers", side_effect=undrawn_toys),
              patch("tools.babyz.nursery_browser.STARTUP_PROPS", ()),
              patch("tools.babyz.nursery_browser.draw_red_picture_frame", return_value=((0, 0, 1, 1), (0, 0, 1, 1))),
              patch("tools.babyz.nursery_browser.movable_toy_view",
                    side_effect=lambda *args: f'<svg class="movable-toy" data-toy="{args[4]}"></svg>')):
            write_house_page(self.root, output, **options)
        # Only the Kitchen builds the pose view, and every other room shows that one. It holds the Nursery's crib,
        # the reach for an offered toy (babyz/toys.md#the-offer-and-the-reach-on-the-pages) and the Clothes Closet's
        # changing table (babyz/clothing.md#the-changing-table-on-the-pages), and the page draws its frames live
        # (babyz/live-drawing.md#on-the-pages). It also holds the crawl, and with it the walk toward a toy and the
        # play with it, so the baby moves in every room (babyz/autonomous-play.md#the-crawl).
        self.assertEqual(pose_view.call_count, 1)
        self.pose_call = pose_view.call_args
        self.assertEqual((room_pose_view.call_count, nursery_pose_view.call_count), (0, 0))
        for feature in ("crib", "reach", "table", "live", "crawl", "slide", "couch", "pillow"):
            self.assertTrue(pose_view.call_args.kwargs[feature], feature)

    def test_small_house_uses_the_smaller_first_fill_in_each_room_and_the_upright_bar(self):
        from tools.babyz import house_browser

        output = self.root / "house.html"
        self.add_chair()
        # Model a full-sized backdrop with the small layout selected. Leave the actual layers and
        # the assembled controls in the check, including all four draggable bar corners.
        with (patch.object(house_browser, "larger_layout", return_value=True),
              patch.object(house_browser, "write_kitchen_page", wraps=house_browser.write_kitchen_page) as kitchen,
              patch.object(house_browser, "write_browser_preview", wraps=house_browser.write_browser_preview) as nursery,
              patch.object(house_browser, "write_room_page", wraps=house_browser.write_room_page) as others):
            self.write(output, live_feeding=True)
            large = output.read_text(encoding="utf-8")
            self.assertIn('data-corner="LL"', large)
            output = self.root / "smaller.html"
            self.write(output, live_feeding=True, smaller_layout=True)
        self.assertTrue(kitchen.call_args.kwargs["smaller_layout"])
        self.assertTrue(nursery.call_args.kwargs["smaller_layout"])
        small = others.call_args_list[len(ROOMS):]
        self.assertCountEqual([call.args[1] for call in small if call.kwargs["smaller_layout"]], ROOMS)
        html = output.read_text(encoding="utf-8")
        self.assertIn('data-corner="TL"', html)
        self.assertIn('id="house-bar-corners"', html)
        # The chest can bring a frame or clock here even when neither is in the room's first fill.
        # The Attic and Kitchen have no hanging region in either layout.
        for layout in (large, html):
            # Six destinations receive the food layer. This fixture has no Kitchen stain filmstrip.
            self.assertEqual(layout.count('class="food-stains" viewBox="0 0 64 48"'), 6)
            self.assertEqual({scene["data-room"]: scene["data-wall"] for _, scene in Page(layout).having("data-wall")}, {
                "Nursery": "548,0,992,138",
                "Family Room": "410,-100,760,102;761,-100,1023,265;857,266,1023,366",
                "Playroom": "267,0,424,313;685,0,835,308",
                "Back Yard": "355,176,533,273;534,227,834,298;927,181,1023,302",
                "Clothes Closet": "814,0,901,327;786,0,925,154",
            })
        # One picker serves both the Nursery's prepared pictures and the copies the first toy module restores.
        self.assertEqual(html.count('id="picture-tools"'), 1)
        self.assertEqual(html.count('document.addEventListener("babyz-picture-frame"'), 1)
        self.assertLess(html.index('document.addEventListener("babyz-picture-frame"'), html.index("function bindMovableToys("))
        self.assertEqual([tag["id"] for _, tag in Page(html).having("data-nursery-bottle")], ["nursery-milk-bottle"])

    def test_house_uses_shared_phone_controls_module_instead_of_in_room_strips(self):
        output = self.root / "house.html"
        self.write(output)
        html = output.read_text(encoding="utf-8")
        page = Page(html)
        self.assertFalse(page.having("id", "house-right-tap"))
        self.assertFalse(page.having("id", "house-car-controls"))
        self.assertFalse(page.having("data-car-key"))
        self.assertIn('"babyz-module/babyz/phone-controls.mjs"', html)
        self.assertIn('"babyz-module/shared/browser-mobile-controls.js"', html)

    def test_stock_house_keeps_one_browser_identity_in_both_layouts(self):
        from tests.babyz.test_adoption import OUTFITS
        (self.root / "baby.dat").write_bytes(OUTFITS.encode("cp1252"))
        identities = set()
        for small in (False, True):
            output = self.root / f"house-{small}.html"
            self.write(output, smaller_layout=small)
            html = output.read_text(encoding="utf-8")
            page = Page(html)
            (_, panel), = page.having("id", "babyz-storage")
            self.assertRegex(panel["data-adoption-id"], "^[0-9a-f]{64}$")
            identities.add(panel["data-adoption-id"])
            (_, restore), = page.having("id", "babyz-restore-file")
            self.assertIn(".lkv", restore["accept"].split(","))
            self.assertEqual(restore["data-house-first"], panel["data-adoption-id"])
            self.assertTrue(panel["data-adoption-name"])
            for target in ("house-files", "house-settings", "house-babies-menu",
                           "house-scene-menu", "house-web-menu", "house-help-menu"):
                (button, _), = page.having("popovertarget", target)
                self.assertEqual(button, "button")
                (_, menu), = page.having("id", target)
                self.assertIn("popover", menu)
                self.assertEqual(menu["role"], "menu")
            self.assertFalse(page.having("popovertarget", "house-speech-menu"))
            for dialog_id in ("house-babies", "house-adopt", "house-first-start",
                              "house-options", "house-help", "babyz-welcome-dialog", "house-cleanup", "house-web"):
                (tag, _), = page.having("id", dialog_id)
                self.assertEqual(tag, "dialog", dialog_id)
            for removed_dialog in ("house-playmates-dialog", "house-grandma-dialog", "house-code-dialog"):
                self.assertFalse(page.having("id", removed_dialog), removed_dialog)
            self.assertEqual([attrs["data-manager-tab"] for _, attrs in page.having("data-manager-tab")],
                             ["household", "playmates", "grandma"])
            self.assertEqual([attrs["data-creator-tab"] for _, attrs in page.having("data-creator-tab")],
                             ["basics", "body", "hair", "outfit", "advanced"])
            (_, welcome_open), = page.having("id", "house-welcome-open")
            self.assertIn("hidden", welcome_open)
            self.assertEqual(len(page.having("id", "babyz-stock-form")), 1)
            self.assertEqual(len(page.having("id", "babyz-stock-name")), 1)
            (_, members), = page.having("id", "babyz-stock-list")
            self.assertEqual(members["aria-describedby"], "babyz-stock-editing")
            (_, rename), = page.having("id", "babyz-stock-rename")
            (_, other_name), = page.having("id", "babyz-stock-new-name")
            self.assertIn("hidden", rename)
            self.assertIn("disabled", other_name)
            (_, editor), = page.having("id", "babyz-stock-editing")
            self.assertEqual(editor["aria-live"], "polite")
            (_, portrait), = page.having("id", "babyz-stock-portrait")
            self.assertEqual((portrait["width"], portrait["height"]), ("200", "150"))
            self.assertIn("hidden", portrait)
            (_, candidate), = page.having("id", "house-adopt-portrait")
            self.assertEqual((candidate["width"], candidate["height"]), ("220", "210"))
            self.assertIn("hidden", candidate)
            (_, variation), = page.having("id", "house-adopt-variation")
            self.assertEqual(variation["type"], "button")
            (_, adv_toggle), = page.having("id", "babyz-creator-advanced-toggle")
            self.assertEqual(adv_toggle["type"], "checkbox")
            for panel_id in ("babyz-code", "babyz-code-load", "babyz-code-generated", "babyz-code-twin", "babyz-outfits",
                             "babyz-playmates", "babyz-playmates-list"):
                self.assertEqual(len(page.having("id", panel_id)), 1, panel_id)
            for control in ("home", "send", "send-all", "list", "bring"):
                self.assertEqual(len(page.having("id", f"babyz-grandma-{control}")), 1)
            self.assertIn('svg[width="0"][height="0"] { position:absolute; width:0; height:0; overflow:hidden; pointer-events:none }',
                          html)
            self.assertIn('.scene { position:relative; overflow:clip;', html)
            self.assertIn(':is(.nd-push, .nd-push:hover:not(:disabled)) { margin:0 }', html)
            for control in ("appearance", "list", "switch", "add", "import"):
                self.assertEqual(len(page.having("id", f"babyz-stock-{control}")), 1)
            self.assertFalse(page.having("id", "babyz-saved-baby"))
            (_, picker), = page.having("id", "babyz-stock-file")
            self.assertEqual(picker["accept"], ".baby,.babyz.json")
            (_, transfer), = page.having("id", "babyz-download-adoption")
            self.assertIn("disabled", transfer)
            (_, recovery), = page.having("id", "babyz-restore-adoption")
            self.assertIn("disabled", recovery)
            (_, adoption_file), = page.having("id", "babyz-restore-adoption-file")
            self.assertEqual(adoption_file["accept"], ".zip,application/zip")
            (_, native), = page.having("id", "babyz-export-baby")
            self.assertIn("hidden", native)
            self.assertIn("disabled", native)
            (_, retake), = page.having("id", "babyz-download-portrait")
            self.assertIn("hidden", retake)
            self.assertIn("disabled", retake)
            (_, download), = page.having("id", "babyz-download-baby")
            self.assertIn("hidden", download)
            self.assertIn("disabled", download)
        self.assertEqual(len(identities), 1)

    def test_adoption_code_prepares_a_single_house_identity_without_a_saved_baby(self):
        output = self.root / "house.html"
        name, code = baby_name("adopted") + "&", "9-jdbc-daem-dgd"
        # Pick the SH child, then a dislike of peas. Supply the seat that exposes the Kitchen's meal fields.
        with (patch("tools.babyz.adoption.randrange", side_effect=[4, 0, 16]),
              patch("tools.babyz.kitchen_browser.scene_attribute", return_value=' data-chair-sit="10,10"'),
              patch("tools.babyz.kitchen_browser.feeding_scripts", return_value=""),
              patch("tools.babyz.kitchen_browser.held_audio", return_value={}) as kitchen,
              patch("tools.babyz.nursery_browser.held_audio", return_value={}) as nursery,
              patch("tools.babyz.room_browser.held_audio", return_value={}) as other):
            self.write(output, adoption_code=code, baby_name=name)
        self.assertEqual(self.pose_call.args[3], 2)
        self.assertEqual(self.pose_call.kwargs["adoption"].appearance, "BRB")
        self.assertEqual(self.pose_call.kwargs["adoption"].seed, 9)
        self.assertIsNone(self.pose_call.kwargs["saved_appearance"])
        self.assertEqual([call.args[3] for sound in (kitchen, nursery, other) for call in sound.call_args_list], [2] * 7)
        html = output.read_text(encoding="utf-8")
        page = Page(html)
        self.assertIn(f"<p>Baby: {escape(name)}</p>", html)
        self.assertNotIn(code, html)
        panel = page.having("id", "babyz-storage")[0][1]
        self.assertEqual(panel["data-adoption-name"], name)
        (_, restore), = page.having("id", "babyz-restore-file")
        (_, stock), = Page(storage_panel("Nursery", None, stock_house=True)).having("id", "babyz-storage")
        self.assertNotIn(".lkv", restore["accept"].split(","))
        self.assertEqual(restore["data-house-first"], stock["data-adoption-id"])
        self.assertNotEqual(restore["data-house-first"], panel["data-adoption-id"])
        self.assertFalse(page.having("id", "babyz-stock-form"))
        self.assertRegex(panel["data-adoption-id"], "^[0-9a-f]{64}$")
        self.assertFalse(page.having("id", "babyz-saved-baby"))
        self.assertFalse(page.having("id", "babyz-download-baby"))
        self.assertFalse(page.having("id", "babyz-export-baby"))
        self.assertEqual(page.having("id", "babyz-storage")[0][1]["data-disliked-foods"], "112")
        self.assertEqual(page.having("id", "babyz-storage")[0][1]["data-initial-fatness"], "25")
        fields = page.having("id", "baby-care")[0][1]
        self.assertEqual((fields["data-fullness"], fields["data-fatness"]), ("50", "25"))

    def test_an_adoption_needs_a_name_and_code_and_cannot_replace_a_saved_baby(self):
        output = self.root / "house.html"
        pair = {"adoption_code": "1-bbaa-aaar-gbd", "baby_name": baby_name("adopted")}
        saved_path = self.root / f"{baby_name('source')}.baby"
        for options in ({"adoption_code": pair["adoption_code"]}, {"baby_name": pair["baby_name"]},
                        {**pair, "saved_baby": saved_path}, {**pair, "baby_name": " "},
                        {**pair, "adoption_code": "incomplete"}):
            with self.assertRaises(AssetError):
                write_house_page(self.root, output, **options)
            self.assertFalse(output.exists())

    def test_nursery_shows_a_resting_bottle_without_shared_feeding(self):
        # A live baby without a High Chair gets a bottle model but no feeding scripts. The chair alone
        # can supply those scripts without the live model and the actions for a baby on the floor.
        for live in (True, False):
            if not live:
                self.add_chair()
            output = self.root / f"house-{live}.html"
            self.write(output, live_feeding=live)
            html = output.read_text(encoding="utf-8")
            page = Page(html)
            self.assertEqual(bool(page.having("id", "bottle-live")), live)
            self.assertEqual("bindMilkBottle(document)" in html, not live)
            (_, bottle), = page.having("id", "nursery-milk-bottle")
            self.assertIn("data-hit-rect", bottle)
            self.assertNotIn("data-nipple-ball", bottle)
            self.assertFalse(page.having("data-nursery-bottle"))
            self.assertNotIn("Hold the Milk Bottle at the baby's mouth", html)

    def test_page_holds_the_seven_rooms_with_one_baby_and_one_set_of_storage_controls(self):
        output = self.root / "house.html"
        self.add_chair()
        self.write(output, live_feeding=True)
        html = output.read_text(encoding="utf-8")
        page = Page(html)
        self.assertIn("<title>Babyz Reframed</title>", html)
        self.assertIn('<meta property="og:title" content="Babyz Reframed">', html)
        self.assertIn('<meta property="og:image" content="/babyz/icons/icon-512.png">', html)
        self.assertIn('<meta name="theme-color" content="#ffd5ba">', html)
        self.assertIn('<link rel="icon" type="image/png" sizes="32x32" href="data:image/png;base64,', html)
        self.assertIn('<link rel="apple-touch-icon" href="data:image/png;base64,', html)
        self.assertIn('<p id="house-web-games" hidden><a href="/games/">Choose another game</a></p>', html)
        self.assertIn('href="https://discord.com/invite/6YS8SAqZsV"', html)
        for name, checked in (("house-tips", True), ("house-name-tags", False), ("house-bubbles-off", False),
                              ("house-fps-overlay", False),
                              ("house-skip-intro", False), ("house-backup-reminders", True)):
            (tag, control), = page.having("id", name)
            self.assertEqual((tag, control["type"], "checked" in control), ("input", "checkbox", checked))
        for removed_id in ("house-goto", "house-original", "house-options-original-size", "house-viewbar", "house-pan", "house-fit"):
            self.assertFalse(page.having("id", removed_id), removed_id)
        self.assertFalse(page.having("data-go-to"))
        for item_id in ("babyz-sound-options", "babyz-behavior-options", "babyz-keybind-options",
                        "babyz-online-options", "babyz-debug-options", "house-report-bug",
                        "house-about-open", "house-licence-open"):
            self.assertEqual(len(page.having("id", item_id)), 1, item_id)
        self.assertIn('new CustomEvent("babyz-audio", {detail: {audio, group}})', html)
        self.assertIn('<h1 id="house-room" class="house-sr-only">Playroom</h1>', html)
        # The rooms in the order of the house's buttons, the Playroom shown first.
        sections = [(attrs["data-room"], "hidden" in attrs) for tag, attrs in page.tags if tag == "section" and
                    attrs.get("class") == "house-room"]
        self.assertEqual(sections, [(room, room != "Playroom") for room in ROOM_NAMES])
        self.assertEqual([(attrs["data-room"], attrs["data-slide"]) for _, attrs in page.having("data-slide")],
                         [("Back Yard", "150,100,325,225,250,220,-26")])
        self.assertEqual([attrs["data-room"] for _, attrs in page.having("data-couch")], ["Family Room"])
        # A room's text says what the player can do there. The line on how a room's own page was prepared, which
        # names the window layout, stays on that page.
        self.assertNotIn("window layout", html)
        for room, hidden in (("Playroom", ""), ("Kitchen", " hidden"), ("Attic", " hidden")):
            self.assertIn(f'<section class="house-room" data-room="{room}"{hidden}><p>Press the baby near the neck',
                          html)
        # Developer pose inspection and standalone .baby renaming are omitted from the house page.
        self.assertNotIn("baby-pose-view", html)
        self.assertNotIn("Look at the baby's poses one by one", html)
        self.assertNotIn("baby-save-copy", html)
        self.assertNotIn("Export a renamed .baby file", html)
        self.assertLess(html.index('data-room="Back Yard"'), html.index('<section id="pose">'))
        (_, internal), = page.having("id", "house-internal-state")
        self.assertIn("hidden", internal)
        self.assertIn('import "babyz-module/babyz/classic-ui.mjs";', html)
        # Both bottles use the same feeding actions, but the hand picks up just one by its id.
        ids = Counter(attrs["id"] for _, attrs in page.having("id"))
        self.assertEqual([name for name, count in ids.items() if count > 1], [])
        self.assertEqual((ids["milk-bottle"], ids["nursery-milk-bottle"], ids["room-entry-pose"]), (1, 1, 0))
        self.assertEqual(ids["baby-care"], 1)
        last_room = html.rindex('<section class="house-room"')
        self.assertGreater(html.index('id="baby-care"'), html.index('</section>', last_room))
        (_, nursery), = page.having("data-nursery-bottle")
        (_, kitchen), = page.having("id", "milk-bottle")
        self.assertEqual(nursery["id"], "nursery-milk-bottle")
        self.assertEqual(ids["bottle-live"], 1)
        self.assertIn("bindMilkBottle(document)", html)
        self.assertIn("Hold the Milk Bottle at the baby's mouth", html)
        for key in ("data-hold-ball", "data-nipple-ball", "data-suckle", "data-flavor", "data-medicine"):
            self.assertEqual(nursery[key], kitchen[key], key)
        self.assertEqual((nursery["data-flavor"], nursery["data-medicine"]), ("5", "-1"))
        self.assertEqual(Counter(attrs["data-bottle-pose"] for _, attrs in page.having("data-bottle-pose")),
                         {"whole": 2, "suckled": 2})
        for name in ("babyz-storage", "baby-touch", "held-audio", "house-audio", "pose",
                     "kitchen-fridge", "house-controls", "house-nav", "house-nav-button"):
            self.assertEqual(ids[name], 1, name)
        self.assertEqual(ids["baby-save-copy"], 0)
        self.assertEqual(page.having("id", "babyz-storage")[0][1]["data-room"], "Playroom")
        self.assertEqual(page.having("id", "babyz-storage")[0][1]["data-initial-fatness"], "50")
        # The Baby Book's bitmaps follow the storage controls, hidden until the book draws them.
        self.assertTrue("hidden" in page.having("id", "babyz-book-art")[0][1])
        self.assertEqual([int(attrs["data-book-bitmap"]) for _, attrs in page.having("data-book-bitmap")],
                         list(BOOK_BITMAPS))
        self.assertLess(html.index('id="babyz-storage"'), html.index('id="babyz-book-art"'))
        # Local Files writes a camera photo in the Nursery backdrop's colours (the authored gray palette), the game's.
        palette = page.having("id", "babyz-photo-palette")[0][1]
        self.assertTrue("hidden" in palette)
        self.assertEqual(palette["data-palette"].split(","), ["#" + f"{index:02x}" * 3 for index in range(256)])
        # Each room has the baby's place, out of sight until the travel shows it, with its own floor.
        babies = page.having("data-house-baby")
        self.assertEqual([(tag, attrs["display"], attrs["data-room-floors"]) for tag, attrs in babies],
                         [("use", "none", "30,30,30,30,30,30,30,30")] * 7)
        self.assertEqual([attrs["aria-label"] for tag, attrs in page.tags if tag == "svg" and
                          attrs.get("class") == "entry-centers"], [f"Baby in the {room}" for room in ROOM_NAMES])
        # The travel's module comes before the storage's, the pose view before the rooms' modules.
        storage = 'import "babyz-module/babyz/storage-page.mjs";'
        self.assertEqual(html.count(storage), 1)
        self.assertLess(html.index('import "babyz-module/babyz/house-travel.mjs";'), html.index(storage))
        # Each section can restore a photo frame on startup. The camera must already be listening.
        self.assertLess(html.index(storage), html.index('<section class="house-room"'))
        self.assertLess(html.index('<section id="pose">'), html.index("bindKitchenFridge(document)"))
        self.assertIn('"babyz-module/babyz/house-travel.mjs"', html)
        # One script declares the baby's sounds, the house's and the Nursery's.
        self.assertEqual(html.count("const heldSounds ="), 1)
        self.assertEqual(html.count("const propSounds ="), 1)
        # The Nursery's ball and the Playroom's are carried, and each room plays its toys' sounds for its own scene.
        self.assertEqual(html.count('data-toy="Rubber Star Ball"'), 2)
        # Every scene carries its room's name, the Kitchen's too, whose toy lines listen on it for the food closet's
        # Sponge (babyz/toys.md#the-sponge).
        self.assertEqual([attrs.get("data-room") for tag, attrs in page.tags if tag == "div" and
                          attrs.get("class") == "scene"], ROOM_NAMES)
        self.assertIn("""const nurseryToys = document.querySelector('.scene[data-room="Nursery"]');""", html)
        self.assertIn("""const toyScene = document.querySelector('.scene[data-room="Playroom"]');""", html)
        self.assertNotIn('document.addEventListener("babyz-star-ball', html)
        self.assertIn('document.addEventListener("babyz-house-room-press", () => playFoley(houseSounds.house, "press", 0, "interface"));',
                      html)
        self.assertIn('if (bank.areaSound) document.dispatchEvent(new CustomEvent("babyz-area-sound",', html)
        # The baby's voice plays from the pose view's own listener (tools/babyz/pose_preview.py), which this test's
        # pose view leaves out, and the page adds none.
        self.assertNotIn("babyz-baby-voice", html)

    def test_dolls_of_five_rooms_share_one_house_model_per_appearance(self):
        output, keys = self.root / "house.html", self.root / "Resource/Keys"
        keys.mkdir()
        names = ["Brown Rag Doll", "Clown Doll", "Pink Rag Doll", "Teddy Bear"]
        for name in names:
            (self.root / f"Resource/Toyz/{name}.toy").write_bytes(resource_pe({("TXT", "NONE"): b""})[0])
        # The small rooms place the Attic and Family Room dolls on first fill. The same appearance in two
        # other rooms and two copies in the Kitchen still need just one set of ball records.
        pink = saved(r"\Resource\Toyz\Pink Rag Doll.toy", "Pink Rag Doll", 7, (8, 8, 12, 14))
        clown = saved(r"\Resource\Toyz\Clown Doll.toy", "Clown Doll", 1, (24, 8, 28, 14))
        for room, records in (("Kitchen", pink + clown + pink), ("Nursery", clown + pink), ("Playroom", pink)):
            (keys / f"Host {room}'s AlpoInfo.lkv").write_bytes(records)
        doll = {"rect": (8, 8, 12, 14), "origin": (10, 11), "shapes": ""}
        with (patch("tools.babyz.kitchen_preview.resting_3d_toy", return_value=doll),
              patch("tools.babyz.nursery_browser.resting_3d_toy", return_value=doll),
              patch("tools.babyz.nursery_browser.has_doll_actions", return_value=True),
              patch("tools.babyz.doll_model.playable_dolls", return_value={"models": names}) as prepare):
            self.write(output, toy_placements_dir=keys)
        self.assertEqual(prepare.call_count, 1)
        self.assertEqual(prepare.call_args.args[2], names)
        html = output.read_text(encoding="utf-8")
        self.assertEqual(html.count('id="movable-dolls"'), 1)
        self.assertEqual(html.count("export function bindDolls"), 1)
        self.assertNotIn('id="live-dolls"', html)
        sections = dict(re.findall(r'<section class="house-room" data-room="([^"]+)"[^>]*>(.*?)</section>', html, re.S))
        for room, name, count in (("Attic", "Brown Rag Doll", 1), ("Family Room", "Teddy Bear", 1),
                                  ("Kitchen", "Pink Rag Doll", 2), ("Nursery", "Pink Rag Doll", 1),
                                  ("Playroom", "Pink Rag Doll", 1), ("Kitchen", "Clown Doll", 1),
                                  ("Nursery", "Clown Doll", 1)):
            self.assertEqual(sections[room].count(f'data-toy="{name}"'), count, room)

    def test_saved_stains_use_the_room_draw_centre_and_settled_variant(self):
        output, keys = self.root / "house.html", self.root / "Resource/Keys"
        keys.mkdir()

        def mark(kind, floor, variant):
            record = bytearray(736)
            struct.pack_into("<4i", record, 0x210, -2, 9, 13, 16)
            struct.pack_into("<5i", record, 0x2bc, kind, 184, floor, 0, variant)
            return record

        for room, floor, variant in (("Kitchen", 0, 0), ("Nursery", 1, 1), ("Playroom", 0, 8)):
            data = mark(0, floor, variant) + mark(29, 1, 2) + mark(29, floor, variant)
            (keys / f"Host {room}'s AlpoInfo.lkv").write_bytes(data)
        self.write(output, toy_placements_dir=keys)
        page = Page(output.read_text(encoding="utf-8"))
        self.assertEqual({attrs["data-room"]: json.loads(attrs["data-saved-stains"])
                          for _, attrs in page.having("data-saved-stains")},
                         {room: [{"color": 184, "floor": floor, "variant": variant, "point": [5, 12]}]
                          for room, floor, variant in (("Kitchen", False, 0), ("Nursery", True, 1),
                                                       ("Playroom", False, 8))})

    def test_saved_room_files_only_replace_their_own_first_fills(self):
        output = self.root / "house.html"
        keys = self.root / "Resource/Keys"
        keys.mkdir()
        (keys / "Host Limbo's AlpoInfo.lkv").write_bytes(b"unrelated")
        with self.assertRaisesRegex(AssetError, "toy-placements-dir"):
            write_house_page(self.root, output, toy_placements_dir=keys)
        (keys / "Host Playroom's AlpoInfo.lkv").write_bytes(b"")
        ball = saved(r"\Resource\Toyz\Rubber Star Ball.toy", "Rubber Star Ball", 7, (8, 8, 8, 8))
        (keys / "Host Back Yard's AlpoInfo.lkv").write_bytes(ball + ball)
        self.write(output, toy_placements_dir=keys)
        html = output.read_text(encoding="utf-8")
        sections = dict(re.findall(r'<section class="house-room" data-room="([^"]+)"[^>]*>(.*?)</section>', html, re.S))
        balls = {room: section.count('data-toy="Rubber Star Ball"') for room, section in sections.items()}
        self.assertEqual(balls, {room: {"Nursery": 1, "Back Yard": 2}.get(room, 0) for room in ROOM_NAMES})
        # The player can bring a box from the Attic even when no seeds were among the saved toys.
        self.assertIn('data-seed-ground="0,464,1023,767;', sections["Back Yard"])
        self.assertNotIn("data-seed-ground=", sections["Attic"])

    def test_imported_nursery_bottles_keep_separate_grips_and_placements(self):
        output = self.root / "house.html"
        keys = self.root / "Resource/Keys"
        keys.mkdir()
        def record(x, bounce):
            data = bytearray(saved(r"\Resource\Toyz\Milk Bottle.toy", "Milk Bottle", 8, (x, 18, x, 18)))
            for index, value in ((10, 40), (21, 50), (22, 2), (26, bounce)):
                struct.pack_into("<i", data, 0x220 + index * 4, value)
            return data

        # Two distinct records can have the same session id. Neither takes the Kitchen model's place.
        (keys / "Host Nursery's AlpoInfo.lkv").write_bytes(record(16, 76) + record(44, 84))
        self.add_chair()
        self.write(output, live_feeding=True, toy_placements_dir=keys)
        page = Page(output.read_text(encoding="utf-8"))
        first, second = [tag for _, tag in page.having("data-nursery-bottle")]
        self.assertEqual([first["id"], second["id"]], ["nursery-milk-bottle-8", "nursery-milk-bottle-8-2"])
        self.assertNotEqual(first["transform"], second["transform"])
        self.assertEqual(first["data-placement"], "16,18,16,18,40,76,50,2")
        self.assertEqual(second["data-placement"], "44,18,44,18,40,84,50,2")
        for tag, bounce in ((first, "76"), (second, "84")):
            self.assertEqual((tag["data-elasticity"], tag["data-gravity"], tag["data-floor-offset"]), (bounce, "50", "2"))
            self.assertIn("data-suckle", tag)
        self.assertEqual(len(page.having("id", "milk-bottle")), 1)
        self.assertEqual(len(page.having("data-bottle-pose", "suckled")), 3)

    def test_saved_refrigerator_can_load_without_the_kitchen_host_file(self):
        output = self.root / "house.html"
        keys = self.root / "Resource/Keys"
        keys.mkdir()
        fridge = keys / "C Kitchen_Fridge_Cabinet.flm's Sprites.lkv"
        fridge.write_bytes(bytes(9 * 736))
        with patch("tools.babyz.house_browser.write_kitchen_page", wraps=write_kitchen_page) as kitchen:
            self.write(output, toy_placements_dir=keys)
        self.assertEqual(kitchen.call_args.kwargs["fridge_placements"], fridge)
        self.assertIsNone(kitchen.call_args.kwargs["freezer_placements"])
        self.assertIsNone(kitchen.call_args.kwargs["toy_placements"])
        self.assertEqual(output.read_text(encoding="utf-8").count('data-toy="Rubber Star Ball"'), 2)

    def test_saved_freezer_alone_keeps_the_default_refrigerator_and_floor(self):
        output = self.root / "house.html"
        keys = self.root / "Resource/Keys"
        keys.mkdir()
        freezer = keys / "C Kitchen_Freezer_Cabinet.flm's Sprites.lkv"
        freezer.write_bytes(bytes(2 * 736) + saved(r"\Resource\Toyz\Milk Bottle.toy", "Milk Bottle", 8, (0, 0, 0, 0)))
        with patch("tools.babyz.house_browser.write_kitchen_page", wraps=write_kitchen_page) as kitchen:
            self.write(output, toy_placements_dir=keys)
        self.assertEqual(kitchen.call_args.kwargs["freezer_placements"], freezer)
        self.assertIsNone(kitchen.call_args.kwargs["fridge_placements"])
        self.assertIsNone(kitchen.call_args.kwargs["toy_placements"])
        page = Page(output.read_text(encoding="utf-8"))
        foods = json.loads(page.having("data-kitchen-foods")[0][1]["data-kitchen-foods"])
        self.assertIn({"id": "milk-bottle", "slots": [0, 11]}, foods)

    def test_saved_wall_cabinets_load_without_cold_shelves_or_a_host(self):
        output = self.root / "house.html"
        keys = self.root / "Resource/Keys"
        keys.mkdir()
        left = keys / "C Kitchen_L_Cabinet.flm's Sprites.lkv"
        middle = keys / "C Kitchen_M_Cabinet.flm's Sprites.lkv"
        left.write_bytes(bytes(736))
        middle.write_bytes(saved(r"\Resource\Toyz\Spoon.toy", "Spoon", 4, (0, 0, 0, 0)))
        with patch("tools.babyz.house_browser.write_kitchen_page", wraps=write_kitchen_page) as kitchen:
            self.write(output, toy_placements_dir=keys)
        self.assertEqual(kitchen.call_args.kwargs["left_cabinet_placements"], left)
        self.assertEqual(kitchen.call_args.kwargs["middle_cabinet_placements"], middle)
        page = Page(output.read_text(encoding="utf-8"))
        foods = json.loads(page.having("data-kitchen-foods")[0][1]["data-kitchen-foods"])
        self.assertIn({"id": "milk-bottle", "slots": [0]}, foods)
        self.assertIn({"id": "cabinet-toys", "items": [{"kind": "spoon", "slot": 13}]}, foods)

    def test_one_travelling_frog_carries_its_lid_six_slots_and_foley(self):
        # Put the artwork close to (600, 600) so it lands inside the small authored shell.
        entries = filmstrip("CHEST_H2", (("DroppedA", (540, 557, 613, 585), 4, 4),
                                        ("Chomp", (540, 560, 613, 590), 5, 0),
                                        ("", (539, 560, 613, 590), 6, 4),
                                        ("Belch", (540, 560, 613, 590), 7, 4),
                                        ("OpenFront", (540, 570, 613, 590), 8, 4),
                                        ("Open", (540, 555, 613, 590), 9, 4),
                                        ("RestingA", (540, 560, 613, 590), 10, 4)))
        names = ["OPEN"] * 5 + ["CLOSE"] * 5 + ["CHOMP"] * 5 + ["NOISE"] * 6
        entries["TXT", "SOUNDS_FROG"] = (b"Sounds root path=Art\\Sounds\r\n" +
                                         b"".join(f"{name}.wav\r\n".encode() for name in names))
        for index, name in enumerate(dict.fromkeys(names)):
            entries["WAV", name] = pcm_clip(bytes((index, index + 1)))
        frog = self.root / "Resource/ToyChestz/Frog.chest"
        frog.parent.mkdir()
        frog.write_bytes(resource_pe(entries)[0])
        (self.root / "Resource/Toyz/Spoon.toy").write_bytes(resource_pe(SPOON)[0])
        output = self.root / "house.html"
        self.write(output)
        html = output.read_text(encoding="utf-8")
        page = Page(html)
        ((tag, template),) = page.having("id", "babyz-chest")
        self.assertEqual((tag, template["viewbox"], template["display"]), ("svg", "0 0 64 48", "none"))
        # The travelling chest takes AwayA itself. The Kitchen shelf uses an offset into the same strip.
        self.assertEqual(len(page.having("id", "chest-picture-spoon")), 1)
        self.assertIn('<g id="chest-picture-spoon"><image x="0" y="0" width="4" height="6"', html)
        ((_, chest),) = page.having("data-chest", "Frog")
        self.assertEqual((chest["transform"], chest["data-rect"], chest["data-open-rect"]),
                         ("translate(4 8)", "4,8,77,38", "0,-5,73,30"))
        self.assertEqual((chest["data-toggle"], chest["data-open-toggle"], chest["data-accept-closed"]),
                         ("20,0,53,120", "30,-5,43,125", "1"))
        self.assertEqual(json.loads(chest["data-slots"]), [[80, 134], [115, 134], [80, 136], [115, 136],
                                                           [80, 138], [115, 138]])
        groups = [a for _, a in page.having("data-chest-frame")]
        self.assertEqual([(a["data-chest-frame"], a["data-index"], a["x"], a["y"]) for a in groups], [
            ("RestingA", "0", "0", "0"), ("DroppedA", "0", "0", "-3"), ("Chomp", "0", "0", "0"),
            ("Chomp", "1", "-1", "0"), ("Belch", "0", "0", "0"), ("Open", "0", "0", "-5"),
            ("OpenFront", "0", "0", "10")])
        self.assertEqual([a.get("visibility") for a in groups], [None] + ["hidden"] * 6)
        self.assertTrue(all(a["href"].startswith("data:image/png;base64,") for a in groups))
        items = html.index('data-chest-items=""')
        self.assertLess(html.index('data-chest-frame="Open"'), items)
        self.assertLess(items, html.index('data-chest-frame="OpenFront"'))
        sounds = json.loads(re.search(r'<script type="application/json" id="house-audio">(.*?)</script>', html)[1])
        bank = sounds["chest"]["Frog"]
        self.assertFalse(page.having("id", "babyz-chest-choice"))
        self.assertEqual(json.loads(chest["data-sounds"]), {"open": 5, "close": 5, "chomp": 5, "noise": 6})
        self.assertEqual(len(bank.pop("clips")), 4)
        self.assertEqual(bank, {"open": [0] * 5, "close": [1] * 5, "chomp": [2] * 5, "noise": [3] * 6})
        self.assertIn("playFoley(houseSounds.chest", html)

    def test_chest_choice_shows_the_selected_thumbnail_and_keeps_each_lid_and_foley(self):
        folder = self.root / "Resource/ToyChestz"
        folder.mkdir()
        for name, strip, sounds, count, extra in (
                ("Hippo", "CHEST_H1", "HIPPO", 26, ("GrabbedA", "GrabEar", "RestingEar", "Chomp")),
                ("Chest", "CHEST_H3", "RED", 13, ("GrabbedA",)),
                ("Frog", "CHEST_H2", "FROG", 21, ("Chomp", "Belch"))):
            groups = ("RestingA", "DroppedA", "Open", "OpenFront", *extra)
            entries = filmstrip(strip, [(group, (536, 550, 614, 590) if group == "Open" else (540, 560, 614, 590),
                                         1 + index, 4) for index, group in enumerate(groups)])
            # A grey 8-bit pixel for Chest and a blue 24-bit pixel for each animal.
            entries["BMP", "THUMBNAIL"] = (bitmap(1, 1, [b"\x80"]) if name == "Chest" else
                                            struct.pack("<IiiHHIIiiII", 40, 1, 1, 1, 24, 0, 4, 0, 0, 0, 0) +
                                            b"\xff\0\0\0")
            entries["TXT", f"SOUNDS_{sounds}"] = b"Sounds root path=Art\\Sounds\r\n" + b"test.wav\r\n" * count
            entries["WAV", "TEST"] = pcm_clip(bytes((count, 1)))
            (folder / f"{name}.chest").write_bytes(resource_pe(entries)[0])
        output = self.root / "house.html"
        self.write(output)
        html = output.read_text(encoding="utf-8")
        page = Page(html)
        self.assertEqual(len(page.having("id", "babyz-chest")), 1)
        self.assertEqual(len(page.having("id", "babyz-chest-choice")), 1)
        self.assertEqual(len(page.having("id", "babyz-petz-case")), 1)
        self.assertEqual(len(page.having("id", "babyz-petz-case-options")), 1)
        self.assertEqual(len(page.having("id", "house-toy-case")), 1)
        self.assertEqual(len(page.having("popovertarget", "house-tools-menu")), 1)
        options = [(attrs["value"], "selected" in attrs) for tag, attrs in page.tags
                   if tag == "option" and attrs.get("value") in ("Frog", "Hippo", "Chest")]
        self.assertEqual(options, [("Chest", False), ("Frog", True), ("Hippo", False)])
        for name, selected in options:
            ((_, group),) = page.having("data-chest", name)
            ((_, image),) = page.having("data-chest-preview", name)
            self.assertEqual("display" not in group, selected)
            self.assertEqual("hidden" not in image, selected)
            color = b"\x80\x80\x80\xff" if name == "Chest" else b"\0\0\xff\xff"
            self.assertEqual(image["src"], image_source(png(1, 1, color)))
        red = page.having("data-chest", "Chest")[0][1]
        hippo = page.having("data-chest", "Hippo")[0][1]
        self.assertEqual((red["data-toggle"], red["data-open-toggle"], red["data-accept-closed"]),
                         ("0,0,74,60", "-4,-10,74,60", "0"))
        self.assertEqual((hippo["data-toggle"], hippo["data-open-toggle"], hippo["data-accept-closed"]),
                         ("0,0,74,120", "-4,-10,74,160", "1"))
        self.assertEqual([len(json.loads(g["data-slots"])) for g in (red, hippo)], [4, 9])
        self.assertEqual(len(page.having("data-chest-frame", "GrabbedA")), 2)
        self.assertEqual(len(page.having("data-chest-frame", "Belch")), 1)
        self.assertNotIn("visibility", page.having("data-chest-frame", "RestingEar")[0][1])
        self.assertEqual(page.having("data-chest-frame", "GrabEar")[0][1]["visibility"], "hidden")
        sounds = json.loads(re.search(r'<script type="application/json" id="house-audio">(.*?)</script>', html)[1])
        for g, counts in ((red, {"pickup": 2, "drop": 4, "open": 3, "close": 4}),
                          (hippo, {"noise": 9, "chomp": 6, "open": 6, "close": 5})):
            self.assertEqual(json.loads(g["data-sounds"]), counts)
            bank = sounds["chest"][g["data-chest"]]
            for sound, count in counts.items():
                self.assertEqual(bank[sound], [0] * count)
        self.assertIn("houseSounds.chest?.[event.detail.name]", html)

        # Without the Frog, use the first installed name in the list.
        (folder / "Frog.chest").unlink()
        view, banks = chest_view(self.root, ["#ffffff"] * 256, 64, 48, "1033")
        self.assertEqual(list(banks), ["Chest", "Hippo"])
        self.assertIn('<option value="Chest" selected>', view)
        self.assertNotIn("display", Page(view).having("data-chest", "Chest")[0][1])

    def test_page_draws_the_upright_bar_and_the_house_of_a_small_room(self):
        output = self.root / "house.html"
        self.write(output)
        html = output.read_text(encoding="utf-8")
        page = Page(html)
        self.assertFalse(page.having("id", "babyz-chest"))
        controls = page.having("id", "house-controls")[0][1]
        self.assertEqual((controls["data-size"], controls["data-first-room"], "hidden" in controls),
                         ("64,48", "Playroom", True))
        banner = page.having("id", "house-banner")[0][1]
        tips = json.loads(banner["data-tips"])
        self.assertEqual([row["text"] for row in json.loads(banner["data-events"])],
                         ["Event 0", "Event 1", "Event 2", "Event 3"])
        self.assertEqual(tips[0]["text"], "Tip 1")
        self.assertEqual(tips[1], {"text": "Tip 5", "chance": 3, "ticks": 200, "needs": None})
        self.assertEqual(tips[2]["needs"], "house-adopt-button")
        self.assertNotIn("Tip 40", [tip["text"] for tip in tips])
        self.assertIn("hidden", banner)
        self.assertNotIn("style", banner)
        self.assertIn('<span id="house-banner-label"></span>', html)
        self.assertIn("#house-controls[data-corner=LL] #house-banner", html)
        self.assertIn("#house-controls[data-corner=LR] #house-banner", html)
        self.assertIn("color:#fff; -webkit-text-stroke:2px #1c1c1c", html)
        options = page.having("id", "house-options-button")[0][1]
        self.assertEqual(options["aria-haspopup"], "dialog")
        self.assertEqual(page.having("id", options["aria-controls"])[0][0], "dialog")
        self.assertEqual(page.having("id", "house-options-form")[0][1]["method"], "dialog")
        self.assertEqual(page.having("id", "house-tips")[0][1]["type"], "checkbox")
        (_, bubbles), = page.having("id", "house-bubbles-off")
        self.assertEqual(bubbles["type"], "checkbox")
        self.assertNotIn("checked", bubbles)
        self.assertEqual(len(page.having("id", "babyz-progress")), 1)
        cleanup = page.having("id", "house-cleanup-button")[0][1]
        self.assertEqual(cleanup["aria-haspopup"], "dialog")
        self.assertEqual(page.having("id", cleanup["aria-controls"])[0][0], "dialog")
        self.assertIn('<button data-cleanup-cancel autofocus>Cancel</button>', html)
        for field in ("room", "confirm", "status", "keep-walls", "keep-ledges"):
            self.assertEqual(len(page.having("id", f"house-cleanup-{field}")), 1)
        self.assertEqual(controls["data-corner"], "TL")
        corners = json.loads(re.search(r'id="house-bar-corners">(.*?)</script>', html).group(1))
        self.assertEqual(set(corners), {"TL", "LL", "TR", "LR"})
        self.assertEqual(corners["TL"]["grip"], page.having("id", "house-bar-grip")[0][1]["style"])
        self.assertEqual(corners["TR"]["nav"][1], [71, 33, 106, 68])
        self.assertEqual(corners["TL"]["adopt"][1], [34, 74, 69, 109])
        self.assertEqual(corners["TL"]["web"][1], [1, 54, 36, 89])
        self.assertEqual(corners["TL"]["help"][1], [1, 100, 36, 135])
        for corner, face in corners.items():
            self.assertEqual(set(face["rooms"]), set(ROOM_NAMES))
            self.assertEqual(len(face["pictures"]), 11)
            for name in ("adopt", "web", "help"):
                action = page.having("id", f"house-{name}-button")[0][1]
                self.assertEqual(len(page.having("id", action["aria-controls"])), 1)
                self.assertEqual(len(page.having("data-shortcut", name)), 2)
                self.assertEqual(len(face[name][1]), 4)
                if corner == "TL":
                    self.assertEqual(action["data-rect"], ",".join(map(str, face[name][1])))
                    self.assertEqual(action["style"], face[name][0])
            self.assertTrue(all(src.startswith("data:image/png;base64,") for _, src in face["pictures"]))
        # The 20 by 40 bar's middle lies at (-6, 17), so the bar spans (-16, -3)-(4, 37). Its Nav button lies 49 right
        # and 36 below, and the 96 by 64 house's middle 25 right of the bar and 25 below its top.
        self.assertEqual(page.having("id", "house-nav-button")[0][1]["data-rect"], "33,33,68,68")
        self.assertEqual(page.having("class", "house-bar")[0][1]["style"],
                         f"left:{100 * -16 / 64}%;top:{100 * -3 / 48}%;width:{100 * 20 / 64}%;height:{100 * 40 / 48}%")
        self.assertEqual(page.having("id", "house-nav")[0][1]["style"],
                         f"left:{100 * 29 / 64}%;top:{100 * 22 / 48}%;width:{100 * 96 / 64}%;height:{100 * 64 / 48}%")
        buttons = [(attrs["data-room"], attrs["aria-label"]) for tag, attrs in page.tags
                   if tag == "button" and "data-rect" in attrs and "data-room" in attrs]
        self.assertEqual(buttons, [(room, label) for room, _, _, _, _, label in HOUSE_BUTTONS])
        self.assertEqual(page.having("aria-label", "Attic")[0][1]["data-rect"], "65,36,168,68")
        # Each button has its lit and its pressed frame, the Back Yard's the other way round, and the bar its two.
        states = [(attrs["data-room"], attrs["data-house-state"]) for _, attrs in page.having("data-house-state")]
        self.assertEqual(states, [(room, state) for room in ROOM_NAMES for state in ("1", "2")])
        # A frame shows at most its button's size: the Back Yard's pressed frame is cut to 134 by 25.
        yard = [attrs["style"] for _, attrs in page.having("data-house-state", "2") if attrs["data-room"] == "Back Yard"]
        self.assertEqual(len(yard), 1)
        self.assertTrue(yard[0].endswith(f"width:{100 * 134 / 96}%;height:{100 * 25 / 64}%"), yard[0])
        self.assertEqual([attrs["data-bar-state"] for _, attrs in page.having("data-bar-state")], ["1", "2"])
        # The pressed frame of the upright bar's Nav button lies one pixel right of the lit one.
        lit, pressed = (attrs["style"] for _, attrs in page.having("data-bar-state"))
        self.assertTrue(lit.startswith(f"left:{100 * 49 / 20}%;top:{100 * 36 / 40}%;"), lit)
        self.assertTrue(pressed.startswith(f"left:{100 * 50 / 20}%;top:{100 * 36 / 40}%;width:{100 * 3 / 20}%"), pressed)
        # The camera button lies 17 right of and 12 below the upright bar's top-left, hidden until the camera finds the
        # photo store. Its lit and pressed 37-pixel frames lie at its corner, the pressed one without a shift, drawn
        # before the Nav button's.
        camera = page.having("id", "house-camera-button")[0][1]
        self.assertEqual((camera["data-rect"], camera["aria-label"], "hidden" in camera), ("1,9,36,44", "Camera", True))
        self.assertEqual(camera["style"], f"left:{100 * 17 / 20}%;top:{100 * 12 / 40}%;width:{100 * 35 / 20}%;"
                                          f"height:{100 * 35 / 40}%")
        frames = page.having("data-camera-state")
        self.assertEqual([(attrs["data-camera-state"], "hidden" in attrs, attrs["style"]) for _, attrs in frames],
                         [(state, True, f"left:{100 * 17 / 20}%;top:{100 * 12 / 40}%;width:{100 * 37 / 20}%;"
                                        f"height:{100 * 37 / 40}%") for state in ("1", "2")])
        self.assertLess(html.index("data-camera-state"), html.index("data-bar-state"))
        sounds = json.loads(re.search(r'<script type="application/json" id="house-audio">(.*?)</script>', html)[1])
        petting = sounds.pop("petting")
        self.assertEqual(petting["stroke"], [0, 1, 2, 3])
        self.assertEqual(len(petting["clips"]), 4)
        self.assertIn('document.addEventListener("babyz-petting-sound", event =>', html)
        self.assertIn('playFoley(houseSounds.petting, "stroke", event.detail.index)', html)
        intercom = sounds.pop("intercom")
        self.assertEqual(len(intercom["clips"]), 3)
        for index, (sound, count) in enumerate((("awake", 14), ("asleep", 12), ("crying", 37))):
            self.assertEqual(intercom[sound], [index] + [None] * (count - 2) + [index])
        self.assertIn('document.addEventListener("babyz-crib-intercom", event =>', html)
        self.assertIn('playFoley(houseSounds.intercom, event.detail.sound, event.detail.index, "pets")', html)
        self.assertEqual({key: (bank.get("press", bank.get("shutter")), len(bank["clips"]))
                          for key, bank in sounds.items()},
                         {"bar": ([0], 1), "house": ([0], 1), "camera": ([0], 1)})
        # The shutter plays the global list's sound 62.
        self.assertIn('document.addEventListener("babyz-camera-shutter", () => '
                      'playFoley(houseSounds.camera, "shutter", 0, "interface"));', html)

    def test_hosted_page_names_its_files(self):
        site = self.root / "house"
        self.write(site, hosted=True)
        hosted = (site / "index.html").read_text(encoding="utf-8")
        self.assertNotIn("data:image/png", hosted)
        self.assertNotIn("importmap", hosted)
        self.assertIn('id="babyz-start"', hosted)
        self.assertIn('data-babyz-stock-house="true"', hosted)
        self.assertNotIn('class="house-room"', hosted)
        payload_rel = re.search(r'data-payload="(\./assets/[0-9a-f]{64}\.json)"', hosted)[1]
        payload = json.loads((site / payload_rel).read_text(encoding="utf-8"))
        self.assertEqual(payload["format"], "babyz-house-payload-v1")
        corners = json.loads(re.search(r'id="house-bar-corners">(.*?)</script>', payload["html"]).group(1))
        for face in corners.values():
            for _, url in face["pictures"]:
                self.assertTrue((site / url).is_file(), url)
        listing = json.loads(re.search(r'<script type="application/json" data-page-modules>(.*?)</script>', hosted)[1])
        self.assertTrue(listing)
        for name in [*listing, *re.findall(r'src="\./assets/([0-9a-f]{64}\.\w+)"', hosted)]:
            asset = site / "assets" / Path(name).name
            self.assertTrue(asset.is_file(), name)
            self.assertGreater(asset.stat().st_size, 0, name)

    def test_voice_switch_carries_the_converted_words_and_a_page_without_it_has_none(self):
        # The words of voice_words.py, one of them able to end a script element were it written as it is.
        words = {"syllables": ["ba"], "concepts": [{"concept": 88, "name": "ball",
                                                    "entries": [{"talk": [[0, [0]]], "words": [[0, "</script>"]]}]}]}
        with patch("tools.babyz.house_browser.voice_words", return_value=words) as read:
            self.write(self.root / "voice.html", voice=True)
            self.assertTrue(self.pose_call.kwargs["speech"])
            self.write(self.root / "plain.html")
            self.assertFalse(self.pose_call.kwargs["speech"])
        read.assert_called_once_with(self.root)
        html = (self.root / "voice.html").read_text(encoding="utf-8")
        carried = re.search(r'<script type="application/json" id="babyz-voice-words">(.*?)</script>', html)[1]
        self.assertNotIn("<", carried)
        self.assertEqual(json.loads(carried), words)
        self.assertNotIn("babyz-voice-words", (self.root / "plain.html").read_text(encoding="utf-8"))

    def test_voice_page_puts_the_microphone_and_its_meter_on_the_bar_hidden_until_the_engine_runs(self):
        words = {"syllables": [], "concepts": []}
        with patch("tools.babyz.house_browser.voice_words", return_value=words):
            self.write(self.root / "voice.html", voice=True)
        self.write(self.root / "plain.html")
        html = (self.root / "voice.html").read_text(encoding="utf-8")
        page = Page(html)
        # The upright bar spans (-16, -3)-(4, 37), so the button's 35-pixel square lies 17 right and 187 below its
        # top-left, and the meter's frames 23 right and 180 below, in a box of the bar's 20 by 40 pixels.
        button = page.having("id", "babyz-mic-button")[0][1]
        self.assertEqual((button["data-rect"], button["aria-pressed"], "hidden" in button),
                         ("1,184,36,219", "false", True))
        self.assertEqual(button["style"], f"left:{100 * 17 / 20}%;top:{100 * 187 / 40}%;width:{100 * 35 / 20}%;"
                                          f"height:{100 * 35 / 40}%")
        states = page.having("data-mic-state")
        self.assertEqual([(attrs["data-mic-state"], "hidden" in attrs) for _, attrs in states],
                         [("lit", True), ("pressed", True)])
        for _, attrs in states:
            self.assertTrue(attrs["style"].startswith(f"left:{100 * 17 / 20}%;top:{100 * 187 / 40}%;"), attrs["style"])
        levels = page.having("data-mic-level")
        self.assertEqual([(attrs["data-mic-level"], "hidden" in attrs) for _, attrs in levels],
                         [(str(step), True) for step in range(1, 9)])
        for _, attrs in levels:
            self.assertTrue(attrs["style"].startswith(f"left:{100 * 23 / 20}%;top:{100 * 180 / 40}%;"), attrs["style"])
        # The Nav button's own frames are still the bar's only data-bar-state images.
        self.assertEqual([attrs["data-bar-state"] for _, attrs in page.having("data-bar-state")], ["1", "2"])
        line = page.having("id", "babyz-voice")[0][1]
        self.assertIn("hidden", line)
        self.assertEqual([len(page.having("id", name)) for name in ("babyz-voice-options", "babyz-voice-heard")],
                         [1, 1])
        for control in ("babyz-say", "babyz-say-yes", "babyz-say-no", "babyz-say-shh", "babyz-say-go", "babyz-teach"):
            self.assertIn("hidden", page.having("id", control)[0][1])
        tag, target = page.having("id", "babyz-say-to")[0]
        self.assertEqual((tag, target["aria-label"], "hidden" in target), ("select", "Say to", True))
        _, calls = page.having("id", "babyz-say-calls")[0]
        self.assertEqual((calls["role"], calls["aria-label"], "hidden" in calls), ("group", "Call by name", True))
        tag, selector = page.having("id", "babyz-say-word")[0]
        self.assertEqual((tag, selector["aria-label"], "hidden" in selector), ("select", "Word to say", True))
        self.assertEqual(selector["aria-describedby"], "babyz-say-progress")
        self.assertEqual(page.having("id", "babyz-say-progress")[0][0], "output")
        self.assertFalse(page.having("popovertarget", "house-speech-menu"))
        self.assertEqual(len(page.having("popovertarget", "house-tools-menu")), 1)
        (speech_tag, _), = page.having("id", "house-speech")
        self.assertEqual(speech_tag, "dialog")
        self.assertEqual(len(page.having("id", "house-speech-open")), 1)
        self.assertEqual(len(page.having("id", "babyz-options-voice-commands")), 1)
        # The voice module runs after the travel's, from the page's import map.
        self.assertLess(html.index('import "babyz-module/babyz/house-travel.mjs";'),
                        html.index('import "babyz-module/babyz/voice.mjs";'))
        self.assertIn('"babyz-module/babyz/voice.mjs"', html)
        plain = (self.root / "plain.html").read_text(encoding="utf-8")
        controls = Page(plain)
        self.assertFalse(controls.having("popovertarget", "house-speech-menu"))
        self.assertFalse(controls.having("popovertarget", "house-tools-menu"))
        for prefix in ("babyz-say", "babyz-mic-button", "babyz-voice", "babyz-teach", "house-speech"):
            self.assertFalse(any(attrs["id"].startswith(prefix) for _, attrs in controls.having("id")), prefix)
        for name in ("data-mic-state", "data-mic-level"):
            self.assertFalse(controls.having(name))
        self.assertFalse('"babyz-module/babyz/voice.mjs"' in plain)

    def test_house_module_reaches_the_storage_through_its_bare_name(self):
        sources = module_sources(HOUSE_MODULES)
        media, text = sources["babyz-module/babyz/house-travel.mjs"]
        self.assertEqual(media, "text/javascript")
        self.assertIn('from "babyz-module/babyz/storage.mjs"', text)


if __name__ == "__main__":
    unittest.main()
