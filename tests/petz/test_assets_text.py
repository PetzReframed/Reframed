"""TXT/LOG/OUT text resources -> text/<NAME>.txt|.log|.out, byte for byte."""
import os
import unittest

from tests.petz.asset_kind_roundtrip import SKIP, round_trip, summary
from tools.petz.assets.kinds import Entry, roundtrip, text


class TextTests(unittest.TestCase):
    def test_files_carry_the_game_names_and_exact_bytes(self):
        entries = [Entry("TXT", "SOUNDS_AREA_X", 1033, 0, b"Sounds root path=x\r\nA.wav\r\n"),
                   Entry("LOG", "ASSERT", 1033, 0, b"\r\nASSERTION FAILED"),
                   Entry("OUT", "PAL", 1033, 0, b"// cluts\r\n128 PAL BEGIN\n")]
        for entry in entries:
            entry.module_entries = entries
        files = text.to_files(entries)
        self.assertEqual(sorted(files), ["text/ASSERT.log", "text/PAL.out", "text/SOUNDS_AREA_X.txt"])
        self.assertEqual([files[entry.file] for entry in entries], [entry.data for entry in entries])
        self.assertEqual(roundtrip(text, entries), [])


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), SKIP)
class OriginalTextTests(unittest.TestCase):
    def test_every_resource_round_trips(self):
        rows, failures = round_trip(text)
        print(summary(text, rows))
        self.assertEqual(failures, [])
        self.assertEqual(sum(count for _, _, count, _ in rows), 1816)
