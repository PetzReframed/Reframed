from pathlib import Path
import os
import struct
import tempfile
import unittest

from petz.assets import (
    AssetError, AssetStore, PeFile, animation_directory, animation_frames,
    bitmap, breed_geometry, lnz_sections, numbers, palette, unpack,
)


def synthetic_pe() -> bytearray:
    data = bytearray(1024)
    data[:2] = b"MZ"
    struct.pack_into("<I", data, 60, 128)
    data[128:132] = b"PE\0\0"
    struct.pack_into("<HH", data, 132, 0x14C, 1)
    struct.pack_into("<H", data, 148, 224)
    struct.pack_into("<H", data, 152, 0x10B)
    struct.pack_into("<I", data, 244, 16)
    struct.pack_into("<II", data, 264, 4096, 256)
    struct.pack_into("<IIII", data, 384, 512, 4096, 512, 512)
    for directory, name, target in ((0, 10, 0x80000020), (32, 20, 0x80000040), (64, 1033, 96)):
        struct.pack_into("<HH", data, 512 + directory + 12, 0, 1)
        struct.pack_into("<II", data, 512 + directory + 16, name, target)
    struct.pack_into("<IIII", data, 608, 4096 + 128, 4, 0, 0)
    data[640:644] = b"test"
    return data


class PeTests(unittest.TestCase):
    def parse(self, data: bytes) -> PeFile:
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "fixture.dll"
            path.write_bytes(data)
            return PeFile(path)

    def test_resource_payload(self):
        pe = self.parse(synthetic_pe())
        self.assertEqual(pe.get("10", "20"), b"test")
        self.assertEqual(pe.resources[0].language, "1033")

    def test_named_resource(self):
        data = synthetic_pe()
        struct.pack_into("<I", data, 528, 0x800000A0)
        struct.pack_into("<H", data, 672, 3)
        data[674:680] = "LNZ".encode("utf-16-le")
        self.assertEqual(self.parse(data).get("LNZ", "20"), b"test")

    def test_missing_resource(self):
        with self.assertRaisesRegex(AssetError, "Missing resource"):
            self.parse(synthetic_pe()).get("BMP", "absent")

    def test_truncated_file(self):
        with self.assertRaises(AssetError):
            self.parse(synthetic_pe()[:520])

    def test_bad_signature(self):
        with self.assertRaises(AssetError):
            self.parse(b"no")

    def test_resource_cycle(self):
        data = synthetic_pe()
        struct.pack_into("<I", data, 532, 0x80000000)
        with self.assertRaisesRegex(AssetError, "depth"):
            self.parse(data)

    def test_resource_directory_bounds(self):
        data = synthetic_pe()
        struct.pack_into("<I", data, 532, 0x80000100)
        with self.assertRaisesRegex(AssetError, "bounds"):
            self.parse(data)

    def test_payload_bounds(self):
        data = synthetic_pe()
        struct.pack_into("<I", data, 612, 1024)
        with self.assertRaisesRegex(AssetError, "not backed"):
            self.parse(data)

    def test_x64_rejected(self):
        data = synthetic_pe()
        struct.pack_into("<H", data, 132, 0x8664)
        with self.assertRaisesRegex(AssetError, "PE32"):
            self.parse(data)


