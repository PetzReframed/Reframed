"""icons kind: icon groups (RT_GROUP_ICON + RT_ICON) as .ico files that rebuild byte for byte."""

import struct
import unittest

from tests.petz.asset_kind_modules import KindRoundTrip
from tools.petz.assets.kinds import Entry, icons, roundtrip
from tools.petz.assets.kinds._graphics import read_container


def icon(size=16, bits=4):
    colours = 1 << bits if bits <= 8 else 0
    xor, mask = (size * bits + 31) // 32 * 4 * size, (size + 31) // 32 * 4 * size
    return (struct.pack("<IiiHHIIiiII", 40, size, 2 * size, 1, bits, 0, xor + mask, 0, 0, 0, 0)
            + bytes(4 * colours) + bytes(value % 7 for value in range(xor + mask)))


def group(*images, size_delta=0):
    """RT_GROUP_ICON over (id, image) pairs."""
    records = b"".join(struct.pack("<BBBBHHIH", size, size, 1 << bits if bits < 8 else 0, 0, 1, bits,
                                   len(image) + size_delta, ident)
                       for ident, image in images
                       for size, bits in [struct.unpack_from("<i", image, 4) + struct.unpack_from("<H", image, 14)])
    return struct.pack("<HHH", 0, 1, len(images)) + records


def module(*items):
    entries = [Entry(kind, name, language, 0, data) for kind, name, language, data in items]
    for entry in entries:
        entry.module_entries = entries
    return entries


class IconFiles(unittest.TestCase):
    def test_ico_holds_the_group_images_unchanged(self):
        small, large = icon(16), icon(32, 8)
        entries = module((14, 100, 1033, group((1, small), (2, large))), (3, 1, 1033, small), (3, 2, 1033, large))
        files = icons.to_files(entries)
        self.assertEqual(list(files), ["icons/100.ico"])
        self.assertEqual([entry.file for entry in entries], ["icons/100.ico"] * 3)
        self.assertEqual([entry.note for entry in entries], [{"ids": [1, 2]}, {"image": 0}, {"image": 1}])
        self.assertEqual([image for _, image in read_container(files["icons/100.ico"], 1)], [small, large])
        self.assertEqual(roundtrip(icons, entries), [])

    def test_an_image_shared_by_two_groups_and_another_language(self):
        image = icon()
        entries = module((14, "MAINICON", 1033, group((1, image))), (14, "OTHER", 1033, group((1, image))),
                         (3, 1, 0, image))
        files = icons.to_files(entries)
        self.assertEqual(sorted(files), ["icons/MAINICON.ico", "icons/OTHER.ico"])
        self.assertEqual(entries[2].file, "icons/MAINICON.ico")
        self.assertEqual(roundtrip(icons, entries), [])

    def test_a_group_that_does_not_rebuild_stays_raw_with_its_images(self):
        image = icon()
        entries = module((14, 101, 1033, group((5, image), size_delta=2)), (3, 5, 1033, image), (3, 6, 1033, icon(32)))
        files = icons.to_files(entries)
        self.assertEqual(sorted(files), ["icons/101.group.raw", "icons/5.image.raw", "icons/6.image.raw"])
        self.assertTrue(all("raw" in entry.note for entry in entries))
        self.assertEqual(roundtrip(icons, entries), [])


class IconRoundTrip(KindRoundTrip, unittest.TestCase):
    kind = icons
    expected_trees = ("installation", "other installation files")


if __name__ == "__main__":
    unittest.main()
