"""Read-only original-byte evidence for Sprite_Hole and DownloadArea MakeHoleHere."""

from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

import pefile

BODIES = {
    (0x49B8D0, 0x49B99F): "6e848b02ec81e3389f8d4ea25b01ebbc7fab2d921a777452f847d4aef10e81b0",
    (0x49B9A0, 0x49BA8E): "34c0447790b87dc5303174b78f60d35b3a6097d0a492a77baf396f5f6cea8fbe",
    (0x49BA90, 0x49BC83): "74f6a43ed84de0457d1b86b2c5454c85a8fd1c2f327b01d5e2bc66bdcad678dc",
    (0x49BC90, 0x49C1D7): "30b270de8f9c5dcbd474e0474580e32b3b015a3b1a6e7e830f9c22f363322020",
    (0x49C1E0, 0x49C211): "92715661089299b0e3d9f87569fc0a4761be6d6efbb1c2e33065ef2a2bc74ceb",
    (0x4B06D0, 0x4B072D): "37f4e1d8aed4b4b2af22489a5d8ea9530e6a58a5b949ac0891a2a34914b020ef",
    (0x4B0740, 0x4B0802): "a5144159b60009e0f3cc4fd9f2fbe1f57dbabeaa882d6aa168640b8d0273e9c7",
}


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original Sprite_Hole evidence")
class NativeSpriteHoleEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        data = (Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe").read_bytes()
        if sha256(data).hexdigest() != "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab":
            raise AssertionError("Sprite_Hole evidence requires the verified original executable")
        cls.pe = pefile.PE(data=data)

    def read(self, address, size):
        return self.pe.get_data(address - 0x400000, size)

    def dword(self, address):
        return struct.unpack("<I", self.read(address, 4))[0]

    def text(self, address):
        return self.read(address, 48).split(b"\0")[0]

    def test_carpet_overlap_uses_inherited_hole_type_rectangle_and_set_used(self):
        self.assertEqual([self.dword(0x5B0040 + slot) for slot in (0x20, 0x28, 0x274, 0x278)],
                         [0x4CFDB0, 0x420C10, 0x4A88F0, 0x594140])
        self.assertEqual(self.read(0x4CFDB0, 3), b"\xb0\x01\xc3")
        self.assertEqual(self.read(0x594140, 3), b"\xc2\x04\x00")
        # Carpet4987f0 tests IsToy before overlap and invokes SetUsed on matches.
        self.assertEqual(sha256(self.read(0x4987F0, 0x156)).hexdigest(),
                         "267749606e6fd639721b8e72bcc2fdf0132ebb4bf28a53563bcc20973a6a6e9f")
        self.assertEqual(self.read(0x498895, 3), b"\xff\x52\x20")
        self.assertEqual(self.read(0x49890B, 6), b"\xff\x90\x74\x02\x00\x00")

    def test_bodies_are_unchanged(self):
        for (start, end), digest in BODIES.items():
            self.assertEqual(sha256(self.read(start, end - start)).hexdigest(), digest, hex(start))

    def test_download_area_binds_make_hole_and_surface_name(self):
        self.assertEqual(self.dword(0x5B5A7C + 0x100), 0x4B0740)
        self.assertEqual(self.dword(0x5B5A7C + 0x128), 0x4B06D0)
        names = {symbol.address + 0x400000: symbol.name for symbol in self.pe.DIRECTORY_ENTRY_EXPORT.symbols}
        self.assertTrue(names[0x4B0740].startswith(b"?MakeHoleHere@DownloadArea@@"))
        self.assertTrue(names[0x4B06D0].startswith(b"?GetHoleTypeName@DownloadArea@@"))
        self.assertEqual([self.text(a) for a in (0x647740, 0x64773C, 0x647734)], [b"D1", b"G1", b"S1"])

    def test_hole_tables_override_exactly_the_ported_slots(self):
        toy, hole = 0x5AB954, 0x5B0040
        overrides = {slot: self.dword(hole + slot) for slot in range(0, 0x260, 4) if self.dword(hole + slot) != self.dword(toy + slot)}
        self.assertEqual(overrides, {0x0: 0x49B9D0, 0x74: 0x49C1E0, 0x188: 0x49B9A0, 0x1A4: 0x49BCF0,
                                     0x1A8: 0x49B9B0, 0x1AC: 0x49BE40, 0x1CC: 0x49BFC0})
        host = {slot: self.dword(0x5B000C + slot) for slot in range(0, 0x18, 4) if self.dword(0x5B000C + slot) != self.dword(0x5AB920 + slot)}
        self.assertEqual(host, {0x4: 0x49BC90, 0x14: 0x49BDD0})
        self.assertEqual(struct.unpack("<2i", self.read(0x5B0334, 8)), (-0x130, 0x3B50))
        self.assertEqual(struct.unpack("<2i", self.read(0x5B032C, 8)), (-4, 0x84C))

    def test_initialization_resources_and_constants(self):
        self.assertEqual([self.text(a) for a in (0x646114, 0x6460F4, 0x6460EC)],
                         [b"Hole", b"\\Art\\Sprites\\Hole\\Hole_%s.spr", b"HoleA"])
        make = self.read(0x4B0740, 0xC2)
        self.assertIn(b"\x68\x8c\x3c\x00\x00", make)  # push 0x3c8c allocation
        self.assertIn(b"\x68\xd0\x07\x00\x00", make)  # push 2000 unique-id base


if __name__ == "__main__":
    unittest.main()
