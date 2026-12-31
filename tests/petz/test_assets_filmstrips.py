"""filmstrips kind: legacy FLH frame tables as structured .json and FLM frames as an exact 8-bit .bmp sheet."""

import json
import struct
import unittest

from tests.petz.asset_kind_modules import KindRoundTrip
from tools.petz.assets.kinds import Entry, filmstrips, roundtrip
from tools.petz.assets.kinds._graphics import dib_size


def table(*frames) -> bytes:
    """FLH version 101 over (width, height, data offset) frames."""
    records = b"".join(struct.pack("<4h8x16sII", 2, 3, 2 + width, 3 + height, b"RestA", 0, offset)
                       for width, height, offset in frames)
    return struct.pack("<I4H", 101, len(frames), 8, 8, 0) + records


def module(*items):
    entries = [Entry(kind, name, 1033, 0, data) for kind, name, data in items]
    for entry in entries:
        entry.module_entries = entries
    return entries


class FilmstripFiles(unittest.TestCase):
    def test_frames_become_an_exact_sheet_cut_by_the_json_frame_table(self):
        pixels = bytes(range(1, 25)) + bytes(range(100, 108))  # 5x3 frame in 8-byte rows, a 4x2 frame
        entries = module(("FLH", "TOY_X1", table((5, 3, 0), (5, 3, 0), (4, 2, 24))), ("FLM", "TOY_X1", pixels))
        files = filmstrips.to_files(entries)
        self.assertEqual([entry.file for entry in entries], ["filmstrips/TOY_X1.json", "filmstrips/TOY_X1.bmp"])
        self.assertEqual(entries[1].note["frames"], "filmstrips/TOY_X1.json")
        flh_doc = json.loads(files["filmstrips/TOY_X1.json"])
        self.assertEqual(flh_doc["format"], "reframed-flh-v1")
        self.assertEqual(len(flh_doc["frames"]), 3)
        sheet = files["filmstrips/TOY_X1.bmp"]
        self.assertEqual(dib_size(sheet[14:]), (8, 5, 1, 8))
        rows = sheet[14 + 40 + 1024:]
        self.assertEqual(rows[:8], bytes(range(100, 104)) + b"\xfd" * 4)  # bottom row: the last frame's first row
        self.assertEqual(rows[-8:], bytes(range(17, 25)))  # top row: the first frame's last row, padding included
        self.assertEqual(roundtrip(filmstrips, entries), [])

    def test_frames_without_a_matching_table_stay_raw(self):
        entries = module(("FLM", "LONE", bytes(8)), ("FLH", "GAP", table((4, 1, 4))), ("FLM", "GAP", bytes(8)))
        files = filmstrips.to_files(entries)
        self.assertEqual(sorted(files), ["filmstrips/GAP.json", "filmstrips/GAP.raw", "filmstrips/LONE.raw"])
        self.assertEqual(roundtrip(filmstrips, entries), [])


class FilmstripRoundTrip(KindRoundTrip, unittest.TestCase):
    kind = filmstrips
    expected_trees = ("legacy downloads",)


if __name__ == "__main__":
    unittest.main()
