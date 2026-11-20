"""Original sound startup, list parsing, memory cursor and Exceptf evidence."""
from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

from server.petz.assets import PeFile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original evidence")
class NativeSoundStartupTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pe = PeFile(Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe")
        if sha256(cls.pe.data).hexdigest() != "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab":
            raise AssertionError("Unverified executable")

    def read(self, address, size):
        offset = self.pe.rva_offset(address - 0x400000, size)
        return self.pe.data[offset:offset + size]

    def test_editor_final_line_reaches_native_lookahead_before_limit_check(self):
        editor = PeFile(Path(os.environ["PETZ_GAME_DIR"]) / "Resource" / "Area" / "Editor.env")
        payload = editor.get("TXT", "SOUNDS_AREA_EDITOR")
        self.assertEqual(sha256(payload).hexdigest(), "4929065b432de86b1435a90a84e37d2c059fcc75a984b3d1c511b6f0353bcefb")
        self.assertEqual(len(payload), 11246)
        self.assertTrue(payload.endswith(b"env_birdcalls09.wav"))
        self.assertEqual(len(payload.splitlines()), 250)
        # Increment source pointer and cursor, then read the following byte;
        # the logical-limit comparison occurs only after that read/CR branch.
        self.assertEqual(self.read(0x4915e2, 7), bytes.fromhex("42478979148a1a"))
        self.assertEqual(self.read(0x4915f3, 5), bytes.fromhex("3969147cdd"))
        self.assertEqual(self.read(0x49160e, 6), bytes.fromhex("8a5a0180fb0d"))

    def test_complete_bodies_and_exception_tables(self):
        for start, end, digest in (
            (0x48BA90, 0x48BD1E, "2f13f7c630b4a8783ebf9e3a2b0e7a4f75de74241695addf31ee3a5f38d0ba62"),
            (0x48BD50, 0x48C03A, "0c13ebb30d13bb67dd3162f81d6f2fccd7676faf1f6277c6277ab77dbcb16a69"),
            (0x491590, 0x49162D, "ff3309f8dd4f0e97e32dbc8abdfc368eacff49cf764df13f835e4defc6bdaa04"),
            (0x491630, 0x491638, "06e06b9002f70c15a151d9dd60ed0d8fe00151ecf1b3a3672fc55d28a4f04225"),
            (0x42EC40, 0x42ECB4, "fe0956e7a89f6b1209d605ae8c49cb7807e83d14e05fb42f556b08330e80aa89"),
            (0x5DAD90, 0x5DAE20, "db9689547ea859d48eb83d6cc1730dda562cd568b6c805c0d5b57771ffa7b652"),
        ):
            with self.subTest(start=hex(start)):
                self.assertEqual(sha256(self.read(start, end-start)).hexdigest(), digest)

    def test_calls_and_blank_line_count_rewind_order(self):
        for site, target in ((0x48BB0A, 0x42EC40), (0x48BB6F, 0x42EEB0),
                             (0x48BBEF, 0x48BD50), (0x48BC0F, 0x441980),
                             (0x48BD9B, 0x441980), (0x48BE09, 0x441CE0),
                             (0x48BE59, 0x4426B0), (0x48BE6B, 0x491590),
                             (0x48BE9A, 0x442700), (0x48BFE2, 0x491590),
                             (0x48C006, 0x491590), (0x48C012, 0x491630),
                             (0x48C01A, 0x442700)):
            self.assertEqual(self.read(site, 1), b"\xe8")
            self.assertEqual(site+5+struct.unpack("<i", self.read(site+1, 4))[0], target)
        self.assertEqual(self.read(0x48BFEB, 5), bytes.fromhex("807c24240a"))
        self.assertEqual(self.read(0x49159E, 3), bytes.fromhex("c60600"))
        self.assertEqual(self.read(0x4915E9, 3), bytes.fromhex("80fb0d"))

    def test_actual_crt_is_reverse_not_case_conversion_and_exceptf_is_typed(self):
        import pefile
        pe = pefile.PE(data=self.pe.data)
        imports = {item.address:item.name for library in pe.DIRECTORY_ENTRY_IMPORT for item in library.imports}
        self.assertEqual(imports[0x5A7370], b"_strrev")
        self.assertEqual(imports[0x5A7360], b"strncmp")
        self.assertEqual(imports[0x5A7364], b"strchr")
        self.assertEqual(self.read(0x5AB368, 18), b"Sounds root path=\0")
        self.assertEqual(self.read(0x644148, 15), b"\\..\\AlpoSounds\0")
        self.assertEqual(struct.unpack("<5I", self.read(0x5DADD0, 20)), (0, 2, 3, 1, 0x5DADE8))
        self.assertEqual(struct.unpack("<4I", self.read(0x5DADE8, 16)), (9, 0x63C3E0, 0xFFFFFFE4, 0x48BCBA))
        # Try scope ends before the final8-bit warning and success flag.
        self.assertEqual(self.read(0x48BC62, 7), bytes.fromhex("c745fcffffffff"))
