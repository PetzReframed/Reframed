"""Read-only complete439e90 evidence against the verified original executable."""

from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

from capstone import Cs, CS_ARCH_X86, CS_MODE_32

from server.petz.assets import PeFile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for native evidence")
class NativeTextureDibDrawingTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pe = PeFile(Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe")
        if sha256(cls.pe.data).hexdigest() != (
            "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab"
        ):
            raise AssertionError("DIB drawing evidence requires the verified executable")

    def read(self, address, count):
        offset = self.pe.rva_offset(address - 0x400000, count)
        return self.pe.data[offset:offset + count]

    def assert_bytes(self, address, encoding):
        expected = bytes.fromhex(encoding)
        self.assertEqual(self.read(address, len(expected)), expected)

    def test_complete_body_hash_and_return_paths(self):
        body = self.read(0x439E90, 0x43A17D - 0x439E90)
        self.assertEqual(sha256(body).hexdigest(),
                         "ef45b09f495fd0938c4c29293a9214d0933945e38e03e778a6581e0805d4468e")
        instructions = list(Cs(CS_ARCH_X86, CS_MODE_32).disasm(body, 0x439E90))
        self.assertEqual([(i.address, i.op_str) for i in instructions if i.mnemonic == "ret"],
                         [(0x43A063, "0xc"), (0x43A0D9, "0xc"), (0x43A16E, "0xc"), (0x43A17A, "0xc")])
        self.assert_bytes(0x43A168, "b001")
        self.assert_bytes(0x43A174, "32c0")

    def test_virtual_order_and_absence_of_unlock(self):
        instructions = list(Cs(CS_ARCH_X86, CS_MODE_32).disasm(self.read(0x439E90, 0x2ED), 0x439E90))
        self.assertEqual([(i.address, i.op_str) for i in instructions if i.mnemonic == "call"], [
            (0x439EC7, "dword ptr [eax + 4]"),
            (0x439ED2, "dword ptr [edx + 0x10]"),
            (0x439EF2, "dword ptr [eax + 0x14]"),
            (0x439F0C, "dword ptr [edx + 0xc]"),
            (0x439F1E, "dword ptr [edx + 0x14]"),
            (0x439F6A, "dword ptr [edx + 0xc]"),
            (0x439F89, "dword ptr [edx + 0xc]"),
            (0x439FA0, "dword ptr [edx + 0x1c]"),
        ])

    def test_captured_source_stride_pointer_and_late_width_depth(self):
        for site, encoding in (
            (0x439EA8, "8b4304"), (0x439EAF, "0faf4308"),
            (0x439EB3, "8b6b0c"), (0x439EB8, "c1e803"),
            (0x439ED5, "8b5b04"), (0x439FC0, "8b4f08"),
            (0x43A0AB, "8b542428"), (0x43A0B3, "03ea"),
        ):
            self.assert_bytes(site, encoding)

    def test_unsigned_bounds_and_destination_depth_addressing(self):
        for site, encoding in (
            (0x439F7A, "0f83f1010000"), (0x439F96, "0f83d5010000"),
            (0x439FA9, "0faf4c2410"), (0x439FB4, "0fafc7"),
            (0x439FBB, "c1e903"), (0x439FC5, "83f908"),
            (0x439FCE, "83f918"), (0x439FD7, "83f920"),
        ):
            self.assert_bytes(site, encoding)
        self.assertEqual(struct.unpack("<I", self.read(0x5AB56C, 4))[0], 0x492B20)
        self.assert_bytes(0x492B20, "b808000000c3")

    def test_24bit_forward_dword_tail_copy_and_unclipped_height(self):
        for site, encoding in (
            (0x43A082, "0faf4f08"), (0x43A090, "f3a5"), (0x43A097, "f3a4"),
            (0x43A0A5, "2bc1"), (0x43A0A9, "03c1"),
            (0x43A0B7, "0f82a8000000"), (0x43A0C6, "8b32"),
            (0x43A0CC, "3bce"),
        ):
            self.assert_bytes(site, encoding)

    def test_32bit_byte_count_is_pixel_iterations_and_alpha_skipped(self):
        for site, encoding in (
            (0x439FF6, "0fafd3"), (0x439FF9, "f7c2f8ffffff"),
            (0x43A001, "8a4d00"), (0x43A004, "8808"), (0x43A006, "8a5501"),
            (0x43A00D, "8a4d01"), (0x43A012, "83c502"), (0x43A017, "8b4f08"),
            (0x43A021, "c1ea03"), (0x43A024, "3bf2"), (0x43A026, "72d9"),
            (0x43A032, "8d145b"), (0x43A037, "2bd6"), (0x43A03D, "2bf2"),
        ):
            self.assert_bytes(site, encoding)

    def test_8bit_global_bgr_palette_transparency_and_row_adjustment(self):
        for site, encoding in (
            (0x43A0DC, "b9d82c6600"), (0x43A101, "80f9fa"),
            (0x43A116, "8b0c8dd82c6600"), (0x43A11D, "8848fe"),
            (0x43A120, "8868ff"), (0x43A12B, "8808"),
            (0x43A130, "83c003"), (0x43A13E, "8d145b"), (0x43A141, "2bd6"),
            (0x43A154, "720f"),
        ):
            self.assert_bytes(site, encoding)


if __name__ == "__main__":
    unittest.main()
