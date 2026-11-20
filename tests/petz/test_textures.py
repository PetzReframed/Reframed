from hashlib import sha256
import base64
import json
import os
from pathlib import Path
import struct
import tempfile
from types import SimpleNamespace
import unittest
from unittest.mock import patch
import zlib

from server.petz.assets import AssetError, Resource
from server.petz.import_assets import load_project_assets
from server.petz.textures import (
    MissingTextureError, TextureLibrary, indexed_bitmap, png_image, remap_pixels, texture_list,
)


def bitmap_fixture(height=2):
    colors = b"".join(bytes((i, i, i, 0)) for i in range(256))
    pixels = bytes((4, 5, 6, 0, 1, 2, 3, 0))
    header = struct.pack("<IiiHH6I", 40, 3, height, 1, 8, 0, 8, 0, 0, 256, 0)
    return struct.pack("<2sIHHI", b"BM", 1086, 0, 0, 1078) + header + colors + pixels


def decode_png(data):
    if data[:8] != b"\x89PNG\r\n\x1a\n":
        raise AssertionError("Not PNG")
    offset, chunks = 8, {}
    while offset < len(data):
        length = struct.unpack_from(">I", data, offset)[0]
        kind = data[offset + 4:offset + 8]
        payload = data[offset + 8:offset + 8 + length]
        crc = struct.unpack_from(">I", data, offset + 8 + length)[0]
        if zlib.crc32(kind + payload) != crc:
            raise AssertionError("PNG CRC mismatch")
        chunks[kind] = chunks.get(kind, b"") + payload
        offset += length + 12
    if offset != len(data) or chunks[b"IEND"] != b"":
        raise AssertionError("Invalid PNG ending")
    return struct.unpack(">IIBBBBB", chunks[b"IHDR"]), zlib.decompress(chunks[b"IDAT"])


class TextureDecoderTests(unittest.TestCase):
    def test_bottom_up_rows_and_padding(self):
        w, h, pixels, colors = indexed_bitmap(bitmap_fixture())
        self.assertEqual((w, h, pixels), (3, 2, bytes((1, 2, 3, 4, 5, 6))))
        self.assertEqual(colors[65], "#414141")

    def test_top_down_rows(self):
        self.assertEqual(indexed_bitmap(bitmap_fixture(-2))[2], bytes((4, 5, 6, 1, 2, 3)))

    def test_dib_resource(self):
        self.assertEqual(indexed_bitmap(bitmap_fixture()[14:]), indexed_bitmap(bitmap_fixture()))

    def test_invalid_bitmap_states(self):
        for offset, fmt, value in ((18, "<i", 0), (22, "<i", 0), (18, "<i", 1000000),
                                   (26, "<H", 2), (28, "<H", 24), (30, "<I", 1), (10, "<I", 54)):
            image = bytearray(bitmap_fixture())
            struct.pack_into(fmt, image, offset, value)
            with self.subTest(offset=offset, value=value), self.assertRaises(AssetError):
                indexed_bitmap(bytes(image))
        with self.assertRaises(AssetError):
            indexed_bitmap(bitmap_fixture()[:-2])

    def test_texture_list_modes_and_case(self):
        self.assertEqual(texture_list([r"\art\textures\hair6.BMP 1", "stripe.bmp\t65", "cotton.bmp 0"]),
                         [("HAIR6", 1), ("STRIPE", 65), ("COTTON", 0)])
        for row in ("hair.bmp", "hair.png 1", "hair.bmp -1", "hair.bmp 1 256 256", "hair.bmp 2", "hair.bmp 150"):
            with self.subTest(row=row), self.assertRaises(AssetError):
                texture_list([row])

    def test_whole_coat_remap_and_unsigned_offset(self):
        tables = bytes(range(10)) * 20
        pixels = bytes((0, 9, 10, 19, 60, 69, 149, 150, 244, 255))
        self.assertEqual(remap_pixels(pixels, 1, 65, tables),
                         bytes((50, 59, 60, 69, 60, 69, 69, 200, 38, 49)))

    def test_partial_remap_preserves_other_color_families(self):
        tables = bytes(range(10)) * 20
        pixels = bytes((0, 9, 10, 19, 60, 69, 100, 109, 149, 244, 255))
        self.assertEqual(remap_pixels(pixels, 65, 105, tables),
                         bytes((100, 109, 10, 19, 100, 109, 100, 109, 149, 244, 255)))

    def test_zero_mode_preserves_hue_but_still_uses_shade_table(self):
        tables = bytes(range(10)) * 10 + bytes((8,)) * 100
        self.assertEqual(remap_pixels(bytes((0, 10, 19, 65, 149, 244)), 0, 25, tables),
                         bytes((0, 18, 18, 68, 148, 244)))

    def test_invalid_remap_inputs(self):
        tables = bytes(range(10)) * 20
        for mode, color, lookup in ((1, 9, tables), (1, 150, tables), (1, True, tables),
                                    (1, 65.0, tables), (2, 65, tables), (1, 65, b""), (1, 65, b"\xff" * 200)):
            with self.subTest(mode=mode, color=color), self.assertRaises(AssetError):
                remap_pixels(b"\0", mode, color, lookup)

    def test_png_rgb_and_crc(self):
        result = png_image(2, 2, bytes((0, 1, 1, 0)), ["#123456", "#abcdef"])
        header, rows = decode_png(result)
        self.assertEqual(header, (2, 2, 8, 2, 0, 0, 0))
        self.assertEqual(rows, b"\0\x12\x34\x56\xab\xcd\xef\0\xab\xcd\xef\x12\x34\x56")

    def test_png_invalid_dimensions_and_palette(self):
        for w, h, pixels, colors in ((0, 1, b"", []), (1, 1, b"", ["#000000"]),
                                     (1, 1, b"\x01", ["#000000"])):
            with self.assertRaises(AssetError):
                png_image(w, h, pixels, colors)


