"""Verified executable evidence for complete native sprite decoder43a970."""

from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

from capstone import Cs, CS_ARCH_X86, CS_MODE_32

from server.petz.assets import PeFile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for native evidence")
class NativeTextureSpritePixelTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pe = PeFile(Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe")
        if sha256(cls.pe.data).hexdigest() != (
            "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab"
        ):
            raise AssertionError("Sprite pixel evidence requires the verified executable")

    def read(self, address, count):
        offset = self.pe.rva_offset(address - 0x400000, count)
        return self.pe.data[offset:offset + count]

    def instructions(self):
        return {
            item.address: (item.mnemonic, item.op_str)
            for item in Cs(CS_ARCH_X86, CS_MODE_32).disasm(
                self.read(0x43A970, 0x43AF53 - 0x43A970), 0x43A970
            )
        }

    def test_complete_body_digest(self):
        self.assertEqual(
            sha256(self.read(0x43A970, 0x43AF53 - 0x43A970)).hexdigest(),
            "561bd254888c01bf585f92c024d4146acf23878d14bfb36b4960085e0877abcd",
        )

    def test_frame_layout_header_length_and_native_dispatch(self):
        instructions = self.instructions()
        for address, expected in (
            (0x43A981, ("jl", "0x43af47")),
            (0x43A987, ("cmp", "eax, dword ptr [ecx + 0x1c]")),
            (0x43A98A, ("jge", "0x43af47")),
            (0x43A990, ("mov", "edx, dword ptr [ecx + 0x18]")),
            (0x43A993, ("mov", "ebx, dword ptr [ecx + 8]")),
            (0x43A99B, ("lea", "eax, [edx + eax*8]")),
            (0x43A9AC, ("mov", "esi, dword ptr [eax + 0xc]")),
            (0x43AAC2, ("mov", "ecx, dword ptr [ebx]")),
            (0x43AAD2, ("mov", "eax, dword ptr [edx + 0x14]")),
            (0x43AAD7, ("add", "ebx, 4")),
            (0x43AADA, ("dec", "eax")),
            (0x43AADF, ("cmp", "eax, 3")),
            (0x43AAE2, ("ja", "0x43af32")),
        ):
            self.assertEqual(instructions[address], expected)
        self.assertEqual(
            struct.unpack("<4I", self.read(0x43AF54, 16)),
            (0x43AAEF, 0x43AD11, 0x43ADDE, 0x43ABD9),
        )

    def test_exact_surface_virtual_order_and_asymmetric_unlock(self):
        instructions = self.instructions()
        calls = [(address, operands) for address, (mnemonic, operands) in instructions.items()
                 if mnemonic == "call"]
        self.assertEqual(calls, [
            (0x43A9B6, "dword ptr [eax + 4]"),
            (0x43A9C0, "dword ptr [edx + 0x10]"),
            (0x43A9D1, "dword ptr [eax + 0x14]"),
            (0x43A9E8, "dword ptr [eax + 0xc]"),
            (0x43A9F9, "dword ptr [edx + 0x14]"),
            (0x43AA35, "dword ptr [edx + 0xc]"),
            (0x43AA52, "dword ptr [edx + 0xc]"),
            (0x43AA80, "dword ptr [edx + 0xc]"),
            (0x43AAB6, "dword ptr [eax + 0x1c]"),
            (0x43ABCA, "dword ptr [edx + 8]"),
            (0x43AD02, "dword ptr [edx + 8]"),
            (0x43ADCF, "dword ptr [edx + 8]"),
            (0x43AF38, "dword ptr [edx + 8]"),
        ])
        self.assertEqual(self.read(0x43AF47, 12), bytes.fromhex("5f5e5d32c05b83c444c21000"))
        self.assertEqual(instructions[0x43AA96], ("jge", "0x43af47"))
        self.assertEqual(instructions[0x43AAAA], ("js", "0x43af47"))

    def test_encoded_run_counts_transparency_and_blend_table(self):
        instructions = self.instructions()
        for address, expected in (
            (0x43AB26, ("mov", "byte ptr [esp + 0x60], 0x80")),
            (0x43AB2F, ("test", "al, 0x80")),
            (0x43AC1E, ("cmp", "al, 0xfd")),
            (0x43AC80, ("cmp", "cl, 0xfd")),
            (0x43AD3D, ("mov", "byte ptr [esp + 0x18], 0x80")),
            (0x43AE0B, ("mov", "byte ptr [esp + 0x60], 0x40")),
            (0x43AE14, ("and", "esi, 0xc0")),
            (0x43AE68, ("lea", "ecx, [eax + edx*2]")),
            (0x43AE6B, ("mov", "eax, 0x55555556")),
            (0x43AE9E, ("lea", "ecx, [eax + edx*2]")),
            (0x43AEA1, ("mov", "eax, 0x55555556")),
        ):
            self.assertEqual(instructions[address], expected)
        self.assertEqual(
            struct.unpack("<5I", self.read(0x43AF64, 20)),
            (0x43AE35, 0x43AE49, 0x43AE83, 0x43AEB9, 0x43AEE1),
        )
        self.assertEqual([self.read(0x43AF78 + index, 1)[0] for index in (0, 64, 128, 192)],
                         [0, 1, 2, 3])

    def test_row_remainder_changes_pointer_only_once_and_raw_copy_is_dword_then_byte(self):
        instructions = self.instructions()
        for address, expected in (
            (0x43AB91, ("div", "ecx")),
            (0x43AB99, ("mov", "esi, edx")),
            (0x43ABA8, ("add", "ebp, eax")),
            (0x43AD61, ("rep movsd", "dword ptr es:[edi], dword ptr [esi]")),
            (0x43AD72, ("rep movsb", "byte ptr es:[edi], byte ptr [esi]")),
            (0x43AD96, ("div", "ecx")),
            (0x43ADA9, ("add", "ebp, edx")),
            (0x43AF01, ("div", "ecx")),
            (0x43AF0E, ("add", "ebp, ecx")),
        ):
            self.assertEqual(instructions[address], expected)


if __name__ == "__main__":
    unittest.main()
