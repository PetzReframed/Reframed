"""Compare adoption with rebuilt stock data or an installation. Only the instruction checks need Babyz.exe."""
from base64 import b64decode, b64encode
from itertools import islice
import json
import os
from pathlib import Path
import shutil
import struct
import subprocess
import unittest

from server.petz.assets import PeFile, _lnz_color_index, _lnz_random_values, numbers
from server.petz.textures import indexed_bitmap
from tests.babyz.baby_fixture import house_save
from tests.babyz.test_adoption_transfer import TransferChecks
from tests.babyz.test_house_appearance import AppearanceCacheChecks
from tools.babyz.adoption import (ALPHABET, APPEARANCES, AdoptionCode, adoption_appearance, adoption_catalog,
                                  adoption_outfit)
from tools.babyz.adoption_variants import adoption_cache_runs, adoption_variants
from tools.babyz.baby_appearance import baby_sections
from tools.babyz.baby_model import baby_form, clothing_form, house_appearances, layer_frames, live_frames, packed_form
from tools.babyz.ball_raster import TILE, load_texture, paint_list, texture_list
from tools.babyz.clothing import adoption_clothes, read_garments
from tools.babyz.doll_model import texture_entry
from tools.babyz.entry_animation import frame_poses
from tools.babyz.nursery_inventory import NURSERY_MODULE
from tools.babyz.pose_preview import appearance_eyes
from tools.babyz.voice_words import voice_words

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
    # The adoption dialog checks strlen against 12. SavePetzInfo requires 3000 through 3999.
    # LoadAdoptedPets strips the extension before copying the name into the header.
    (0x519409, "83f80c0f86"), (0x591168, "817df8b80b00007c09817df89f0f00007e05"),
    (0x5fe591, "e8afa1efff83c4048d85ecfeffff508d8daaf8ffff51e8146a0b00"),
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


