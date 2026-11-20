"""RT_MENU templates -> menus/<id>.json -> the same bytes."""
import json
import os
import struct
import unittest

from tests.petz.asset_kind_roundtrip import SKIP, round_trip, summary
from tools.petz.assets.kinds import Entry, menus, roundtrip


def text(value: str) -> bytes:
    return value.encode("utf-16-le") + b"\0\0"


def classic() -> bytes:
    """&File popup with New (grayed), a separator and Exit; then &Help (help-aligned, last)."""
    body = struct.pack("<H", 0x10) + text("&File")
    body += struct.pack("<HH", 0x01, 100) + text("&New") + struct.pack("<HH", 0, 0) + text("")
    body += struct.pack("<HH", 0x80, 101) + text("E&xit")
    body += struct.pack("<HH", 0x4080, 102) + text("&Help")
    return struct.pack("<HH", 0, 0) + body


def extended() -> bytes:
    """MENUEX: one popup (help id 5) holding one checked item; nonzero padding after the popup's text."""
    item = struct.pack("<IIIH", 0, 0, 0, 0x81) + text("Run") + b"\xee\xee" + struct.pack("<I", 5)
    item += struct.pack("<IIIH", 0, 8, 300, 0x80) + text("Here")
    return struct.pack("<HHI", 1, 4, 0) + item


class MenuTemplateTests(unittest.TestCase):
    def test_menu_trees_round_trip(self):
        entries = [Entry(4, 120, 1033, 0, classic()), Entry(4, 121, 1033, 0, extended())]
        for entry in entries:
            entry.module_entries = entries
        files = menus.to_files(entries)
        menu = json.loads(files["menus/120.json"])
        self.assertEqual(menu["items"][0]["items"][0], {"id": 100, "text": "&New", "flags": ["GRAYED"]})
        self.assertEqual(menu["items"][1], {"id": 102, "text": "&Help", "flags": ["HELP"]})
        ex = json.loads(files["menus/121.json"])
        popup = ex["items"][0]
        self.assertEqual((ex["template"], popup["padAfterText"], popup["helpId"]), ("MENUEX", "eeee", 5))
        self.assertEqual(roundtrip(menus, entries), [])


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), SKIP)
class OriginalMenuTests(unittest.TestCase):
    def test_every_menu_round_trips_as_json(self):
        rows, failures = round_trip(menus)
        print(summary(menus, rows))
        self.assertEqual(failures, [])
        self.assertEqual(sum(counts["json"] for *_, counts in rows), 10)
