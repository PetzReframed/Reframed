"""Authored inputs for the Babyz adoption appearance reader."""
from hashlib import sha256
import json
import unittest
from unittest.mock import patch

from server.petz.assets import AssetError, numbers
from tests.babyz.baby_fixture import TWIN_CODE, baby_name
from tools.babyz.adoption import (AdoptionCode, adoption_appearance, adoption_catalog, adoption_outfit, new_baby,
                                  parse_adoption_code)
from tools.babyz.clothing import FLAT_KINDS, WHITE_DIAPER, Garment, adoption_clothes
from tools.babyz.nursery_browser import storage_panel


MIX = """# Select each garment separately
MixAndMatchSocks= 25 {Clot_Socks.clz}
MixAndMatchHats= 10 {Clot_Hat.clz, Clot_Bow.clz}
MixAndMatchOveralls= 25 {Clot_Overall.clz}
MixAndMatchSweaters= 25 {Clot_Top.clz}
MixAndMatchPants= 25 {Clot_Pants.clz}
"""
OUTFITS = r"""[BoyClothing]
FullOutfits= { &!&
{Clot_Top.clz, Clot_Socks.clz}}
""" + MIX + r"""[GirlClothing]
FullOutfits= { &!&
{Clot_Socks.clz}, &!&
{Clot_Pants.clz}}
""" + MIX + r"""[Clothing]
Clot_Socks.clz = \Resource\Clothes\Socks.clo
Clot_Top.clz = \Resource\Clothes\Top.clo
Clot_Hat.clz = \Resource\Clothes\Hat.clo
Clot_Bow.clz = \Resource\Clothes\Bow.clo
Clot_Overall.clz = \Resource\Clothes\Overall.clo
Clot_Pants.clz = \Resource\Clothes\Pants.clo
"""
# Small authored sections. The seeded choices affect separate, shared and inherited rows.
MASTER = b"""[Project Ball]
#3
4, 63, 93
#2
4, 63, 96
#1
4, 63, 98
##
[Move]
3, 0, 0, 0
"""
OWN = b"""[Ballz Info]
5, 1, -1, 0, -1, 3, 2, -1
4, 2, -1, 0, -1, 1, 3, -1
[Add Ball]
1, 0, 5, 0, 12, 2, -1, 0, 0, -1, 22, 8, 0, -1
[Move]
#3.Z
1, 2, 3, 4
#2.Y
1, 3, 4, 5
#1.X
1, 4, 5, 6
##
[Color Info Override]
#3
0, 16
#2
0, 17
#1
0, 18
##
2, 98
[Ball Size Override]
0, -8
2, 48
[Outline Color Override]
#3.Z
1, 22
#2.Y
1, 21
#1.X
1, 20
##
2, 9
"""


class AppearanceModule:
    def __init__(self, name, own=OWN):
        self.resources = {("LNZ", name): own, ("LNZ", "BABYMASTER"): MASTER}

    def get(self, kind, name):
        return self.resources[kind, name]


