"""RT_ACCELERATOR tables -> accelerators/<id>.json -> the same bytes."""
import json
import os
import struct
import unittest

from tests.petz.asset_kind_roundtrip import SKIP, round_trip, summary
from tools.petz.assets.kinds import Entry, accelerators, roundtrip


class AcceleratorTableTests(unittest.TestCase):
    def test_keys_are_written_as_in_a_resource_script(self):
        data = struct.pack("<4H", 2, 1, 11000, 0) + struct.pack("<4H", 0x0D, 0x70, 11001, 0) + \
            struct.pack("<4H", 0x00, ord("a"), 11002, 7) + struct.pack("<4H", 0x81, 0xE9, 11003, 0)
        entries = [Entry(9, 125, 1033, 0, data)]
        entries[0].module_entries = entries
        table = json.loads(accelerators.to_files(entries)["accelerators/125.json"])
        self.assertEqual(table["entries"], [
            {"key": "^A", "id": 11000, "flags": ["NOINVERT"]},
            {"key": "VK_F1", "id": 11001, "flags": ["VIRTKEY", "SHIFT", "CONTROL"]},
            {"key": "a", "id": 11002, "flags": [], "padding": 7},
            {"key": 233, "id": 11003, "flags": ["VIRTKEY"]}])
        self.assertEqual(roundtrip(accelerators, entries), [])


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), SKIP)
class OriginalAcceleratorTests(unittest.TestCase):
    def test_the_accelerator_table_round_trips_as_json(self):
        rows, failures = round_trip(accelerators)
        print(summary(accelerators, rows))
        self.assertEqual(failures, [])
        self.assertEqual(sum(counts["json"] for *_, counts in rows), 1)
