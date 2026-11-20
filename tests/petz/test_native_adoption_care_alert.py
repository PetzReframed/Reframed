"""Original evidence for the Petz Care Alert (dialog 177, procedure 40f1f0).

40fef0 shows it before naming when more than two pets are adopted. The
procedure lays out the adopted names (40ee80), closes whole empty rows of
portraits (40f060), formats the count and paints each pet's picture."""
from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

from capstone import Cs, CS_ARCH_X86, CS_MODE_32
import pefile
from server.petz.assets import PeFile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original evidence")
class NativeAdoptionCareAlertTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.path = Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe"
        cls.pe = PeFile(cls.path)
        if sha256(cls.pe.data).hexdigest() != "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab":
            raise AssertionError("Care Alert evidence requires the verified original")

    def read(self, start, end):
        offset = self.pe.rva_offset(start - 0x400000, end - start)
        return self.pe.data[offset:offset + end - start]

    def body(self, start, end):
        return {row.address: (row.mnemonic, row.op_str)
                for row in Cs(CS_ARCH_X86, CS_MODE_32).disasm(self.read(start, end), start)}

    def check(self, body, expected):
        for address, instruction in expected:
            with self.subTest(address=hex(address)):
                self.assertEqual(body[address], instruction)

    def test_complete_bodies_imports_and_helpers(self):
        for start, end, digest in (
            (0x40F1F0, 0x40F4B3, "692c002bdfa03e3794d0b18c39459477f18ed494adecd2eeda90d28e38b925d6"),
            (0x40EE80, 0x40F05F, "17c370aa9251de8de6c065ff6e5726728b76488a33442937add8e08c29272caa"),
            (0x40F060, 0x40F1E7, "1cd2f5e6c739759278ea9769e90692ac8e95733d02e66211d4e99ec122493e54"),
        ):
            with self.subTest(start=hex(start)):
                self.assertEqual(sha256(self.read(start, end)).hexdigest(), digest)
        imports = {i.address: i.name for d in pefile.PE(self.path).DIRECTORY_ENTRY_IMPORT for i in d.imports}
        for address, name in ((0x5A752C, b"BeginPaint"), (0x5A7530, b"EndPaint"), (0x5A7490, b"GetDlgItemTextA"),
                              (0x5A75E0, b"GetDlgItem"), (0x5A75E4, b"ShowWindow"), (0x5A7324, b"sprintf"),
                              (0x5A75D4, b"SetDlgItemTextA"), (0x5A75BC, b"GetWindowRect"), (0x5A7080, b"GetTextExtentPoint32A"),
                              (0x5A7604, b"MapDialogRect"), (0x5A75C0, b"ScreenToClient"), (0x5A75DC, b"SetWindowPos"),
                              (0x5A75B4, b"DialogBoxParamA")):
            self.assertEqual(imports[address], name)
        self.assertEqual(self.read(0x46D940, 0x46D943), bytes.fromhex("8b01c3"))  # XDib::GetBitmap
        self.check(self.body(0x41A0A0, 0x41A0B6), ((0x41A0AA, ("cmp", "eax, esi")), (0x41A0B0, ("je", "0x41a387"))))
        for address, text in ((0x63B820, b"MM...\0"), (0x63B81C, b"MM\0"), (0x63B818, b"...\0"), (0x63A7A0, b"%d\0")):
            self.assertEqual(self.read(address, address + len(text)), text)

    def test_shown_after_two_adoptions_through_dialog_177(self):
        self.check(self.body(0x40FF7F, 0x40FFCE), (
            (0x40FF7F, ("mov", "eax, dword ptr [0x66aa04]")), (0x40FF84, ("cmp", "eax, 2")),
            (0x40FF87, ("jle", "0x410000")), (0x40FFA4, ("push", "0x40f1f0")),
            (0x40FFB7, ("push", "0xb1")), (0x40FFC8, ("call", "dword ptr [0x5a75b4]")),
        ))

    def test_message_dispatch_and_commands(self):
        self.check(self.body(0x40F1F0, 0x40F340), (
            (0x40F1FA, ("cmp", "eax, 0x30")), (0x40F206, ("je", "0x40f2c2")),
            (0x40F20C, ("sub", "eax, 0xf")), (0x40F20F, ("je", "0x40f23b")),
            (0x40F211, ("dec", "eax")), (0x40F218, ("push", "0")), (0x40F222, ("call", "0x401ef0")),
            (0x40F22A, ("mov", "eax, 1")), (0x40F2CB, ("mov", "dword ptr [0x658f3c], ecx")),
            (0x40F2D1, ("xor", "eax, eax")), (0x40F2DD, ("sub", "eax, 0x110")),
            (0x40F2EE, ("and", "eax, 0xffff")), (0x40F307, ("mov", "edx, dword ptr [esp + 0x254]")),
            (0x40F30E, ("push", "0")), (0x40F32A, ("push", "1")),
        ))

    def test_initialization_limits_rows_and_texts(self):
        self.check(self.body(0x40F331, 0x40F4B3), (
            (0x40F338, ("push", "-1")), (0x40F33A, ("push", "0x13")), (0x40F33E, ("call", "dword ptr [edx + 0x2a8]")),
            (0x40F34E, ("mov", "dword ptr [0x658f8c], eax")), (0x40F349, ("mov", "edi, 9")),
            (0x40F36F, ("cmp", "ecx, 0x2ee")), (0x40F37D, ("mov", "al, byte ptr [edx + 9]")),
            (0x40F384, ("mov", "edi, 6")), (0x40F3A5, ("cmp", "ecx, 0x244")), (0x40F3AD, ("sub", "edi, 3")),
            (0x40F3C0, ("jl", "0x40f3c6")), (0x40F3D9, ("mov", "dword ptr [0x658cec], eax")),
            (0x40F3DE, ("call", "0x40ee80")), (0x40F3E8, ("push", "9")), (0x40F3EC, ("call", "0x40f060")),
            (0x40F40C, ("jle", "0x40f42f")), (0x40F413, ("push", "0x1bcd")), (0x40F420, ("mov", "ebp, 0x489")),
            (0x40F425, ("mov", "dword ptr [esp + 0x10], 0x48e")), (0x40F434, ("push", "0x488")),
            (0x40F442, ("push", "0x48b")), (0x40F448, ("mov", "ebp, 0x48a")),
            (0x40F44D, ("mov", "dword ptr [esp + 0x1c], 0x48f")), (0x40F484, ("call", "dword ptr [0x5a7324]")),
            (0x40F495, ("push", "0x488")), (0x40F49B, ("call", "dword ptr [0x5a75d4]")),
        ))

    def test_paint_draws_each_registry_picture_into_its_cell(self):
        self.check(self.body(0x40F23B, 0x40F2B1), (
            (0x40F24E, ("mov", "eax, dword ptr [0x658cec]")), (0x40F25B, ("mov", "edx, dword ptr [0x66aa10]")),
            (0x40F261, ("mov", "eax, dword ptr [edi + edx + 0xc]")), (0x40F265, ("mov", "ecx, dword ptr [eax + 0x1404]")),
            (0x40F26D, ("je", "0x40f298")), (0x40F275, ("call", "0x46d940")),
            (0x40F284, ("lea", "ecx, [esi + 0x474]")), (0x40F290, ("call", "0x41a0a0")),
            (0x40F29E, ("add", "edi, 0x10")),
        ))

    def test_names_fit_their_label_with_an_ellipsis(self):
        self.check(self.body(0x40EE80, 0x40F05F), (
            (0x40EE96, ("push", "0x47e")), (0x40EEC0, ("push", "1")),
            (0x40EEE9, ("push", "0x63b820")), (0x40EF00, ("push", "0x63b81c")),
            (0x40EF2B, ("mov", "ecx, dword ptr [0x66aa00]")), (0x40EF37, ("lea", "edi, [edx + ecx + 2]")),
            (0x40EF80, ("jle", "0x40efed")), (0x40EF92, ("dec", "esi")), (0x40EF9D, ("sub", "edi, eax")),
            (0x40EFB1, ("jle", "0x40efba")), (0x40EFBA, ("mov", "edi, 0x63b818")),
            (0x40EFFC, ("lea", "ecx, [esi + 0x47e]")), (0x40F017, ("add", "ecx, 0x430")),
        ))

    def test_whole_empty_rows_close_up(self):
        body = self.body(0x40F060, 0x40F1E7)
        self.assertEqual([int(body[a][1].split(", ")[1], 16) for a in range(0x40F071, 0x40F0B9, 8)],
                         [0x48B, 1, 2, 0x48E, 0x48F, 0x489, 0x48A, 0x48C, 0x48D])
        self.check(body, (
            (0x40F0C5, ("mov", "dword ptr [esp + 0x20], 0x43")), (0x40F0CD, ("call", "dword ptr [0x5a7604]")),
            (0x40F0DD, ("mov", "eax, 0x55555556")), (0x40F0EB, ("imul", "edx, dword ptr [esp + 0x18]")),
            (0x40F0F6, ("je", "0x40f1e1")), (0x40F147, ("push", "0x15")), (0x40F14B, ("sub", "edx, ecx")),
            (0x40F17E, ("add", "edi, 0x47e")), (0x40F184, ("lea", "ecx, [edi - 0xa]")),
            (0x40F1C6, ("push", "0x16")), (0x40F1D9, ("call", "dword ptr [0x5a75dc]")),
        ))


if __name__ == "__main__":
    unittest.main()
