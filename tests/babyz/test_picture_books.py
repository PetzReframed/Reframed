"""The Nursery's picture books from an authored shelf and the original page, grip and sound rules
(babyz/toys.md#the-picture-books)."""

from base64 import b64decode
import json
from pathlib import Path
import re
import struct
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch
import zlib

from tests.babyz.test_kitchen_scene import PROPS, filmstrip, string_block
from tests.babyz.test_nursery_inventory import pcm_clip
from tests.babyz.test_nursery_props import bitmap
from tests.babyz.test_room_inventory import catalogue, saved
from tests.babyz.test_room_toys import Tags
from tests.petz.fixtures.resource_pe import resource_pe
from tools.babyz.kitchen_browser import write_kitchen_page
from tools.babyz.nursery_browser import movable_toy_view, write_browser_preview
from tools.babyz.nursery_preview import BOOK_SPREADS, PICTURE_BOOKS, STARTUP_PROPS
from tools.babyz.room_browser import write_room_page
from tools.petz.assets.kinds.surface_maps import encode as surface_map


class PictureBookTests(unittest.TestCase):
    def setUp(self):
        temp = TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = root = Path(temp.name)
        (root / "Resource/Area").mkdir(parents=True)
        (root / "Resource/Toyz").mkdir()
        room = {("BMP", "NURSERY"): bitmap(512, 192, [bytes(512)] * 192),
                ("SRF", "NURSERY"): surface_map({"cellSize": 16, "materials": ["d" * 32], "horizon": [90] * 32,
                                                 "lowest": [0] * 32}),
                **filmstrip("NURSERY_CLOSET", (("EntireArea", (50, 10, 410, 113), 1),))}
        for name, label in STARTUP_PROPS:
            labels = [label, label[:-1] + "1"] if label.endswith("_State0") else [label]
            room.update(filmstrip(name, [(part, (0, 0, 4, 4), 1, 4) for part in labels]))
        (root / "Resource/Area/Nursery.env").write_bytes(resource_pe(room)[0])
        # A Color Book with its three backgrounds in reverse order and a distinct pair of pictures for each page.
        self.groups = ("BackRest", "MiddleRest", "FrontRest", "PreGrabbed", "GrabbedA", "DroppedA", "ForePage", "BackPage")
        frames = [(group, (10, 20, 146, 64), n, 4) for n, group in enumerate(self.groups, 1)]
        frames += [(f"p{page}{side}", (40, 50, 42, 52), page * 10 + n, 4)
                   for page in range(1, 6) for n, side in enumerate("lr")]
        self.frames = frames
        sounds = [f"pb{i}" for i in range(16)]
        book = {(10, 1003): catalogue(("Sprite_PicBook_X2", 10046, 0x100a3)), (6, 63): string_block("PicBook_X2"),
                **filmstrip("PICBOOK_X2_AWAY", (("AwayA", (0, 0, 4, 8), 1),)), **filmstrip("PICBOOK_X2", frames),
                ("TXT", "SOUNDS_PICBOOK_X2"): "\r\n".join(["Sounds root path=.", *(s + ".wav" for s in sounds)]).encode(),
                **{("WAV", sound.upper()): pcm_clip(bytes([1, n])) for n, sound in enumerate(sounds)}}
        (root / "Resource/Toyz/Color Book.toy").write_bytes(resource_pe(book)[0])

    def test_an_open_spread_can_accept_two_words_reply_with_another_word_or_count(self):
        for book, page, lesson in (("Alphabet Book", 1, {"concepts": [21, 9], "reaction": 9}),
                                   ("Shape Book", 2, {"concepts": [12], "reaction": 98}),
                                   ("Number Book", 5, {"concepts": [20], "count": 5}),
                                   ("Toy Book", 3, {"concepts": [98], "reaction": 98})):
            with self.subTest(book=book):
                resources = filmstrip(PICTURE_BOOKS[book], self.frames)
                (self.root / "Resource/Toyz" / f"{book}.toy").write_bytes(resource_pe(resources)[0])
                html = movable_toy_view(self.root, 512, 192, ["#123456"] * 256, book, center=(200, 120))
                model, = [attrs for tag, attrs in Tags(html).tags if tag == "g" and "data-picture-book" in attrs]
                lessons = json.loads(model["data-book-lessons"])
                self.assertEqual(len(lessons), len(BOOK_SPREADS))
                self.assertEqual(lessons[page - 1], lesson)

    def test_a_book_on_the_shelf_and_its_spreads_and_sounds_in_both_pages(self):
        root = self.root
        # No first-fill toys, so the shelf alone needs the hand.
        placements = root / "empty.lkv"
        placements.write_bytes(b"")
        output, house = root / "nursery.html", []
        for rooms in (None, house):
            write_browser_preview(root, output, toy_placements=placements, pose_view="<section></section>", house=rooms)
        parts = house[0].parts
        for html in (output.read_text(encoding="utf-8"), parts.scene + parts.lines + parts.data):
            self.assertIn('data-takes="color-book" data-unique=""', html)
            # Only a return uses the extra 30 horizontal and 50 vertical pixels on each side.
            self.assertIn('data-keeps="color-book" data-drop="20,-40,440,163"', html)
            self.assertIn('data-slots="67,23,112,98;112,25,157,100;', html)
            self.assertIn('<rect x="50" y="10" width="360" height="103"/>', html)
            self.assertIn('<svg class="movable-toy" display="none"', html)
            self.assertEqual(html.count("export function bindMovableToys"), 1)
            tags = Tags(html).tags
            model, = [attrs for tag, attrs in tags if tag == "g" and "data-picture-book" in attrs]
            self.assertEqual((model["id"], model["data-toy-kind"], model["data-toy-size"]), ("color-book", "color-book", "100"))
            self.assertEqual(json.loads(model["data-book-lessons"]),
                             [{"concepts": [i], "reaction": i} for i in range(26, 31)])
            images = [attrs for tag, attrs in tags if tag == "image" and "data-toy-frame" in attrs]
            self.assertEqual([image["data-toy-frame"] for image in images], [*BOOK_SPREADS, *self.groups[3:]])
            self.assertEqual([image.get("display") for image in images], [None] + ["none"] * 9)
            for index, image in enumerate(images):
                png = b64decode(image["href"].split(",")[1])
                size, = struct.unpack_from(">I", png, 33)
                rows = zlib.decompress(png[41:41 + size])
                # Each unfiltered row begins with a zero before its RGBA pixels in the authored gray palette.
                values = [rows[y * (1 + 4 * 136) + 1 + 4 * x] for x, y in ((0, 0), (12, 30), (125, 17))]
                if index < 5:
                    self.assertEqual(values, [(3, 2, 2, 2, 1)[index], 10 * (index + 1), 10 * (index + 1) + 1])
                else:
                    self.assertEqual(values, [index - 1] * 3)
            data = re.search(r'<script type="application/json" id="picture-book-audio">(.*?)</script>', html)[1]
            bank = json.loads(data)["color-book"]
            self.assertEqual((bank["open"], bank["turn"], len(bank["clips"])), (list(range(9)), list(range(9, 16)), 16))
            self.assertIn('nurseryToys.addEventListener("babyz-" + kind + "-turn", () => playFoley(bank, "turn"))', html)

    def test_a_saved_book_in_the_playroom_or_kitchen_keeps_its_page_and_plays_its_own_sounds(self):
        record = bytearray(saved(r"\Resource\Toyz\Color Book.toy", "Color Book", 7, (120, 100, 256, 144)))
        for adjective, value in ((8, 100), (10, 62), (21, 50), (26, 54)):
            struct.pack_into("<i", record, 0x220 + 4 * adjective, value)
        struct.pack_into("<i", record, 0x2c0, 4)
        placements = self.root / "books.lkv"
        placements.write_bytes(record)
        props = {"PLAYROOM_WIND": (("Window_State1", (0, 0, 4, 4), 1), ("Window_State0", (0, 0, 4, 4), 2)),
                 "PLAYROOM_STATIC_WINDOW": (("Static_Wind", (8, 0, 12, 4), 3),)}
        for room, films in (("Playroom", props), ("Kitchen", PROPS)):
            with self.subTest(room=room):
                area = {("BMP", room.upper()): bitmap(512, 192, [bytes(512)] * 192),
                        ("SRF", room.upper()): surface_map({"cellSize": 16, "materials": ["d" * 32],
                                                           "horizon": [90] * 32, "lowest": [0] * 32})}
                for name, frames in films.items():
                    area.update(filmstrip(name, frames))
                (self.root / f"Resource/Area/{room}.env").write_bytes(resource_pe(area)[0])
                house = []
                if room == "Kitchen":
                    with patch("tools.babyz.kitchen_browser.entry_pose_view", return_value=""):
                        write_kitchen_page(self.root, None, toy_placements=placements, house=house)
                else:
                    write_room_page(self.root, room, None, pose_view="", toy_placements=placements, house=house)
                parts = house[0].parts
                books = [attrs for tag, attrs in Tags(parts.scene).tags if tag == "g" and "data-picture-book" in attrs]
                self.assertEqual([book["id"] for book in books], [f"{room.lower()}-color-book-7"])
                self.assertEqual((books[0]["data-room"], books[0]["data-toy-kind"]), (room, "color-book"))
                self.assertEqual(books[0]["data-placement"], "120,100,256,144,62,54,p4")
                self.assertEqual(books[0]["data-picture-book"], "4")
                self.assertEqual(books[0]["transform"], "translate(110 80)")
                self.assertNotIn('data-takes="color-book"', parts.scene)
                for action in ("pickup", "drop", "contact", "turn"):
                    self.assertIn(f'toyScene.addEventListener("babyz-color-book-{action}"', parts.lines)
                data = re.search(rf'id="{room.lower()}-toy-audio">(.*?)</script>', parts.data)[1]
                self.assertEqual(json.loads(data)["color-book"]["turn"], list(range(9, 16)))

    def test_saved_books_keep_their_own_spread_and_draw_order_beside_a_fresh_shelf_model(self):
        def record(session, rect, page):
            data = bytearray(736)
            name = b"\\Resource\\Toyz\\Color Book.toy"
            data[:len(name)] = name
            struct.pack_into("<h", data, 0x20c, session)
            struct.pack_into("<4i", data, 0x210, *rect)
            for adjective, value in ((2, 39), (8, 100), (10, 62), (21, 50), (26, 54)):
                struct.pack_into("<i", data, 0x220 + 4 * adjective, value)
            struct.pack_into("<i", data, 0x2c0, page)
            return data

        placements = self.root / "books.lkv"
        # The first two have the same session ID, but the second lies farther back. An invalid spread starts at 1.
        source = (record(7, (120, 100, 256, 144), 2) + record(7, (220, 40, 356, 84), 4)
                  + record(9, (512, 192, 512, 192), 6))
        placements.write_bytes(source)
        house = []
        write_browser_preview(self.root, None, toy_placements=placements, pose_view="<section></section>", house=house)
        self.assertEqual(placements.read_bytes(), source)
        models, shown = [], []
        self.assertEqual(house[0].parts.scene.count('data-takes="color-book" data-unique=""'), 1)
        for tag, attrs in Tags(house[0].parts.scene).tags:
            if tag == "g" and "data-picture-book" in attrs:
                models.append(attrs)
                shown.append([])
                index = 0
            if tag == "image" and "data-toy-frame" in attrs:
                index += 1
                if "display" not in attrs:
                    shown[-1].append(index)
        self.assertEqual([m["id"] for m in models], ["color-book", "color-book-7-2", "color-book-7", "color-book-9"])
        self.assertEqual([m["data-picture-book"] for m in models], ["1", "4", "2", "1"])
        self.assertEqual(shown, [[1], [4], [2], [1]])
        self.assertEqual([json.loads(m["data-book-lessons"])[int(m["data-picture-book"]) - 1]["reaction"]
                          for m in models], [26, 29, 27, 26])
        self.assertNotIn("data-placement", models[0])
        self.assertNotIn("data-friction", models[0])
        self.assertEqual([m["transform"] for m in models[1:]],
                         ["translate(210 20)", "translate(110 80)", "translate(366 128)"])
        self.assertEqual(models[1]["data-placement"], "220,40,356,84,62,54,p4")
        self.assertEqual((models[1]["data-friction"], models[1]["data-elasticity"]), ("62", "54"))
