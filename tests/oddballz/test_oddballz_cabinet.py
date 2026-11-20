"""The cabinet reader (server/oddballz/cabinet.py) and the folder of downloadable eggs (server/oddballz/downloads.py), on cabinets made
in the test (tests/oddballz/oddballz_fixtures.py): MSZIP blocks whose dictionary runs on through a folder, checksums, reserved
areas, and every shape the reader refuses. Needs neither the downloadable eggs nor resources/oddballz/."""

import os
from pathlib import Path
import random
import struct
import tempfile
import unittest
from unittest import mock
import zlib

from server.oddballz.cabinet import Cabinet, CabinetError, checksum
from server.oddballz.downloads import Downloads, DownloadsError, info
from tests.oddballz.oddballz_fixtures import cabinet, cabinet_checksum, mszip

RANDOM = random.Random(1996)
NOISE = bytes(RANDOM.randrange(256) for _ in range(40000))
# Three files over two blocks: the second block repeats the first's noise, so it can only be inflated with the first
# block's output as its dictionary.
EGG = NOISE[:30000] + NOISE[:30000] + b"\x80" * 5000
LINE = b'"ESPFILE|@|1.01","Test","Made here"\r\n'
FOLDERS = [[("TEST.ODx", EGG[:9000]), ("TEST.ODD", EGG[9000:]), ("EMPTY.TXT", b"")], [("espinfo.inf", LINE)]]


def block_at(data: bytes, folder: int, number: int) -> int:
    """Where a data block starts in a cabinet."""
    return Cabinet(data).blocks[folder][number].offset


def sized(data: bytes) -> bytes:
    """data with its header's cabinet size set to its length."""
    return data[:8] + struct.pack("<I", len(data)) + data[12:]


class ChecksumTests(unittest.TestCase):
    def test_words_then_the_leftover_bytes_first_byte_highest(self):
        self.assertEqual(checksum(b""), 0)
        self.assertEqual(checksum(b"\x01\x02\x03\x04"), 0x04030201)
        self.assertEqual(checksum(b"\x01\x02\x03\x04\x05"), 0x04030201 ^ 0x05)
        self.assertEqual(checksum(b"\x01\x02\x03\x04\x05\x06"), 0x04030201 ^ 0x0506)
        self.assertEqual(checksum(b"\x01\x02\x03\x04\x05\x06\x07"), 0x04030201 ^ 0x050607)
        self.assertEqual(checksum(b"\x01\x02\x03\x04\x05\x06\x07\x08"), 0x04030201 ^ 0x08070605)
        self.assertEqual(checksum(b"\x01\x02\x03\x04", 0xFFFFFFFF), 0xFBFCFDFE)
        for length in (*range(12), 4095, 32768, 32771):
            data = NOISE[:length]
            self.assertEqual(checksum(data, 0x12345678), cabinet_checksum(data, 0x12345678), length)


