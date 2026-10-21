"""Original flat clothing parser, stack, vector and real CLZ fixture evidence."""

from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

from capstone import Cs, CS_ARCH_X86, CS_MODE_32
import pefile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original evidence")
class NativeLnzClothingFlatEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.root = Path(os.environ["PETZ_GAME_DIR"])
        data = (cls.root / "Petz 5.exe").read_bytes()
        if sha256(data).hexdigest() != "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab":
            raise AssertionError("Flat clothing requires the verified original executable")
        cls.pe = pefile.PE(data=data)
        cls.decoder = Cs(CS_ARCH_X86, CS_MODE_32)

    @classmethod
    def tearDownClass(cls):
        cls.pe.close()

    def read(self, address, size):
        return self.pe.get_data(address - 0x400000, size)

    def at(self, first=0x426FA0, last=0x427573):
        return {i.address: (i.mnemonic, i.op_str)
                for i in self.decoder.disasm(self.read(first, last-first), first)}

    def test_full_parser_category_and_unwind_bytes(self):
        for first, last, digest in (
            (0x426FA0, 0x427573, "1aba7c7318006570785e521738cbe5ad2e4c855def793b5900da1adf6ac53c4e"),
            (0x425950, 0x4259A6, "33212f989bd021f84eea85d0b762eeaf87b5d71d442485c0b523825345f2b165"),
            (0x427580, 0x42759C, "188834fbb1e3021a86982525b2bea9de6cc7a19c30834cdec8712308edc427bf"),
            (0x5951C0, 0x595251, "29cd20bfc16a85bfe25234df797d5fb3542b98d25fe8e62432af120bae2d5e69"),
            (0x472A80, 0x472DAD, "e905e6f4400eb0617ec303fbf3a36b1772d932c0134e2ac69cde24bdedf0c185"),
            (0x42CCB0, 0x42CE00, "4805e4faaf1b961374b6f28734f7e9c89b4a6aefc58d0ed172221a30063bd392"),
            (0x42CE00, 0x42CF70, "472261263f3db7df26859a5885ae37bb01e8962b3a9266813bc7f1b20778182b"),
            (0x42D210, 0x42D360, "2317cb682d65f22400a23f007c4614ea7287a77ec868249e1b86d156235bba72"),
        ):
            with self.subTest(first=hex(first)):
                self.assertEqual(sha256(self.read(first,last-first)).hexdigest(), digest)

    def test_reset_precedes_category_read_and_texture_clear_precedes_false(self):
        at = self.at()
        expected = {
            0x426FE1: ("call", "0x42d1a0"), 0x426FFF: ("call", "0x42d1a0"),
            0x42701D: ("call", "0x519180"), 0x42703B: ("call", "0x519180"),
            0x427052: ("call", "0x433050"), 0x42705F: ("mov", "dword ptr [ebp + 4], edi"),
            0x427062: ("call", "0x42b1d0"), 0x427069: ("je", "0x4271f5"),
            0x427087: ("call", "0x425950"), 0x427093: ("mov", "dword ptr [ebp + 4], eax"),
            0x4270A6: ("call", "0x46dfc0"), 0x4270B0: ("call", "0x433050"),
            0x4271F5: ("xor", "al, al"), 0x427556: ("mov", "al, 1"),
            0x427570: ("ret", "8"),
        }
        for address, instruction in expected.items():
            self.assertEqual(at[address], instruction)
        imports = {symbol.address: (entry.dll, symbol.name)
                   for entry in self.pe.DIRECTORY_ENTRY_IMPORT for symbol in entry.imports}
        self.assertEqual(imports[0x5A7350], (b"MSVCRT.dll", b"_stricmp"))
        self.assertEqual(self.read(0x63C258,4), b"end\0")
        for address in (0x427075,0x4270CB,0x4272E7,0x427413):
            self.assertEqual(at[address], ("call", "dword ptr [0x5a7350]"))

    def test_case_sensitive_category_table_has_seventeen_entries_unknown_is_eighteen(self):
        pointers = struct.unpack("<17I", self.read(0x63BFF4,68))
        self.assertEqual([self.pe.get_string_at_rva(p-0x400000).decode("ascii") for p in pointers],
                         ["Shirt","Pant","Sock_FrontL","Sock_FrontR","Sock_BackL","Sock_BackR",
                          "Tail","Hat","Hat2","NoseThing","NoseThing2","Glasses",
                          "EarringL","EarringR","EarringL2","EarringR2","Pant_Long"])
        at=self.at(0x425950,0x4259A6)
        self.assertEqual(at[0x425958],("mov","ebp, 1"))
        self.assertEqual(at[0x42596A],("cmp","bl, byte ptr [esi]"))
        self.assertEqual(at[0x425996],("inc","ebp"))
        self.assertEqual(at[0x425997],("cmp","edi, 0x63c038"))
        self.assertEqual(at[0x4259A0],("mov","eax, ebp"))

    def test_part_retained_stack_fields_color_copy_and_cleanup_order(self):
        at=self.at()
        self.assertEqual(at[0x426FB5],("sub","esp, 0x14c"))
        # The earlier stack+18 zero occurs with two pushed args: it initializes
        # base stack+10 EH flags, not the later stack+18 paint-parent scratch.
        self.assertEqual(at[0x426FD3],("push","eax"))
        self.assertEqual(at[0x426FD6],("push","ecx"))
        self.assertEqual(at[0x426FDD],("mov","dword ptr [esp + 0x18], edi"))
        for address in (0x427158,0x42716C,0x427180,0x427194,0x4271A8,0x4271BC,0x4271D0,0x4271E4):
            self.assertEqual(at[address],("call","esi"))
        self.assertEqual(at[0x427144],("lea","ecx, [esp + 0x1c]"))
        self.assertEqual(at[0x427179],("lea","eax, [esp + 0x28]"))
        self.assertEqual(at[0x4271DD],("lea","edx, [esp + 0x3c]"))
        self.assertEqual(at[0x42726A],("mov","dword ptr [esp + 0x24], eax"))
        self.assertEqual(at[0x42726E],("call","0x42ce00"))
        self.assertEqual(at[0x42727A],("call","0x42be80"))
        self.assertEqual(at[0x427295],("call","0x48ad00"))
        self.assertEqual(at[0x4272AC],("call","dword ptr [0x5a72b0]"))
        self.assertEqual(at[0x4272B9],("call","dword ptr [0x5a72cc]"))
        self.assertEqual([at[address][1] for address in (0x4271EE,0x427203,0x42720F,0x42721B)],
                         ["eax, 0xf4","eax, 0xf5","eax, 0xf8","eax, 7"])

    def test_paint_parent_search_has_no_missing_parent_guard_and_publishes_before_parse(self):
        at=self.at()
        self.assertEqual(at[0x427336],("lea","eax, [esp + 0x18]"))
        self.assertEqual(at[0x427352],("mov","ecx, dword ptr [ebp + 0xe4]"))
        self.assertEqual(at[0x427361],("mov","edx, dword ptr [ebp + 0xe0]"))
        self.assertEqual(at[0x42736B],("cmp","dword ptr [edx], edi"))
        self.assertEqual(at[0x42736D],("je","0x427377"))
        self.assertEqual(at[0x427370],("add","edx, 0x30"))
        self.assertEqual(at[0x427375],("jl","0x42736b"))
        self.assertEqual(at[0x427377],("mov","edx, dword ptr [ebp + 0xe0]"))
        self.assertEqual(at[0x427389],("mov","eax, dword ptr [ecx + edx + 0x28]"))
        self.assertEqual(at[0x427395],("call","0x42c830"))
        self.assertEqual(at[0x4273A4],("mov","dword ptr [edi + 4], ebp"))
        self.assertEqual(at[0x4273B7],("call","0x42ca90"))
        self.assertEqual(at[0x4273C3],("call","0x474230"))

    def test_line_full_raw_copy_and_exact_shrink_order(self):
        at=self.at()
        self.assertEqual(at[0x427468],("push","0x64"))
        self.assertEqual(at[0x42746E],("push","0"))
        self.assertEqual(at[0x427484],("mov","dword ptr [esp + 0x168], 0xffffffff"))
        self.assertEqual(at[0x42748F],("call","0x472a80"))
        self.assertEqual(at[0x42749D],("call","0x42d290"))
        self.assertEqual(at[0x4274A2],("mov","ecx, 0xb"))
        self.assertEqual(at[0x4274A7],("lea","esi, [esp + 0x130]"))
        self.assertEqual(at[0x4274BB],("rep movsd","dword ptr es:[edi], dword ptr [esi]"))
        self.assertEqual(at[0x427501],("call","0x42ccb0"))
        self.assertEqual(at[0x42751D],("call","0x42d210"))
        self.assertEqual(at[0x427543],("call","0x42c6f0"))
        self.assertEqual(at[0x427548],("mov","eax, dword ptr [ebp + 0xe4]"))

    def test_seven_unwind_states_only_destroy_local_streams_and_temporary_part(self):
        self.assertEqual(struct.unpack("<7I",self.read(0x5D8668,28)),(0x19930520,7,0x5D8688,0,0,0,0))
        self.assertEqual(list(struct.iter_unpack("<iI",self.read(0x5D8688,56))),
                         [(-1,0x5951C0),(-1,0x5951DE),(1,0x5951E9),(-1,0x5951F4),
                          (-1,0x595212),(-1,0x59521D),(-1,0x59523B)])
        at=self.at(0x5951C0,0x595251)
        self.assertEqual(at[0x5951EF],("jmp","0x427580"))
        for address in (0x5951E4,0x595218,0x595241):
            self.assertEqual(at[address],("jmp","0x427ec0"))
        for address in (0x5951D7,0x59520B,0x595234):
            self.assertEqual(at[address],("jmp","dword ptr [0x5a72cc]"))

    def test_original_clz_resources_have_real_species_rows_duplicate_ids_paint_and_lines(self):
        fixtures=(
            ("Argyle Sweater.clo","CLOT_SWEATERARGILE",18632,1701,
             "45915aa92950b30548eba690d0e6e66824bc12280bad3ee208726485dbbb7e8e",
             "cac2e75b25b0a1bfa47a4d9cb5e62d28e360496b0abbc399c001e9ce292d8d28"),
            ("Reindeer Sweater.clo","CLOT_SWEATERREINDEER",17264,1866,
             "6b7ddf791ff17960485b417fe2356aebb55608099cc3e4a3bca4e4f3c952c4c6",
             "018d4a8def13ef955353fcd351ed6fb828ada0b32c214141b09a83c25aa4f4fd"),
            ("Sphinx Pants ArabHost.clo","CLOT_PANTSSXARABHOST",28752,1683,
             "d768242c6082ef138b8f779d14ebcfa38ae72327034be5ca99c81b6a6cf43643",
             "a1741b115ca27444e16086deaefadae3fe60a1ab3e0df827e90e9276161060ef"),
        )
        payloads={}
        for name,resource_name,offset,size,file_hash,resource_hash in fixtures:
            raw=(self.root/"Resource"/"Clothes"/name).read_bytes()
            self.assertEqual(sha256(raw).hexdigest(),file_hash)
            with pefile.PE(data=raw) as pe:
                matches=[lang for kind in pe.DIRECTORY_ENTRY_RESOURCE.entries if str(kind.name)=="CLZ"
                         for entry in kind.directory.entries if str(entry.name)==resource_name
                         for lang in entry.directory.entries]
                self.assertEqual(len(matches),1)
                self.assertEqual(matches[0].id,1033)
                info=matches[0].data.struct
                self.assertEqual((pe.get_offset_from_rva(info.OffsetToData),info.Size),(offset,size))
            payloads[name]=raw[offset:offset+size]
            self.assertEqual(sha256(payloads[name]).hexdigest(),resource_hash)
            self.assertIn(b"[Flat Clothing]",payloads[name])
            self.assertIn(b"#2.A",payloads[name])
            self.assertIn(b"#1",payloads[name])
        reindeer=payloads["Reindeer Sweater.clo"].decode("ascii")
        # Read actual data rows independently of runtime parsing; comments are
        # irrelevant to these fixture facts, not a replacement directive parser.
        rows=[line.split(";",1)[0].split() for line in reindeer.splitlines()]
        self.assertEqual(sum(row[:1]==["13"] for row in rows),2)
        self.assertEqual(sum(row[:1]==["36"] for row in rows),2)
        self.assertTrue(any(row[:3]==["50","82","-.1,.9,-.7"] for row in rows))
        sphinx_rows=[line.split(";",1)[0].split()
                     for line in payloads["Sphinx Pants ArabHost.clo"].decode("ascii").splitlines()]
        self.assertIn(["3","2","2","-1","35,","35,","100","90","1,","0,"],sphinx_rows)
