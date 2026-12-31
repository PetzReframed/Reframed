"""palettes kind: ACT resources (Adobe colour tables) as structured .json files."""

import json
import struct
import unittest

from tests.petz.asset_kind_modules import KindRoundTrip
from tools.petz.assets.kinds import Entry, palettes, roundtrip


def module(*items):
    entries = [Entry(kind, name, 1033, 0, data) for kind, name, data in items]
    for entry in entries:
        entry.module_entries = entries
    return entries


class PaletteFiles(unittest.TestCase):
    def test_a_colour_table_is_stored_as_editable_json_and_rebuilds_exact_act_bytes(self):
        act768 = bytes(range(256)) * 3
        act772 = act768 + struct.pack(">Hh", 240, 253)
        entries = module(("ACT", "TEXTURE", act768), ("ACT", "CS2", act772), ("ACT", "ODD", bytes(10)))
        files = palettes.to_files(entries)
        self.assertEqual(sorted(files), ["palettes/CS2.json", "palettes/ODD.raw", "palettes/TEXTURE.json"])
        doc = json.loads(files["palettes/TEXTURE.json"])
        self.assertEqual(doc["format"], "reframed-act-palette-v1")
        self.assertEqual(len(doc["colors"]), 256)
        doc_cs2 = json.loads(files["palettes/CS2.json"])
        self.assertEqual((doc_cs2["colorCount"], doc_cs2["transparentIndex"]), (240, 253))
        self.assertIn("raw", entries[2].note)
        self.assertEqual(roundtrip(palettes, entries), [])


class PaletteRoundTrip(KindRoundTrip, unittest.TestCase):
    kind = palettes
    expected_trees = ("installation",)


if __name__ == "__main__":
    unittest.main()
