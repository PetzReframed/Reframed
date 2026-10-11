from pathlib import Path, PureWindowsPath
import os
import struct
import tempfile
import unittest
from unittest.mock import patch

from petz.assets import (
    AssetError, AssetStore, PeFile, Resource, animation_directory, animation_frames, animation_size_changes,
    bitmap, breed_geometry, default_glue_ball, default_scale_specs, draw_small_balls, ear_extension_specs, extension_specs, feet_specs,
    frame_alignment, head_specs, leg_extension_specs,
    lnz_sections, move_specs, numbers, palette, project_ball_specs, size_override_specs, thin_fat_specs, unpack,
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


class AgeScaleTests(unittest.TestCase):
    def metadata(self, sections, juvenile):
        store = object.__new__(AssetStore)
        store.breeds = {"test": ("cat", Path("Fixture.cat"))}
        resource = Resource("LNZ", "TA", "0", 0, 0)
        with (patch.object(store, "breed_definition", return_value=(resource, sections)),
              patch.object(store, "pe") as pe):
            pe.return_value.get.return_value = juvenile
            result = store.age_scales("test")
            pe.return_value.get.assert_called_once_with("LNZ", "TAKIT")
            return result

    def test_explicit_juvenile_scales(self):
        result = self.metadata({"little one": ["takit.lnz"], "default scales": ["110", "110"]},
                               b"[Default Linez File]\n\\ptzfiles\\cat\\ta\\ta.lnz\n[Default Scales]\n87\n96\n")
        self.assertEqual(result["adult"], {"points": 110, "balls": 110})
        self.assertEqual(result["juvenile"], {"points": 87, "balls": 96})
        self.assertEqual(result["source"]["juvenile"], "TAKIT")
        self.assertEqual(result["scope"], "scales-only")

    def test_missing_and_empty_scalar_overrides_retain_adult(self):
        for tail in (b"", b"[Default Scales]\n"):
            result = self.metadata({"little one": ["TAKIT.LNZ"], "default scales": ["110", "114"]},
                                   b"[Default Linez File]\nta.lnz\n" + tail)
            self.assertEqual(result["juvenile"], result["adult"])
        result = self.metadata({"little one": ["takit.lnz"]}, b"[Default Linez File]\nta.lnz\n")
        self.assertEqual(result["juvenile"], {"points": 100, "balls": 130})

    def test_virtual_little_one_path_stays_inside_breed_container(self):
        result = self.metadata({"little one": ["\\ptzfiles\\cat\\ta\\takit.lnz"]},
                               b"[Default Linez File]\n\\ptzfiles\\cat\\ta\\ta.lnz\n")
        self.assertEqual(result["source"]["juvenile"], "TAKIT")
        self.assertEqual(result["source"]["container"], "Fixture.cat")

    def test_invalid_juvenile_names_and_inheritance(self):
        for names in ([], ["takit.lnz", "other.lnz"], ["..\\takit.lnz"], ["takit.cat"]):
            with self.subTest(names=names), self.assertRaises(AssetError):
                self.metadata({"little one": names}, b"")
        for juvenile in (b"", b"[Default Linez File]\nother.lnz\n",
                         b"[Default Linez File]\nta.cat\n", b"[Default Linez File]\nta.lnz\nother.lnz\n"):
            with self.subTest(juvenile=juvenile), self.assertRaises(AssetError):
                self.metadata({"little one": ["takit.lnz"]}, juvenile)

    def test_invalid_juvenile_scales(self):
        for scales in (b"87\n", b"87\n1.5\n", b"87\n2147483648\n"):
            with self.subTest(scales=scales), self.assertRaises(AssetError):
                self.metadata({"little one": ["takit.lnz"]},
                              b"[Default Linez File]\nta.lnz\n[Default Scales]\n" + scales)


class ThinFatTests(unittest.TestCase):
    def test_defaults(self):
        self.assertEqual(thin_fat_specs({}, 67), [])
        self.assertEqual(thin_fat_specs({"thin/fat": []}, 67), [])

    def test_base_added_and_duplicate_rows(self):
        sections = lnz_sections(b"[Thin/Fat]\n0,-15,18\n80,0,25\n0,-2,3\n")
        self.assertEqual(thin_fat_specs(sections, 90), [
            {"ball": 0, "thin": -15, "fat": 18}, {"ball": 80, "thin": 0, "fat": 25},
            {"ball": 0, "thin": -2, "fat": 3}])
        self.assertEqual(thin_fat_specs({"thin/fat": ["0,-2147483648,2147483647"]}, 1)[0]["thin"], -(1 << 31))

    def test_invalid_rows(self):
        for row in ("0,1", "0,1,2,3", "-1,0,1", "67,0,1", "0.5,0,1",
                    "0,1.5,2", "0,2147483648,0", "0,0,-2147483649", "text"):
            with self.subTest(row=row), self.assertRaises(AssetError):
                thin_fat_specs({"thin/fat": [row]}, 67)
        for count in (0, 513, True):
            with self.assertRaises(AssetError):
                thin_fat_specs({}, count)
        with self.assertRaises(AssetError):
            thin_fat_specs({"thin/fat": ["0,0,0"] * 513}, 67)


class SizeOverrideTests(unittest.TestCase):
    def test_defaults_and_signed_ordered_rows(self):
        for sections in ({}, {"ball size override": []}):
            self.assertEqual(size_override_specs(sections, 67), [])
        sections = lnz_sections(b"[Ball Size Override]\n0,-1\n80,28\n0,0\n1,-2147483648\n2,2147483647\n")
        self.assertEqual(size_override_specs(sections, 90), [
            {"ball": 0, "size": -1}, {"ball": 80, "size": 28}, {"ball": 0, "size": 0},
            {"ball": 1, "size": -(1 << 31)}, {"ball": 2, "size": (1 << 31) - 1}])

    def test_invalid_rows_and_bounds(self):
        for row in ("0", "0,1,2", "-1,0", "67,0", "0.5,0", "0,1.5",
                    "0,2147483648", "0,-2147483649", "0,nan", "text"):
            with self.subTest(row=row), self.assertRaises(AssetError):
                size_override_specs({"ball size override": [row]}, 67)
        for count in (0, 513, True):
            with self.assertRaises(AssetError):
                size_override_specs({}, count)
        with self.assertRaises(AssetError):
            size_override_specs({"ball size override": ["0,0"] * 513}, 67)

    def test_overrides_replace_offsets_not_bhd_sizes_for_both_enlargements(self):
        sections = {"ballz info": ["65 -1 -1 0 0 9 0 0"] * 67,
                    "ball size override": ["24,-1", "24,0", "19,-5", "67,28"],
                    "add ball": ["0 0 0 0 65 -1 0 0 0 0 10 0 0"]}
        for read in (head_specs, feet_specs):
            spec = read(sections, "cat", [31] * 67)
            self.assertEqual(spec["baseSizes"], [31] * 67)
            self.assertEqual(spec["sizeOffsets"][24], 0)
            self.assertEqual(spec["sizeOffsets"][19], -5)
            self.assertEqual(spec["sizeOffsets"][0], 9)
        self.assertEqual(sections["ballz info"][24], "65 -1 -1 0 0 9 0 0")


class DefaultScaleTests(unittest.TestCase):
    def test_defaults(self):
        for sections in ({}, {"default scales": []}):
            self.assertEqual(default_scale_specs(sections), {"points": 100, "balls": 130})

    def test_fixed_point_factors(self):
        self.assertEqual(default_scale_specs({"default scales": ["150 \tnormal pet scale", "175 \tnormal ball scale"]}),
                         {"points": 150, "balls": 175})
        self.assertEqual(default_scale_specs(lnz_sections(b"[Default Scales]\n150\n175\n")),
                         {"points": 150, "balls": 175})
        self.assertEqual(default_scale_specs({"default scales": ["0", "-1"]}), {"points": 0, "balls": -1})
        self.assertEqual(default_scale_specs({"default scales": ["-2147483648", "2147483647"]}),
                         {"points": -2147483648, "balls": 2147483647})

    def test_invalid_factors(self):
        for rows in (["100"], ["100", "130", "140"], ["100, 130", "130"],
                     ["no", "130"], ["1.5", "130"], ["2147483648", "130"],
                     ["100", "-2147483649"], ["1e999", "130"]):
            with self.subTest(rows=rows), self.assertRaises(AssetError):
                default_scale_specs({"default scales": rows})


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


class FrameSizeTests(unittest.TestCase):
    def animation(self, frames, count=2):
        data = bytearray(6)
        offsets = []
        for rows in frames:
            offsets.append(len(data))
            data.extend(bytes(14 + count * 10))
            data.extend(struct.pack("<h", len(rows)))
            for ball, delta in rows:
                data.extend(struct.pack("<hh", ball, delta))
        struct.pack_into("<IH", data, 0, len(data), 15)
        return data, offsets

    def test_trailers_preserve_order_signed_values_and_empty_frames(self):
        data, offsets = self.animation([[], [(0, -32768), (1, 32767)], [(1, 5), (1, -3)]])
        self.assertEqual(animation_size_changes(data, offsets, 2),
                         [[], [{"ball": 0, "delta": -32768}, {"ball": 1, "delta": 32767}],
                          [{"ball": 1, "delta": 5}, {"ball": 1, "delta": -3}]])
        self.assertEqual(animation_frames(data, offsets, 2), [[[0, 0, 0], [0, 0, 0]]] * 3)

    def test_rejects_invalid_targets_counts_and_frame_boundaries(self):
        for rows in ([(-1, 0)], [(2, 0)], [(0, 0)] * 3):
            data, offsets = self.animation([rows])
            with self.assertRaises(AssetError):
                animation_size_changes(data, offsets, 2)
        data, offsets = self.animation([[], []])
        for records in (-1, 1, 3):
            broken = bytearray(data)
            struct.pack_into("<h", broken, offsets[0] + 34, records)
            with self.assertRaises(AssetError):
                animation_size_changes(broken, offsets, 2)
        for invalid in ([], [0], [len(data)], list(reversed(offsets)), [offsets[0], offsets[0]], [6.5], [6] * 257):
            with self.assertRaises(AssetError):
                animation_size_changes(data, invalid, 2)
        for count in (0, 257, True):
            with self.assertRaises(AssetError):
                animation_size_changes(data, offsets, count)

    def test_rejects_bad_headers_truncated_records_and_unexplained_tail_bytes(self):
        data, offsets = self.animation([[(1, 3)]])
        broken = bytearray(data)
        struct.pack_into("<H", broken, 4, 14)
        with self.assertRaises(AssetError):
            animation_size_changes(broken, offsets, 2)
        for broken in (data[:-1], data + b"\x00"):
            with self.assertRaises(AssetError):
                animation_size_changes(broken, offsets, 2)
            struct.pack_into("<I", broken, 0, len(broken))
            with self.assertRaises(AssetError):
                animation_size_changes(broken, offsets, 2)

    def test_draw_small_balls_native_default_and_nonzero_flag(self):
        for sections in ({}, {"draw small balls": []}, lnz_sections(b"[Draw Small Balls]\n#1\n0\n##\n")):
            self.assertTrue(draw_small_balls(sections))
        for value in (1, -1, -2147483648, 2147483647):
            self.assertTrue(draw_small_balls({"draw small balls": [f"{value} // enabled"]}))
        self.assertFalse(draw_small_balls({"draw small balls": ["0"]}))

    def test_invalid_small_ball_flags_fail_explicitly(self):
        for rows in (["0", "1"], ["0 1"], [".5"], ["nan"], ["2147483648"], ["-2147483649"]):
            with self.subTest(rows=rows), self.assertRaises(AssetError):
                draw_small_balls({"draw small balls": rows})


class ExtensionSpecTests(unittest.TestCase):
    def test_missing_and_variation_filtered_empty_sections_default_to_zero(self):
        self.assertEqual(extension_specs({}), {"body": 0, "face": 0})
        self.assertEqual(extension_specs({"body extension": [], "face extension": []}), {"body": 0, "face": 0})
        sections = lnz_sections(b"[Body Extension]\n#1\n12\n##\n[Face Extension]\n-8 // muzzle\n")
        self.assertEqual(extension_specs(sections), {"body": 0, "face": -8})

    def test_signed_distances_are_not_percentages(self):
        self.assertEqual(extension_specs({"body extension": ["29"], "face extension": ["-20 // short face"]}),
                         {"body": 29, "face": -20})
        self.assertEqual(extension_specs({"body extension": ["-2147483648"], "face extension": ["2147483647"]}),
                         {"body": -2147483648, "face": 2147483647})

    def test_malformed_extension_sections_fail_explicitly(self):
        for name in ("body", "face"):
            for rows in (["1", "2"], ["1 2"], ["1.5"], ["nan"], ["oops"], ["2147483648"], ["-2147483649"]):
                with self.subTest(name=name, rows=rows), self.assertRaises(AssetError):
                    extension_specs({f"{name} extension": rows})


class LegExtensionSpecTests(unittest.TestCase):
    def test_preserves_front_then_hind_offsets_and_comments(self):
        self.assertEqual(leg_extension_specs({"leg extension": ["10 // front", "-15 // hind"]}),
                         {"front": 10, "hind": -15})
        self.assertEqual(leg_extension_specs({"leg extension": ["-2147483648", "2147483647"]}),
                         {"front": -2147483648, "hind": 2147483647})

    def test_missing_and_empty_variations_are_neutral(self):
        self.assertEqual(leg_extension_specs({}), {"front": 0, "hind": 0})
        self.assertEqual(leg_extension_specs(lnz_sections(b"[Leg Extension]\n#1\n10\n-10\n##\n")),
                         {"front": 0, "hind": 0})

    def test_rejects_invalid_counts_and_non_integer_parameters(self):
        for rows in (["1"], ["1", "2", "3"], ["1 2", "3"], ["1.5", "0"], ["0", "nan"],
                     ["2147483648", "0"], ["0", "-2147483649"]):
            with self.subTest(rows=rows), self.assertRaises(AssetError):
                leg_extension_specs({"leg extension": rows})


class HeadSpecTests(unittest.TestCase):
    def sections(self, **extra):
        return {"ballz info": ["65 -1 -1 0 0 -3 0 0"] * 67, **extra}

    def test_defaults_species_pivots_and_head_membership(self):
        cat = head_specs(self.sections(), "cat", [20] * 67)
        dog = head_specs(self.sections(**{"head enlargement": []}), "dog", [20] * 67)
        self.assertEqual((cat["percent"], cat["balance"], cat["pivot"]), (100, 0, 24))
        self.assertEqual((dog["percent"], dog["balance"], dog["pivot"]), (100, 0, 52))
        self.assertEqual(len(cat["balls"]), 26)
        self.assertEqual(len(dog["balls"]), 28)
        self.assertIn(36, cat["balls"])
        self.assertNotIn(3, cat["balls"])
        self.assertIn(54, dog["balls"])
        self.assertNotIn(49, dog["balls"])
        self.assertEqual(cat["sizeOffsets"], [-3] * 67)
        self.assertEqual(cat["baseSizes"], [20] * 67)

    def test_balance_and_version_gated_ordered_area_overrides(self):
        sections = self.sections(**{
            "head enlargement": ["100", "-3"], "lnz version": ["2"],
            "head balls": ["3"], "extra balls": ["24", "3"], "extra head balls": ["3"],
            "whiskers": ["4 6 248", "4 90 248"],
        })
        head = head_specs(sections, "cat", [20] * 67)
        self.assertEqual((head["percent"], head["balance"]), (100, -3))
        self.assertIn(3, head["balls"])
        self.assertIn(6, head["balls"])
        self.assertNotIn(24, head["balls"])
        sections["lnz version"] = ["1"]
        head = head_specs(sections, "cat", [20] * 67)
        self.assertNotIn(3, head["balls"])
        self.assertIn(24, head["balls"])

    def test_rejects_invalid_head_metadata(self):
        for extra in (
            {"head enlargement": ["110"]}, {"head enlargement": ["110", "0", "0"]},
            {"head enlargement": ["110.5", "0"]}, {"head enlargement": ["2147483648", "0"]},
            {"head enlargement": ["100", "nan"]}, {"lnz version": ["2", "3"]},
            {"lnz version": ["2"], "head balls": ["-1"]},
            {"lnz version": ["2"], "head balls": ["0"] * 513},
            {"whiskers": ["0 -1 248"]}, {"whiskers": ["0 1 248"] * 17},
            {"ball size override": ["67 5"]},
        ):
            with self.subTest(extra=extra), self.assertRaises(AssetError):
                head_specs(self.sections(**extra), "cat", [20] * 67)
        for species, sizes in (("rabbit", [20] * 67), ("cat", [20] * 66), ("dog", [32768] * 67)):
            with self.assertRaises(AssetError):
                head_specs(self.sections(), species, sizes)


class EarExtensionSpecTests(unittest.TestCase):
    def test_percentage_comments_and_signed_bounds(self):
        self.assertEqual(ear_extension_specs({"ear extension": ["55 // Scottish Fold"]}), {"percent": 55})
        for value in (-2147483648, 0, 2147483647):
            self.assertEqual(ear_extension_specs({"ear extension": [str(value)]}), {"percent": value})

    def test_missing_empty_and_conditional_sections_are_neutral(self):
        for sections in ({}, {"ear extension": []}, lnz_sections(b"[Ear Extension]\n#1\n55\n##\n")):
            self.assertEqual(ear_extension_specs(sections), {"percent": 100})

    def test_invalid_percentages_fail(self):
        for rows in (["55", "100"], ["55 100"], ["55.5"], ["nan"], ["inf"], ["2147483648"], ["-2147483649"]):
            with self.subTest(rows=rows), self.assertRaises(AssetError):
                ear_extension_specs({"ear extension": rows})


class FeetSpecTests(unittest.TestCase):
    def sections(self, **extra):
        return {"ballz info": ["65 -1 -1 0 0 5 0 0"] * 67, **extra}

    def test_defaults_exact_hand_foot_membership_and_unscaled_sizes(self):
        for species, members in (
            ("cat", [16, 17, 18, 19, 20, 21, 22, 23, 34, 35, 41, 42, 49, 50, 51, 52, 53, 54]),
            ("dog", [9, 10, 11, 12, 13, 20, 21, 22, 33, 34, 35, 36, 37, 44, 45, 46]),
        ):
            feet = feet_specs(self.sections(), species, [31] * 67)
            self.assertEqual((feet["percent"], feet["balance"]), (100, 0))
            self.assertEqual(feet["balls"], members)
            self.assertEqual(feet["baseSizes"], [31] * 67)
            self.assertEqual(feet["sizeOffsets"], [5] * 67)
            self.assertFalse(set(feet["balls"]) & set(head_specs(self.sections(), species, [31] * 67)["balls"]))

    def test_balance_bounds_empty_and_variation_defaults(self):
        feet = feet_specs(self.sections(**{"feet enlargement": ["100 // percent", "5 // balance"]}), "dog", [31] * 67)
        self.assertEqual((feet["percent"], feet["balance"]), (100, 5))
        feet = feet_specs(self.sections(**{"feet enlargement": ["-2147483648", "2147483647"]}), "cat", [31] * 67)
        self.assertEqual((feet["percent"], feet["balance"]), (-2147483648, 2147483647))
        for extra in ({"feet enlargement": []}, lnz_sections(b"[Feet Enlargement]\n#1\n90\n5\n##\n")):
            feet = feet_specs(self.sections(**extra), "cat", [31] * 67)
            self.assertEqual((feet["percent"], feet["balance"]), (100, 0))

    def test_ordered_version_gated_overrides_share_head_and_whisker_rules(self):
        sections = self.sections(**{
            "lnz version": ["2"], "right hand balls": ["3", "24", "90"],
            "head balls": ["16", "3"], "extra balls": ["17"], "extra head balls": ["18"],
            "whiskers": ["4 19 248", "4 4 248", "4 20 248"],
        })
        feet = feet_specs(sections, "cat", [31] * 67)
        head = head_specs(sections, "cat", [31] * 67)
        self.assertIn(24, feet["balls"])
        self.assertIn(20, feet["balls"])
        for ball in (3, 16, 17, 18, 19, 90):
            self.assertNotIn(ball, feet["balls"])
        self.assertFalse(set(feet["balls"]) & set(head["balls"]))
        sections["lnz version"] = ["1"]
        feet = feet_specs(sections, "cat", [31] * 67)
        self.assertNotIn(24, feet["balls"])
        self.assertTrue({16, 17, 18, 20}.issubset(feet["balls"]))
        self.assertNotIn(19, feet["balls"])

    def test_invalid_parameters_areas_sizes_and_overrides_fail(self):
        for extra in (
            {"feet enlargement": ["110"]}, {"feet enlargement": ["110", "0", "0"]},
            {"feet enlargement": ["110.5", "0"]}, {"feet enlargement": ["100", "nan"]},
            {"feet enlargement": ["2147483648", "0"]}, {"lnz version": ["2", "3"]},
            {"lnz version": ["2"], "left foot balls": ["512"]},
            {"lnz version": ["2"], "left hand balls": ["0"] * 513},
            {"whiskers": ["0 -1 248"]}, {"whiskers": ["0 1 248"] * 17},
            {"ballz info": ["65 -1 -1 0 0 5.5"] * 67}, {"ball size override": ["67 5"]},
        ):
            with self.subTest(extra=extra), self.assertRaises(AssetError):
                feet_specs(self.sections(**extra), "cat", [31] * 67)
        for species, sizes in (("rabbit", [31] * 67), ("cat", [31] * 66), ("dog", [32768] * 67)):
            with self.assertRaises(AssetError):
                feet_specs(self.sections(), species, sizes)


class MoveSpecTests(unittest.TestCase):
    def test_default_reference_is_target_and_explicit_reference_is_preserved(self):
        self.assertEqual(move_specs({"move": ["2 10 -20 30", "2 10 -20 30 0", "2 10 -20 30 0"]}, 3), [
            {"target": 2, "reference": 2, "offset": [10, -20, 30]},
            {"target": 2, "reference": 0, "offset": [10, -20, 30]},
            {"target": 2, "reference": 0, "offset": [10, -20, 30]},
        ])
        self.assertEqual(move_specs({}, 3), [])
        self.assertEqual(move_specs({"move": ["1, 0, 0, 10,"]}, 3)[0]["reference"], 1)

    def test_rejects_malformed_rows_and_non_base_references(self):
        for row in ("0 1 2", "0 1 2 3 0 1", "0.5 1 2 3", "0 1.5 2 3", "0 1 2 3 1.5",
                    "-1 1 2 3", "3 1 2 3", "0 1 2 3 -1", "0 1 2 3 3", "0 32768 0 0", "0 0 -32769 0"):
            with self.subTest(row=row), self.assertRaises(AssetError):
                move_specs({"move": [row]}, 3)

    def test_capacity_bounds(self):
        self.assertEqual(len(move_specs({"move": ["0 -32768 32767 0 255"] * 512}, 256)), 512)
        for count, rows in ((0, []), (257, []), (True, []), (2, ["0 1 2 3"] * 513)):
            with self.subTest(count=count, rules=len(rows)), self.assertRaises(AssetError):
                move_specs({"move": rows}, count)


class ProjectionTests(unittest.TestCase):
    def test_preserves_order_duplicates_and_signed_percentages(self):
        rows = ["0, 1, 50", "0, 1, 50", "1, 1, -100", "1, 2, 150"]
        result = project_ball_specs({"project ball": rows}, 3)
        self.assertEqual(result, [
            {"anchor": 0, "target": 1, "percent": 50},
            {"anchor": 0, "target": 1, "percent": 50},
            {"anchor": 1, "target": 1, "percent": -100},
            {"anchor": 1, "target": 2, "percent": 150},
        ])
        self.assertEqual(project_ball_specs({}, 3), [])
        self.assertEqual(project_ball_specs({"project ball": []}, 3), [])

    def test_rejects_invalid_rows_and_endpoints(self):
        for row in ("0 1", "0 1 50 4", "-1 1 50", "0 3 50", "0.5 1 50", "0 1 50.5",
                    "0 1 2147483648", "0 1 -2147483649", "0 1 nan"):
            with self.subTest(row=row), self.assertRaises(AssetError):
                project_ball_specs({"project ball": [row]}, 3)

    def test_native_integer_and_preview_capacity_bounds(self):
        self.assertEqual(project_ball_specs({"project ball": ["0 511 -2147483648"]}, 512)[0]["percent"],
                         -2147483648)
        self.assertEqual(len(project_ball_specs({"project ball": ["0 1 2147483647"] * 512}, 512)), 512)
        for count, rows in ((0, []), (513, []), (True, []), (2, ["0 1 50"] * 513)):
            with self.subTest(count=count, rules=len(rows)), self.assertRaises(AssetError):
                project_ball_specs({"project ball": rows}, count)

    def test_variation_filter_and_comments_use_existing_lnz_rules(self):
        sections = lnz_sections(b"[Project Ball]\n0, 1, 50 ; comment\n#1\n1, 2, 90\n##\n1, 2, 80\n")
        self.assertEqual(project_ball_specs(sections, 3),
                         [{"anchor": 0, "target": 1, "percent": 50}, {"anchor": 1, "target": 2, "percent": 80}])


class GlueMetadataTests(unittest.TestCase):
    def test_default_uses_chest_then_zero(self):
        for chest in (6, 50):
            self.assertEqual(default_glue_ball({"key balls": ["24 head", f"{chest} chest"]}, {}, 67), chest)
        self.assertEqual(default_glue_ball({"key balls": ["24", "-1"]}, {}, 67), 0)
        self.assertEqual(default_glue_ball({}, {}, 67), 0)

    def test_resolved_master_default_survives_breed_key_override(self):
        master = {"key balls": ["24", "6"]}
        self.assertEqual(default_glue_ball(master, {"key balls": ["24", "7"]}, 67), 6)
        self.assertEqual(default_glue_ball(master, {"default glue ball": ["8"]}, 67), 8)
        self.assertEqual(default_glue_ball(master, {"default glue ball": ["-1"], "key balls": ["24", "7"]}, 67), 7)

    def test_invalid_defaults_fail_explicitly(self):
        for rows in ([], ["1", "2"], ["1.5"], ["bad"], ["67"]):
            with self.subTest(rows=rows), self.assertRaises(AssetError):
                default_glue_ball({}, {"default glue ball": rows}, 67)

    def heading(self, dx, dz, species="dog"):
        frame = [[0, 0, 0] for _ in range(67)]
        frame[49 if species == "dog" else 3] = [dx, -1000, dz]
        return frame_alignment(frame, species)

    def test_heading_axes_for_both_species(self):
        for species in ("cat", "dog"):
            for dx, dz, expected in ((100, 0, 0), (0, 100, 64), (-100, 0, 128), (0, -100, -64)):
                self.assertEqual(self.heading(dx, dz, species), expected)

    def test_heading_length_threshold_is_inclusive_at_500(self):
        self.assertIsNone(self.heading(0, 0))
        self.assertIsNone(self.heading(7, 21))
        self.assertEqual(self.heading(10, 20), 45)

    def test_heading_rounding_and_signed_square_overflow(self):
        self.assertEqual(self.heading(1000, 12), 0)
        self.assertEqual(self.heading(1000, 13), 1)
        self.assertEqual(self.heading(1000, -13), -1)
        self.assertIsNone(self.heading(65535, 65535))

    def test_unsupported_skeletons_fail(self):
        with self.assertRaises(AssetError):
            frame_alignment([[0, 0, 0]], "dog")
        with self.assertRaises(AssetError):
            frame_alignment([[0, 0, 0]] * 67, "unknown")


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
                self.assertEqual(model["defaultGlueBall"], 6 if model["species"] == "cat" else 50)
                self.assertEqual(len(model["frameHeadings"]), len(model["frames"]))
                self.assertTrue(all(heading is None or -128 <= heading <= 128 for heading in model["frameHeadings"]))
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

    def test_breed_default_scale_metadata(self):
        expected = {"Poodle": (100, 130), "Pig": (100, 130), "Bunny": (85, 85),
                    "Sheepdog": (150, 175), "Scottish Fold": (114, 118)}
        for key, (_, path) in self.store.breeds.items():
            with self.subTest(breed=path.stem):
                _, sections = self.store.breed_definition(key)
                scales = self.store.texture_model(key, 1)["scales"]
                self.assertEqual(scales, default_scale_specs(sections))
                if path.stem in expected:
                    self.assertEqual((scales["points"], scales["balls"]), expected[path.stem])

    def test_all_breed_thin_fat_metadata(self):
        records = 0
        for key, (_, path) in self.store.breeds.items():
            with self.subTest(breed=path.stem):
                preview = self.store.texture_model(key, 1)
                _, sections = self.store.breed_definition(key)
                rows = preview["sizing"]["thinFat"]
                self.assertEqual(rows, thin_fat_specs(sections, 67 + len(preview["attachments"]["balls"])))
                records += len(rows)
                if path.stem == "Bunny":
                    self.assertEqual(rows, [])
                if path.stem == "Poodle":
                    self.assertIn({"ball": 78, "thin": 0, "fat": 30}, rows)
        self.assertEqual(records, 786)

    def test_all_breed_age_scales(self):
        seen = set()
        for key, (_, path) in self.store.breeds.items():
            result = self.store.age_scales(key)
            adult, sections = self.store.breed_definition(key)
            seen.add(path.stem)
            self.assertEqual(result["adult"], default_scale_specs(sections))
            self.assertEqual(result["source"]["adult"], adult.name)
            self.assertTrue(all(type(v) is int for v in result["juvenile"].values()))
            if path.stem == "Tabby":
                self.assertEqual(result["juvenile"], {"points": 87, "balls": 96})
            elif path.stem == "Poodle":
                self.assertEqual(result["juvenile"], {"points": 100, "balls": 130})
            elif path.stem == "Pig":
                self.assertEqual(result["source"]["juvenile"], "PGBABY")
                self.assertEqual(result["juvenile"], {"points": 105, "balls": 115})
        self.assertEqual(len(seen), 32)

    def test_juvenile_size_override_rows_in_isolated_adult_geometry(self):
        populated, added_rows, duplicate_rows = 0, 0, 0
        for key, (_, path) in self.store.breeds.items():
            adult, sections = self.store.breed_definition(key)
            juvenile_name = PureWindowsPath(sections["little one"][0]).stem.upper()
            juvenile = lnz_sections(self.store.pe(path).get("LNZ", juvenile_name))
            original = self.store.model(key, 1)
            baseline = self.store.texture_model(key, 1)
            fixture = {**sections, "ball size override": juvenile.get("ball size override", [])}
            rows = size_override_specs(fixture, len(original["balls"]))
            populated += bool(rows)
            added_rows += sum(row["ball"] >= 67 for row in rows)
            duplicate_rows += len(rows) - len({row["ball"] for row in rows})
            with self.subTest(breed=path.stem), patch.object(
                self.store, "breed_definition", return_value=(adult, fixture)
            ):
                self.assertEqual(self.store.model(key, 1), original)
                preview = self.store.texture_model(key, 1)
                expected = {row["ball"]: row["size"] for row in rows}
                self.assertEqual(preview["sizing"]["overrides"], rows)
                self.assertEqual(preview["sizing"]["baseSizes"], baseline["sizing"]["baseSizes"])
                self.assertEqual(preview["head"]["sizeOffsets"], preview["sizing"]["sizeOffsets"])
                self.assertEqual(preview["feet"]["sizeOffsets"], preview["sizing"]["sizeOffsets"])
                for index in range(67):
                    offset = expected.get(index, baseline["sizing"]["sizeOffsets"][index])
                    self.assertEqual(preview["sizing"]["sizeOffsets"][index], offset)
                    self.assertEqual(preview["balls"][index]["radius"],
                                     max(0, (preview["sizing"]["baseSizes"][index] + offset) / 2))
                for index, ball in enumerate(preview["attachments"]["balls"], 67):
                    own_size = expected.get(index, original["balls"][index]["sizeValue"])
                    self.assertEqual(ball["sizeValue"], own_size)
                    reference = ball["sizeReference"]
                    radius = own_size / 2 + (preview["balls"][reference]["radius"] if reference is not None else 0)
                    self.assertEqual(ball["radius"], max(0, radius))
                for field in ("frames", "rawFrames", "frameRotations", "scales", "moves", "projections"):
                    self.assertEqual(preview[field], baseline[field])
                if path.stem == "Dalmatian":
                    self.assertEqual(expected[54], -26)
                    self.assertEqual(preview["attachments"]["balls"][80 - 67]["sizeValue"], 28)
                if not rows:
                    self.assertEqual(preview, baseline)
        self.assertEqual(populated, 30)
        self.assertGreater(added_rows, 0)
        self.assertGreater(duplicate_rows, 0)

    def test_size_override_zero_negative_and_wrapping_values_reach_preview(self):
        key = next(key for key, (_, path) in self.store.breeds.items() if path.stem == "Tabby")
        adult, sections = self.store.breed_definition(key)
        baseline = self.store.texture_model(key, 1)
        added = next(index for index, ball in enumerate(baseline["attachments"]["balls"], 67)
                     if ball["addGroup"] == 0 and ball["sizeReference"] is None)
        for size in (0, -1, -100, -(1 << 31), (1 << 31) - 1):
            fixture = {**sections, "ball size override": [f"24,{size}", f"{added},{size}"]}
            with self.subTest(size=size), patch.object(self.store, "breed_definition", return_value=(adult, fixture)):
                preview = self.store.texture_model(key, 1)
                self.assertEqual(preview["sizing"]["sizeOffsets"][24], size)
                diameter = (baseline["sizing"]["baseSizes"][24] + size + (1 << 31)) % (1 << 32) - (1 << 31)
                self.assertEqual(preview["balls"][24]["radius"], max(0, diameter / 2))
                self.assertEqual(preview["attachments"]["balls"][added - 67]["sizeValue"], size)
                self.assertEqual(preview["attachments"]["balls"][added - 67]["radius"], max(0, size / 2))

    def test_shorthair_geometry_counts_match_source(self):
        key = next(key for key, (_, path) in self.store.breeds.items() if path.name == "B+W Shorthair.cat")
        model = self.store.model(key)
        self.assertEqual(len(model["balls"]), 92)
        self.assertEqual(len(model["lines"]), 54)
        self.assertEqual(model["balls"][80]["parent"], 8)
        self.assertTrue(any(line["start"] == 80 and line["end"] == 9 for line in model["lines"]))

    def test_dog_glue_headings_are_raw_and_keep_requested_order(self):
        for key, (species, _) in self.store.breeds.items():
            if species == "dog":
                with self.subTest(breed=key):
                    model = self.store.model(key, frame_ids=[3476, 3465, 3476])
                    self.assertEqual(model["frameHeadings"], [59, 61, 59])
                    self.assertEqual(model["frameIds"], [3476, 3465, 3476])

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

    def test_raw_orientation_matches_bdt_signed_bytes(self):
        for species, filename in (("cat", "Catz 5 Rez.dll"), ("dog", "Dogz 5 Rez.dll")):
            key = next(key for key, (kind, _) in self.store.breeds.items() if kind == species)
            pe = self.store.pe(self.store.resource_root / filename)
            sizes, animations = animation_directory(pe.get("BHD", species.upper()))
            for index, offsets in enumerate(animations):
                raw = pe.get("BDT", f"{species.upper()}{index}")
                result = self.store.orientation(key, index, 0)
                self.assertEqual(result["rotations"], [list(unpack(raw, "<3b", offset + 20)) for offset in offsets])
                self.assertEqual(result["trailingBytes"], [raw[offset + 23] for offset in offsets])
            for animation, ball in ((-1, 0), (len(animations), 0), (0, -1), (0, len(sizes)), (True, 0), (0, 1.0)):
                with self.assertRaises(AssetError):
                    self.store.orientation(key, animation, ball)

    def test_textured_body_contains_only_matching_base_geometry(self):
        for key in self.store.breeds:
            original = self.store.model(key, 1)
            preview = self.store.texture_model(key, 1)
            count = original["baseBallCount"]
            self.assertEqual(preview["balls"], original["balls"][:count])
            self.assertEqual(preview["attachments"]["balls"], original["balls"][count:])
            self.assertEqual(preview["attachments"]["lines"],
                             [line for line in original["lines"] if line["start"] >= count or line["end"] >= count])
            self.assertEqual(preview["frames"], [frame[:count] for frame in original["frames"]])
            _, sections = self.store.breed_definition(key)
            head_values = [int(numbers(row)[0]) for row in sections.get("head enlargement", [])] or [100, 0]
            self.assertEqual(preview["extensions"], {
                name: int(numbers(sections[f"{name} extension"][0])[0]) if sections.get(f"{name} extension") else 0
                for name in ("body", "face")
            })
            leg_values = [int(numbers(row)[0]) for row in sections.get("leg extension", [])] or [0, 0]
            self.assertEqual(preview["legs"], dict(zip(("front", "hind"), leg_values)))
            ear_values = [int(numbers(row)[0]) for row in sections.get("ear extension", [])] or [100]
            feet_values = [int(numbers(row)[0]) for row in sections.get("feet enlargement", [])] or [100, 0]
            self.assertEqual(preview["ears"], {"percent": ear_values[0]})
            self.assertEqual([preview["feet"]["percent"], preview["feet"]["balance"]], feet_values)
            self.assertFalse(set(preview["head"]["balls"]) & set(preview["feet"]["balls"]))
            self.assertEqual(preview["feet"]["baseSizes"], preview["head"]["baseSizes"])
            self.assertEqual(preview["feet"]["sizeOffsets"], preview["head"]["sizeOffsets"])
            self.assertEqual([preview["head"]["percent"], preview["head"]["balance"]], head_values)
            self.assertEqual(preview["head"]["pivot"], 24 if original["species"] == "cat" else 52)
            rows = [list(map(int, numbers(line))) for line in sections.get("project ball", [])]
            self.assertEqual(preview["projections"],
                             [{"anchor": a, "target": b, "percent": p} for a, b, p in rows])
            rows = [list(map(int, numbers(line))) for line in sections.get("move", [])]
            self.assertEqual(preview["moves"], [
                {"target": row[0], "reference": row[4] if len(row) == 5 else row[0], "offset": row[1:4]}
                for row in rows
            ])
            species = original["species"].upper()
            pe = self.store.pe(self.store.resource_root / original["source"]["skeleton"])
            sizes, animations = animation_directory(pe.get("BHD", species))
            self.assertEqual(preview["head"]["baseSizes"], sizes)
            self.assertEqual(preview["head"]["sizeOffsets"], [int(numbers(row)[5]) for row in sections["ballz info"]])
            self.assertEqual(preview["sizing"]["baseSizes"], sizes)
            self.assertEqual(preview["sizing"]["sizeOffsets"], preview["head"]["sizeOffsets"])
            self.assertTrue(preview["sizing"]["drawSmallBalls"])
            self.assertEqual(preview["sizing"]["changes"],
                             animation_size_changes(pe.get("BDT", f"{species}1"), animations[1], count))
            self.assertEqual(preview["rawFrames"], animation_frames(pe.get("BDT", f"{species}1"), animations[1], count))
            self.assertEqual(len(preview["frameRotations"]), len(preview["frames"]))
            self.assertTrue(all(len(frame) == count for frame in preview["frameRotations"]))
            self.assertTrue(all(line["start"] < count and line["end"] < count for line in preview["lines"]))
            for ball in (0, count - 1):
                self.assertEqual([frame[ball] for frame in preview["frameRotations"]],
                                 self.store.orientation(key, 1, ball)["rotations"])

    def test_all_original_animation_frames(self):
        for species, filename in (("CAT", "Catz 5 Rez.dll"), ("DOG", "Dogz 5 Rez.dll")):
            pe = self.store.pe(self.store.resource_root / filename)
            sizes, animations = animation_directory(pe.get("BHD", species))
            total_frames = changed_frames = records = 0
            for index, offsets in enumerate(animations):
                with self.subTest(species=species, animation=index):
                    data = pe.get("BDT", f"{species}{index}")
                    frames = animation_frames(data, offsets, len(sizes))
                    changes = animation_size_changes(data, offsets, len(sizes))
                    self.assertEqual(len(frames), len(offsets))
                    self.assertTrue(all(len(frame) == len(sizes) for frame in frames))
                    self.assertEqual(len(changes), len(frames))
                    total_frames += len(changes)
                    changed_frames += sum(bool(frame) for frame in changes)
                    records += sum(map(len, changes))
            self.assertEqual((total_frames, changed_frames, records),
                             (16040, 9047, 36905) if species == "CAT" else (13457, 13454, 36659))

    def test_stable_ids(self):
        for key, (_, path) in self.store.breeds.items():
            self.assertEqual(len(key.split("-")[1]), 16)
            self.assertNotIn(path.name, key)


if __name__ == "__main__":
    unittest.main()