class FormatTests(unittest.TestCase):
    def test_lnz_comments_and_variants(self):
        sections = lnz_sections(b"; comment\n[Move]; explanation\n1, 2, 3, 4\n#2\n9, 9\n#1\n8, 8\n##\n2, 3, 4, 5\n[Breed Name]\nExample\n")
        self.assertEqual(sections["move"], ["1, 2, 3, 4", "2, 3, 4, 5"])
        self.assertEqual(sections["breed name"], ["Example"])

    def test_numeric_prefix_does_not_read_ball_name(self):
        self.assertEqual(numbers("35, 244, -4, 1 eBall_tail2"), [35, 244, -4, 1])
        self.assertEqual(numbers("not a numeric row"), [])

    def test_invalid_lnz_encoding(self):
        with self.assertRaisesRegex(AssetError, "Windows-1252"):
            lnz_sections(b"[Breed Name]\n\x81")

    def test_unpack_rejects_negative_offsets(self):
        with self.assertRaises(AssetError):
            unpack(b"1234", "<I", -1)

    def test_bhd_and_bdt(self):
        bhd = bytearray(52)
        struct.pack_into("<4H", bhd, 0, 44, 0, 15, 1)
        struct.pack_into("<3H", bhd, 38, 30, 1, 2)
        struct.pack_into("<2I", bhd, 44, 84, 108)
        sizes, animations = animation_directory(bhd)
        self.assertEqual(sizes, [30])
        self.assertEqual(animations, [[84, 108]])
        bdt = bytearray(132)
        struct.pack_into("<IH", bdt, 0, 132, 15)
        struct.pack_into("<3h2H", bdt, 98, -10, -20, 30, 0, 0)
        struct.pack_into("<3h2H", bdt, 122, 1, 2, 3, 0, 0)
        self.assertEqual(animation_frames(bdt, animations[0], 1), [[[-10, -20, 30]], [[1, 2, 3]]])

    def test_unsupported_animation_version(self):
        with self.assertRaises(AssetError):
            animation_directory(bytes(100))

    def test_truncated_animation(self):
        bdt = struct.pack("<IH", 6, 15)
        with self.assertRaises(AssetError):
            animation_frames(bdt, [84], 67)

    def test_dib_bitmap_and_palette(self):
        dib = bytearray(48)
        struct.pack_into("<IiiHH", dib, 0, 40, 1, 1, 1, 8)
        struct.pack_into("<I", dib, 32, 1)
        dib[40:44] = bytes([10, 20, 30, 0])
        bmp = bitmap(dib)
        self.assertEqual(bmp[:2], b"BM")
        self.assertEqual(unpack(bmp, "<I", 10)[0], 58)
        self.assertEqual(palette(bmp), ["#1e140a"])

    def test_unsupported_dib(self):
        with self.assertRaises(AssetError):
            bitmap(struct.pack("<I", 12))

    def test_missing_installation(self):
        with tempfile.TemporaryDirectory() as directory:
            with self.assertRaisesRegex(AssetError, "No installed"):
                AssetStore(Path(directory))


