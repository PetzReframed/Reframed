"""EXE call-site and separately identified installed CRT row-scanner evidence."""

import ctypes
from hashlib import sha256
import os
from pathlib import Path
import unittest

from capstone import Cs, CS_ARCH_X86, CS_MODE_32
import pefile


CRT_SHA256 = "12a36542e49ee41867396f66a7eae0b67971e3b133d1fbd1e95747dce7765423"


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original evidence")
class NativeLnzTextureRowEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.game = pefile.PE(str(Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe"))
        if sha256(cls.game.__data__).hexdigest() != (
            "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab"
        ):
            raise AssertionError("Row call sites require the verified original executable")

    def test_path_mode_and_end_are_extracted_before_optional_dimensions(self):
        instructions = list(Cs(CS_ARCH_X86, CS_MODE_32).disasm(self.game.get_data(0x6E035, 308), 0x46E035))
        calls = [(i.address, i.op_str) for i in instructions if i.mnemonic == "call"]
        self.assertEqual(calls, [
            (0x46E04E, "dword ptr [0x5a7290]"),  # ios
            (0x46E065, "dword ptr [0x5a7294]"),  # istrstream(char*)
            (0x46E092, "dword ptr [0x5a729c]"),  # >> char*
            (0x46E0A0, "esi"),                  # >> int
            (0x46E0B1, "dword ptr [0x5a7398]"),  # _strnicmp(..., 3)
            (0x46E101, "dword ptr [0x5a7298]"),  # ws
            (0x46E120, "esi"),                  # >> width
            (0x46E12D, "dword ptr [0x5a72f0]"),  # >> ws manipulator
            (0x46E145, "dword ptr [0x5a72a0]"),  # >> char
            (0x46E156, "dword ptr [0x5a7288]"),  # putback
            (0x46E163, "dword ptr [0x5a728c]"),  # >> height
        ])
        self.assertEqual(self.game.get_data(0x6E035, 17).hex(), "b8000100008d4c243c8944241c89442418")
        self.assertEqual(self.game.get_data(0x6E14B, 17).hex(), "8b4424283c2c7409508bceff1588725a00")

    def test_istrstream_then_ios_destruction_and_native_stack_reuse(self):
        self.assertEqual(
            self.game.get_data(0x6E23B, 83).hex(),
            "8d4c243cc7842498010000ffffffffff15b0725a008d4c243cff15cc725a008b4c2424"
            "e8ed4dfcff8bf085f60f85c6fdffffeb1f8d4c243cc7842498010000ffffffffff15b0725a00"
            "8d4c243cff15cc725a00",
        )
        # Loop target46e033 clears EBP and resets only width/height at46e035;
        # mode[esp+20] and path[esp+8c] are not cleared between rows.
        self.assertEqual(self.game.get_data(0x6E033, 19).hex(), "33edb8000100008d4c243c8944241c89442418")
        imports = {
            item.address: (library.dll, item.name)
            for library in self.game.DIRECTORY_ENTRY_IMPORT
            for item in library.imports
        }
        self.assertEqual(imports[0x5A728C], (b"MSVCIRT.dll", b"??5istream@@QAEAAV0@AAH@Z"))
        self.assertEqual(imports[0x5A7294], (b"MSVCIRT.dll", b"??0istrstream@@QAE@PAD@Z"))
        self.assertEqual(imports[0x5A7398], (b"MSVCRT.dll", b"_strnicmp"))


@unittest.skipUnless(os.name == "nt", "Installed Windows CRT evidence")
class InstalledX86LegacyCrtEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        path = Path(os.environ.get("WINDIR", r"C:\Windows")) / "SysWOW64" / "msvcirt.dll"
        if not path.is_file():
            raise unittest.SkipTest("Installed x86 MSVCIRT DLL not available")
        cls.crt = pefile.PE(str(path))
        if sha256(cls.crt.__data__).hexdigest() != CRT_SHA256:
            raise unittest.SkipTest("Evidence is version-specific: x86 MSVCIRT 7.0.26100.3323")

    def test_complete_reached_crt_bodies_are_separate_from_the_game_image(self):
        for rva, size, digest in (
            (0x5960, 96, "e32b2b23f2774b6230985d498856d807bd4951cd7be83ac75f74010e5fee0256"),
            (0x5E20, 104, "a5912d3df11106f751b0d8f6ab6d2d332494ca6c989b08950ddadfea0fda69dc"),
            (0x5C00, 73, "7c8cde3feed1414fc2cb73c560f87d0e2af05c62f03ca809f12f16b50a583633"),
            (0x91F0, 127, "c927014cdb8b4ef97ff8509a898bc03cb60eec317cae00e9d8ff9a0958377813"),
            (0x9780, 131, "02dc3f30cd51980576a587a40120a7f2f30b99b885c0282cd6b16f7b36464b19"),
            (0x6020, 188, "500fd4c062565ff7df450e748bf3dc610d2b541b54dfe841869a84f96b48dd8c"),
            (0x61B0, 101, "84e54979edca1594edffddfa87a6d86f50e012d15e7ff2d58f1d1c8fc5802379"),
            (0x6220, 216, "fb05ebd576d8096b2752177023994b5f559dd653c061508ca668687a7b8431db"),
            (0x6A40, 373, "e602c7aa0f361ff1324c3260d800e58c76b07a08331e8cf438d8e8cc56d3b61f"),
            (0x6BC0, 90, "44d6c66f8a1cad6ad5f58122ee3b1942cf2709fdb0b0ef5d3eb166309dfbb099"),
            (0x5C90, 71, "d5bb9042f45055e79aef9f9e53aea0f9252c0e4c80d203cd0fb7e60e292a2e60"),
            (0x6340, 90, "fc0ed1491f8173b4fbd3cd2fe4d57bf0917a4b224f35c390641e9baf55a5cfb2"),
            (0x96A0, 19, "1ea5d33144ff7998e253cfc9e6691b4b46025994f786e96323987815c8d260f6"),
        ):
            with self.subTest(rva=hex(rva)):
                self.assertEqual(sha256(self.crt.get_data(rva, size)).hexdigest(), digest)

    def test_byte_classification_strtol_autobase_limit_failure_and_overflow(self):
        imports = {
            item.address: item.name
            for library in self.crt.DIRECTORY_ENTRY_IMPORT
            for item in library.imports
        }
        for address, name in {
            0x100110BC: b"strtol", 0x100110C0: b"isxdigit",
            0x100110C4: b"isdigit", 0x100110C8: b"isspace",
        }.items():
            self.assertEqual(imports[address], name)
        # Initial ios flags zero, istream only adds skipws=1 (basefield stays 0).
        self.assertEqual(self.crt.get_data(0x5975, 3).hex(), "894624")
        self.assertEqual(self.crt.get_data(0x5E73, 5).hex(), "834c302401")
        # 15-byte scanner cap; failed digit scan sets failbit then rolls back.
        self.assertEqual(self.crt.get_data(0x6B35, 9).hex(), "83fb0f0f8c5fffffff")
        self.assertEqual(self.crt.get_data(0x6B4A, 16).hex(), "837df800753f8b068b4004834c300802")
        # int extractor writes strtol return unconditionally, without checking errno.
        self.assertEqual(self.crt.get_data(0x6BF6, 11).hex(), "ff15bc10011083c40c8907")


@unittest.skipUnless(os.name == "nt" and ctypes.sizeof(ctypes.c_void_p) == 8, "x64 native CRT corroboration")
class NativeCrtRowRuntimeTests(unittest.TestCase):
    """x64 execution corroborates (does not replace) the pinned x86 trace."""

    @classmethod
    def setUpClass(cls):
        path = Path(os.environ.get("WINDIR", r"C:\Windows")) / "System32" / "msvcirt.dll"
        if not path.is_file():
            raise unittest.SkipTest("Native x64 MSVCIRT unavailable")
        cls.library = ctypes.CDLL(str(path))

    def function(self, name, arguments, result=ctypes.c_void_p):
        function = getattr(self.library, name)
        function.argtypes = arguments
        function.restype = result
        return function

    def test_live_integer_scanner_not_modern_cpp_semantics(self):
        pointer = ctypes.c_void_p
        construct = self.function("??0istrstream@@QEAA@PEAD@Z", [pointer, pointer, ctypes.c_int])
        extract = self.function("??5istream@@QEAAAEAV0@AEAH@Z", [pointer, pointer])
        state = self.function("?rdstate@ios@@QEBAHXZ", [pointer], ctypes.c_int)
        destroy = self.function("??1istrstream@@UEAA@XZ", [pointer], None)
        destroy_ios = self.function("??1ios@@UEAA@XZ", [pointer], None)
        for data, expected, flags in (
            (b"010", 8, 1), (b"0x20", 32, 1), (b"bad", 0, 2),
            (b"+", 0, 2), (b"09", 0, 0), (b"0x", 0, 2),
            (b"2147483648", 2147483647, 1),
            (b"-2147483649", -2147483648, 1),
            (b"1234567890123456", 2147483647, 0), (b"", 256, 3),
        ):
            with self.subTest(data=data):
                storage = ctypes.create_string_buffer(512)
                line = ctypes.create_string_buffer(data)
                address = ctypes.addressof(storage)
                construct(address, line, 1)
                table = pointer.from_address(address).value
                ios = address + ctypes.c_int.from_address(table + 4).value
                try:
                    value = ctypes.c_int(256)
                    extract(address, ctypes.byref(value))
                    self.assertEqual((value.value, state(ios)), (expected, flags))
                finally:
                    destroy(ios)
                    destroy_ios(ios)

    def test_live_path_whitespace_and_optional_dimension_sequence(self):
        pointer = ctypes.c_void_p
        construct = self.function("??0istrstream@@QEAA@PEAD@Z", [pointer, pointer, ctypes.c_int])
        path = self.function("??5istream@@QEAAAEAV0@PEAD@Z", [pointer, pointer])
        integer = self.function("??5istream@@QEAAAEAV0@AEAH@Z", [pointer, pointer])
        character = self.function("??5istream@@QEAAAEAV0@AEAD@Z", [pointer, pointer])
        ws = self.function("?ws@@YAAEAVistream@@AEAV1@@Z", [pointer])
        putback = self.function("?putback@istream@@QEAAAEAV1@D@Z", [pointer, ctypes.c_byte])
        state = self.function("?rdstate@ios@@QEBAHXZ", [pointer], ctypes.c_int)
        destroy = self.function("??1istrstream@@UEAA@XZ", [pointer], None)
        destroy_ios = self.function("??1ios@@UEAA@XZ", [pointer], None)
        for data, expected_path, expected in (
            (b"Coat.bmp 0 4,4", b"Coat.bmp", (0, 4, 4, 1)),
            (b"coat 1", b"coat", (1, 256, 256, 1)),
            (b"coat 1 4 ", b"coat", (1, 4, 256, 3)),
            (b"coat 1 4,", b"coat", (1, 4, 256, 3)),
            (b"coat 1 ,4", b"coat", (1, 0, 256, 2)),
            (b"coat x 4,4", b"coat", (0, 256, 256, 2)),
            (b"coat 1 4x8", b"coat", (1, 4, 0, 2)),
            (b"coat 1 4 8", b"coat", (1, 4, 8, 1)),
            (b"coat 1 09,8", b"coat", (1, 0, 9, 0)),
            (b"coat 1 0x,8", b"coat", (1, 0, 256, 2)),
            (b"coat 010 010,0x20", b"coat", (8, 8, 32, 1)),
            (b"coat 0x10 +4,-2", b"coat", (16, 4, -2, 1)),
            (b"coat 1.5 4,4", b"coat", (1, 0, 256, 2)),
            (b"coat 1 1234567890123456,2", b"coat", (1, 2147483647, 6, 0)),
            (b'"coat fur.bmp" 1 4,4', b'"coat', (0, 256, 256, 2)),
            (b"\t\r\n\v\f coat 1 4 \t,\v4", b"coat", (1, 4, 4, 1)),
            (b"\xa0\xe9\\A 1", b"\xa0\xe9\\A", (1, 256, 256, 1)),
        ):
            with self.subTest(data=data):
                storage = ctypes.create_string_buffer(512)
                line = ctypes.create_string_buffer(data)
                address = ctypes.addressof(storage)
                construct(address, line, 1)
                table = pointer.from_address(address).value
                ios = address + ctypes.c_int.from_address(table + 4).value
                name = ctypes.create_string_buffer(260)
                mode, width, height = ctypes.c_int(777), ctypes.c_int(256), ctypes.c_int(256)
                comma = ctypes.c_byte(99)
                try:
                    path(address, name)
                    integer(address, ctypes.byref(mode))
                    ws(address)
                    if not state(ios) & 1:
                        integer(address, ctypes.byref(width))
                        ws(address)
                        if not state(ios) & 1:
                            character(address, ctypes.byref(comma))
                            if comma.value != 44:
                                putback(address, comma.value)
                        integer(address, ctypes.byref(height))
                    self.assertEqual(name.value, expected_path)
                    self.assertEqual((mode.value, width.value, height.value, state(ios)), expected)
                finally:
                    destroy(ios)
                    destroy_ios(ios)


    def test_live_numeric_pair_sequence_including_failed_character_putback(self):
        pointer = ctypes.c_void_p
        construct = self.function("??0istrstream@@QEAA@PEAD@Z", [pointer, pointer, ctypes.c_int])
        integer = self.function("??5istream@@QEAAAEAV0@AEAH@Z", [pointer, pointer])
        character = self.function("??5istream@@QEAAAEAV0@AEAD@Z", [pointer, pointer])
        ws = self.function("?ws@@YAAEAVistream@@AEAV1@@Z", [pointer])
        putback = self.function("?putback@istream@@QEAAAEAV1@D@Z", [pointer, ctypes.c_byte])
        state = self.function("?rdstate@ios@@QEBAHXZ", [pointer], ctypes.c_int)
        destroy = self.function("??1istrstream@@UEAA@XZ", [pointer], None)
        destroy_ios = self.function("??1ios@@UEAA@XZ", [pointer], None)
        for data, expected in (
            (b" \t", (111, 222, 3)), (b"4", (4, 222, 3)), (b"4,", (4, 222, 3)),
            (b"4,8", (4, 8, 1)), (b"4 8", (4, 8, 1)), (b"4x8", (4, 0, 2)),
            (b"4,,8", (4, 0, 2)), (b"bad,8", (0, 222, 2)), (b"+,8", (0, 222, 2)),
            (b"0x,8", (0, 222, 2)), (b"09,8", (0, 9, 0)), (b"+0x10,-010", (16, -8, 1)),
            (b"1.5 6", (1, 0, 2)), (b"\t\r\n\v\f4 \t,\v8", (4, 8, 1)),
            (b"1234567890123456,2", (2147483647, 6, 0)),
            (b"-2147483649,2147483648", (-2147483648, 2147483647, 1)),
        ):
            with self.subTest(data=data):
                storage, line = ctypes.create_string_buffer(512), ctypes.create_string_buffer(data)
                address = ctypes.addressof(storage)
                construct(address, line, 1)
                table = pointer.from_address(address).value
                ios = address + ctypes.c_int.from_address(table + 4).value
                left, right, comma = ctypes.c_int(111), ctypes.c_int(222), ctypes.c_byte(99)
                try:
                    integer(address, ctypes.byref(left))
                    ws(address)
                    if not state(ios) & 1:
                        character(address, ctypes.byref(comma))
                        if comma.value != 44:
                            putback(address, comma.value)
                    integer(address, ctypes.byref(right))
                    self.assertEqual((left.value, right.value, state(ios)), expected)
                finally:
                    destroy(ios)
                    destroy_ios(ios)


    def test_live_thin_fat_three_integer_sequence(self):
        pointer = ctypes.c_void_p
        construct = self.function("??0istrstream@@QEAA@PEAD@Z", [pointer, pointer, ctypes.c_int])
        integer = self.function("??5istream@@QEAAAEAV0@AEAH@Z", [pointer, pointer])
        character = self.function("??5istream@@QEAAAEAV0@AEAD@Z", [pointer, pointer])
        ws = self.function("?ws@@YAAEAVistream@@AEAV1@@Z", [pointer])
        putback = self.function("?putback@istream@@QEAAAEAV1@D@Z", [pointer, ctypes.c_byte])
        state = self.function("?rdstate@ios@@QEBAHXZ", [pointer], ctypes.c_int)
        destroy = self.function("??1istrstream@@UEAA@XZ", [pointer], None)
        destroy_ios = self.function("??1ios@@UEAA@XZ", [pointer], None)
        for data, expected in (
            (b"2,7,9", (2, 7, 9, 1)), (b"2,30", (2, 30, 20, 3)),
            (b"2,,99", (2, 0, 20, 2)), (b"bad,9,10", (0, 10, 20, 2)),
            (b" \t", (111, 10, 20, 3)), (b"512", (512, 10, 20, 3)),
            (b"-1,", (-1, 10, 20, 3)), (b"2,  ", (2, 10, 20, 3)),
            (b"2,7x9", (2, 7, 0, 2)), (b"010,010,-0X10", (8, 8, -16, 1)),
            (b"511,-2147483649,2147483648", (511, -2147483648, 2147483647, 1)),
            (b"09,1,2", (0, 9, 1, 0)), (b"2,1234567890123456,7", (2, 2147483647, 6, 0)),
        ):
            with self.subTest(data=data):
                storage, line = ctypes.create_string_buffer(512), ctypes.create_string_buffer(data)
                address = ctypes.addressof(storage)
                construct(address, line, 1)
                table = pointer.from_address(address).value
                ios = address + ctypes.c_int.from_address(table + 4).value
                index, thin, fat = ctypes.c_int(111), ctypes.c_int(10), ctypes.c_int(20)
                comma = ctypes.c_byte(99)
                try:
                    integer(address, ctypes.byref(index))
                    for destination in (thin, fat):
                        ws(address)
                        if not state(ios) & 1:
                            character(address, ctypes.byref(comma))
                            if comma.value != 44:
                                putback(address, comma.value)
                        integer(address, ctypes.byref(destination))
                    self.assertEqual((index.value, thin.value, fat.value, state(ios)), expected)
                finally:
                    destroy(ios)
                    destroy_ios(ios)


if __name__ == "__main__":
    unittest.main()