class FakeStore:
    def __init__(self, root):
        self.root = root
        self.resource_root = root / "Resource"
        self.breeds = {"cat-test": ("cat", self.resource_root / "Catz" / "Test.cat")}
        self.rows = ["hair.bmp 1", "missing.bmp 0"]
        self.data = bitmap_fixture()

    def breed_definition(self, breed_id, *, variation_seed=None):
        return None, {"texture list": self.rows}

    def breed_palette(self, breed_id):
        return indexed_bitmap(self.data)[3]

    def model(self, breed_id, *, variation_seed=None):
        return {"breed": "Test", "baseBallCount": 2,
                "balls": [{"texture": 0, "colorIndex": 65}, {"texture": 1, "colorIndex": 9}]}

    def pe(self, path):
        resources = [Resource("BMP", "HAIR", "1033", 0, len(self.data))] if path.name == "Petz 5 Rez.dll" else []
        return SimpleNamespace(resources=resources, data=self.data)


class TextureLibraryTests(unittest.TestCase):
    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory()
        self.addCleanup(self.temporary.cleanup)
        self.root = Path(self.temporary.name).resolve()
        source = self.root / "source"
        source.mkdir()
        (source / "texture-remap.bin").write_bytes(bytes(range(10)) * 20)
        self.store = FakeStore(source)
        self.library = TextureLibrary(self.store, self.root / "textures")

    def test_persistent_roundtrip_and_repair(self):
        metadata, png = self.library.clip("cat-test", 0, 65)
        path = self.root / "textures" / metadata["assetFile"]
        stamp = path.stat().st_mtime_ns
        self.assertEqual(path.read_bytes(), png)
        fresh = TextureLibrary(self.store, self.root / "textures")
        self.assertEqual(fresh.clip("cat-test", 0, 65), (metadata, png))
        self.assertEqual(path.stat().st_mtime_ns, stamp)
        path.write_bytes(b"corrupt")
        with self.assertLogs("petz", level="WARNING"):
            fresh.clip("cat-test", 0, 65)
        self.assertEqual(path.read_bytes(), png)
        manifest = json.loads(fresh.manifest.read_text())
        self.assertEqual(manifest["entries"][metadata["assetFile"]]["pngSha256"], sha256(png).hexdigest())

    def test_missing_resource_is_reported_without_placeholder(self):
        with self.assertLogs("petz", level="WARNING"):
            metadata = self.library.describe("cat-test")
        self.assertTrue(metadata["textures"][0]["available"])
        missing = metadata["textures"][1]
        self.assertFalse(missing["available"])
        self.assertIn("MISSING", missing["error"])
        self.assertNotIn("url", missing)
        with self.assertRaises(MissingTextureError):
            self.library.clip("cat-test", 1)

    def test_invalid_index_remains_invalid_after_cache_hit(self):
        self.library.clip("cat-test", 0)
        for index in (-1, 2, 0.0, False):
            with self.subTest(index=index), self.assertRaises(AssetError):
                self.library.clip("cat-test", index)

    def test_description_includes_paint_only_coats_and_deduplicates_shared_colors(self):
        model = {**self.store.model("cat-test"),
                 "paintballs": [{"texture": 0, "colorIndex": 75}, {"texture": 0, "colorIndex": 65},
                                {"texture": 0, "colorIndex": 244}, {"texture": -1, "colorIndex": 85}]}
        with patch.object(self.store, "model", return_value=model), self.assertLogs("petz", level="WARNING"):
            description = self.library.describe("cat-test")
        swatches = description["textures"][0]["swatches"]
        self.assertEqual([swatch["color"] for swatch in swatches], [65, 75])
        self.assertTrue(all(swatch["url"] for swatch in swatches))

    def test_seeded_description_uses_selected_balls_and_paint_without_caching_them_as_defaults(self):
        self.store.rows = ["hair.bmp 1"]
        plain = {"breed": "Test", "baseBallCount": 2,
                 "balls": [{"texture": 0, "colorIndex": 65}, {"texture": -1, "colorIndex": 9}]}
        selected = {**plain, "balls": [{"texture": -1, "colorIndex": 65}, {"texture": 0, "colorIndex": 75}],
                    "paintballs": [{"texture": 0, "colorIndex": 85}]}

        def model(breed_id, *, variation_seed=None):
            return plain if variation_seed is None else selected

        with (patch.object(self.store, "model", side_effect=model),
              patch.object(self.store, "breed_definition", wraps=self.store.breed_definition) as definition):
            baseline = self.library.describe("cat-test")
            for seed in (0, 1, 0xffffffff):
                description = self.library.describe("cat-test", variation_seed=seed)
                definition.assert_any_call("cat-test", variation_seed=seed)
                self.assertEqual(description["source"]["variationSeed"], seed)
                texture = description["textures"][0]
                self.assertEqual(texture["balls"], [1])
                self.assertEqual(texture["baseBalls"], [{"id": 1, "color": 75}])
                self.assertEqual([swatch["color"] for swatch in texture["swatches"]], [75, 85])
                self.assertEqual(texture["url"], baseline["textures"][0]["url"])
                for swatch in texture["swatches"]:
                    metadata, png = self.library.clip("cat-test", 0, swatch["color"])
                    self.assertEqual(metadata, swatch)
                    self.assertEqual((self.library.root / swatch["assetFile"]).read_bytes(), png)
                self.assertEqual(description, self.library.describe("cat-test", variation_seed=seed))
            self.assertEqual(self.library.describe("cat-test"), baseline)
            self.assertNotIn("source", baseline)

    def test_seeded_description_rejects_selected_out_of_range_texture_indices(self):
        baseline = self.library.definitions("cat-test")[1]
        malformed = {**baseline, "balls": [{"texture": 2, "colorIndex": 65}]}
        with patch.object(self.store, "model", return_value=malformed):
            with self.assertRaisesRegex(AssetError, "invalid texture index"):
                self.library.describe("cat-test", variation_seed=0)

    def test_manifest_failure_is_explicit(self):
        self.library.root.mkdir()
        for text in ("[]", '{"version": true, "entries": {}}', '{"version": 1, "entries": {"bad": []}}'):
            self.library.manifest.write_text(text)
            with self.subTest(text=text), self.assertRaises(AssetError):
                TextureLibrary(self.store, self.library.root)

    def test_differing_language_resources_are_ambiguous(self):
        first, second = bitmap_fixture(), bitmap_fixture(-2)
        pe = SimpleNamespace(data=first + second, resources=[
            Resource("BMP", "HAIR", "1033", 0, len(first)),
            Resource("BMP", "HAIR", "1031", len(first), len(second)),
        ])
        with patch.object(self.store, "pe", return_value=pe):
            with self.assertRaisesRegex(AssetError, "ambiguous"):
                self.library.clip("cat-test", 0)

    def test_individual_textures_are_transient_and_use_saved_indices_and_colors(self):
        model = {"balls": [{"texture": 1, "colorIndex": 85, "visible": True}],
                 "attachments": {"balls": [{"texture": 0, "colorIndex": 65, "visible": True}]}}
        result = self.library.individual("cat-test", ["hair.bmp 1 256 256", "hair.bmp 65 256 256"], model)
        self.assertEqual([item["key"] for item in result], ["0:65", "1:85"])
        for item, mode, color in zip(result, (1, 65), (65, 85)):
            expected = self.library._render("cat-test", bitmap_fixture(), mode, color)[-1]
            self.assertEqual(base64.b64decode(item["png"]), expected)
            self.assertEqual(decode_png(expected)[0][:2], (3, 2))
        self.assertFalse(self.library.root.exists())
        self.assertEqual(self.library.entries, {})
        self.assertFalse(self.library.manifest.exists())

    def test_individual_texture_failures_are_explicit(self):
        model = {"balls": [{"texture": 0, "colorIndex": 65, "visible": True}], "attachments": {"balls": []}}
        for rows in ([], ["hair.bmp 1"], ["hair.bmp 1 128 256"], ["hair.bmp 2 256 256"],
                     ["hair.bmp " + "9" * 5000 + " 256 256"],
                     ["hair.bmp 1 256 256"] * 257, ["missing.bmp 1 256 256"]):
            with self.subTest(rows=rows[:1]), self.assertRaises(AssetError):
                self.library.individual("cat-test", rows, model)
        for index in (-2, 0.5, 1, float("inf"), float("nan")):
            model["balls"][0]["texture"] = index
            with self.subTest(index=index), self.assertRaises(AssetError):
                self.library.individual("cat-test", ["hair.bmp 1 256 256"], model)
        self.assertFalse(self.library.root.exists())

    def test_individual_indexed_sources_cover_every_color_without_duplicate_tiles(self):
        self.store.root.joinpath("texture-remap.bin").write_bytes(
            bytes((row * 7 + column * 3) % 10 for row in range(20) for column in range(10)))
        for mode in (0, 1, 65, 149):
            model = {"balls": [{"texture": 0, "colorIndex": color, "visible": True} for color in (65, 85)],
                     "attachments": {"balls": []}}
            result = self.library.individual("cat-test", [f"hair.bmp {mode} 256 256"], model)
            self.assertEqual([item["key"] for item in result], ["0:65", "0:85"])
            self.assertNotIn("source", result[1])
            source = result[0]["source"]
            self.assertEqual((source["width"], source["height"]), (3, 2))
            indices = base64.b64decode(source["indices"], validate=True)
            mappings = base64.b64decode(source["remaps"], validate=True)
            self.assertEqual(indices, indexed_bitmap(bitmap_fixture())[2])
            self.assertEqual(len(mappings), 140 * 256)
            for color in range(10, 150):
                mapping = mappings[(color - 10) * 256:(color - 9) * 256]
                self.assertEqual(mapping, remap_pixels(bytes(range(256)), mode, color, self.library.tables()))
                self.assertEqual(png_image(3, 2, indices.translate(mapping), self.store.breed_palette("cat-test")),
                                 self.library._render("cat-test", bitmap_fixture(), mode, color)[-1])
        self.assertFalse(self.library.root.exists())
        self.assertEqual(self.library.entries, {})

    def test_individual_indexed_sources_reject_oversized_native_tiles(self):
        model = {"balls": [{"texture": 0, "colorIndex": 65, "visible": True}], "attachments": {"balls": []}}
        colors = self.store.breed_palette("cat-test")
        for width, height in ((257, 1), (1, 257)):
            with patch("server.petz.textures.indexed_bitmap", return_value=(width, height, bytes(width * height), colors)):
                with self.assertRaisesRegex(AssetError, "native tile"):
                    self.library.individual("cat-test", ["hair.bmp 1 256 256"], model)
        self.assertFalse(self.library.root.exists())

    def test_individual_texture_budget_and_hidden_whisker_exclusions(self):
        balls = [{"texture": 0, "colorIndex": color, "visible": True} for color in range(10, 75)]
        model = {"balls": balls, "attachments": {"balls": []}}
        with self.assertRaisesRegex(AssetError, "64-texture"):
            self.library.individual("cat-test", ["hair.bmp 1 256 256"], model)
        for ball in balls:
            ball["whiskerTip"] = True
        self.assertEqual(self.library.individual("cat-test", ["hair.bmp 1 256 256"], model), [])
        self.assertFalse(self.library.root.exists())

    def test_individual_inherited_lines_request_whisker_endpoint_coats(self):
        balls = [{"texture": 0, "colorIndex": 65, "visible": True, "whiskerTip": True},
                 {"texture": -1, "colorIndex": 244, "visible": True}]
        line = {"start": 0, "end": 1, "textureBall": 0, "textureColorIndex": 85}
        model = {"balls": balls[:1], "lines": [], "attachments": {"balls": balls[1:], "lines": [line]}}
        rows = ["hair.bmp 1 256 256"]
        self.assertEqual([item["key"] for item in self.library.individual("cat-test", rows, model)], ["0:85"])
        line.pop("textureColorIndex")
        self.assertEqual([item["key"] for item in self.library.individual("cat-test", rows, model)], ["0:65"])
        balls[1]["visible"] = False
        self.assertEqual(self.library.individual("cat-test", rows, model), [])
        balls[1]["visible"] = True
        line["textureBall"] = 2
        with self.assertRaisesRegex(AssetError, "endpoint"):
            self.library.individual("cat-test", rows, model)
        self.assertFalse(self.library.root.exists())

    def test_individual_paint_only_coats_include_added_parents_and_saved_remaps(self):
        balls = [{"texture": -1, "colorIndex": 244, "visible": True},
                 {"texture": 0, "colorIndex": 65, "visible": True}]
        marks = [{"ball": 0, "texture": 1, "colorIndex": 85},
                 {"ball": 1, "texture": 0, "colorIndex": 75}]
        model = {"balls": balls[:1], "paintballs": marks[:1],
                 "attachments": {"balls": balls[1:], "paintballs": marks[1:]}}
        rows = ["hair.bmp 1 256 256", "hair.bmp 65 256 256"]
        result = self.library.individual("cat-test", rows, model)
        self.assertEqual([item["key"] for item in result], ["0:65", "0:75", "1:85"])
        for item, mode, color in zip(result, (1, 1, 65), (65, 75, 85)):
            expected = self.library._render("cat-test", bitmap_fixture(), mode, color)[-1]
            self.assertEqual(base64.b64decode(item["png"]), expected)
        balls[0]["visible"] = False
        balls[1]["whiskerTip"] = True
        self.assertEqual(self.library.individual("cat-test", rows, model), [])
        balls[0]["visible"] = True
        marks[0]["colorIndex"] = 244
        self.assertEqual(self.library.individual("cat-test", rows, model), [])
        marks[0]["colorIndex"] = 85
        marks[0]["texture"] = -1
        self.assertEqual(self.library.individual("cat-test", rows, model), [])
        self.assertFalse(self.library.root.exists())

    def test_individual_paint_texture_validation_and_combined_budget(self):
        mark = {"ball": 0, "texture": 0, "colorIndex": 85}
        model = {"balls": [{"texture": -1, "colorIndex": 244, "visible": True}],
                 "paintballs": [mark], "attachments": {"balls": []}}
        rows = ["hair.bmp 1 256 256"]
        for index in (-2, .5, 1, float("inf"), float("nan")):
            mark["texture"] = index
            with self.subTest(index=index), self.assertRaisesRegex(AssetError, "paintball texture"):
                self.library.individual("cat-test", rows, model)
        mark["texture"] = 0
        for parent in (-1, 1, .5):
            mark["ball"] = parent
            with self.subTest(parent=parent), self.assertRaisesRegex(AssetError, "paintball parent"):
                self.library.individual("cat-test", rows, model)
        model["balls"][0].update(texture=0, colorIndex=10)
        model["paintballs"] = [{"ball": 0, "texture": 0, "colorIndex": color} for color in range(11, 75)]
        with self.assertRaisesRegex(AssetError, "64-texture"):
            self.library.individual("cat-test", rows, model)
        model["paintballs"].pop()
        self.assertEqual(len(self.library.individual("cat-test", rows, model)), 64)
        self.assertFalse(self.library.root.exists())


