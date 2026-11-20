from hashlib import sha256
import os
from pathlib import Path
import struct
from types import SimpleNamespace
import unittest
from unittest.mock import Mock
import zlib

from server.petz.assets import AssetError, AssetStore, PeFile, Resource, decode_foot_sprite, palette
from server.petz.ui_assets import ToolboxAssets, decode_ui_sprite, sprite_png


def sprite_fixture(sequences=None):
    sequences = sequences or [("SizeBA", [(-2, 3, 3, 2, b"\x81\x02\x00\x07\x81\x02\x09\x0a")])]
    bodies, offsets = bytearray(), []
    for name, frames in sequences:
        offsets.append(len(bodies))
        records, payload, raw_offset = bytearray(), bytearray(), 0
        for left, top, width, height, runs in frames:
            records += struct.pack("<hhhhHHIII", left, top, 0, 0, height, width, len(payload), raw_offset, 1)
            payload += struct.pack("<I", len(runs) + 4) + runs
            raw_offset += width * height
        bodies += bytes([len(name)]) + name.encode("ascii") + b"\0" + struct.pack("<II", 8, len(frames))
        bodies += records + struct.pack("<I", len(payload)) + payload
    return bytearray(struct.pack(f"<{len(offsets) + 1}I", len(offsets), *offsets) + bodies)


def png_pixels(data):
    if data[:8] != b"\x89PNG\r\n\x1a\n":
        raise AssertionError("Not PNG")
    offset, chunks = 8, {}
    while offset < len(data):
        length = struct.unpack_from(">I", data, offset)[0]
        kind, payload = data[offset + 4:offset + 8], data[offset + 8:offset + 8 + length]
        if struct.unpack_from(">I", data, offset + 8 + length)[0] != zlib.crc32(kind + payload):
            raise AssertionError("PNG CRC mismatch")
        chunks[kind] = chunks.get(kind, b"") + payload
        offset += length + 12
    if offset != len(data) or chunks[b"IEND"] != b"":
        raise AssertionError("Invalid PNG ending")
    return struct.unpack(">IIBBBBB", chunks[b"IHDR"]), zlib.decompress(chunks[b"IDAT"])


