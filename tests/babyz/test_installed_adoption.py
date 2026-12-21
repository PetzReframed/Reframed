"""Compare adoption with rebuilt stock data or an installation. Only the code reader check needs Babyz.exe."""
from base64 import b64encode
from itertools import islice
import json
import os
from pathlib import Path
import shutil
import struct
import subprocess
import unittest

from server.petz.assets import PeFile, _lnz_random_values, numbers
from server.petz.textures import indexed_bitmap
from tests.babyz.baby_fixture import house_save
from tools.babyz.adoption import (ALPHABET, APPEARANCES, AdoptionCode, adoption_appearance, adoption_catalog,
                                  adoption_outfit)
from tools.babyz.adoption_variants import adoption_variants
from tools.babyz.baby_model import baby_form, house_appearances, layer_frames, live_frames, packed_form
from tools.babyz.ball_raster import TILE, load_texture
from tools.babyz.clothing import adoption_clothes, read_garments
from tools.babyz.doll_model import texture_entry
from tools.babyz.entry_animation import frame_poses
from tools.babyz.nursery_inventory import NURSERY_MODULE

GAME_DIR = os.environ.get("BABYZ_GAME_DIR")
EXE_CODE = (
    # Read the alphabet and code, including the LNZ, outfit, fatness, twins, version and check value.
    (0x4f9771, "0fbe912c917800"), (0x4f9780, "8b45fc83e801"), (0x4f9f17, "8b550c83c2045268c8917800"),
    (0x4f9f3f, "8b550c8902"), (0x4f9f50, "8b4d0c894108"), (0x4f9fbc, "6bc00a8b4d0c894118"),
    (0x4f9feb, "83e0018b550c88421c"), (0x4fa000, "d1f883f8017407"),
    (0x4fa1b6, "b929000000f7f18955e8837de40c75148b55e83b55dc750c"),
    # CheckForAdoptedBabyz reads the twin bit and sets +0x573 to collect another name.
    # The dialog selects the name at +0x372 or +0x272 according to this flag.
    (0x60fa73, "a158487c00057204000050e816a4eeff"), (0x60fa86, "8b4dd881e1ff00000085c90f84c1010000"),
    (0x60fab3, "c6817305000001"), (0x5194f9, "8a917305000085d27412"),
    (0x519508, "0572030000"), (0x51951b, "81c172020000"),
    # Both calls to CreateBaby pass 1. Between calls the game copies 256 bytes of name
    # from +0x372 to +0x272. CreateBaby takes the same code at +0x472 and the current name.
    (0x60fc86, "6a018b8de8faffffe824030000"), (0x60fc9a, "8a887305000085c974326800010000"),
    (0x60fcaf, "81c27203000052"), (0x60fcbb, "057202000050e824530a00"),
    (0x60fcc9, "6a018b8de8faffffe8e1020000"), (0x61006e, "a158487c00057204000050"),
    (0x610091, "a158487c00057202000050"),
    # InitBabySprite reads LoadInfo+0x430, selects the LNZ and passes its seed through +0x46bc.
    # LoadLinezFileStuff uses that seed or the adopted baby's +0x54. CreateBaby writes brain value 2.
    (0x582695, "8b4d0881c13004000051e8f577f7ff83c4088b55d452e8c07cf7ff"),
    (0x583f3e, "8b55d88991bc4600008b45b050"), (0x58bd75, "8b82bc460000"),
    (0x58bd96, "8b5154"), (0x58bdc7, "e803cf0500"),
    (0x610247, "8b8560ffffff50b9020000006bc92c"), (0x610290, "8b8560ffffff898284540900"),
    # A zero seed draws a replacement. Fill the letter table backwards using seed+1, then reset
    # to the seed for each file. Each choice uses rand() >> 2 and remainder plus one.
    (0x4bc279, "837d0c00775aff152c846c00"), (0x46036c, "8b4d0c83c10151ff1578846c0083c404ba1a000000"),
    (0x460389, "8b45fc83e8018945fc837dfc007c18"), (0x460398, "ff152c846c00c1f8028b4dfc8b55f889848a08010000"),
    (0x45fe85, "8b8804010000894dd08b55d052ff1578846c00"), (0x45fcf3, "83e8618945f88b45f88b4d9c8b948108010000"),
    (0x45fd32, "ff152c846c00c1f8028945dc"), (0x45fe67, "8b45fc99f77d0c8bc283c001"),
    # CreateBaby picks the script, takes the outfit and finishes with ForceADiaperOnIfNeeded.
    # InitNewBabySprite draws one possible food dislike, skipping a bottle.
    (0x6100b1, "6a036a026a01e8de8eeeff83c40c898544ffffff"), (0x610419, "8b8d48ffffff898d40f7ffff83bd40f7ffff0f"),
    (0x610514, "83bd3cf7ffff01741283bd3cf7ffff020f8463020000e96d0a0000"),
    (0x610570, "c785f4f9ffff00000000"), (0x61063f, "8b85f4f9ffff3b85f8f9ffff7502"),
    (0x610871, "83bdd4f9ffffff0f8462010000"), (0x610fa4, "ff92140a0000"), (0x58f574, "6a4b"),
    (0x58f584, "ff929403000025ff00000085c00f84c50100006a746a6ce8c59bf6ff83c4088945f0837df06c0f84ac010000"),
    (0x58f5c8, "81c2c4540900"),
    # CreateBaby's garment loader calls PutOnNearestEmptySlot. IsBeingWorn checks four conflicts.
    # A successful fit can remove kind 1, and a jumper (3) can also remove kind 7.
    (0x60e604, "e89f36e3ff"), (0x441d49, "6a018b8d3cfeffff518b8d10feffffe89eedffff"),
    (0x440beb, "837dc4027c0f837dc4057e02"), (0x440c57, "837dc0027c0f837dc0067e02"),
    (0x440cbd, "837dbc027c0c837dbc047e02"), (0x440d17, "837db8037402"),
    (0x441df4, "6a016a018b8d28feffff8b89c83e0000e8f2ecffff"), (0x441e74, "e878010000"),
    (0x441e8d, "83bd20feffff030f8597000000"),
    (0x441eac, "6a016a078b851cfeffff8b88c83e0000e83aecffff"), (0x441f2c, "e8c0000000"),
    # Added-ball texture default, fills, size and outline tables and the two direct stores in DoGenOverride.
    (0x4bca6e, "c74030ffffffff"), (0x4c3624, "837dfc000f95c28b8548ffffff885044"),
    (0x4be688, "89948160d80100"), (0x4be6f3, "898c1084760200"),
    (0x4be79a, "81c124000300518b551452681c3f78008b8d18f5ffffe8de310000"),
    (0x4be812, "81c188ec0100518b55145268443f78008b8d18f5ffffe866310000"),
    (0x4c1b4e, "891481"), (0x4c1b80, "8b4df08908"), (0x4c44e7, "8b450883c024"), (0x4c4507, "8b450883c014"),
)


