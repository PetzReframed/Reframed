"""palettes kind: ACT resources (Adobe colour tables) as .act files, byte for byte."""

import unittest

from tests.petz.asset_kind_modules import KindRoundTrip
from tools.petz.assets.kinds import Entry, palettes, roundtrip


def module(*items):
    entries = [Entry(kind, name, 1033, 0, data) for kind, name, data in items]
    for entry in entries:
        entry.module_entries = entries
    return entries


class PaletteFiles(unittest.TestCase):
    def test_a_colour_table_is_stored_as_an_act_file(self):
        entries = module(("ACT", "TEXTURE", bytes(range(256)) * 3), ("ACT", "ODD", bytes(10)))
        files = palettes.to_files(entries)
        self.assertEqual(sorted(files), ["palettes/ODD.raw", "palettes/TEXTURE.act"])
        self.assertEqual(files["palettes/TEXTURE.act"], entries[0].data)
        self.assertIn("raw", entries[1].note)
        self.assertEqual(roundtrip(palettes, entries), [])


class PaletteRoundTrip(KindRoundTrip, unittest.TestCase):
    kind = palettes


if __name__ == "__main__":
    unittest.main()
