"""Read-only evidence for selected Whiskers, its helpers and distinct absent branch."""

from hashlib import sha256
import os
from pathlib import Path
import unittest

from capstone import Cs, CS_ARCH_X86, CS_MODE_32
import pefile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original evidence")
class NativeLnzWhiskersEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        data = (Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe").read_bytes()
        if sha256(data).hexdigest() != "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab":
            raise AssertionError("Whiskers require the verified original executable")
        cls.pe = pefile.PE(data=data)
        cls.decoder = Cs(CS_ARCH_X86, CS_MODE_32)

    def read(self, address, size):
        return self.pe.get_data(address - 0x400000, size)

    def instructions(self, address, size):
        return list(self.decoder.disasm(self.read(address, size), address))

    def test_complete_selected_body_context_and_reached_helpers(self):
        for address, size, digest in (
            (0x471B31, 0x166, "e2005f765a15ab26a2e7cc03c33c2c25d43fb69193b3718c686a115e374494bd"),
            (0x471B10, 0x1D7, "8ce79d033634d7b33868eae2a699a57a24d486d1e4d3e5b9c58cf183fe8e48dc"),
            (0x471C97, 0x50, "f52734ffcb3ef0222fdcb0962a55f0968200ddc6effa145bb55d7fdb283bdbdc"),
            (0x433050, 0x2D, "d7b9582aac287b049447cc1a225c4370ae5b0cef36b3c63bf14b03816cd11117"),
            (0x432FA0, 0xA1, "d91b06eb90116729a4942cb74f5ffa3879e337ab3e7aaac49da16c48b9e3200d"),
            (0x46EAA9, 0x35, "02a181e933da5bf0fd48f9c8244b00727fcafee6fe33b9aab0b7765ff49728fc"),
            (0x46E820, 0x4F, "fdb1f257fe67b06d8d39465917dab8a91d838f7a3a6f8238be8a158de3388627"),
        ):
            with self.subTest(address=hex(address)):
                self.assertEqual(sha256(self.read(address, size)).hexdigest(), digest)

    def test_selection_resets_both_backings_before_row_fetch_and_zeroes_counter(self):
        body = self.instructions(0x471B10, 0x52)
        at = {i.address: (i.mnemonic, i.op_str) for i in body}
        for address, expected in {
            0x471B17: ("push", "0x640e9c"),
            0x471B24: ("call", "0x432fa0"),
            0x471B2B: ("je", "0x471c97"),
            0x471B31: ("lea", "edi, [ebp + 0x10014]"),
            0x471B37: ("mov", "ecx, 0x30"),
            0x471B3C: ("xor", "eax, eax"),
            0x471B3E: ("rep stosd", "dword ptr es:[edi], eax"),
            0x471B40: ("lea", "edi, [ebp + 0x100d4]"),
            0x471B46: ("mov", "ecx, 0x600"),
            0x471B4B: ("rep stosd", "dword ptr es:[edi], eax"),
            0x471B4F: ("mov", "dword ptr [esp + 0x10], eax"),
            0x471B53: ("call", "0x433050"),
            0x471B5C: ("je", "0x471ce7"),
        }.items():
            self.assertEqual(at[address], expected)
        self.assertEqual(self.pe.get_string_at_rva(0x240E9C), b"[Whiskers]")
        self.assertEqual(0x10014 + 0x30 * 4, 0x100D4)
        self.assertEqual(0x100D4 + 0x600 * 4, 0x118D4)

    def test_direct_integer_destinations_legacy_comma_helper_and_stream_lifetime(self):
        body = self.instructions(0x471B62, 0x133)
        calls = [i.op_str for i in body if i.mnemonic == "call"]
        self.assertEqual(calls, [
            "dword ptr [0x5a7290]", "dword ptr [0x5a7294]", "esi",
            "dword ptr [0x5a72f0]", "dword ptr [0x5a72a0]", "dword ptr [0x5a7288]",
            "esi", "dword ptr [0x5a72b0]", "dword ptr [0x5a72cc]", "0x433050",
        ])
        at = {i.address: (i.mnemonic, i.op_str) for i in body}
        for address, expected in {
            0x471BB5: ("lea", "ecx, [eax + eax*2 + 0x4005]"),
            0x471BBC: ("lea", "edi, [ebp + ecx*4]"),
            0x471BC4: ("push", "edi"),
            0x471BDD: ("test", "byte ptr [edx + eax + 8], 1"),
            0x471BF5: ("cmp", "al, 0x2c"),
            0x471C02: ("lea", "eax, [edi + 4]"),
            0x471C07: ("push", "eax"),
        }.items():
            self.assertEqual(at[address], expected)
        # ESI is loaded well before this section and is never reassigned before
        # its two integer calls; the destinations are reset heap cells, not locals.
        outer = self.instructions(0x470A51, 0x471C09 - 0x470A51)
        self.assertEqual((outer[0].mnemonic, outer[0].op_str),
                         ("mov", "esi, dword ptr [0x5a728c]"))
        self.assertFalse(any(i.mnemonic in ("mov", "lea", "xor", "pop")
                             and i.op_str.split(",")[0] == "esi" for i in outer[1:]))
        imports = {imp.address: (library.dll, imp.name)
                   for library in self.pe.DIRECTORY_ENTRY_IMPORT for imp in library.imports}
        for address, name in {
            0x5A728C: b"??5istream@@QAEAAV0@AAH@Z",
            0x5A7290: b"??0ios@@IAE@XZ",
            0x5A7294: b"??0istrstream@@QAE@PAD@Z",
            0x5A7298: b"?ws@@YAAAVistream@@AAV1@@Z",
            0x5A72A0: b"??5istream@@QAEAAV0@AAD@Z",
            0x5A7288: b"?putback@istream@@QAEAAV1@D@Z",
            0x5A72B0: b"??1istrstream@@UAE@XZ",
            0x5A72CC: b"??1ios@@UAE@XZ",
        }.items():
            self.assertEqual(imports[address], (b"MSVCIRT.dll", name))

    def test_outline_is_written_before_first_ball_adjacency_with_no_count_validation(self):
        at = {i.address: (i.mnemonic, i.op_str) for i in self.instructions(0x471C0A, 0x5B)}
        for address, expected in {
            0x471C0A: ("mov", "eax, dword ptr [edi + 4]"),
            0x471C0D: ("mov", "ecx, dword ptr [ebp + 8]"),
            0x471C12: ("jge", "0x471c1d"),
            0x471C14: ("mov", "eax, dword ptr [ebp + eax*4 + 0xd7d4]"),
            0x471C1D: ("sub", "eax, ecx"),
            0x471C1F: ("lea", "ecx, [eax*8]"),
            0x471C26: ("sub", "ecx, eax"),
            0x471C28: ("mov", "eax, dword ptr [ebp + ecx*8 + 0x15120]"),
            0x471C2F: ("mov", "dword ptr [edi + 8], eax"),
            0x471C32: ("mov", "eax, dword ptr [edi]"),
            0x471C34: ("add", "eax, 0x1567"),
            0x471C44: ("lea", "edx, [eax + eax*2]"),
            0x471C47: ("mov", "ecx, dword ptr [ebp + edx*4]"),
            0x471C4F: ("mov", "dl, byte ptr [esp + 0x10]"),
            0x471C53: ("mov", "byte ptr [eax + ecx + 4], dl"),
            0x471C57: ("mov", "edx, dword ptr [eax]"),
            0x471C59: ("inc", "edx"),
            0x471C5A: ("mov", "dword ptr [eax], edx"),
            0x471C60: ("inc", "ecx"),
        }.items():
            self.assertEqual(at[address], expected)
        self.assertEqual(0x1567 * 12, 0x100D4)
        self.assertEqual(0x15120 - 0x15110, 4 * 4)

    def test_selected_rows_have_no_endpoint_or_capacity_sentinel_but_absent_fixup_does(self):
        selected = self.instructions(0x471B31, 0x166)
        self.assertEqual([i.op_str for i in selected if i.mnemonic == "cmp"], ["al, 0x2c", "eax, ecx"])
        at = {i.address: (i.mnemonic, i.op_str) for i in selected}
        self.assertEqual(at[0x471C8F], ("jne", "0x471b62"))
        self.assertEqual(at[0x471C95], ("jmp", "0x471ce7"))
        absent = self.instructions(0x471C97, 0x50)
        at = {i.address: (i.mnemonic, i.op_str) for i in absent}
        self.assertEqual(at[0x471CB0], ("cmp", "ecx, eax"))
        self.assertEqual(at[0x471CB2], ("je", "0x471ce7"))
        self.assertEqual(at[0x471CDE], ("cmp", "eax, 0x10"))
        self.assertEqual(at[0x471CE5], ("jl", "0x471c9d"))
        self.assertFalse(any(i.mnemonic == "call" for i in absent))
        downstream = self.instructions(0x471CE7, 0x16)
        self.assertEqual([i.op_str for i in downstream if i.mnemonic == "call"], ["0x46e720", "0x48b100"])

    def test_next_line_advances_only_nonnull_nonempty_selected_rows(self):
        at = {i.address: (i.mnemonic, i.op_str) for i in self.instructions(0x433050, 0x2D)}
        for address, expected in {
            0x433050: ("mov", "edx, dword ptr [ecx + 0x10]"),
            0x43305A: ("mov", "esi, dword ptr [ecx + 0x14]"),
            0x433060: ("cmp", "esi, eax"),
            0x433062: ("jge", "0x433079"),
            0x43306A: ("test", "eax, eax"),
            0x43306E: ("cmp", "byte ptr [eax], 0"),
            0x433073: ("inc", "esi"),
            0x433074: ("mov", "dword ptr [ecx + 0x14], esi"),
            0x433079: ("xor", "eax, eax"),
        }.items():
            self.assertEqual(at[address], expected)

    def test_constructor_reset_uses_the_same_flattened_three_dword_layout(self):
        reset = self.instructions(0x46EAA9, 0x2E)
        self.assertEqual([i.op_str for i in reset if i.mnemonic == "call"],
                         ["0x474d70", "0x519180", "0x474d70"])
        self.assertEqual([i.op_str for i in reset if i.mnemonic == "push"],
                         ["0x10", "ecx", "0x200", "edi", "0x200", "edi"])
        self.assertEqual(self.read(0x519180, 3), b"\xc2\x08\x00")
        clear = self.instructions(0x474D70, 0x23)
        self.assertEqual((clear[3].mnemonic, clear[3].op_str), ("lea", "ecx, [eax + eax*2]"))
        self.assertIn(("xor", "eax, eax"), [(i.mnemonic, i.op_str) for i in clear])
        self.assertIn(("rep stosd", "dword ptr es:[edi], eax"), [(i.mnemonic, i.op_str) for i in clear])


if __name__ == "__main__":
    unittest.main()
