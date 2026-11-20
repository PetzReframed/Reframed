"""Read-only complete original Add Ball and Add Ball Override consumer evidence."""

from hashlib import sha256
import os
from pathlib import Path
import unittest

from capstone import Cs, CS_ARCH_X86, CS_MODE_32
import pefile

from server.petz.assets import PeFile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original evidence")
class NativeLnzAddBallSectionEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        data = (Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe").read_bytes()
        if sha256(data).hexdigest() != "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab":
            raise AssertionError("Added-ball sections require the verified original executable")
        cls.pe = pefile.PE(data=data)
        cls.decoder = Cs(CS_ARCH_X86, CS_MODE_32)

    @classmethod
    def tearDownClass(cls):
        cls.pe.close()

    def read(self, address, size):
        return self.pe.get_data(address - 0x400000, size)

    def body(self, first, last):
        return list(self.decoder.disasm(self.read(first, last - first), first))

    def test_complete_consumer_bodies_and_actual_selection_boundaries(self):
        for address, size, digest in (
            (0x470A5F, 0x35D, "7a1c07985024a51689285593f5b22b46abae710e2f9e7c396505256f4a1cbd52"),
            (0x47197C, 0x194, "54c0f698f11bef1d766a9ac018558049abbe35d46ea930fc624d11cc3f649ead"),
            (0x42AEA0, 0x3D, "dc0adc6401223ec2d19f46d312ef2cf67d1580c5406dee64f4c4c9c3fc0ddd26"),
            (0x433050, 0x2D, "d7b9582aac287b049447cc1a225c4370ae5b0cef36b3c63bf14b03816cd11117"),
        ):
            self.assertEqual(sha256(self.read(address, size)).hexdigest(), digest)
        selection = self.body(0x471968, 0x47197C)
        self.assertEqual([(i.address, i.mnemonic, i.op_str) for i in selection], [
            (0x471968, "push", "0x64102c"), (0x47196D, "mov", "ecx, ebx"),
            (0x47196F, "call", "0x432fa0"), (0x471974, "test", "al, al"),
            (0x471976, "je", "0x471b10"),
        ])
        self.assertEqual(self.pe.get_string_at_rva(0x64102C - 0x400000), b"[Add Ball Override]")
        self.assertEqual(self.pe.get_string_at_rva(0x640EF4 - 0x400000), b"[Add Ball]")
        # 471978 lies inside that six-byte JE, not at an instruction boundary.
        self.assertEqual(selection[-1].size, 6)

    def test_int_import_and_complete_stream_call_order_without_rng(self):
        imports = {item.address: (library.dll, item.name)
                   for library in self.pe.DIRECTORY_ENTRY_IMPORT for item in library.imports}
        self.assertEqual(imports[0x5A728C], (b"MSVCIRT.dll", b"??5istream@@QAEAAV0@AAH@Z"))
        self.assertEqual(imports[0x5A7298], (b"MSVCIRT.dll", b"?ws@@YAAAVistream@@AAV1@@Z"))
        self.assertEqual(imports[0x5A72A0], (b"MSVCIRT.dll", b"??5istream@@QAEAAV0@AAD@Z"))
        self.assertEqual(imports[0x5A7288], (b"MSVCIRT.dll", b"?putback@istream@@QAEAAV1@D@Z"))
        assignments = [(i.address, i.mnemonic, i.op_str) for i in self.body(0x470A51, 0x471B10)
                       if i.mnemonic in ("mov", "lea", "pop", "xor") and i.op_str.startswith("esi")]
        self.assertEqual(assignments, [(0x470A51, "mov", "esi, dword ptr [0x5a728c]")])
        add = self.body(0x470A5F, 0x470DBC)
        self.assertEqual([i.op_str for i in add if i.mnemonic == "call"], [
            "0x433050", "dword ptr [0x5a7290]", "dword ptr [0x5a7294]",
            *[value for _ in range(13) for value in ("esi", "0x42aea0")],
            "dword ptr [0x5a7298]", "esi", "0x42aea0",
            "dword ptr [0x5a7298]", "esi", "0x42aea0",
            "dword ptr [0x5a72b0]", "dword ptr [0x5a72cc]", "0x433050",
        ])
        override = self.body(0x47197C, 0x471B10)
        self.assertEqual([i.op_str for i in override if i.mnemonic == "call"], [
            "0x433050", "dword ptr [0x5a7290]", "dword ptr [0x5a7294]",
            "esi", "dword ptr [0x5a72f0]", "dword ptr [0x5a72a0]", "dword ptr [0x5a7288]",
            "esi", "0x42aea0",
            "esi", "dword ptr [0x5a72f0]", "dword ptr [0x5a72a0]", "dword ptr [0x5a7288]",
            "esi", "dword ptr [0x5a72f0]", "dword ptr [0x5a72a0]", "dword ptr [0x5a7288]",
            "dword ptr [0x5a72b0]", "dword ptr [0x5a72cc]", "0x433050",
        ])

    def test_add_ball_default_order_stride_and_discarded_seventh_column(self):
        body = self.body(0x470A5F, 0x470DBC)
        at = {i.address: (i.mnemonic, i.op_str) for i in body}
        self.assertEqual([(i.mnemonic, i.op_str) for i in body[:7]], [
            ("xor", "eax, eax"), ("mov", "ecx, ebx"),
            ("mov", "byte ptr [ebp + 0x15108], 0"), ("mov", "dword ptr [ebp + 0xc], eax"),
            ("mov", "dword ptr [ebp + 0x10], eax"), ("mov", "dword ptr [ebp + 0x1510c], eax"),
            ("call", "0x433050"),
        ])
        for address, expected in {
            0x470ADB: ("lea", "edx, [eax*8]"),
            0x470AE2: ("sub", "edx, eax"),
            0x470AE6: ("lea", "edi, [ebp + edx*8 + 0x15110]"),
            0x470AEE: ("lea", "ebx, [edi + 4]"),
            0x470BB8: ("lea", "edx, [esp + 0x28]"),
            0x470BBC: ("push", "edx"),
            0x470BBD: ("call", "esi"),
            0x470BD0: ("lea", "eax, [edi + 0x18]"),
        }.items():
            self.assertEqual(at[address], expected)
        initial = self.body(0x470AF1, 0x470B35)
        self.assertEqual([i.op_str for i in initial], [
            "dword ptr [edi], 0xffffffff", "dword ptr [ebx + 8], eax",
            "dword ptr [ebx + 4], eax", "dword ptr [ebx], eax",
            "dword ptr [edi + 0x10], 0xf8", "dword ptr [edi + 0x14], 0xffffffff",
            "dword ptr [edi + 0x18], eax", "dword ptr [edi + 0x1c], 0xffffffff",
            "dword ptr [edi + 0x20], 0xffffffff", "dword ptr [edi + 0x24], eax",
            "dword ptr [edi + 0x28], eax", "dword ptr [edi + 0x2c], eax",
            "dword ptr [edi + 0x30], 0xffffffff", "dword ptr [edi + 0x34], 0xffffffff",
        ])

    def test_optional_eof_flags_colors_parent_flattening_and_final_count_publication(self):
        at = {i.address: (i.mnemonic, i.op_str) for i in self.body(0x470C4F, 0x470DBC)}
        for address, expected in {
            0x470C64: ("test", "byte ptr [esp + edx + 0x48], 1"),
            0x470C69: ("jne", "0x470c7e"),
            0x470C93: ("test", "byte ptr [esp + edx + 0x48], 1"),
            0x470C98: ("jne", "0x470cbb"),
            0x470CB2: ("jl", "0x470cbb"),
            0x470CB4: ("mov", "byte ptr [ebp + 0x15108], 1"),
            0x470D2D: ("mov", "ecx, dword ptr [ebp + 8]"),
            0x470D32: ("jl", "0x470d74"),
            0x470D34: ("sub", "eax, ecx"),
            0x470D3F: ("mov", "edx, dword ptr [ebp + ecx*8 + 0x15110]"),
            0x470D4A: ("mov", "dword ptr [edi], edx"),
            0x470D57: ("add", "edx, ecx"),
            0x470D64: ("add", "edi, edx"),
            0x470D6F: ("add", "ecx, eax"),
            0x470D83: ("mov", "dword ptr [ebp + 0xc], ecx"),
            0x470DB0: ("jne", "0x470a85"),
            0x470DB6: ("mov", "edx, dword ptr [ebp + 0xc]"),
            0x470DB9: ("mov", "dword ptr [ebp + 0x10], edx"),
        }.items():
            self.assertEqual(at[address], expected)
        aliases = self.body(0x470CBB, 0x470D2B)
        self.assertEqual([i.op_str for i in aliases if i.mnemonic == "mov" and i.op_str.startswith("dword")], [
            f"dword ptr [edi + {offset}], {value}" for offset in ("0x10", "0x14")
            for value in ("0xf4", "0xf5", "0xf8", "7")
        ])

    def test_override_mutates_index_scratch_and_only_xyz_without_count_or_color_gates(self):
        body = self.body(0x47197C, 0x471B10)
        at = {i.address: (i.mnemonic, i.op_str) for i in body}
        for address, expected in {
            0x4719D1: ("lea", "edx, [esp + 0x10]"),
            0x471A21: ("mov", "eax, dword ptr [esp + 0x10]"),
            0x471A25: ("mov", "ecx, dword ptr [ebp + 8]"),
            0x471A28: ("sub", "eax, ecx"),
            0x471A2A: ("mov", "dword ptr [esp + 0x10], eax"),
            0x471A2E: ("lea", "ecx, [eax*8]"),
            0x471A35: ("sub", "ecx, eax"),
            0x471A37: ("lea", "ebx, [ebp + ecx*8 + 0x15114]"),
            0x471A50: ("lea", "edx, [ebx + 4]"),
            0x471A92: ("add", "ebx, 8"),
            0x471B0A: ("jne", "0x47198d"),
        }.items():
            self.assertEqual(at[address], expected)
        self.assertEqual([i.op_str for i in body if i.mnemonic == "cmp"], ["al, 0x2c"] * 3)
        self.assertFalse(any(i.mnemonic == "mov" and i.op_str.startswith("dword ptr [ebp") for i in body))

    def test_original_alley_cat_row_fixture_has_verified_resource_identity(self):
        pe = PeFile(Path(os.environ["PETZ_GAME_DIR"]) / "Resource" / "Catz" / "Alley Cat.cat")
        self.assertEqual(sha256(pe.data).hexdigest(),
                         "b44016b5e06bae60d5df2c3b3b5ba4181df44d8f102f2ca3a529bc5292f809d7")
        matches = [r for r in pe.resources if (r.kind, r.name, r.language) == ("LNZ", "AC", "1033")]
        self.assertEqual(len(matches), 1)
        resource = matches[0]
        self.assertEqual((resource.offset, resource.size), (48368, 16956))
        data = pe.data[resource.offset:resource.offset + resource.size]
        self.assertEqual(sha256(data).hexdigest(),
                         "119bb136506406652cd79715f8ac4d70ffbb11133dd6952d374421e476567f6b")
        start = data.index(b"[Add Ball]") + 10
        rows = [line.split(b";")[0].strip() for line in data[start:data.index(b"[", start)].splitlines()]
        rows = [row for row in rows if row]
        self.assertEqual(len(rows), 27)
        self.assertEqual(rows[0].replace(b",", b" ").split(),
                         [b"2", b"3", b"-12", b"-258", b"55", b"0", b"0", b"0", b"-1", b"-1", b"50", b"0", b"1", b"-1"])


if __name__ == "__main__":
    unittest.main()
