"""Original425a30 resource selection, native unwinds, and legacy delimited get."""
import ctypes
from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

import pefile
from server.petz.assets import PeFile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original evidence")
class NativeLnzClothingResourceEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pe = PeFile(Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe")
        if sha256(cls.pe.data).hexdigest() != "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab":
            raise AssertionError("Clothing resources require the verified executable")

    def read(self, address, count):
        start = self.pe.rva_offset(address - 0x400000, count)
        return self.pe.data[start:start + count]

    def test_complete_loader_constructor_destructor_and_module_flag_bodies(self):
        for start, end, digest in (
            (0x425A30, 0x425E56, "a4fb58388bd39e417f4bf5260eb270fab9f588981be20ae01354af3c2fd876e8"),
            (0x425E60, 0x425F0C, "fcc5992f0594de936e8a7cb3213606665464da6caf6b570e58616c599558b4dd"),
            (0x425F70, 0x426063, "813fd6cbf5d9fb8a491af35accce486ac34ff1ed63d294591e65e3faa4152f81"),
            (0x575010, 0x575013, "4bc724f3b1d0caf4fe369c18cba3102e6c4ea057f63fe1587e3973134a7f755e"),
        ):
            with self.subTest(start=hex(start)):
                self.assertEqual(sha256(self.read(start, end - start)).hexdigest(), digest)
        self.assertEqual(self.read(0x425DDC, 2), b"\x75\xe3")  # JNE425dc1: repeat mismatches
        self.assertEqual(self.read(0x425DCD, 3), bytes.fromhex("ff500c"))
        self.assertEqual(self.read(0x425DD0, 2), bytes.fromhex("84c0"))  # test AL, not entire result
        for address in (0x425D1B, 0x425E3D):
            self.assertEqual(self.read(address, 3), bytes.fromhex("c20c00"))
        self.assertEqual(self.read(0x575010, 3), bytes.fromhex("33c0c3"))

    def test_exact_categories_species_seeds_vtables_and_delimited_imports(self):
        names = ["Shirt", "Pant", "Sock_FrontL", "Sock_FrontR", "Sock_BackL", "Sock_BackR",
                 "Tail", "Hat", "Hat2", "NoseThing", "NoseThing2", "Glasses", "EarringL", "EarringR",
                 "EarringL2", "EarringR2", "Pant_Long"]
        addresses = struct.unpack("<17I", self.read(0x63BFF4, 68))
        for address, name in zip(addresses, names, strict=True):
            self.assertEqual(self.read(address, len(name) + 1), name.encode() + b"\0")
        self.assertEqual(self.read(0x63C1AC, 5), b"none\0")
        self.assertEqual(struct.unpack("<3i", self.read(0x5A8948, 12)), (3, 2, 5))
        self.assertEqual(struct.unpack("<4I", self.read(0x5A89AC, 16)), (0x4265F0, 0x426980, 0x4265E0, 0x426FA0))
        self.assertEqual(struct.unpack("<4I", self.read(0x5A898C, 16)), (0x4267A0, 0x4269A0, 0x426790, 0x427EF0))
        self.assertEqual(self.read(0x63C248, 16), b"[Flat Clothing]\0")
        self.assertEqual(self.read(0x63C238, 15), b"[Add Clothing]\0")
        self.assertEqual(self.read(0x425AFF, 6), bytes.fromhex("8d95e0fcffff"))  # category EBP-320
        self.assertEqual(self.read(0x425A8C, 6), bytes.fromhex("8d8de0fdffff"))  # section EBP-220,256 bytes later
        self.assertEqual(self.read(0x425B68, 2), b"\x6a\x40")
        self.assertEqual(self.read(0x425BD0, 5), bytes.fromhex("6880000000"))
        pe = pefile.PE(data=self.pe.data)
        imports = {entry.address: entry.name for library in pe.DIRECTORY_ENTRY_IMPORT for entry in library.imports}
        self.assertEqual(imports[0x5A72A0], b"??5istream@@QAEAAV0@AAD@Z")
        self.assertEqual(imports[0x5A72A8], b"?get@istream@@IAEAAV1@PADHH@Z")
        self.assertEqual(imports[0x5A72A4], b"_mtlock")
        self.assertEqual(imports[0x5A72AC], b"?unlock@ios@@QAAXXZ")

    def test_twelve_unwind_states_and_inner_catch_all_delete_then_rethrow(self):
        self.assertEqual(self.read(0x594F58, 5), bytes.fromhex("b850835d00"))
        self.assertEqual(struct.unpack("<7I", self.read(0x5D8350, 28)),
                         (0x19930520, 12, 0x5D8370, 1, 0x5D83D0, 0, 0))
        entries = [struct.unpack("<iI", self.read(0x5D8370 + i * 8, 8)) for i in range(12)]
        self.assertEqual(entries, [(-1, 0x594EE0), (0, 0x594EEB), (1, 0x594EF6), (-1, 0x594F01),
                                   (3, 0x594F0C), (3, 0x594F24), (-1, 0x594F2C), (6, 0x594F37),
                                   (7, 0x594F42), (5, 0), (9, 0x594F4D), (5, 0)])
        self.assertEqual(struct.unpack("<5I", self.read(0x5D83D0, 20)), (9, 10, 11, 1, 0x5D83E8))
        self.assertEqual(struct.unpack("<4I", self.read(0x5D83E8, 16)), (0, 0, 0, 0x425E40))
        self.assertEqual(self.read(0x425E49, 4), bytes.fromhex("6a01ff12"))  # library virtual deleting destructor(1)
        self.assertEqual(self.read(0x425E4D, 4), bytes.fromhex("6a006a00"))  # rethrow(nullptr,nullptr)
        self.assertEqual(0x425E51 + 5 + struct.unpack("<i", self.read(0x425E52, 4))[0], 0x5942C0)


@unittest.skipUnless(os.name == "nt", "Installed x86 legacy CRT evidence")
class NativeClothingDelimitedCrtEvidenceTests(unittest.TestCase):
    def test_complete_pinned_protected_get(self):
        path = Path(os.environ.get("WINDIR", r"C:\Windows")) / "SysWOW64" / "msvcirt.dll"
        pe = pefile.PE(str(path))
        if sha256(pe.__data__).hexdigest() != "12a36542e49ee41867396f66a7eae0b67971e3b133d1fbd1e95747dce7765423":
            self.skipTest("Version-specific x86 CRT evidence")
        self.assertEqual(sha256(pe.get_data(0x6970, 0xBB)).hexdigest(),
                         "94278704dcb72655e382699acf954576a274fa280290f6ca3e7784e0d594f6e2")
        self.assertEqual(pe.get_data(0x697C, 2), b"\x6a\x01")  # unformatted ipfx(1)
        self.assertEqual(pe.get_data(0x6990, 1), b"\x4b")  # capacity-1
        self.assertEqual(pe.get_data(0x69D2, 4), bytes.fromhex("837e0400"))  # delimiter consumed only when mode!=0
        self.assertEqual(pe.get_data(0x6A1A, 4), bytes.fromhex("c6040700"))  # terminator even if prefix failed


@unittest.skipUnless(os.name == "nt" and ctypes.sizeof(ctypes.c_void_p) == 8, "x64 CRT corroboration")
class NativeClothingDelimitedRuntimeTests(unittest.TestCase):
    def test_live_legacy_get_consumes_delimiter_but_not_full_buffer_tail(self):
        library = ctypes.CDLL(str(Path(os.environ.get("WINDIR", r"C:\Windows")) / "System32" / "msvcirt.dll"))
        pointer = ctypes.c_void_p
        def function(name, arguments, result=pointer):
            value = getattr(library, name); value.argtypes = arguments; value.restype = result; return value
        construct = function("??0istrstream@@QEAA@PEAD@Z", [pointer, pointer, ctypes.c_int])
        get = function("?get@istream@@IEAAAEAV1@PEADHH@Z", [pointer, pointer, ctypes.c_int, ctypes.c_int])
        peek = function("?peek@istream@@QEAAHXZ", [pointer], ctypes.c_int)
        rdstate = function("?rdstate@ios@@QEBAHXZ", [pointer], ctypes.c_int)
        clear = function("?clear@ios@@QEAAXH@Z", [pointer, ctypes.c_int], None)
        destroy = function("??1istrstream@@UEAA@XZ", [pointer], None)
        destroy_ios = function("??1ios@@UEAA@XZ", [pointer], None)
        cases = [(b"abc|Z", 64, 0, b"abc", 0, ord("Z")), (b"|Z", 64, 0, b"", 0, ord("Z")),
                 (b"a" * 63 + b"|Z", 64, 0, b"a" * 63, 0, ord("|")),
                 (b"b" * 127 + b"|Z", 128, 0, b"b" * 127, 0, ord("|")),
                 (b"abc", 64, 0, b"abc", 1, -1), (b"", 64, 0, b"", 3, -1),
                 (b"abc|Z", 64, 2, b"", 2, -1)]
        for source, capacity, initial, expected, flags, following in cases:
            with self.subTest(source=source, capacity=capacity, initial=initial):
                storage = ctypes.create_string_buffer(512); backing = ctypes.create_string_buffer(source)
                address = ctypes.addressof(storage); construct(address, backing, 1)
                table = pointer.from_address(address).value
                ios = address + ctypes.c_int.from_address(table + 4).value
                output = ctypes.create_string_buffer(b"x" * capacity, capacity + 1)
                try:
                    if initial: clear(ios, initial)
                    ctypes.c_int.from_address(address + 8).value += 1  # x64 equivalent of original istream+4
                    get(address, output, capacity, ord("|"))
                    self.assertEqual((output.value, rdstate(ios)), (expected, flags))
                    self.assertEqual(peek(address), following)
                    self.assertEqual(ctypes.c_int.from_address(address + 8).value, 0)
                finally:
                    destroy(ios); destroy_ios(ios)


if __name__ == "__main__":
    unittest.main()
