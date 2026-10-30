"""Optional Petz 4 instruction evidence for lossless legacy drawing conversion.

Set PETZ4_GAME_DIR to an unpacked installation. No executable is run or changed.
The packed petzabackup has no original raw .text and is not interchangeable.
"""
from hashlib import sha256
import os
from pathlib import Path
import unittest

import pefile


@unittest.skipUnless(os.environ.get('PETZ4_GAME_DIR'), 'Set PETZ4_GAME_DIR')
class LegacyFilmstripSourceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pe = pefile.PE(str(Path(os.environ['PETZ4_GAME_DIR']) / 'Petz 4.exe'),
                           fast_load=True)

    def original(self, address, size):
        result = self.pe.get_data(address - self.pe.OPTIONAL_HEADER.ImageBase, size)
        self.assertEqual(len(result), size, 'Unpacked original code required')
        return result

    def pin(self, address, size, digest):
        self.assertEqual(sha256(self.original(address, size)).hexdigest(), digest)

    def test_comment_count_includes_flag_four_terminal_record(self):
        # Complete 461720..4617bf, including both returns and native cleanup.
        self.pin(0x461720, 160,
                 'e95095d4fee6dc49994807067130b2609a3562c8698c47f12200aab66957df6a')
        # Header12 + record32 is flags; each record is40 bytes.
        self.assertEqual(self.original(0x46175f, 5), bytes.fromhex('f644292c04'))
        self.assertEqual(self.original(0x461766, 4), bytes.fromhex('4083c128'))
        # end - first + 1: terminal rows are actual queued frames, not sentinels.
        self.assertEqual(self.original(0x461796, 5), bytes.fromhex('2bc28bcf40'))
        self.assertEqual(self.original(0x46177d, 5), bytes.fromhex('b801000000'))

    def test_both_push_group_forms_queue_every_index_through_terminal(self):
        for address, size, digest, count_call, end, store, increment in [
            (0x4617c0, 113,
             '2916eb95f1ca7a1cb9430172e8069f8f5c55f027c2f47d1e245c9f8c0647e69c',
             0x4617ec, 0x4617f1, 0x461809, 0x461814),
            (0x461840, 92,
             '602881ddaf68c17c5328d7462628b1ceb5bc501f4008ccf475d8dfbc445bd90e',
             0x461857, 0x46185c, 0x461874, 0x46187f),
        ]:
            with self.subTest(address=hex(address)):
                self.pin(address, size, digest)
                call = self.original(count_call, 5)
                self.assertEqual(call[0], 0xe8)
                self.assertEqual(count_call + 5 + int.from_bytes(call[1:], 'little', signed=True),
                                 0x461720)
                self.assertEqual(self.original(end, 2), bytes.fromhex('03c7'))
                self.assertEqual(self.original(store, 4), bytes.fromhex('8954bd00'))
                self.assertEqual(self.original(increment, 1), b'\x42')

    def test_drawing_and_placement_rectangles_are_distinct_signed_words(self):
        self.pin(0x461460, 108,
                 '694b4f970e8deaf490fb7aa69e483d60915e44f950b488d4e0d23e71606e8834')
        self.pin(0x461520, 108,
                 '34168fdb80e5c6bf7e6444838bfe3b7641a0ee5d53f304badb6b4d315a71f312')
        for address, expected in [
            (0x46149a, '0fbf54c10e'), (0x46149f, '0fbf7cc110'),
            (0x4614a4, '8d44c10c'), (0x4614a8, '0fbf08'),
            (0x4614ab, '0fbf4006'),
            (0x46155a, '0fbf54c116'), (0x46155f, '0fbf7cc118'),
            (0x461564, '8d44c114'), (0x461568, '0fbf08'),
            (0x46156b, '0fbf4006'),
        ]:
            self.assertEqual(self.original(address, len(bytes.fromhex(expected))),
                             bytes.fromhex(expected))
        # GetFlags returns the entire raw DWORD; no invented timing conversion.
        self.pin(0x4614d0, 69,
                 'cfb447d358d95ba9b499a96a87a26f50eeb67d6bfa58b0e92c23457c0fe13bde')


if __name__ == '__main__':
    unittest.main()
