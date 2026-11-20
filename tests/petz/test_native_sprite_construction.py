"""Read-only byte evidence for Sprite and every reached constructor helper."""

from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

from server.petz.assets import PeFile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original evidence")
class NativeSpriteConstructionEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pe = PeFile(Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe")
        if sha256(cls.pe.data).hexdigest() != (
            "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab"
        ):
            raise AssertionError("Sprite construction requires the verified executable")

    def read(self, address, size):
        offset = self.pe.rva_offset(address - 0x400000, size)
        return self.pe.data[offset:offset + size]

    def test_complete_constructor_and_helper_bodies(self):
        for address, size, digest in (
            (0x48CC20, 455, "747742929442594d261c7f4e396429ac4e3cf4764a9d32eb08a55d32303ad6e9"),
            (0x48B9B0, 54, "0bf850e6c6e05a91124d391998c56c944316619578f6b2cd63207b4602122c72"),
            (0x463560, 16, "18dc1a7719cb10d998950cd164a744962eaa2ca1a5cb40766ae0aab4058dfe58"),
            (0x48D270, 43, "5bccead4b5616385932eed417dbc23018146ff1b01d547088fd0cca79c2c13c0"),
            (0x4CF360, 43, "66c1c42bc36bd47e678bb9db5e2af8db26c74ffd987e93d75c1b9affe311c320"),
            (0x519180, 3, "1d10894625976bca9d8906f3ecf1e766b94e9219ec3bf1c30e02feea5e18e45a"),
            (0x439310, 16, "585eb39d0eb0963eb6c38bed4169fd672f7a11cb3c682b0f69e817c5bda8416b"),
        ):
            with self.subTest(address=hex(address)):
                self.assertEqual(sha256(self.read(address, size)).hexdigest(), digest)

    def test_all_reached_calls(self):
        for address, target in (
            (0x48CC7A, 0x48B9B0), (0x48B9B3, 0x463560),
            (0x48CC95, 0x48D270), (0x48CCA4, 0x4CF360),
            (0x48CCCD, 0x48D270), (0x48CCDE, 0x4CF360),
            (0x48D28B, 0x463FF0), (0x4CF37B, 0x463FF0),
            (0x48CD6E, 0x519180), (0x48CD80, 0x519180),
            (0x48CD8B, 0x439310), (0x48CD99, 0x519180),
            (0x48CDAE, 0x519180), (0x48CDB9, 0x439310),
        ):
            with self.subTest(address=hex(address)):
                self.assertEqual(self.read(address, 1), b"\xe8")
                displacement, = struct.unpack("<i", self.read(address + 1, 4))
                self.assertEqual(address + 5 + displacement, target)

    def test_virtual_base_branch_and_identity(self):
        self.assertEqual(self.read(0x48CC4E, 2), b"\x74\x28")
        self.assertEqual(0x48CC50 + 0x28, 0x48CC78)
        self.assertEqual(struct.unpack("<ii", self.read(0x5AB440, 8)), (-0x130, 0x9C))
        self.assertEqual(0x130 + 0x9C, 0x1CC)
        self.assertEqual(self.read(0x48CC68, 6), bytes.fromhex("894008894004"))
        self.assertEqual(self.read(0x48CCFC, 6), bytes.fromhex("c706bcb35a00"))
        self.assertEqual(self.read(0x48CD0A, 11), bytes.fromhex("c7843230010000acb35a00"))

    def test_no_element_destruction_and_precise_store_widths(self):
        self.assertEqual(self.read(0x519180, 3), bytes.fromhex("c20800"))
        self.assertEqual(self.read(0x48D280, 3), bytes.fromhex("c1e004"))
        self.assertEqual(self.read(0x4CF370, 3), bytes.fromhex("c1e002"))
        for address in (0x48CC85, 0x48CC9D, 0x48CCC0, 0x48CCD4):
            self.assertEqual(self.read(address, 2), bytes.fromhex("6a32"))
        self.assertEqual(self.read(0x48B9C0, 3), bytes.fromhex("884618"))
        self.assertEqual(self.read(0x48CD2D, 7), bytes.fromhex("c6863d01000001"))
        self.assertEqual(self.read(0x48CDE4, 3), bytes.fromhex("c20400"))


if __name__ == "__main__":
    unittest.main()
