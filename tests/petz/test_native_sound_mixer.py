"""Pinned original mixer stop, destruction, dispatch and platform boundaries."""
from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

from server.petz.assets import PeFile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original evidence")
class NativeSoundMixerTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pe = PeFile(Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe")
        assert sha256(cls.pe.data).hexdigest() == "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab"

    def read(self, address, length):
        offset = self.pe.rva_offset(address - 0x400000, length)
        return self.pe.data[offset:offset + length]

    def test_complete_bodies_and_deleting_dispatch(self):
        for start, end, digest in (
            (0x42EEB0, 0x42F37B, "a380090389228d897fdbf8e195e56ea03c26f4b867082d516e19f921befb2c5c"),
            (0x4327B0, 0x432B13, "855cf83681d72a908972bd1477b976197962438f95bdfbb85f12afbc50415974"),
            (0x42ECC0, 0x42ECDE, "00f310a4268b3b643cc422796d36c38d07c818f18d3a49aaab8fce19c81f57d2"),
            (0x42ECE0, 0x42ED7A, "1a3992c85e71c42c00fa87555268a3d697e03ad23a4920f4eaaea95b6644a49a"),
            (0x42ED80, 0x42EEB0, "2c863196f24d03bc741e35326bc560b80514c4ae1b76b47f6191acc5a25f2922"),
            (0x48BD20, 0x48BD3E, "45f10f247f9c008f95aff440f791e26ff79143cc2cb992aa7792e6bd48e60e15"),
            (0x48BD40, 0x48BD45, "106128a3ad1f9e0e895edf1c7042f997dd0c4258928a637a5440dac07c2e0291"),
        ):
            self.assertEqual(sha256(self.read(start, end - start)).hexdigest(), digest)
        self.assertEqual(struct.unpack("<I", self.read(0x5A8A1C, 4))[0], 0x42ECC0)
        self.assertEqual(struct.unpack("<I", self.read(0x5AB38C, 4))[0], 0x48BD20)
        for site, target in ((0x42ECC3, 0x42ECE0), (0x42ECD0, 0x463FE0),
                             (0x48BD23, 0x48BD40), (0x48BD30, 0x463FE0), (0x42ECF3, 0x42ED80)):
            self.assertEqual(self.read(site, 1), b"\xe8")
            self.assertEqual(site + 5 + struct.unpack("<i", self.read(site + 1, 4))[0], target)

    def test_native_pool_stride_live_count_and_duplicate_stop_stores(self):
        self.assertEqual(self.read(0x42ED02, 5), bytes.fromhex("bec0b46500"))
        self.assertEqual(self.read(0x42ED23, 6), bytes.fromhex("81c65c010000"))
        self.assertEqual(self.read(0x42ED29, 6), bytes.fromhex("81fe80216600"))
        self.assertEqual((0x662180 - 0x65B4C0) // 0x15C, 80)
        self.assertEqual(self.read(0x42EE84, 8), bytes.fromhex("c6463000c6463000"))
        self.assertEqual(self.read(0x42EE8F, 5), bytes.fromhex("a190b36500"))
        self.assertEqual(self.read(0x42ED59, 3), bytes.fromhex("385f68"))
        self.assertEqual(self.read(0x42ED6C, 5), bytes.fromhex("a160206600"))

    def test_reached_platform_imports_and_noop_diagnostic(self):
        import pefile
        pe = pefile.PE(data=self.pe.data)
        imports = {item.address: item.name for library in pe.DIRECTORY_ENTRY_IMPORT for item in library.imports}
        for address, name in ((0x5A7140, b"EnterCriticalSection"), (0x5A7144, b"LeaveCriticalSection"),
                              (0x5A7148, b"TerminateThread"), (0x5A714C, b"DeleteCriticalSection"),
                              (0x5A715C, b"WaitForMultipleObjects"), (0x5A71DC, b"CloseHandle"),
                              (0x5A71F0, b"SetEvent"), (0x5A7640, b"CoUninitialize"),
                              (0x5A713C, b"InitializeCriticalSection"), (0x5A7168, b"CreateEventA"),
                              (0x5A7644, b"CoInitialize"), (0x5A7648, b"CoCreateInstance")):
            self.assertEqual(imports[address], name)
        self.assertEqual(self.read(0x4098F0, 1), b"\xc3")

    def test_initialization_guids_and_native_pcm_and_event_inputs(self):
        self.assertEqual(self.read(0x5c8f68, 32).hex(), "46d9d447e862cf1193bc44455354000083fa9a278149ce11a5210020af0be560")
        self.assertEqual(self.read(0x42ef36, 8).hex(), "6a006a016a016a00")
        self.assertEqual(self.read(0x42f1ca, 7).hex(), "c745e022560000")
        self.assertEqual(self.read(0x42f1f6, 7).hex(), "c745cc81000000")
        self.assertEqual(self.read(0x42f368, 3).hex(), "884668")
        self.assertEqual(self.read(0x4327bf, 8).hex(), "c744240860000000")

    def test_complete_pool_origin_and_interior_member(self):
        self.assertEqual(self.read(0x42f639, 7).hex(), "8d0c8d98b36500")
        self.assertEqual(self.read(0x42f646, 6).hex(), "89913c010000")
        self.assertEqual(self.read(0x432bfc, 6).hex(), "8d8098b36500")
        self.assertEqual(0x65b398 + 80 * 0x15c, 0x662058)
        self.assertEqual(0x65b398 + 0x128, 0x65b4c0)
