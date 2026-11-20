"""Original adjustment constructor, storage, stream imports, and unwind evidence."""

from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

from capstone import Cs, CS_ARCH_X86, CS_MODE_32
import pefile

from server.petz.assets import PeFile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original evidence")
class NativeLnzClothingLoadingEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        data = (Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe").read_bytes()
        if sha256(data).hexdigest() != "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab":
            raise AssertionError("Clothing loading requires the verified original executable")
        cls.pe = pefile.PE(data=data)
        cls.decoder = Cs(CS_ARCH_X86, CS_MODE_32)

    @classmethod
    def tearDownClass(cls):
        cls.pe.close()

    def read(self, address, size):
        return self.pe.get_data(address - 0x400000, size)

    def body(self, first, last):
        return list(self.decoder.disasm(self.read(first, last - first), first))

    def test_complete_constructor_initializer_category_table_and_unwind(self):
        for address, size, digest in (
            (0x42AA50, 0x260, "64a8e42bee0b4db386d08e9e7a2c2c363a062b1c2e695b99d541d73c9df363a2"),
            (0x42ACB0, 0x1A, "97a37cf6272a563ac02fd7cea8ac76285655222e6581d6779329902dc1b90269"),
            (0x63BFF0, 72, "34407abcfbd3365d14bb56aba200803cdc32e9e21f9d437d3790b261319efd65"),
            (0x595420, 0x29, "f5d61de66486a1b2bb95fc6c5e0c98d1bd6067a446ebea499d2d180f09d16448"),
            (0x5D8868, 0x30, "ddb0196e9d3cd179c9a419efd5ef3cd39695397255a625391a539a3cab6b4afd"),
        ):
            self.assertEqual(sha256(self.read(address, size)).hexdigest(), digest)
        last = self.body(0x42AA50, 0x42ACB0)[-1]
        self.assertEqual((last.address, last.mnemonic, last.op_str), (0x42ACAD, "ret", "4"))
        self.assertEqual(struct.unpack("<7I", self.read(0x5D8868, 28)),
                         (0x19930520, 2, 0x5D8888, 0, 0, 0, 0))
        self.assertEqual(struct.unpack("<iIiI", self.read(0x5D8888, 16)),
                         (-1, 0x595420, -1, 0x59543E))
        # No catch entries and no allocation destructor: only temporary stream
        # cleanup;470570's outer allocation unwind owns the receiver's free.

    def test18_records_initialize_only_active_xyz_and_double_leaving_padding_untouched(self):
        body = self.body(0x42ACB0, 0x42ACCA)
        self.assertEqual([(i.mnemonic, i.op_str) for i in body], [
            ("mov", "eax, ecx"), ("xor", "ecx, ecx"), ("mov", "byte ptr [eax], cl"),
            ("mov", "dword ptr [eax + 4], ecx"), ("mov", "dword ptr [eax + 8], ecx"),
            ("mov", "dword ptr [eax + 0xc], ecx"), ("mov", "dword ptr [eax + 0x10], ecx"),
            ("mov", "dword ptr [eax + 0x14], 0x3ff00000"), ("ret", ""),
        ])
        self.assertEqual(struct.unpack("<d", struct.pack("<II", 0, 0x3FF00000))[0], 1.0)
        at = {i.address: (i.mnemonic, i.op_str) for i in self.body(0x42AA50, 0x42ACB0)}
        self.assertEqual(at[0x42AA7E], ("mov", "edi, 0x12"))
        self.assertEqual(at[0x42AA85], ("call", "0x42acb0"))
        self.assertEqual(at[0x42AA8A], ("add", "esi, 0x18"))
        self.assertEqual(at[0x42AA8E], ("jne", "0x42aa83"))
        self.assertEqual(at[0x42AA97], ("lea", "ecx, [eax + 0x17c]"))
        self.assertEqual(at[0x42AAA1], ("call", "0x433050"))
        self.assertEqual(18 * 24, 0x1B0)

    def test_exact_case_sensitive_category_table_skips_slot0_and_missing_name_reaches18(self):
        pointers = struct.unpack("<18I", self.read(0x63BFF0, 72))
        self.assertEqual(pointers[0], 0)
        names = [self.pe.get_string_at_rva(pointer - 0x400000) for pointer in pointers[1:]]
        self.assertEqual(names, [
            b"Shirt", b"Pant", b"Sock_FrontL", b"Sock_FrontR", b"Sock_BackL", b"Sock_BackR",
            b"Tail", b"Hat", b"Hat2", b"NoseThing", b"NoseThing2", b"Glasses",
            b"EarringL", b"EarringR", b"EarringL2", b"EarringR2", b"Pant_Long",
        ])
        at = {i.address: (i.mnemonic, i.op_str) for i in self.body(0x42AB54, 0x42ABB0)}
        for address, expected in {
            0x42AB54: ("mov", "edi, ebx"),  # EBX=1 before row loop.
            0x42AB56: ("mov", "ebp, 0x63bff4"),
            0x42AB69: ("cmp", "dl, byte ptr [esi]"),
            0x42AB76: ("cmp", "dl, byte ptr [esi + 1]"),
            0x42AB90: ("je", "0x42ab9e"),
            0x42AB92: ("add", "ebp, 4"),
            0x42AB95: ("inc", "edi"),
            0x42AB96: ("cmp", "ebp, 0x63c038"),
            0x42AB9C: ("jb", "0x42ab5b"),
            0x42ABA2: ("lea", "eax, [edi + edi*2]"),
            0x42ABA5: ("lea", "ebp, [ecx + eax*8]"),
        }.items():
            self.assertEqual(at[address], expected)
        self.assertEqual(1 + (0x63C038 - 0x63BFF4) // 4, 18)

    def test_name_int_double_imports_record_offsets_and_publication_after_extraction(self):
        imports = {item.address: (library.dll, item.name)
                   for library in self.pe.DIRECTORY_ENTRY_IMPORT for item in library.imports}
        self.assertEqual(imports[0x5A729C], (b"MSVCIRT.dll", b"??5istream@@QAEAAV0@PAD@Z"))
        self.assertEqual(imports[0x5A728C], (b"MSVCIRT.dll", b"??5istream@@QAEAAV0@AAH@Z"))
        self.assertEqual(imports[0x5A7270], (b"MSVCIRT.dll", b"??5istream@@QAEAAV0@AAN@Z"))
        body = self.body(0x42AA50, 0x42ACB0)
        calls = [(i.address, i.op_str) for i in body if i.mnemonic == "call"]
        self.assertEqual([pair for pair in calls if pair[1] in (
            "dword ptr [0x5a729c]", "dword ptr [0x5a728c]", "dword ptr [0x5a7270]",
        )], [(0x42AB14, "dword ptr [0x5a729c]"), (0x42ABB0, "dword ptr [0x5a728c]"),
             (0x42ABC7, "dword ptr [0x5a728c]"), (0x42AC0C, "dword ptr [0x5a728c]"),
             (0x42AC52, "dword ptr [0x5a7270]")])
        at = {i.address: (i.mnemonic, i.op_str) for i in body}
        self.assertEqual(at[0x42AB08], ("lea", "ecx, [esp + 0x84]"))
        self.assertEqual(at[0x42ABAC], ("lea", "edi, [ebp + 4]"))
        self.assertEqual(at[0x42ABC1], ("lea", "edx, [edi + 4]"))
        self.assertEqual(at[0x42AC06], ("add", "edi, 8"))
        self.assertEqual(at[0x42AC4C], ("lea", "eax, [ebp + 0x10]"))
        self.assertEqual(at[0x42AC5C], ("mov", "byte ptr [ebp], bl"))
        self.assertEqual(at[0x42AC87], ("jne", "0x42aab6"))
        self.assertEqual(at[0x42AC91], ("pop", "ebp"))
        self.assertEqual(at[0x42AC96], ("mov", "ecx, dword ptr [esp + 0x180]"))
        # With EBP pushed during rows, saved exception-chain data is at+184;
        # the char scratch begins+84, leaving256 bytes before the saved chain.
        self.assertEqual(0x180 + 4 - 0x84, 256)

    def test_full_clothing_remains_a_distinct_resource_loading_and_polymorphic_dependency(self):
        # Pin the inspected bodies without claiming these are implemented by
        # the adjustment constructor. Nonempty clothing is not a success stub.
        for address, size, digest in (
            (0x429820, 0x3E0, "0793663e7dc5d024332b13ed88526098e917940cddd4eada6e87929365fb79ab"),
            (0x425A30, 0x426, "a4fb58388bd39e417f4bf5260eb270fab9f588981be20ae01354af3c2fd876e8"),
            (0x429060, 0x2D0, "175cdd443367d28a11b1ba46c64a316ff36062ada2caa2ba56c7a7f630cfdc99"),
            (0x429330, 0x273, "41027d0c554cd9ad583fe2239487acedfb3f3da57fed1115fbd8bf879998594f"),
        ):
            self.assertEqual(sha256(self.read(address, size)).hexdigest(), digest)
        self.assertEqual(self.pe.get_string_at_rva(0x63C248 - 0x400000), b"[Flat Clothing]")
        self.assertEqual(self.pe.get_string_at_rva(0x63C238 - 0x400000), b"[Add Clothing]")
        calls = [i.op_str for i in self.body(0x429820, 0x429C00) if i.mnemonic == "call"]
        self.assertEqual(calls.count("0x425a30"), 2)
        self.assertEqual(calls.count("0x429330"), 2)
        self.assertEqual(calls.count("0x429060"), 2)
        self.assertEqual(struct.unpack("<7I", self.read(0x5D87B0, 28)),
                         (0x19930520, 19, 0x5D87D0, 0, 0, 0, 0))

    def test_verified_original_bulldog_adjustment_row(self):
        pe = PeFile(Path(os.environ["PETZ_GAME_DIR"]) / "Resource" / "Dogz" / "Bulldog.dog")
        self.assertEqual(sha256(pe.data).hexdigest(),
                         "38465d4fa42aeebf72b96fc8ccdd52bddb97fc0a250928f18a00757e18077d33")
        resources = [r for r in pe.resources if (r.kind, r.name, r.language) == ("LNZ", "BD", "1033")]
        self.assertEqual(len(resources), 1)
        resource = resources[0]
        self.assertEqual((resource.offset, resource.size), (45120, 18554))
        data = pe.data[resource.offset:resource.offset + resource.size]
        self.assertEqual(sha256(data).hexdigest(),
                         "8bc48c882452663ac8a027ce851de3f0365b0773c670d884aa4f3a0d1f42bf53")
        start = data.index(b"[Adjust Clothing]") + 17
        end = data.find(b"[", start)
        if end < 0:
            end = len(data)
        rows = [line.split(b";")[0].strip() for line in data[start:end].splitlines()]
        self.assertEqual([row for row in rows if row], [b"Hat     0,0,0      1.1"])


if __name__ == "__main__":
    unittest.main()
