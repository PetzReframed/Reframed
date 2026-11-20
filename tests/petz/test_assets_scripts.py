"""SCP script libraries -> scripts/<NAME>.scp, byte for byte."""
import os
import unittest

from tests.petz.asset_kind_roundtrip import SKIP, round_trip, summary
from tools.petz.assets.kinds import Entry, roundtrip, scripts


class ScriptsTests(unittest.TestCase):
    def test_files_carry_the_game_names_and_exact_bytes(self):
        entries = [Entry("SCP", "CAT", 1033, 0, b"PFM_[V2.001] (c) 1997 PF. Magic, Inc.\0\x01\x02")]
        entries[0].module_entries = entries
        files = scripts.to_files(entries)
        self.assertEqual(files, {"scripts/CAT.scp": entries[0].data})
        self.assertEqual(roundtrip(scripts, entries), [])


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), SKIP)
class OriginalScriptsTests(unittest.TestCase):
    def test_every_resource_round_trips(self):
        rows, failures = round_trip(scripts)
        print(summary(scripts, rows))
        self.assertEqual(failures, [])
        self.assertEqual(sum(count for _, _, count, _ in rows), 108)
