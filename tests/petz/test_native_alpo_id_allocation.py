"""Read-only evidence for native unique-ID screening, snapshot and search."""

from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

from server.petz.assets import PeFile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for native ID evidence")
class NativeAlpoIdEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pe = PeFile(Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe")
        if sha256(cls.pe.data).hexdigest() != "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab":
            raise AssertionError("ID evidence requires the verified executable")

    def read(self, address, size):
        offset = self.pe.rva_offset(address - 0x400000, size)
        return self.pe.data[offset:offset + size]

    def test_complete_search_snapshot_and_filter_bodies(self):
        for address, size, digest in (
            (0x4AC930, 292, "b033bdc7e80959631e098714c69ca6f21577ec8bbeefda7e3b649041dc0672c7"),
            (0x4C9720, 509, "4116c7013a0b727d8fda7f002f25911721698cc34410bd5eebd6096d6e6757e0"),
            (0x4C9350, 80, "012544cc77422ab9d58e7fc85fead5f4595ec9ec10c817c9f37b567e9f9269e8"),
            (0x4EFA00, 86, "9ff2b825a8bbdc93eccca15c4832166a680fe9e3730a312a362feacb1429a75c"),
            (0x4ACBF0, 35, "a0cd709258c2765ab5b4019bbd4d0f2f7182a5d450c4791ada2d9b63f9f94e6c"),
            (0x40D200, 5, "96bb05a9b4b1029fe7f666a311c7c16bed4d239a715c81b90e12ebf3a7657c4d"),
            (0x420C90, 7, "6b6fc71d6eceabc3724ce85d4d99066dd8d0dec5a6bc744c7218c95ab71feca4"),
        ):
            with self.subTest(address=hex(address)):
                self.assertEqual(sha256(self.read(address, size)).hexdigest(), digest)

    def test_snapshot_failure_unwinds_match_then_live_vector(self):
        self.assertEqual(self.read(0x598d98,10),bytes.fromhex('b810cc5d00e918b5ffff'))
        self.assertEqual(self.read(0x5dcc10,12),bytes.fromhex('200593190300000030cc5d00'))
        self.assertEqual(self.read(0x5dcc30,24),bytes.fromhex('ffffffff808d590000000000888d590000000000908d5900'))
        self.assertEqual(self.read(0x598d80,8),bytes.fromhex('8d4dd8e9d893eeff'))
        self.assertEqual(self.read(0x482160,26),bytes.fromhex('568bf18b0685c0740f50e8711efeff83c404c706000000005ec3'))
        # PetzNew is called before replacement of the vector's live pointer.
        self.assertEqual(self.read(0x4c9775,5),bytes.fromhex('e876a8f9ff'))
        self.assertEqual(self.read(0x4c9781,2),bytes.fromhex('893e'))

    def test_screening_uses_real_known_virtuals(self):
        self.assertEqual(self.read(0x4C935C, 7), bytes.fromhex('8b068bceff5068'))
        for table in (0x5B5510, 0x5B7648, 0x5B7E28, 0x5BBE20, 0x5B9E98, 0x5BAD18):
            self.assertEqual(struct.unpack("<I", self.read(table + 0x68, 4))[0], 0x420C90)
        self.assertEqual(struct.unpack("<I", self.read(0x5A79B8 + 0xC, 4))[0], 0x4C9350)
        self.assertEqual(struct.unpack("<I", self.read(0x5A79B8 + 0x14, 4))[0], 0x40D200)

    def test_reserved_stride_word_comparison_and_word_return(self):
        self.assertEqual(self.read(0x4ACA17, 6), bytes.fromhex("81c130040000"))
        self.assertEqual(self.read(0x4ACA0E, 3), bytes.fromhex("663b31"))
        self.assertEqual(self.read(0x4ACA42, 3), bytes.fromhex("668bc6"))

    def test_all32_module_screening_thunks(self):
        from tests.petz import test_native_breed_startup_values as evidence
        evidence.NativeBreedStartupValuesTests.setUpClass()
        audit=evidence.NativeBreedStartupValuesTests()
        count=0
        for row, pe, _ in audit.modules():
            imports={x.address:x.ordinal for lib in pe.DIRECTORY_ENTRY_IMPORT for x in lib.imports}
            address=struct.unpack('<I',pe.get_data(row['vtableRva']+0x68,4))[0]
            thunk=pe.get_data(address-0x10000000,6)
            self.assertEqual(thunk[:2],b'\xff\x25')
            self.assertEqual(audit.exports[imports[struct.unpack('<I',thunk[2:])[0]]][1],0x420c90)
            count+=1
        self.assertEqual(count,32)

    def test_environment_derived_screening_import(self):
        import pefile
        pe=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Resource/Area/Adoption Center.env'))
        self.assertEqual(sha256(pe.__data__).hexdigest(),'45470f0ea8ee6fce089dea9f974d9d0c94667debed0165b18df5728168b7d1e6')
        self.assertEqual(pe.get_data(0x5e34+0x68,4),struct.pack('<I',0x1000416c))
        self.assertEqual(pe.get_data(0x416c,6),bytes.fromhex('ff25d4520010'))
        imports={i.address:i.ordinal for lib in pe.DIRECTORY_ENTRY_IMPORT for i in lib.imports}
        self.assertEqual(imports[0x100052d4],4883)
        exe=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
        self.assertEqual(next(s.address for s in exe.DIRECTORY_ENTRY_EXPORT.symbols if s.ordinal==4883),0x20c90)
