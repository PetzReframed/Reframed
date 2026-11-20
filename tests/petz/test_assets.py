from hashlib import sha256
from base64 import b64decode
from pathlib import Path, PureWindowsPath
import json
import os
import struct
import tempfile
import unittest
from unittest.mock import patch

from server.petz.assets import (
    AssetError, AssetStore, PeFile, Resource, actor_tilt_specs, added_anatomy_specs, animation_directory, animation_frames, animation_size_changes,
    bitmap, breed_geometry, decode_foot_sprite, default_glue_ball, default_scale_specs, draw_small_balls, ear_extension_specs, extension_specs, feet_specs,
    frame_alignment, frame_composition_specs, head_specs, head_rotation_specs, leg_extension_specs, eye_specs,
    lnz_sections, move_specs, numbers, palette, paintball_specs, project_ball_specs, shading_specs, depth_order_specs, size_override_specs, thin_fat_specs, unpack, whisker_specs,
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


def synthetic_foot_sprite(frames=None) -> bytearray:
    frames = frames if frames is not None else [(-2, 3, 3, 2, b"\x81\x02\x00\x07\x81\x02\x09\x0a")]
    records, payload, raw_offset = bytearray(), bytearray(), 0
    for left, top, width, height, runs in frames:
        records += struct.pack("<hhhhHHIII", left, top, 0, 0, height, width, len(payload), raw_offset, 1)
        payload += struct.pack("<I", len(runs) + 4) + runs
        raw_offset += width * height
    return bytearray(struct.pack("<II", 1, 0) + b"\x05FootA\0" +
                     struct.pack("<II", 8, len(frames)) + records + struct.pack("<I", len(payload)) + payload)


class FootSpriteTests(unittest.TestCase):
    def test_indexed_runs_preserve_opaque_zero_transparency_and_top_down_rows(self):
        self.assertEqual(decode_foot_sprite(synthetic_foot_sprite()), {
            "sequence": "FootA", "flags": 8, "frames": [
                {"left": -2, "top": 3, "width": 3, "height": 2, "indices": [None, 0, 7, None, 9, 10]}]})

    def test_zero_run_length_bits_mean_128_for_both_literal_and_transparent_runs(self):
        data = synthetic_foot_sprite([(0, 0, 128, 2, b"\0" + bytes(range(128)) + b"\x80")])
        self.assertEqual(decode_foot_sprite(data)["frames"][0]["indices"], list(range(128)) + [None] * 128)

    def test_multiple_frames_keep_independent_offsets_and_signed_positions(self):
        data = synthetic_foot_sprite([(32767, -32768, 1, 1, b"\x01\xff"), (3, 4, 2, 1, b"\x82")])
        frames = decode_foot_sprite(data)["frames"]
        self.assertEqual(frames, [
            {"left": 32767, "top": -32768, "width": 1, "height": 1, "indices": [255]},
            {"left": 3, "top": 4, "width": 2, "height": 1, "indices": [None, None]}])

    def test_all_resource_truncations_and_trailing_bytes_fail_explicitly(self):
        data = synthetic_foot_sprite()
        for end in range(len(data)):
            with self.subTest(end=end), self.assertRaises(AssetError):
                decode_foot_sprite(data[:end])
        with self.assertRaises(AssetError):
            decode_foot_sprite(data + b"\0")

    def test_unsupported_headers_metadata_and_offsets_are_rejected(self):
        for offset, fmt, value in [
            (0, "<I", 2), (4, "<I", 1), (8, "<B", 4), (14, "<B", 1),
            (15, "<I", 0), (19, "<I", 0), (19, "<I", 257),
            (27, "<h", 1), (29, "<h", -1), (31, "<H", 0), (33, "<H", 0),
            (35, "<I", 1), (39, "<I", 1), (43, "<I", 2), (51, "<I", 3),
            (51, "<I", 1000),
        ]:
            with self.subTest(offset=offset, value=value), self.assertRaises(AssetError):
                data = synthetic_foot_sprite()
                struct.pack_into(fmt, data, offset, value)
                decode_foot_sprite(data)
        data = synthetic_foot_sprite()
        struct.pack_into("<HH", data, 31, 65535, 65535)
        with self.assertRaisesRegex(AssetError, "pixel limit"):
            decode_foot_sprite(data)

    def test_runs_cannot_cross_rows_overrun_or_underfill_frames(self):
        for runs in (b"\x84\x82", b"\x83", b"\x83\x83\x81", b"\x03\x01", b"\x00"):
            with self.subTest(runs=runs), self.assertRaises(AssetError):
                decode_foot_sprite(synthetic_foot_sprite([(0, 0, 3, 2, runs)]))

    def test_unclaimed_payload_and_noncontiguous_later_frames_are_rejected(self):
        data = synthetic_foot_sprite()
        data += b"\0"
        struct.pack_into("<I", data, 47, len(data) - 51)
        with self.assertRaisesRegex(AssetError, "unclaimed"):
            decode_foot_sprite(data)
        for offset in (59, 63):
            data = synthetic_foot_sprite([(0, 0, 1, 1, b"\x81"), (0, 0, 1, 1, b"\x81")])
            struct.pack_into("<I", data, offset, 0)
            with self.subTest(offset=offset), self.assertRaisesRegex(AssetError, "contiguous"):
                decode_foot_sprite(data)

    def test_asset_store_resolves_only_the_five_verified_codes(self):
        store = object.__new__(AssetStore)
        store.resource_root = Path("Resource")
        with patch.object(AssetStore, "pe") as pe:
            pe.return_value.get.return_value = synthetic_foot_sprite()
            for code in ("C1", "D1", "G1", "S1", "W1"):
                result = store.foot_sprite(code)
                self.assertEqual((result["code"], result["resource"]), (code, f"FOOT_{code}"))
                pe.assert_called_with(Path("Resource") / "Petz 5 Rez.dll")
                pe.return_value.get.assert_called_with("SPR", f"FOOT_{code}")
            pe.reset_mock()
            for code in ("d1", "../D1", "unknown", ""):
                with self.subTest(code=code), self.assertRaises(AssetError):
                    store.foot_sprite(code)
            pe.assert_not_called()


class ShadingSpecTests(unittest.TestCase):
    def test_shading_reads_second_and_ninth_key_balls(self):
        master = {"key balls": ["24", "6", "36", "-1", "55", "56", "-1", "37", "3", "2"]}
        self.assertEqual(shading_specs(master, {}, 67), {"referenceBalls": [6, 3]})
        override = {"key balls": ["52", "50 chest", "54", "53", "63", "64", "51", "55", "49 body", "48"]}
        self.assertEqual(shading_specs(master, override, 67), {"referenceBalls": [50, 49]})

    def test_partial_override_resets_missing_reference_instead_of_inheriting_it(self):
        master = {"key balls": ["24", "6", "36", "-1", "55", "56", "-1", "37", "3", "2"]}
        self.assertEqual(shading_specs(master, {"key balls": []}, 67), {"referenceBalls": [-1, -1]})
        self.assertEqual(shading_specs(master, {"key balls": ["24", "7"]}, 67), {"referenceBalls": [7, -1]})
        self.assertEqual(shading_specs({}, {}, 67), {"referenceBalls": [-1, -1]})

    def test_negative_reference_sentinels_are_preserved(self):
        rows = ["-1"] * 10
        rows[1], rows[8] = "-2147483648", "-13"
        self.assertEqual(shading_specs({}, {"key balls": rows}, 67), {"referenceBalls": [-2147483648, -13]})

    def test_invalid_selected_references_and_ball_counts_fail_explicitly(self):
        for value in ("67", "1.5", "nan", "inf", "-2147483649", "invalid", ""):
            for slot in (1, 8):
                with self.subTest(value=value, slot=slot):
                    rows = ["-1"] * 10
                    rows[slot] = value
                    with self.assertRaises(AssetError):
                        shading_specs({}, {"key balls": rows}, 67)
        for count in (0, 257, 1.5, True, None):
            with self.subTest(count=count), self.assertRaises(AssetError):
                shading_specs({}, {}, count)


class ActorTiltSpecTests(unittest.TestCase):
    def test_native_base_and_second_key_ball_follow_master_and_override(self):
        master = {"key balls": ["24", "6 chest", "36"]}
        self.assertEqual(actor_tilt_specs(master, {}, 67), {"base": -7, "referenceBall": 6})
        self.assertEqual(actor_tilt_specs(master, {"key balls": ["52", "50"]}, 67),
                         {"base": -7, "referenceBall": 50})

    def test_missing_partial_and_negative_references_preserve_native_gates(self):
        master = {"key balls": ["24", "6", "36"]}
        for rows in ([], ["24"], ["24", "-2147483648"]):
            with self.subTest(rows=rows):
                expected = int(rows[1]) if len(rows) > 1 else -1
                self.assertEqual(actor_tilt_specs(master, {"key balls": rows}, 67),
                                 {"base": -7, "referenceBall": expected})
        self.assertEqual(actor_tilt_specs({}, {}, 67), {"base": -7, "referenceBall": -1})

    def test_invalid_references_and_counts_fail_without_defaults(self):
        for value in ("67", "1.5", "nan", "inf", "-2147483649", "invalid", ""):
            with self.subTest(value=value), self.assertRaises(AssetError):
                actor_tilt_specs({}, {"key balls": ["24", value]}, 67)
        for count in (0, 257, 1.5, True, None):
            with self.subTest(count=count), self.assertRaises(AssetError):
                actor_tilt_specs({}, {}, count)


class DepthOrderSpecTests(unittest.TestCase):
    def test_head_and_native_mouth_order_use_first_fourth_seventh_fifth_sixth_keys(self):
        master = {"key balls": ["52", "50", "54", "53 jaw", "63", "64", "51 chin", "55", "49", "48"]}
        self.assertEqual(depth_order_specs(master, {}, 67), {"headBall": 52, "mouthBalls": [53, 51, 63, 64]})
        self.assertEqual(depth_order_specs(master, {"key balls": ["24"]}, 67),
                         {"headBall": 24, "mouthBalls": [-1, -1, -1, -1]})
        self.assertEqual(depth_order_specs(master, {"key balls": []}, 67),
                         {"headBall": -1, "mouthBalls": [-1, -1, -1, -1]})
        self.assertEqual(depth_order_specs({}, {}, 67), depth_order_specs(master, {"key balls": []}, 67))

    def test_missing_face_keys_remain_signed_sentinels_and_invalid_selected_keys_fail(self):
        rows = ["-2147483648"] * 10
        self.assertEqual(depth_order_specs({}, {"key balls": rows}, 67),
                         {"headBall": -2147483648, "mouthBalls": [-2147483648] * 4})
        for value in ("67", "0.5", "nan", "inf", "-2147483649", "invalid", ""):
            for slot in (0, 3, 6, 4, 5):
                with self.subTest(value=value, slot=slot), self.assertRaises(AssetError):
                    changed = rows.copy()
                    changed[slot] = value
                    depth_order_specs({}, {"key balls": changed}, 67)
        for count in (0, 257, 1.5, True, None):
            with self.subTest(count=count), self.assertRaises(AssetError):
                depth_order_specs({}, {}, count)


class EyeSpecTests(unittest.TestCase):
    def specs(self, sections=None):
        return eye_specs({"eyes": ["0, 1", "2, 3"]}, sections or {},
                         [{"colorIndex": color} for color in (0, 255, 8, 9)],
                         [f"#{index:06x}" for index in range(256)])

    def test_native_sides_default_lid_and_render_palette_aliases(self):
        result = self.specs()
        self.assertEqual(result["right"], {"ball": 0, "iris": 2, "color": "#0000f5", "irisColor": "#000007"})
        self.assertEqual(result["left"], {"ball": 1, "iris": 3, "color": "#0000f4", "irisColor": "#0000f8"})
        self.assertEqual(result["lidColor"], "#0000f4")
        self.assertEqual(result["material"], 0)
        self.assertEqual(result["defaultColorIndex"], 244)

    def test_eye_override_and_lid_info_aliases(self):
        result = self.specs({"eyes": ["1, 0", "3, 2"], "256 eyelid color": ["91, 2"]})
        self.assertEqual(result["left"]["ball"], 0)
        self.assertEqual(result["right"]["iris"], 3)
        self.assertEqual(result["colorIndex"], 91)
        self.assertEqual(result["defaultColorIndex"], 91)
        self.assertEqual(result["material"], 2)
        for raw, expected in ((0, 244), (255, 245), (8, 248), (9, 7)):
            self.assertEqual(self.specs({"256 eyelid color": [str(raw)]})["colorIndex"], expected)
        self.assertEqual(self.specs({"256 eyelid color": []})["colorIndex"], 244)

    def test_invalid_metadata_fails_explicitly(self):
        for sections in ({"eyes": []}, {"eyes": ["0,1", "0,3"]}, {"eyes": ["0,1", "2,4"]},
                         {"eyes": ["0,1", "2.5,3"]}, {"256 eyelid color": ["256"]},
                         {"256 eyelid color": ["bad"]}, {"256 eyelid color": ["1,2,3"]}):
            with self.subTest(sections=sections), self.assertRaises(AssetError):
                self.specs(sections)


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


class AgeAnatomyTests(unittest.TestCase):
    def metadata(self, juvenile, **adult):
        store = object.__new__(AssetStore)
        store.resource_root = Path("Resource")
        sections = {"ballz info": ["65 -1 -1 0 0 9 0 0"] * 67,
                    "body extension": ["-5"], "face extension": ["-5"],
                    "leg extension": ["2", "-2"], "ear extension": ["95"],
                    "head enlargement": ["115", "0"], "feet enlargement": ["80", "10"], **adult}
        scales = {"species": "cat", "scope": "scales-only",
                  "adult": {"points": 110, "balls": 110}, "juvenile": {"points": 87, "balls": 96}}
        with (patch.object(store, "_age_definitions", return_value=(scales, sections, juvenile)),
              patch.object(store, "pe"), patch("server.petz.assets.animation_directory", return_value=([31] * 67, []))):
            return store.age_anatomy("test")

    def test_missing_and_empty_scalars_inherit_adult_parameters(self):
        for juvenile in ({}, {key: [] for key in ("body extension", "face extension", "leg extension",
                                                   "ear extension", "head enlargement", "feet enlargement")}):
            result = self.metadata(juvenile)
            self.assertEqual(result["anatomy"]["adult"], result["anatomy"]["juvenile"])
            self.assertEqual(result["scope"], "partial-anatomy")

    def test_explicit_fields_and_base_overrides_leave_other_channels_inherited(self):
        result = self.metadata({"head enlargement": ["123", "-4"], "feet enlargement": ["110", "0"],
                                "body extension": ["0"], "leg extension": ["-3", "0"],
                                "ball size override": ["24,-1", "24,0", "67,28"]},
                               **{"ball size override": ["19,-5"], "add ball": ["0 0 0 0 65 -1 0 0 0 0 10 0 0"]})
        juvenile = result["anatomy"]["juvenile"]
        self.assertEqual(juvenile["head"], {"percent": 123, "balance": -4})
        self.assertEqual(juvenile["feet"], {"percent": 110, "balance": 0})
        self.assertEqual(juvenile["extensions"], {"body": 0, "face": -5})
        self.assertEqual(juvenile["legs"], {"front": -3, "hind": 0})
        self.assertEqual(juvenile["ears"], {"percent": 95})
        self.assertEqual(juvenile["sizeOffsets"][24], 0)
        self.assertEqual(juvenile["sizeOffsets"][19], -5)
        self.assertEqual(juvenile["sizeOffsets"][0], 9)
        self.assertEqual(result["addedSizeOverrides"], 1)
        self.assertEqual(juvenile["added"][0]["sizeValue"], 28)
        self.assertEqual(result["anatomy"]["adult"]["sizeOffsets"][24], 9)

    def test_replacement_added_list_uses_its_inventory_without_reapplying_adult_overrides(self):
        row = "0 0 0 0 65 -1 0 0 0 0 10 0 0"
        result = self.metadata({"add ball": [row, row], "ball size override": ["0,-5", "68,30"]},
                               **{"add ball": [row], "ball size override": ["67,20"]})
        self.assertEqual(result["anatomy"]["adult"]["added"][0]["sizeValue"], 20)
        self.assertEqual([ball["sizeValue"] for ball in result["anatomy"]["juvenile"]["added"]], [10, 30])
        self.assertEqual(result["anatomy"]["juvenile"]["sizeOffsets"][0], -5)
        self.assertEqual(result["addedSizeOverrides"], 1)
        empty = self.metadata({"add ball": []}, **{"add ball": [row], "ball size override": ["67,20"]})
        self.assertEqual(empty["anatomy"]["juvenile"]["added"], [])

    def test_malformed_supported_sections_and_base_replacement_fail(self):
        for juvenile in ({"head enlargement": ["120"]}, {"feet enlargement": ["110", "1.5"]},
                         {"body extension": ["nan"]}, {"leg extension": ["3"]},
                         {"ear extension": ["2147483648"]}, {"ball size override": ["67,5"]},
                         {"ballz info": ["65 -1 -1 0 0 9 0 0"] * 67},
                         {"thin/fat": ["0,1"]}, {"thin/fat": ["67,1,2"]},
                         {"move": ["0,32768,0,0"]}, {"move": ["67,0,0,0"]},
                         {"project ball": ["0,1"]}, {"project ball": ["0,67,100"]},
                         {"project ball": ["0,1,1.5"]}, {"project ball": ["0,1,2147483648"]}):
            with self.subTest(juvenile=juvenile), self.assertRaises(AssetError):
                self.metadata(juvenile)

    def test_missing_move_and_thin_fat_inherit_but_present_empty_sections_clear(self):
        adult = {"thin/fat": ["0,-15,20", "1,-4,8"], "move": ["0,1,2,3", "1,4,5,6,0"]}
        inherited = self.metadata({}, **adult)["anatomy"]
        self.assertEqual(inherited["juvenile"]["thinFat"], inherited["adult"]["thinFat"])
        self.assertEqual(inherited["juvenile"]["moves"], inherited["adult"]["moves"])
        cleared = self.metadata({"thin/fat": [], "move": []}, **adult)["anatomy"]
        self.assertEqual(cleared["juvenile"]["thinFat"], [])
        self.assertEqual(cleared["juvenile"]["moves"], [])
        self.assertEqual(len(cleared["adult"]["thinFat"]), 2)
        self.assertEqual(len(cleared["adult"]["moves"]), 2)

    def test_nonempty_lists_replace_inherited_rows_and_preserve_order(self):
        result = self.metadata({"thin/fat": ["1,-2,4", "1,-6,8"], "move": ["1,7,8,9,0"]},
                               **{"thin/fat": ["0,-15,20", "1,-4,8"], "move": ["0,1,2,3"]})["anatomy"]
        self.assertEqual(result["juvenile"]["thinFat"],
                         [{"ball": 1, "thin": -2, "fat": 4}, {"ball": 1, "thin": -6, "fat": 8}])
        self.assertEqual(result["juvenile"]["moves"], [{"target": 1, "reference": 0, "offset": [7, 8, 9]}])
        self.assertEqual(result["adult"]["moves"], [{"target": 0, "reference": 0, "offset": [1, 2, 3]}])

    def test_project_ball_missing_inherits_and_present_empty_replaces(self):
        adult = {"project ball": ["0,1,80", "0,1,60"]}
        inherited = self.metadata({}, **adult)["anatomy"]
        self.assertEqual(inherited["juvenile"]["projections"], inherited["adult"]["projections"])
        cleared = self.metadata({"project ball": []}, **adult)["anatomy"]
        self.assertEqual(cleared["juvenile"]["projections"], [])
        self.assertEqual(len(cleared["adult"]["projections"]), 2)

    def test_project_ball_preserves_positional_duplicates_mismatches_and_added_endpoints(self):
        result = self.metadata({"project ball": ["0,1,50", "0,1,30", "67,1,-10"]},
                               **{"project ball": ["0,1,80", "0,1,60", "0,67,150"],
                                  "add ball": ["0 0 0 0 65 -1 0 0 0 0 10 0 0"]})["anatomy"]
        self.assertEqual(result["juvenile"]["projections"], [
            {"anchor": 0, "target": 1, "percent": 50}, {"anchor": 0, "target": 1, "percent": 30},
            {"anchor": 67, "target": 1, "percent": -10},
        ])
        self.assertEqual(result["adult"]["projections"][-1], {"anchor": 0, "target": 67, "percent": 150})

    def test_project_ball_rejects_endpoints_requiring_unimplemented_juvenile_added_list(self):
        with self.assertRaisesRegex(AssetError, "endpoint is outside"):
            self.metadata({"project ball": ["0,67,100"],
                           "add ball": ["0 0 0 0 65 -1 0 0 0 0 10 0 0"]})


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


class AddedAnatomyTests(unittest.TestCase):
    def row(self, parent=0, x=1, size=10, fuzz=2):
        return f"{parent},{x},2,3,65,-1,0,{fuzz},0,-1,{size},0,0,-1"

    def test_missing_inherits_resolved_overrides_but_replacement_resets_own_size(self):
        adult = added_anatomy_specs({"add ball": [self.row()], "ball size override": ["67,20"]}, 67)
        self.assertEqual(adult[0]["sizeValue"], 20)
        self.assertEqual(added_anatomy_specs({}, 67, adult), adult)
        inherited = added_anatomy_specs({"ball size override": ["67,-1", "67,30"]}, 67, adult)
        self.assertEqual(inherited[0]["sizeValue"], 30)
        self.assertEqual(adult[0]["sizeValue"], 20)
        replaced = added_anatomy_specs({"add ball": [self.row(x=4, size=12)]}, 67, adult)
        self.assertEqual(replaced[0]["sizeValue"], 12)
        self.assertEqual(added_anatomy_specs({"add ball": []}, 67, adult), [])

    def test_chains_flatten_in_source_order_before_averaging(self):
        result = added_anatomy_specs({"add ball": [self.row(parent=4), self.row(parent=67, x=-3),
                                                 self.row(parent=68, x=5)]}, 67)
        self.assertEqual([row["parent"] for row in result], [4, 4, 4])
        self.assertEqual([row["offset"] for row in result], [[1, 2, 3], [-2, 4, 6], [3, 6, 9]])
        self.assertEqual(result[2]["fuzz"], 2)

    def test_signed_own_size_and_fuzz_are_not_clamped_or_treated_as_missing(self):
        result = added_anatomy_specs({"add ball": [self.row(size=-(1 << 31), fuzz=(1 << 31) - 1)]}, 67)
        self.assertEqual(result[0]["sizeValue"], -(1 << 31))
        self.assertEqual(result[0]["fuzz"], (1 << 31) - 1)

    def test_invalid_parent_fields_overrides_and_flattened_bounds_fail(self):
        for sections in ({"add ball": ["0,1"]}, {"add ball": [self.row(parent=67)]},
                         {"add ball": [self.row(x=1.5)]}, {"add ball": [self.row(fuzz=1 << 31)]},
                         {"add ball": [self.row(x=32767), self.row(parent=67, x=1)]},
                         {"add ball": [] ,"ball size override": ["67,20"]},
                         {"add ball": [self.row()] * 446}):
            with self.subTest(sections=sections), self.assertRaises(AssetError):
                added_anatomy_specs(sections, 67)
        for count in (0, 257, True):
            with self.assertRaises(AssetError):
                added_anatomy_specs({}, count)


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
    def test_explicit_seeded_variations_feed_existing_scale_parsing(self):
        data = b"[Default Scales]\n#2\n150\n175\n#1\n200\n210\n##\n"
        self.assertEqual(default_scale_specs(lnz_sections(data)), {"points": 100, "balls": 130})
        self.assertEqual(default_scale_specs(lnz_sections(data, variation_seed=0)), {"points": 150, "balls": 175})
        self.assertEqual(default_scale_specs(lnz_sections(data, variation_seed=1)), {"points": 200, "balls": 210})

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


class RawFrameDataTests(unittest.TestCase):
    def fixture(self, species="cat"):
        store = object.__new__(AssetStore)
        store.breeds = {"test": (species, Path("Fixture.cat"))}
        store.resource_root = Path("Resource")
        data = bytearray(132)
        struct.pack_into("<IH", data, 0, len(data), 15)
        struct.pack_into("<6hH3h2H", data, 84, -1, 2, -3, 4, -5, 6, 0xffff, -32768, 0, 32767, 0x80ff, 0xff7f)
        struct.pack_into("<6hH3h2H", data, 108, 1, 2, 3, 4, 5, 6, 3, 100, -200, 300, 0, 0)
        return store, bytes(data)

    def test_raw_frame_data_preserves_original_bytes_offsets_and_provenance(self):
        for species, container in (("cat", "Catz 5 Rez.dll"), ("dog", "Dogz 5 Rez.dll")):
            store, data = self.fixture(species)
            with (patch("server.petz.assets.animation_directory", return_value=([10], [[84, 108]])),
                  patch.object(store, "pe") as pe):
                pe.return_value.get.side_effect = [b"BHD", data]
                result = store.raw_frame_data("test", 0)
                self.assertEqual(b64decode(result["encoded"]), data)
                self.assertEqual(result["frameOffsets"], [84, 108])
                self.assertEqual(result["ballCount"], 1)
                self.assertEqual(result["sha256"], sha256(data).hexdigest())
                self.assertEqual(result["source"], {"container": container, "resource": f"{species.upper()}0"})
                pe.assert_called_once_with(Path("Resource") / container)

    def test_raw_frame_directory_preserves_bytes_and_provenance(self):
        data = bytearray(54)
        struct.pack_into("<4H", data, 0, 46, 14, 15, 1)
        struct.pack_into("<4H", data, 38, 65535, 2, 1, 2)
        struct.pack_into("<2I", data, 46, 84, 108)
        for species, container in (("cat", "Catz 5 Rez.dll"), ("dog", "Dogz 5 Rez.dll")):
            store, _ = self.fixture(species)
            with patch.object(store, "pe") as pe:
                pe.return_value.get.return_value = bytes(data)
                result = store.raw_frame_directory("test")
                self.assertEqual(b64decode(result["encoded"]), data)
                self.assertEqual((result["ballCount"], result["groupCount"], result["frameCount"]), (1, 2, 2))
                self.assertEqual(result["sha256"], sha256(data).hexdigest())
                self.assertEqual(result["source"], {"container": container, "resource": species.upper()})
                pe.return_value.get.assert_called_once_with("BHD", species.upper())

    def test_raw_frame_directory_rejects_malformed_data(self):
        store, _ = self.fixture()
        for data in (b"", bytes(38), struct.pack("<4H", 40, 14, 14, 1)):
            with patch.object(store, "pe") as pe:
                pe.return_value.get.return_value = data
                with self.assertRaises(AssetError):
                    store.raw_frame_directory("test")

    def test_individual_raw_resources_preserve_group_payloads_in_first_selection_order(self):
        directory = bytearray(62)
        struct.pack_into("<4H", directory, 0, 50, 14, 15, 1)
        struct.pack_into("<6H", directory, 38, 10, 4, 1, 1, 2, 3)
        struct.pack_into("<3I", directory, 50, 84, 108, 84)
        for species in ("cat", "dog"):
            store, data = self.fixture(species)
            with patch.object(store, "pe") as pe:
                pe.return_value.get.side_effect = lambda kind, name: bytes(directory) if kind == "BHD" else data
                expected_directory = store.raw_frame_directory("test")
                expected_groups = [store.raw_frame_data("test", group) for group in (3, 0, 2)]
                with patch.object(store, "raw_frame_data", wraps=store.raw_frame_data) as read:
                    result = store.individual_raw_resources("test", [2, 0, 2, 1, 0])
                self.assertEqual(result, {"directory": expected_directory, "groups": expected_groups})
                self.assertEqual([call.args for call in read.call_args_list],
                                 [("test", 3), ("test", 0), ("test", 2)])
                for invalid in (-1, 3, True, 0.5, "0", None):
                    with self.subTest(species=species, invalid=invalid), self.assertRaises(AssetError):
                        store.individual_raw_resources("test", [invalid])

    def test_raw_frame_directory_bounds_binary_size_before_parsing(self):
        store, _ = self.fixture()
        with patch.object(store, "pe") as pe, patch("server.petz.assets.animation_directory") as parse:
            pe.return_value.get.return_value = bytes(1024 * 1024 + 1)
            with self.assertRaisesRegex(AssetError, "1 MiB"):
                store.raw_frame_directory("test")
            parse.assert_not_called()

    def test_raw_frame_data_rejects_invalid_animation_types_and_indices(self):
        store, _ = self.fixture()
        with (patch("server.petz.assets.animation_directory", return_value=([10], [[84]])),
              patch.object(store, "pe")):
            for animation in (-1, 1, True, 0.5, "0"):
                with self.subTest(animation=animation), self.assertRaisesRegex(AssetError, "outside"):
                    store.raw_frame_data("test", animation)

    def test_raw_frame_data_reuses_structural_animation_validation(self):
        store, data = self.fixture()
        for malformed in (data[:-1], data[:4] + b"\x0e\0" + data[6:]):
            with (patch("server.petz.assets.animation_directory", return_value=([10], [[84, 108]])),
                  patch.object(store, "pe") as pe):
                pe.return_value.get.side_effect = [b"BHD", malformed]
                with self.assertRaisesRegex(AssetError, "Unsupported or truncated"):
                    store.raw_frame_data("test", 0)

    def test_raw_frame_data_rejects_out_of_bounds_frame_offsets(self):
        store, data = self.fixture()
        with (patch("server.petz.assets.animation_directory", return_value=([10], [[130]])),
              patch.object(store, "pe") as pe):
            pe.return_value.get.side_effect = [b"BHD", data]
            with self.assertRaises(AssetError):
                store.raw_frame_data("test", 0)

    def test_raw_frame_data_bounds_frame_count_before_reading_group(self):
        store, _ = self.fixture()
        with (patch("server.petz.assets.animation_directory", return_value=([10], [[84] * 4097])),
              patch.object(store, "pe") as pe):
            with self.assertRaisesRegex(AssetError, "frame inspection limit"):
                store.raw_frame_data("test", 0)
            pe.return_value.get.assert_called_once_with("BHD", "CAT")

    def test_raw_frame_data_bounds_binary_size(self):
        store, _ = self.fixture()
        with (patch("server.petz.assets.animation_directory", return_value=([10], [[84]])),
              patch.object(store, "pe") as pe):
            pe.return_value.get.side_effect = [b"BHD", bytes(16 * 1024 * 1024 + 1)]
            with self.assertRaisesRegex(AssetError, "16 MiB"):
                store.raw_frame_data("test", 0)


class FormatTests(unittest.TestCase):
    def test_seeded_lnz_choices_use_reverse_letter_table_from_seed_plus_one(self):
        values = [3095, 73, 38, 975, 3651, 8097, 1359, 1206, 2985, 748, 122, 2490, 4206,
                  5820, 7036, 1426, 6116, 6740, 7339, 2869, 3931, 4792, 6625, 1583, 4616, 10]
        rows = ["[Choices]"]
        for index, value in enumerate(values):
            letter = chr(ord("A") + index)
            rows.extend((f"#8192.{letter}", f"#{value + 1}", letter, "##"))
        data = ("\n".join(rows) + "\n").encode("ascii")
        self.assertEqual(lnz_sections(data, variation_seed=0)["choices"], list("ABCDEFGHIJKLMNOPQRSTUVWXYZ"))
        self.assertEqual(lnz_sections(data)["choices"], [])

    def test_seeded_lnz_indexed_and_sequential_choices_share_a_cache_but_not_letter_draws(self):
        rows = ["[Choices]"]
        for selector, value, label in ((".3", 609, "indexed"), (".A", 3095, "letter"),
                                        ("", 9, "first"), ("", 1929, "second"),
                                        (".0", 9, "reused"), (".a", 3095, "lowercase"),
                                        ("", 5309, "third")):
            rows.extend((f"#8192{selector}", f"#{value + 1}", label, "##"))
        data = "\n".join(rows).encode("ascii")
        self.assertEqual(lnz_sections(data, variation_seed=0)["choices"],
                         ["indexed", "letter", "first", "second", "reused", "lowercase", "third"])
        self.assertEqual(lnz_sections(data, variation_seed=0), lnz_sections(data, variation_seed=0))
        self.assertEqual(lnz_sections(b"[Choices]\n#1\nfixed\n##\n#7\n#5\nnext\n##",
                                     variation_seed=0)["choices"], ["fixed", "next"])

    def test_seeded_lnz_choices_preserve_native_branch_labels_and_section_boundaries(self):
        data = (b"#8192\n[First]\n#2\nselected\n#1.rust\nignored\n##\n"
                b"[First]\n#1.A\nignored duplicate\n##\n#1\nignored draw\n##\n"
                b"[Second]\n#8192\n#5310\nthird sample\n##\n"
                b"[Across]\n#2\n[Next]\nselected across header\n#1\nignored across header\n##\n"
                b"\n#1\norphan\n[Last]\n#1\nlast\n##\n")
        sections = lnz_sections(data, variation_seed=0)
        self.assertEqual(sections["first"], ["selected"])
        self.assertEqual(sections["second"], ["third sample"])
        self.assertEqual(sections["across"], [])
        self.assertEqual(sections["next"], ["selected across header"])
        self.assertEqual(sections["last"], ["last"])
        self.assertEqual(lnz_sections(b"[One]\n#2\nselected\n\n#1\n[Two]\nstill selected",
                                     variation_seed=0), {"one": ["selected"], "two": ["still selected"]})

    def test_seeded_lnz_seed_wrap_and_index_budget(self):
        for seed, selector, value in ((1, ".A", 5860), (0xffffffff, ".A", 330),
                                      (0xffffffff, "", 8)):
            with self.subTest(seed=seed, selector=selector):
                data = f"[Choice]\n#8192{selector}\n#{value + 1}\nselected\n##".encode("ascii")
                self.assertEqual(lnz_sections(data, variation_seed=seed)["choice"], ["selected"])
        self.assertEqual(lnz_sections(b"[Choice]\n#1.65535\nselected\n##", variation_seed=0),
                         {"choice": ["selected"]})
        for seed in (-1, 0x100000000, True, 1.0, "1"):
            with self.subTest(seed=seed):
                self.assertRaisesRegex(AssetError, "seed", lnz_sections,
                                       b"[Choice]\n#1\nselected\n##", variation_seed=seed)
        for directive in (b"#0", b"#-2", b"#2147483648", b"#999999999999", b"#2.",
                          b"#2.-1", b"#2.65536", b"#2.999999999999"):
            with self.subTest(directive=directive), self.assertRaisesRegex(AssetError, "line 2"):
                lnz_sections(b"[Choice]\n" + directive + b"\nrow\n##", variation_seed=0)

    def test_lnz_blank_lines_close_sections_but_comments_do_not(self):
        sections = lnz_sections(
            b"[Move]\r\n1, 2, 3, 4\r\n ; explanation\r\n// explanation\r\n"
            b"2, 3, 4, 5\r\n \t\r\n9, 9, 9, 9\r\n[Breed Name]\r\nExample\r\n")
        self.assertEqual(sections["move"], ["1, 2, 3, 4", "2, 3, 4, 5"])
        self.assertEqual(sections["breed name"], ["Example"])

    def test_lnz_first_section_wins_including_empty_and_variation_filtered_sections(self):
        for first, expected in ((b"1, 2, 3, 4\n", ["1, 2, 3, 4"]), (b"", []),
                                (b"#2\n1, 2, 3, 4\n#1\n5, 6, 7, 8\n##\n", [])):
            with self.subTest(first=first):
                sections = lnz_sections(b"[Move]\n" + first + b"[Move]\n9, 9, 9, 9\n[Breed Name]\nExample\n")
                self.assertEqual(sections["move"], expected)
                self.assertEqual(sections["breed name"], ["Example"])

    def test_lnz_inline_comment_markers_preserve_single_slashes(self):
        sections = lnz_sections(
            b"[Breed Name] // heading\nExample // description ; more\n"
            b"[Texture List]\nbody/coat.bmp ; description // more\n"
            b"[Thin/Fat]\n0, 1, 2 // variation # marker\n")
        self.assertEqual(sections["breed name"], ["Example"])
        self.assertEqual(sections["texture list"], ["body/coat.bmp"])
        self.assertEqual(sections["thin/fat"], ["0, 1, 2"])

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
        for head in (cat, dog):
            self.assertEqual(len(head["bodyAreas"]), 67)
            self.assertEqual(head["bodyAreas"][head["pivot"]], 8)
            self.assertEqual(head["balls"], [i for i, value in enumerate(head["bodyAreas"])
                                           if value in (8, 11, 12, 14, 15, 16, 17, 18, 20)])

    def test_body_area_ids_keep_original_categories_and_unnamed_slot(self):
        groups = ("body", "right leg", "left leg", "right hand", "left hand", "right foot",
                  "left foot", "head", "right arm", "left arm", "right ear", "left ear",
                  "tail", "whisker", "jowlz", "right brow", "left brow", "extra", "extra head")
        sections = self.sections(**{"lnz version": ["2"],
                                   **{f"{name} balls": [str(i)] for i, name in enumerate(groups)}})
        for species in ("cat", "dog"):
            head = head_specs(sections, species, [20] * 67)
            self.assertEqual(head["bodyAreas"][:19], [*range(1, 16), 17, 18, 19, 20])
            self.assertEqual(head["balls"], [i for i, value in enumerate(head["bodyAreas"])
                                           if value in (8, 11, 12, 14, 15, 16, 17, 18, 20)])
            head["bodyAreas"][0] = 20
            self.assertEqual(head_specs(sections, species, [20] * 67)["bodyAreas"][0], 1)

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
        self.assertEqual([head["bodyAreas"][i] for i in (3, 6, 24)], [20, 14, 19])
        sections["lnz version"] = ["1"]
        head = head_specs(sections, "cat", [20] * 67)
        self.assertNotIn(3, head["balls"])
        self.assertIn(24, head["balls"])
        self.assertEqual([head["bodyAreas"][i] for i in (3, 6, 24)], [1, 14, 8])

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


class HeadRotationSpecTests(unittest.TestCase):
    def metadata(self, species="cat", *, master=None, sections=None, lines=(), whiskers=()):
        sections = sections or {}
        additions = sections.get("add ball", [])
        model = {"species": species, "baseBallCount": 67,
                 "balls": [{} for _ in range(67)] + [{"parent": int(numbers(row)[0])} for row in additions],
                 "lines": [{"start": a, "end": b} for a, b in lines],
                 "whiskers": [{"start": a, "end": b} for a, b in whiskers]}
        head = head_specs({"ballz info": ["65 -1 -1 0 0 0 0 0"] * 67, **sections}, species, [20] * 67)
        master = {"key balls": ["24", "6", "36"]} if master is None else master
        return head_rotation_specs(master, sections, model, head)

    @staticmethod
    def added(parent, area=0):
        return f"{parent} 1 2 3 65 -1 -1 0 0 0 10 {area} 0 -1"

    def test_neck_not_enlargement_pivot_and_key_list_replacement(self):
        self.assertEqual(self.metadata()["pivot"], 36)
        self.assertEqual(self.metadata("dog", master={"key balls": ["52", "50", "54"]})["pivot"], 54)
        self.assertEqual(self.metadata(sections={"key balls": ["24", "6", "7 neck"]})["pivot"], 7)
        for rows in ([], ["24"], ["24", "6"], ["24", "6", "-1"]):
            self.assertIsNone(self.metadata(sections={"key balls": rows})["pivot"])
        self.assertIsNone(self.metadata(master={})["pivot"])
        for value in ("67", "-2", "1.5", "nan"):
            with self.subTest(value=value), self.assertRaises(AssetError):
                self.metadata(sections={"key balls": ["24", "6", value]})

    def test_added_inheritance_explicit_categories_and_chains(self):
        for area in range(21):
            result = self.metadata(sections={"add ball": [self.added(3, area)]})
            self.assertEqual(67 in result["balls"], area in (8, 11, 12, 14, 15, 16, 17, 18, 20))
        result = self.metadata(sections={"add ball": [self.added(24), self.added(67), self.added(24, 1)]})
        self.assertIn(67, result["balls"])
        self.assertIn(68, result["balls"])
        self.assertNotIn(69, result["balls"])

    def test_added_head_connections_use_reverse_order_before_base_overrides(self):
        rows = {"add ball": [self.added(24)]}
        self.assertNotIn(67, self.metadata(sections=rows, lines=[(67, 43)])["balls"])
        self.assertIn(67, self.metadata(sections=rows, lines=[(67, 3)])["balls"])
        self.assertNotIn(67, self.metadata(sections=rows, lines=[(67, 43), (67, 8)])["balls"])
        self.assertIn(67, self.metadata(sections=rows, lines=[(67, 8), (67, 43)])["balls"])
        overridden = self.metadata(sections={**rows, "lnz version": ["2"], "extra balls": ["24", "67"]})
        self.assertNotIn(24, overridden["balls"])
        self.assertIn(67, overridden["balls"])
        self.assertIn(67, self.metadata(sections={"add ball": [self.added(3)]}, whiskers=[(4, 67)])["balls"])

    def test_invalid_added_categories_and_parents_fail(self):
        for area in (-1, 21, 0.5, "nan"):
            with self.subTest(area=area), self.assertRaises(AssetError):
                self.metadata(sections={"add ball": [self.added(3, area)]})
        with self.assertRaises(AssetError):
            self.metadata(sections={"add ball": [self.added(67)]})


class FrameCompositionSpecTests(unittest.TestCase):
    def test_stock_size_categories_and_jaw_tongue_roles(self):
        for species, keys, maximum, tongue in [
            ("cat", ["24", "6", "36", "-1", "55", "56"], [55, 56], None),
            ("dog", ["52", "50", "54", "53", "63", "64"], [63, 64], {"jaw": 53, "first": 63, "second": 64}),
        ]:
            result = frame_composition_specs({"key balls": keys}, {}, {"species": species, "baseBallCount": 67})
            self.assertEqual(result, {"maxSizeBalls": maximum, "tongue": tongue})

    def test_breed_key_list_replaces_not_merges_and_disabled_roles_are_explicit(self):
        model = {"species": "dog", "baseBallCount": 67}
        master = {"key balls": ["52", "50", "54", "53", "63", "64"]}
        result = frame_composition_specs(master, {"key balls": ["52", "50", "54", "10", "11", "12"]}, model)
        self.assertEqual(result["tongue"], {"jaw": 10, "first": 11, "second": 12})
        for rows in ([], ["52", "50", "54", "10"], ["52", "50", "54", "10", "-1", "12"]):
            self.assertIsNone(frame_composition_specs(master, {"key balls": rows}, model)["tongue"])

    def test_invalid_roles_and_skeletons_fail(self):
        model = {"species": "dog", "baseBallCount": 67}
        for role in ("67", "-2", "0.5", "nan"):
            with self.subTest(role=role), self.assertRaises(AssetError):
                frame_composition_specs({"key balls": ["52", "50", "54", role, "63", "64"]}, {}, model)
        for invalid in ({"species": "dog", "baseBallCount": 66}, {"species": "bird", "baseBallCount": 67}):
            with self.assertRaises(AssetError):
                frame_composition_specs({}, {}, invalid)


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


class WhiskerTests(unittest.TestCase):
    def test_two_or_three_columns_preserve_order_and_ignore_authored_color(self):
        self.assertEqual(whisker_specs({"whiskers": ["0,1", "0,2,248", "0,1,-1"]}, 3),
                         [{"start": 0, "end": 1}, {"start": 0, "end": 2}, {"start": 0, "end": 1}])
        self.assertEqual(whisker_specs({}, 3), [])
        self.assertEqual(whisker_specs({"whiskers": []}, 3), [])

    def test_self_pair_terminates_list(self):
        self.assertEqual(whisker_specs({"whiskers": ["0,1", "2,2", "invalid unused row"]}, 3),
                         [{"start": 0, "end": 1}])
        self.assertEqual(len(whisker_specs({"whiskers": ["0,1"] * 16}, 2)), 16)

    def test_malformed_rows_counts_and_references_fail(self):
        for line in ("0", "0,1,2,3", "0,1.5", "-1,1", "0,3", "0,nan", "0,1,2147483648"):
            with self.subTest(line=line), self.assertRaises(AssetError):
                whisker_specs({"whiskers": [line]}, 3)
        for count in (0, 513, True):
            with self.assertRaises(AssetError):
                whisker_specs({}, count)
        with self.assertRaises(AssetError):
            whisker_specs({"whiskers": ["0,1"] * 17}, 3)

    def test_master_inheritance_missing_versus_explicit_empty_and_replacement(self):
        store = object.__new__(AssetStore)
        store.resource_root = Path("Resource")
        source = {"default linez file": [r"\ptzfiles\cat\catmaster.lnz"]}
        with patch.object(store, "pe") as pe:
            pe.return_value.get.return_value = b"[Whiskers]\n0,1\n0,2\n"
            self.assertEqual(store._with_master_whiskers("cat", source)["whiskers"], ["0,1", "0,2"])
            pe.return_value.get.assert_called_once_with("LNZ", "CATMASTER")
            self.assertNotIn("whiskers", source)
        for rows in ([], ["0,2,248"]):
            explicit = {**source, "whiskers": rows}
            with patch.object(store, "pe") as pe:
                self.assertIs(store._with_master_whiskers("cat", explicit), explicit)
                pe.assert_not_called()
        with patch.object(store, "pe") as pe:
            self.assertEqual(store._with_master_whiskers("cat", {}), {})
            pe.assert_not_called()

    def test_unknown_or_unsafe_master_inheritance_fails_without_loading_paths(self):
        store = object.__new__(AssetStore)
        for names in (["dogmaster.lnz"], ["unknown.lnz"], ["catmaster.lnz", "catmaster.lnz"],
                      [r"C:\catmaster.lnz"], [r"..\catmaster.lnz"], ["catmaster.txt"]):
            with self.subTest(names=names), patch.object(store, "pe") as pe, self.assertRaises(AssetError):
                store._with_master_whiskers("cat", {"default linez file": names})
            pe.assert_not_called()

    def test_two_column_whiskers_share_head_and_feet_fixups(self):
        sections = {"ballz info": ["65 -1 -1 0 0 0 0 -1"] * 67, "whiskers": ["4,19"]}
        self.assertIn(19, head_specs(sections, "cat", [31] * 67)["balls"])
        self.assertNotIn(19, feet_specs(sections, "cat", [31] * 67)["balls"])


class PaintballTests(unittest.TestCase):
    def setUp(self):
        self.colors = [f"#{i:02x}{i:02x}{i:02x}" for i in range(256)]
        self.row = "0 50 0 1 .3 29 -1 0 -1 -1 -1"

    def decode(self, row=None):
        return paintball_specs({"paint ballz": [self.row if row is None else row]}, 3, self.colors)[0]

    def test_fields_and_default_projection_preserve_source_direction(self):
        mark = self.decode()
        self.assertEqual(mark, {"ball": 0, "sizePercent": 50, "direction": [0, 1, .3],
                                "colorIndex": 29, "color": "#1d1d1d", "outlineColorIndex": -1,
                                "outlineColor": None, "fuzz": 0, "outline": -1,
                                "colorGroup": -1, "texture": -1, "project": True})
        for flag in (0, 1, -2):
            self.assertEqual(self.decode(f"{self.row} {flag}")["project"], flag != 0)

    def test_paint_color_aliases_are_resolved_without_losing_numeric_indices(self):
        for raw, resolved in ((0, 244), (255, 245), (8, 248), (9, 7), (29, 29)):
            with self.subTest(raw=raw):
                mark = self.decode(f"0 50 0 0 -1 {raw} {raw} 0 3 -1 -1")
                self.assertEqual(mark["colorIndex"], raw)
                self.assertEqual(mark["outlineColorIndex"], raw)
                self.assertEqual(mark["color"], self.colors[resolved])
                self.assertEqual(mark["outlineColor"], self.colors[resolved])
        for outline in (-1, -3, -4):
            self.assertIsNone(self.decode(f"0 50 0 0 -1 29 15 0 {outline} -1 -1")["outlineColor"])

    def test_added_parent_texture_color_group_and_source_order_are_preserved(self):
        sections = {"paint ballz": [self.row, "2 40 -.5 -.7 -.2 45 15 2 -1 1 0 0"],
                    "texture list": ["coat.bmp 1"]}
        before = repr(sections)
        marks = paintball_specs(sections, 3, self.colors)
        self.assertEqual([mark["ball"] for mark in marks], [0, 2])
        self.assertEqual((marks[1]["texture"], marks[1]["colorGroup"], marks[1]["fuzz"]), (0, 1, 2))
        self.assertFalse(marks[1]["project"])
        self.assertEqual(repr(sections), before)

    def test_malformed_unbounded_and_unresolved_records_fail_explicitly(self):
        rows = [
            "0 50 0 1 .3 29 -1 0 -1 -1", self.row + " 0 1",
            "0 50 0 0 0 29 -1 0 -1 -1 -1", "0 50 nan 1 0 29 -1 0 -1 -1 -1",
            "3 50 0 1 0 29 -1 0 -1 -1 -1", "0.5 50 0 1 0 29 -1 0 -1 -1 -1",
            "0 101 0 1 0 29 -1 0 -1 -1 -1", "0 -1 0 1 0 29 -1 0 -1 -1 -1",
            "0 50 0 1 0 -1 -1 0 -1 -1 -1", "0 50 0 1 0 256 -1 0 -1 -1 -1",
            "0 50 0 1 0 29 -2 0 -1 -1 -1", "0 50 0 1 0 29 -1 .5 -1 -1 -1",
            "0 50 0 1 0 29 -1 2147483648 -1 -1 -1", "0 50 0 1 0 29 -1 0 -1 -1 0",
            self.row + " .5",
        ]
        for row in rows:
            with self.subTest(row=row), self.assertRaisesRegex(AssetError, "Paint Ballz"):
                self.decode(row)
        with self.assertRaisesRegex(AssetError, "512"):
            paintball_specs({"paint ballz": [self.row] * 513}, 3, self.colors)
        with self.assertRaisesRegex(AssetError, "palette"):
            paintball_specs({"paint ballz": ["0 50 0 1 0 0 -1 0 -1 -1 -1"]}, 3, self.colors[:244])
        self.assertEqual(paintball_specs({}, 3, self.colors), [])
        self.assertEqual(self.decode("0 0 0 1 0 29 -1 0 -1 -1 -1")["sizePercent"], 0)


class GeometryTests(unittest.TestCase):
    def setUp(self):
        self.sections = {
            "ballz info": ["0 -1 -1 0 -1 0 0 -1", "1 -1 -1 0 -1 0 0 -1"],
            "add ball": ["0 5 -10 15 1 -1 -1 0 -1 -1 8 0 0 -1"],
            "linez": ["0 2 0 -1 -1 1 50 100"],
        }
        self.frames = [[[10, 20, 30], [40, 50, 60]], [[11, 22, 33], [44, 55, 66]]]
        self.colors = ["#111111", "#eeeeee"] + ["#777777"] * 254
        self.colors[244] = "#111111"

    def geometry(self):
        return breed_geometry(self.sections, [20, 30], self.frames, self.colors)

    def test_native_definition_colors_resolve_all_palette_entries_on_balls_and_lines(self):
        self.colors = [f"#{i:02x}1234" for i in range(256)]
        for source in range(256):
            expected = {0: 244, 255: 245, 8: 248, 9: 7}.get(source, source)
            with self.subTest(source=source):
                self.sections["ballz info"][0] = f"{source} {source} -1 0 0 0 0 -1"
                self.sections["add ball"] = [f"0 5 -10 15 {source} {source} -1 0 -1 0 8 0 0 -1"]
                self.sections["linez"] = [f"0 2 0 {source} {source} {source} 50 100"]
                model = self.geometry()
                for ball in (model["balls"][0], model["balls"][2]):
                    self.assertEqual(ball["colorIndex"], expected)
                    self.assertEqual(ball["color"], self.colors[expected])
                    self.assertEqual(ball["outlineColor"], self.colors[expected])
                line = model["lines"][0]
                self.assertEqual(line["colorIndex"], expected)
                self.assertIsNone(line["textureBall"])
                for field in ("color", "leftColor", "rightColor"):
                    self.assertEqual(line[field], self.colors[expected])

    def test_native_definition_aliases_preserve_outline_absence_and_endpoint_inheritance(self):
        self.colors = [f"#{i:02x}1234" for i in range(256)]
        self.sections["add ball"] = ["0 5 -10 15 8 -1 -1 0 -1 -1 8 0 0 -1"]
        for selector, owner, expected in ((-1, 0, 244), (-2, 2, 248)):
            with self.subTest(selector=selector):
                self.sections["linez"] = [f"0 2 0 {selector} -1 -1 50 100"]
                model = self.geometry()
                self.assertTrue(all(ball["outlineColor"] is None for ball in model["balls"]))
                line = model["lines"][0]
                self.assertEqual(line["colorIndex"], selector)
                self.assertEqual(line["textureBall"], owner)
                self.assertEqual(line["color"], self.colors[expected])
                self.assertIsNone(line["leftColor"])
                self.assertIsNone(line["rightColor"])

    def test_native_definition_colors_reject_invalid_values_and_missing_resolved_entries(self):
        for section, field in (("ballz info", 0), ("ballz info", 1), ("add ball", 4),
                               ("add ball", 5), ("linez", 3), ("linez", 4), ("linez", 5)):
            original = self.sections[section][0]
            for value in ("-3", "256", "0.5", "255.5", "nan", "inf"):
                with self.subTest(section=section, field=field, value=value):
                    row = original.split()
                    row[field] = value
                    self.sections[section][0] = " ".join(row)
                    with self.assertRaises(AssetError):
                        self.geometry()
            self.sections[section][0] = original
        self.colors = self.colors[:244]
        with self.assertRaisesRegex(AssetError, "palette"):
            self.geometry()

    def test_added_ball_preserves_ids_and_follows_frames(self):
        model = self.geometry()
        self.assertEqual(model["baseBallCount"], 2)
        self.assertEqual(len(model["balls"]), 3)
        self.assertEqual(model["frames"][0][2], [15, 10, 45])
        self.assertEqual(model["frames"][1][2], [16, 12, 48])
        self.assertEqual(model["balls"][2]["radius"], 4)
        self.assertEqual(len(self.frames[0]), 2)

    def test_whisker_tips_keep_coordinates_color_and_radius_but_are_classified_separately(self):
        self.sections["whiskers"] = ["0,1,0", "0,2,0"]
        model = self.geometry()
        self.assertEqual(model["whiskers"], [{"start": 0, "end": 1}, {"start": 0, "end": 2}])
        self.assertNotIn("whiskerTip", model["balls"][0])
        for index, radius in ((1, 15), (2, 4)):
            self.assertTrue(model["balls"][index]["whiskerTip"])
            self.assertEqual(model["balls"][index]["color"], "#eeeeee")
            self.assertEqual(model["balls"][index]["radius"], radius)
        self.assertEqual(model["frames"][0][1], [40, 50, 60])
        self.assertEqual(len(model["lines"]), 1)

    def test_hidden_parent_still_drives_children(self):
        self.sections["omissions"] = ["0 hidden parent"]
        self.assertFalse(self.geometry()["balls"][0]["visible"])
        self.assertTrue(self.geometry()["balls"][0]["omitted"])
        self.assertTrue(self.geometry()["balls"][2]["visible"])
        self.assertFalse(self.geometry()["balls"][2]["omitted"])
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
        self.assertFalse(self.geometry()["balls"][2]["omitted"])
        self.sections["omissions"] = ["2"]
        self.assertTrue(self.geometry()["balls"][2]["omitted"])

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
        self.assertEqual(line["textureBall"], 0)
        self.assertIsNone(line["leftColor"])
        self.assertEqual(line["rightColor"], "#eeeeee")
        self.assertFalse(line["drawAfter"])

    def test_paintballs_preserve_base_and_added_parents_in_geometry(self):
        self.sections["paint ballz"] = ["0 50 0 0 -1 1 -1 0 -1 -1 -1",
                                       "2 60 0 1 0 1 -1 2 -1 -1 -1 0"]
        model = self.geometry()
        self.assertEqual([mark["ball"] for mark in model["paintballs"]], [0, 2])
        self.assertEqual(model["paintballs"][1]["color"], "#eeeeee")
        self.assertFalse(model["paintballs"][1]["project"])

    def test_explicit_line_color_and_extra_fields_preserved(self):
        self.sections["linez"] = ["0 2 0 1 -1 -1 0 100 75 12"]
        line = self.geometry()["lines"][0]
        self.assertEqual(line["color"], "#eeeeee")
        self.assertIsNone(line["textureBall"])
        self.assertEqual(line["extra"], [75, 12])
        self.assertEqual(line["startWidth"], 0)
        self.assertTrue(line["drawAfter"])

    def test_line_coat_inheritance_preserves_start_end_and_explicit_color(self):
        for endpoint in (1, 2):
            for selector, owner in ((-1, 0), (-2, endpoint), (0, None), (1, None)):
                with self.subTest(endpoint=endpoint, selector=selector):
                    self.sections["linez"] = [f"0 {endpoint} 0 {selector} -1 -1 100 100"]
                    model = self.geometry()
                    line = model["lines"][0]
                    self.assertEqual(line["textureBall"], owner)
                    self.assertEqual(line["colorIndex"], 244 if selector == 0 else selector)
                    self.assertEqual(line["color"], model["balls"][owner]["color"] if owner is not None
                                     else ["#111111", "#eeeeee"][selector])

    def test_line_layering_header_and_tenth_field_override(self):
        for before in (0, 1, -2):
            self.sections["draw linez before ballz"] = [str(before)]
            for override, expected in ((None, before == 0), (-1, before == 0), (0, False), (1, True), (-2, True)):
                with self.subTest(before=before, override=override):
                    self.sections["linez"] = ["0 2 0 -1 -1 1 50 100 0" +
                                              ("" if override is None else f" {override}")]
                    self.assertEqual(self.geometry()["lines"][0]["drawAfter"], expected)

    def test_invalid_line_layering_header_is_rejected(self):
        for rows in ([], ["0", "1"], ["1 0"], ["0.5"], ["2147483648"], ["nan"]):
            with self.subTest(rows=rows), self.assertRaisesRegex(AssetError, "Draw Linez Before Ballz"):
                self.sections["draw linez before ballz"] = rows
                self.geometry()

    def test_invalid_line_layering_override_is_rejected(self):
        for value in ("0.5", "2147483648", "-2147483649"):
            with self.subTest(value=value), self.assertRaisesRegex(AssetError, "draw-after"):
                self.sections["linez"] = [f"0 2 0 -1 -1 1 50 100 0 {value}"]
                self.geometry()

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

    def test_head_body_areas_match_original_executable_tables_and_parsed_overrides(self):
        pe = PeFile(Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe")
        self.assertEqual(sha256(pe.data).hexdigest(),
                         "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab")
        table = pe.rva_offset(0x5aaa98 - 0x400000, 21 * 8)
        flags, groups = [], {}
        for area in range(21):
            name, flag = unpack(pe.data, "<II", table + area * 8)
            flags.append(flag)
            if name:
                start = pe.rva_offset(name - 0x400000, 1)
                label = pe.data[start:pe.data.index(b"\0", start)].decode("ascii")
                groups[area] = label[1:-1].lower()
        for key, (species, _) in self.store.breeds.items():
            for seed in (None, 0, 1234):
                with self.subTest(breed=key, seed=seed):
                    start = pe.rva_offset((0x5aab44 if species == "cat" else 0x5aad5c) - 0x400000, 67 * 8)
                    expected = [unpack(pe.data, "<i", start + i * 8)[0] for i in range(67)]
                    _, sections = self.store.breed_definition(key, variation_seed=seed)
                    sections = self.store._with_master_whiskers(species, sections, variation_seed=seed)
                    version = int(sections.get("lnz version", ["1"])[0])
                    if version > 1:
                        for area, name in groups.items():
                            for row in sections.get(name, []):
                                ball = int(numbers(row)[0])
                                if ball < 67:
                                    expected[ball] = area
                    for whisker in whisker_specs(sections, 512):
                        if whisker["end"] < 67:
                            expected[whisker["end"]] = 14
                    model = self.store.texture_model(key, 0, variation_seed=seed)
                    self.assertEqual(model["head"]["bodyAreas"], expected)
                    self.assertEqual(model["head"]["balls"], [i for i, area in enumerate(expected) if flags[area]])
                    self.assertEqual(model["head"]["pivot"], 24 if species == "cat" else 52)

    def test_unseeded_outputs_change_only_native_added_ball_outline_aliases(self):
        digest, previous = sha256(), sha256()
        resolved, changed = 0, 0
        for key in sorted(self.store.breeds):
            _, sections = self.store.breed_definition(key)
            colors = self.store.breed_palette(key)
            aliases = [i for i, row in enumerate(sections["add ball"]) if numbers(row)[5] == 0]
            for result in (self.store.model(key, 0), self.store.texture_model(key, 0),
                           self.store.age_scales(key), self.store.age_anatomy(key)):
                if "bodyAreas" in result.get("head", {}):
                    result = {**result, "head": {k: v for k, v in result["head"].items() if k != "bodyAreas"}}
                encoded = json.dumps(result, sort_keys=True, separators=(",", ":"))
                digest.update(encoded.encode())
                old = json.loads(encoded)
                if "balls" in old:
                    balls = old["balls"] + old.get("attachments", {}).get("balls", [])
                    for index in aliases:
                        ball = balls[old["baseBallCount"] + index]
                        self.assertEqual(ball["outlineColor"], "#000000")
                        changed += ball["outlineColor"] != colors[0]
                        ball["outlineColor"] = colors[0]
                        resolved += 1
                previous.update(json.dumps(old, sort_keys=True, separators=(",", ":")).encode())
        self.assertEqual(resolved, 840 * 2)
        self.assertEqual(changed, 488 * 2)
        self.assertEqual(digest.hexdigest(), "de1d0ba6572a5d4fe118a0a9d979cc899e2b02e53d26a34f28746bfc25754f66")
        self.assertEqual(previous.hexdigest(), "067fe3defe8fc816e49c193e745cca1d3b7a62bfda80b09b7eff2992c529cc3f")

    def test_explicit_seed_reaches_geometry_materials_age_and_master_readers(self):
        key = next(key for key, (_, path) in self.store.breeds.items() if path.stem == "Tabby")
        adult, sections = self.store.breed_definition(key)
        juvenile = self.store.age_scales(key)["source"]["juvenile"]
        pe = self.store.pe(self.store.breeds[key][1])
        original_get = pe.get
        master_pe = self.store.pe(self.store.resource_root / "Catz 5 Rez.dll")
        original_master_get = master_pe.get
        master_data = (b"[Default Glue Ball]\n#2.0\n1\n#1\n2\n##\n\n" +
                       original_master_get("LNZ", "CATMASTER"))
        rows = [numbers(row) for row in sections["ballz info"]]
        choices = []
        for color in (25, 65):
            choices.append("\n".join(",".join(map(str, [color, *row[1:]] if i == 0 else row))
                                     for i, row in enumerate(rows)))
        adult_prefix = ("[Default Scales]\n#2.0\n150\n175\n#1\n200\n210\n##\n\n"
                        f"[Ballz Info]\n#2.0\n{choices[0]}\n#1\n{choices[1]}\n##\n\n"
                        "[Move]\n#2.0\n0,13,0,0\n#1\n0,23,0,0\n##\n\n").encode("cp1252")
        juvenile_prefix = b"[Default Scales]\n#2.0\n90\n95\n#1\n100\n105\n##\n\n"

        def fixture(kind, name):
            data = original_get(kind, name)
            if kind == "LNZ":
                if name == adult.name:
                    return adult_prefix + data
                if name == juvenile:
                    return juvenile_prefix + data
            return data

        def master_fixture(kind, name):
            return master_data if (kind, name) == ("LNZ", "CATMASTER") else original_master_get(kind, name)

        with (patch.object(pe, "get", side_effect=fixture),
              patch.object(master_pe, "get", side_effect=master_fixture)):
            for seed, color, move, scales, child in (
                (0, 25, 13, {"points": 150, "balls": 175}, {"points": 90, "balls": 95}),
                (1, 65, 23, {"points": 200, "balls": 210}, {"points": 100, "balls": 105}),
            ):
                with self.subTest(seed=seed), patch("server.petz.assets.lnz_sections", wraps=lnz_sections) as parser:
                    model = self.store.texture_model(key, 0, variation_seed=seed)
                    master_calls = [call for call in parser.call_args_list if call.args[0] == master_data]
                    self.assertTrue(master_calls)
                    self.assertTrue(all(call.kwargs.get("variation_seed") == seed for call in master_calls))
                    self.assertEqual(model["source"]["variationSeed"], seed)
                    self.assertEqual(model["defaultGlueBall"], seed + 1)
                    self.assertEqual(model["balls"][0]["colorIndex"], color)
                    self.assertEqual(model["frames"][0][0][0], model["rawFrames"][0][0][0] + move)
                    self.assertEqual(model["scales"], scales)
                    age = self.store.age_anatomy(key, variation_seed=seed)
                    self.assertEqual((age["adult"], age["juvenile"]), (scales, child))
                    self.assertEqual(age["source"]["variationSeed"], seed)
                    trace = self.store.model(key, frame_ids=[0, 0], variation_seed=seed)
                    self.assertEqual(trace["balls"][0]["colorIndex"], color)
                    self.assertEqual(trace["frames"][0][:67], model["frames"][0])
                    self.assertEqual(trace["frames"][0], trace["frames"][1])
                    self.assertEqual(model, self.store.texture_model(key, 0, variation_seed=seed))
                    self.assertNotIn("random variations are skipped", " ".join(model["limitations"]))

    def test_seeded_models_resolve_all_breeds_and_keep_age_metadata_consistent(self):
        changed = {0: 0, 1: 0, 0xffffffff: 0}
        for key in self.store.breeds:
            plain = self.store.texture_model(key, 0)
            for seed in changed:
                with self.subTest(breed=key, seed=seed):
                    model = self.store.texture_model(key, 0, variation_seed=seed)
                    age = self.store.age_anatomy(key, variation_seed=seed)
                    scales = self.store.age_scales(key, variation_seed=seed)
                    self.assertEqual(model["source"]["variationSeed"], seed)
                    self.assertEqual(age["source"]["variationSeed"], seed)
                    self.assertEqual(age["adult"], model["scales"])
                    self.assertEqual(scales["adult"], age["adult"])
                    self.assertEqual(scales["juvenile"], age["juvenile"])
                    self.assertEqual(age["anatomy"]["adult"]["moves"], model["moves"])
                    self.assertEqual(age["anatomy"]["adult"]["thinFat"], model["sizing"]["thinFat"])
                    self.assertEqual(age["anatomy"]["adult"]["projections"], model["projections"])
                    self.assertEqual(model, self.store.texture_model(key, 0, variation_seed=seed))
                    changed[seed] += any(model[name] != value for name, value in plain.items()
                                         if name not in ("source", "limitations"))
            self.assertEqual(plain, self.store.texture_model(key, 0))
        self.assertEqual(changed, {0: 22, 1: 23, 0xffffffff: 23})

    def test_model_seed_validation_is_not_bypassed_after_a_valid_call(self):
        key = next(iter(self.store.breeds))
        for operation, args in ((self.store.breed_definition, (key,)), (self.store.model, (key,)),
                                (self.store.texture_model, (key, 0)), (self.store.age_scales, (key,)),
                                (self.store.age_anatomy, (key,))):
            operation(*args, variation_seed=0)
            for invalid in (-1, 0x100000000, True, False, 1.0, "1"):
                with self.subTest(operation=operation.__name__, seed=invalid):
                    self.assertRaisesRegex(AssetError, "seed", operation, *args, variation_seed=invalid)

    def test_seeded_breed_rejects_a_texture_list_that_needs_a_seeded_resource_catalog(self):
        key = next(iter(self.store.breeds))
        resource, _ = self.store.breed_definition(key)
        pe = self.store.pe(self.store.breeds[key][1])
        original_get = pe.get

        def fixture(kind, name):
            data = original_get(kind, name)
            if (kind, name) == ("LNZ", resource.name):
                return b"[Texture List]\n#1\nvariant.bmp 0\n##\n\n" + data
            return data

        with patch.object(pe, "get", side_effect=fixture):
            self.assertEqual(self.store.breed_definition(key)[1]["texture list"], [])
            for operation, args in ((self.store.model, (key,)), (self.store.texture_model, (key, 0)),
                                    (self.store.age_scales, (key,)), (self.store.age_anatomy, (key,))):
                with self.subTest(operation=operation.__name__):
                    self.assertRaisesRegex(AssetError, "unchanged Texture List", operation, *args, variation_seed=0)

    def test_explicit_variation_seeds_resolve_all_original_lnz_resources_without_changing_defaults(self):
        resources = changed = different = 0
        for _, path in self.store.breeds.values():
            pe = self.store.pe(path)
            for resource in pe.resources:
                if resource.kind != "LNZ":
                    continue
                with self.subTest(breed=path.name, resource=resource.name):
                    data = pe.get(resource.kind, resource.name)
                    plain = lnz_sections(data)
                    first = lnz_sections(data, variation_seed=0)
                    second = lnz_sections(data, variation_seed=1)
                    wrapped = lnz_sections(data, variation_seed=0xffffffff)
                    self.assertEqual(first.keys(), plain.keys())
                    self.assertEqual(second.keys(), plain.keys())
                    self.assertEqual(wrapped.keys(), plain.keys())
                    self.assertEqual(first, lnz_sections(data, variation_seed=0))
                    self.assertEqual(plain, lnz_sections(data))
                    self.assertTrue(all(not row.startswith("#") for rows in first.values() for row in rows))
                    resources += 1
                    changed += first != plain
                    different += first != second
        self.assertEqual((resources, changed, different), (71, 35, 33))

    def test_all_installed_foot_frames_match_resource_and_decoded_pixel_hashes(self):
        expected = [
            ("C1", [29, 20, 10, 6], "c6f2dc3e672d778fa2cf5660809ef537e806da74bfd75abebd55247e4fcba1c3",
             "5df49f68e36cce9c18b677cf95ede32ac7b15877481df68c932889e061f4714d"),
            ("D1", [139, 121, 86, 49], "8c0fd087794de670f3794411c6eba53c1364e3faed8aedf1e6c968946e582e47",
             "2d57a060917db2b9d2bf10959a5c4244ca3ae55e7c6d113f1b7770062b30be38"),
            ("G1", [106, 95, 69, 49, 97], "94dba002430843efb1228878f93b9ce9a98e61e6602b34282f6416f5a611f435",
             "f6394e35794d8d9689e7536ab2317b7b0303d7267a5f39e0d0363c4c4ebb2adf"),
            ("S1", [94, 81, 58, 16], "4bb7cc0067b88bc9e4b8079ab713bedd9bfdf73fcc710ee38cf8b1e4a2793f95",
             "5f03013e8a49385156bac4f3f70e39a5eb97ada626ec58ff67a60404ad1b8c30"),
            ("W1", [338, 547, 550, 411, 312], "01ef1176ed3f65aa81e63056f7998a21a7f4116bcba5e748d7912f3d3840f2c3",
             "a0e67c812552098f7775d74446182b493fa543cfdfbbf15d25107c1cc5adf778"),
        ]
        for code, counts, resource_hash, pixel_hash in expected:
            with self.subTest(code=code):
                data = self.store.pe(self.store.resource_root / "Petz 5 Rez.dll").get("SPR", f"FOOT_{code}")
                self.assertEqual(sha256(data).hexdigest(), resource_hash)
                frames = self.store.foot_sprite(code)["frames"]
                self.assertEqual([sum(value is not None for value in frame["indices"]) for frame in frames], counts)
                digest = sha256()
                for frame in frames:
                    digest.update(struct.pack(f"<{len(frame['indices'])}H",
                                              *(256 if value is None else value for value in frame["indices"])))
                self.assertEqual(digest.hexdigest(), pixel_hash)

    def test_texture_resource_ids_match_global_bhd_order_without_changing_trace_marker(self):
        for species in ("cat", "dog"):
            key = next(key for key, (kind, _) in self.store.breeds.items() if kind == species)
            container = "Catz 5 Rez.dll" if species == "cat" else "Dogz 5 Rez.dll"
            _, directory = animation_directory(self.store.pe(self.store.resource_root / container).get(
                "BHD", species.upper()))
            for animation in (0, 1, 2):
                with self.subTest(species=species, animation=animation):
                    model = self.store.texture_model(key, animation)
                    first = sum(len(offsets) for offsets in directory[:animation])
                    expected = list(range(first, first + len(directory[animation])))
                    self.assertEqual(model["resourceFrameIds"], expected)
                    data = self.store.pe(self.store.resource_root / container).get("BDT", f"{species.upper()}{animation}")
                    self.assertEqual(model["frameFlags"], [
                        struct.unpack_from("<H", data, offset + 12)[0] for offset in directory[animation]])
                    self.assertEqual(len(expected), len(model["rawFrames"]))
                    self.assertIsNone(model["frameIds"])
                    self.assertEqual(model["animation"], animation)

    def test_reference_anatomy_and_great_dane_attachments(self):
        expected = {
            "cat": ("Catz 5 Rez.dll", [[15, 14], [28, 27]],
                    [24, 6, 36, -1, 55, 56, -1, 37, 3, 2]),
            "dog": ("Dogz 5 Rez.dll", [[32, 8], [38, 14]],
                    [52, 50, 54, 53, 63, 64, 51, 55, 49, 48]),
        }
        for species, (container, eyes, keys) in expected.items():
            with self.subTest(species=species):
                master = lnz_sections(self.store.pe(self.store.resource_root / container).get(
                    "LNZ", f"{species.upper()}MASTER"))
                self.assertEqual([numbers(row) for row in master["eyes"]], eyes)
                self.assertEqual([numbers(row)[0] for row in master["key balls"]], keys)
        for key, (species, path) in self.store.breeds.items():
            with self.subTest(breed=path.stem):
                model = self.store.texture_model(key, 1)
                eyes = expected[species][1]
                self.assertEqual(model["baseBallCount"], 67)
                self.assertEqual(model["headRotation"]["pivot"], expected[species][2][2])
                self.assertEqual(model["shading"]["referenceBalls"],
                                 [6, -1] if path.stem == "Bunny" else [expected[species][2][i] for i in (1, 8)])
                self.assertEqual(model["actorTilt"], {"base": -7, "referenceBall": expected[species][2][1]})
                self.assertEqual(model["depthOrder"], {
                    "headBall": expected[species][2][0],
                    "mouthBalls": [expected[species][2][i] for i in (3, 6, 4, 5)],
                })
                for side, index in (("right", 0), ("left", 1)):
                    self.assertEqual(model["eyes"][side]["ball"], eyes[0][index])
                    self.assertEqual(model["eyes"][side]["iris"], eyes[1][index])
        key = next(key for key, (_, path) in self.store.breeds.items() if path.stem == "Great Dane")
        model = self.store.texture_model(key, 1)
        parents = {67 + index: ball["parent"] for index, ball in enumerate(model["attachments"]["balls"])}
        chart = {77: 6, 78: 30, 79: 6, 80: 30, 81: 6, 82: 30,
                 83: 57, 84: 58, 85: 59, 86: 60, 87: 61, 88: 63,
                 89: 56, 90: 56, 91: 51, 92: 51, 93: 51, 94: 51}
        self.assertEqual({index: parents[index] for index in chart}, chart)

    def test_reference_palette_entries(self):
        expected = {201: "#f4f6d8", 244: "#000000", 245: "#ffffff", 253: "#ff00ff"}
        full_palettes = {"Bunny", "Desert Lynx", "Egyptian Mau", "Honey Bear", "Japanese Bobtail",
                         "Scottish Fold", "German Shepherd", "Golden Retriever", "Jack Russell",
                         "Papillon", "Pig", "Pug", "Sheepdog"}
        for key, (_, path) in self.store.breeds.items():
            with self.subTest(breed=path.stem):
                colors = self.store.breed_palette(key)
                self.assertEqual(len(colors), 256 if path.stem in full_palettes else 255)
                self.assertEqual({index: colors[index] for index in expected}, expected)
                if path.stem in ("Tabby", "Great Dane"):
                    model = self.store.texture_model(key, 1)
                    color = colors[201 if path.stem == "Tabby" else 245]
                    self.assertEqual(model["eyes"]["left"]["color"], color)
                    self.assertEqual(model["eyes"]["right"]["color"], color)

    def individual_fixture(self, species):
        key = next(key for key, (kind, _) in self.store.breeds.items() if kind == species)
        _, definition = self.store.breed_definition(key)
        sections = self.store._with_master_whiskers(species, definition)
        sections = {name: list(rows) for name, rows in sections.items() if name != "default linez file"}
        sections["species"] = ["1" if species == "cat" else "2"]
        return key, sections

    @staticmethod
    def individual_text(sections):
        return "\n".join(f"[{name}]\n" + "\n".join(rows) for name, rows in sections.items())

    def test_individual_appearance_uses_saved_adult_and_complete_juvenile_without_stock_mutation(self):
        for species in ("cat", "dog"):
            key, adult = self.individual_fixture(species)
            original = self.store.texture_model(key, 1)
            row = numbers(adult["ballz info"][0])
            color = (int(row[0]) + 10) % 140 + 10
            row[0] = color
            adult["ballz info"][0] = " ".join(str(int(v)) if v.is_integer() else str(v) for v in map(float, row))
            juvenile = {name: list(rows) for name, rows in adult.items()}
            row[5] += 7
            juvenile["ballz info"][0] = " ".join(str(int(v)) if v.is_integer() else str(v) for v in map(float, row))
            juvenile["default scales"] = ["83", "91"]
            model, rows = self.store.individual_model(key, self.individual_text(adult),
                                                     self.individual_text(juvenile), 1)
            self.assertEqual(model["balls"][0]["colorIndex"], color)
            self.assertEqual(model["palette"], self.store.breed_palette(key))
            self.assertEqual(model["ageScales"]["juvenile"], {"points": 83, "balls": 91})
            anatomy = model["ageScales"]["anatomy"]
            self.assertEqual(anatomy["juvenile"]["sizeOffsets"][0], anatomy["adult"]["sizeOffsets"][0] + 7)
            self.assertEqual(model["source"]["appearance"], "individual-saved-lnz")
            self.assertEqual(rows, adult["texture list"])
            self.assertEqual(self.store.texture_model(key, 1), original)

    def test_individual_definitions_reject_incomplete_inherited_and_unresolved_inputs(self):
        key, sections = self.individual_fixture("cat")
        text = self.individual_text(sections)
        for invalid in ("", "\0", "a" * 262145, "\u2603", None, [],
                        text + "\n# variation\n", text + "\n[Default Linez File]\nexternal.lnz\n"):
            with self.subTest(invalid=str(invalid)[:30]), self.assertRaises(AssetError):
                self.store.individual_model(key, invalid, text, 1)
            with self.assertRaises(AssetError):
                self.store.individual_model(key, text, invalid, 1)
        for name, rows in (("species", ["2"]), ("ballz info", sections["ballz info"][:-1]),
                           ("add ball", ["0 0 0 0 65 -1 0 0 0 0 1 0 0"] * 513)):
            changed = self.individual_text({**sections, name: rows})
            with self.subTest(name=name), self.assertRaises(AssetError):
                self.store.individual_model(key, changed, text, 1)
        with self.assertRaises(AssetError):
            self.store.individual_model(key, text, text, 4095)

    def test_individual_trace_preserves_requested_order_rotations_sizes_and_anatomy(self):
        for species in ("cat", "dog"):
            key, sections = self.individual_fixture(species)
            text = self.individual_text(sections)
            container = "Catz 5 Rez.dll" if species == "cat" else "Dogz 5 Rez.dll"
            _, directory = animation_directory(self.store.pe(self.store.resource_root / container).get("BHD", species.upper()))
            first = sum(len(offsets) for offsets in directory[:1])
            second = first + len(directory[1])
            ids = [second, first, first + 1, second]
            one, _ = self.store.individual_model(key, text, text, 1)
            two, _ = self.store.individual_model(key, text, text, 2)
            trace, _ = self.store.individual_model(key, text, text, frame_ids=ids)
            self.assertIsNone(trace["animation"])
            self.assertEqual(trace["frameIds"], ids)
            self.assertEqual(trace["resourceFrameIds"], ids)
            self.assertIsNot(trace["resourceFrameIds"], ids)
            for field in ("frames", "rawFrames", "frameRotations", "frameHeadings", "frameFlags"):
                self.assertEqual(trace[field], [two[field][0], one[field][0], one[field][1], two[field][0]])
            self.assertEqual(trace["sizing"]["changes"], [two["sizing"]["changes"][0], one["sizing"]["changes"][0],
                                                        one["sizing"]["changes"][1], two["sizing"]["changes"][0]])
            self.assertEqual(trace["ageScales"], one["ageScales"])
            self.assertEqual(trace["attachments"], one["attachments"])
            self.assertEqual(trace["balls"], one["balls"])
            for invalid in ([], [0] * 257, [-1], [True], [10**9]):
                with self.subTest(species=species, invalid=str(invalid)[:40]), self.assertRaises(AssetError):
                    self.store.individual_model(key, text, text, frame_ids=invalid)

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
        populated, records, added_rows, duplicate_rows = 0, 0, 0, 0
        for key, (_, path) in self.store.breeds.items():
            adult, sections = self.store.breed_definition(key)
            juvenile_name = PureWindowsPath(sections["little one"][0]).stem.upper()
            juvenile = lnz_sections(self.store.pe(path).get("LNZ", juvenile_name))
            original = self.store.model(key, 1)
            baseline = self.store.texture_model(key, 1)
            fixture = {**sections, "ball size override": juvenile.get("ball size override", [])}
            rows = size_override_specs(fixture, len(original["balls"]))
            populated += bool(rows)
            records += len(rows)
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
        self.assertEqual((records, added_rows, duplicate_rows), (550, 17, 15))

    def test_stock_whiskers_reach_playroom_traces_and_both_inspector_inventories(self):
        total = 0
        for key, (species, path) in self.store.breeds.items():
            with self.subTest(breed=path.stem):
                model = self.store.model(key, 1)
                preview = self.store.texture_model(key, 1)
                expected = 6 if species == "cat" and path.stem != "Bunny" else 4 if path.stem == "Chihuahua" else 0
                self.assertEqual(len(model["whiskers"]), expected)
                self.assertEqual(preview["whiskers"] + preview["attachments"]["whiskers"], model["whiskers"])
                self.assertEqual(len(preview["attachments"]["whiskers"]), 4 if path.stem == "Chihuahua" else 0)
                for row in model["whiskers"]:
                    self.assertTrue(model["balls"][row["end"]]["whiskerTip"])
                total += expected
                if path.stem == "Tabby":
                    self.assertEqual(model["whiskers"], [
                        {"start": 30 if end < 60 else 31, "end": end} for end in range(57, 63)
                    ])
                    self.assertTrue(all(model["balls"][row["end"]]["colorIndex"] == 244 for row in model["whiskers"]))
                    trace = self.store.model(key, frame_ids=[0, 1])
                    self.assertEqual(trace["whiskers"], model["whiskers"])
        self.assertEqual(total, 94)

    def test_all_breed_age_anatomy_matches_adult_and_inherited_juvenile_fields(self):
        excluded = 0
        move_changes = set()
        projection_changes = set()
        juvenile_projection_rows = changed_projection_slots = 0
        added_changes = set()
        changed_added_sizes = changed_added_offsets = 0
        fatness_rows = 0
        for key, (_, path) in self.store.breeds.items():
            with self.subTest(breed=path.stem):
                data = self.store.age_anatomy(key)
                preview = self.store.texture_model(key, 1)
                scale_data = self.store.age_scales(key)
                self.assertEqual(data["adult"], scale_data["adult"])
                self.assertEqual(data["juvenile"], scale_data["juvenile"])
                for area in ("extensions", "legs", "ears", "head", "feet"):
                    self.assertEqual(data["anatomy"]["adult"][area],
                                     {field: preview[area][field] for field in data["anatomy"]["adult"][area]})
                self.assertEqual(data["anatomy"]["adult"]["sizeOffsets"], preview["sizing"]["sizeOffsets"])
                child = data["anatomy"]["juvenile"]
                adult_added = data["anatomy"]["adult"]["added"]
                self.assertEqual(len(adult_added), len(preview["attachments"]["balls"]))
                self.assertEqual(len(child["added"]), len(adult_added))
                for index, (a, j) in enumerate(zip(adult_added, child["added"])):
                    self.assertLess(a["parent"], 67)
                    self.assertEqual(a["sizeValue"], preview["attachments"]["balls"][index]["sizeValue"])
                    self.assertEqual(a["fuzz"], j["fuzz"])
                    if a != j:
                        added_changes.add(path.stem)
                    changed_added_sizes += a["sizeValue"] != j["sizeValue"]
                    changed_added_offsets += a["offset"] != j["offset"]
                self.assertEqual(data["anatomy"]["adult"]["moves"], preview["moves"])
                self.assertEqual(data["anatomy"]["adult"]["thinFat"], preview["sizing"]["thinFat"])
                self.assertEqual(child["thinFat"], preview["sizing"]["thinFat"])
                self.assertEqual(data["anatomy"]["adult"]["projections"], preview["projections"])
                self.assertEqual(len(child["projections"]), len(preview["projections"]))
                if child["projections"] != preview["projections"]:
                    projection_changes.add(path.stem)
                    juvenile_projection_rows += len(child["projections"])
                    changed_projection_slots += sum(a != b for a, b in zip(child["projections"], preview["projections"]))
                fatness_rows += len(child["thinFat"])
                if child["moves"] != preview["moves"]:
                    move_changes.add(path.stem)
                self.assertEqual(len(child["sizeOffsets"]), 67)
                excluded += data["addedSizeOverrides"]
                if path.stem == "Chinchilla Persian":
                    self.assertEqual([child["added"][i]["offset"][0] for i in (13, 16)], [-30, 30])
                    self.assertEqual([child["added"][i]["sizeValue"] for i in (14, 17)], [40, 40])
                if path.stem == "Golden Retriever":
                    self.assertEqual(child["added"][35]["sizeValue"], 75)
                    self.assertEqual(adult_added[39]["parent"], 58)
                    self.assertEqual(adult_added[39]["offset"], [0, 0, 20])
                if path.stem == "Tabby":
                    self.assertEqual(child["extensions"], {"body": -14, "face": -2})
                    self.assertEqual(child["head"], {"percent": 123, "balance": 0})
                    self.assertEqual(child["feet"], {"percent": 110, "balance": 0})
                    self.assertEqual(child["sizeOffsets"][24], 4)
                    self.assertEqual(child["projections"][-5:], [
                        {"anchor": index, "target": index + 1, "percent": 50} for index in range(43, 48)
                    ])
                    self.assertTrue(all(row["percent"] == 100 for row in preview["projections"][-5:]))
                if path.stem == "Bunny":
                    self.assertEqual(preview["projections"][:2], [
                        {"anchor": 63, "target": 22, "percent": 100},
                        {"anchor": 64, "target": 23, "percent": 100},
                    ])
                    self.assertEqual(child["projections"][:2], [
                        {"anchor": 12, "target": 63, "percent": 85},
                        {"anchor": 13, "target": 64, "percent": 85},
                    ])
                if path.stem == "Alley Cat":
                    for area in ("legs", "ears"):
                        self.assertEqual(child[area], data["anatomy"]["adult"][area])
                if path.stem == "Bulldog":
                    self.assertEqual(len(data["anatomy"]["adult"]["moves"]), 4)
                    self.assertEqual(len(child["moves"]), 6)
                    self.assertEqual(child["moves"][-2:], [
                        {"target": 18, "reference": 18, "offset": [0, 0, 10]},
                        {"target": 42, "reference": 42, "offset": [0, 0, 10]},
                    ])
                if path.stem == "Poodle":
                    self.assertEqual(child["head"], {"percent": 92, "balance": -8})
                    self.assertEqual(child["feet"], {"percent": 125, "balance": 0})
                    self.assertEqual(child["sizeOffsets"], data["anatomy"]["adult"]["sizeOffsets"])
        self.assertEqual(excluded, 17)
        self.assertEqual(fatness_rows, 786)
        self.assertEqual(move_changes, {"Chinchilla Persian", "Desert Lynx", "Russian Blue", "Bulldog", "Labrador"})
        self.assertEqual(projection_changes, {"B+W Shorthair", "Bunny", "Calico", "Chinchilla Persian",
                         "Egyptian Mau", "Honey Bear", "Japanese Bobtail", "Maine Coon", "Orange Shorthair",
                         "Persian", "Scottish Fold", "Siamese", "Tabby", "Labrador"})
        self.assertEqual(juvenile_projection_rows, 230)
        self.assertEqual(changed_projection_slots, 72)
        self.assertEqual(added_changes, {"Chinchilla Persian", "Dalmatian", "Golden Retriever", "Great Dane",
                         "Jack Russell", "Labrador", "Mutt", "Pig"})
        self.assertEqual(changed_added_sizes, 17)
        self.assertEqual(changed_added_offsets, 2)

    def test_bad_juvenile_anatomy_does_not_break_scale_only_metadata(self):
        key = next(key for key, (_, path) in self.store.breeds.items() if path.stem == "Tabby")
        original = self.store._age_definitions(key)
        for invalid in ({"head enlargement": ["invalid"]}, {"thin/fat": ["0,1"]}, {"move": ["67,0,0,0"]},
                        {"project ball": ["0,512,100"]}):
            with self.subTest(invalid=invalid), patch.object(
                self.store, "_age_definitions", return_value=(original[0], original[1], {**original[2], **invalid})
            ):
                self.assertEqual(self.store.age_scales(key), original[0])
                with self.assertRaises(AssetError):
                    self.store.age_anatomy(key)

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

    def test_texture_model_partitions_synthetic_added_paintballs_without_losing_per_parent_order(self):
        key = next(key for key, (kind, _) in self.store.breeds.items() if kind == "cat")
        resource, original = self.store.breed_definition(key)
        sections = {**original, "paint ballz": ["0 50 0 0 -1 29 -1 0 -1 -1 -1",
                                               "67 60 0 1 0 29 -1 2 -1 -1 -1 0",
                                               "0 40 1 0 0 29 -1 0 -1 -1 -1"]}
        before = repr(sections)
        model = self.store._definition_model(key, resource.name, sections, 1)
        preview = self.store._texture_model(model, sections, 1, self.store.breed_palette(key))
        self.assertEqual([mark["ball"] for mark in preview["paintballs"]], [0, 0])
        self.assertEqual([mark["sizePercent"] for mark in preview["paintballs"]], [50, 40])
        self.assertEqual([mark["ball"] for mark in preview["attachments"]["paintballs"]], [67])
        self.assertFalse(preview["attachments"]["paintballs"][0]["project"])
        self.assertEqual([mark["ball"] for mark in model["paintballs"]], [0, 67, 0])
        self.assertEqual(repr(sections), before)

    def test_textured_body_contains_only_matching_base_geometry(self):
        for key in self.store.breeds:
            original = self.store.model(key, 1)
            preview = self.store.texture_model(key, 1)
            count = original["baseBallCount"]
            self.assertEqual(preview["balls"], original["balls"][:count])
            self.assertEqual(preview["attachments"]["balls"], original["balls"][count:])
            self.assertEqual(preview["attachments"]["lines"],
                             [line for line in original["lines"] if line["start"] >= count or line["end"] >= count])
            self.assertEqual(preview["paintballs"], [row for row in original["paintballs"] if row["ball"] < count])
            self.assertEqual(preview["attachments"]["paintballs"],
                             [row for row in original["paintballs"] if row["ball"] >= count])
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
