"""LNZ/CLZ definitions -> lnz/<NAME>.lnz|.clz, byte for byte."""
import os
import unittest

from tests.petz.asset_kind_roundtrip import SKIP, round_trip, summary
from tools.petz.assets.kinds import Entry, lnz, roundtrip


class LnzTests(unittest.TestCase):
    def test_files_carry_the_game_names_and_exact_bytes(self):
        entries = [Entry("LNZ", "CATMASTER", 1033, 0, b"[Species]\r\n1\r\n"),
                   Entry("CLZ", "CLOT_HAT", 1033, 0, b"[Add Clothing]\r\nHat\r\n")]
        for entry in entries:
            entry.module_entries = entries
        files = lnz.to_files(entries)
        self.assertEqual(sorted(files), ["lnz/CATMASTER.lnz", "lnz/CLOT_HAT.clz"])
        self.assertEqual([files[entry.file] for entry in entries], [entry.data for entry in entries])
        self.assertEqual(roundtrip(lnz, entries), [])


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), SKIP)
class OriginalLnzTests(unittest.TestCase):
    def test_every_resource_round_trips(self):
        rows, failures = round_trip(lnz)
        print(summary(lnz, rows))
        self.assertEqual(failures, [])
        self.assertEqual(sum(count for _, _, count, _ in rows), 593)
