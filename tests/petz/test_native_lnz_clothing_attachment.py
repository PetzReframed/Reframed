"""Original clothing container attachment, ownership, and virtual dispatch."""
from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

from capstone import Cs, CS_ARCH_X86, CS_MODE_32
import pefile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original evidence")
class NativeLnzClothingAttachmentEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        data = (Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe").read_bytes()
        if sha256(data).hexdigest() != "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab":
            raise AssertionError("Clothing attachment requires the verified original executable")
        cls.pe = pefile.PE(data=data)
        cls.decoder = Cs(CS_ARCH_X86, CS_MODE_32)

    @classmethod
    def tearDownClass(cls):
        cls.pe.close()

    def read(self, address, size):
        return self.pe.get_data(address - 0x400000, size)

    def instructions(self, start, end):
        return {i.address: (i.mnemonic, i.op_str)
                for i in self.decoder.disasm(self.read(start, end - start), start)}

    def test_complete_bodies_and_binding_reset_helpers(self):
        for start, end, digest in (
            (0x428B80, 0x428E3A, "ade4125ca2393d44235125319ca30483085036b6ea124aa7c87003bfc41638cb"),
            (0x428E40, 0x429058, "51466c24db438b610579d34a009cb61f90bae47880e08a76912debf6bb418034"),
            (0x42C550, 0x42C61C, "8d46fc1b097a700a48b463da331fcbb638a3a36410d5e4f0581f435ff4b3d2cd"),
            (0x42B0B0, 0x42B1C1, "528f656c2f69cfefb7b3941dceac9dd3b18ab4ef43c2408ed1db280a3bbb4963"),
            (0x42C620, 0x42C651, "b0712c793d058f1791bd9c457c92efb52bcf25e11e8bf532e56e381aaa6e3834"),
            (0x42C660, 0x42C691, "d8383026480eb17ede73b726ac9c6e72c85ceec2c60a06bfed07a242e7388a1d"),
            (0x426980, 0x426995, "7d9e7955b70e5e788520e23edfa4e9d5ee22307fd4b1d4c45dbbf426d4fe7005"),
            (0x4269A0, 0x4269CC, "678d9c49086505eb674e5e607603495c0872cba6e58a2b2eeb9770ab2c779771"),
        ):
            self.assertEqual(sha256(self.read(start, end - start)).hexdigest(), digest)

    def test_known_virtual_tables_dispatch_attach_detach_and_binding_reset(self):
        for table, reset, attach, detach in (
            (0x5A89AC, 0x426980, 0x4275A0, 0x427BE0),
            (0x5A898C, 0x4269A0, 0x4286B0, 0x428AE0),
        ):
            self.assertEqual(struct.unpack("<I", self.read(table + 4, 4))[0], reset)
            self.assertEqual(struct.unpack("<2I", self.read(table + 0x10, 8)), (attach, detach))

    def test_attach_publishes_texture_offset_and_binding_before_virtual_dispatch(self):
        at = self.instructions(0x428B80, 0x428E3A)
        for address, expected in {
            0x428BA8: ("mov", "ecx, dword ptr [edi + 0xc8]"),
            0x428BBF: ("mov", "ecx, dword ptr [eax + 0x184]"),
            0x428BCB: ("mov", "dword ptr [edi + 0xcc], edx"),
            0x428C26: ("push", "eax"),
            0x428C27: ("call", "0x42b4f0"),
            0x428C41: ("mov", "dword ptr [edi + 0xc8], ecx"),
            0x428C49: ("call", "dword ptr [edx + 0x10]"),
            0x428C5A: ("add", "edi, 0x110"),
            0x428DEC: ("mov", "dword ptr [ebx + 0xc8], ecx"),
            0x428DF4: ("call", "dword ptr [edx + 0x10]"),
            0x428E05: ("add", "ebx, 0x128"),
            0x428E23: ("mov", "al, byte ptr [esp + 0x30]"),
            0x428E29: ("jne", "0x428e34"),
            0x428E2F: ("call", "0x454570"),
        }.items():
            self.assertEqual(at[address], expected)

    def test_vector_growth_clones_before_destroying_old_owners_and_initializes_before_constructors(self):
        at = self.instructions(0x42C550, 0x42C61C)
        self.assertEqual([(a, operand) for a, (op, operand) in at.items() if op == "call"], [
            (0x42C59E, "0x463ff0"), (0x42C5AF, "0x42c620"),
            (0x42C5D0, "0x42b4f0"), (0x42C5F5, "dword ptr [edx]"), (0x42C60A, "0x463fe0")])
        self.assertEqual(at[0x42C591], ("mov", "dword ptr [esi + 8], eax"))
        self.assertEqual(at[0x42C5A3], ("mov", "ecx, dword ptr [esi + 4]"))
        self.assertEqual(at[0x42C5A9], ("mov", "dword ptr [esi], eax"))
        self.assertEqual(at[0x42C5B4], ("mov", "eax, dword ptr [esi + 4]"))
        initialize = self.instructions(0x42C620, 0x42C651)
        self.assertEqual(initialize[0x42C630], ("rep stosd", "dword ptr es:[edi], eax"))
        self.assertEqual(initialize[0x42C640], ("mov", "dword ptr [edx], 0"))

    def test_flat_and_added_capture_pointer_on_different_sides_of_count_store(self):
        at = self.instructions(0x428B80, 0x428E3A)
        self.assertEqual(at[0x428C0F], ("mov", "dword ptr [esi + 4], edx"))
        self.assertEqual(at[0x428C14], ("mov", "edx, dword ptr [esi]"))
        self.assertEqual(at[0x428DA9], ("mov", "edx, dword ptr [esi]"))
        self.assertEqual(at[0x428DB0], ("mov", "dword ptr [esi + 4], ecx"))

    def test_detach_returns_first_binding_clears_holes_then_resets_virtual_bindings(self):
        at = self.instructions(0x428E40, 0x429058)
        for address, expected in {
            0x428E58: ("mov", "edx, dword ptr [eax + 0xc8]"),
            0x428E6C: ("mov", "eax, dword ptr [eax + 0xc8]"),
            0x428EBA: ("cmp", "edx, ebx"),
            0x428EBC: ("jl", "0x428ecc"),
            0x428EC5: ("call", "0x42b0b0"),
            0x428EF0: ("mov", "dword ptr [edi], 0"),
            0x428F09: ("call", "dword ptr [eax + 0x14]"),
            0x428F10: ("call", "dword ptr [edx + 4]"),
            0x429001: ("call", "dword ptr [eax + 0x14]"),
            0x429008: ("call", "dword ptr [edx + 4]"),
            0x42903B: ("call", "0x454570"),
            0x429040: ("add", "edi, 0x18"),
            0x429043: ("mov", "ecx, 0x80"),
            0x42904A: ("rep stosd", "dword ptr es:[edi], eax"),
            0x42904C: ("mov", "eax, dword ptr [esp + 0x18]"),
        }.items():
            self.assertEqual(at[address], expected)