class GeometryTests(unittest.TestCase):
    def setUp(self):
        self.sections = {
            "ballz info": ["0 -1 -1 0 -1 0 0 -1", "1 -1 -1 0 -1 0 0 -1"],
            "add ball": ["0 5 -10 15 1 -1 -1 0 -1 -1 8 0 0 -1"],
            "linez": ["0 2 0 -1 -1 1 50 100"],
        }
        self.frames = [[[10, 20, 30], [40, 50, 60]], [[11, 22, 33], [44, 55, 66]]]

    def geometry(self):
        return breed_geometry(self.sections, [20, 30], self.frames, ["#111111", "#eeeeee"])

    def test_added_ball_preserves_ids_and_follows_frames(self):
        model = self.geometry()
        self.assertEqual(model["baseBallCount"], 2)
        self.assertEqual(len(model["balls"]), 3)
        self.assertEqual(model["frames"][0][2], [15, 10, 45])
        self.assertEqual(model["frames"][1][2], [16, 12, 48])
        self.assertEqual(model["balls"][2]["radius"], 4)
        self.assertEqual(len(self.frames[0]), 2)

    def test_hidden_parent_still_drives_children(self):
        self.sections["omissions"] = ["0 hidden parent"]
        self.assertFalse(self.geometry()["balls"][0]["visible"])
        self.assertTrue(self.geometry()["balls"][2]["visible"])
        self.assertEqual(self.geometry()["frames"][0][2], [15, 10, 45])

    def test_hidden_added_ball_does_not_renumber_later_ball(self):
        self.sections["add ball"].append("2 1 2 3 0 -1 -1 0 -1 -1 4 0 0")
        self.sections["omissions"] = ["2"]
        model = self.geometry()
        self.assertEqual(len(model["balls"]), 4)
        self.assertFalse(model["balls"][2]["visible"])
        self.assertTrue(model["balls"][3]["visible"])
        self.assertEqual(model["frames"][0][3], [16, 12, 48])
        self.assertEqual(model["balls"][3]["texture"], -1)

    def test_moves_apply_before_attachments(self):
        self.sections["move"] = ["0 1 2 3"]
        self.assertEqual(self.geometry()["frames"][0][2], [16, 12, 48])

    def test_add_group_is_not_shown(self):
        self.sections["add ball"] = ["0 0 0 0 1 -1 -1 0 -1 -1 8 0 1"]
        self.assertFalse(self.geometry()["balls"][2]["visible"])

    def test_reference_size_offset(self):
        self.sections["add ball"] = ["0 0 0 0 1 -1 -1 0 -1 -1 -2 0 0 -1 1"]
        self.assertEqual(self.geometry()["balls"][2]["radius"], 14)

    def test_negative_size_marker_is_preserved_without_visible_sphere(self):
        self.sections["add ball"] = ["0 0 0 0 1 -1 -1 0 -1 -1 -1 0 0"]
        ball = self.geometry()["balls"][2]
        self.assertEqual(ball["sizeValue"], -1)
        self.assertEqual(ball["radius"], 0)

    def test_line_style_and_added_endpoint(self):
        line = self.geometry()["lines"][0]
        self.assertEqual((line["start"], line["end"]), (0, 2))
        self.assertEqual((line["startWidth"], line["endWidth"]), (.5, 1))
        self.assertEqual(line["color"], "#111111")
        self.assertIsNone(line["leftColor"])
        self.assertEqual(line["rightColor"], "#eeeeee")

    def test_explicit_line_color_and_extra_fields_preserved(self):
        self.sections["linez"] = ["0 2 0 1 -1 -1 0 100 75 12"]
        line = self.geometry()["lines"][0]
        self.assertEqual(line["color"], "#eeeeee")
        self.assertEqual(line["extra"], [75, 12])
        self.assertEqual(line["startWidth"], 0)

    def test_invalid_references_report_errors(self):
        for section, row in [
            ("add ball", "2 0 0 0 1 -1 -1 0 -1 -1 8 0 0"),
            ("omissions", "99"),
            ("linez", "0 3 0 -1 -1 -1 100 100"),
            ("linez", "0.5 2 0 -1 -1 -1 100 100"),
            ("move", "2 0 0 0"),
        ]:
            with self.subTest(section=section, row=row):
                old = self.sections.get(section)
                self.sections[section] = [row]
                with self.assertRaises(AssetError):
                    self.geometry()
                if old is None:
                    del self.sections[section]
                else:
                    self.sections[section] = old

    def test_negative_line_width_rejected(self):
        self.sections["linez"] = ["0 2 0 -1 -1 -1 -5 100"]
        with self.assertRaises(AssetError):
            self.geometry()

    def test_truncated_addball_rejected(self):
        self.sections["add ball"] = ["0 1 2 3"]
        with self.assertRaises(AssetError):
            self.geometry()


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for local-asset integration tests")
class InstalledAssetTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.store = AssetStore(Path(os.environ["PETZ_GAME_DIR"]))

    def test_all_breeds(self):
        self.assertGreater(len(self.store.breeds), 0)
        for key, (_, path) in self.store.breeds.items():
            with self.subTest(breed=path.name):
                model = self.store.model(key)
                self.assertEqual(model["baseBallCount"], 67)
                self.assertGreater(len(model["balls"]), 67)
                self.assertGreater(len(model["frames"]), 0)
                self.assertTrue(all(len(frame) == len(model["balls"]) for frame in model["frames"]))
                self.assertTrue(all(len(ball) == 3 for frame in model["frames"] for ball in frame))
                self.assertTrue(all(ball["radius"] >= 0 for ball in model["balls"]))
                self.assertTrue(all(0 <= line["start"] < len(model["balls"]) and
                                    0 <= line["end"] < len(model["balls"]) for line in model["lines"]))
                self.assertTrue(all(not model["balls"][i]["visible"] for i in range(67, 77)))
                self.assertEqual(self.store.model(key, model["animationCount"] - 1)["animation"],
                                 model["animationCount"] - 1)

    def test_shorthair_geometry_counts_match_source(self):
        key = next(key for key, (_, path) in self.store.breeds.items() if path.name == "B+W Shorthair.cat")
        model = self.store.model(key)
        self.assertEqual(len(model["balls"]), 92)
        self.assertEqual(len(model["lines"]), 54)
        self.assertEqual(model["balls"][80]["parent"], 8)
        self.assertTrue(any(line["start"] == 80 and line["end"] == 9 for line in model["lines"]))

    def test_all_scenes(self):
        for key, path in self.store.scenes.items():
            with self.subTest(scene=path.name):
                image = self.store.scene(key)
                self.assertEqual(image[:2], b"BM")
                self.assertEqual(unpack(image, "<ii", 18), (1024, 768))
                self.assertEqual(unpack(image, "<I", 2)[0], len(image))

    def test_invalid_animation(self):
        with self.assertRaises(AssetError):
            self.store.model(next(iter(self.store.breeds)), 10000)

    def test_all_original_animation_frames(self):
        for species, filename in (("CAT", "Catz 5 Rez.dll"), ("DOG", "Dogz 5 Rez.dll")):
            pe = self.store.pe(self.store.resource_root / filename)
            sizes, animations = animation_directory(pe.get("BHD", species))
            for index, offsets in enumerate(animations):
                with self.subTest(species=species, animation=index):
                    frames = animation_frames(pe.get("BDT", f"{species}{index}"), offsets, len(sizes))
                    self.assertEqual(len(frames), len(offsets))
                    self.assertTrue(all(len(frame) == len(sizes) for frame in frames))

    def test_stable_ids(self):
        for key, (_, path) in self.store.breeds.items():
            self.assertEqual(len(key.split("-")[1]), 16)
            self.assertNotIn(path.name, key)


if __name__ == "__main__":
    unittest.main()
