"""cursors kind: cursor groups (RT_GROUP_CURSOR + RT_CURSOR) as .cur files that rebuild byte for byte."""

import struct
import unittest

from tests.petz.asset_kind_modules import KindRoundTrip
from tools.petz.assets.kinds import Entry, cursors, roundtrip
from tools.petz.assets.kinds._graphics import read_container


def cursor(size=32, hotspot=(3, 7)):
    """RT_CURSOR: hotspot, then a monochrome DIB (XOR and AND masks)."""
    masks = 2 * (size + 31) // 32 * 4 * size
    return (struct.pack("<HH", *hotspot) + struct.pack("<IiiHHIIiiII", 40, size, 2 * size, 1, 1, 0, masks, 0, 0, 0, 0)
            + bytes.fromhex("00000000ffffff00") + bytes(value % 5 for value in range(masks)))


def group(*images, planes=1):
    records = b"".join(struct.pack("<HHHHIH", size, 2 * size, planes, 1, len(image), ident)
                       for ident, image in images for size in struct.unpack_from("<i", image, 8))
    return struct.pack("<HHH", 0, 2, len(images)) + records


def module(*items):
    entries = [Entry(kind, name, 1033, 0, data) for kind, name, data in items]
    for entry in entries:
        entry.module_entries = entries
    return entries


class CursorFiles(unittest.TestCase):
    def test_cur_carries_the_hotspot_and_the_bitmap(self):
        large, small = cursor(32, (3, 7)), cursor(16, (1, 2))
        entries = module((12, 1000, group((1, large), (2, small))), (1, 1, large), (1, 2, small))
        files = cursors.to_files(entries)
        self.assertEqual(list(files), ["cursors/1000.cur"])
        data = files["cursors/1000.cur"]
        self.assertEqual(struct.unpack_from("<HHH", data), (0, 2, 2))
        self.assertEqual(struct.unpack_from("<BBBBHHI", data, 6), (32, 32, 2, 0, 3, 7, len(large) - 4))
        self.assertEqual([image for _, image in read_container(data, 2)], [large[4:], small[4:]])
        self.assertEqual(roundtrip(cursors, entries), [])

    def test_a_group_that_does_not_match_its_bitmap_stays_raw(self):
        image = cursor()
        entries = module((12, 1001, group((9, image), planes=2)), (1, 9, image))
        files = cursors.to_files(entries)
        self.assertEqual(sorted(files), ["cursors/1001.group.raw", "cursors/9.image.raw"])
        self.assertEqual(roundtrip(cursors, entries), [])

    def test_cursor_groups_resolve_reused_image_ids_by_language(self):
        english = cursor(16, (3, 7))
        french = cursor(16, (1, 2))
        french = french[:-1] + bytes([french[-1] ^ 0xff])
        records = group((9, english))
        entries = [
            Entry(12, 1000, 1033, 0, records),
            Entry(12, 1001, 1036, 0, records),
            Entry(12, 1002, 0, 0, records),
            Entry(1, 9, 1036, 0, french),
            Entry(1, 9, 1033, 0, english),
        ]
        for entry in entries:
            entry.module_entries = entries

        files = cursors.to_files(entries)
        for ident, original in [(1000, english), (1001, french)]:
            data = files[f"cursors/{ident}.cur"]
            self.assertEqual(data[10:14], original[:4])  # CUR directory hotspot
            self.assertEqual([pixels for _, pixels in read_container(data, 2)], [original[4:]])
        # With two candidates and no language match, the neutral group cannot select an image.
        self.assertEqual(files["cursors/1002.group.raw"], records)
        self.assertEqual(roundtrip(cursors, entries), [])


class CursorRoundTrip(KindRoundTrip, unittest.TestCase):
    kind = cursors
    expected_trees = ("installation", "other installation files")


if __name__ == "__main__":
    unittest.main()
