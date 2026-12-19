"""The Nursery's picture books from an authored shelf and the original page, grip and sound rules
(babyz/toys.md#the-picture-books)."""

from base64 import b64decode
import json
import os
from pathlib import Path
import re
import struct
from tempfile import TemporaryDirectory
import unittest
import zlib

from server.petz.assets import PeFile
from tests.babyz.test_kitchen_scene import filmstrip, string_block
from tests.babyz.test_nursery_inventory import pcm_clip
from tests.babyz.test_nursery_props import bitmap
from tests.babyz.test_room_inventory import catalogue
from tests.babyz.test_room_toys import Tags
from tests.petz.fixtures.resource_pe import resource_pe
from tools.babyz.nursery_browser import filmstrip_group, write_browser_preview
from tools.babyz.nursery_preview import BOOK_SPREADS, PICTURE_BOOKS, STARTUP_PROPS, named_frame, toy_filmstrip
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
        sounds = [f"pb{i}" for i in range(16)]
        book = {(10, 1003): catalogue(("Sprite_PicBook_X2", 10046, 0x10003)), (6, 63): string_block("PicBook_X2"),
                **filmstrip("PICBOOK_X2_AWAY", (("AwayA", (0, 0, 4, 8), 1),)), **filmstrip("PICBOOK_X2", frames),
                ("TXT", "SOUNDS_PICBOOK_X2"): "\r\n".join(["Sounds root path=.", *(s + ".wav" for s in sounds)]).encode(),
                **{("WAV", sound.upper()): pcm_clip(bytes([1, n])) for n, sound in enumerate(sounds)}}
        (root / "Resource/Toyz/Color Book.toy").write_bytes(resource_pe(book)[0])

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
            self.assertIn('data-takes="color-book"', html)
            self.assertIn('data-keeps="color-book" data-drop="50,10,410,113"', html)
            self.assertIn('<svg class="movable-toy" display="none"', html)
            self.assertEqual(html.count("export function bindMovableToys"), 1)
            tags = Tags(html).tags
            model, = [attrs for tag, attrs in tags if tag == "g" and "data-picture-book" in attrs]
            self.assertEqual((model["id"], model["data-toy-kind"], model["data-toy-size"]), ("color-book", "color-book", "100"))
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
        self.assertNotIn("data-placement", models[0])
        self.assertNotIn("data-friction", models[0])
        self.assertEqual([m["transform"] for m in models[1:]],
                         ["translate(210 20)", "translate(110 80)", "translate(366 128)"])
        self.assertEqual(models[1]["data-placement"], "220,40,356,84,62,54,p4")
        self.assertEqual((models[1]["data-friction"], models[1]["data-elasticity"]), ("62", "54"))


GAME_DIR = os.environ.get("BABYZ_GAME_DIR")


