"""SRF surface maps -> surface maps/<NAME>.json -> the same bytes."""
import json
import os
import struct
import unittest

from tests.petz.asset_kind_roundtrip import SKIP, round_trip, summary
from tools.petz.assets.kinds import Entry, roundtrip, surface_maps


def surface(rows: int, columns: int, grid: bytes) -> bytes:
    arrays = struct.pack(f"<{2 * columns}i", *range(columns), *[-1] * columns)
    return struct.pack("<iii", 8, rows, columns) + grid + arrays


class SurfaceMapTests(unittest.TestCase):
    def test_grid_rows_are_hex_digit_lines(self):
        entries = [Entry("SRF", "ROOM", 1033, 0, surface(2, 3, bytes([1, 2, 3, 13, 14, 1])))]
        entries[0].module_entries = entries
        data = json.loads(surface_maps.to_files(entries)["surface maps/ROOM.json"])
        self.assertEqual(data, {"cellSize": 8, "materials": ["123", "de1"], "horizon": [0, 1, 2],
                                "lowest": [-1, -1, -1]})
        self.assertEqual(roundtrip(surface_maps, entries), [])

    def test_a_material_over_15_keeps_the_map_raw(self):
        entries = [Entry("SRF", "ROOM", 1033, 0, surface(1, 2, bytes([1, 16])))]
        entries[0].module_entries = entries
        self.assertEqual(list(surface_maps.to_files(entries)), ["surface maps/ROOM.raw"])
        self.assertEqual(roundtrip(surface_maps, entries), [])


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), SKIP)
class OriginalSurfaceMapTests(unittest.TestCase):
    def test_every_surface_map_round_trips_as_json(self):
        rows, failures = round_trip(surface_maps)
        print(summary(surface_maps, rows))
        self.assertEqual(failures, [])
        self.assertEqual(sum(counts["json"] for *_, counts in rows), 32)
