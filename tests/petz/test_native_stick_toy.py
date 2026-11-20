"""Original-module evidence for Sprite_Stic (Stick, Driftwood), Sprite_Tugs (Tug Toy) and module PlayFoleySound bodies."""
import hashlib
import os
import struct
import unittest
from pathlib import Path

IMAGE = 0x10000000
EXE = 0x400000


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for local-asset integration tests")
class NativeStickToyEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        import pefile
        cls.root = Path(os.environ["PETZ_GAME_DIR"])
        names = ("Stick", "Driftwood", "Tug Toy", "Milk Bottle", "Bone", "Rubber Star Ball", "Hair Ball")
        cls.toys = {name: pefile.PE(str(cls.root / "Resource" / "Toyz" / f"{name}.toy")) for name in names}
        cls.exe = pefile.PE(str(cls.root / "Petz 5.exe"), fast_load=True)

    def sha(self, pe, start, end, base=0):
        return hashlib.sha256(pe.get_data(start - base, end - start)).hexdigest()

    def word(self, pe, rva):
        return struct.unpack("<I", pe.get_data(rva, 4))[0]

    def test_driftwood_shares_stick_text_and_differs_only_in_static_name(self):
        text = {name: next(s for s in self.toys[name].sections if s.Name.startswith(b".text")).get_data() for name in ("Stick", "Driftwood")}
        self.assertEqual(text["Stick"], text["Driftwood"])
        self.assertEqual(self.toys["Stick"].get_data(0x3064, 5), b"Stic\0")
        self.assertEqual(self.toys["Driftwood"].get_data(0x3064, 8), b"Stic_D1\0")

    def test_stick_module_tables_and_local_slots(self):
        pe = self.toys["Stick"]
        root = 0x24E4
        self.assertEqual(self.word(pe, root) - IMAGE, 0x14C0)
        self.assertEqual(self.word(pe, root + 0x2A8) - IMAGE, 0x1260)
        self.assertEqual(self.word(pe, root + 0x2E4) - IMAGE, 0x1110)
        # +2e4 rows and +2a8 sound choices that the port reproduces.
        self.assertEqual(self.sha(pe, 0x1110, 0x1251), "00849b0baa348c0f4ca74a08e0c48f20c912e1293bb921e45daed26372a89f22")
        self.assertEqual(self.sha(pe, 0x1260, 0x1348), "9cb5d76b0b4702241b3c6fd0aba232ec3fb8e148b7996f99690aa2b327e49a66")
        self.assertEqual(struct.unpack("<d", pe.get_data(0x2478, 8))[0], 10.0)

    def test_exe_sprite_stic_constructor_and_rotation_getters(self):
        self.assertEqual(self.sha(self.exe, 0x4A3C90, 0x4A3D6F, EXE), "288b028b21a0932129fff4dd5460998b0aee3fb919c1dc9e5ab520dd33749d17")
        code = self.exe.get_data(0x4A3C90 - EXE, 0xDF)
        for operand in (0x5B3F58, 0x5B3F50, 0x5B3C18, 0x5B3BE4, 0x5B3BD4, 0x5B3BC4):
            self.assertIn(struct.pack("<I", operand), code)
        self.assertIn(b"\xc7\x86\x68\x3c\x00\x00" + struct.pack("<i", 0), code)
        self.assertIn(b"\xc7\x86\x6c\x3c\x00\x00" + struct.pack("<i", 6), code)
        slots = {slot: self.word(self.exe, 0x5B3C18 - EXE + slot) for slot in (0x2A8, 0x324, 0x328, 0x32C, 0x330)}
        self.assertEqual(slots, {0x2A8: 0x4A8CE0, 0x324: 0x4A3D70, 0x328: 0x4A3D80, 0x32C: 0x4A3D80, 0x330: 0x494680})
        self.assertEqual(self.exe.get_data(0x4A3D70 - EXE, 6), b"\xb8\xa0\xff\xff\xff\xc3")
        self.assertEqual(self.sha(self.exe, 0x4A3D80, 0x4A3DEF, EXE), "1870699e4f466241efffdd73ce121e3da70878e79e6a4e80868b03f11f66d4f0")

    def test_tug_toy_module_and_exe_sprite_tugs_constructor(self):
        pe = self.toys["Tug Toy"]
        self.assertEqual([self.word(pe, 0x24DC + slot) - IMAGE for slot in (0, 0x2A8, 0x2E4)], [0x1400, 0x1240, 0x1110])
        self.assertEqual(pe.get_data(0x3064, 5), b"Tugs\0")
        self.assertEqual(self.sha(pe, 0x1110, 0x1232), "3e424b8751a92774d5120cc1f8886bf3d4cb7ca726343ee95e7e763fb31b95c1")
        self.assertEqual(self.sha(pe, 0x1240, 0x128E), "656a1f21d94683f00170f659585ebb18119f2068ea5494a04cf1bd6bf4b7b38f")
        self.assertEqual(self.sha(self.exe, 0x4A5A00, 0x4A5B2E, EXE), "00587b125efd0cb5a65840b9e492839968c6a2ca264f62b5ca930962f349e825")
        code = self.exe.get_data(0x4A5A00 - EXE, 0x12E)
        for operand in (0x5B50E8, 0x5B50E0, 0x5B4DA8, 0x5B4D74, 0x5B4D64, 0x5B4D54):
            self.assertIn(struct.pack("<I", operand), code)
        # Sprite_Tugs keeps ToySprite3D's rotation getters: +324 494610, +328/+32c 4a5b50, +330 494680.
        slots = {slot: self.word(self.exe, 0x5B4DA8 - EXE + slot) for slot in (0x324, 0x328, 0x32C, 0x330)}
        self.assertEqual(slots, {0x324: 0x494610, 0x328: 0x4A5B50, 0x32C: 0x4A5B50, 0x330: 0x494680})

    def test_module_play_foley_sound_bodies(self):
        bodies = {
            "Milk Bottle": (0x24DC, 0x1250, 0x1328, "59fcb64a3b72cd189f6caf65814ebe223b80ab8654cf084d7c8c800a6fde6c02"),
            "Bone": (0x24CC, 0x1250, 0x12A8, "3da29d0678b1d5dffd84ae9f2b00c04d786a08fa262acb931b1ff2b2e8a84a63"),
            "Rubber Star Ball": (0x249C, 0x12F0, 0x1343, "3b66c104e6d1a965a52b518a43154a27f9d62fea4c2bf09c29b392ff6fde8af9"),
            "Hair Ball": (0x249C, 0x1280, 0x1327, "d965e82a6e796dbbb49ba9ad3456dcf9e6b487897853715776ea20d8168a3ff7"),
        }
        for name, (root, start, end, digest) in bodies.items():
            pe = self.toys[name]
            self.assertEqual(self.word(pe, root + 0x2A8) - IMAGE, start, name)
            self.assertEqual(self.sha(pe, start, end), digest, name)
        jump = struct.unpack("<6I", self.toys["Milk Bottle"].get_data(0x1310, 24))
        self.assertEqual([entry - IMAGE for entry in jump], [0x12A8, 0x126B, 0x12FA, 0x12FA, 0x126B, 0x12D9])


if __name__ == "__main__":
    unittest.main()
