"""The InstallShield 3 archive reader and its explode decoder, on inputs made here (no disk, no asset tree)."""

import struct
import unittest

from server.oddballz.installshield import (Archive, ArchiveError, DISTANCE_BITS, HEADER, LENGTH_BITS, LITERAL_BITS, code_table,
                                    explode, is_archive, safe_path)
from tests.oddballz.oddballz_fixtures import archive, implode, pack


class ExplodeTests(unittest.TestCase):
    def test_published_example_stream(self):
        # The example in the format description that accompanies zlib's contrib/blast: these eight bytes are
        # two literals and one copy that overlaps its own output.
        self.assertEqual(explode(bytes.fromhex("00048224258f807f"), 13), (b"AIAIAIAIAIAIA", 8))

    def test_plain_literals(self):
        data = bytes(range(256))
        stream = pack(list(data))
        self.assertEqual(explode(stream, len(data)), (data, len(stream)))

    def test_coded_literals(self):
        data = b"The quick brown fox jumps over the lazy dog\r\n\x00\xff"
        stream = pack(list(data), coded=True)
        self.assertEqual(explode(stream, len(data)), (data, len(stream)))
        self.assertLess(len(stream), len(pack(list(data))))  # frequent letters have short codes

    def test_copies_of_every_length_class_and_distance_width(self):
        for low_bits in (4, 5, 6):
            with self.subTest(low_bits=low_bits):
                start = bytes(range(97, 123)) * 170  # longer than the largest distance, 4,096
                tokens = list(start)
                expected = bytearray(start)
                for length, distance in ((2, 1), (2, 256), (3, 1), (3, 2), (9, 26), (10, 5), (11, 300), (23, 17),
                                         (264, 1), (518, 1000), (40, 64 << low_bits)):
                    tokens.append((length, distance))
                    for _ in range(length):
                        expected.append(expected[-distance])
                stream = pack(tokens, low_bits=low_bits)
                self.assertEqual(explode(stream, len(expected)), (bytes(expected), len(stream)))

    def test_greedy_packer_round_trips(self):
        data = (b"Sounds root path=.\r\n" + b"SOUNDS\\BB_FDIN1.WAV\r\n" * 40 + bytes(700)) * 2
        for coded in (False, True):
            stream = implode(data, coded=coded)
            self.assertLess(len(stream), len(data) // 4)
            self.assertEqual(explode(stream, len(data)), (data, len(stream)))

    def test_bytes_after_the_end_code_are_not_used(self):
        stream = pack([65, 66, (2, 2)])
        self.assertEqual(explode(stream + b"\x55" * 9, 4), (b"ABAB", len(stream)))

    def test_refuses_what_is_not_an_exploded_stream(self):
        for stream in (b"", b"\x00\x06", b"\x02\x06\x00\x00", b"\x00\x03\x00\x00", b"\x00\x07\x00\x00"):
            with self.assertRaises(ArchiveError):
                explode(stream, 100)

    def test_refuses_truncation_overrun_and_bad_distance(self):
        stream = pack([1, 2, 3, (3, 3)])
        with self.assertRaises(ArchiveError):
            explode(stream[:-2], 100)  # no end code
        with self.assertRaises(ArchiveError):
            explode(pack([1, 2, 3], end=False), 100)
        with self.assertRaises(ArchiveError):
            explode(stream, 5)  # more than the declared size
        with self.assertRaises(ArchiveError):
            explode(pack([1, 2, 3, 4]), 3)
        with self.assertRaises(ArchiveError):
            explode(pack([1, (3, 2)]), 100)  # copies from before the start

    def test_code_tables_are_complete_prefix_codes(self):
        for bits in (LENGTH_BITS, DISTANCE_BITS, LITERAL_BITS):
            table, width = code_table(bits)
            self.assertEqual(len(table), 1 << width)
            self.assertEqual({symbol for symbol, _ in table}, set(range(len(bits))))
        self.assertEqual((len(LENGTH_BITS), len(DISTANCE_BITS), len(LITERAL_BITS)), (16, 64, 256))
        with self.assertRaises(ArchiveError):
            code_table((1, 2, 2, 2))


FILES = [("", "README.TXT", b"Oddballz test disk\r\n" * 30),
         ("EGGZ\\WALRET", "WALRET.ODD", bytes(range(256)) * 12 + b"egg" * 100),
         ("", "EMPTY.DAT", b""),
         ("art\\textures", "POLKA1.BMP", b"BM" + bytes(500) + b"\x01\x02\x03" * 90)]


class ArchiveTests(unittest.TestCase):
    def test_single_volume(self):
        volumes = archive(FILES)
        self.assertEqual(len(volumes), 1)
        self.assertTrue(is_archive(volumes[0]))
        opened = Archive(volumes)
        self.assertEqual([member.path for member in opened.members],
                         ["README.TXT", "EGGZ/WALRET/WALRET.ODD", "EMPTY.DAT", "art/textures/POLKA1.BMP"])
        self.assertEqual([opened.read(member) for member in opened.members], [data for _, _, data in FILES])
        self.assertEqual([(member.size, member.first_volume, member.last_volume) for member in opened.members],
                         [(len(data), 1, 1) for _, _, data in FILES])
        self.assertEqual(opened.members[0].modified, "1996-11-04T01:00:00")

    def test_split_volumes_with_a_file_across_the_cut(self):
        whole = Archive(archive(FILES))
        second = whole.members[1]
        cut = second.offset - HEADER + second.packed // 2  # inside the second file's packed bytes
        volumes = archive(FILES, split=cut)
        self.assertEqual(len(volumes), 2)
        opened = Archive(volumes)
        self.assertEqual([(member.first_volume, member.last_volume) for member in opened.members],
                         [(1, 1), (1, 2), (2, 2), (2, 2)])
        self.assertEqual([opened.read(member) for member in opened.members], [data for _, _, data in FILES])
        # Each volume carries the whole table of contents; the continuation follows the second header.
        self.assertEqual(Archive(volumes).packed(opened.members[1]),
                         volumes[0][opened.members[1].offset:opened.heads[0]["directory"]]
                         + volumes[1][HEADER:opened.heads[1]["continuedTo"]])

    def test_split_at_a_file_boundary(self):
        whole = Archive(archive(FILES))
        volumes = archive(FILES, split=whole.members[1].offset - HEADER)
        opened = Archive(volumes)
        self.assertEqual([(member.first_volume, member.last_volume) for member in opened.members][:2], [(1, 1), (2, 2)])
        self.assertEqual([opened.read(member) for member in opened.members], [data for _, _, data in FILES])

    def test_refuses_missing_swapped_or_disagreeing_volumes(self):
        whole = Archive(archive(FILES))
        volumes = archive(FILES, split=whole.members[1].offset - HEADER + 40)
        with self.assertRaises(ArchiveError):
            Archive(volumes[:1])  # the second volume is missing
        with self.assertRaises(ArchiveError):
            Archive(volumes[::-1])
        other = archive([(folder, name, data + b"!") for folder, name, data in FILES], split=whole.members[1].offset - HEADER + 40)
        with self.assertRaises(ArchiveError):
            Archive([volumes[0], other[1]])

    def test_refuses_damage(self):
        volume = archive(FILES)[0]
        with self.assertRaises(ArchiveError):
            Archive([b"MZ" + volume[2:]])  # no signature
        with self.assertRaises(ArchiveError):
            Archive([volume[:-1]])  # table of contents does not end the volume
        with self.assertRaises(ArchiveError):
            Archive([volume[:0x12] + struct.pack("<II", 0, 5) + volume[0x1A:]])  # sizes do not add up
        opened = Archive([volume])
        member = opened.members[1]
        damaged = bytearray(volume)
        damaged[member.offset + member.packed - 1] ^= 0xFF  # the end code of the second file
        with self.assertRaises(ArchiveError):
            Archive([bytes(damaged)]).read(member)
        directory = opened.heads[0]["directory"]
        with self.assertRaises(ArchiveError):
            Archive([volume[:0x29] + struct.pack("<I", directory + 1) + volume[0x2D:]])
        with self.assertRaises(ArchiveError):
            Archive([volume[:0x0C] + struct.pack("<H", 5000) + volume[0x0E:]])  # more files than accepted

    def test_refuses_paths_that_could_leave_the_output_folder(self):
        for folder, name in (("..", "X.TXT"), ("A\\..\\..", "X.TXT"), ("", ".."), ("C:", "X.TXT"), ("A", "B:C"),
                             ("", "NUL\x00.TXT"), ("A", " X.TXT"), ("A.", "X.TXT"), ("", "X.TXT.")):
            with self.subTest(folder=folder, name=name):
                with self.assertRaises(ArchiveError):
                    safe_path(folder, name)
                with self.assertRaises(ArchiveError):
                    Archive(archive([(folder, name, b"data")]))
        self.assertEqual(safe_path("\\EGGZ\\WALRET\\", "WALRET.ODD"), "EGGZ/WALRET/WALRET.ODD")
        self.assertEqual(safe_path("", "~INS0762.LIB"), "~INS0762.LIB")

    def test_refuses_two_members_with_one_path(self):
        with self.assertRaises(ArchiveError):
            Archive(archive([("A", "X.TXT", b"1"), ("a", "x.txt", b"2")]))


if __name__ == "__main__":
    unittest.main()