SPRITE_CODE = (
    # Only a fresh baby constructs the two chromosomes. Adjective 1 has value 3.
    (0x582718, "6a036a01"), (0x58272a, "ff923c020000"), (0x58437b, "83bac0530900000f851a010000"),
    (0x58441b, "e888c4fbff"), (0x5408bd, "ff9274050000"), (0x6cecb8, "37095400"),
    (0x58444a, "8b89c0530900e8e2c10500"), (0x58445b, "8982b8530900"), (0x6cf0c4, "743e5900fd3f5900"),
    # Rand2, percent chance, the level table and the independent 0..50 ranges in EZSetGeneSpriteTrait.
    (0x4f9172, "85c07f088b4d08894df8"), (0x4f9187, "ff152c846c00c1f80299f7fe035508"),
    (0x4113d7, "ff152c846c00c1f80299b964000000"),
    (0x594164, "38405900414059005240590063405900744059007d40590086405900"), (0x594041, "6a146a00e81b51f6ff"),
    (0x594052, "6a466a1ee80a51f6ff"), (0x594063, "6a646a50e8f950f6ff"), (0x59407d, "c745f064000000"),
    (0x594086, "6a646a00e8d650f6ff"), (0x594095, "6a006a016a646a326a00e8c150f6ff"),
    (0x5940f4, "6a006a016a646a326a00e86250f6ff"),
    # Rows 11, 13 and 15..17, then distinct targets for 18 and 19. Row 20 takes zero either way.
    (0x540efa, "6a056a0b"), (0x540f16, "6a056a0d"), (0x540f32, "6a32"), (0x540f4d, "f7d81bc024fb83c005506a0f"),
    (0x540f71, "6a006a10"), (0x540f8d, "6a066a11"), (0x540fa9, "6a006a006a646a196a00e8ad81fbff"), (0x540fbc, "6a5a"),
    (0x540fd7, "f7d81bc0249c83c06450"), (0x54103d, "6a006a006a646a196a00e81981fbff"), (0x541050, "6a5a"),
    (0x54106b, "f7d81bc0249c83c06450"), (0x5410d2, "6a5a"), (0x54110b, "83e801f7d81bc040"),
    (0x54113c, "6a196a00e82080fbff"), (0x5412e0, "6a646a4be87c7efbff"), (0x54114e, "6a006a016a646a196a00e80880fbff"),
    (0x541438, "6a5a"), (0x5414a2, "c78518e6fcff00000000"), (0x541636, "c78500e6fcff00000000"),
    # The fixed and conditional levels are installed in this order. Row 30 precedes 28.
    (0x54177e, "6a056a17"), (0x5417c6, "f7d81bc083e00283c001506a18"), (0x5417eb, "6a056a19"), (0x541807, "6a056a1a"),
    (0x54184f, "f7d81bc083e00283c001506a1b"), (0x541874, "6a006a1e"), (0x541890, "6a026a1c"), (0x5418ac, "6a006a1f"),
    (0x5418f4, "f7d81bc083e00283c001506a20"), (0x541949, "83e04683c01450"), (0x54196d, "6a006a21"),
    (0x54198b, "6a056a21"), (0x5419a7, "6a056a22"), (0x5419c3, "6a056a23"), (0x5419df, "6a32"),
    (0x5419fa, "f7d81bc083e00283c001506a24"), (0x541a4f, "83e01483c04b50"), (0x541a73, "6a056a25"),
    (0x541a91, "6a006a25"),
    # Choose one state bit on row 6 and state zero on row 7. The remaining sprite and goal genes draw before combining.
    (0x541ac2, "6a5f"), (0x541ae1, "6a036a026a056a04e8ee74fbff"), (0x541af9, "6a0b6a086a016a006a096a07e88575fbff"),
    (0x541b33, "b806000000"), (0x541b7b, "6a008d4d8ce8fefd0900"), (0x541b96, "b807000000"),
    (0x5e19a9, "8b4d08d3e28955fc"), (0x541bde, "6a0f"), (0x541bfd, "6a32"), (0x541cad, "6a32"),
    (0x541de0, "6a4b6a19e87c73fbff"), (0x541e4b, "6a4b6a19e81173fbff"), (0x5421c7, "6a036a04"),
    (0x542211, "1bc0f7d8506a05"), (0x542230, "6a026a06"), (0x54224c, "6a016a07"), (0x542268, "6a0f"),
    (0x54228a, "6a08"), (0x5422a4, "6a026a09"),
    # Adjective 1 is nonzero, so row 5 gets level 0. Row 8 uses the result of the 15 percent draw.
    (0x5421e3, "6a01"), (0x5421f3, "ff9238020000f7d81bc040"), (0x542283, "f7d81bc0f7d8506a08"),
    # EZSetGeneGoalTrait level table, the first four target choices and both 0..50 ranges.
    (0x593fe1, "af3e5900b83e5900c93e5900da3e5900eb3e5900f43e5900fd3e5900"),
    (0x593eaf, "c745f000000000"), (0x593eb8, "6a146a00"), (0x593ec9, "6a466a1e"), (0x593eda, "6a646a50"),
    (0x593f0c, "6a006a006a646a326a00e84a52f6ff"), (0x593f6e, "6a006a006a646a326a00e8e851f6ff"),
    # The goal descriptor combines ten pairs through the same helper, then stores 32-byte DataValues.
    (0x5b94ec, "837df00a"), (0x5b9502, "e8c97f0200"), (0x5b951e, "c1e205"), (0x5b9529, "e85c8d0200"),
    # Combine in index order. Choose a target, interpolate or average. Average numeric ranges and draw a mode.
    (0x5e06c4, "e8698afdff"), (0x5b919d, "e82e830200"), (0x5e14fd, "e85c060000"),
    (0x5e1c10, "0b4db0894dd8e990010000"), (0x5e1cc3, "ff152c846c00c1f80299b964000000f7f933c083fa320f9cc0"),
    (0x5e1cf8, "83fa320f9cc0"), (0x5e1d30, "83fa190f9cc0"), (0x5e1d4f, "e81174f1ff"), (0x5e1d6a, "e8f673f1ff"),
    (0x5e1d7d, "8b45cc0345d0992bc2d1f88945d8"), (0x5e1d9a, "89558c8b459003458c992bc2d1f88945dc8b450c8b480c"),
    (0x5e1dcb, "ff152c846c00c1f80299b964000000f7f933c083fa320f9cc0"), (0x5b926c, "837df0270f8da2010000837df008"),
    (0x5b8fb8, "837de0000f8498000000"),
)


