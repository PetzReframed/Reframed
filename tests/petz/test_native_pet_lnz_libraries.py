"""Read-only complete-byte and exception-table evidence for LnZ library setup."""
from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

from server.petz.assets import PeFile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for native evidence")
class NativePetLnzLibrariesTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pe = PeFile(Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe")
        if sha256(cls.pe.data).hexdigest() != "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab":
            raise AssertionError("LnZ library evidence requires the verified executable")

    def read(self, address, size):
        offset = self.pe.rva_offset(address - 0x400000, size)
        return self.pe.data[offset:offset + size]

    def test_complete_implemented_bodies(self):
        for start, end, digest in (
            (0x4C6E60, 0x4C70F2, "958bf3687e4c6126c94f98f88f9e2037e5460b1eef13e3a0935db086f333313b"),
            (0x46D2C0, 0x46D440, "bd76bc79a90edf3dd3103676eff67e70ec11f23734be1f69c0cb4d9a9f91e2ff"),
            (0x46D6C0, 0x46D7BB, "0fae9c74843a7efc33a7f371419be374933f48c1758ac2621198956070876aa8"),
            (0x4EFA00, 0x4EFA56, "9ff2b825a8bbdc93eccca15c4832166a680fe9e3730a312a362feacb1429a75c"),
            (0x491130, 0x4911C9, "648c9381d5a413ef591f42230eb22936886923dcb6c03dd20d8632644b13e90f"),
            (0x45B3A0, 0x45B3B9, "c5377531f96be0416b813ca5eabe4c8be2a0c43c20b6074d6a0e1fae76075a33"),
            (0x599F20, 0x599F48, "bb7e1ddb9bbfaba3a6c4a38ffc1797699425e1de963e0a6cdd424ad1ec2ff1fa"),
            (0x5964C0, 0x5964E8, "2400acebca31fe599f167deff2582d2b5573b21e022293a151e6fb888e913d97"),
        ):
            with self.subTest(start=hex(start)):
                self.assertEqual(sha256(self.read(start, end - start)).hexdigest(), digest)

    def test_preparation_call_dependencies(self):
        for address, target in (
            (0x4C6E84, 0x45B3A0), (0x4C6EE0, 0x4BB880),
            (0x4C6F07, 0x463600), (0x4C6F10, 0x59430C),
            (0x4C6F33, 0x491130), (0x4C6F4B, 0x491130),
            (0x4C6F7F, 0x46D2C0), (0x4C6FA9, 0x46D6C0),
            (0x4C6FFB, 0x490050), (0x4C701E, 0x4098F0),
            (0x4C7088, 0x46D2C0), (0x4C70AF, 0x4783F0),
            (0x4C70B8, 0x4783F0), (0x4C70D7, 0x46D6C0),
        ):
            with self.subTest(address=hex(address)):
                self.assertEqual(self.read(address, 1), b"\xe8")
                relative, = struct.unpack("<i", self.read(address + 1, 4))
                self.assertEqual(address + 5 + relative, target)

    def test_first_missing_separator_cast_types_and_native_error(self):
        self.assertEqual(self.read(0x649270, 3), b", \0")
        self.assertEqual(self.read(0x4C6F26, 4), bytes.fromhex("85c0750e"))
        self.assertEqual(self.read(0x63BF50, len(b".?AVXDownload@@\0")), b".?AVXDownload@@\0")
        self.assertEqual(self.read(0x6477A8, len(b".?AVPetSprite@@\0")), b".?AVPetSprite@@\0")
        self.assertEqual(self.read(0x4C7003, 10), bytes.fromhex("c705c096660046000000"))
        self.assertEqual(self.read(0x4C700D, 7), bytes.fromhex("6a4668d8000000"))

    def test_constructor_and_preparation_unwind_order(self):
        for info, expected in (
            (0x5D9FF8, (0xFFFFFFFF, 0x5964C0, 0, 0x5964C8, 1, 0x5964D3)),
            (0x5DE090, (0xFFFFFFFF, 0x599F20, 0, 0x599F28, 0xFFFFFFFF, 0x599F33)),
        ):
            table, = struct.unpack("<I", self.read(info + 8, 4))
            self.assertEqual(struct.unpack("<6I", self.read(table, 24)), expected)

    def test_area_and_crib_fallback_library_is_original_null_accessor(self):
        for table in (0x5b590c, 0x5b7c54):
            self.assertEqual(struct.unpack("<I", self.read(table + 0xa8, 4))[0], 0x494610)
        self.assertEqual(self.read(0x494610, 3), bytes.fromhex("33c0c3"))

if __name__ == "__main__":
    unittest.main()


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for native evidence")
class NativeAdoptionAreaLnzLibraryTests(unittest.TestCase):
    def test_adoption_env_slot_a8_imports_downloadarea_library_getter(self):
        import pefile
        root = Path(os.environ["PETZ_GAME_DIR"])
        env = pefile.PE(str(root / "Resource/Area/Adoption Center.env"))
        exe = pefile.PE(str(root / "Petz 5.exe"))
        self.assertEqual(sha256(env.__data__).hexdigest(), "45470f0ea8ee6fce089dea9f974d9d0c94667debed0165b18df5728168b7d1e6")
        slot, = struct.unpack("<I", env.get_data(0x5CC0 + 0xA8, 4))
        self.assertEqual(slot, 0x1000439A)
        self.assertEqual(env.get_data(0x439A, 6), bytes.fromhex("ff2548540010"))
        imports = {x.address: x.ordinal for d in env.DIRECTORY_ENTRY_IMPORT for x in d.imports}
        exports = {x.ordinal: x.address + 0x400000 for x in exe.DIRECTORY_ENTRY_EXPORT.symbols}
        self.assertEqual(imports[0x10005448], 7066)
        self.assertEqual(exports[7066], 0x4AFE80)
        self.assertEqual(exe.get_data(0xAFE80, 7), bytes.fromhex("8b81ec0a0000c3"))
