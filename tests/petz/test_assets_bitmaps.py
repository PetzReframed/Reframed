"""bitmaps kind: RT_BITMAP and BMP resources as .bmp files that rebuild byte for byte."""

import struct
import unittest

from tests.petz.asset_kind_modules import KindRoundTrip
from tools.petz.assets.kinds import Entry, bitmaps, dialogs, roundtrip


def dib(width=3, height=2, bits=8, used=0):
    stride = (width * bits + 31) // 32 * 4
    colours = used or (1 << bits if bits <= 8 else 0)
    return (struct.pack("<IiiHHIIiiII", 40, width, height, 1, bits, 0, stride * height, 0, 0, used, 0)
            + bytes(4 * colours) + bytes(value % 251 for value in range(stride * height)))


def module(*items):
    entries = [Entry(kind, name, 1033, 0, data) for kind, name, data in items]
    for entry in entries:
        entry.module_entries = entries
    return entries


class BitmapFiles(unittest.TestCase):
    def test_bmp_is_the_resource_behind_a_file_header(self):
        [entry] = module((2, 244, dib()))
        bmp = bitmaps.to_files([entry])[entry.file]
        self.assertEqual(entry.file, "bitmaps/244.bmp")
        self.assertEqual(struct.unpack_from("<2sIHHI", bmp), (b"BM", 14 + len(entry.data), 0, 0, 14 + 40 + 1024))
        self.assertEqual(bmp[14:], entry.data)
        self.assertEqual(roundtrip(bitmaps, [entry]), [])

    def test_pixels_follow_the_colour_table_of_each_depth(self):
        for bits, used, table in ((1, 2, 8), (4, 0, 64), (8, 119, 476), (24, 0, 0)):
            with self.subTest(bits=bits, used=used):
                [entry] = module((2, 1, dib(bits=bits, used=used)))
                bmp = bitmaps.to_files([entry])[entry.file]
                self.assertEqual(struct.unpack_from("<I", bmp, 10)[0], 14 + 40 + table)
                self.assertEqual(roundtrip(bitmaps, [entry]), [])

    def test_a_dialog_that_shows_the_bitmap_names_it(self):
        template = dialogs.encode({
            "template": "DIALOG", "caption": "Enter Serial Number", "x": 0, "y": 0, "width": 200, "height": 100,
            "style": "0x80C80000", "exStyle": "0x00000000", "menu": None, "class": None, "controls": [
                {"id": 65535, "class": "Static", "text": 2010, "x": 5, "y": 5, "width": 50, "height": 20,
                 "style": "0x5000000E", "exStyle": "0x00000000"}]})
        entries = module((5, 130, template), (2, 2010, dib()), (2, 2020, dib()))
        bitmaps.to_files(entries[1:])
        self.assertEqual([entry.file for entry in entries[1:]],
                         ["bitmaps/2010 Enter Serial Number.bmp", "bitmaps/2020.bmp"])
        self.assertEqual(entries[1].note, {"label": "Enter Serial Number"})

    def test_a_bmp_saved_with_a_gap_before_its_pixels_still_rebuilds(self):
        [entry] = module((2, 5, dib()))
        bmp = bitmaps.to_files([entry])[entry.file]
        start = 14 + 40 + 1024
        edited = bmp[:10] + struct.pack("<I", start + 6) + bmp[14:start] + bytes(6) + bmp[start:]
        self.assertEqual(bitmaps.from_files({entry.file: edited}, [entry])[entry], entry.data)

    def test_a_bmp_resource_already_is_a_bmp_file(self):
        data = dib()
        bmp = struct.pack("<2sIHHI", b"BM", 14 + len(data), 0, 0, 14 + 40 + 1024) + data
        entries = module(("BMP", "KITCHEN", bmp), (2, 2010, data))
        files = bitmaps.to_files(entries)
        self.assertEqual(sorted(files), ["bitmaps/2010.bmp", "bitmaps/KITCHEN.bmp"])
        self.assertEqual(files["bitmaps/KITCHEN.bmp"], bmp)
        self.assertEqual(files["bitmaps/2010.bmp"], bmp)
        self.assertEqual(roundtrip(bitmaps, entries), [])

    def test_a_resource_that_is_not_a_bitmap_stays_raw(self):
        entries = module((2, 7, struct.pack("<I", 20) + bytes(36)), ("BMP", "ODD", b"not a bitmap"))
        files = bitmaps.to_files(entries)
        self.assertEqual(sorted(files), ["bitmaps/7.raw", "bitmaps/ODD.raw"])
        self.assertEqual([sorted(entry.note) for entry in entries], [["raw"], ["raw"]])
        self.assertEqual(roundtrip(bitmaps, entries), [])


class BitmapRoundTrip(KindRoundTrip, unittest.TestCase):
    kind = bitmaps


if __name__ == "__main__":
    unittest.main()