@unittest.skipUnless(GAME_DIR, "Set BABYZ_GAME_DIR to the Babyz installation to compare adoption appearances.")
class InstalledAdoptionTests(unittest.TestCase):
    def test_sprite_preferences_for_new_babies(self):
        exe = PeFile(Path(GAME_DIR) / "Babyz.exe")

        def compare(va, expected):
            with self.subTest(address=hex(va)):
                start = exe.rva_offset(va - 0x400000, len(expected))
                self.assertEqual(exe.data[start:start + len(expected)], expected)

        for va, expected in SPRITE_CODE:
            compare(va, bytes.fromhex(expected))
        # These known numeric pairs still take their draws in Combine. A zero
        # weight keeps them out of the toy comparison (0x5b8fb8).
        for i, row in enumerate((8, 9, 10, 12, 14, 21, 22)):
            start = 0x54095f + i * 0xcd
            for offset, mov, target in ((0, 0xb8, 0x42), (0x66, 0xb9, 0xa9)):
                compare(start + offset, bytes.fromhex("6a006a016a006a006a32"))
                compare(start + target, struct.pack("<BI", mov, row))

        # ConstructGenome gives the first four goals a fixed value of 50 and range zero on both chromosomes.
        for row, (first, second) in enumerate(((0x541eb1, 0x541f11), (0x541f72, 0x541fd5),
                                               (0x542039, 0x54209c), (0x542100, 0x542163))):
            for start, mov, zero in ((first, 0xb8, 0xc0), (second, 0xb9, 0xc9)):
                compare(start, bytes.fromhex("6a006a006a646a006a32"))
                index = struct.pack("<BI", mov, row) if row else bytes((0x33, zero))
                compare(start + (0x42 if start == first else 0x43), index)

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


def stock_headshot(game, module):
    colors = indexed_bitmap(PeFile(game / NURSERY_MODULE).get("BMP", "NURSERY"))[3]
    sections = baby_sections(module, colors)
    pose = [int(value) for line in sections["head shot"] for value in numbers(line)]
    # The house already carries this frame in the transition to crawling (test_installed_crawl.py).
    # Convert just that pose, two garments and the adoption forms without preparing a page.
    number = pose[0]
    poses = frame_poses(module, [number])
    stock = live_frames(module, colors, {number: poses[0]}, sections)
    _, stock["lidColors"] = appearance_eyes(sections, [numbers(row) for row in sections["ballz info"]], colors)
    garments = read_garments(game, ["White Diaper", "Yellow Socks"])
    if set(garments) != {"White Diaper", "Yellow Socks"}:
        raise AssertionError("Missing garments for the stock portrait comparison")
    stock["clothing"] = clothing_form(module, colors, garments, [], sections)
    candidate = {"frames": [number], "poses": poses}
    stock["appearances"] = house_appearances(module, colors, candidate, stock)
    return packed_form(stock), colors, pose


