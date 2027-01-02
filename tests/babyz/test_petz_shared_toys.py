import struct
import unittest

from tools.babyz.petz_shared_toys import (
    PETZ_TOYS_DIR,
    decode_petz_spr_bytes,
    is_stock_babyz_toy_pe,
    petz_frames_of,
    petz_propeller_plane_sounds,
    petz_toy_groups_and_attrs,
)


def _synthetic_spr(seq_name: bytes, encoding: int, width: int, height: int, runs: bytes,
                   left: int = 10, top: int = 20) -> bytes:
    payload = struct.pack("<I", 4 + len(runs)) + runs
    record = struct.pack("<hhhhHHIII", left, top, 0, 0, height, width, 0, width * height, encoding)
    seq = (
        bytes([len(seq_name)])
        + seq_name
        + b"\0"
        + struct.pack("<iI", 24 if encoding in (2, 3) else 8, 1)
        + record
        + struct.pack("<i", len(payload))
        + payload
    )
    return struct.pack("<II", 1, 0) + seq


class _FakePe:
    def __init__(self, section_count: int, byte_size: int):
        self.sections = [(0x1000 * i, 0x1000, 0x1000 * i) for i in range(section_count)]
        self.data = bytes(byte_size)


class PetzSharedToysTests(unittest.TestCase):
    def test_decode_mode1_and_mode3_spr_with_rebasing_and_downscaling(self):
        # Mode 1: 1 transparent pixel (0x81), 1 literal palette index 0 (0x01, 0x00 -> white).
        spr1 = _synthetic_spr(b"Awaya", 1, 2, 1, bytes([0x81, 0x01, 0x00]))
        frames1 = decode_petz_spr_bytes(spr1, offset=(100, 200))
        self.assertEqual(len(frames1), 1)
        self.assertEqual(frames1[0]["name"], "AwayA")
        self.assertEqual((frames1[0]["left"], frames1[0]["top"]), (110, 220))
        self.assertEqual(list(frames1[0]["rgba"]), [0, 0, 0, 0, 255, 255, 255, 255])
        self.assertTrue(frames1[0]["png"].startswith(b"\x89PNG\r\n\x1a\n"))

        # Mode 3: 1 pixel at 1/3 alpha (0x41 + BGR), 1 pixel at full alpha (0xC1 + BGR).
        spr3 = _synthetic_spr(b"UsedA", 3, 2, 1, bytes([0x41, 10, 20, 30, 0xC1, 40, 50, 60]))
        frames3 = decode_petz_spr_bytes(spr3, rename={"UsedA": "Scrubbing"})
        self.assertEqual(frames3[0]["name"], "Scrubbing")
        self.assertEqual(list(frames3[0]["rgba"]), [30, 20, 10, 85, 60, 50, 40, 255])

        # Area-averaged RGBA downscaling keeps bottom-center shelf alignment.
        spr_big = _synthetic_spr(b"AwayA", 2, 4, 4, bytes([0x10]) + bytes([20, 40, 200] * 16), left=10, top=10)
        scaled = decode_petz_spr_bytes(spr_big, max_size=(2, 2))[0]
        self.assertEqual((scaled["width"], scaled["height"]), (2, 2))
        self.assertEqual(scaled["bottom"], 14)

    def test_synthetic_fixture_pe_is_untouched_while_stock_pe_upgrades_when_assets_present(self):
        synthetic = _FakePe(1, 4096)
        self.assertFalse(is_stock_babyz_toy_pe(synthetic))
        self.assertIsNone(petz_frames_of(synthetic, "BALL_B2"))
        self.assertEqual(petz_toy_groups_and_attrs(synthetic, "Beach Ball", ("RestingA",)), (("RestingA",), ""))
        self.assertIsNone(petz_propeller_plane_sounds(synthetic))

        stock = _FakePe(4, 65536)
        self.assertTrue(is_stock_babyz_toy_pe(stock))
        if (PETZ_TOYS_DIR / "Beach Ball/sprites/BALL_B2.spr").is_file():
            beach = petz_frames_of(stock, "BALL_B2")
            self.assertIsNotNone(beach)
            groups, attrs = petz_toy_groups_and_attrs(stock, "Beach Ball", ("RestingA", "GrabbedA", "DroppedA"))
            self.assertIn("UsedA", groups)
            self.assertIn("UsedH", groups)
            self.assertEqual(attrs, ' data-petz-beach="true"')
            towel_away = petz_frames_of(stock, "TOWEL_X1_AWAY")
            self.assertEqual(len(towel_away), 1)
            self.assertEqual((towel_away[0]["width"], towel_away[0]["height"]), (52, 17))
            plane_sounds = petz_propeller_plane_sounds(stock)
            self.assertEqual(len(plane_sounds["clips"]), 7)


if __name__ == "__main__":
    unittest.main()
