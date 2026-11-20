"""Read-only original assignment, helper ordering, and exception ownership."""
from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

import pefile
from capstone import Cs, CS_ARCH_X86, CS_MODE_32


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original evidence")
class NativeLnzCopyEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        data = (Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe").read_bytes()
        if sha256(data).hexdigest() != "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab":
            raise AssertionError("Copy evidence requires the verified executable")
        cls.pe = pefile.PE(data=data)
        cls.decoder = Cs(CS_ARCH_X86, CS_MODE_32)

    @classmethod
    def tearDownClass(cls):
        cls.pe.close()

    def read(self, start, end):
        return self.pe.get_data(start - 0x400000, end - start)

    def test_complete_bodies_and_unwind_tables(self):
        for start, end, digest in (
            (0x473100, 0x4734A1, "b11af10ed288880c2cee41c88c87dcab35f3d221f98f31395cbf5c7fcaf960b8"),
            (0x4734B0, 0x4734F1, "a50a73c156ce1e62f229e1d498451814b371397a912df9b530637c677668864a"),
            (0x45ACA0, 0x45AD13, "276b09357938350dc81b045c0910b2b778c19b75d31825a312dfee30b67caabb"),
            (0x46E310, 0x46E3FD, "e45f15772ec5f5f1b96de409162253d89d19059578ad38660908992c9bdec161"),
            (0x46E430, 0x46E5DD, "62bbd50ee6255ec5cc8571fb5dd364866f145b5043f882b28ef92ea73c834539"),
            (0x596930, 0x596982, "5223360da8331f0eabc15d26f988971e72ff7ae6c750913f8c59875b37b15f31"),
            (0x5DA350, 0x5DA3A0, "8f12ac7b85b77ca04dab95f5eb81c6ba0c3886261607b163a31d3550b49d2fba"),
        ):
            with self.subTest(start=hex(start)):
                self.assertEqual(sha256(self.read(start, end)).hexdigest(), digest)
        self.assertEqual(struct.unpack("<12i", self.read(0x5DA370, 0x5DA3A0)),
                         (-1, 0x596930, -1, 0x59693B, 1, 0x596946, 2, 0x596951, 3, 0x59695C, 4, 0x59696A))

    def test_copy_ranges_owned_helper_order_and_factor_quirk(self):
        instructions = list(self.decoder.disasm(self.read(0x473100, 0x4734A1), 0x473100))
        calls = [(i.address, i.op_str) for i in instructions if i.mnemonic == "call"]
        self.assertEqual(calls[-9:], [(0x4733C1, "0x46c0f0"), (0x4733DA, "0x46c160"),
                                    (0x4733F1, "0x46c280"), (0x473420, "0x46c480"),
                                    (0x473437, "0x46c480"), (0x473459, "0x46e310"),
                                    (0x473461, "0x46e430"), (0x473473, "0x4512b0"),
                                    (0x473485, "0x4734b0")])

    def test_stream_imports_raw_copy_and_fur_bug_instructions(self):
        imports = {entry.address: entry.name for library in self.pe.DIRECTORY_ENTRY_IMPORT for entry in library.imports}
        self.assertEqual(imports[0x5A7234], b"?rdbuf@ostrstream@@QBEPAVstrstreambuf@@XZ")
        self.assertEqual(imports[0x5A7258], b"?freeze@strstreambuf@@QAEXH@Z")
        body = {i.address: (i.mnemonic, i.op_str) for i in self.decoder.disasm(self.read(0x473100, 0x4734A1), 0x473100)}
        for address, expected in (
            (0x47320D, ("mov", "cl, byte ptr [esp + 0x24]")),
            (0x47321B, ("and", "ecx, 0xc99c")),
            (0x473221, ("add", "ecx, 0xe6b8")),
            (0x4733F6, ("mov", "ecx, dword ptr [edi + 0x8c]")),
            (0x473408, ("mov", "edx, dword ptr [edi + 0x8c]")),
            (0x47341A, ("mov", "dword ptr [esi + 0x90], edx")),
        ):
            self.assertEqual(body[address], expected)
        self.assertEqual(self.read(0x47322C, 0x47322E), b"\xf3\xa5")

    def test_copy_pointer_capture_and_native_unwind_boundaries(self):
        def instruction(address, end):
            row = next(self.decoder.disasm(self.read(address, end), address))
            return row.mnemonic, row.op_str

        for address, expected in (
            # Paint growth reads initialization count before publishing malloc.
            (0x42C711, ("mov", "ecx, dword ptr [ebp + 4]")),
            (0x42C717, ("mov", "dword ptr [ebp], eax")),
            (0x42C723, ("mov", "eax, dword ptr [ebp + 4]")),
            # Texture tail pointer is held in edi across deleting calls.
            (0x46E383, ("mov", "ecx, dword ptr [ebx]")),
            (0x46E38C, ("lea", "edi, [ecx + esi*4]")),
            (0x46E394, ("push", "edi")),
            (0x46E39D, ("add", "edi, 4")),
            # Pose destination pointer precedes count publication, source follows.
            (0x45132D, ("mov", "ebp, dword ptr [ebx]")),
            (0x45132F, ("mov", "dword ptr [ebx + 4], esi")),
            (0x451332, ("mov", "edi, dword ptr [edi]")),
            # The enclosing frame frees the original unpublished root malloc.
            (0x596930, ("mov", "eax, dword ptr [ebp + 8]")),
            (0x596934, ("call", "0x463fe0")),
            (0x59693B, ("mov", "eax, dword ptr [ebp + 4]")),
            (0x59693F, ("call", "0x463fe0")),
        ):
            with self.subTest(address=hex(address)):
                self.assertEqual(instruction(address, address + 8), expected)