class AdoptionTests(unittest.TestCase):
    def test_authored_descriptors_keep_the_seed_outfit_fatness_and_twin_flag_separate(self):
        self.assertEqual(parse_adoption_code("1-bbaa-aaar-gbd"), AdoptionCode("AB", 1, (), 50, False))
        self.assertEqual(parse_adoption_code(TWIN_CODE), AdoptionCode("WGX", 20, (0,), 37, True))
        self.assertEqual(parse_adoption_code("9-jdbc-daem-dgd"), AdoptionCode("BRB", 9, (0, 1, 2, -1, 3), 25, False))

    def test_twins_keep_separate_storage_identities_even_when_the_child_and_food_draws_match(self):
        names = [baby_name(f"twin-{slot}") for slot in (1, 2)]
        with patch("tools.babyz.adoption.randrange", side_effect=[4, 0, 16] * 2):
            twins = [new_baby(name, TWIN_CODE) for name in names]
        self.assertEqual(twins[0].code, twins[1].code)
        identifiers = []
        for baby, name in zip(twins, names, strict=True):
            panel = storage_panel("Nursery", None, adoption=baby)
            # Existing pages key each baby by name, resolved code, child script and dislikes.
            fields = [name, ["WGX", 20, [0], 37, True], 2, [112]]
            identity = sha256(json.dumps(fields).encode("ascii")).hexdigest()
            self.assertIn(f'data-adoption-id="{identity}"', panel)
            self.assertIn(f'data-adoption-name="{name}"', panel)
            self.assertNotIn(TWIN_CODE, panel)
            identifiers.append(identity)
        self.assertNotEqual(*identifiers)

    def test_invalid_or_partial_input_is_rejected_without_echoing_the_code(self):
        for code in ("", "1", "1-bbaa-aaar-gb", "1-bbaa-aaar-gbd!", "1-bbaa-aaar-gbl",
                     "1-bbaa-aaar-gbb", "1-bbaa-aaas-gbd", "1-sbaa-aaaJ-gbd", "1-beaa-aaau-gbd"):
            with self.assertRaises(AssetError) as error:
                parse_adoption_code(code)
            self.assertEqual(str(error.exception), "Invalid Babyz adoption code")

    def test_master_uses_its_own_first_draw_and_lettered_groups_stay_together(self):
        code = parse_adoption_code("1-bbaa-aaar-gbd")
        appearance = adoption_appearance(AppearanceModule("AB"), code)
        # With seed 1, the sequential and Z draws are 10 and 11 respectively.
        self.assertEqual(appearance["project ball"], ["4, 63, 96"])
        self.assertEqual(appearance["move"], ["1, 2, 3, 4"])
        self.assertEqual(list(map(numbers, appearance["ballz info"])),
                         [[17, 1, -1, 0, -1, -8, 2, -1], [4, 22, -1, 0, -1, 1, 3, -1]])
        self.assertEqual(numbers(appearance["add ball"][0]), [1, 0, 5, 0, 98, 9, -1, 0, 0, -1, 48, 8, 0, -1])
        self.assertFalse(any(name.endswith(" override") for name in appearance))
        other = adoption_appearance(AppearanceModule("AB"), code._replace(seed=2))
        self.assertEqual(other["project ball"], ["4, 63, 93"])
        self.assertEqual(other["move"], ["1, 4, 5, 6"])
        self.assertEqual(numbers(other["ballz info"][0])[0], 16)
        self.assertEqual(numbers(other["ballz info"][1])[1], 20)

    def test_a_hair_tip_without_a_texture_keeps_the_untextured_default(self):
        own = OWN.replace(b"22, 8, 0, -1", b"22, 8, 0,")
        appearance = adoption_appearance(AppearanceModule("AB", own), AdoptionCode("AB", 1, (), 50, False))
        self.assertEqual(numbers(appearance["add ball"][0])[-2:], [0, -1])

    def test_a_trailing_zero_in_the_source_keeps_the_paint_projection_flag(self):
        own = OWN + b"[Paint Ballz]\n0, 20, 0, .3, -1, 17, -1, 0, -1, -1, -1, 1, 0\n"
        appearance = adoption_appearance(AppearanceModule("AB", own), AdoptionCode("AB", 1, (), 50, False))
        self.assertEqual(numbers(appearance["paint ballz"][0]), [0, 20, 0, .3, -1, 17, -1, 0, -1, -1, -1, 1])

    def test_script_and_food_are_separate_draws_and_a_bottle_never_becomes_a_dislike(self):
        # The 75 percent draw fails at 75. At 74 it can select the bottle or a hand-fed food.
        for words, script, dislikes in (([0, 300], 1, ()), ([4, 296, 0], 2, ()), ([8, 296, 32], 3, (116,))):
            with patch("tools.babyz.adoption.randrange", side_effect=words) as draw:
                baby = new_baby(baby_name(f"script-{script}"), "1-bbaa-aaar-gbd")
                self.assertEqual((baby.load_type, baby.disliked_foods), (script, dislikes))
                self.assertEqual(draw.call_count, len(words))

    def test_both_clothing_lists_and_separate_garment_indices_follow_the_code(self):
        text = OUTFITS
        code = AdoptionCode("ABX", 1, (0,), 50, False)
        self.assertEqual(adoption_outfit(text, code), ["Top", "Socks"])
        girl = code._replace(appearance="BGX", outfit=(1,))
        self.assertEqual(adoption_outfit(text, girl), ["Pants"])
        self.assertEqual(adoption_outfit(text, girl._replace(outfit=(0, 1, -1, 0, 0))),
                         ["Socks", "Bow", "Top", "Pants"])
        self.assertEqual(adoption_outfit(text, code._replace(outfit=())), [])
        with self.assertRaises(AssetError):
            adoption_outfit(text, girl._replace(outfit=(7,)))

    def test_browser_catalog_keeps_the_clothing_slots_in_code_order(self):
        mix = [["Socks"], ["Hat", "Bow"], ["Overall"], ["Top"], ["Pants"]]
        self.assertEqual(adoption_catalog(OUTFITS), {
            "boy": {"full": [["Top", "Socks"]], "mix": mix},
            "girl": {"full": [["Socks"], ["Pants"]], "mix": mix},
        })

    def test_only_the_browser_catalog_needs_every_outfit_and_garment(self):
        code = AdoptionCode("BGX", 1, (0, 1, -1, 0, 0), 50, False)
        for incomplete in (OUTFITS.replace(MIX, "", 1), OUTFITS.replace("Clot_Hat.clz =", "Unknown ="),
                           OUTFITS.replace("MixAndMatchHats= 10 {Clot_Hat.clz, Clot_Bow.clz}", "MixAndMatchHats=", 1),
                           OUTFITS.replace("Overall.clo", "Overall.txt"), OUTFITS.replace("Clot_Hat.clz,", ",")):
            with self.assertRaises(AssetError):
                adoption_catalog(incomplete)
            self.assertEqual(adoption_outfit(incomplete, code), ["Socks", "Bow", "Top", "Pants"])

    def test_clothes_go_on_in_order_and_a_jumper_takes_off_socks_and_blocks_a_shirt(self):
        garments = {name: Garment(kind, [], [], []) for kind, name in enumerate(FLAT_KINDS, 1)}
        garments[WHITE_DIAPER] = garments["Diaper"]
        for outfit, worn in (
            (["Socks", "Jumper", "Shirt", "Pants", "Socks"], ["Jumper"]),
            (["Socks", "Onesie", "Shirt", "Diaper"], ["Socks", "Onesie"]),
            (["Diaper", "Coveralls", "Pants"], ["Coveralls"]),
            (["Shirt", "Jumper", "Pants"], ["Shirt", "Pants"]),
            (["Pants", "Shirt", "Diaper"], ["Pants", "Shirt"]),
            (["Socks", "Shirt", "Socks"], ["Socks", "Shirt", WHITE_DIAPER]),
            (["Diaper"], ["Diaper"]),
            (["Missing", "Socks"], ["Socks", WHITE_DIAPER]),
            ([], [WHITE_DIAPER]),
        ):
            with self.subTest(outfit=outfit):
                self.assertEqual(adoption_clothes(outfit, garments), worn)

    def test_new_baby_resolves_zero_seed_before_storing_the_adoption(self):
        with patch("tools.babyz.adoption.randrange", side_effect=[0, 300, 0]) as draw:
            baby = new_baby(baby_name("zero-seed"), "0-bbaa-aaaq-gbd")
        self.assertEqual(baby.code.seed, 1)
        self.assertEqual(draw.call_count, 3)

    def test_zero_seed_draws_once_and_uses_at_least_one(self):
        code = AdoptionCode("WGX", 0, (), 50, False)
        module = AppearanceModule("WGX")
        with patch("tools.babyz.adoption.randrange", return_value=0) as draw:
            self.assertEqual(adoption_appearance(module, code), adoption_appearance(module, code._replace(seed=1)))
            draw.assert_called_once_with(32768)

    def test_invalid_override_indices_do_not_select_the_last_ball_or_an_unrelated_row(self):
        for row in (b"-1, 99", b"3, 99", b"1.5, 99", b"2"):
            module = AppearanceModule("AB", OWN.replace(b"2, 98", row))
            with self.assertRaises(AssetError):
                adoption_appearance(module, AdoptionCode("AB", 1, (), 50, False))