class CabinetTests(unittest.TestCase):
    def test_folders_files_and_blocks_are_read_and_every_file_comes_back(self):
        data = cabinet(FOLDERS)
        found = Cabinet(data)
        self.assertEqual([(member.path, member.size, member.offset, member.folder, member.modified, member.attributes)
                          for member in found.members],
                         [("TEST.ODx", 9000, 0, 0, "1996-12-10T17:52:52", 0x20), ("TEST.ODD", 56000, 9000, 0, "1996-12-10T17:52:52", 0x20),
                          ("EMPTY.TXT", 0, 65000, 0, "1996-12-10T17:52:52", 0x20), ("espinfo.inf", len(LINE), 0, 1, "1996-12-10T17:52:52", 0x20)])
        self.assertEqual([(folder.blocks, folder.compression) for folder in found.folders], [(2, 1), (1, 1)])
        self.assertEqual([[block.unpacked for block in blocks] for blocks in found.blocks], [[32768, 32232], [len(LINE)]])
        self.assertTrue(all(block.checksum for blocks in found.blocks for block in blocks))
        self.assertEqual(found.files(), {name: data for folder in FOLDERS for name, data in folder})
        self.assertEqual(found.read(found.members[1]), EGG[9000:])
        self.assertEqual((found.set_id, found.number), (0x1996, 0))

    def test_each_block_is_inflated_with_the_folders_output_before_it_as_dictionary(self):
        data = cabinet(FOLDERS)
        second = Cabinet(data).blocks[0][1]
        with self.assertRaises(zlib.error):  # the test's second block really reaches back into the first
            zlib.decompressobj(-15).decompress(second.data[2:])
        self.assertEqual(Cabinet(data).unpack(0), EGG)
        # Small blocks: the copies reach back over several earlier blocks.
        self.assertEqual(Cabinet(cabinet(FOLDERS, block=4096)).files()["TEST.ODD"], EGG[9000:])
        # A folder starts afresh: one whose first block needs another folder's output does not inflate.
        crossing = [mszip(EGG), mszip(EGG[45000:], history=EGG)]  # copies from 20,000 bytes back, into folder 0
        with self.assertRaisesRegex(CabinetError, "does not inflate"):
            Cabinet(cabinet([[("A", EGG)], [("B", EGG[45000:])]], blocks=crossing)).files()
        self.assertEqual(Cabinet(cabinet([[("A", EGG)], [("B", EGG[45000:])]])).files()["B"], EGG[45000:])

    def test_reserved_areas_are_skipped_and_a_blocks_area_is_in_its_checksum(self):
        data = cabinet(FOLDERS, reserve=(b"\xA5" * 20, 4, 3))
        found = Cabinet(data)
        self.assertEqual(found.reserve, (b"\xA5" * 20, 4, 3))
        self.assertEqual(found.files()["TEST.ODD"], EGG[9000:])
        at = block_at(data, 0, 0) + 8  # the block's reserved area
        with self.assertRaisesRegex(CabinetError, "fails its checksum"):
            Cabinet(data[:at] + b"\x01" + data[at + 1:]).files()

    def test_a_block_that_fails_its_checksum_is_refused_and_one_without_a_checksum_is_read(self):
        data = cabinet(FOLDERS)
        at = block_at(data, 0, 1) + 8 + 100  # a byte inside the second block's deflate stream
        damaged = data[:at] + bytes([data[at] ^ 0x40]) + data[at + 1:]
        with self.assertRaisesRegex(CabinetError, "fails its checksum"):
            Cabinet(damaged).files()
        at = block_at(data, 1, 0)
        stored = struct.unpack_from("<I", data, at)[0]
        with self.assertRaisesRegex(CabinetError, "fails its checksum"):
            Cabinet(data[:at] + struct.pack("<I", stored ^ 1) + data[at + 4:]).files()
        plain = cabinet(FOLDERS, checksums=False)
        self.assertFalse(any(block.checksum for blocks in Cabinet(plain).blocks for block in blocks))
        self.assertEqual(Cabinet(plain).files()["TEST.ODx"], EGG[:9000])

    def test_compression_other_than_mszip_is_refused_by_name(self):
        for value, name in ((0, "none"), (2 | 0x0F00, "Quantum"), (3 | 0x1500, "LZX"), (9, "type 9")):
            with self.subTest(name=name), self.assertRaisesRegex(CabinetError, f"compressed with {name} .*MSZIP only"):
                Cabinet(cabinet(FOLDERS, compression=value))

    def test_names_are_read_as_the_attribute_says_and_unsafe_ones_are_refused(self):
        found = Cabinet(cabinet([[("EGGZ\\NEW\\NEW.ODD", b"egg"), ("caf\xe9.txt", b"x")]]))  # Windows-1252
        self.assertEqual([member.path for member in found.members], ["EGGZ/NEW/NEW.ODD", "caf\xe9.txt"])
        # With attribute 0x80 the name is UTF-8: these Windows-1252 characters are the bytes C3 A9 of "e acute".
        self.assertEqual(Cabinet(cabinet([[("\xc3\xa9t\xc3\xa9.txt", b"x")]], attributes=0xA0)).members[0].path, "\xe9t\xe9.txt")
        for name in ("..\\up.txt", "C:\\x.txt", "\\root.txt", "a\\\\b.txt", "a:b.txt", "dir\\..\\x", "x.", "nul\x01.txt"):
            with self.subTest(name=name), self.assertRaisesRegex(CabinetError, "unsafe or unreadable file name"):
                Cabinet(cabinet([[(name, b"x")]]))
        with self.assertRaisesRegex(CabinetError, "same path"):
            Cabinet(cabinet([[("A.TXT", b"1"), ("a.txt", b"2")]]))
        with self.assertRaisesRegex(CabinetError, "unsafe or unreadable"):  # not UTF-8
            Cabinet(cabinet([[("b\xffd.txt", b"x")]], attributes=0x80))

    def test_shapes_the_format_or_these_cabinets_do_not_have_are_refused(self):
        data = cabinet(FOLDERS)
        info_entry = struct.pack("<IIH", len(LINE), 0, 1)  # espinfo.inf's file entry: size, offset, folder
        cases = {
            "not a Microsoft cabinet": b"MSCE" + data[4:],
            "format version 1.2": cabinet(FOLDERS, version=(1, 2)),
            "says it has": data + b"\0",
            "reserved header field": data[:4] + b"\1" + data[5:],
            "part of a set": cabinet(FOLDERS, flags=1),
            "flags 0x0010": cabinet(FOLDERS, flags=0x10),
            "names folder 0xFFFD": data.replace(info_entry, info_entry[:-2] + b"\xfd\xff"),
            "do not fill": data.replace(struct.pack("<II", 0, 65000), struct.pack("<II", 1, 65000)),  # EMPTY.TXT made 1 byte
            "bytes follow the last data block": sized(data + b"\0"),
            "runs past the cabinet": sized(data[:block_at(data, 1, 0) + 4]),
            # The header's coffFiles (byte 16) and the second folder's first block (byte 36 + 8) moved by one.
            "does not follow the folder table": data[:16] + struct.pack("<I", 36 + 2 * 8 + 1) + data[20:],
            "does not start where": data[:44] + struct.pack("<I", struct.unpack_from("<I", data, 44)[0] + 1) + data[48:],
        }
        self.assertEqual(data.count(info_entry), 1)
        for reason, damaged in cases.items():
            with self.subTest(reason=reason), self.assertRaisesRegex(CabinetError, reason):
                Cabinet(damaged)

    def test_a_block_must_give_exactly_its_declared_bytes_from_exactly_its_own(self):
        egg = [("A", EGG[:1000])]
        packed, size = mszip(EGG[:1000])[0]
        exactly = "does not give exactly its"
        cases = {  # (the block, why it is refused); each checksum is right, so the inflating is what refuses it
            "declares fewer": ((packed, size - 1), exactly),  # never more than the declared size + 1 is inflated
            "declares more": ((packed, size + 1), exactly),
            "junk after the stream": ((packed + b"\0", size), exactly),
            "stream cut short": ((packed[:-5], size), exactly),
            "no CK": ((b"ck" + packed[2:], size), "not an MSZIP block"),
            "not deflate": ((b"CK\xff\xff\xff", size), "does not inflate"),
        }
        for name, (block, reason) in cases.items():
            with self.subTest(name=name), self.assertRaisesRegex(CabinetError, reason):
                Cabinet(cabinet([[("A", EGG[:block[1]])]], blocks=[[block]])).files()
        bomb = zlib.compressobj(9, zlib.DEFLATED, -15)
        bomb = b"CK" + bomb.compress(bytes(32768)) + bomb.flush()
        with self.assertRaisesRegex(CabinetError, "exactly its 100 bytes"):
            Cabinet(cabinet([[("A", bytes(100))]], blocks=[[(bomb, 100)]])).files()
        with self.assertRaisesRegex(CabinetError, "outside what a whole block may hold"):
            Cabinet(cabinet([[("A", bytes(40000))]], blocks=[[(bomb, 40000)]]))
        self.assertEqual(Cabinet(cabinet([egg])).files(), dict(egg))

    def test_the_bytes_a_cabinet_declares_are_bounded_before_anything_is_inflated(self):
        data = cabinet(FOLDERS)
        self.assertEqual(Cabinet(data).unpacked, len(EGG) + len(LINE))
        with mock.patch("server.oddballz.cabinet.MAX_TOTAL", len(EGG) + len(LINE) - 1), \
                mock.patch("server.oddballz.cabinet.zlib.decompressobj", side_effect=AssertionError("inflated")):
            with self.assertRaisesRegex(CabinetError, "unpacks to more than this reader accepts"):
                Cabinet(data)
        with mock.patch("server.oddballz.cabinet.MAX_FILE", 55999), self.assertRaisesRegex(CabinetError, "a file is larger"):
            Cabinet(data)


class DownloadsTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.folder = Path(self.temp.name) / "esp"
        self.folder.mkdir()

    def test_a_folder_of_esp_cabinets_is_read_and_left_as_it_was(self):
        (self.folder / "Test.esp").write_bytes(cabinet(FOLDERS))
        (self.folder / "Other.ESP").write_bytes(cabinet([[("OTHER.ODD", b"egg"), ("OTHER.ODX", b"x"), ("espinfo.inf", b"i")]]))
        before = {path.name: path.read_bytes() for path in self.folder.iterdir()}
        found = Downloads(self.folder)
        self.assertEqual([package.name for package in found.packages], ["Other.ESP", "Test.esp"])
        self.assertEqual(found.packages[1].files["TEST.ODD"], EGG[9000:])
        self.assertEqual(found.files, before)
        self.assertEqual({path.name: path.read_bytes() for path in self.folder.iterdir()}, before)

    def test_anything_else_in_the_folder_is_refused(self):
        with self.assertRaisesRegex(DownloadsError, "is not a folder"):
            Downloads(self.folder / "missing")
        with self.assertRaisesRegex(DownloadsError, "holds 0 files"):
            Downloads(self.folder)
        (self.folder / "readme.txt").write_bytes(b"hello")
        with self.assertRaisesRegex(DownloadsError, "readme.txt is not a downloadable egg"):
            Downloads(self.folder)
        os.remove(self.folder / "readme.txt")
        (self.folder / "Broken.esp").write_bytes(cabinet(FOLDERS)[:-10])
        with self.assertRaisesRegex(DownloadsError, "Broken.esp: cabinet says it has"):
            Downloads(self.folder)
        os.remove(self.folder / "Broken.esp")
        # What the folder's cabinets unpack to, together, is bounded before any of them is inflated.
        for name in ("A.esp", "B.esp"):
            (self.folder / name).write_bytes(cabinet(FOLDERS))
        with mock.patch("server.oddballz.downloads.MAX_UNPACKED", 2 * (len(EGG) + len(LINE)) - 1), \
                mock.patch("server.oddballz.cabinet.zlib.decompressobj", side_effect=zlib.decompressobj) as inflate:
            with self.assertRaisesRegex(DownloadsError, "B.esp: the folder's cabinets unpack to more"):
                Downloads(self.folder)
        self.assertEqual(inflate.call_count, 3)  # A.esp's three blocks only
        self.assertEqual(len(Downloads(self.folder).packages), 2)

    def test_espinfo_is_one_line_of_three_quoted_fields(self):
        self.assertEqual(info(b'"ESPFILE|@|1.01","Jester, One of the original 13 by PF Magic","Downloaded from a site"\r\n'),
                         {"format": "ESPFILE", "version": "1.01", "title": "Jester, One of the original 13 by PF Magic",
                          "credit": "Downloaded from a site"})
        for data in (b'"ESPFILE|@|1.01","a","b"', b'"ESPFILE|@|1.01","a"\r\n', b'"ESPFILE 1.01","a","b"\r\n',
                     b'"ESPFILE|@|1.01","a","b"\r\nmore\r\n'):
            with self.subTest(data=data), self.assertRaises(DownloadsError):
                info(data)


if __name__ == "__main__":
    unittest.main()