@unittest.skipUnless(GAME_DIR, "Set BABYZ_GAME_DIR to the Babyz installation to compare the picture books.")
class InstalledPictureBookTests(unittest.TestCase):
    def test_picture_book_handlers_and_the_five_filmstrips(self):
        game = Path(GAME_DIR)
        exe = PeFile(game / "Babyz.exe")

        def read(address, size):
            offset = exe.rva_offset(address - 0x400000, size)
            return exe.data[offset:offset + size]

        # Host saves each 736-byte AlpoInfo through slot +0x1b0 after CopyAlpoInfo, then loads it through +0x1ac
        # after FillAlpoInfo. All five book tables bind those slots to the base class's page reader and writer.
        for table in (0x6d771c, 0x6d7ba4, 0x6d802c, 0x6d84b4, 0x6d893c):
            self.assertEqual(struct.unpack("<II", read(table + 0x1ac, 8)), (0x6a4439, 0x6a44b5))
        self.assertEqual(read(0x5e5990, 5).hex(), "e863d2ffff")
        self.assertEqual(read(0x5e5a87, 6).hex(), "ff92b0010000")
        self.assertEqual(read(0x5e4f0f, 6).hex(), "69c9e0020000")
        self.assertEqual(read(0x5e52be, 5).hex(), "e857daffff")
        self.assertEqual(read(0x5e5306, 18).hex(), "8b45cc508b4dc88b118b4dc8ff92ac010000")
        # Sprite_Picture_Book_Base's page count and start, caseable flag, concept, registry page, type, flavor,
        # size, friction and elasticity.
        for address, code in (
                (0x6a42b9, "c7812c45000005000000"), (0x6a4353, "c7822845000001000000"),
                (0x6a4335, "c682cd3d000001"), (0x6a43c5, "c781083e000067000000"),
                (0x649e2a, "8b8028450000"),  # GetCurrentPageNumber
                (0x6a4448, "8b91c0020000899028450000"), (0x6a44c2, "8b91284500008990c0020000"),
                (0x6a44eb, "6a276a02"), (0x6a450f, "6a086a07"), (0x6a4521, "6a646a08"),
                (0x6a4562, "b905000000f7f983c23c526a0a"), (0x6a45f6, "b90b000000f7f983c232526a1a"),
                # The two groups of a lift, the rest table on release and event 17.
                (0x6a4688, "c745f8a44a7b00"), (0x6a46d3, "c745f0b04a7b00"),
                (0x6a4779, "8b822845000083e8016bc00f0568487b00"), (0x6a47cf, "6a11e89004f5ff"),
                # FixRects splits the width into thirds for the grip and the two page turns.
                (0x6a48eb, "b903000000f7f98b55f003d08b45cc89903c440000"),
                (0x6a4907, "b903000000f7f98b55f82bd08b45cc899044440000"),
                (0x6a4952, "b903000000f7f98b55f003d08b45cc899038450000"),
                (0x6a499d, "b903000000f7f98b55f82bd08b45cc899040450000"),
                # Back and forward, their bounds, foley 5 and event 13. RunClicks tests the queue before both.
                (0x6a4a61, "83b828450000010f8e"), (0x6a4a7a, "68bc4a7b00"),
                (0x6a4aa9, "8b912845000083ea018b45f0899028450000"),
                (0x6a4b09, "6aff6a05"), (0x6a4b28, "6a0de83701f5ff"),
                (0x6a4b58, "3b912c4500000f8dd0000000"), (0x6a4b70, "68c84a7b00"),
                (0x6a4b9f, "8b882845000083c1018b55f0898a28450000"),
                (0x6a4bff, "6aff6a05"), (0x6a4c1d, "6a0de84200f5ff"),
                (0x6a4d2a, "3b91980000000f9ec025ff00000085c0"), (0x6a4dbc, "e894fcffff"), (0x6a4e41, "e8fdfcffff"),
                # Draw calls draw_current_page_images for a rest. The pictures start at (12, 30) and (125, 17).
                (0x6a5252, "e808fcffff"), (0x6a4ee1, "83c20c"), (0x6a4ef0, "83c01e"),
                (0x6a4f8c, "83c27d"), (0x6a4f9b, "83c011")):
            self.assertEqual(read(address, len(code) // 2).hex(), code, hex(address))
        self.assertEqual(read(0x7b4868, 75), b"".join(group.encode().ljust(15, b"\0") for group in BOOK_SPREADS))
        for address, group in ((0x7b4aa4, "PreGrabbed"), (0x7b4ab0, "GrabbedA"), (0x7b4abc, "BackPage"),
                               (0x7b4ac8, "ForePage"), (0x7b4ad4, "p%dl"), (0x7b4adc, "p%dr")):
            self.assertEqual(read(address, len(group) + 1), group.encode() + b"\0")
        foley = (0x634a18, 0x635378, 0x635bb8, 0x6363a8, 0x636c48)
        for (book, name), address in zip(PICTURE_BOOKS.items(), foley, strict=True):
            with self.subTest(book=book):
                self.assertEqual(read(address + 0xf, 18).hex(), "837dd0007c6d837dd0017e08837dd0057430")
                self.assertEqual(read(address + 0x35, 8).hex(), "b909000000f7f952")
                self.assertEqual(read(address + 0x63, 11).hex(), "b907000000f7f983c20952")
                frames = toy_filmstrip(game, book, name)
                groups = ("DroppedA", "PreGrabbed", "GrabbedA", "ForePage", "BackPage")
                count = 29 if book == "Color Book" else 30
                self.assertEqual([len(filmstrip_group(frames, named_frame(frames, name, g))) for g in groups],
                                 [count, count, 9, 10, 11])
                self.assertEqual({tuple(frames[named_frame(frames, name, g)][key] for key in ("width", "height"))
                                  for g in BOOK_SPREADS}, {(247, 133)})
