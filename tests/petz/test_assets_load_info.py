"""RCDATA 1003 LoadInfo records -> load info.json -> the same bytes."""
import json
import os
import struct
import unittest

from tests.petz.asset_kind_roundtrip import SKIP, round_trip, summary
from tools.petz.assets.kinds import Entry, load_info, roundtrip


class LoadInfoTests(unittest.TestCase):
    def test_records_are_json_and_other_rcdata_stays_raw(self):
        data = struct.pack("<I32s32sII32s32sII", 2, b"Sprite_TBox_B2", b"Bacon Treat Box", 10203, 3,
                           b"Sprite_Trea_B2", b"Bacon Treat", 10204, 1)
        entries = [Entry(10, 1003, 1033, 0, data), Entry(10, 7, 1033, 0, b"\x01\x02")]
        for entry in entries:
            entry.module_entries = entries
        files = load_info.to_files(entries)
        self.assertEqual(sorted(files), ["load info.json", "load info/7.raw"])
        self.assertEqual(json.loads(files["load info.json"])["items"][1],
                         {"sprite": "Sprite_Trea_B2", "name": "Bacon Treat", "id": 10204, "flags": "0x00000001"})
        self.assertEqual(load_info.records(entries)[0]["name"], "Bacon Treat Box")
        self.assertEqual(roundtrip(load_info, entries), [])

    def test_bytes_after_a_name_keep_the_record_raw(self):
        entries = [Entry(10, 1003, 1033, 0, struct.pack("<I32s32sII", 1, b"Sprite\0junk", b"Ball", 1, 3))]
        entries[0].module_entries = entries
        self.assertEqual(list(load_info.to_files(entries)), ["load info/1003.raw"])
        self.assertEqual(roundtrip(load_info, entries), [])


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), SKIP)
class OriginalLoadInfoTests(unittest.TestCase):
    def test_every_load_info_record_round_trips_as_json(self):
        rows, failures = round_trip(load_info)
        print(summary(load_info, rows))
        self.assertEqual(failures, [])
        self.assertEqual(sum(counts["raw"] for *_, counts in rows), 0)
        self.assertEqual(sum(counts["json"] for *_, counts in rows), 805)
