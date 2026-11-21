"""tools/petz/assets/pictures.py: the tree's bitmaps as JPEG XL pictures with a recipe in the records.

Asset-free: every bitmap is made here. The pictures are packed with the vendored encoder and unpacked with the vendored
decoder through Node (tools/petz/picture_jxl.mjs), as the build does; without Node those tests are skipped. With
PETZ_JXL_TOOLS (the folder of libjxl's cjxl and djxl, a development tool) the cjxl path and the reading of a .jxl a
paint program saved are checked too.
"""

import json
import os
from pathlib import Path
import shutil
import struct
import subprocess
import tempfile
import unittest
from unittest.mock import patch

from tools.petz.assets import pictures
from tools.petz.assets.kinds import Entry, bitmaps as bitmaps_kind

NODE = shutil.which("node")
TOOLS = os.environ.get(pictures.TOOLS)
EMPTY_INDEX = {"format": "petz-game-index-v1", "modules": [], "files": [], "assets": [], "packets": {},
               "sourceManifest": {}, "fonts": {"files": [], "packets": []}}


def bmp(width, height, bits, pixel, palette=None, tail=b"", pad=0, top_down=False) -> bytes:
    """A .bmp file whose pixel (x, y from the top left) is pixel(x, y): an (r, g, b) triple at 24 bits, else an index."""
    colors = 0 if bits == 24 else len(palette)
    stride = (width * bits + 31) // 32 * 4
    rows = []
    for y in range(height):
        row = bytearray([pad]) * stride
        if bits == 24:
            for x in range(width):
                r, g, b = pixel(x, y)
                row[3 * x:3 * x + 3] = bytes((b, g, r))
        elif bits == 8:
            row[:width] = bytes(pixel(x, y) for x in range(width))
        else:
            per = 8 // bits
            row[:(width + per - 1) // per] = bytes((width + per - 1) // per)
            for x in range(width):
                row[x // per] |= pixel(x, y) << 8 - bits * (x % per + 1)
        rows.append(bytes(row))
    if not top_down:
        rows.reverse()
    table = b"".join(bytes((b, g, r, 0)) for r, g, b in palette or ())
    offset = 54 + len(table)
    info = struct.pack("<IiiHHIIiiII", 40, width, -height if top_down else height, 1, bits, 0, stride * height + len(tail), 2835, 2835, colors, 0)
    return struct.pack("<2sIHHI", b"BM", offset + stride * height + len(tail), 0, 0, offset) + info + table + b"".join(rows) + tail


GREYS = [(k, k, k) for k in range(256)]
# Entries 1 and 2 share a colour (most pixels use 2), as most palettes of the game repeat colours.
SHARED = [(0, 0, 0), (200, 30, 30), (200, 30, 30), (1, 255, 1), (20, 40, 250)]
APART = [(0, 0, 0), (200, 30, 30), (30, 200, 30), (1, 255, 1), (20, 40, 250)]


def samples() -> dict:
    return {
        "colour": bmp(37, 21, 24, lambda x, y: ((x * 7) & 255, (y * 11) & 255, (x * y) & 255), tail=b"\0\0", pad=0x5A),
        # 01ff01 and its neighbours are colours the vendored decoder gives back one step of red darker (fixes).
        "green": bmp(16, 16, 24, lambda x, y: (1, 255, 1) if (x + y) % 3 else (10, 251, 18)),
        "top down": bmp(9, 5, 24, lambda x, y: (x * 20, y * 40, 77), top_down=True),
        "palette": bmp(30, 12, 8, lambda x, y: (2 if x % 5 else 1) if y < 6 else (x + y) % 5, SHARED, tail=b"\0\0", pad=0xFF),
        "greys": bmp(33, 9, 8, lambda x, y: (x * 9 + y) & 255, GREYS),
        "sixteen": bmp(13, 7, 4, lambda x, y: (x + y) % 5, APART),
        "two": bmp(19, 6, 1, lambda x, y: (x ^ y) & 1, [(0, 0, 0), (255, 255, 255)]),
        "tall": bmp(8, 5000, 8, lambda x, y: (x + y // 16) % 5, SHARED),  # taller than a player's picture may be
    }


class BitmapTests(unittest.TestCase):
    def test_layout_reads_what_packs_and_refuses_the_rest(self):
        made = samples()
        self.assertEqual({k: pictures.layout(made["palette"])[k] for k in ("width", "height", "bits", "colours", "pixels")},
                         {"width": 30, "height": 12, "bits": 8, "colours": 5, "pixels": 54 + 20})
        self.assertTrue(all(pictures.packs(data) for data in made.values()))
        colour = bytearray(made["colour"])
        for offset, value, reason in ((30, 1, "compression"), (28, 16, "bits"), (14, 12, "header"), (26, 2, "header")):
            broken = bytearray(colour)
            broken[offset] = value
            with self.assertRaisesRegex(pictures.PictureError, reason):
                pictures.layout(bytes(broken))
        self.assertFalse(pictures.packs(bytes(colour[:200])))
        self.assertFalse(pictures.packs(b"not a bitmap"))
        self.assertFalse(pictures.packs(bmp(4096, 1025, 1, lambda x, y: 0, [(0, 0, 0), (9, 9, 9)])))  # over 4,194,304 pixels

    def test_colours_are_the_picture_a_viewer_shows(self):
        made = samples()
        width, height, rgb = pictures.colours(made["colour"])
        self.assertEqual((width, height, rgb[:6]), (37, 21, bytes((0, 0, 0, 7, 0, 0))))
        self.assertEqual(rgb[3 * (37 * 20 + 36):], bytes(((36 * 7) & 255, 220, (36 * 20) & 255)))
        self.assertEqual(pictures.colours(made["top down"])[2][:3], bytes((0, 0, 77)))
        _, _, rgb = pictures.colours(made["palette"])
        self.assertEqual((rgb[:3], rgb[3:6]), (bytes(SHARED[1]), bytes(SHARED[2])))
        _, _, rgb = pictures.colours(made["two"])
        self.assertEqual(rgb[:9], bytes((0, 0, 0, 255, 255, 255, 0, 0, 0)))
        _, _, rgb = pictures.colours(made["sixteen"])
        self.assertEqual(rgb[3 * 4:3 * 5], bytes(SHARED[4]))

    def test_an_edited_picture_goes_back_into_the_recorded_layout(self):
        # rebuild() needs only the recipe's layout fields, so the test writes them itself.
        def recipe(data):
            found = pictures.layout(data)
            full, stride = found["width"] * found["bits"] >> 3, found["stride"]
            pad = b"".join(data[found["pixels"] + r * stride + full:found["pixels"] + (r + 1) * stride] for r in range(found["height"]))
            made = {"width": found["width"], "height": found["height"], "bits": found["bits"], "head": data[:found["pixels"]].hex()}
            return made | ({"pad": pad.hex()} if any(pad) and not found["width"] * found["bits"] & 7 else {}) | \
                ({"tail": data[found["end"]:].hex()} if data[found["end"]:] else {})
        made = samples()
        for name in ("colour", "top down", "greys", "sixteen", "two"):
            self.assertEqual(pictures.rebuild(recipe(made[name]), *pictures.colours(made[name])), made[name], name)
        # Repeated colours: the lowest entry, or the one "defaults" names; a pixel the recipe lists keeps its entry
        # while it has that entry's colour.
        same = pictures.rebuild(recipe(made["palette"]) | {"defaults": [2]}, *pictures.colours(made["palette"]))
        expected = bmp(30, 12, 8, lambda x, y: 2 if y < 6 else (2 if (x + y) % 5 == 1 else (x + y) % 5), SHARED, tail=b"\0\0", pad=0xFF)
        self.assertEqual(same, expected)
        width, height, rgb = pictures.colours(made["palette"])
        listed = recipe(made["palette"]) | {"defaults": [2], "indices": [0, 1, 31, 1, 6 * 30 + 1, 1]}
        expected = bmp(30, 12, 8, lambda x, y: 1 if (x, y) in ((0, 0), (1, 1), (1, 6)) else 2 if y < 6 else (2 if (x + y) % 5 == 1 else (x + y) % 5),
                       SHARED, tail=b"\0\0", pad=0xFF)
        self.assertEqual(pictures.rebuild(listed, width, height, rgb), expected)
        painted = bytearray(rgb)
        painted[0:3] = bytes(SHARED[4])  # the listed pixel got another colour: its entry follows the colour
        self.assertEqual(pictures.rebuild(listed, width, height, bytes(painted))[74 + 11 * 32], 4)
        # Another size: the headers' sizes follow, the padding is zero, the trailing bytes stay.
        wider = pictures.rebuild(recipe(made["colour"]), 40, 2, bytes(range(240)))
        self.assertEqual(wider, bmp(40, 2, 24, lambda x, y: tuple(range(3 * (40 * y + x), 3 * (40 * y + x) + 3)), tail=b"\0\0"))
        with self.assertRaisesRegex(pictures.PictureError, "3 pixels have 2 colours that are not among the 5 colours.*#010203 at 0,0"):
            pictures.rebuild(recipe(made["palette"]), 3, 1, bytes((1, 2, 3, 1, 2, 3, 9, 9, 9)))

    def test_recipes_keep_one_colour_table_per_tree(self):
        table = {}
        head = samples()["palette"][:74].hex()
        full = {"format": pictures.FORMAT, "sha256": "a" * 64, "size": 500, "width": 30, "height": 12, "bits": 8, "head": head,
                "tail": "0000", "defaults": [2]}
        one, two = pictures.compact(full, table), pictures.compact(full | {"sha256": "b" * 64}, table)
        self.assertEqual(list(one), ["sha256", "size", "width", "height", "bits", "head", "palette", "tail", "defaults"])
        self.assertEqual((one["head"], one["palette"], len(table)), (head[:108], two["palette"], 1))
        self.assertEqual(table[one["palette"]], head[108:])
        self.assertEqual(pictures.expand(one, table), full)
        colour = {"format": pictures.FORMAT, "sha256": "c" * 64, "size": 9, "width": 1, "height": 1, "bits": 24, "head": "42"}
        self.assertEqual(pictures.compact(colour, table), {k: v for k, v in colour.items() if k != "format"})
        with self.assertRaisesRegex(pictures.PictureError, "no colour table"):
            pictures.expand(one, {})


@unittest.skipUnless(NODE, "Node.js runs the vendored JPEG XL codec (tools/petz/picture_jxl.mjs)")
class CodecTests(unittest.TestCase):
    def setUp(self):
        environment = patch.dict(os.environ)
        environment.start()
        self.addCleanup(environment.stop)
        os.environ.pop(pictures.TOOLS, None)
        os.environ[pictures.VENDORED] = "vendored"  # the vendored encoder, asked for (a test only)
        pictures._PACKED.clear()
        pictures.forget()
        self.addCleanup(pictures._PACKED.clear)
        self.addCleanup(pictures.forget)

    def test_without_libjxl_tools_nothing_is_stored(self):
        os.environ.pop(pictures.VENDORED)
        with self.assertRaisesRegex(pictures.PictureError, "PETZ_JXL_TOOLS"):
            pictures.pack([samples()["colour"]])
        self.assertEqual(pictures.pack([]), [])  # nothing to store asks for nothing
        with tempfile.TemporaryDirectory() as temp:  # extract refuses before it writes anything
            from tools.petz.assets.extract import extract
            with self.assertRaisesRegex(pictures.PictureError, "--jxl-tools"):
                extract(Path(temp) / "no-game", Path(temp) / "no-project", Path(temp) / "out")
            self.assertFalse((Path(temp) / "out").exists())

    def test_every_depth_comes_back_byte_for_byte(self):
        made = samples()
        packed = pictures.pack(list(made.values()))
        for (name, data), (recipe, jxl) in zip(made.items(), packed):
            self.assertEqual((recipe["format"], recipe["sha256"], recipe["size"]), (pictures.FORMAT, pictures.digest(data), len(data)), name)
            self.assertEqual(jxl[:2], b"\xff\x0a", name)
        self.assertIn("fixes", packed[list(made).index("green")][0])
        self.assertEqual(packed[list(made).index("palette")][0]["defaults"], [2])
        self.assertEqual(pictures.unpack([(jxl, recipe) for recipe, jxl in packed]), list(made.values()))
        self.assertIs(pictures.pack([made["colour"]])[0], packed[0])  # equal bitmaps are one stream

    def test_a_picture_that_does_not_rebuild_is_refused(self):
        made = samples()
        (recipe, jxl), (other, other_jxl) = pictures.pack([made["colour"], made["green"]])
        with self.assertRaisesRegex(pictures.PictureError, "dimensions"):
            pictures.unpack([(other_jxl, recipe)])
        wrong = recipe | {"sha256": "0" * 64}
        results = pictures.unpack([(jxl, recipe), (jxl, wrong), (jxl[:40], recipe)], strict=False)
        self.assertEqual(results[0], made["colour"])
        self.assertEqual([str(result) for result in results[1:]], ["checksum", "corrupt"])

    def tree(self) -> Path:
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        root = Path(temp.name).resolve() / "assets"
        (root / "program").mkdir(parents=True)
        (root / "program" / "module.json").write_text('{"tables": []}', encoding="utf-8")
        return root

    def test_the_bitmaps_kind_is_stored_as_pictures_and_read_back(self):
        made = samples()
        entries = [Entry("BMP", "ROOM", 1033, 0, made["colour"]), Entry(2, 2010, 1033, 0, made["palette"][14:]),
                   Entry("BMP", "ODD", 1033, 0, b"BM not a bitmap at all, kept raw")]
        for entry in entries:
            entry.module_entries = entries
            entry.size, entry.sha256 = len(entry.data), pictures.digest(entry.data)
        files = bitmaps_kind.to_files(entries)
        held = pictures.rename(files, entries)
        self.assertEqual((sorted(files), sorted(held)), (["bitmaps/2010.jxl", "bitmaps/ODD.raw", "bitmaps/ROOM.jxl"],
                                                        ["bitmaps/2010.jxl", "bitmaps/ROOM.jxl"]))
        self.assertEqual([entry.file for entry in entries], ["bitmaps/ROOM.jxl", "bitmaps/2010.jxl", "bitmaps/ODD.raw"])
        table = {}
        records = pictures.store(files, held, table)
        self.assertEqual((records["bitmaps/2010.jxl"]["palette"], len(table)), (next(iter(table)), 1))
        root = self.tree()
        index = EMPTY_INDEX | {"pictures": {"format": pictures.FORMAT, "palettes": table}}
        (root / "index.json").write_text(json.dumps(index), encoding="utf-8")
        rows = [{"file": entry.file, "note": entry.note} | ({"picture": records[entry.file]} if entry.file in records else {})
                for entry in entries]
        blank = [Entry(e.type, e.name, e.language, 0, None, e.file, e.note) for e in entries]
        back = bitmaps_kind.from_files(pictures.bitmaps(root, "rooms/Test", rows, dict(files)), blank)
        self.assertEqual([back[entry] for entry in blank], [entry.data for entry in entries])
        damaged = dict(files) | {"bitmaps/ROOM.jxl": files["bitmaps/ROOM.jxl"][:-9]}
        with self.assertRaisesRegex(pictures.PictureError, "rooms/Test: a picture does not rebuild"):
            pictures.bitmaps(root, "rooms/Test", rows, damaged)
        lenient = pictures.bitmaps(root, "rooms/Test", rows, damaged, strict=False)
        self.assertIsInstance(lenient["bitmaps/ROOM.jxl"], pictures.PictureError)
        self.assertEqual(lenient["bitmaps/2010.jxl"], made["palette"])

    def test_plain_bitmaps_are_added_built_verified_and_converted(self):
        from tools.petz.assets.add import add
        from tools.petz.assets.edit import AcceptError, accept
        made = samples()
        root = self.tree()
        (root / "index.json").write_text(json.dumps(EMPTY_INDEX), encoding="utf-8")
        add([("Resource/Wallpaper/Stripes.bmp", made["palette"], "port addition", None),
             ("Resource/Wallpaper/Copy.bmp", made["palette"], "port addition", None),
             ("Resource/Songz/Tune.wav", b"RIFF not a picture", "port addition", None)], root, log=lambda *_: None)
        index = json.loads((root / "index.json").read_text(encoding="utf-8"))
        rows = {row["tree"]: row for row in index["files"]}
        self.assertEqual(sorted(rows), ["songs/Tune.wav", "wallpaper/Copy.jxl", "wallpaper/Stripes.jxl"])
        row = rows["wallpaper/Stripes.jxl"]
        self.assertEqual((row["size"], row["sha256"], row["target"]),
                         (len(made["palette"]), pictures.digest(made["palette"]), "source/Resource/Wallpaper/Stripes.bmp"))
        self.assertEqual(rows["wallpaper/Stripes.jxl"]["sameAs"], "wallpaper/Copy.jxl")
        self.assertEqual(list(index["pictures"]["palettes"]), [row["picture"]["palette"]])
        self.assertFalse((root / "wallpaper/Stripes.bmp").exists())
        self.assertEqual(pictures.plain(root, row), made["palette"])
        self.assertEqual(pictures.plain(root, rows["songs/Tune.wav"]), b"RIFF not a picture")
        problems = []
        self.assertEqual((pictures.check(root, problems), problems), (2, []))
        # A picture with other pixels no longer rebuilds its bitmap; reading it needs djxl.
        other = pictures.pack([made["greys"]])[0][1]
        (root / "wallpaper/Stripes.jxl").write_bytes(other)
        pictures.forget()
        self.assertEqual(pictures.check(root, problems), 2)
        self.assertRegex(problems[0], "wallpaper/Stripes.jxl does not rebuild")
        with self.assertRaisesRegex(pictures.PictureError, "wallpaper/Stripes.jxl does not rebuild"):
            pictures.plain(root, row)
        with self.assertRaisesRegex(AcceptError, "wallpaper/Stripes.jxl: reading an edited .jxl needs libjxl's djxl"):
            accept([root / "wallpaper/Stripes.jxl"], root, log=lambda *_: None)

    def test_a_bmp_dropped_in_a_pictures_place_is_stored_as_its_jxl(self):
        from tools.petz.assets.add import add
        from tools.petz.assets.edit import AcceptError, accept
        made = samples()
        root = self.tree()
        (root / "index.json").write_text(json.dumps(EMPTY_INDEX), encoding="utf-8")
        add([("Resource/Wallpaper/Stripes.bmp", made["palette"], "port addition", None)], root, log=lambda *_: None)
        # A paint program saved the picture as a BMP beside its .jxl: other pixels, the same size, depth and palette.
        edited = bmp(30, 12, 8, lambda x, y: (x + 2 * y) % 5, SHARED, tail=b"\0\0", pad=0xFF)
        (root / "wallpaper/Stripes.bmp").write_bytes(edited)
        accepted = accept([root / "wallpaper/Stripes.bmp"], root, force=True, log=lambda *_: None)
        self.assertEqual([item["file"] for item in accepted], ["wallpaper/Stripes.jxl"])
        self.assertFalse((root / "wallpaper/Stripes.bmp").exists(), "only the .jxl and its recipe are kept")
        row = next(r for r in json.loads((root / "index.json").read_text(encoding="utf-8"))["files"] if r["tree"] == "wallpaper/Stripes.jxl")
        self.assertEqual((row["size"], row["sha256"]), (len(edited), pictures.digest(edited)))
        pictures.forget()
        self.assertEqual(pictures.plain(root, row), edited, "the stored picture rebuilds the dropped BMP exactly")
        # A BMP where the tree has no picture of that name is not taken.
        (root / "wallpaper/Other.bmp").write_bytes(made["palette"])
        with self.assertRaisesRegex(AcceptError, "no picture Other.jxl"):
            accept([root / "wallpaper/Other.bmp"], root, log=lambda *_: None)
        # Without libjxl's tools (and no test asking for the vendored encoder) nothing is stored and the BMP stays.
        os.environ.pop(pictures.VENDORED)
        pictures._PACKED.clear()  # no stream of this run to reuse
        (root / "wallpaper/Stripes.bmp").write_bytes(made["palette"])
        with self.assertRaisesRegex(AcceptError, "PETZ_JXL_TOOLS"):
            accept([root / "wallpaper/Stripes.bmp"], root, force=True, log=lambda *_: None)
        self.assertTrue((root / "wallpaper/Stripes.bmp").exists())
        self.assertEqual(pictures.plain(root, row), edited)

    def test_convert_stores_the_help_files_pictures(self):
        made = samples()
        root = self.tree()
        (root / "help").mkdir()
        (root / "help/Petz5.hlp").write_bytes(b"help file")
        row = {"tree": "help/Petz5.hlp", "install": "Petz5.hlp", "origin": "installation", "size": 9, "sha256": pictures.digest(b"help file")}
        (root / "index.json").write_text(json.dumps(EMPTY_INDEX | {"files": [row]}), encoding="utf-8")
        found = [("bm0", made["palette"]), ("bm1", made["two"])]
        with patch.object(pictures, "help_bitmaps", lambda game, index: found):  # the converter's BMPs of the help file
            self.assertEqual(pictures.convert(root, log=lambda *_: None), 2)
            self.assertEqual(pictures.convert(root, log=lambda *_: None), 0)  # held already
        index = json.loads((root / "index.json").read_text(encoding="utf-8"))
        items = index["files"][0]["pictures"]
        self.assertEqual([(i["name"], i["file"], i["size"], i["sha256"]) for i in items],
                         [(name, f"help/pictures/{name}.jxl", len(data), pictures.digest(data)) for name, data in found])
        self.assertEqual(sorted(p.relative_to(root).as_posix() for p in (root / "help/pictures").iterdir()), ["help/pictures/bm0.jxl", "help/pictures/bm1.jxl"])
        records = pictures.help_records(root)
        self.assertEqual(pictures.unpack([(path.read_bytes(), recipe) for recipe, path in (records[pictures.digest(d)] for _, d in found)]),
                         [data for _, data in found])
        problems = []
        self.assertEqual((pictures.check(root, problems), problems), (2, []))
        from tools.petz.assets.tree import indexed_files
        self.assertIn(root / "help/pictures/bm1.jxl", indexed_files(root))

    def test_the_restored_rows_keep_their_bitmaps_as_pictures(self):
        import base64
        from tools.petz.assets.add import add
        from tools.petz.assets.edit import accept
        from tools.petz.assets.tree import indexed_files
        from tools.petz.bundle_jxl import tree_pictures
        made = samples()
        dib, cotton = made["palette"][14:], made["sixteen"]  # RT_BITMAP 1050 (a packed DIB) and BMP COTTONGREY

        def row(container, kind, name, data):
            return {"container": container, "type": kind, "name": name, "language": "1033", "size": len(data),
                    "sha256": pictures.digest(data), "source": f"Petz 4 {container}",
                    "encoded": base64.b64encode(data).decode("ascii")}
        rows = [row("Dogz/Pig.dog", "6", "69", b"life stages"), row("Dogz/Pig.dog", "2", "1050", dib),
                row("Catz/Bunny.cat", "2", "1050", dib), row("Catz/Bunny.cat", "BMP", "COTTONGREY", cotton)]
        data = json.dumps({"version": 1, "rows": rows}, indent=1, sort_keys=True).encode("utf-8")  # as the importer writes it
        root = self.tree()  # a tree whose file still carries the bitmaps
        file = "breeds/bunnyz/restored-rows.json"  # a species' file (tools/petz/assets/tree.py species_path)
        self.assertTrue(pictures.restored_rows(file))
        (root / "breeds/bunnyz").mkdir(parents=True)
        (root / file).write_bytes(data)
        entry = {"tree": file, "target": "source/restored-breed-rows/bunnyz.json", "origin": "port addition",
                 "size": len(data), "sha256": pictures.digest(data)}
        (root / "index.json").write_text(json.dumps(EMPTY_INDEX | {"files": [entry]}), encoding="utf-8")
        self.assertEqual(pictures.convert(root, log=lambda *_: None), 2)
        self.assertEqual(pictures.convert(root, log=lambda *_: None), 0)  # held already
        entry = json.loads((root / "index.json").read_text(encoding="utf-8"))["files"][0]
        self.assertEqual([(i["name"], i["file"], i["size"], i["sha256"]) for i in entry["pictures"]],
                         [("1050", "breeds/bunnyz/restored-rows/1050.jxl", len(dib), pictures.digest(dib)),
                          ("COTTONGREY", "breeds/bunnyz/restored-rows/COTTONGREY.jxl", len(cotton), pictures.digest(cotton))])
        stored = (root / file).read_bytes()
        self.assertEqual(["encoded" in r for r in json.loads(stored)["rows"]], [True, False, False, False], "no bitmap stays in it")
        self.assertEqual(pictures.plain(root, entry), data)
        problems = []
        self.assertEqual((pictures.check(root, problems), problems), (2, []))
        self.assertEqual({key: value[0] for key, value in tree_pictures(root).items()},
                         {pictures.digest(dib): len(dib), pictures.digest(cotton): len(cotton)})  # the DIB as the bundle holds it
        self.assertIn(root / "breeds/bunnyz/restored-rows/1050.jxl", indexed_files(root))
        self.assertEqual(accept([root / file], root, log=lambda *_: None), [])  # unchanged
        other = self.tree()  # add (and extract) store the file the importer writes the same way
        (other / "index.json").write_text(json.dumps(EMPTY_INDEX), encoding="utf-8")
        add([("restored-breed-rows/bunnyz.json", data, "port addition", None)], other, log=lambda *_: None)
        added = json.loads((other / "index.json").read_text(encoding="utf-8"))["files"][0]
        self.assertEqual(((other / file).read_bytes(), added["pictures"]), (stored, entry["pictures"]))
        self.assertEqual(pictures.plain(other, added), data)
        (other / "breeds/bunnyz/restored-rows/COTTONGREY.jxl").write_bytes((root / "breeds/bunnyz/restored-rows/1050.jxl").read_bytes())
        pictures.forget()
        with self.assertRaisesRegex(pictures.PictureError, "restored-rows.json: a picture does not rebuild"):
            pictures.plain(other, added)

    def test_convert_stores_a_bmp_tree_as_pictures(self):
        made = samples()
        root = self.tree()
        resource = made["palette"][14:]
        doc = {"format": "petz-module-v1", "install": "Resource/Area/Test.env", "origin": "installation", "pe": {}, "entries": [
            {"type": 2, "name": 7, "language": 1033, "codepage": 0, "rva": 0, "size": len(resource),
             "sha256": pictures.digest(resource), "kind": "bitmaps", "file": "bitmaps/7.bmp", "note": {"label": "x"}},
            {"type": "FLM", "name": "S", "language": 1033, "codepage": 0, "rva": 0, "size": 1, "sha256": "",
             "kind": "filmstrips", "file": "filmstrips/S.raw", "note": {"raw": "why"}}]}
        files = {"rooms/Test/bitmaps/7.bmp": made["palette"], "rooms/Test/filmstrips/S.raw": b"x",
                 "wallpaper/A.bmp": made["tall"], "wallpaper/B.bmp": made["tall"], "wallpaper/C.bmp": b"BM kept: no bitmap"}
        for name, data in files.items():
            (root / name).parent.mkdir(parents=True, exist_ok=True)
            (root / name).write_bytes(data)
        (root / "rooms/Test/module.json").write_text(json.dumps(doc), encoding="utf-8")
        index = EMPTY_INDEX | {
            "modules": [{"tree": "rooms/Test", "install": "Resource/Area/Test.env", "origin": "installation", "size": 1, "sha256": ""}],
            "files": [{"tree": name, "origin": "installation", "size": len(files[name]), "sha256": pictures.digest(files[name])}
                      for name in ("wallpaper/A.bmp", "wallpaper/B.bmp", "wallpaper/C.bmp")],
            "assets": [{"path": name, "module": "rooms/Test", "kind": name.split("/")[2], "size": len(files[name]),
                        "sha256": pictures.digest(files[name])} for name in ("rooms/Test/bitmaps/7.bmp", "rooms/Test/filmstrips/S.raw")]}
        (root / "index.json").write_text(json.dumps(index), encoding="utf-8")
        self.assertEqual(pictures.convert(root, log=lambda *_: None), 3)
        self.assertEqual(sorted(p.relative_to(root).as_posix() for p in root.rglob("*") if p.suffix in (".bmp", ".jxl", ".raw")),
                         ["rooms/Test/bitmaps/7.jxl", "rooms/Test/filmstrips/S.raw", "wallpaper/A.jxl", "wallpaper/B.jxl", "wallpaper/C.bmp"])
        index = json.loads((root / "index.json").read_text(encoding="utf-8"))
        doc = json.loads((root / "rooms/Test/module.json").read_text(encoding="utf-8"))
        row = doc["entries"][0]
        self.assertEqual((row["file"], list(row)[-2:], row["size"]), ("bitmaps/7.jxl", ["note", "picture"], len(resource)))
        stored = (root / "rooms/Test/bitmaps/7.jxl").read_bytes()
        self.assertEqual(index["assets"][0], {"path": "rooms/Test/bitmaps/7.jxl", "module": "rooms/Test", "kind": "bitmaps",
                                              "size": len(stored), "sha256": pictures.digest(stored)})
        self.assertEqual([(r["tree"], r.get("sameAs"), "picture" in r) for r in index["files"]],
                         [("wallpaper/A.jxl", None, True), ("wallpaper/B.jxl", "wallpaper/A.jxl", True), ("wallpaper/C.bmp", None, False)])
        self.assertEqual(index["files"][0]["sha256"], pictures.digest(made["tall"]))
        self.assertEqual(len(index["pictures"]["palettes"]), 1)
        text = (root / "index.json").read_text(encoding="utf-8")
        self.assertIn('  "pictures": {\n    "format": "petz-picture-jxl-v1",\n    "palettes": {\n      "', text)
        blank = [Entry(2, 7, 1033, 0, None, "bitmaps/7.jxl", {})]
        read = pictures.bitmaps(root, "rooms/Test", doc["entries"], {"bitmaps/7.jxl": stored})
        self.assertEqual(bitmaps_kind.from_files(read, blank)[blank[0]], resource)
        self.assertEqual(pictures.plain(root, index["files"][1]), made["tall"])
        self.assertEqual(pictures.convert(root, log=lambda *_: None), 0)  # nothing left to convert


@unittest.skipUnless(NODE and TOOLS, "Set PETZ_JXL_TOOLS to the folder of libjxl's cjxl and djxl")
class ToolTests(unittest.TestCase):
    def setUp(self):
        pictures._PACKED.clear()
        pictures.forget()
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.folder = Path(self.temp.name)

    def cjxl(self, name: str, source: bytes, *options) -> bytes:
        (self.folder / name).write_bytes(source)
        subprocess.run([shutil.which("cjxl", path=TOOLS), str(self.folder / name), str(self.folder / "made.jxl"), "-d", "0",
                        "--quiet", *options], check=True, capture_output=True)
        return (self.folder / "made.jxl").read_bytes()

    def test_cjxl_packs_exactly_and_the_same_way_every_time(self):
        made = samples()
        packed = pictures.pack(list(made.values()))
        self.assertEqual(pictures.unpack([(jxl, recipe) for recipe, jxl in packed]), list(made.values()))
        self.assertIn("fixes", packed[list(made).index("green")][0])
        pictures._PACKED.clear()
        self.assertEqual(pictures.pack(list(made.values())), packed)

    def test_a_picture_saved_by_a_paint_program_is_read_exactly(self):
        made = samples()
        recipe = pictures.pack([made["palette"]])[0][0]
        width, height, rgb = pictures.colours(made["palette"])
        ppm = b"P6\n%d %d\n255\n" % (width, height) + rgb
        # Another effort, the container form, with alpha: other streams of the same pixels.
        pam = b"P7\nWIDTH %d\nHEIGHT %d\nDEPTH 4\nMAXVAL 255\nTUPLTYPE RGB_ALPHA\nENDHDR\n" % (width, height) + \
            b"".join(rgb[i:i + 3] + b"\xff" for i in range(0, len(rgb), 3))
        deep = b"P6\n%d %d\n65535\n" % (width, height) + bytes(value for sample in rgb for value in (sample, sample))
        for name, source, options in (("a.ppm", ppm, ("-e", "1")), ("b.ppm", ppm, ("--container=1",)), ("c.pam", pam, ()),
                                      ("d.ppm", deep, ())):
            self.assertEqual(pictures.decode(self.cjxl(name, source, *options)), (width, height, rgb), name)
        # Repeated colours come back as the recorded entries; the bitmap is the original but for nothing.
        self.assertEqual(pictures.edited(self.cjxl("a.ppm", ppm), recipe), made["palette"])
        # A changed pixel inside the palette, and one outside it.
        changed = bytearray(rgb)
        changed[0:3] = bytes(SHARED[4])
        edited = pictures.edited(self.cjxl("e.ppm", b"P6\n%d %d\n255\n" % (width, height) + bytes(changed)), recipe)
        self.assertEqual(pictures.colours(edited)[2], bytes(changed))
        self.assertEqual((len(edited), edited[:74]), (len(made["palette"]), made["palette"][:74]))
        changed[0:3] = bytes((1, 2, 3))
        with self.assertRaisesRegex(pictures.PictureError, "1 pixels have 1 colours that are not among the 5 colours"):
            pictures.edited(self.cjxl("f.ppm", b"P6\n%d %d\n255\n" % (width, height) + bytes(changed)), recipe)
        transparent = bytearray(pam)
        transparent[-1] = 0
        with self.assertRaisesRegex(pictures.PictureError, "transparent"):
            pictures.decode(self.cjxl("g.pam", bytes(transparent)))

    def test_accept_takes_an_edited_plain_picture_and_takes_it_back(self):
        from tools.petz.assets.add import add
        from tools.petz.assets.edit import AcceptError, accept, edits
        made = samples()
        root = Path(self.temp.name).resolve() / "assets"
        (root / "program").mkdir(parents=True)
        (root / "program" / "module.json").write_text('{"tables": []}', encoding="utf-8")
        (root / "index.json").write_text(json.dumps(EMPTY_INDEX), encoding="utf-8")
        add([("Resource/Wallpaper/Stripes.bmp", made["palette"], "port addition", None)], root, log=lambda *_: None)
        path, before = root / "wallpaper/Stripes.jxl", (root / "index.json").read_bytes()
        original = path.read_bytes()
        width, height, rgb = pictures.colours(made["palette"])
        changed = bytearray(rgb)
        changed[0:3] = bytes(SHARED[4])
        path.write_bytes(self.cjxl("edit.ppm", b"P6\n%d %d\n255\n" % (width, height) + bytes(changed), "--container=1"))
        accepted = accept([path], root, log=lambda *_: None)
        self.assertEqual([row["file"] for row in accepted], ["wallpaper/Stripes.jxl"])
        row = json.loads((root / "index.json").read_text(encoding="utf-8"))["files"][0]
        bitmap = pictures.plain(root, row)
        self.assertEqual((pictures.colours(bitmap)[2], row["sha256"], row["edited"]["originalSha256"]),
                         (bytes(changed), pictures.digest(bitmap), pictures.digest(made["palette"])))
        self.assertEqual(path.read_bytes()[:2], b"\xff\x0a")  # stored again as the tree's own stream
        self.assertEqual([edit["path"] for edit in edits(root)], ["wallpaper/Stripes.jxl"])
        # Another size is taken (and reported); a colour outside the palette is refused.
        path.write_bytes(self.cjxl("wide.ppm", b"P6\n2 1\n255\n" + bytes(SHARED[1] + SHARED[4])))
        accept([path], root, log=lambda *_: None)
        row = json.loads((root / "index.json").read_text(encoding="utf-8"))["files"][0]
        self.assertEqual((row["picture"]["width"], row["picture"]["height"], pictures.colours(pictures.plain(root, row))),
                         (2, 1, (2, 1, bytes(SHARED[1] + SHARED[4]))))
        path.write_bytes(self.cjxl("bad.ppm", b"P6\n1 1\n255\n\x09\x09\x09"))
        with self.assertRaisesRegex(AcceptError, "not among the 5 colours"):
            accept([path], root, log=lambda *_: None)
        # The original picture back, saved by another encoder: the tree is the original again.
        path.write_bytes(self.cjxl("back.ppm", b"P6\n%d %d\n255\n" % (width, height) + rgb, "-e", "3"))
        accept([path], root, log=lambda *_: None)
        self.assertEqual(((root / "index.json").read_bytes(), path.read_bytes()), (before, original))


if __name__ == "__main__":
    unittest.main()