class UiSpriteTests(unittest.TestCase):
    def test_mask_is_independent_of_palette_zero_and_rows_are_top_down(self):
        self.assertEqual(decode_ui_sprite(sprite_fixture()), {"SizeBA": [
            {"left": -2, "top": 3, "width": 3, "height": 2, "indices": [None, 0, 7, None, 9, 10]}]})

    def test_multiple_sequences_frames_offsets_and_128_pixel_runs(self):
        data = sprite_fixture([
            ("SizeBA", [(21, 12, 128, 2, b"\0" + bytes(range(128)) + b"\x80")]),
            ("DoorA", [(30, 124, 1, 1, b"\x01\xff"), (31, 123, 1, 1, b"\x81")]),
        ])
        result = decode_ui_sprite(data)
        self.assertEqual(result["SizeBA"][0]["indices"], list(range(128)) + [None] * 128)
        self.assertEqual(result["DoorA"][0]["indices"], [255])
        self.assertEqual(result["DoorA"][1]["indices"], [None])
        self.assertEqual((result["DoorA"][1]["left"], result["DoorA"][1]["top"]), (31, 123))

    def test_existing_foot_decoder_agrees_on_shared_encoding(self):
        data = sprite_fixture([("FootA", [(1, 2, 3, 2, b"\x81\x02\x00\x07\x81\x02\x09\x0a")])])
        self.assertEqual(decode_ui_sprite(data)["FootA"], decode_foot_sprite(data)["frames"])

    def test_every_truncation_and_trailing_byte_is_rejected(self):
        data = sprite_fixture()
        for end in range(len(data)):
            with self.subTest(end=end), self.assertRaises(AssetError):
                decode_ui_sprite(data[:end])
        with self.assertRaises(AssetError):
            decode_ui_sprite(data + b"\0")

    def test_invalid_headers_frame_metadata_offsets_and_pixel_budget(self):
        for offset, fmt, value in [
            (0, "<I", 0), (0, "<I", 65), (4, "<I", 1), (8, "<B", 0),
            (15, "<B", 1), (16, "<I", 0), (20, "<I", 0), (20, "<I", 257),
            (28, "<h", 1), (30, "<h", 1), (32, "<H", 0), (34, "<H", 0),
            (36, "<I", 1), (40, "<I", 1), (44, "<I", 2), (52, "<I", 3),
        ]:
            data = sprite_fixture()
            struct.pack_into(fmt, data, offset, value)
            with self.subTest(offset=offset), self.assertRaises(AssetError):
                decode_ui_sprite(data)
        data = sprite_fixture()
        struct.pack_into("<HH", data, 32, 65535, 65535)
        with self.assertRaisesRegex(AssetError, "pixel limit"):
            decode_ui_sprite(data)

    def test_invalid_runs_cannot_cross_rows_underfill_or_truncate_literals(self):
        for runs in (b"\x84\x82", b"\x83", b"\x83\x83\x81", b"\x03\x01", b"\0"):
            with self.subTest(runs=runs), self.assertRaises(AssetError):
                decode_ui_sprite(sprite_fixture([("SizeBA", [(0, 0, 3, 2, runs)])]))

    def test_duplicate_names_and_unordered_sequence_offsets_are_rejected(self):
        data = sprite_fixture([("A", [(0, 0, 1, 1, b"\x81")]), ("A", [(0, 0, 1, 1, b"\x81")])])
        with self.assertRaisesRegex(AssetError, "Duplicate"):
            decode_ui_sprite(data)
        struct.pack_into("<I", data, 8, 0)
        with self.assertRaisesRegex(AssetError, "offsets"):
            decode_ui_sprite(data)

    def test_png_keeps_mask_alpha_and_opaque_zero_with_verified_crc(self):
        frame = {"width": 2, "height": 2, "indices": [None, 0, 1, None]}
        header, rows = png_pixels(sprite_png(frame, ["#123456", "#abcdef"]))
        self.assertEqual(header, (2, 2, 8, 6, 0, 0, 0))
        self.assertEqual(rows, b"\0\0\0\0\0\x12\x34\x56\xff\0\xab\xcd\xef\xff\0\0\0\0")

    def test_invalid_png_dimensions_and_palette_indices_are_rejected(self):
        for frame in ({"width": 0, "height": 1, "indices": []},
                      {"width": 1, "height": 1, "indices": []},
                      {"width": 1, "height": 1, "indices": [-1]},
                      {"width": 1, "height": 1, "indices": [1]}):
            with self.subTest(frame=frame), self.assertRaises(AssetError):
                sprite_png(frame, ["#123456"])


