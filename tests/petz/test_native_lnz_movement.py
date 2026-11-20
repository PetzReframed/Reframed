"""Read-only EXE and installed x86 CRT evidence for Move / Project Ball."""

from hashlib import sha256
import os
from pathlib import Path
import unittest

from capstone import Cs, CS_ARCH_X86, CS_MODE_32
import pefile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original evidence")
class NativeLnzMovementEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        data = (Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe").read_bytes()
        if sha256(data).hexdigest() != "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab":
            raise AssertionError("Movement evidence requires the verified original executable")
        cls.pe = pefile.PE(data=data)
        cls.decoder = Cs(CS_ARCH_X86, CS_MODE_32)

    def read(self, address, size):
        return self.pe.get_data(address - 0x400000, size)

    def body(self, start, end):
        return list(self.decoder.disasm(self.read(start, end - start), start))

    def test_complete_selected_section_bodies_and_shared_helpers(self):
        for address, size, digest in (
            (0x470F3C, 0x14F, "72721312dac553d49e7df8915ba305ae6c8c1177d2cc8136dc2e6d1d98cd9034"),
            (0x4710AC, 0x135, "8d6affae617f0a1933edef3ceda41c3beb437485d72f5b015387ed160993fa41"),
            (0x42AEA0, 0x3D, "dc0adc6401223ec2d19f46d312ef2cf67d1580c5406dee64f4c4c9c3fc0ddd26"),
            (0x433050, 0x2D, "d7b9582aac287b049447cc1a225c4370ae5b0cef36b3c63bf14b03816cd11117"),
        ):
            with self.subTest(address=hex(address)):
                self.assertEqual(sha256(self.read(address, size)).hexdigest(), digest)

    def test_move_integer_long_imports_and_no_scalar_stack_destinations(self):
        imports = {
            item.address: (library.dll, item.name)
            for library in self.pe.DIRECTORY_ENTRY_IMPORT
            for item in library.imports
        }
        self.assertEqual(imports[0x5A728C], (b"MSVCIRT.dll", b"??5istream@@QAEAAV0@AAH@Z"))
        self.assertEqual(imports[0x5A7238], (b"MSVCIRT.dll", b"??5istream@@QAEAAV0@AAJ@Z"))
        # ESI is assigned once at470a51 and not overwritten through either
        # consumer. Stack stream state is not a scalar parsing destination.
        preceding = self.body(0x470570, 0x4711E1)
        assignments = [
            (i.address, i.mnemonic, i.op_str) for i in preceding
            if i.address >= 0x470A51 and i.mnemonic in ("mov", "lea", "pop", "xor")
            and i.op_str.startswith("esi")
        ]
        self.assertEqual(assignments, [(0x470A51, "mov", "esi, dword ptr [0x5a728c]")])
        body = self.body(0x470F3C, 0x47108B)
        self.assertEqual([(i.address, i.op_str) for i in body if i.mnemonic == "call"], [
            (0x470F48, "0x433050"), (0x470F63, "dword ptr [0x5a7290]"),
            (0x470F86, "dword ptr [0x5a7294]"), (0x470FBD, "esi"),
            (0x470FC4, "0x42aea0"), (0x470FD4, "dword ptr [0x5a7238]"),
            (0x470FDF, "0x42aea0"), (0x470FEF, "dword ptr [0x5a7238]"),
            (0x470FFA, "0x42aea0"), (0x47100A, "dword ptr [0x5a7238]"),
            (0x471011, "0x42aea0"), (0x47101B, "dword ptr [0x5a7298]"),
            (0x47103A, "esi"), (0x47105F, "dword ptr [0x5a72b0]"),
            (0x471069, "dword ptr [0x5a72cc]"), (0x47107C, "0x433050"),
        ])

    def test_move_stride_optional_eof_only_default_count_then_destruction_and_no_native_cap(self):
        body = self.body(0x470F3C, 0x47108B)
        at = {i.address: (i.mnemonic, i.op_str) for i in body}
        for address, expected in {
            0x470F3E: ("mov", "dword ptr [ebp + 0x12904], 0"),
            0x470FA5: ("add", "eax, 0xeda"),
            0x470FB5: ("lea", "eax, [eax + eax*4]"),
            0x470FB8: ("lea", "ebx, [ebp + eax*4]"),
            0x470FD0: ("lea", "edi, [ebx + 4]"),
            0x470FE7: ("lea", "ecx, [edi + 4]"),
            0x471006: ("add", "edi, 8"),
            0x47102B: ("test", "byte ptr [esp + ecx + 0x48], 1"),
            0x471030: ("jne", "0x47103e"),
            0x47103E: ("mov", "edx, dword ptr [ebx]"),
            0x471040: ("mov", "dword ptr [ebx + 0x10], edx"),
            0x471055: ("mov", "dword ptr [ebp + 0x12904], ecx"),
            0x471085: ("jne", "0x470f57"),
        }.items():
            self.assertEqual(at[address], expected)
        self.assertEqual(0xEDA * 5 * 4, 0x12908)
        self.assertEqual((0x15108 - 0x12908) // 20, 512)
        self.assertFalse(any(i.mnemonic == "cmp" for i in body))

    def test_project_triplets_no_optional_defaults_and_count_precedes_destruction(self):
        body = self.body(0x4710AC, 0x4711E1)
        self.assertEqual([(i.address, i.op_str) for i in body if i.mnemonic == "call"], [
            (0x4710BF, "0x433050"), (0x4710DA, "dword ptr [0x5a7290]"),
            (0x4710FC, "dword ptr [0x5a7294]"), (0x471133, "esi"),
            (0x471138, "0x42aea0"), (0x471146, "esi"),
            (0x47114B, "0x42aea0"), (0x471159, "esi"),
            (0x471177, "dword ptr [0x5a72b0]"), (0x471181, "dword ptr [0x5a72cc]"),
            (0x471194, "0x433050"),
        ])
        at = {i.address: (i.mnemonic, i.op_str) for i in body}
        for address, expected in {
            0x4710AE: ("mov", "byte ptr [ebp + 0x1b268], 0"),
            0x4710B5: ("mov", "dword ptr [ebp + 0x1b26c], 0"),
            0x471122: ("add", "eax, 0x2434"),
            0x471127: ("lea", "ecx, [eax + eax*2]"),
            0x47112A: ("lea", "edi, [ebp + ecx*4]"),
            0x47116D: ("mov", "dword ptr [ebp + 0x1b26c], ecx"),
            0x47119D: ("jne", "0x4710ce"),
        }.items():
            self.assertEqual(at[address], expected)
        self.assertEqual(0x2434 * 3 * 4, 0x1B270)
        self.assertEqual((0x1CA70 - 0x1B270) // 12, 512)
        self.assertFalse(any(i.mnemonic == "cmp" for i in body if i.address < 0x4711A3))

    def test_project_postpass_uses_base_not_added_count_and_short_circuits_signed_comparisons(self):
        at = {i.address: (i.mnemonic, i.op_str) for i in self.body(0x4711A3, 0x4711E1)}
        for address, expected in {
            0x4711A3: ("mov", "edx, dword ptr [ebp + 0x1b26c]"),
            0x4711B1: ("jle", "0x4711e1"),
            0x4711B3: ("mov", "ecx, dword ptr [ebp + 8]"),
            0x4711B6: ("lea", "edi, [eax + eax*2 + 0x6c9c]"),
            0x4711BD: ("cmp", "dword ptr [ebp + edi*4], ecx"),
            0x4711C1: ("jge", "0x4711da"),
            0x4711C6: ("cmp", "dword ptr [ebp + edi*4 + 0x1b274], ecx"),
            0x4711CD: ("jge", "0x4711da"),
            0x4711D6: ("jl", "0x4711b6"),
            0x4711DA: ("mov", "byte ptr [ebp + 0x1b268], 1"),
        }.items():
            self.assertEqual(at[address], expected)

    def test_constructor_and_reset_do_not_initialize_movement_records(self):
        self.assertEqual(sha256(self.read(0x46D9C0, 0x1CB)).hexdigest(),
                         "e313a135887208bf212cdefdbe6c77820069127fa4d3da0d6fcd6416a699d7e6")
        self.assertEqual(sha256(self.read(0x46E930, 0x2AD)).hexdigest(),
                         "2f9728463053e10500c6307232caeec5c132a4dca6d5fdf57cca5373289c07f9")
        constructor = self.body(0x46D9C0, 0x46DB8B)
        self.assertEqual([i.op_str for i in constructor if i.mnemonic == "lea" and "[esi +" in i.op_str], [
            "ebp, [esi + 0x8bc]", "eax, [esi + 0x8dc]", "ecx, [esi + 0x30dc]",
        ])
        reset = self.body(0x46E930, 0x46EBDD)
        at = {i.address: (i.mnemonic, i.op_str) for i in reset}
        self.assertEqual(at[0x46EB62], ("mov", "dword ptr [esi + 0x12904], ebx"))
        self.assertEqual(at[0x46EB68], ("lea", "edi, [esi + 0x1ca70]"))
        self.assertEqual(at[0x46EB81], ("mov", "byte ptr [esi + 0x1b268], bl"))
        self.assertEqual(at[0x46EB87], ("mov", "dword ptr [esi + 0x1b26c], ebx"))
        self.assertFalse(any("0x12908" in i.op_str or "0x1b270" in i.op_str for i in constructor + reset))

    def test_line_reader_advances_only_nonempty_lines_and_comma_helper_tests_eof_not_failbit(self):
        at = {i.address: (i.mnemonic, i.op_str) for i in self.body(0x433050, 0x43307D)}
        self.assertEqual(at[0x43306E], ("cmp", "byte ptr [eax], 0"))
        self.assertEqual(at[0x433071], ("je", "0x433079"))
        self.assertEqual(at[0x433074], ("mov", "dword ptr [ecx + 0x14], esi"))
        at = {i.address: (i.mnemonic, i.op_str) for i in self.body(0x42AEA0, 0x42AEDD)}
        self.assertEqual(at[0x42AEB4], ("test", "byte ptr [ecx + esi + 8], 1"))
        self.assertEqual(at[0x42AECC], ("cmp", "al, 0x2c"))
        self.assertEqual(at[0x42AED3], ("call", "dword ptr [0x5a7288]"))


@unittest.skipUnless(os.name == "nt", "Installed Windows x86 CRT evidence")
class InstalledMovementCrtEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        root = Path(os.environ.get("WINDIR", r"C:\Windows")) / "SysWOW64"
        cls.images = {}
        for name, digest in (
            ("msvcirt.dll", "12a36542e49ee41867396f66a7eae0b67971e3b133d1fbd1e95747dce7765423"),
            ("msvcrt.dll", "ee42755429a48f9101d014bfb0e6b9a8c639d28eebe954db928476d38271fc63"),
        ):
            if not (root / name).is_file():
                raise unittest.SkipTest(f"Installed x86 {name} unavailable")
            data = (root / name).read_bytes()
            if sha256(data).hexdigest() != digest:
                raise unittest.SkipTest(f"Version-specific x86 {name} evidence")
            cls.images[name] = pefile.PE(data=data)
        cls.decoder = Cs(CS_ARCH_X86, CS_MODE_32)

    def test_long_shares_scanner_and_strtol_but_adds_post_store_erange_failbit(self):
        image = self.images["msvcirt.dll"]
        self.assertEqual(sha256(image.get_data(0x6C90, 0x6F)).hexdigest(),
                         "4cc48583163ee887201bd1cca315349952819fe222033acb317802e2efe42947")
        exports = {item.name: item.address for item in image.DIRECTORY_ENTRY_EXPORT.symbols}
        self.assertEqual(exports[b"??5istream@@QAEAAV0@AAJ@Z"], 0x6C90)
        self.assertEqual(exports[b"??5istream@@QAEAAV0@AAH@Z"], 0x6BC0)
        at = {i.address: (i.mnemonic, i.op_str)
              for i in self.decoder.disasm(image.get_data(0x6C90, 0x6F), 0x10006C90)}
        for address, expected in {
            0x10006CAB: ("call", "0x10006220"),
            0x10006CB2: ("je", "0x10006ced"),
            0x10006CBA: ("call", "0x10006a40"),
            0x10006CC6: ("call", "dword ptr [0x100110bc]"),
            0x10006CCF: ("mov", "dword ptr [edi], eax"),
            0x10006CD1: ("call", "dword ptr [0x100110b8]"),
            0x10006CD7: ("cmp", "dword ptr [eax], 0x22"),
            0x10006CE1: ("or", "dword ptr [ecx + esi + 8], 2"),
        }.items():
            self.assertEqual(at[address], expected)

    def test_strtol_clears_stale_errno_before_conversion_and_sets_erange_only_on_overflow(self):
        image = self.images["msvcrt.dll"]
        for rva, size, digest in (
            (0x328E0, 0x2C, "b86eec436e3d8733119854a009305d0e808fad4666fcfe1c8d01f0d15a9ad1ae"),
            (0x32639, 0x23D, "e1f3076306efa37a25c69cd02f9099b528af0bf174c91ba16069600e791d6a99"),
        ):
            self.assertEqual(sha256(image.get_data(rva, size)).hexdigest(), digest)
        exports = {item.name: item.address for item in image.DIRECTORY_ENTRY_EXPORT.symbols}
        self.assertEqual(exports[b"strtol"], 0x328E0)
        self.assertEqual(exports[b"_errno"], 0x36430)
        at = {i.address: (i.mnemonic, i.op_str)
              for i in self.decoder.disasm(image.get_data(0x32639, 0x23D), 0x10032639)}
        for address, expected in {
            0x1003268F: ("call", "0x10036430"),
            0x10032694: ("and", "dword ptr [eax], 0"),
            0x1003280B: ("cmp", "ebx, 0x80000000"),
            0x10032811: ("ja", "0x10032819"),
            0x10032817: ("jbe", "0x10032842"),
            0x1003281F: ("call", "0x10036430"),
            0x10032827: ("mov", "dword ptr [eax], 0x22"),
        }.items():
            self.assertEqual(at[address], expected)


if __name__ == "__main__":
    unittest.main()
