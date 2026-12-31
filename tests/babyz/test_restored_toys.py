"""Asset-free checks for restored Babyz toys, LNZ fixups, supplemental textures and palette remapping
(tools/babyz/restored_toys.py, babyz/toys.md, babyz/feeding.md)."""

from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from server.petz.assets import lnz_sections, numbers
from server.petz.textures import indexed_bitmap
from tests.petz.fixtures.resource_pe import resource_pe
from tools.babyz.restored_toys import (
    KITCHEN_RESTORED,
    PLAYROOM_RESTORED,
    RESTORED_3D_TOYS,
    RESTORED_DOLLS,
    RESTORED_RATTLES,
    RESTORED_SIPPY_CUPS,
    RESTORED_SPOONS,
    SURPRISE_TOYS,
    THUMBNAIL_BOUNDS,
    TRANSPARENT,
    normalized_lnz,
    remap_petz_frames,
    restored_skeleton,
    restored_source_module,
    supplemental_texture_bmp,
)
from server.petz.assets import PeFile


class RestoredToysTests(unittest.TestCase):
    def test_dots_texture_unpacks_to_a_valid_64x64_8bit_bitmap(self):
        bmp = supplemental_texture_bmp("DOTS")
        self.assertIsNotNone(bmp)
        width, height, pixels, colors = indexed_bitmap(bmp)
        self.assertEqual((width, height), (64, 64))
        self.assertEqual(len(colors), 256)
        self.assertGreater(len(set(pixels)), 1)
        self.assertIsNone(supplemental_texture_bmp("NONEXISTENT_TEXTURE"))

    def test_normalized_lnz_repairs_sipcupblue_restored_spoons_and_piggy(self):
        sipcup_text = (
            b"[Paint Ballz]\r\n"
            b"3, 10, 0.2, 0.0, 0.0, 15, 0, -1, -1, -1\r\n"
            b"3, 10, -0.2, 0.0, 0.0, 15, 0, -1,\t-1,\r\n"
        )
        spoon_text = b"[Ballz Info]\r\n156, 244, 0, 0, 0, 1, 30, 0\r\n[Add Ball]\r\n; existing section\r\n"
        piggy_text = (
            b"[Add Ball]\r\n"
            b"0\t-5,\t-30,\t1,\t15\t-1\t-1\t1\t0\t-1\t0\t0\t0\t1\r\n"
            b"1\t0,\t0,\t0,\t15\t-1\t-1\t1\t0\t-1\t0\t0\t0\t1\r\n"
        )
        pe_bytes, _ = resource_pe({
            ("LNZ", "SIPCUPBLUE"): sipcup_text,
            ("LNZ", "SPOONGREEN"): spoon_text,
            ("LNZ", "SPOONWHITE"): b"[Ballz Info]\r\n156, 244, 0, 0, 0, 1, 30, 0\r\n",
            ("LNZ", "SPOONWOODEN"): spoon_text,
            ("LNZ", "PIGGY"): piggy_text,
        })
        with TemporaryDirectory() as temp:
            path = Path(temp) / "BabyzRez.dll"
            path.write_bytes(pe_bytes)
            module = PeFile(path)

        fixed_cup = lnz_sections(normalized_lnz(module, "SIPCUPBLUE"))
        paint_rows = [numbers(row) for row in fixed_cup["paint ballz"]]
        self.assertEqual(len(paint_rows), 2)
        self.assertEqual(paint_rows[1][-1], -1)

        for spoon in ("SPOONGREEN", "SPOONWHITE", "SPOONWOODEN"):
            with self.subTest(spoon=spoon):
                add_rows = [numbers(row) for row in lnz_sections(normalized_lnz(module, spoon))["add ball"]]
                self.assertEqual(len(add_rows), 4)
                self.assertTrue(all(row[0] == 15 and row[9] == 1 for row in add_rows))

        piggy_rows = [numbers(row) for row in lnz_sections(normalized_lnz(module, "PIGGY"))["add ball"]]
        self.assertEqual(piggy_rows[0][:4], [2, -20, 0, 0])
        self.assertEqual(piggy_rows[0][9], 1)

    def test_remap_petz_frames_keeps_transparent_253_and_avoids_mapping_opaque_to_253(self):
        palette = ["#000000"] * 256
        palette[10] = "#ffffff"
        palette[20] = "#800000"
        palette[TRANSPARENT] = "#ff00ff"
        # Petz index 253 is magenta (#ff00ff) and transparent; Petz index 0 is white, index 1 is dark red (#800000),
        # index 250 is magenta (#ff00ff) in Petz's system tail and must NOT map onto transparent index 253.
        frame = {"width": 4, "height": 1, "pixels": bytes([0, 1, 250, TRANSPARENT])}
        [remapped] = remap_petz_frames([frame], palette)
        self.assertEqual(remapped["pixels"][0], 10)
        self.assertEqual(remapped["pixels"][1], 20)
        self.assertNotEqual(remapped["pixels"][2], TRANSPARENT)
        self.assertEqual(remapped["pixels"][3], TRANSPARENT)
        # Original frame buffer is not mutated.
        self.assertEqual(frame["pixels"], bytes([0, 1, 250, TRANSPARENT]))

    def test_restored_catalog_mappings_cover_every_playroom_and_kitchen_entry(self):
        self.assertEqual(len(PLAYROOM_RESTORED), 6)
        self.assertEqual(dict(PLAYROOM_RESTORED)["Surprise"], "surprise-box")
        self.assertNotIn("Empty Surprise Box", dict(PLAYROOM_RESTORED))
        self.assertNotIn("Surprise Lid", dict(PLAYROOM_RESTORED))
        self.assertEqual(SURPRISE_TOYS, ("Surprise", "Surprise Lid"))
        self.assertEqual(len(KITCHEN_RESTORED), 6)
        self.assertEqual(set(RESTORED_3D_TOYS), set(THUMBNAIL_BOUNDS))
        for name in RESTORED_DOLLS:
            self.assertEqual(restored_skeleton(name), "DOLL")
            self.assertEqual(restored_source_module(name), "Teddy Bear")
        for name in RESTORED_RATTLES:
            self.assertEqual(restored_skeleton(name), "RATTLE")
            self.assertEqual(restored_source_module(name), "Rattle")
        for name in RESTORED_SIPPY_CUPS:
            self.assertEqual(restored_skeleton(name), "MILK")
            self.assertEqual(restored_source_module(name), "Milk Bottle")
        for name in RESTORED_SPOONS:
            self.assertEqual(restored_skeleton(name), "SPOON")
            self.assertEqual(restored_source_module(name), "Spoon")
        for name in SURPRISE_TOYS:
            self.assertIsNone(restored_skeleton(name))
            self.assertEqual(restored_source_module(name), "Surprise")


if __name__ == "__main__":
    unittest.main()