class ToolboxAccessorTests(unittest.TestCase):
    def setUp(self):
        sprite = bytes(sprite_fixture())
        dib = struct.pack("<IiiHH6I", 40, 1, 1, 1, 8, 0, 4, 0, 0, 255, 0)
        dib += b"".join(bytes((i, i, i, 0)) for i in range(255)) + b"\0" * 4
        pe = SimpleNamespace(data=sprite + dib, resources=[
            Resource("SPR", "CASE", "1033", 0, len(sprite)),
            Resource("SPR", "CASEDOOR", "1033", 0, len(sprite)),
            Resource("BMP", "PETZCORNER", "1033", len(sprite), len(dib)),
        ])
        self.store = SimpleNamespace(resource_root=Path("source") / "Resource", pe=Mock(return_value=pe))
        self.ui = ToolboxAssets(self.store)

    def test_manifest_records_exact_provenance_and_excludes_pixel_payloads(self):
        manifest = self.ui.manifest()
        self.assertEqual(manifest["source"], "Resource\\Petz 5 Rez.dll")
        self.assertEqual(manifest["palette"]["name"], "PETZCORNER")
        resource = manifest["resources"][0]
        self.assertEqual((resource["type"], resource["name"], resource["language"]), ("SPR", "CASE", "1033"))
        self.assertEqual(resource["sequences"], [{"name": "SizeBA", "frames": [
            {"left": -2, "top": 3, "width": 3, "height": 2}]}])
        self.assertEqual(png_pixels(self.ui.image("CASE", "SizeBA"))[0], (3, 2, 8, 6, 0, 0, 0))
        self.store.pe.assert_called_with(Path("source") / "Resource" / "Petz 5 Rez.dll")

    def test_allowlist_and_frame_validation(self):
        self.ui.image("CASE", "SizeBA", 0)
        for resource, sequence, frame in [
            ("../CASE", "SizeBA", 0), ("CASE", "missing", 0), ("CASE", "SizeBA", -1),
            ("CASE", "SizeBA", 1), ("CASE", "SizeBA", True), ("CASE", "SizeBA", False),
            ("CASE", "SizeBA", 0.0),
        ]:
            with self.subTest(resource=resource, frame=frame), self.assertRaises(AssetError):
                self.ui.image(resource, sequence, frame)

    def test_language_is_selected_explicitly_not_first_matching_name(self):
        pe = self.store.pe.return_value
        pe.resources.insert(0, Resource("SPR", "CASE", "1041", 0, 1))
        self.assertTrue(self.ui.image("CASE", "SizeBA").startswith(b"\x89PNG"))
        pe.resources = [r for r in pe.resources if r.language != "1033"]
        with self.assertRaisesRegex(AssetError, "Missing"):
            ToolboxAssets(self.store).image("CASE", "SizeBA")


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original UI evidence tests")
class OriginalToolboxEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.store = AssetStore(Path(os.environ["PETZ_GAME_DIR"]))
        cls.ui = ToolboxAssets(cls.store)

    def test_original_resource_hashes_and_shared_executable_palette(self):
        manifest = self.ui.manifest()
        self.assertEqual({r["name"]: r["sha256"] for r in manifest["resources"]}, {
            "CASE": "66ebac3bc939c5b834c8fbf2c15558f1a2faf449b4507b0978f17cde4f4c6d8c",
            "CASEDOOR": "848727597c97317ad2e688b16ac97691af179e3eb3f0836d0c9ac1d144f68335",
        })
        self.assertEqual(manifest["palette"]["sha256"],
                         "8f55ee1e3c8e49477acd44c0b79d1d9d748e733f6ada922f7f6ad6feba6182c5")
        original = PeFile(self.store.root / "Petz 5.exe")
        self.assertEqual(self.ui._colors(), palette(original.get("BMP", "PALETTE"))[:255])
        self.assertEqual(len(self.ui._colors()), 255)
        self.assertEqual(palette(original.get("BMP", "PALETTE"))[255], "#000000")
        with self.assertRaisesRegex(AssetError, "exceeds its palette"):
            sprite_png({"width": 1, "height": 1, "indices": [255]}, self.ui._colors())

    def test_yellow_suitcase_red_door_dimensions_mask_and_index_hashes(self):
        for sequence, dimensions, transparent, digest in [
            ("SizeBA", (21, 12, 256, 222), 4338,
             "d966359dad27d9c77bbdcd6c9f5b688ec60157b873ef0920107603c71bae457a"),
            ("DoorA", (30, 124, 85, 98), 2283,
             "7f3c8bfc174468851bc61edd55bd9f56140726cdea086c328d890caf37705ed2"),
        ]:
            with self.subTest(sequence=sequence):
                frame = self.ui._decoded("CASE")[sequence][0]
                self.assertEqual(tuple(frame[key] for key in ("left", "top", "width", "height")), dimensions)
                self.assertEqual(sum(value is None for value in frame["indices"]), transparent)
                self.assertEqual(sha256(bytes(255 if x is None else x for x in frame["indices"])).hexdigest(), digest)
                header, rows = png_pixels(self.ui.image("CASE", sequence))
                self.assertEqual(header, (*dimensions[2:], 8, 6, 0, 0, 0))
                alpha = b"".join(rows[y * (header[0] * 4 + 1) + 4:(y + 1) * (header[0] * 4 + 1):4]
                                 for y in range(header[1]))
                self.assertEqual(alpha.count(0), transparent)
                self.assertEqual(set(alpha), {0, 255})

    def test_all_94_original_frames_decode_and_render_without_palette_guessing(self):
        count = 0
        for resource in self.ui.manifest()["resources"]:
            for sequence, frames in self.ui._decoded(resource["name"]).items():
                for index, frame in enumerate(frames):
                    count += 1
                    self.assertLessEqual(max(x for x in frame["indices"] if x is not None), 251)
                    header, rows = png_pixels(self.ui.image(resource["name"], sequence, index))
                    self.assertEqual(header[:2], (frame["width"], frame["height"]))
                    self.assertEqual(len(rows), frame["height"] * (1 + frame["width"] * 4))
        self.assertEqual(count, 94)


if __name__ == "__main__":
    unittest.main()
