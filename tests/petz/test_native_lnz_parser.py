"""Read-only executable evidence for parser433450 and its reached helpers."""

from hashlib import sha256
import os
from pathlib import Path
import unittest

from capstone import Cs, CS_ARCH_X86, CS_MODE_32
import pefile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original evidence")
class NativeLnzParserEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        data = (Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe").read_bytes()
        if sha256(data).hexdigest() != (
            "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab"
        ):
            raise AssertionError("LnZ parser requires the verified original executable")
        cls.pe = pefile.PE(data=data)

    def read(self, address, count):
        return self.pe.get_data(address - 0x400000, count)

    def instructions(self, address, count):
        return list(Cs(CS_ARCH_X86, CS_MODE_32).disasm(self.read(address, count), address))

    def test_parser_comment_and_append_complete_bodies(self):
        for address, size, digest in (
            (0x433450, 1137, "d35642dc5a322a86274c5587b4cad8d8563e1dac6cfb9bbe60706d49a9781402"),
            (0x4338D0, 310, "9dcd1516270e9851326f31ca948afed55f5ace88a808efb913b79d4e31fce242"),
            (0x433A10, 168, "924ccb78b9d0cd09046f9da2f4d5b433cf51b440bb6f8d461a11bb8fb1921596"),
            (0x434070, 140, "ff2b3e12d337517c00a7f10e8a3c13d899cc3b0f4b9c444ce251738be8f51a61"),
            (0x434100, 131, "4576495b6a024fe1d76d854878b20eb67fc16c1f72cd3a4a2c0d003f52756b69"),
            (0x434190, 333, "a319b4b7cc4802088b3c3d43f7fd41f05c9e2a42a7be92ef24f90ec6ea4e37c0"),
            (0x4342E0, 149, "1a7495138c6e5e22da9cefdd147766e4de9a7f42a7ddbdea1998fe1a7f2fd4be"),
            (0x481F90, 17, "4210be50542a465e077636554709b37a123ee63ab35e682091aa0b4270354d4c"),
            (0x4EFA00, 86, "9ff2b825a8bbdc93eccca15c4832166a680fe9e3730a312a362feacb1429a75c"),
        ):
            with self.subTest(address=hex(address)):
                self.assertEqual(sha256(self.read(address, size)).hexdigest(), digest)
                self.assertTrue(any(i.mnemonic == "ret" for i in self.instructions(address, size)))

    def test_entry_seed_and_random_vector_reset_precede_mutable_line_walk(self):
        ops = {i.address: (i.mnemonic, i.op_str) for i in self.instructions(0x433450, 1137)}
        self.assertEqual(ops[0x433464], ("call", "dword ptr [0x5a73d4]"))
        self.assertEqual(ops[0x433475], ("mov", "dword ptr [esi + 4], eax"))
        self.assertEqual(ops[0x433478], ("mov", "dword ptr [edi + 0x194], eax"))
        self.assertEqual(ops[0x4334E6], ("mov", "byte ptr [eax], 0"))
        self.assertEqual(ops[0x433551], ("mov", "byte ptr [eax + 1], 0"))
        self.assertEqual(ops[0x43364B], ("jne", "0x433496"))

    def test_directives_reuse_rng_tables_and_execute_before_duplicate_row_skip(self):
        ops = {i.address: (i.mnemonic, i.op_str) for i in self.instructions(0x433450, 1137)}
        self.assertEqual(ops[0x43369E], ("mov", "dword ptr [esp + 0x1c], eax"))
        self.assertEqual(ops[0x4336A2], ("mov", "dword ptr [esp + 0x24], eax"))
        self.assertEqual(ops[0x4336DA], ("jg", "0x433817"))
        self.assertEqual(ops[0x43371E], ("sar", "edi, 2"))
        self.assertEqual(ops[0x43377E], ("mov", "eax, dword ptr [ecx + eax*4 + 0x108]"))
        self.assertEqual(ops[0x433807], ("mov", "dword ptr [ecx + 0x194], edx"))
        self.assertEqual(ops[0x433855], ("jne", "0x433496"))
        self.assertEqual(
            [(i.address, i.op_str) for i in self.instructions(0x433450, 1137) if i.mnemonic == "idiv"],
            [(0x433758, "dword ptr [esp + 0x20]"), (0x433786, "dword ptr [esp + 0x20]"),
             (0x43380E, "dword ptr [esp + 0x20]")],
        )

    def test_include_returns_first_raw_borrowed_pointer_without_comment_helper(self):
        name = b"[Default Linez File]\0"
        self.assertEqual(self.read(0x63E13C, len(name)), name)
        self.assertEqual(
            self.read(0x43383A, 21).hex(),
            "8b44241885c00f8550fcffff896c2418e947fcffff",
        )
        ops = {i.address: (i.mnemonic, i.op_str) for i in self.instructions(0x433450, 1137)}
        self.assertEqual(ops[0x433864], ("call", "0x433a10"))
        self.assertEqual(ops[0x4338B7], ("mov", "eax, dword ptr [esp + 8]"))
        self.assertEqual(self.read(0x658824, 1), b"\0")

    def test_433a10_is_comment_cleanup_not_a_generic_expression_evaluator(self):
        instructions = self.instructions(0x433A10, 168)
        calls = [(i.address, i.op_str) for i in instructions if i.mnemonic == "call"]
        self.assertEqual(calls, [(0x433A21, "edi"), (0x433A41, "edi"),
                                 (0x433A65, "edi"), (0x433A8A, "edi")])
        self.assertEqual(self.read(0x433A1E, 2), b"\x6a\x2f")
        self.assertEqual(self.read(0x433A62, 2), b"\x6a\x3b")
        self.assertEqual(self.read(0x433A78, 3), b"\xc6\x06\x00")
        warning = b"#### WARNING: line in lnz file not inside section: %s\0"
        self.assertEqual(self.read(0x63E104, len(warning)), warning)

    def test_exact_crt_imports_and_row_allocation_size(self):
        imports = {item.address: item.name for lib in self.pe.DIRECTORY_ENTRY_IMPORT for item in lib.imports}
        for address, name in {
            0x5A73D4: b"srand", 0x5A73A8: b"rand", 0x5A73D0: b"isspace",
            0x5A73CC: b"isdigit", 0x5A73C8: b"atoi", 0x5A7374: b"tolower",
            0x5A7364: b"strchr", 0x5A73C4: b"bsearch",
        }.items():
            self.assertEqual(imports[address], name)
        self.assertEqual(self.read(0x4338FB, 2), b"\x6a\x10")
        self.assertEqual(self.read(0x434332, 2), b"\x6a\x10")


if __name__ == "__main__":
    unittest.main()
