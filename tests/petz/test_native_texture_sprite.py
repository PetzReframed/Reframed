"""Read-only executable evidence for the bounded native sprite drawing path."""

from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

from capstone import Cs, CS_ARCH_X86, CS_MODE_32

from server.petz.assets import PeFile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for native evidence")
class NativeTextureSpriteTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pe = PeFile(Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe")
        if sha256(cls.pe.data).hexdigest() != (
            "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab"
        ):
            raise AssertionError("Sprite drawing evidence requires the verified executable")

    def read(self, address, count):
        offset = self.pe.rva_offset(address - 0x400000, count)
        return self.pe.data[offset:offset + count]

    def instructions(self, start, end):
        return list(Cs(CS_ARCH_X86, CS_MODE_32).disasm(self.read(start, end - start), start))

    def test_complete_bounded_native_bodies(self):
        for start, end, digest in (
            (0x435540, 0x4359AD, "6d1d76792c3c70741e16cf49127407bf3973dc1bb726abb793e52eead7132e91"),
            (0x434800, 0x4348C0, "9c9d24c6581e7cec56caf3a064a97d1844af8d14d4abf9fd7a80a5f47d9eda5d"),
            (0x43A8D0, 0x43A8EC, "d8b378548d0f35f1abb36dc7a252cc86b655d97e50a0841d03654100ce869222"),
            (0x43A8F0, 0x43A931, "9bc75f06a172f16984d3d45d1af276c9f3f3071d69de11aaeb7a355b33e02ffe"),
        ):
            with self.subTest(start=hex(start)):
                self.assertEqual(sha256(self.read(start, end - start)).hexdigest(), digest)

    def test_sprite_calls_preserve_rtti_palette_and_real_decoder_boundary(self):
        tail = self.instructions(0x4358F5, 0x4359AD)
        self.assertEqual([(i.address, i.op_str) for i in tail if i.mnemonic == "call"], [
            (0x43595C, "0x59430c"),
            (0x435979, "dword ptr [0x5a706c]"),
            (0x43599B, "0x43a8d0"),
        ])
        for site, target in ((0x435590, 0x434800), (0x434883, 0x43A8F0), (0x43A8E4, 0x43A970)):
            self.assertEqual(self.read(site, 1), b"\xe8")
            delta, = struct.unpack("<i", self.read(site + 1, 4))
            self.assertEqual(site + 5 + delta, target)
        self.assertEqual(self.read(0x43594B, 15), bytes.fromhex("6a006898e163006878e163006a0056"))
        self.assertEqual(self.read(0x435970, 9), bytes.fromhex("5168000100006a0052"))

    def test_tail_signed_short_selection_and_post_callback_owner_reload(self):
        for site, encoding in (
            (0x435900, "0fbf9c2470040000"),
            (0x43595A, "2bda"),
            (0x435961, "8b15a8266600"),
            (0x43597F, "8b95480100008d442444508d4c24388b82840000005156538b4cb8fc"),
            (0x43486A, "8b531c8b7b1403d73bf27325"),
        ):
            expected = bytes.fromhex(encoding)
            self.assertEqual(self.read(site, len(expected)), expected)
        instructions = {i.address: (i.mnemonic, i.op_str) for i in self.instructions(0x434800, 0x4348C0)}
        self.assertEqual(instructions[0x434809], ("cmp", "word ptr [esp + 0x2c], ax"))
        self.assertEqual(instructions[0x434812], ("jg", "0x434818"))
        self.assertEqual(instructions[0x43484A], ("jb", "0x434854"))

    def test_frame_descriptor_layout_and_forwarding_wrapper(self):
        instructions = {i.address: (i.mnemonic, i.op_str) for i in self.instructions(0x43A8F0, 0x43A931)}
        for address, expected in (
            (0x43A8F9, ("lea", "eax, [eax + eax*2]")),
            (0x43A8FF, ("movsx", "esi, word ptr [ecx + eax*8]")),
            (0x43A903, ("movsx", "edi, word ptr [ecx + eax*8 + 2]")),
            (0x43A908, ("mov", "dx, word ptr [ecx + eax*8 + 8]")),
            (0x43A914, ("mov", "cx, word ptr [eax + 0xa]")),
        ):
            self.assertEqual(instructions[address], expected)
        wrapper = self.instructions(0x43A8D0, 0x43A8EC)
        self.assertEqual([i.op_str for i in wrapper if i.mnemonic == "push"], ["eax", "edx", "eax", "edx"])
        self.assertEqual((wrapper[-1].mnemonic, wrapper[-1].op_str), ("ret", "0x10"))


if __name__ == "__main__":
    unittest.main()
