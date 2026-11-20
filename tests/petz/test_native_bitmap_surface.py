"""Read-only evidence for reached XBitmap destination allocation and views."""

from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

from capstone import Cs, CS_ARCH_X86, CS_MODE_32

from server.petz.assets import PeFile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for native evidence")
class NativeBitmapSurfaceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pe = PeFile(Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe")
        if sha256(cls.pe.data).hexdigest() != (
            "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab"
        ):
            raise AssertionError("Surface evidence requires the verified executable")

    def read(self, address, count):
        offset = self.pe.rva_offset(address - 0x400000, count)
        return self.pe.data[offset:offset + count]

    def instructions(self, start, end):
        return list(Cs(CS_ARCH_X86, CS_MODE_32).disasm(self.read(start, end - start), start))

    def test_complete_routine_hashes(self):
        for start, end, digest in (
            (0x439390, 0x439401, "d5412c365ee7ef9219850251afc37cd1d77fef9a51cba37db46998c065c870e2"),
            (0x439410, 0x43948C, "fc4e48c62ca19621fe6c6707b8b19d60e821e246b4b278c93fb70b1c18192366"),
            (0x43A940, 0x43A962, "2a42f8dc1d1c45c4ea8b93dcc916047b74a9b5d843332b00e08a40f4d788578a"),
            (0x434600, 0x434676, "3b5679ba58e833eb172fc664001662d8356dc49e7e2564599c132a822259099a"),
            (0x439580, 0x4396BA, "972eb07477ff50e22079933ede273f45f03cec1df416419184291c9368d7fbd2"),
        ):
            with self.subTest(start=hex(start)):
                self.assertEqual(sha256(self.read(start, end - start)).hexdigest(), digest)

    def test_secondary_vtable_pixels_release_bounds_stride_origin_and_depth(self):
        self.assertEqual(struct.unpack("<8I", self.read(0x5A8A54, 32)), (
            0x4396C0, 0x439410, 0x4098F0, 0x439490, 0x439580, 0x439360, 0x450820, 0x439390,
        ))
        self.assertEqual(self.read(0x4098F0, 1), b"\xc3")

    def test_codec_allocates_dib_directly_then_only_calls_pixels_and_release_virtuals(self):
        low = self.instructions(0x4376E0, 0x437D15)
        high = self.instructions(0x437D20, 0x438429)
        direct = [i.address for i in low + high if i.mnemonic == "call" and i.op_str == "0x43a180"]
        self.assertEqual(direct, [0x437BD4, 0x437C84, 0x437D87])
        virtual = [(i.address, i.op_str) for i in low + high if i.mnemonic == "call" and "[" in i.op_str]
        self.assertEqual(virtual, [
            (0x437BE5, "dword ptr [eax + 4]"), (0x437C60, "dword ptr [edx + 8]"),
            (0x437CAB, "dword ptr [edx + 8]"), (0x437E6F, "dword ptr [edx + 4]"),
            (0x438022, "dword ptr [edx + 4]"), (0x43805A, "dword ptr [edx + 4]"),
            (0x438095, "dword ptr [edx + 4]"), (0x43827E, "dword ptr [edx + 4]"),
        ])

    def test_sprite_pointer_uses_unsigned_frame_and_descriptor_offset_not_dib_storage(self):
        instructions = {i.address: (i.mnemonic, i.op_str) for i in self.instructions(0x43A940, 0x43A962)}
        self.assertEqual(instructions[0x43A949], ("jae", "0x43a95d"))
        self.assertEqual(instructions[0x43A951], ("mov", "eax, dword ptr [edx + eax*8 + 0xc]"))
        self.assertEqual(instructions[0x43A955], ("mov", "edx, dword ptr [ecx + 8]"))
        self.assertEqual(instructions[0x43A958], ("add", "eax, edx"))

    def test_highcolor_direct_depth_uses_source_width_and_reloads_after_pixel_virtual(self):
        instructions = {i.address: (i.mnemonic, i.op_str) for i in self.instructions(0x437D20, 0x438429)}
        self.assertEqual(instructions[0x437DF4], ("imul", "eax, dword ptr [esp + 0x10]"))
        self.assertEqual(instructions[0x437DF9], ("shr", "eax, 3"))
        self.assertEqual(instructions[0x43827E], ("call", "dword ptr [edx + 4]"))
        self.assertEqual(instructions[0x438283], ("mov", "eax, dword ptr [ebp + 0xc]"))
        self.assertEqual(instructions[0x4382F8], ("imul", "eax, ebp"))
        self.assertEqual(instructions[0x4382FB], ("shr", "eax, 3"))
        self.assertEqual(instructions[0x438308], ("call", "0x4783f0"))


if __name__ == "__main__":
    unittest.main()
