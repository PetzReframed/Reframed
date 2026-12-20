"""Authored checks of the Babyz care-field reader and the fed-copy exporter (docs/babyz/feeding.md)."""
from contextlib import redirect_stdout
import io
import json
from pathlib import Path
import struct
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

from server.petz.assets import AssetError
from tests.babyz.baby_fixture import baby_name
from tools.babyz import care_fields
from tools.babyz.care_fields import fed_copy, read_care_fields
from tools.babyz.nursery_browser import saved_baby_identity, saved_body_and_portraits

# Counted independently of the module: marker, 74 scalar bytes, a 0x960-byte block, then nine brain values.
LAST_MEAL = 0x435 + 9 + 50
SAVED = 0x435 + 9 + 66
BRAINS = 0x435 + 9 + 74 + 0x960


def authored_save(brains=(99, 47, 50, 3, 4, 5, 6, 7, 12), last_meal=0, saved=1_000_000_000, portraits=1):
    """A save whose header, body checksum and portrait framing follow PetzInfo::SaveAPet."""
    header = bytearray([0xa7] * 0x435)
    name = baby_name("fed").encode("cp1252") + b"\0"
    header[2:2 + len(name)] = name
    scalars = bytearray(range(1, 75))
    struct.pack_into("<i", scalars, 50, last_meal)
    struct.pack_into("<i", scalars, 66, saved)
    block = bytes(index * 7 & 0xff for index in range(0x960))
    body = (b"pfmagic1\0" + scalars + block + struct.pack("<9i", *brains)
            + b"pfmagic1\0Linez cache with pfmagic2\0 inside a field")
    struct.pack_into("<IHH", header, 0x318, 0x0acb0002, 0, sum(body) & 0xffff)
    struct.pack_into("<H", header, 0x31c, sum(header) & 0xffff)
    portrait = struct.pack("<I", 3) + b"dib"
    return bytes(header) + body + b"pfmagic2\0" + portrait * portraits


class CareFieldTests(unittest.TestCase):
    def test_reader_returns_the_brain_values_and_the_meal_and_save_times(self):
        for portraits in (1, 2):
            save = authored_save(last_meal=1_200_000_000, saved=1_300_000_000, portraits=portraits)
            fields = read_care_fields(save)
            self.assertEqual(fields.brains, (99, 47, 50, 3, 4, 5, 6, 7, 12))
            self.assertEqual((fields.last_meal_time, fields.saved_time), (1_200_000_000, 1_300_000_000))
            self.assertEqual({key: value for key, value in fields.named().items() if key != "brains"},
                             {"energy": 99, "fullness": 47, "fatness": 50, "age": 12,
                              "lastMealTime": 1_200_000_000, "savedTime": 1_300_000_000})
        self.assertEqual((care_fields.BRAINS, care_fields.LAST_MEAL_TIME, care_fields.SAVED_TIME), (BRAINS, LAST_MEAL, SAVED))

    def test_fed_copy_changes_only_the_edited_fields_and_both_checksums(self):
        original = authored_save()
        copy = fed_copy(original, fullness=51, fatness=53, last_meal_time=1_234_567_890)
        self.assertEqual(read_care_fields(copy).brains, (99, 51, 53, 3, 4, 5, 6, 7, 12))
        self.assertEqual(read_care_fields(copy).last_meal_time, 1_234_567_890)
        self.assertEqual(saved_baby_identity(copy), saved_baby_identity(original))
        changed = {offset for offset in range(len(original)) if copy[offset] != original[offset]}
        allowed = set(range(0x31c, 0x320)) | set(range(LAST_MEAL, LAST_MEAL + 4)) | set(range(BRAINS + 4, BRAINS + 12))
        self.assertTrue(changed <= allowed, sorted(changed - allowed))
        self.assertEqual(len(copy), len(original))
        body, portraits = saved_body_and_portraits(copy)
        self.assertEqual((len(body), portraits), (len(saved_body_and_portraits(original)[0]), (b"dib",)))
        # Unset values keep their bytes, and a second edit starts from the first copy.
        again = fed_copy(copy, fullness=0)
        self.assertEqual(read_care_fields(again).brains[1:3], (0, 53))
        self.assertEqual(again[LAST_MEAL:LAST_MEAL + 4], copy[LAST_MEAL:LAST_MEAL + 4])
        self.assertEqual(fed_copy(original), original)

    def test_fed_copy_refuses_values_the_game_would_not_keep(self):
        save = authored_save()
        for edit in ({"fullness": -1}, {"fatness": 101}, {"fullness": True}, {"fatness": 50.0},
                     {"last_meal_time": -1}, {"last_meal_time": 1 << 31}):
            with self.subTest(edit=edit), self.assertRaises(AssetError):
                fed_copy(save, **edit)

    def test_damaged_or_short_saves_are_refused(self):
        save = authored_save()
        # The version, the body checksum word, a brain value and the portrait's size field.
        for offset in (0x318, 0x31e, BRAINS + 4, len(save) - 7):
            damaged = bytearray(save)
            damaged[offset] ^= 1
            with self.subTest(offset=hex(offset)):
                with self.assertRaises(AssetError):
                    read_care_fields(bytes(damaged))
                with self.assertRaises(AssetError):
                    fed_copy(bytes(damaged), fullness=60)
        # A correctly framed body that ends one byte before the last brain value does.
        header, body = bytearray(save[:0x435]), b"pfmagic1\0" + bytes(BRAINS + 4 * 9 - 0x435 - 10)
        struct.pack_into("<H", header, 0x31e, sum(body) & 0xffff)
        struct.pack_into("<H", header, 0x31c, (sum(header[:0x31c]) + sum(header[0x31e:])) & 0xffff)
        short = bytes(header) + body + b"pfmagic2\0" + struct.pack("<I", 1) + b"x"
        self.assertEqual(saved_body_and_portraits(short)[0], body)
        with self.assertRaisesRegex(AssetError, "brain values"):
            read_care_fields(short)

    def test_command_line_prints_the_fields_and_writes_only_a_new_copy(self):
        with TemporaryDirectory() as folder:
            save = authored_save()
            source = Path(folder) / f"{saved_baby_identity(save)[0]}.baby"
            copy = source.with_name("copy-" + source.name)
            source.write_bytes(save)
            output = io.StringIO()
            with patch("sys.argv", ["care_fields", str(source)]), redirect_stdout(output):
                care_fields.main()
            self.assertEqual(json.loads(output.getvalue())["fullness"], 47)
            with patch("sys.argv", ["care_fields", str(source), str(copy), "--fullness", "70"]):
                care_fields.main()
            self.assertEqual(read_care_fields(copy.read_bytes()).brains[1], 70)
            for argv in ([str(source), str(copy), "--fullness", "80"], [str(source), str(copy)],
                         [str(source), "--fatness", "60"]):
                with self.subTest(argv=argv), patch("sys.argv", ["care_fields", *argv]), \
                        patch("sys.stderr", io.StringIO()), self.assertRaises(SystemExit):
                    care_fields.main()
            self.assertEqual(read_care_fields(copy.read_bytes()).brains[1], 70)
            self.assertEqual(read_care_fields(source.read_bytes()).brains[1], 47)


if __name__ == "__main__":
    unittest.main()
