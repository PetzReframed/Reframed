"""Authored inputs for the Babyz adoption appearance reader."""
import unittest
from unittest.mock import patch

from server.petz.assets import AssetError, numbers
from tools.babyz.adoption import AdoptionCode, adoption_appearance, parse_adoption_code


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
        self.assertEqual(parse_adoption_code("20-rcba-aaaP-eie"), AdoptionCode("WGX", 20, (0,), 37, True))
        self.assertEqual(parse_adoption_code("9-jdbc-daem-dgd"), AdoptionCode("BRB", 9, (0, 1, 2, -1, 3), 25, False))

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
