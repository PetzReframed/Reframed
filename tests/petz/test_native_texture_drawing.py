"""Read-only native clipping, indexed blitter and texture virtual evidence."""

from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

from capstone import Cs, CS_ARCH_X86, CS_MODE_32

from server.petz.assets import PeFile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for native evidence")
class NativeTextureDrawingTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pe = PeFile(Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe")
        if sha256(cls.pe.data).hexdigest() != (
            "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab"
        ):
            raise AssertionError("Texture drawing evidence requires the verified executable")

    def read(self, address, count):
        offset = self.pe.rva_offset(address - 0x400000, count)
        return self.pe.data[offset:offset + count]

    def test_complete_native_drawing_and_view_bodies(self):
        for start, end, digest in (
            (0x435540, 0x4359AD, "6d1d76792c3c70741e16cf49127407bf3973dc1bb726abb793e52eead7132e91"),
            (0x43A210, 0x43A32A, "ff66d91c0a7d2c70bcbf47b414358f758efa229d7565ec2dd8d51c8f6e7151cf"),
            (0x4925D0, 0x4925F4, "b44318f161e2b33eb95e66d250d5d6a2ff2441c17ce45d42c0c97beae1635995"),
            (0x439360, 0x439370, "2fcff88854b5e465e3a75987703c240e256ad79b2ef7835ac39a1008a09644a5"),
            (0x51BC70, 0x51BC74, "01d3abacb68aac3537badfe563d0e21d0244fb61db1d805bcef8f455407fad96"),
        ):
            with self.subTest(start=hex(start)):
                self.assertEqual(sha256(self.read(start, end - start)).hexdigest(), digest)
        self.assertEqual(struct.unpack("<6I", self.read(0x5AB550, 24)),
                         (0x4920D0, 0x492410, 0x492560, 0x4925D0, 0x51BC70, 0x439360))

    def test_indexed_blitter_locks_but_never_calls_unlock(self):
        instructions = list(Cs(CS_ARCH_X86, CS_MODE_32).disasm(self.read(0x43A210, 0x11A), 0x43A210))
        self.assertEqual([(i.address, i.op_str) for i in instructions if i.mnemonic == "call"], [
            (0x43A245, "dword ptr [eax + 0x14]"),
            (0x43A25F, "dword ptr [eax + 0xc]"),
            (0x43A271, "dword ptr [edx + 0x14]"),
            (0x43A2B2, "dword ptr [edx + 4]"),
            (0x43A2BD, "dword ptr [eax + 0x10]"),
        ])
        for site, encoding in (
            (0x43A2A4, "8b4504"), (0x43A2A9, "8b5d0c"),
            (0x43A2FF, "f3a5"), (0x43A30A, "f3a4"),
            (0x43A310, "8b4d04"), (0x43A313, "2bd6"),
        ):
            expected = bytes.fromhex(encoding)
            self.assertEqual(self.read(site, len(expected)), expected)

    def test_bitmap_dispatch_preserves_indexed_and_other_blitter_boundaries(self):
        for site, target in ((0x4358C0, 0x43A210), (0x4358E3, 0x439E90), (0x43599B, 0x43A8D0)):
            self.assertEqual(self.read(site, 1), b"\xe8")
            delta, = struct.unpack("<i", self.read(site + 1, 4))
            self.assertEqual(site + 5 + delta, target)


if __name__ == "__main__":
    unittest.main()
