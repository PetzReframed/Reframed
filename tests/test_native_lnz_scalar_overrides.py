"""Read-only evidence for the shared scalar override loop and address accessors."""

from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

from capstone import Cs, CS_ARCH_X86, CS_MODE_32
import pefile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original evidence")
class NativeLnzScalarOverrideEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        data = (Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe").read_bytes()
        if sha256(data).hexdigest() != "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab":
            raise AssertionError("Scalar overrides require the verified original executable")
        cls.pe = pefile.PE(data=data)
        cls.decoder = Cs(CS_ARCH_X86, CS_MODE_32)

    @classmethod
    def tearDownClass(cls):
        cls.pe.close()

    def read(self, address, size):
        return self.pe.get_data(address - 0x400000, size)

    def instructions(self, address, size):
        return list(self.decoder.disasm(self.read(address, size), address))

    def test_complete_original_bodies_and_vtable_slots(self):
        for address, size, digest in (
            (0x472EB0, 0x1CF, "4d81a739037c72fefa00a106cd76974349055f293a3ae0d8ad300ee6ef9e8c7b"),
            (0x47162F, 0x349, "e2dfd060b40c57821d9113d7c906ca6162f95af031a4f55e9d35003a2edbb3c0"),
            (0x433050, 0x2D, "d7b9582aac287b049447cc1a225c4370ae5b0cef36b3c63bf14b03816cd11117"),
            (0x474BA0, 10, "4557ec0f426ddc75277e94ca55ff6256d7a55f3270739c879376fa2ef5d21329"),
            (0x474BB0, 10, "9474301acd4d74b4d29ee9ece395bc67a5de2bb5b0245be742ab1ead43bd9d87"),
            (0x474BC0, 10, "9d0161b49e1ab5a08959ad097abee40ef7f2f80fda1b4b42955b03093bb45d0a"),
            (0x5AA4D4, 4, "0a59ea21b2534492c0429c75676f78dab7fb3a733837f0b663a32e135ff73696"),
            (0x5AA4DC, 4, "389503154aede9b4912f9dae8936f690da1e4bb12039c367715f73a72ee648d1"),
            (0x5AA4E4, 4, "8e6ad16ffffc7d165aee5b7de3a086c426c3150ddfb51975bd7c808189f404ab"),
        ):
            with self.subTest(address=hex(address)):
                self.assertEqual(sha256(self.read(address, size)).hexdigest(), digest)
        last = self.instructions(0x472EB0, 0x1CF)[-1]
        self.assertEqual((last.address, last.mnemonic, last.op_str), (0x47307C, "ret", "0x10"))

    def test_caller_passes_name_section_destination_and_virtual_receiver_in_order(self):
        body = self.instructions(0x4718FE, 0x6A)
        at = {i.address: (i.mnemonic, i.op_str) for i in body}
        self.assertEqual([i.op_str for i in body if i.mnemonic == "call"], ["0x472eb0"] * 3)
        self.assertEqual(at[0x4718FE], ("mov", "edi, dword ptr [esp + 0x134]"))
        for start, destination, table, label, name in (
            (0x471905, 0x1D270, 0x5AA4E4, 0x64106C, b"[Ball Size Override]"),
            (0x471926, 0x1CA70, 0x5AA4DC, 0x64105C, b"[Fuzz Override]"),
            (0x471947, 0xE7D4, 0x5AA4D4, 0x641040, b"[Outline Color Override]"),
        ):
            with self.subTest(name=name):
                block = self.instructions(start, 0x21)
                self.assertEqual(block[0].op_str.split(", ")[1], "[esp + 0x28]")
                self.assertEqual(block[1].op_str.split(", ")[1], f"[ebp + {destination:#x}]")
                self.assertEqual([i.op_str for i in block if i.mnemonic == "push"], [
                    block[0].op_str.split(", ")[0], block[1].op_str.split(", ")[0],
                    "edi", hex(label),
                ])
                self.assertEqual([(i.mnemonic, i.op_str) for i in block[-3:]], [
                    ("mov", "ecx, ebp"), ("mov", f"dword ptr [esp + 0x38], {table:#x}"),
                    ("call", "0x472eb0"),
                ])
                self.assertEqual(self.pe.get_string_at_rva(label - 0x400000), name)

    def test_virtuals_are_member_address_accessors_not_color_or_size_transforms(self):
        for table, target, offset in (
            (0x5AA4E4, 0x474BB0, 0x24),
            (0x5AA4DC, 0x474BA0, 0x18),
            (0x5AA4D4, 0x474BC0, 0x14),
        ):
            with self.subTest(table=hex(table)):
                self.assertEqual(struct.unpack("<I", self.read(table, 4))[0], target)
                self.assertEqual([(i.mnemonic, i.op_str) for i in self.instructions(target, 10)], [
                    ("mov", "eax, dword ptr [esp + 4]"),
                    ("add", f"eax, {offset:#x}"),
                    ("ret", "4"),
                ])
        body = self.instructions(0x472FEA, 0x4B)
        self.assertEqual([(i.mnemonic, i.op_str) for i in body[-4:]], [
            ("push", "eax"), ("call", "dword ptr [edx]"),
            ("mov", "ecx, dword ptr [esp + 0x1c]"), ("mov", "dword ptr [eax], ecx"),
        ])

    def test_shared_loop_uses_signed_base_count_and_unchecked_wrapping_added_stride(self):
        body = self.instructions(0x472FEA, 0x4B)
        self.assertEqual([(i.mnemonic, i.op_str) for i in body], [
            ("mov", "ecx, dword ptr [esp + 0x18]"),
            ("mov", "eax, dword ptr [esp + 0x14]"),
            ("mov", "ecx, dword ptr [ecx + 8]"),
            ("cmp", "eax, ecx"), ("jge", "0x473009"),
            ("mov", "ecx, dword ptr [esp + 0xa0]"),
            ("mov", "edx, dword ptr [esp + 0x1c]"),
            ("mov", "dword ptr [ecx + eax*4], edx"),
            ("jmp", "0x473035"),
            ("sub", "eax, ecx"),
            ("mov", "ecx, dword ptr [esp + 0xa4]"),
            ("mov", "dword ptr [esp + 0x14], eax"),
            ("mov", "edx, dword ptr [ecx]"),
            ("lea", "esi, [eax*8]"),
            ("sub", "esi, eax"),
            ("mov", "eax, dword ptr [esp + 0x18]"),
            ("lea", "eax, [eax + esi*8 + 0x15110]"),
            ("push", "eax"), ("call", "dword ptr [edx]"),
            ("mov", "ecx, dword ptr [esp + 0x1c]"),
            ("mov", "dword ptr [eax], ecx"),
        ])

    def test_selected_entry_scans_two_integer_cells_and_both_optional_commas_without_reset(self):
        body = self.instructions(0x472EFD, 0x16D)
        self.assertEqual([i.op_str for i in body if i.mnemonic == "call"], [
            "0x433050", "ebp", "dword ptr [0x5a7294]", "edi",
            "dword ptr [0x5a72f0]", "dword ptr [0x5a72a0]", "dword ptr [0x5a7288]",
            "edi", "dword ptr [0x5a72f0]", "dword ptr [0x5a72a0]", "dword ptr [0x5a7288]",
            "dword ptr [edx]", "dword ptr [0x5a72b0]", "dword ptr [0x5a72cc]", "0x433050",
        ])
        at = {i.address: (i.mnemonic, i.op_str) for i in body}
        for address, expected in {
            0x472F5B: ("lea", "ecx, [esp + 0x14]"),
            0x472FA7: ("lea", "ecx, [esp + 0x1c]"),
            0x472F9A: ("cmp", "al, 0x2c"),
            0x472FDD: ("cmp", "al, 0x2c"),
            0x473061: ("jne", "0x472f22"),
        }.items():
            self.assertEqual(at[address], expected)
        # Neither scratch DWORD is initialized in the prologue/loop. The only
        # explicit index store is the subtraction result; int extraction owns
        # the other writes. No reset/fill/inheritance helper is called.
        full = self.instructions(0x472EB0, 0x1CF)
        for field, expected in (("0x14", [0x473012]), ("0x1c", [])):
            self.assertEqual([
                i.address for i in full if i.mnemonic == "mov"
                and i.op_str.startswith(f"dword ptr [esp + {field}],")
            ], expected)
        imports = {
            entry.address: (module.dll, entry.name)
            for module in self.pe.DIRECTORY_ENTRY_IMPORT for entry in module.imports
        }
        for address, name in (
            (0x5A728C, b"??5istream@@QAEAAV0@AAH@Z"),
            (0x5A7298, b"?ws@@YAAAVistream@@AAV1@@Z"),
            (0x5A72A0, b"??5istream@@QAEAAV0@AAD@Z"),
            (0x5A7288, b"?putback@istream@@QAEAAV1@D@Z"),
        ):
            self.assertEqual(imports[address], (b"MSVCIRT.dll", name))

    def test_color_aliases_and_sentinels_belong_to_preceding_separate_consumer(self):
        body = self.instructions(0x47162F, 0x2CF)
        at = {i.address: (i.mnemonic, i.op_str) for i in body}
        for address, expected in {
            0x47162F: ("mov", "eax, 0x80000000"),
            0x471728: ("mov", "dword ptr [esp + 0x1c], 0xf4"),
            0x471739: ("mov", "dword ptr [esp + 0x1c], 0xf5"),
            0x471748: ("mov", "dword ptr [esp + 0x1c], 0xf8"),
            0x471757: ("mov", "dword ptr [esp + 0x1c], 7"),
            0x4718D9: ("mov", "eax, 0x80000000"),
            0x4718F9: ("call", "0x46e5e0"),
        }.items():
            self.assertEqual(at[address], expected)
        shared = self.instructions(0x472EB0, 0x1CF)
        self.assertNotIn("0x46e5e0", [i.op_str for i in shared if i.mnemonic == "call"])

    def test_selection_and_next_line_leave_empty_rows_unconsumed(self):
        at = {i.address: (i.mnemonic, i.op_str) for i in self.instructions(0x472EB0, 0x1CF)}
        self.assertEqual(at[0x472EDB], ("lea", "esi, [eax + 0x17c]"))
        self.assertEqual(at[0x472EF0], ("call", "0x432fa0"))
        self.assertEqual(at[0x472EF7], ("je", "0x47306a"))
        self.assertEqual(at[0x472F08], ("je", "0x47306a"))
        helper = {i.address: (i.mnemonic, i.op_str) for i in self.instructions(0x433050, 0x2D)}
        for address, expected in {
            0x433050: ("mov", "edx, dword ptr [ecx + 0x10]"),
            0x43305A: ("mov", "esi, dword ptr [ecx + 0x14]"),
            0x433062: ("jge", "0x433079"),
            0x43306C: ("je", "0x433079"),
            0x43306E: ("cmp", "byte ptr [eax], 0"),
            0x433071: ("je", "0x433079"),
            0x433073: ("inc", "esi"),
            0x433074: ("mov", "dword ptr [ecx + 0x14], esi"),
            0x433079: ("xor", "eax, eax"),
        }.items():
            self.assertEqual(helper[address], expected)


if __name__ == "__main__":
    unittest.main()
