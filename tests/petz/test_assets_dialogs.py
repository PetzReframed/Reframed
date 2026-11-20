"""RT_DIALOG templates -> dialogs/<id> <caption>.json -> the same bytes."""
import json
import os
import struct
import unittest

from tests.petz.asset_kind_roundtrip import SKIP, round_trip, summary
from tools.petz.assets.kinds import Entry, dialogs, roundtrip


def text(value: str) -> bytes:
    return value.encode("utf-16-le") + b"\0\0"


def aligned(data: bytes, filler: bytes = b"\0") -> bytes:
    return data + filler * ((-len(data)) % 4)


def classic() -> bytes:
    """DIALOG with a font, an OK button and a static showing icon 100 with two bytes of creation data."""
    head = struct.pack("<IIHhhhh", 0x80C800C0, 0, 2, 10, 20, 200, 100) + b"\0\0" + b"\0\0" + text("About")
    head += struct.pack("<H", 8) + text("MS Sans Serif")
    button = struct.pack("<IIhhhhH", 0x50010001, 0, 5, 5, 50, 14, 1) + b"\xff\xff\x80\x00" + text("OK") + b"\0\0"
    icon = struct.pack("<IIhhhhH", 0x50000003, 0, 60, 5, 20, 20, 2) + b"\xff\xff\x82\x00" + b"\xff\xff\x64\x00"
    return aligned(aligned(head) + button) + icon + struct.pack("<H", 2) + b"\x12\x34"


def extended() -> bytes:
    """DIALOGEX with a menu, a class name, nonzero padding before its control and a list view by class name."""
    head = struct.pack("<HHIIIHhhhh", 1, 0xFFFF, 7, 0, 0x10CC0040, 1, 0, 0, 300, 200)
    head += b"\xff\xff\xc8\x00" + text("MyClass") + text("") + struct.pack("<HHBB", 9, 700, 1, 0) + text("Arial")
    control = struct.pack("<IIIhhhhI", 9, 0x200, 0x50010000, 1, 2, 3, 4, 70000) + text("SysListView32") + text("")
    return aligned(head, b"\xcc") + control + struct.pack("<H", 0) + b"\0\0"


class DialogTemplateTests(unittest.TestCase):
    def test_templates_round_trip_with_every_field(self):
        entries = [Entry(5, 129, 1033, 0, classic()), Entry(5, 200, 1033, 0, extended())]
        for entry in entries:
            entry.module_entries = entries
        files = dialogs.to_files(entries)
        self.assertEqual(sorted(files), ["dialogs/129 About.json", "dialogs/200.json"])
        about = json.loads(files["dialogs/129 About.json"])
        self.assertEqual((about["template"], about["font"], [c["class"] for c in about["controls"]]),
                         ("DIALOG", {"size": 8, "face": "MS Sans Serif"}, ["Button", "Static"]))
        self.assertEqual((about["controls"][1]["text"], about["controls"][1]["data"]), (100, "1234"))
        ex = json.loads(files["dialogs/200.json"])
        self.assertEqual((ex["menu"], ex["class"], ex["helpId"], ex["controls"][0]["padBefore"], ex["trailing"]),
                         (200, "MyClass", 7, "cccc", "0000"))
        self.assertEqual(roundtrip(dialogs, entries), [])

    def test_undecodable_template_keeps_its_bytes(self):
        entries = [Entry(5, 300, 1033, 0, b"\x01\x00\xff\xff\x00")]
        entries[0].module_entries = entries
        self.assertEqual(list(dialogs.to_files(entries)), ["dialogs/300.raw"])
        self.assertIn("raw", entries[0].note)
        self.assertEqual(roundtrip(dialogs, entries), [])


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), SKIP)
class OriginalDialogTests(unittest.TestCase):
    def test_every_dialog_round_trips_as_json(self):
        rows, failures = round_trip(dialogs)
        print(summary(dialogs, rows))
        self.assertEqual(failures, [])
        self.assertEqual(sum(counts["raw"] for *_, counts in rows), 0)
        self.assertEqual(sum(count for _, _, count, _ in rows), 98)