@unittest.skipUnless(os.environ.get("PETZ_ASSETS_DIR"), "Set PETZ_ASSETS_DIR for imported texture tests")
class ImportedTextureTests(unittest.TestCase):
    def test_native_table_vectors(self):
        root = Path(os.environ["PETZ_ASSETS_DIR"]).resolve()
        library = TextureLibrary(load_project_assets(root), root / "textures")
        tables = library.tables()
        self.assertEqual(list(tables[:10]), [0, 1, 1, 2, 2, 3, 3, 4, 4, 5])
        self.assertEqual(list(tables[150:160]), [5, 6, 6, 7, 7, 8, 8, 8, 9, 9])
        self.assertEqual(list(remap_pixels(bytes((60, 65, 69, 100, 109)), 65, 105, tables)),
                         [105, 108, 109, 105, 109])
        self.assertEqual(list(remap_pixels(bytes((10, 15, 19, 60, 69)), 1, 65, tables)),
                         [61, 65, 69, 61, 69])

    def test_saved_pngs_match_manifest_and_source_pixels(self):
        root = Path(os.environ["PETZ_ASSETS_DIR"]).resolve()
        store = load_project_assets(root)
        library = TextureLibrary(store, root / "textures")
        count = 0
        for breed_id in store.breeds:
            description = library.describe(breed_id)
            for texture in description["textures"]:
                if not texture["available"]:
                    self.assertEqual((description["breed"], texture["name"]), ("Bunny", "COTTONGREY"))
                    continue
                _, _, _, original = library.resource(breed_id, texture["index"])
                w, h, pixels, palette = indexed_bitmap(original)
                for metadata in [texture, *texture["swatches"]]:
                    count += 1
                    path = root / "textures" / metadata["assetFile"]
                    data = path.read_bytes()
                    header, rows = decode_png(data)
                    self.assertEqual(header, (w, h, 8, 2, 0, 0, 0))
                    expected_pixels = pixels
                    colors = palette
                    if metadata["color"] is not None:
                        expected_pixels = remap_pixels(pixels, texture["mode"], metadata["color"], library.tables())
                        colors = store.breed_palette(breed_id)
                    expected = b"".join(b"\0" + b"".join(bytes.fromhex(colors[value][1:])
                                                        for value in expected_pixels[y * w:(y + 1) * w]) for y in range(h))
                    self.assertEqual(rows, expected)
                    self.assertEqual(sha256(data).hexdigest(), library.entries[metadata["assetFile"]]["pngSha256"])
        self.assertEqual(count, 285)


if __name__ == "__main__":
    unittest.main()
