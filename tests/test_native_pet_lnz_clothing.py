"""Original saved-clothing reconstruction and its allocation/unwind ordering."""

from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

from capstone import Cs, CS_ARCH_X86, CS_MODE_32
import pefile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original evidence")
class NativePetLnzClothingEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        data = (Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe").read_bytes()
        if sha256(data).hexdigest() != "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab":
            raise AssertionError("Saved clothing requires the verified original executable")
        cls.pe = pefile.PE(data=data)
        cls.decoder = Cs(CS_ARCH_X86, CS_MODE_32)

    @classmethod
    def tearDownClass(cls):
        cls.pe.close()

    def read(self, address, size):
        return self.pe.get_data(address - 0x400000, size)

    def at(self, first, last):
        return {i.address: (i.mnemonic, i.op_str)
                for i in self.decoder.disasm(self.read(first, last-first), first)}

    def test_complete_rebuild_empty_vectors_and_unwind_bodies(self):
        for first, last, digest in (
            (0x4C7870, 0x4C7A24, "10076f79bebe9964172f6fc06937be7f817e5f9d687e6ccc5b510fd685d3ec1f"),
            (0x4C8A30, 0x4C8A62, "841c1c3e27d501e90f2fc0d1f524c223b5bea0971e5a221c756b46a553a7dd5b"),
            (0x4C8A70, 0x4C8AA1, "70efa6586cf3b02c8f5dd52da989ccc229cbe9fe5712ddc7def28c1d92e0df32"),
            (0x599FF0, 0x59A033, "fd4b19786b97bc702b26b688e1216d6a856582adc000398fba9f144679a41aeb"),
            (0x5DE158, 0x5DE1A8, "2fe85966cd77a58fb77ce3ce03ff39a1b0b8e085f1e60491bded14b591fbae73"),
        ):
            with self.subTest(first=hex(first)):
                self.assertEqual(sha256(self.read(first, last-first)).hexdigest(), digest)

    def test_old_containers_are_destroyed_before_the_next_live_lookup(self):
        at = self.at(0x4C7870, 0x4C7A24)
        self.assertEqual(at[0x4C788B], ("mov", "esi, dword ptr [edi + 0x2148c]"))
        self.assertEqual(at[0x4C78AD], ("call", "0x42ddb0"))
        self.assertEqual(at[0x4C78CC], ("call", "0x42d9d0"))
        self.assertEqual(at[0x4C78E7], ("call", "0x463fe0"))
        self.assertEqual(at[0x4C78EF], ("mov", "dword ptr [edi + 0x2148c], 0"))
        self.assertEqual(at[0x4C78F9], ("mov", "esi, dword ptr [edi + 0x3f700]"))
        self.assertEqual(at[0x4C791C], ("call", "0x42ddb0"))
        self.assertEqual(at[0x4C793B], ("call", "0x42d9d0"))
        self.assertEqual(at[0x4C7947], ("call", "0x463fe0"))
        self.assertEqual(at[0x4C794F], ("mov", "dword ptr [edi + 0x3f700], 0"))
        self.assertEqual(0x1E274 + 0x3218, 0x2148C)
        self.assertEqual(0x3C4E8 + 0x3218, 0x3F700)

    def test_publication_species_descriptor_and_fresh_copy_source_order(self):
        at = self.at(0x4C7870, 0x4C7A24)
        for address in (0x4C7959, 0x4C79D9):
            self.assertEqual(at[address], ("push", "0x218"))
        self.assertEqual(at[0x4C797C], ("call", "0x4c8a30"))
        self.assertEqual(at[0x4C798B], ("call", "0x4c8a70"))
        self.assertEqual(at[0x4C79AD], ("call", "0x469940"))
        self.assertEqual(at[0x4C79B8], ("mov", "edx, dword ptr [edi + 0x5a760]"))
        self.assertEqual(at[0x4C79BE], ("mov", "dword ptr [edi + 0x2148c], ecx"))
        self.assertEqual(at[0x4C79C4], ("mov", "eax, dword ptr [edi + 0x1e28c]"))
        self.assertEqual(at[0x4C79D4], ("call", "0x429e00"))
        self.assertEqual(at[0x4C79DE], ("mov", "bl, al"))
        self.assertEqual(at[0x4C79E0], ("call", "0x463ff0"))
        self.assertEqual(at[0x4C79F8], ("mov", "ecx, dword ptr [edi + 0x2148c]"))
        self.assertEqual(at[0x4C7A01], ("call", "0x4296b0"))
        self.assertEqual(at[0x4C7A0E], ("mov", "dword ptr [edi + 0x3f700], eax"))
        self.assertEqual(at[0x4C7A15], ("mov", "al, bl"))
        self.assertEqual(at[0x4C7A23], ("ret", ""))

    def test_empty_vector_constructors_allocate_even_zero_capacity(self):
        at = self.at(0x4C8A30, 0x4C8AA1)
        self.assertEqual(at[0x4C8A3E], ("mov", "dword ptr [esi], 0"))
        self.assertEqual(at[0x4C8A48], ("mov", "dword ptr [esi + 4], 0"))
        self.assertEqual(at[0x4C8A4F], ("mov", "dword ptr [esi + 8], eax"))
        self.assertEqual(at[0x4C8A52], ("call", "0x463ff0"))
        self.assertEqual(at[0x4C8A5A], ("mov", "dword ptr [esi], eax"))
        self.assertEqual(at[0x4C8A77], ("lea", "ecx, [eax + eax*8]"))
        self.assertEqual(at[0x4C8A87], ("lea", "edx, [eax + ecx*4]"))
        self.assertEqual(at[0x4C8A8D], ("shl", "edx, 3"))
        self.assertEqual(at[0x4C8A91], ("call", "0x463ff0"))
        self.assertEqual(at[0x4C8A99], ("mov", "dword ptr [esi], eax"))

    def test_native_unwind_cleans_completed_members_and_unpublished_roots_only(self):
        self.assertEqual(struct.unpack("<III", self.read(0x5DE158, 12)),
                         (0x19930520, 6, 0x5DE178))
        self.assertEqual([struct.unpack("<iI", self.read(0x5DE178 + i*8, 8)) for i in range(6)],
                         [(-1, 0x599FF0), (-1, 0x599FF8), (-1, 0x59A000),
                          (2, 0x59A00B), (3, 0x59A013), (-1, 0x59A01E)])
        at = self.at(0x599FF0, 0x59A033)
        for address in (0x599FF3, 0x599FFB, 0x59A00E):
            self.assertEqual(at[address], ("jmp", "0x4297a0"))
        self.assertEqual(at[0x59A019], ("jmp", "0x4297e0"))
        for address in (0x59A004, 0x59A022):
            self.assertEqual(at[address], ("call", "0x463fe0"))
