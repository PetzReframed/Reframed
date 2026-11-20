"""STBL state-name tables -> state names/<id>.json -> the same bytes."""
import json
import os
import unittest

from tests.petz.asset_kind_roundtrip import SKIP, round_trip, summary
from tools.petz.assets.kinds import Entry, roundtrip, state_names


class StateNameTableTests(unittest.TestCase):
    def test_names_and_trailing_line_break(self):
        entries = [Entry("STBL", 1000, 1033, 0, b"eState_NOTASTATE\0eState_sleep\0\0\r\n"),
                   Entry("STBL", 2000, 1033, 0, b"eMouse_run\0\0")]
        for entry in entries:
            entry.module_entries = entries
        files = state_names.to_files(entries)
        self.assertEqual(json.loads(files["state names/1000.json"]),
                         {"names": ["eState_NOTASTATE", "eState_sleep"], "trailing": "0d0a"})
        self.assertEqual(json.loads(files["state names/2000.json"]), {"names": ["eMouse_run"]})
        self.assertEqual(roundtrip(state_names, entries), [])


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), SKIP)
class OriginalStateNameTests(unittest.TestCase):
    def test_every_state_name_table_round_trips_as_json(self):
        rows, failures = round_trip(state_names)
        print(summary(state_names, rows))
        self.assertEqual(failures, [])
        self.assertEqual(sum(counts["json"] for *_, counts in rows), 4)
