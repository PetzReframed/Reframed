"""Read-only evidence for owned LnZ age averaging and its numeric helpers."""

from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

from capstone import Cs, CS_ARCH_X86, CS_MODE_32
import pefile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original evidence")
class NativeLnzAverageEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        data=(Path(os.environ["PETZ_GAME_DIR"])/"Petz 5.exe").read_bytes()
        if sha256(data).hexdigest()!="908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab":
            raise AssertionError("LnZ average requires the verified original executable")
        cls.pe=pefile.PE(data=data)
        cls.decoder=Cs(CS_ARCH_X86,CS_MODE_32)

    @classmethod
    def tearDownClass(cls):
        cls.pe.close()

    def read(self,address,size):
        return self.pe.get_data(address-0x400000,size)

    def at(self,first,last):
        return {i.address:(i.mnemonic,i.op_str)
                for i in self.decoder.disasm(self.read(first,last-first),first)}

    def test_complete_outer_and_reached_helper_bodies(self):
        for first,last,digest in (
            (0x473500,0x47390C,"d54a75a1316bb546ebfe62f595f6a22c768fc8b301d6108fda47c3840d409ff4"),
            (0x473910,0x473AE9,"7ebbd39bb5b1a174d4a03dcd8f9d63b80d187048f0b38b4161df9a9908f125f6"),
            (0x473BA0,0x473D90,"1da38f91c86d64340717a9b6f5a66d7022198a84ed928f23c13de4b08a2f8dfd"),
            (0x473D90,0x473F44,"55de053b3dbfd42392a1ac230f2575fa3fb3c226f51fd43247f7b3031d5384ec"),
            (0x473F50,0x47414C,"154a3e92295f6f234ba075bb60b6c4231f5aa6aae157b2228f8fe5ffa8e49da5"),
            (0x42AD80,0x42AE77,"388fe34f7d9363746b4608cf4c435792faeeee11a9a501cff3f3cfb5ff71ba99"),
        ):
            with self.subTest(first=hex(first)):
                self.assertEqual(sha256(self.read(first,last-first)).hexdigest(),digest)

    def test_owned_adult_copy_is_first_and_helper_order_and_offsets_are_exact(self):
        at=self.at(0x473500,0x47390C)
        self.assertEqual(at[0x47350B],("push","0"))
        self.assertEqual([(address,args) for address,(op,args) in at.items() if op=="call"],
                         [(0x473510,"0x473100"),(0x4736FC,"0x473910"),(0x4737CF,"0x473ba0"),
                          (0x4737D9,"0x473d90"),(0x4737FD,"0x473f50"),(0x4738FD,"0x42ad80")])
        self.assertEqual(at[0x4736E6],("lea","ecx, [ebp + 0x8dc]"))
        self.assertEqual(at[0x473703],("lea","eax, [esi + 0x12900]"))
        self.assertEqual(at[0x47371B],("lea","ecx, [ebp + 0x12100]"))
        self.assertEqual(at[0x473729],("mov","dword ptr [esp + 0x28], 0x200"))
        self.assertEqual(at[0x473802],("lea","ecx, [esi + 0x1d270]"))
        self.assertEqual(at[0x473808],("lea","eax, [ebx + 0x1da70]"))
        self.assertEqual(at[0x473816],("lea","ecx, [ebp + 0x1ca70]"))
        self.assertEqual(at[0x4738EC],("je","0x473902"))
        self.assertEqual(at[0x473909],("ret","0xc"))

    def test_signed_product_precedes_magic_division_and_native_scalar_order(self):
        at=self.at(0x473500,0x47390C)
        self.assertEqual(at[0x47352E],("sub","edx, ecx"))
        self.assertEqual(at[0x473530],("imul","edx, edi"))
        self.assertEqual(at[0x473533],("imul","edx"))
        self.assertEqual(at[0x473535],("sar","edx, 5"))
        self.assertEqual(at[0x47353A],("shr","eax, 0x1f"))
        self.assertEqual(at[0x47353D],("add","edx, eax"))
        writes=[args for address,(op,args) in at.items()
                if 0x473519<=address<=0x4736EC and op=="mov" and args.startswith("dword ptr [esi +")]
        self.assertEqual(writes,[f"dword ptr [esi + {hex(offset)}], edx" for offset in
                                (0x118D8,0x118DC,0x118E0,0x118E4,0x118E8,0x118EC,
                                 0x118F4,0x118FC,0x11900,0x118F0,0x118F8)])

    def test_paint_descends_512_vectors_compares_counts_and_invalidates_direction_cache(self):
        at=self.at(0x473910,0x473AE9)
        self.assertEqual(at[0x47391C],("add","ecx, 0x30d0"))
        self.assertEqual(at[0x47392E],("mov","esi, 0x1ff"))
        self.assertEqual(at[0x473956],("cmp","eax, ecx"))
        self.assertEqual(at[0x473958],("jne","0x473aa4"))
        self.assertEqual(at[0x473A5D],("mov","dword ptr [ebx + 0x1c], 0xffffffff"))
        self.assertEqual(at[0x473A6C],("fsqrt",""))
        self.assertEqual(at[0x473A6E],("fdivr","qword ptr [0x5a9540]"))
        self.assertEqual(at[0x473AA5],("push","0x64114c"))
        self.assertEqual(at[0x473AAC],("call","0x4098f0"))
        self.assertEqual(at[0x473AC1],("dec","esi"))
        self.assertEqual(at[0x473AC2],("sub","ecx, eax"))
        self.assertEqual(at[0x473ABC],("mov","eax, 0x14"))

    def test_move_pairs_match_id_and_relative_id_and_append_juvenile_only_records(self):
        at=self.at(0x473BA0,0x473D90)
        self.assertEqual(at[0x473BB5],("mov","dword ptr [ebx + 0x12904], 0"))
        self.assertEqual(at[0x473BBF],("call","0x474da0"))
        self.assertEqual(at[0x473BF5],("cmp","dword ptr [edx], esi"))
        self.assertEqual(at[0x473BFC],("cmp","edi, dword ptr [ebp + 0x10]"))
        self.assertEqual(at[0x473C3B],("rep movsd","dword ptr es:[edi], dword ptr [esi]"))
        self.assertEqual(at[0x473CF3],("mov","dword ptr [ebx + 0x12904], edx"))
        self.assertEqual(at[0x473D01],("rep movsd","dword ptr es:[edi], dword ptr [esi]"))
        self.assertEqual(at[0x473D69],("mov","dword ptr [ebx + 0x12904], edx"))
        self.assertEqual(at[0x473D72],("rep movsd","dword ptr es:[edi], dword ptr [esi]"))

    def test_added_copies_fourteen_words_before_count_compatibility_and_blends_five_fields(self):
        at=self.at(0x473D90,0x473F44)
        self.assertEqual(at[0x473D9B],("mov","al, byte ptr [edx + 0x15108]"))
        self.assertEqual(at[0x473DCD],("lea","ebp, [edx + 0x15110]"))
        self.assertEqual(at[0x473DE0],("mov","ecx, 0xe"))
        self.assertEqual(at[0x473DE9],("add","ebp, 0x38"))
        self.assertEqual(at[0x473E03],("cmp","ecx, dword ptr [eax + 0xc]"))
        self.assertEqual(at[0x473E12],("cmp","ecx, esi"))
        self.assertEqual(at[0x473EB0],("mov","dword ptr [eax], ebp"))
        self.assertEqual(at[0x473EB5],("mov","dword ptr [eax + 4], ebx"))
        self.assertEqual(at[0x473EBB],("mov","dword ptr [eax + 8], edx"))
        self.assertEqual(at[0x473EE1],("mov","dword ptr [ecx - 0x24], edx"))
        self.assertEqual(at[0x473EFF],("mov","dword ptr [ecx - 0x18], edx"))
        self.assertEqual(at[0x473F2B],("push","0x641180"))

    def test_projection_warning_and_invalid_filter_preserve_native_publication_order(self):
        at=self.at(0x473F50,0x47414C)
        self.assertEqual(at[0x473F67],("mov","byte ptr [esi + 0x1b268], cl"))
        self.assertEqual(at[0x473FD5],("mov","edx, dword ptr [eax]"))
        self.assertEqual(at[0x473FD7],("cmp","edx, dword ptr [ebx]"))
        self.assertEqual(at[0x474034],("mov","dword ptr [esi + 8], edx"))
        self.assertEqual(at[0x47404E],("push","0x641210"))
        self.assertEqual(at[0x474055],("call","0x4098f0"))
        self.assertEqual(at[0x4740C9],("cmp","edx, eax"))
        self.assertEqual(at[0x4740CB],("jge","0x4740e9"))
        self.assertEqual(at[0x4740EA],("push","0x6411c4"))
        self.assertEqual(at[0x4740FD],("dec","ecx"))
        self.assertEqual(at[0x4740FE],("sub","esi, 0xc"))
        self.assertEqual(at[0x474131],("mov","dword ptr [edx + 0x1b26c], ecx"))

    def test_adjustments_use_destination_active_byte_and_x87_order_and_constant(self):
        at=self.at(0x42AD80,0x42AE77)
        self.assertEqual(at[0x42ADAD],("mov","dword ptr [esp + 0x28], 0x12"))
        self.assertEqual(at[0x42ADB5],("cmp","byte ptr [ecx], 0"))
        self.assertEqual(at[0x42ADB8],("je","0x42ae51"))
        self.assertEqual(at[0x42AE3C],("fsub","st(1)"))
        self.assertEqual(at[0x42AE3E],("fimul","dword ptr [esp + 0x30]"))
        self.assertEqual(at[0x42AE44],("fmul","qword ptr [0x5a89e8]"))
        self.assertEqual(at[0x42AE4A],("fadd","st(1)"))
        self.assertEqual(at[0x42AE4C],("fstp","qword ptr [edx + 0x10]"))
        self.assertEqual(at[0x42AE5B],("add","ecx, 0x18"))
        self.assertEqual(struct.unpack("<d",self.read(0x5A89E8,8))[0],0.01)
