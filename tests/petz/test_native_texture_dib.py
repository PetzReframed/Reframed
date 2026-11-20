"""Read-only evidence for direct439c30 and its reached pixel operations."""

from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

from capstone import Cs, CS_ARCH_X86, CS_MODE_32

from server.petz.assets import PeFile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for native evidence")
class NativeTextureDibTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pe = PeFile(Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe")
        if sha256(cls.pe.data).hexdigest() != (
            "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab"
        ):
            raise AssertionError("DIB evidence requires the verified executable")

    def read(self, address, count):
        offset = self.pe.rva_offset(address - 0x400000, count)
        return self.pe.data[offset:offset + count]

    def test_complete_routines(self):
        for start, end, digest in (
            (0x439C30, 0x439DB3, "845ab4736d4d959d2624de2f41607b564d72f7feae53c7b1dd0a44f5141f8122"),
            (0x439730, 0x4399C8, "064d25a2e1a218601d1c3e30405c231f5b90d46db5ef3bea2c14e253ad474f8a"),
            (0x439A00, 0x439BF8, "04f41f19c095c28f87a8e422bfc58704e3eaae59eb76d14017d1c81c7805273e"),
            (0x439DE0, 0x439E8B, "62a90f5da6fb4628f2176fac7df4d05d20825856ea4109c373f4bfcefe9156ed"),
            (0x460070, 0x4600C9, "6cf5b3c8eabe93f5a31e0d774af19ad40459036d374f0f73b0862f71183fe75e"),
        ):
            with self.subTest(start=hex(start)):
                self.assertEqual(sha256(self.read(start, end - start)).hexdigest(), digest)

    def test_loader_call_graph_and_ignored_conversion_results(self):
        instructions = list(Cs(CS_ARCH_X86, CS_MODE_32).disasm(self.read(0x439C30, 0x183), 0x439C30))
        self.assertEqual([(i.address, i.op_str) for i in instructions if i.mnemonic == "call"], [
            (0x439C57, "0x463fe0"),
            (0x439CBE, "0x463ff0"),
            (0x439CE4, "0x460070"),
            (0x439D7B, "0x439a00"),
            (0x439D89, "0x439730"),
            (0x439DA0, "0x439de0"),
        ])
        self.assertEqual(self.read(0x439D80, 2), bytes.fromhex("eb0c"))
        self.assertEqual(self.read(0x439D8E, 4), bytes.fromhex("8a442420"))
        self.assertEqual(self.read(0x439DA5, 6), bytes.fromhex("b0015f884520"))

    def test_loader_exact_products_fixed_offsets_and_uninitialized_default_source(self):
        for site, encoding in (
            (0x439C9D, "0faf45048bd8c1eb038bcb83e1037409ba040000002bd103da0faf4500c1e80350e82da3020089450c"),
            (0x439CE3, "56e88763020025ffff000083c4048d74383683c736897c2414eb118d7736c7442414d82c6600eb04"),
            (0x439D0B, "8b74242c"),
            (0x439D3E, "f3a5"),
            (0x439D45, "f3a4"),
            (0x439D94, "740f8a44242484c075078bcde83b000000"),
        ):
            expected = bytes.fromhex(encoding)
            self.assertEqual(self.read(site, len(expected)), expected)

    def test_switch_tables_have_only_8_16_24_32_cases(self):
        for pointers, table, targets, expected in (
            (0x439DB4, 0x439DC0, (0x439CE3, 0x439CFE, 0x439D0B), [0] + [2] * 7 + [1] + [2] * 7 + [1] + [2] * 7 + [1]),
            (0x4399C8, 0x4399DC, (0x4397BC, 0x439854, 0x4398C6, 0x439986, 0x4399A2), [0] + [4] * 7 + [1] + [4] * 7 + [2] + [4] * 7 + [3]),
            (0x439BF8, 0x439C0C, (0x439A78, 0x439B00, 0x439B6A, 0x439B86, 0x439BD2), [0] + [4] * 7 + [1] + [4] * 7 + [2] + [4] * 7 + [3]),
        ):
            self.assertEqual(struct.unpack(f"<{len(targets)}I", self.read(pointers, len(targets) * 4)), targets)
            self.assertEqual(list(self.read(table, 25)), expected)

    def test_transparency_and_fast_path_bytes(self):
        for site, encoding in (
            (0x439810, "8a0a80e9fdf6d91ac981e1ff000000"),
            (0x4398CE, "8b80f4030000"),
            (0x43974F, "b0015f8845215e5d5b83c420c20400"),
            (0x439A80, "5f5e5d32c05b83c410c20400"),
        ):
            expected = bytes.fromhex(encoding)
            self.assertEqual(self.read(site, len(expected)), expected)


if __name__ == "__main__":
    unittest.main()
