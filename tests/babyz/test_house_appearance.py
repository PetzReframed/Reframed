"""A stock house shares one animation between the original adoption choices."""

from base64 import b64decode
import json
import os
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory
import unittest

from server.petz.assets import PeFile, lnz_sections, numbers
from tests.babyz.baby_fixture import bitmap
from tests.babyz.clothing_fixture import HAT, write_garment
from tests.babyz.test_adoption import AppearanceModule, OWN
from tests.babyz.test_baby_drawing import COLORS, CU, HEAD, MASTER, write_baby
from tests.babyz.test_face_layers import write_layer_frames
from tests.petz.fixtures.resource_pe import resource_pe
from tools.babyz.adoption import APPEARANCES, AdoptionCode, adoption_appearance
from tools.babyz.adoption_variants import adoption_cache_runs, adoption_projections, adoption_variants
from tools.babyz.assets.source import REFRAMED
from tools.babyz.baby_model import house_appearances, live_frames, pack_layer, unpack_frame
from tools.babyz.ball_raster import paint_list, texture_list
from tools.babyz.clothing import CACHE_END, RECORD_SIZE
from tools.babyz.entry_animation import frame_poses
from tools.babyz.nursery_browser import matching_saved_appearance
from tools.babyz.pose_preview import entry_pose_view


