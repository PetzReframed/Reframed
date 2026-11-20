"""Pinned original flat attachment, restoration, local ownership and line rebuild."""
from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

from capstone import Cs, CS_ARCH_X86, CS_MODE_32
import pefile
from server.petz.assets import PeFile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original evidence")
class NativeFlatClothingAttachmentEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pe = PeFile(Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe")
        if sha256(cls.pe.data).hexdigest() != "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab":
            raise AssertionError("Flat attachment requires the verified original")

    def read(self, start, end):
        offset = self.pe.rva_offset(start - 0x400000, end - start)
        return self.pe.data[offset:offset + end - start]

    def instructions(self, start, end):
        return {row.address: (row.mnemonic, row.op_str)
                for row in Cs(CS_ARCH_X86, CS_MODE_32).disasm(self.read(start, end), start)}

    def test_complete_bodies_and_actual_virtual_slots(self):
        for start, end, digest in (
            (0x4275A0, 0x427BD9, "3af0314331960ee3019dd2e4e19101b593c78b021833317c85d0ca8643907707"),
            (0x427BE0, 0x427E3F, "96f7dca3acf4ee001edd8dc81db9d06070a9a90cb8776f8411bcc8efedf57eab"),
            (0x472E60, 0x472EF0, "bcccbc58d3292498ae9293ab72b6f71de49b530fc8c75578ce04606f231739de"),
            (0x42B250, 0x42B390, "ae810639e4717b6720b560607d6bc80c7124d412b924f20a4ad85ee15d70bab8"),
            (0x42CF70, 0x42D110, "9669fe5483ada5e7638b3fcb480db6c7fc4ebad624404678fca035afd66b9a84"),
        ):
            with self.subTest(start=hex(start)):
                self.assertEqual(sha256(self.read(start, end)).hexdigest(), digest)
        self.assertEqual(struct.unpack("<II", self.read(0x5A89BC, 0x5A89C4)), (0x4275A0, 0x427BE0))

    def test_added_part_strict_index_and_backup_before_application(self):
        body = self.instructions(0x4275A0, 0x427BD9)
        for address, expected in (
            (0x4275C9, ("mov", "ecx, dword ptr [eax + 0xc]")),
            (0x4275CC, ("mov", "ebp, dword ptr [ecx + 0x184]")),
            (0x427682, ("mov", "edi, 0xa")),
            (0x42768F, ("lea", "eax, [ebp + 0x15340]")),
            (0x4276A6, ("dec", "eax")),
            (0x4276A9, ("jle", "0x427749")),
            (0x42770E, ("mov", "eax, dword ptr [ebp + 8]")),
            (0x427713, ("add", "eax, edi")),
            (0x427751, ("add", "ecx, 0x38")),
            (0x42776F, ("call", "0x42cf70")),
            (0x427809, ("call", "0x42b390")),
            (0x427836, ("jle", "0x427a6d")),
            (0x4278A7, ("add", "eax, edx")),
            (0x427954, ("mov", "byte ptr [ecx + esi + 0x18], 1")),
        ):
            self.assertEqual(body[address], expected)

    def test_normal_and_exception_cleanup_free_only_owned_temporaries(self):
        self.assertEqual(self.read(0x595260, 0x595265), bytes.fromhex("b8c0865d00"))
        self.assertEqual(struct.unpack("<7I", self.read(0x5D86C0, 0x5D86DC)),
                         (0x19930520, 2, 0x5D86E0, 0, 0, 0, 0))
        self.assertEqual(struct.unpack("<iIiI", self.read(0x5D86E0, 0x5D86F0)),
                         (-1, 0x595250, 0, 0x595258))
        self.assertEqual(self.instructions(0x595250, 0x595260)[0x59525B], ("jmp", "0x427580"))
        self.assertEqual(self.instructions(0x48AD00, 0x48AD1E)[0x48AD0C], ("call", "0x463fe0"))
        self.assertEqual(self.read(0x4098F0, 0x4098F1), b"\xc3")
        body = self.instructions(0x4275A0, 0x427BD9)
        self.assertEqual(body[0x427621], ("mov", "dword ptr [esp + 0x68], 0xffffffff"))
        self.assertEqual(body[0x42762F], ("call", "0x48ad00"))
        self.assertEqual(body[0x427BA8], ("call", "0x472e60"))

    def test_restoration_and_zeroed_line_backup_preserve_native_field_extents(self):
        body = self.instructions(0x4275A0, 0x427BD9)
        self.assertEqual(body[0x427ACF], ("mov", "dword ptr [ebx + 0x108], esi"))
        self.assertEqual(body[0x427AD5], ("rep stosd", "dword ptr es:[edi], eax"))
        self.assertEqual(body[0x427B16], ("mov", "dword ptr [eax + 0x28], 0xffffffff"))
        self.assertEqual(body[0x427B67], ("mov", "ecx, 0xa"))
        body = self.instructions(0x427BE0, 0x427E3F)
        self.assertEqual(body[0x427BF9], ("cmp", "dword ptr [ebx + 0x18], esi"))
        self.assertEqual(body[0x427D25], ("mov", "byte ptr [eax + edi + 0x18], 0"))
        self.assertEqual(body[0x427DBC], ("mov", "dword ptr [ebp + 0xe4], edi"))
        self.assertEqual(body[0x427DC2], ("mov", "dword ptr [ebp + 0xdc], 0xffffffff"))
        self.assertEqual(body[0x427E32], ("call", "0x472e60"))
        rebuild = self.instructions(0x472E60, 0x472EA5)
        self.assertEqual(rebuild[0x472E64], ("mov", "ecx, 0x1400"))
        self.assertEqual(rebuild[0x472E79], ("xor", "edi, edi"))
        self.assertEqual(rebuild[0x472E8E], ("call", "0x472dd0"))
        self.assertEqual(rebuild[0x472E93], ("mov", "eax, dword ptr [esi + 0x37d0]"))

    def test_binding_and_change_notice_use_the_xballz_pointer_itself(self):
        # The shared heap resolves +c8 to the Ballz allocation itself, so the
        # flat body and TakeOffAll's 454570 notice receive that same receiver.
        exports = {symbol.name: symbol.address + 0x400000 for symbol in
                   pefile.PE(Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe", fast_load=False).DIRECTORY_ENTRY_EXPORT.symbols if symbol.name}
        self.assertEqual(exports[b"?DoPutOn@FlatClothingInfo@@UAEXXZ"], 0x4275A0)
        self.assertEqual(exports[b"?TakeOffAll@Clothing@@QAEPAVXBallz@@XZ"], 0x428E40)
        self.assertEqual(exports[b"?ClothesAddBallzChanged@XBallz@@QAEXXZ"], 0x454570)
        body = self.instructions(0x4275A0, 0x4275D4)
        for address, expected in (
            (0x4275B9, ("mov", "ebx, ecx")),
            (0x4275BD, ("mov", "eax, dword ptr [ebx + 0xc8]")),
            (0x4275C9, ("mov", "ecx, dword ptr [eax + 0xc]")),
            (0x4275CC, ("mov", "ebp, dword ptr [ecx + 0x184]")),
        ):
            self.assertEqual(body[address], expected)
        take_off = {**self.instructions(0x428E40, 0x428E7C), **self.instructions(0x429033, 0x429058)}
        for address, expected in (
            (0x428E58, ("mov", "edx, dword ptr [eax + 0xc8]")),
            (0x428E5E, ("mov", "dword ptr [esp + 0x18], edx")),
            (0x428E6C, ("mov", "eax, dword ptr [eax + 0xc8]")),
            (0x428E76, ("mov", "dword ptr [esp + 0x18], eax")),
            (0x429037, ("mov", "ecx, dword ptr [esp + 0x18]")),
            (0x42903B, ("call", "0x454570")),
            (0x42904C, ("mov", "eax, dword ptr [esp + 0x18]")),
        ):
            self.assertEqual(take_off[address], expected)