@unittest.skipUnless(GAME_DIR, "Set BABYZ_GAME_DIR to the rebuilt Babyz source folder or an installation.")
class RebuiltAdoptionTests(AppearanceCacheChecks, TransferChecks, unittest.TestCase):
    def test_stock_adoption_keeps_appearance_and_empty_word_list(self):
        game = Path(GAME_DIR)
        module = PeFile(game / "Resource/BabyzRez.dll")
        model, _, _ = stock_headshot(game, module)
        primary, retake = self.check_transfer(module, APPEARANCES[-1], [], model=model)
        _, dependent = self.check_transfer(module, APPEARANCES[0], [], model=model)
        self.check_played_pair(primary, dependent, retake, voice_words(game))

    def test_cache_rows_match_all_converted_stock_adoption_forms(self):
        module = PeFile(Path(GAME_DIR) / "Resource/BabyzRez.dll")
        cache = adoption_cache_runs(module)
        source_size = sum(len(module.get("LNZ", name)) for name in ("BABYMASTER", *APPEARANCES))
        self.assertLess(len(json.dumps(cache, separators=(",", ":"))), source_size)
        self.compare_cache(module, cache, APPEARANCES, (1, 2, 3, 20, 32767, 0x7fffffff))

    def test_all_stock_forms_write_matching_caches_with_selected_appearance(self):
        module = PeFile(Path(GAME_DIR) / "Resource/BabyzRez.dll")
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
                for key, size, fill in (("ballz info", 8, 0), ("add ball", 15, 4)):
                    for index, (line, original) in enumerate(zip(text[key], source[key], strict=True)):
                        # Added balls keep their parent and offsets before the fill and outline colors.
                        expected = (numbers(original) + [-1])[:size]
                        self.assertEqual(len(expected), size, (key, index))
                        for column in (fill, fill + 1):
                            expected[column] = _lnz_color_index(int(expected[column]))
                        expected[fill + 2] = 0  # The writer discards the speckle color.
                        self.assertEqual(numbers(line), expected, (key, index))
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
        self.assertLessEqual(len(house["textures"]), 18)
        clear = house["textures"][house["textureNames"].index("CLEAR")]
        self.assertEqual({clear["colors"][i] for i in b64decode(clear["pixels"])}, {-1})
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
import {adoptionPortrait, drawBabyFrame, houseAppearance} from "./web/babyz/live-models.mjs";
import {adoptionLinez} from "./web/babyz/adoption-cache.mjs";
import {savedBabyLayout} from "./web/babyz/save-layout.mjs";
import {fullBaby} from "./tests/babyz/kept-baby-fixture.mjs";
const {source, expected, samples, cache} = JSON.parse(readFileSync(0));
function details(form) {
  // Compare the used bitmaps and palette mappings, independent of their pooled indices.
  const textures = form.textures.map(value => createHash("sha256").update(JSON.stringify(value)).digest("hex"));
  const material = ball => ({...ball, texture: ball.texture === null ? null : textures[ball.texture]});
  const {head, attached, addedGroups, tears, lines} = form;
  return {head, attached, addedGroups, tears, lines, balls: form.balls.map(material),
          paint: form.paintBalls.map(material)};
}
for (const [name, {form}] of Object.entries(source.appearances.forms)) {
  const portrait = adoptionPortrait(source, 0, {appearance: name, seed: 20, fatness: 50});
  assert(portrait.data.some((channel, i) => i % 4 === 3 && channel), name + " portrait");
  // The saved form has resolved line modes. It must draw the same portrait on import.
  const {record} = adoptionLinez(cache, name, 20);
  const text = new TextDecoder().decode(record.subarray(0, record.indexOf(0)));
  const cacheText = text.slice(text.indexOf("\\n") + 1);
  const {materials} = savedBabyLayout(fullBaby({cacheText}));
  assert.ok(materials.lines?.length);
  assert.deepEqual(materials.eyelashes, form.eyelashes);
  assert.deepEqual(materials.thinFat, [...form.thinFat].sort(([a], [b]) => a - b));
  const restored = houseAppearance(source, name, materials, 20);
  assert.deepEqual(restored.thinFat, materials.thinFat);
  assert.deepEqual(materials.omissions.filter(i => i >= 124 && i < 130), [124, 125, 126, 127, 128, 129]);
  const teeth = houseAppearance(source, name,
    {...materials, omissions: materials.omissions.filter(i => i < 124 || i >= 130)}, 20);
  assert.deepEqual(teeth.balls.slice(124, 130).map(ball => ball.shown), [true, true, false, false, false, false]);
  assert.deepEqual(teeth.attached[124], materials.added[4].slice(0, 4));
  assert.deepEqual(teeth.attached[125], materials.added[5].slice(0, 4));
  assert.ok(teeth.head.balls.includes(124) && teeth.head.balls.includes(125));
  const clear = source.appearances.textures[source.appearances.textureNames.indexOf("CLEAR")];
  assert.equal(teeth.textures[teeth.balls[124].texture], clear);
  if (name === "AB") {
    // The adoption forms have no tooth line. Add CU's upper-right connection and open the mouth.
    const line = {start: 124, end: 125, fill: 15, left: -1, right: -1,
                  startWidth: 100, endWidth: 100, outline: 1, fuzz: -1, mode: 0};
    const joined = houseAppearance(source, name, {...materials, lines: [...materials.lines, line],
      omissions: materials.omissions.filter(i => i !== 124 && i !== 125)}, 20);
    const pixels = model => Buffer.from(drawBabyFrame(model, 4906, null, -16, null, "4906:4664").data);
    assert(pixels(restored).equals(pixels(teeth)));
    assert(!pixels(restored).equals(pixels(joined)));
  }
  const copy = adoptionPortrait(restored, 0, {fatness: 50});
  assert(Buffer.from(copy.data).equals(Buffer.from(portrait.data)), name + " reimported portrait");
  if (name === "AB") {
    const fed = adoptionPortrait(source, 0, {appearance: name, seed: 20, fatness: 100});
    const imported = adoptionPortrait(restored, 0, {fatness: 100});
    assert(Buffer.from(imported.data).equals(Buffer.from(fed.data)), name + " reimported body");
  }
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
        data = json.dumps({"source": source, "expected": expected, "samples": samples,
                           "cache": adoption_cache_runs(module)})
        subprocess.run([node, "--input-type=module", "-e", script], input=data,
                       text=True, cwd=Path(__file__).resolve().parents[2], check=True, timeout=15)

    def test_the_saved_headshot_draws_from_the_packed_stock_frame_for_every_appearance(self):
        game = Path(GAME_DIR)
        module = PeFile(game / "Resource/BabyzRez.dll")
        stock, colors, pose = stock_headshot(game, module)
        self.assertEqual(pose, [1123, -43, 0, -1, 43, 7, 0, 32, 32, 26, 26, 1, -2])
        script = """
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {babyHeadshot, drawRosterPortrait} from "./web/babyz/live-models.mjs";
import {savedBabyLayout} from "./web/babyz/save-layout.mjs";
import {fullBaby} from "./tests/babyz/kept-baby-fixture.mjs";
const source = {textContent: readFileSync(0, "utf8")};
const stock = JSON.parse(source.textContent);
const doc = {getElementById: id => id === "baby-live" ? source : id === "baby-eyes" ? {dataset: stock.lidColors} : null};
const context = {
  createImageData: (width, height) => ({data: new Uint8ClampedArray(width * height * 4)}),
  putImageData: image => { context.image = image; },
};
for (const appearance of ["", ...Object.keys(stock.appearances.forms)]) {
  const options = {appearance, seed: 20, fatness: 50};
  const canvas = {hidden: true, getContext: () => context};
  drawRosterPortrait(doc, canvas, options);
  assert.equal(canvas.hidden, false, appearance || "CU");
  assert.equal(context.image.data.length, 200 * 150 * 4);
  assert.equal(context.image.data[(75 * 200 + 100) * 4 + 3], 255);
  const dib = babyHeadshot(stock, options);
  assert.equal(dib?.length, 31064, appearance || "CU");
  const shot = rows => {
    const cacheText = ["[Head Shot]", ...rows, ""].join("\\n");
    const {materials} = savedBabyLayout(fullBaby({cacheText}));
    return babyHeadshot(stock, {...options, materials});
  };
  assert.deepEqual(shot([1123, -43, 0, -1, 43, 7, 0, "32, 32", "26, 26", "1, -2"]), dib);
  const changed = shot([1123, -30, 4, 0, 32, 1, 2, "12, 80", "-8, 16", "-3, 0"]);
  assert.equal(changed?.length, 31064, appearance || "CU");
  assert(!Buffer.from(changed).equals(dib), appearance || "CU");
  process.stdout.write(dib);
}
assert.equal(typeof stock.frames[1123].frame, "string");
"""
        result = subprocess.run([os.environ.get("NODE") or "node", "--input-type=module", "-e", script],
                                input=json.dumps(stock).encode(), stdout=subprocess.PIPE,
                                cwd=Path(__file__).resolve().parents[2], check=True, timeout=15)
        self.assertEqual(len(result.stdout), (1 + len(APPEARANCES)) * 31064)
        for index, name in enumerate(("CU", *APPEARANCES)):
            with self.subTest(appearance=name):
                dib = result.stdout[index * 31064:(index + 1) * 31064]
                width, height, pixels, palette = indexed_bitmap(dib)
                self.assertEqual((width, height, palette), (200, 150, colors))
                self.assertEqual(pixels[0], 177)
                self.assertGreater(pixels.count(244), 0)
                self.assertNotEqual(pixels[75 * width + 100], 177)

    def test_a_generated_save_draws_its_own_brows_head_and_irises_over_the_seeded_form(self):
        game = Path(GAME_DIR)
        module = PeFile(game / "Resource/BabyzRez.dll")
        colors = indexed_bitmap(PeFile(game / NURSERY_MODULE).get("BMP", "NURSERY"))[3]
        poses = frame_poses(module, [0])
        stock = live_frames(module, colors, {0: poses[0]})
        pairs = [(626, 629), (4906, 4664)]
        candidate = {"frames": [0], "poses": poses, "layerPoses": {"face": [(a, (b,)) for a, b in pairs]}}
        appearances = house_appearances(module, colors, candidate, stock)
        # The generated save carries a different variation from the adoption code's numeric prefix.
        sections = adoption_appearance(module, AdoptionCode("BRB", 1, (), 50, False))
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
        # Include one custom marking before the stock spots so both direction and insertion order matter.
        sections["paint ballz"].insert(0, "63 45 3 0 -4 35 -1 0 -1 -1 -1 0")
        paint = [" ".join(f"{v:g}" for v in numbers(row)) for row in sections["paint ballz"]]
        # The first strand keeps its parent but changes offset, color, size and stock texture.
        sections["add ball"][18] = f"63 12 -92 -10 17 244 0 1 0 -1 17 8 0 {len(sections['texture list']) - 1}"
        # Two extra curls turn with the head. One inherits the parent's area.
        end = 120 + len(sections["add ball"])
        sections["add ball"].extend(["63 12 -95 -15 18 244 0 1 0 -1 18 8 0 -1 -1",
                                     "63 28 -110 -15 17 244 0 2 0 -1 12 0 0 -1 -1"])
        sections["linez"].append(f"{end} {end + 1} 1 18 -1 -1 70 80 -1 0")
        added = [" ".join(f"{v:g}" for v in numbers(row)) for row in sections["add ball"]]
        sections["omissions"].extend(["37", "139"])
        # Attach lashes to the existing brows and recolor a connecting line.
        sections["eyelash info"] = ["4 7 8 7 4 -1", "17", "55", "78", "37 39 41 43 45 -1", "38 40 42 44 46 -1"]
        sections["linez"][0] = "10 4 -1 57 244 244 95 95 1 0"
        lines = [" ".join(f"{v:g}" for v in numbers(row)) for row in sections["linez"]]
        # A compatible save can also change spacing, radii and the default line order independently.
        sections["default scales"] = ["90", "115"]
        sections["no texture rotate"] = ["38", "138"]
        sections["head enlargement"] = ["105", "10"]
        sections["feet enlargement"] = ["90", "-10"]
        sections["draw linez before ballz"] = ["0"]
        sections["draw small balls"] = ["0"]
        sections["head rotation limits"] = ["-12 16"]
        sections["head tilt limits"] = ["-8 5"]
        sections["move"] = ["35 0 -3 5 63", "36 0 -3 5", "68 0 -3 5", "69 0 -3 5", "63 -7 1 0"]
        sections["project ball"] = ["93 121 250", "4 63 94"]
        reference = packed_form(live_frames(module, colors, {0: poses[0]}, sections))
        cache = ("[Texture List]\n" + "\n".join(sections["texture list"]) + "\n[Ballz Info]\n" +
                 "\n".join(sections["ballz info"]) + "\n[256 Eyelid Color]\n41\n[Paint Ballz]\n" +
                 "\n".join(paint) + "\n[Add Ball]\n" + "\n".join(added) + "\n[Linez]\n" +
                 "\n".join(lines) + "\n[Eyelash Info]\n" + "\n".join(sections["eyelash info"]) +
                 "\n[No Texture Rotate]\n38\n138" +
                 "\n[Head Enlargement]\n105\n10\n[Feet Enlargement]\n90\n-10" +
                 "\n[Default Scales]\n90\n115\n[Draw Linez Before Ballz]\n0\n[Draw Small Balls]\n0\n" +
                 "[Head Rotation Limits]\n-12 16\n[Head Tilt Limits]\n-8 5\n[Omissions]\n" +
                 "\n".join(sections["omissions"]) + "\n[Move]\n" + "\n".join(sections["move"]) +
                 "\n[Project Ball]\n" + "\n".join(sections["project ball"]) + "\n").encode("ascii")
        reference["layers"] = layer_frames(module, pairs, sections)
        save = house_save(1_800_000_000, cache=cache, variation_seed=1)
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
assert.equal(variationSeed, 1);
const shown = houseAppearance(house, appearance, materials, variationSeed);
assert.deepEqual(shown.scales, reference.scales);
assert.deepEqual(shown.fixedTextures, [38, 138]);
assert.deepEqual(shown.fixedTextures, reference.fixedTextures);
assert.deepEqual(materials.enlargement, {head: 115, feet: 80});
assert.deepEqual(shown.balls.slice(0, 120).map(ball => ball.diameter),
  reference.balls.slice(0, 120).map(ball => ball.diameter));
assert.deepEqual(shown.head, reference.head);
assert.equal(shown.drawSmallBalls, reference.drawSmallBalls);
assert.equal(shown.drawLinesBeforeBalls, reference.drawLinesBeforeBalls);
assert.deepEqual(shown.lines, reference.lines);
assert.deepEqual(shown.eyelashes, reference.eyelashes);
assert.deepEqual(shown.attached[138], reference.attached[138]);
assert.deepEqual(shown.balls.map(b => b.shown), reference.balls.map(b => b.shown));
assert.equal(shown.balls[138].diameter, reference.balls[138].diameter);
assert.equal(shown.lidColors.upper, house.palette[41]);
assert.equal(shown.lidColors.skin, house.palette[43]);
assert.deepEqual(shown.paintBalls[0], reference.paintBalls[0]);
assert.deepEqual(shown.spots.map(spot => spot.at), reference.spots.map(spot => spot.at));
for (const ball of shown.balls.slice(37, 47)) {
  assert.deepEqual(shown.textures[ball.texture], reference.textures[reference.balls[37].texture]);
}
for (const turn of [0, 32, 64, -64]) for (const layers of ["", "626:629", "4906:4664"]) {
  const lids = {leftClosure: 32, rightClosure: 32, leftSlant: 26, rightSlant: 26};
  const picture = drawBabyFrame({...shown, lids}, 0, null, turn, null, layers);
  assert(picture.data.length > 100);
  const expected = drawBabyFrame({...reference, lids}, 0, null, turn, null, layers);
  assert.deepEqual([picture.width, picture.height], [expected.width, expected.height]);
  assert(Buffer.from(picture.data).equals(Buffer.from(expected.data)), "turn " + turn + " layers " + layers);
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
    assert.deepEqual({lid: view.lidColors.upper, balls: result}, reference, name + " seed " + seed);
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