class HouseAppearanceTests(unittest.TestCase):
    def compare_cache(self, module, cache, forms, seeds):
        # Use the actual browser selector, including the renderer's letter and numbered draw tables.
        script = """
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {resolveAdoptionCache} from "./web/babyz/adoption-cache.mjs";
const {cache, pairs} = JSON.parse(readFileSync(0, "utf8"));
const before = JSON.stringify(cache);
assert.throws(() => resolveAdoptionCache(cache, pairs[0][0], 0));
assert.throws(() => resolveAdoptionCache(cache, "unknown", 1));
const results = pairs.map(([form, seed]) => resolveAdoptionCache(cache, form, seed));
assert.ok(JSON.stringify(cache) === before);
process.stdout.write(JSON.stringify(results));
"""
        pairs = [(name, seed) for name in forms for seed in seeds]
        result = subprocess.run([os.environ.get("NODE") or "node", "--input-type=module", "-e", script],
                                input=json.dumps({"cache": cache, "pairs": pairs}), encoding="utf-8",
                                stdout=subprocess.PIPE, cwd=Path(__file__).resolve().parents[2], check=True, timeout=10)
        for (name, seed), actual in zip(pairs, json.loads(result.stdout), strict=True):
            expected = adoption_appearance(module, AdoptionCode(name, seed, (), 50, False))
            with self.subTest(name=name, seed=seed):
                self.assertEqual(list(actual), list(expected))
                for section, rows in expected.items():
                    self.assertEqual(actual[section], rows, section)

    def test_cache_runs_share_rows_and_resolve_each_file_before_applying_overrides(self):
        data = OWN.replace(b"22, 8, 0, -1", b"22, 8, 0,") + b"""[Paint Ballz]
0, 20, -0, .3, -1, 17, -1, 0, -1, -1, -1, 1, 0
[Texture List]
#2
dark.bmp 0
#1
##
"""
        module = AppearanceModule(APPEARANCES[0], data)
        for name in APPEARANCES[1:]:
            module.resources["LNZ", name] = data
        cache = adoption_cache_runs(module)
        self.assertEqual(len(cache["rows"]), len(set(cache["rows"])))
        self.assertEqual(len(cache["runs"]), len(set(cache["runs"])))
        self.assertIn((), cache["runs"])
        self.compare_cache(module, cache, APPEARANCES[:2], (1, 2, 3, 20))

    def stock_module(self):
        folder = REFRAMED / "library/BabyzRez/lnz"
        if not folder.is_dir():
            self.skipTest("Check out resources/babyz to compare the stock appearance definitions.")
        module = AppearanceModule(APPEARANCES[0])
        module.resources = {("LNZ", name): (folder / f"{name}.lnz").read_bytes()
                            for name in ("BABYMASTER", *APPEARANCES)}
        return module

    def test_cache_rows_match_all_converted_stock_adoption_forms(self):
        module = self.stock_module()
        cache = adoption_cache_runs(module)
        self.assertLess(len(json.dumps(cache, separators=(",", ":"))), sum(map(len, module.resources.values())))
        self.compare_cache(module, cache, APPEARANCES, (1, 2, 3, 20, 32767, 0x7fffffff))

    def written_caches(self, module, forms, seed):
        script = """
import {readFileSync} from "node:fs";
import {adoptionLinez} from "./web/babyz/adoption-cache.mjs";
const {cache, forms, seed} = JSON.parse(readFileSync(0, "utf8"));
const bytes = forms.map(form => Buffer.from(adoptionLinez(cache, form, seed)).toString("base64"));
process.stdout.write(JSON.stringify(bytes));
"""
        data = {"cache": adoption_cache_runs(module), "forms": forms, "seed": seed}
        result = subprocess.run([os.environ.get("NODE") or "node", "--input-type=module", "-e", script],
                                input=json.dumps(data), encoding="utf-8", stdout=subprocess.PIPE,
                                cwd=Path(__file__).resolve().parents[2], check=True, timeout=10)
        for name, encoded in zip(forms, json.loads(result.stdout), strict=True):
            linez = b64decode(encoded)
            suffix = seed.to_bytes(4, "little") + bytes(21 * RECORD_SIZE) + bytes(4)
            self.assertEqual(linez[-len(suffix):], suffix)
            pair = linez[:-len(suffix)]
            first = matching_saved_appearance(b"pfmagic1\0" + pair)
            self.assertIsNotNone(first)
            self.assertEqual(pair, (first + CACHE_END) * 2)
            self.assertTrue(first.endswith(b"\n"))
            self.assertNotRegex(first, rb"[^\x20-\x7e\n]")
            yield name, lnz_sections(first)

    def test_cache_writer_uses_record_defaults_and_normalizes_signed_directions(self):
        data = OWN + b"""[Texture List]
tile.bmp 0
[Paint Ballz]
1, 20, -0, 3, -4, 17, 4, 0, -1, -1, -1, 0, 0
0, 10, 1, 0, 1, 8, 2, 0, 1, 0, -1
[Linez]
0, 1, 0
0, 2, 0
[Omissions]
2
"""
        module = AppearanceModule(APPEARANCES[0], data)
        for name in APPEARANCES[1:]:
            module.resources["LNZ", name] = data
        module.resources["LNZ", "BABYMASTER"] = b"""[Num Ballz]
2
[Species]
3
[Lnz Version]
2
[Draw Linez Before Ballz]
0
[Key Balls]
1 head
0 chest
"""
        [(_, text)] = self.written_caches(module, APPEARANCES[:1], 0x7a6b5c4d)
        self.assertEqual(text["texture list"], ["tile.bmp 0 256 256"])
        self.assertEqual(text["add ball"], ["1 0 5 0 98 7 0 0 0 -1 48 8 0 -1 -1"])
        self.assertEqual(text["linez"], ["0 1 0 -1 244 244 100 100 0 1"])
        self.assertEqual(text["paint ballz"], ["0 10 0.707107 0 0.707107 248 2 0 1 0 -1 1",
                                                "1 20 -0 0.6 -0.8 17 -1 0 -1 -1 -1 0"])

    def test_all_stock_forms_write_matching_caches_with_selected_appearance(self):
        module = self.stock_module()
        seed = 20
        for name, text in self.written_caches(module, APPEARANCES, seed):
            with self.subTest(name=name):
                source = adoption_appearance(module, AdoptionCode(name, seed, (), 50, False))
                self.assertEqual(list(text)[:4], ["texture list", "num ballz", "lnz version", "species"])
                self.assertNotIn("default linez file", text)
                self.assertEqual(text["little one"][0].upper(), name + ".LNZ")
                self.assertEqual(text["default glue ball"], ["10"])
                self.assertEqual(text["head enlargement"], ["100", "0"])
                self.assertEqual(text["256 eyelid color"], [source["256 eyelid color"][0] + " -1"])
                self.assertEqual(texture_list(text["texture list"]), texture_list(source["texture list"]))
                for key in ("head shot", "head balls", "eyes", "key balls", "project ball", "eyelash info"):
                    self.assertEqual(list(map(numbers, text.get(key, []))), list(map(numbers, source.get(key, []))), key)
                for key, size, zero in (("ballz info", 8, 2), ("add ball", 15, 6)):
                    for line, original in zip(text[key], source[key], strict=True):
                        row = numbers(line)
                        self.assertEqual((len(row), row[zero]), (size, 0))
                        self.assertEqual(row[zero + 1:], (numbers(original) + [-1])[:size][zero + 1:])
                for line, original in zip(text["polygons"], source["polygons"], strict=True):
                    # Each stock mouth has its own fill. Both unspecified edges inherit that color.
                    a, b, c, d, fill, _, _, fuzz, texture = numbers(original)
                    self.assertEqual(numbers(line), [a, b, c, d, fill, fill, fill, fuzz, texture, -1])
                count = len(text["ballz info"]) + len(text["add ball"])
                selected = sorted(paint_list(source["paint ballz"], count, name), key=lambda paint: paint["ball"])
                for paint, expected in zip(paint_list(text["paint ballz"], count, name), selected, strict=True):
                    for coordinate, value in zip(paint.pop("direction"), expected.pop("direction"), strict=True):
                        self.assertAlmostEqual(coordinate, value, delta=1e-6)
                    self.assertEqual(paint, expected)

    def test_seeded_choices_share_letter_draws_and_count_even_a_single_texture_choice(self):
        # The head and body change together. The added ball stays with the stock hairstyle.
        data = CU + b"""[Paint Ballz]
#3.F
#2.E
#1.D
##
#2
#1
##
[Texture List]
#1
##
[256 Eyelid Color]
#2.W
47
#1.X
48
##
[Color Info Override]
#2.W
0, 42
1, 42
13, 19
#1.X
0, 43
1, 43
##
[Ball Size Override]
#3
10, 12
#2
10, -1
#1
##
[Outline Color Override]
#2
4, 134
5, 134
#1
##
"""
        self.assertEqual(adoption_variants(data, 13, len(COLORS)), [
            ["W", "upper", [], [48, 47]], ["W", "fill", [0, 1], [43, 42]],
            [2, "size", [10], [4, -1, 12]], [3, "outlineColor", [4, 5], [244, 134]],
        ])

    def test_unsupported_variations_leave_the_prepared_house_appearance_intact(self):
        for rows in (b"#2\n0, 42\n##", b"#2\n0, 256\n#1\n##", b"#2.1\n0, 42\n#1\n##",
                     b"#2\n0, 42\n#1\n##\n#2\n0, 43\n#1\n##"):
            with self.subTest(rows=rows):
                self.assertEqual(adoption_variants(CU + b"[Color Info Override]\n" + rows, 13, len(COLORS)), [])

    def test_hairstyles_share_texture_slots_and_keep_their_line_and_paint_order(self):
        # A lock and its untextured tip share a draw with their line and scalp paint.
        # A different draw selects the bitmap. The other branch has no added hair.
        lock = b"1, 3, -20, 4, 43, 244, 0, 0, 0, -1, 10, 8, 0, 0\n"
        hair = b"#2.B\n" + lock + b"1, 5, -28, 3, 43, 244, 0, 0, 0, -1, 3, 8, 0,\n#1.A\n##\n"
        strand = b"#2.B\n17, 18, -1, -1, 244, 244, 100, 90, 1, 0\n#1.A\n##\n"
        data = CU.replace(b"[Linez]", hair + b"[Linez]").replace(
            b"[Polygons]", strand + b"1, 10, 0, -1, 244, 244, 90, 90, 1, 0\n[Polygons]") + b"""[256 Eyelid Color]
41
[Paint Ballz]
#1
1, 8, 1, 0, 1, 22, -1, 0, -1, -1, -1, 0, 0
##
#2.B
1, 45, 0, -1, 0, 12, -1, 0, -1, -1, 0, 0, 0
#1.A
##
[Texture List]
#2
Dark.bmp 0
#1
Light.bmp 0
##
[Color Info Override]
#2.W
16, 51
#1.X
16, 41
##
"""
        with TemporaryDirectory() as temp:
            path = write_layer_frames(Path(temp))
            module = PeFile(path)
            parts = {(r.kind, r.name): module.get(r.kind, r.name) for r in module.resources}
            parts["LNZ", "BABYMASTER"] = MASTER + HEAD
            for name in APPEARANCES:
                parts["LNZ", name] = data
            # Unsupported layouts fall back to the prepared form, without affecting later forms.
            parts["LNZ", APPEARANCES[1]] = data.replace(strand, strand.replace(b"#2.B", b"#2.C"))
            parts["LNZ", APPEARANCES[2]] = data.replace(lock, lock * 17)
            parts["LNZ", APPEARANCES[3]] = data.replace(b"Dark.bmp 0", b"Dark.bmp 1")
            parts["BMP", "DARK"] = bitmap(2, 1, [bytes((12, 13))])
            parts["BMP", "LIGHT"] = bitmap(2, 1, [bytes((18, 19))])
            path.write_bytes(resource_pe(parts)[0])
            module = PeFile(path)
            pose, = frame_poses(module, [1])
            stock = live_frames(module, COLORS, {1: pose})
            house = house_appearances(module, COLORS, {"frames": [1], "poses": [pose]}, stock)

        self.assertEqual(len(house["textures"]), 2)
        for name in APPEARANCES[1:4]:
            self.assertNotIn("details", house["forms"][name])
        item = house["forms"][APPEARANCES[0]]
        details = item["details"]
        self.assertEqual(details, house["forms"][APPEARANCES[-1]]["details"])
        self.assertEqual(details["start"], 17)
        self.assertEqual(details["lineAt"] + details["lineCount"], len(item["form"]["lines"]) - 1)
        self.assertEqual(details["textures"], [[1, [0, 1]]])
        self.assertEqual(details["fills"], [["W", [16], [41, 51]]])
        self.assertEqual(details["hair"][0], "B")
        plain, lock = details["hair"][1]
        self.assertEqual(plain, {"balls": [], "groups": [], "attached": {}, "head": [], "lines": []})
        self.assertEqual(lock["head"], [17, 18])
        self.assertEqual(lock["attached"], {"17": [1, 3, -20, 4], "18": [1, 5, -28, 3]})
        self.assertEqual([ball["texture"] for ball in lock["balls"]], [0, None])
        self.assertEqual(lock["lines"][0]["end"], 18)
        self.assertEqual([draw for draw, _ in details["paints"]], [0, "B"])
        self.assertEqual(details["paints"][1][1][0], [])
        self.assertEqual(details["paints"][1][1][1][0]["texture"], 0)

    def test_projection_only_compiles_one_final_draw_for_one_base_ball(self):
        rows = b"#3\n0, 12, 0\n#2\n0, 12, 50\n#1\n0, 12, 100\n##"
        for branch in (rows + b"\n0, 3, 50", rows.replace(b"12, 0", b"13, 0"),
                       rows.replace(b"12, 0", b"11, 0"), rows.replace(b"#3", b"#3.W"),
                       b"#1\n0, 2, 50\n##\n" + rows):
            with self.subTest(branch=branch):
                self.assertIsNone(adoption_projections(MASTER + branch, 13))

    def test_projected_frames_restore_the_original_point_and_can_clear_one_layer_move(self):
        with TemporaryDirectory() as temp:
            path = write_layer_frames(Path(temp))
            module = PeFile(path)
            parts = {(r.kind, r.name): module.get(r.kind, r.name) for r in module.resources}
            # The fixed projection to an added ball stays in every branch.
            rows = b"0, 13, 250\n#3\n0, 12, 0\n#2\n0, 12, 50\n#1\n0, 12, 100\n##"
            parts["LNZ", "BABYMASTER"] = MASTER.replace(b"0, 12, 50", rows) + HEAD
            for name in APPEARANCES:
                parts["LNZ", name] = CU + b"[256 Eyelid Color]\n41\n"
            path.write_bytes(resource_pe(parts)[0])
            module = PeFile(path)
            pose, = frame_poses(module, [1])
            stock = live_frames(module, COLORS, {1: pose})
            candidate = {"frames": [1], "poses": [pose], "layerPoses": {"face": [(1, (2, 3))]}}
            house = house_appearances(module, COLORS, candidate, stock, include_cache=True)
            self.assertEqual(house["cache"], adoption_cache_runs(module))

        # Frame 2 moves ball 12 by eight before projection. Frame 3 only moves other balls.
        self.assertEqual(house["positions"], {"1": {12: [30, 44, 10]}})
        self.assertEqual(house["layers"]["1:2"], pack_layer([(12, 4, 0, 0)]))
        self.assertIn("1:3", house["layers"])
        self.assertEqual(house["projection"], {"ball": 12, "choices": [
            {"positions": {"1": [60, 40, 0]}, "layers": {"1:2": pack_layer([(12, 8, 0, 0)])}},
            None,
            {"positions": {"1": [0, 48, 20]}, "layers": {"1:2": None}},
        ]})

    def test_the_stock_choices_share_projected_positions_and_keep_their_own_materials(self):
        with TemporaryDirectory() as temp:
            root = Path(temp)
            write_baby(root)
            path = root / "Resource/BabyzRez.dll"
            module = PeFile(path)
            parts = {(r.kind, r.name): module.get(r.kind, r.name) for r in module.resources}
            # The unseeded CU form skips the variation. Each seeded form projects ball 12 halfway to ball 0.
            parts["LNZ", "BABYMASTER"] = MASTER.replace(b"0, 12, 50", b"#1\n0, 12, 50\n##") + HEAD
            for index, name in enumerate(APPEARANCES):
                parts["LNZ", name] = CU + (f"[256 Eyelid Color]\n41\n[Color Info Override]\n1, {80 + index}\n"
                                           "[Ball Size Override]\n1, 4\n"
                                           "[Outline Color Override]\n#2\n4, 134\n5, 134\n#1\n##\n").encode("ascii")
            path.write_bytes(resource_pe(parts)[0])
            (root / "baby.dat").write_bytes(b"")

            def model(**options):
                page = entry_pose_view(root, COLORS, 0, 0, 0, room_pose=True, interactive=True, live=True, **options)
                return json.loads(page.split('id="baby-live">', 1)[1].split("</script>", 1)[0])

            original = model()
            house = model(stock_house=True)
            adopted = model(adoption=AdoptionCode(APPEARANCES[0], 1, (), 50, False))

            write_garment(root, "Party Hat", "Clot_Hat", "Hat", **HAT)
            room = entry_pose_view(root, COLORS, 0, 0, 0, room_pose=True, interactive=True, live=True,
                                   table=True, stock_house=True)
            self.assertTrue('id="babyz-wardrobe"' in room, "The stock house needs the catalog to read imported outfits")
            catalog = json.loads(room.split('id="babyz-wardrobe">', 1)[1].split("</script>", 1)[0])
            self.assertEqual(catalog["Party Hat"]["art"], "Clot_Hat")

        choices = house.pop("appearances")
        self.assertNotIn("cache", choices)
        self.assertEqual(house, original)
        self.assertNotIn("appearances", adopted)
        self.assertNotIn("projection", choices)
        self.assertEqual(list(choices["forms"]), list(APPEARANCES))
        self.assertEqual(choices["positions"], {"0": {"12": [30, 44, 10]}})
        self.assertEqual(unpack_frame(original["frames"]["0"]["frame"], 13)[12][:3], [60, 40, 0])
        self.assertEqual(unpack_frame(adopted["frames"]["0"]["frame"], 13)[12][:3], [30, 44, 10])
        for index, choice in enumerate(choices["forms"].values()):
            self.assertNotIn("frames", choice["form"])
            self.assertNotIn("palette", choice["form"])
            self.assertEqual(choice["form"]["balls"][1]["diameter"], 36)
            self.assertEqual(choice["sizeDifferences"][1], 4)
            self.assertEqual(choice["variants"], [[0, "outlineColor", [4, 5], [244, 134]]])
            self.assertEqual(choice["headBall"], 1)
            self.assertEqual(choice["lids"], {"upper": COLORS[41], "skin": COLORS[80 + index], "left": 3})
        self.assertEqual(choices["forms"][APPEARANCES[0]]["form"]["balls"], adopted["balls"])
