"""Original-byte evidence for added-ball projection and texture-index fixup."""
from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

from server.petz.assets import PeFile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for native evidence")
class NativeLnzAddedBallsTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pe = PeFile(Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe")
        if sha256(cls.pe.data).hexdigest() != "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab":
            raise AssertionError("Added-ball evidence requires the verified executable")

    def read(self, address, size):
        offset = self.pe.rva_offset(address - 0x400000, size)
        return self.pe.data[offset:offset + size]

    def test_complete_copy_and_cleanup_bodies(self):
        for start, end, digest in (
            (0x472880, 0x472949, "44e5f20047f78e02c1d8d267098ecf901c41800daf9b0f6c38104dc7ad7c5c22"),
            (0x46E5E0, 0x46E6C6, "f1fef567e7a2d65ba61b063fb1a91029e06f6288820ab4dfe7dc44810af1a7aa"),
            (0x519180, 0x519183, "1d10894625976bca9d8906f3ecf1e766b94e9219ec3bf1c30e02feea5e18e45a"),
        ):
            with self.subTest(start=hex(start)):
                self.assertEqual(sha256(self.read(start, end - start)).hexdigest(), digest)

    def test_copy_destination_order_and_repeated_outline_source(self):
        for address, encoding in (
            (0x4728B0, "8b19"), (0x4728BA, "899c86d4d70000"),
            (0x4728C1, "8b59c8"), (0x4728C4, "899c86d4df0000"),
            (0x4728CE, "899c86d4e70000"), (0x4728D8, "899c8670ca0100"),
            (0x4728E2, "899c86d4f70000"), (0x4728EC, "899c86d4ef0000"),
            (0x4728F3, "8b69e8"), (0x4728F9, "89ac9edc080000"),
            (0x472900, "8b59e0"), (0x472903, "895c8674"),
        ):
            with self.subTest(address=hex(address)):
                expected = bytes.fromhex(encoding)
                self.assertEqual(self.read(address, len(expected)), expected)

    def test_helper_is_empty_and_actual_call_targets(self):
        self.assertEqual(self.read(0x519180, 3), bytes.fromhex("c20800"))
        for address, target in ((0x47290D, 0x46E5E0), (0x46E656, 0x519180),
                                (0x472196, 0x472880), (0x47219D, 0x472970)):
            self.assertEqual(self.read(address, 1), b"\xe8")
            delta, = struct.unpack("<i", self.read(address + 1, 4))
            self.assertEqual(address + 5 + delta, target)

    def test_texture_lookup_reads_raw_pointer_slots_of_the_vector_allocation(self):
        # mov edi,[esp+10]; mov edi,[edi+8cc]; cmp dword [edi+ecx*4],0; jne; mov dword [eax],-1
        # The vector's +0 is a plain DWORD array: a shared-heap pointer resolves
        # to that allocation, whose slots are read as pointer words.
        self.assertEqual(self.read(0x46E608, 22), bytes.fromhex("8b7c24108bbfcc080000833c8f007506c700ffffffff"))

    def test_zero_count_branch_and_captured_morph_scan(self):
        self.assertEqual(self.read(0x472884, 12), bytes.fromhex("5685c0578bf10f8e82000000"))
        self.assertEqual(self.read(0x472912, 13), bytes.fromhex("8b460cc7860c51010000000000"))
        self.assertEqual(self.read(0x472923, 8), bytes.fromhex("8d8e3c5101008bd0"))
        self.assertEqual(self.read(0x472933, 5), bytes.fromhex("403bc77e06"))


if __name__ == "__main__":
    unittest.main()
