"""RT_STRING blocks -> strings.json -> the same bytes; the shared naming helpers (display_name)."""
import json
import os
from pathlib import Path
import struct
import unittest

from tests.petz.asset_kind_roundtrip import SKIP, round_trip, summary
from tools.petz.assets.kinds import Entry, roundtrip, strings


def block(*texts: str) -> bytes:
    return b"".join(struct.pack("<H", len(text)) + text.encode("utf-16-le") for text in texts)


def module(*entries: Entry) -> list:
    for entry in entries:
        entry.module_entries = list(entries)
    return list(entries)


class StringTableTests(unittest.TestCase):
    def test_ids_and_text_in_one_file(self):
        entries = module(Entry(6, 1, 1033, 0, block("", "one", *[""] * 14)),
                         Entry(6, 63, 1033, 0, block(*[""] * 8, "Ball", "Ball", "Ball_X1", *[""] * 5)))
        files = strings.to_files(entries)
        self.assertEqual(list(files), ["strings.json"])
        self.assertEqual(json.loads(files["strings.json"]),
                         {"1": "one", "1000": "Ball", "1001": "Ball", "1002": "Ball_X1"})
        self.assertEqual(roundtrip(strings, module(*entries)), [])

    def test_short_block_trailing_bytes_and_invalid_utf16_rebuild_exactly(self):
        entries = module(Entry(6, 2, 1033, 0, block("a", "b")),
                         Entry(6, 3, 1033, 0, block(*["x"] * 16) + b"\0\0"),
                         Entry(6, 4, 1033, 0, struct.pack("<H", 1) + b"\x00\xd8" + block(*[""] * 15)))
        self.assertEqual(roundtrip(strings, entries), [])
        strings.to_files(entries)
        self.assertEqual([entry.note for entry in entries], [{"count": 2}, {"trailing": "0000"}, {}])

    def test_languages_get_one_file_each(self):
        entries = module(Entry(6, 1, 1033, 0, block("en", *[""] * 15)), Entry(6, 1, 1031, 0, block("de", *[""] * 15)))
        self.assertEqual(sorted(strings.to_files(entries)), ["strings/1031.json", "strings/1033.json"])
        self.assertEqual(roundtrip(strings, entries), [])

    def test_a_string_without_a_block_is_an_error(self):
        entries = module(Entry(6, 1, 1033, 0, block("a", *[""] * 15)))
        strings.to_files(entries)
        with self.assertRaises(ValueError):
            strings.from_files({"strings.json": b'{"1": "a", "16": "lost"}'}, entries)

    def test_display_name_needs_load_info_that_agrees(self):
        info = struct.pack("<I32s32sII", 1, b"Sprite_Ball_X1", b"Ball", 10000, 3)
        names = Entry(6, 63, 1033, 0, block(*[""] * 8, "Ball", "Red Ball", "Ball_X1", *[""] * 5))
        self.assertEqual(strings.display_name(module(names, Entry(10, 1003, 1033, 0, info))), "Red Ball")
        self.assertIsNone(strings.display_name(module(names)))
        other = struct.pack("<I32s32sII", 1, b"Sprite_Ball_X1", b"Bone", 10000, 3)
        self.assertIsNone(strings.display_name(module(names, Entry(10, 1003, 1033, 0, other))))


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), SKIP)
class OriginalStringTableTests(unittest.TestCase):
    def test_every_string_table_round_trips(self):
        rows, failures = round_trip(strings)
        print(summary(strings, rows))
        self.assertEqual(failures, [])
        self.assertGreaterEqual(len(rows), 800)

    def test_every_breed_toy_garment_and_room_is_named_after_its_file(self):
        from tools.petz.assets.pe import modules
        named = 0
        for install, pe in modules(Path(os.environ["PETZ_GAME_DIR"])):
            name = strings.display_name(pe.entries)
            if Path(install).parent.name in ("Area", "Toyz", "Clothes", "Catz", "Dogz"):
                self.assertEqual(name, Path(install).stem, install)
                named += 1
            else:
                self.assertIsNone(name, install)
        self.assertEqual(named, 392)

    def test_every_string_is_windows_1252_text_as_the_game_reads_it(self):
        from tools.petz.assets.pe import modules
        count = 0
        for install, pe in modules(Path(os.environ["PETZ_GAME_DIR"])):
            for text in strings.string_table(pe.entries).values():
                text.encode("cp1252")
                count += 1
        self.assertEqual(count, 2841)
