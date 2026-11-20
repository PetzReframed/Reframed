"""Read-only complete-body evidence for Ballz Info and Color Info Override."""
from hashlib import sha256
import os
from pathlib import Path
import unittest

from capstone import Cs, CS_ARCH_X86, CS_MODE_32
import pefile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original evidence")
class NativeLnzBallInfoEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        data = (Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe").read_bytes()
        if sha256(data).hexdigest() != "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab":
            raise AssertionError("Ball info requires the verified original executable")
        cls.pe = pefile.PE(data=data)
        cls.decoder = Cs(CS_ARCH_X86, CS_MODE_32)

    @classmethod
    def tearDownClass(cls):
        cls.pe.close()

    def body(self, start, end):
        return list(self.decoder.disasm(self.pe.get_data(start - 0x400000, end - start), start))

    def test_complete_selected_bodies_and_default_helpers(self):
        for start, end, digest in (
            (0x4713AD, 0x47160E, "f103ab1d1a1120754464e765663cd470941e758965b948e020f2d63f983d070d"),
            (0x47162F, 0x4718FE, "73b1675edaf333d917e7eea3cf265bc1bca1ca3116ffebb7a76bcc32a60d4cd9"),
            (0x49F220, 0x49F248, "e05fe99679e52adbed26a486997a389c82cff1ee10e45e5147f66cd78bd8cf72"),
            (0x474C40, 0x474C5E, "6b6e9f5b10769a8bb3977e6a0f5af202bcdc7cbaa22caa6453917dc332d41d23"),
            (0x42AEA0, 0x42AEDD, "dc0adc6401223ec2d19f46d312ef2cf67d1580c5406dee64f4c4c9c3fc0ddd26"),
        ):
            with self.subTest(start=hex(start)):
                self.assertEqual(sha256(self.pe.get_data(start - 0x400000, end - start)).hexdigest(), digest)

    def test_ball_info_default_write_order_and_pre_row_group_post_row_texture_passes(self):
        body = self.body(0x4713AD, 0x47160E)
        at = {i.address: (i.mnemonic, i.op_str) for i in body}
        for address, instruction in {
            0x4713AD: ("lea", "eax, [ebp + 0xe7d4]"),
            0x4713B3: ("mov", "ecx, 0x200"),
            0x4713B8: ("mov", "edi, 0xf8"),
            0x4713BD: ("mov", "edx, 2"),
            0x4713C2: ("mov", "dword ptr [eax - 0x1000], edi"),
            0x4713C8: ("mov", "dword ptr [eax], 0xf4"),
            0x4713CE: ("mov", "dword ptr [eax + 0x800], edx"),
            0x4713ED: ("call", "0x49f220"),
            0x4713F6: ("mov", "dword ptr [esp + 0x14], 0xffffffff"),
            0x471405: ("call", "0x474c40"),
            0x47140C: ("call", "0x472970"),
            0x471417: ("mov", "dword ptr [esp + 0x10], 0"),
            0x47141F: ("call", "0x433050"),
            0x471609: ("call", "0x46e5e0"),
        }.items():
            self.assertEqual(at[address], instruction)

    def test_all_eight_columns_use_int_not_long_and_third_has_no_destination(self):
        imports = {item.address: (library.dll, item.name)
                   for library in self.pe.DIRECTORY_ENTRY_IMPORT for item in library.imports}
        self.assertEqual(imports[0x5A728C], (b"MSVCIRT.dll", b"??5istream@@QAEAAV0@AAH@Z"))
        preceding = self.body(0x470570, 0x47160E)
        assignments = [(i.address, i.mnemonic, i.op_str) for i in preceding
                       if i.address >= 0x470A51 and i.mnemonic in ("mov", "lea", "pop", "xor")
                       and i.op_str.startswith("esi")]
        self.assertEqual(assignments, [(0x470A51, "mov", "esi, dword ptr [0x5a728c]")])
        body = self.body(0x471471, 0x471543)
        self.assertEqual([i.address for i in body if i.mnemonic == "call" and i.op_str == "esi"],
                         [0x471488, 0x4714A3, 0x4714B7, 0x4714D2, 0x4714ED, 0x471508, 0x471523, 0x471541])
        self.assertEqual([i.op_str for i in body if i.mnemonic == "lea" and "ebp" in i.op_str], [
            "edx, [ebp + ecx*4 + 0xd7d4]", "ecx, [ebp + eax*4 + 0xe7d4]",
            "ecx, [ebp + eax*4 + 0x1ca70]", "eax, [ebp + edx*4 + 0xefd4]",
            "edx, [ebp + ecx*4 + 0x1d270]", "ecx, [ebp + eax*4 + 0xf7d4]",
            "eax, [ebp + edx*4 + 0x8dc]",
        ])

    def test_override_sentinels_added_offsets_and_signed_optional_gates(self):
        at = {i.address: (i.mnemonic, i.op_str) for i in self.body(0x47162F, 0x4718FE)}
        for address, instruction in {
            0x47162F: ("mov", "eax, 0x80000000"),
            0x471636: ("mov", "dword ptr [esp + 0x20], eax"),
            0x47163A: ("mov", "dword ptr [esp + 0x14], eax"),
            0x471823: ("mov", "ecx, dword ptr [ebp + 8]"),
            0x47182C: ("jge", "0x471866"),
            0x47183D: ("cmp", "eax, -1"),
            0x471851: ("cmp", "ecx, -1"),
            0x47186A: ("sub", "eax, ecx"),
            0x47186C: ("mov", "dword ptr [esp + 0x10], eax"),
            0x471879: ("mov", "dword ptr [ebp + ecx*8 + 0x15120], edx"),
            0x471896: ("mov", "dword ptr [ebp + edx*8 + 0x1512c], ecx"),
            0x4718B3: ("mov", "dword ptr [ebp + edx*8 + 0x15140], ecx"),
            0x4718D9: ("mov", "eax, 0x80000000"),
            0x4718E0: ("mov", "dword ptr [esp + 0x20], eax"),
            0x4718E4: ("mov", "dword ptr [esp + 0x14], eax"),
            0x4718F9: ("call", "0x46e5e0"),
        }.items():
            self.assertEqual(at[address], instruction)

    def test_color_mapping_is_identical_for_both_ball_columns_but_only_override_fill(self):
        for start, end in ((0x471543, 0x471583), (0x471583, 0x4715C3), (0x471720, 0x47175F)):
            body = self.body(start, end)
            values = [int(i.op_str.rsplit(", ", 1)[1], 0) for i in body
                      if i.mnemonic == "mov" and i.op_str.startswith("dword ptr")]
            self.assertEqual(values, [244, 245, 248, 7])


if __name__ == "__main__":
    unittest.main()
