"""BHD/BDT ballz animations -> animations/<NAME>.bhd|.bdt, byte for byte."""
import os
import unittest

from tests.petz.asset_kind_roundtrip import SKIP, round_trip, summary
from tools.petz.assets.kinds import Entry, animations, roundtrip


class AnimationsTests(unittest.TestCase):
    def test_files_carry_the_game_names_and_exact_bytes(self):
        entries = [Entry("BHD", "CAT", 1033, 0, b"\x66\x0c\x0e\x00\x0f\x00"),
                   Entry("BDT", "CAT0", 1033, 0, b"\x02\x39\x00\x00\x0f\x00")]
        for entry in entries:
            entry.module_entries = entries
        files = animations.to_files(entries)
        self.assertEqual(sorted(files), ["animations/CAT.bhd", "animations/CAT0.bdt"])
        self.assertEqual([files[entry.file] for entry in entries], [entry.data for entry in entries])
        self.assertEqual(roundtrip(animations, entries), [])


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), SKIP)
class OriginalAnimationsTests(unittest.TestCase):
    def test_every_resource_round_trips(self):
        rows, failures = round_trip(animations)
        print(summary(animations, rows))
        self.assertEqual(failures, [])
        self.assertEqual(sum(count for _, _, count, _ in rows), 2012)
