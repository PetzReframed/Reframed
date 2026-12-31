"""SCP script libraries -> scripts/<NAME>.json (with .raw fallback for malformed blobs)."""

import json
import os
import struct
import unittest

from tests.petz.asset_kind_roundtrip import SKIP, round_trip, summary
from tools.petz.assets.kinds import Entry, roundtrip, scripts


def _sample_v2_scp() -> bytes:
    head = b"PFM_[V2.001] (c) 1997 PF. Magic, Inc.".ljust(62, b"\x00")
    action = struct.pack("<4I6HI", 10, 1, 0, 1, 0, 0, 0, 0, 0, 0, 0)
    pool = struct.pack("<I4I", 4, 4, 0x40000000, 7, 0x40000063)
    return head + struct.pack("<5I", 12, 0, 0, 0, 1) + action + pool + head


def _sample_v1_scp() -> bytes:
    head = b"(c) 1996 PF. Magic, Inc. [V1.005]\x00"
    action = struct.pack("<6HI", 1, 0, 1, 0, 0, 0, 0)
    pool = struct.pack("<I4H", 4, 4, 30000, 5, 30058)
    return head + struct.pack("<4H", 8, 0, 0, 1) + action + pool


class ScriptsTests(unittest.TestCase):
    def test_valid_v2_and_v1_scripts_become_editable_json_and_truncated_blobs_stay_raw(self):
        v2 = _sample_v2_scp()
        v1 = _sample_v1_scp()
        bad = b"PFM_[V2.001] (c) 1997 PF. Magic, Inc.\0\x01\x02"
        entries = [
            Entry("SCP", "CAT", 1033, 0, v2),
            Entry("SCP", "WA", 1033, 0, v1),
            Entry("SCP", "BROKEN", 1033, 0, bad),
        ]
        for entry in entries:
            entry.module_entries = entries
        files = scripts.to_files(entries)
        self.assertEqual(sorted(files), ["scripts/BROKEN.raw", "scripts/CAT.json", "scripts/WA.json"])
        doc_v2 = json.loads(files["scripts/CAT.json"])
        self.assertEqual((doc_v2["format"], doc_v2["wordBits"]), ("reframed-scp-v1", 32))
        self.assertEqual(doc_v2["scripts"][0]["tokens"], ["op:0", 7, "op:99"])
        doc_v1 = json.loads(files["scripts/WA.json"])
        self.assertEqual((doc_v1["format"], doc_v1["wordBits"]), ("reframed-scp-v1", 16))
        self.assertEqual(doc_v1["scripts"][0]["tokens"], ["op:0", 5, "op:58"])
        self.assertIn("raw", entries[2].note)
        self.assertEqual(roundtrip(scripts, entries), [])


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), SKIP)
class OriginalScriptsTests(unittest.TestCase):
    def test_every_resource_round_trips(self):
        rows, failures = round_trip(scripts)
        print(summary(scripts, rows))
        self.assertEqual(failures, [])
        self.assertEqual(sum(count for _, _, count, _ in rows), 108)


if __name__ == "__main__":
    unittest.main()