@unittest.skipUnless(GAME_DIR, "Set BABYZ_GAME_DIR to the Babyz installation to compare adoption appearances.")
class InstalledAdoptionTests(unittest.TestCase):
    def test_code_reader_seed_and_override_instructions(self):
        exe = PeFile(Path(GAME_DIR) / "Babyz.exe")

        def read(va, size):
            start = exe.rva_offset(va - 0x400000, size)
            return exe.data[start:start + size]

        for va, expected in EXE_CODE:
            with self.subTest(address=hex(va)):
                self.assertEqual(read(va, len(expected) // 2).hex(), expected)
        self.assertEqual(read(0x78912c, 59).decode("ascii"), ALPHABET)
        self.assertEqual(read(0x7891c8, 28), b"%d-%c%c%c%c-%c%c%c%c-%c%c%c\0")
        # Each case loads its own path with MOV EAX, immediate.
        for label, branch in zip(APPEARANCES, struct.unpack("<16I", read(0x4fa400, 64)), strict=True):
            self.assertEqual(read(branch, 1), b"\xb8")
            pointer, = struct.unpack("<I", read(branch + 1, 4))
            self.assertEqual(read(pointer, 24).split(b"\0")[0], f"\\ptzfiles\\baby\\{label.lower()}.lnz".encode("ascii"))


@unittest.skipUnless(GAME_DIR, "Set BABYZ_GAME_DIR to the rebuilt Babyz source folder or an installation.")
class RebuiltAdoptionTests(unittest.TestCase):
    def test_outfits_use_the_boy_and_girl_lists_and_ignore_unselected_slots(self):
        text = (Path(GAME_DIR) / "baby.dat").read_text(encoding="cp1252")
        self.assertEqual(adoption_outfit(text, AdoptionCode("AB", 1, (0,), 50, False)),
                         ["Red Shorts", "Blue Sweater", "White Socks"])
        self.assertEqual(adoption_outfit(text, AdoptionCode("WGX", 1, (0,), 50, False)),
                         ["Yellow TShirt", "Diamond Shorts", "Yellow Socks"])
        self.assertEqual(adoption_outfit(text, AdoptionCode("WGX", 1, (1,), 50, False)),
                         ["Pink Triangle Onesie", "Pink Socks"])
        self.assertEqual(adoption_outfit(text, AdoptionCode("BRG", 1, (0, 1, -1, -1, -1), 50, False)),
                         ["Pink Socks", "Pink Bow Hat"])

    def test_the_house_catalog_preserves_each_outfit_and_garment_index(self):
        text = (Path(GAME_DIR) / "baby.dat").read_text(encoding="cp1252")
        catalog = adoption_catalog(text)
        for group, appearance, sizes in (("boy", "AB", [12, 1, 17, 16, 18]), ("girl", "WGX", [11, 2, 15, 15, 16])):
            with self.subTest(group=group):
                full, mix = catalog[group]["full"], catalog[group]["mix"]
                self.assertEqual(len(full), 58)
                self.assertEqual([len(options) for options in mix], sizes)
                for index, outfit in enumerate(full):
                    self.assertEqual(outfit, adoption_outfit(text, AdoptionCode(appearance, 1, (index,), 50, False)))
                for slot, options in enumerate(mix):
                    for index, name in enumerate(options):
                        selected = [-1] * 5
                        selected[slot] = index
                        code = AdoptionCode(appearance, 1, tuple(selected), 50, False)
                        self.assertEqual([name], adoption_outfit(text, code))

    def test_the_mixed_outfit_keeps_the_hat_and_jumper_only(self):
        game = Path(GAME_DIR)
        code = AdoptionCode("BRG", 1, (0, 1, 1, 3, 11), 50, False)
        outfit = adoption_outfit((game / "baby.dat").read_text(encoding="cp1252"), code)
        self.assertEqual(outfit, ["Pink Socks", "Pink Bow Hat", "Pink Jumper", "Yellow TShirt", "Diamond Shorts"])
        garments = read_garments(game, outfit)
        self.assertEqual(set(garments), set(outfit))
        self.assertEqual(adoption_clothes(outfit, garments), ["Pink Bow Hat", "Pink Jumper"])

    def test_the_house_forms_share_three_seeded_projections_without_a_body_cache(self):
        game = Path(GAME_DIR)
        colors = indexed_bitmap(PeFile(game / NURSERY_MODULE).get("BMP", "NURSERY"))[3]
        module = PeFile(game / "Resource/BabyzRez.dll")
        frames = [0, 626, 4906]
        poses = frame_poses(module, frames)
        pairs = [(626, 629), (4906, 4664)]
        candidate = {"frames": frames, "poses": poses,
                     "layerPoses": {"face": [(first, (last,)) for first, last in pairs]}}
        stock = live_frames(module, colors, dict(zip(frames, poses)))
        house = house_appearances(module, colors, candidate, stock)
        for name in APPEARANCES:
            with self.subTest(appearance=name):
                form = house["forms"][name]["form"]
                self.assertEqual(form["baseBallCount"], 120)
                self.assertEqual(len(form["eyes"]), 2)
                self.assertEqual(len(form["thinFat"]), 25)
                self.assertIn([4, -8, 24], form["thinFat"])
                self.assertEqual(len(form["spots"]), 17)
                self.assertFalse(form["spots"][0]["project"])

        self.assertEqual(house["projection"]["ball"], 63)
        self.assertEqual(len(house["projection"]["choices"]), 3)
        details = {name: item["details"] for name, item in house["forms"].items()}
        self.assertEqual({row["start"] for row in details.values()}, {138})
        self.assertEqual(sum(len(row["hair"][1]) for row in details.values()), 63)
        self.assertLessEqual(len(house["textures"]), 17)
        self.assertLess(sum(len(bitmap["pixels"]) for bitmap in house["textures"]), 400_000)
        self.assertEqual(len(set(house["textureNames"])), len(house["textures"]))
        for name, entry in zip(house["textureNames"], house["textures"], strict=True):
            bitmap = load_texture(module, name, 0, (TILE, TILE), colors)
            self.assertIsNotNone(bitmap, name)
            self.assertEqual(entry, texture_entry(bitmap, 10), name)
        # Include a non-default example of each letter draw, including a short lock with a
        # cotton texture, a ponytail, a painted style and an afro. No player files are involved.
        seeds = []
        for name, branch in (("BRB", 3), ("BGX", 4), ("WB", 4), ("AG", 2), ("BB", 5), ("AB", 6)):
            letter, choices = details[name]["hair"]
            offset = ord("Z") - ord(letter)
            seed = next(s for s in range(2, 257) if
                        next(islice(_lnz_random_values(s + 1), offset, None)) % len(choices) == branch - 1)
            seeds.append((name, seed))
        # WB's second numbered draw chooses the eyebrow texture independently of
        # the locks. Exercise the light brown and transparent dark brown choices.
        for branch in (1, 6):
            seed = next(s for s in range(2, 257) if next(islice(_lnz_random_values(s), 1, None)) % 6 == branch - 1)
            seeds.append(("WB", seed))
        samples = []
        for name, seed in seeds:
            selected = adoption_appearance(module, AdoptionCode(name, seed, (), 50, False))
            reference, _ = baby_form(module, colors, poses[:1], selected)
            samples.append([name, seed, reference])
        source = {"frames": stock["frames"], "balls": stock["balls"], "palette": colors, "appearances": house}
        expected = {}
        for seed in (1, 2, 3):
            sections = adoption_appearance(module, AdoptionCode("AB", seed, (), 50, False))
            _, resolved = baby_form(module, colors, poses, sections)
            expected[seed] = {"points": {number: [record[:3] for record in frame["frame"]]
                                         for number, frame in zip(frames, resolved)},
                              "layers": layer_frames(module, pairs, sections)}

        script = """
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {houseAppearance} from "./web/babyz/live-models.mjs";
const {source, expected, samples} = JSON.parse(readFileSync(0));
function details(form) {
  // Compare the used bitmaps and palette mappings, independent of their pooled indices.
  const textures = form.textures.map(value => createHash("sha256").update(JSON.stringify(value)).digest("hex"));
  const material = ball => ({...ball, texture: ball.texture === null ? null : textures[ball.texture]});
  const {head, attached, addedGroups, tears, lines} = form;
  return {head, attached, addedGroups, tears, lines, balls: form.balls.map(material),
          paint: form.paintBalls.map(material)};
}
for (const [name, {form}] of Object.entries(source.appearances.forms)) {
  const original = details(form);
  const view = houseAppearance(source, name, undefined, 1);
  assert.deepEqual(details(view), original, name + " seed 1");
}
for (const [name, seed, form] of samples) {
  const view = houseAppearance(source, name, undefined, seed);
  assert.deepEqual(details(view), details(form), name + " seed " + seed);
}
for (const seed of [1, 2, 3, 1]) {
  const view = houseAppearance(source, "AB", undefined, seed);
  for (const [number, {frame, positions}] of Object.entries(view.frames)) {
    const points = frame.map((record, ball) => positions?.[ball] ?? record.slice(0, 3));
    assert.deepEqual(points, expected[seed].points[number], "frame " + number + " seed " + seed);
  }
  const layers = Object.fromEntries(Object.entries(view.layers).filter(([, text]) => text !== null));
  assert.deepEqual(layers, expected[seed].layers, "layers seed " + seed);
}
"""
        node = os.environ.get("NODE") or shutil.which("node")
        self.assertTrue(node, "The rebuilt appearance comparison needs Node.js.")
        data = json.dumps({"source": source, "expected": expected, "samples": samples})
        subprocess.run([node, "--input-type=module", "-e", script], input=data,
                       text=True, cwd=Path(__file__).resolve().parents[2], check=True, timeout=15)

    def test_a_generated_save_draws_its_own_brows_head_and_irises_over_the_seeded_form(self):
        game = Path(GAME_DIR)
        module = PeFile(game / "Resource/BabyzRez.dll")
        colors = indexed_bitmap(PeFile(game / NURSERY_MODULE).get("BMP", "NURSERY"))[3]
        poses = frame_poses(module, [0])
        stock = live_frames(module, colors, {0: poses[0]})
        appearances = house_appearances(module, colors, {"frames": [0], "poses": poses}, stock)
        # The generated save carries a different variation from the adoption code's numeric prefix.
        sections = adoption_appearance(module, AdoptionCode("BRB", 20, (), 50, False))
        rows = [list(map(int, numbers(row))) for row in sections["ballz info"]]
        rows[63][0] = 43
        rows[63][5] += 1
        for eye in appearances["forms"]["BRB"]["form"]["eyes"]:
            rows[eye["iris"]][1] = 75
        for ball in range(37, 47):
            rows[ball][7] = len(sections["texture list"])
        sections["texture list"].append(r"\art\autobuild\B_Blond1.bmp 0")
        sections["ballz info"] = [", ".join(map(str, row)) for row in rows]
        sections["256 eyelid color"] = ["41"]
        reference = packed_form(live_frames(module, colors, {0: poses[0]}, sections))
        cache = ("[Texture List]\n" + "\n".join(sections["texture list"]) + "\n[Ballz Info]\n" +
                 "\n".join(sections["ballz info"]) + "\n[256 Eyelid Color]\n41\n").encode("ascii")
        save = house_save(1_800_000_000, cache=cache)
        script = """
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {drawBabyFrame, houseAppearance} from "./web/babyz/live-models.mjs";
import {savedBabyLayout} from "./web/babyz/save-layout.mjs";
import {savedBabyCode} from "./web/babyz/save-copy.mjs";
const [house, reference, encoded] = JSON.parse(readFileSync(0));
const bytes = Buffer.from(encoded, "base64");
const {appearance, seed} = savedBabyCode(bytes);
const {variationSeed, materials} = savedBabyLayout(bytes);
assert.notEqual(variationSeed, seed);
assert.equal(variationSeed, 20);
const shown = houseAppearance(house, appearance, materials, variationSeed);
assert.equal(shown.lids.upper, house.palette[41]);
assert.equal(shown.lids.skin, house.palette[43]);
for (const ball of shown.balls.slice(37, 47)) {
  assert.deepEqual(shown.textures[ball.texture], reference.textures[reference.balls[37].texture]);
}
for (const turn of [0, 32, 64, -64]) {
  const picture = drawBabyFrame(shown, 0, null, turn);
  assert(picture.data.length > 100);
  const expected = drawBabyFrame(reference, 0, null, turn);
  assert.deepEqual([picture.width, picture.height], [expected.width, expected.height]);
  assert(Buffer.from(picture.data).equals(Buffer.from(expected.data)), "turn " + turn);
}
"""
        data = [{**packed_form(stock), "appearances": appearances}, reference, b64encode(save).decode("ascii")]
        subprocess.run([os.environ.get("NODE") or "node", "--input-type=module", "-e", script], input=json.dumps(data),
                       text=True, cwd=Path(__file__).resolve().parents[2], check=True, timeout=15)

    def test_the_house_material_draws_match_the_seeded_appearance_reader(self):
        module = PeFile(Path(GAME_DIR) / "Resource/BabyzRez.dll")
        cases = {}
        for name in APPEARANCES:
            def materials(seed):
                style = adoption_appearance(module, AdoptionCode(name, seed, (), 50, False))
                balls = [numbers(row) for row in style["ballz info"]]
                return {"lid": numbers(style["256 eyelid color"][0])[0],
                        "balls": [[row[0], row[1], row[5]] for row in balls]}

            stock = materials(1)
            variants = adoption_variants(module.get("LNZ", name), len(stock["balls"]), 256)
            self.assertIn("outlineColor", {field for _, field, _, _ in variants}, name)
            cases[name] = [variants, stock, {seed: materials(seed) for seed in (1, 2, 20, 0x7fffffff)}]

        # Apply the compiled choices in the house renderer. A second Python
        # implementation of the random stream would miss errors in the browser.
        script = """
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {houseAppearance} from "./web/babyz/live-models.mjs";
const palette = Array.from({length: 256}, (_, i) => i);
for (const [name, [variants, stock, expected]] of Object.entries(JSON.parse(readFileSync(0)))) {
  const balls = stock.balls.map(([fill, outlineColor, size]) => ({fill, outlineColor, diameter: size + 100}));
  const form = {baseBallCount: balls.length, balls};
  const choice = {form, variants, lids: {upper: stock.lid}, sizeDifferences: stock.balls.map(row => row[2])};
  const source = {palette, frames: {}, appearances: {forms: {[name]: choice}}};
  for (const [seed, reference] of Object.entries(expected)) {
    const view = houseAppearance(source, name, undefined, Number(seed));
    const result = view.balls.map(b => [b.fill, b.outlineColor, b.diameter - 100]);
    assert.deepEqual({lid: view.lids.upper, balls: result}, reference, name + " seed " + seed);
  }
}
"""
        node = os.environ.get("NODE") or shutil.which("node")
        self.assertTrue(node, "The rebuilt appearance comparison needs Node.js.")
        subprocess.run([node, "--input-type=module", "-e", script], input=json.dumps(cases),
                       text=True, cwd=Path(__file__).resolve().parents[2], check=True, timeout=15)

    def test_each_appearance_in_the_installed_order_resolves_its_own_and_master_rows(self):
        game = Path(GAME_DIR)
        lines = (game / "baby.dat").read_text(encoding="cp1252").splitlines()
        self.assertEqual(lines[0], "[Linez Files]")
        self.assertEqual(tuple(row.split(".", 1)[0].upper() for row in lines[1:17]), APPEARANCES)
        module = PeFile(game / "Resource/BabyzRez.dll")
        for name in APPEARANCES:
            with self.subTest(appearance=name):
                appearance = adoption_appearance(module, AdoptionCode(name, 1, (), 50, False))
                self.assertEqual(len(appearance["ballz info"]), 120)
                self.assertGreaterEqual(len(appearance["add ball"]), 12)
                # BABYMASTER restarts the seed. Its first draw is 41 >> 2, hence branch 2 of 3.
                self.assertEqual(numbers(appearance["project ball"][-1]), [4, 63, 96])
                if name == "AB":
                    # AB has a fixed color override on balls 0 and 130. Its fifth and eighth unlabeled
                    # draws (19169 and 29358 before shifting) select brow branch 5 and iris branch 2.
                    self.assertEqual(numbers(appearance["ballz info"][0])[0], 43)
                    self.assertEqual(numbers(appearance["add ball"][10])[4], 43)
                    self.assertEqual(numbers(appearance["ballz info"][37])[5], 2)
                    self.assertEqual(numbers(appearance["ballz info"][68])[1], 12)
