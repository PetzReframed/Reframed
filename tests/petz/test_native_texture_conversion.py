"""Read-only byte evidence for437d20's nonstandard depth conversion."""

from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

from capstone import Cs, CS_ARCH_X86, CS_MODE_32

from server.petz.assets import PeFile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for native evidence")
class NativeTextureConversionTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pe = PeFile(Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe")
        if sha256(cls.pe.data).hexdigest() != (
            "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab"
        ):
            raise AssertionError("Conversion evidence requires the verified executable")

    def read(self, address, count):
        offset = self.pe.rva_offset(address - 0x400000, count)
        return self.pe.data[offset:offset + count]

    def pin(self, address, encoding):
        expected = bytes.fromhex(encoding)
        self.assertEqual(self.read(address, len(expected)), expected)

    def test_complete_conversion_and_dispatch_bytes(self):
        for start, end, digest in (
            (0x437D20, 0x438429, "8e05bdc8148273db947091b8bfdba7d1f777f07d1cdca15f57135b0d25c69be5"),
            (0x437E54, 0x437FE6, "35ac3d2bc319afd803b8023e761e34b4a1473dbbbec9a76b43d25d75d40e419d"),
            (0x4380B0, 0x438429, "05832785b9636ae5ec0d8a8c42d6aa2bef88e6e3ccc243a8b3ade48583a20670"),
            (0x43842C, 0x438459, "3878d91ad840b2fecbd86ca3ab502ff1971a58b8a14b7107ff7b95697643cd52"),
        ):
            with self.subTest(address=hex(start)):
                self.assertEqual(sha256(self.read(start, end - start)).hexdigest(), digest)

    def test_source_dispatch_defaults_to_uninitialized_scratch(self):
        self.assertEqual(
            struct.unpack("<5I", self.read(0x43842C, 20)),
            (0x438110, 0x438191, 0x4381FE, 0x43821C, 0x43826A),
        )
        cases = self.read(0x438440, 25)
        self.assertEqual(
            {depth: cases[depth - 8] for depth in range(8, 33) if cases[depth - 8] != 4},
            {8: 0, 16: 1, 24: 2, 32: 3},
        )
        self.pin(0x438110, "8b6d2e85ed7505bd000100008b4c24648b44241485c08b71048d54ae36")
        self.pin(0x4381FE, "8b4c24648b41048b4c24248bd18d7036c1e902f3a58bca83e103f3a4")

    def test_allocation_source_depth_and_reentrant_header_reads(self):
        self.pin(0x437D57, "8b75128b5d16e81e9c00008b4d128b4516")
        self.pin(0x437D6E, "668b551c8d8f1c010000525356")
        self.pin(0x4380B0, "8b7424106a008d4c24388d0476c1e0039983e20703c2c1f8038d580383e3fc8bc30faf442418508944242ce8409a0000")
        self.pin(0x43826A, "8b6c24188b442438894424648bf08b55088d4d08ff5204")
        self.pin(0x438294, "8b8524010000eb58")

    def test_555_expansion_and_dword_overread_before_555_output(self):
        self.pin(0x4381B9, "668b0e83c6028ac1c0e00388028bc1c1f8024224f8c1f90788024280e1f8880a")
        self.pin(0x4383B1, "8b0283c10225ffffff0083c2038bd88be8c1fb06c1fd0381e3e003000083e51fc1f80903dd25007c000003d84e668959fe")
        self.pin(0x438342, "8a1188108a5101404188108a5101404188104041c60000")

    def test_live_display_dispatch_has_no8_bit_writer_or_format_reallocation(self):
        instructions = list(Cs(CS_ARCH_X86, CS_MODE_32).disasm(self.read(0x4380B0, 0x379), 0x4380B0))
        by_address = {i.address: (i.mnemonic, i.op_str) for i in instructions}
        self.assertEqual(by_address[0x438308], ("call", "0x4783f0"))
        self.assertEqual(by_address[0x43830D], ("mov", "eax, dword ptr [eax + 0x298]"))
        self.assertEqual(by_address[0x438313], ("cmp", "eax, 0x10"))
        self.assertEqual(by_address[0x438318], ("cmp", "eax, 0x18"))
        self.assertEqual(by_address[0x43831D], ("cmp", "eax, 0x20"))
        self.assertEqual(by_address[0x438320], ("jne", "0x438403"))
        calls = [(i.address, i.op_str) for i in instructions if i.mnemonic == "call"]
        self.assertEqual(calls, [
            (0x4380DB, "0x441b20"),
            (0x4380E8, "0x4426b0"),
            (0x43827E, "dword ptr [edx + 4]"),
            (0x438308, "0x4783f0"),
            (0x43840F, "0x441a60"),
        ])
        self.pin(0x438403, "8d4c2434c744245cffffffffe84c960000")


if __name__ == "__main__":
    unittest.main()
