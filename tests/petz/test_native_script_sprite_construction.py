"""Read-only original-byte evidence for ScriptSprite and reached constructors."""

from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

from server.petz.assets import PeFile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original evidence")
class NativeScriptSpriteConstructionEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pe = PeFile(Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe")
        if sha256(cls.pe.data).hexdigest() != (
            "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab"
        ):
            raise AssertionError("ScriptSprite construction requires the verified executable")

    def read(self, address, size):
        offset = self.pe.rva_offset(address - 0x400000, size)
        return self.pe.data[offset:offset + size]

    def test_complete_constructor_bodies(self):
        for address, size, digest in (
            (0x47BB50, 1199, "faf0e345745f4588221b41f1b92dacd7cb6a77dbe2cd2c4da98a8e225a115087"),
            (0x469A40, 207, "2d91b9e781845ab638a42cacfef53a3ff1e57a93d443762b99f6d869a0d99d50"),
            (0x481ED0, 43, "3850126f5429f9e9866922fc3395020bcfac5499db8c41a6711cf2f064114542"),
            (0x4CF360, 43, "66c1c42bc36bd47e678bb9db5e2af8db26c74ffd987e93d75c1b9affe311c320"),
            (0x4058A0, 15, "b6eadc662afbc018fea95faa7aab7739872526e287b0d9628f9239b05b6b077a"),
            (0x451190, 231, "352e391c6d30a0475de5a9e4011f891250fb57bc250de63029063accf1fbd5b2"),
            (0x451110, 120, "885a0b1ef87a358b30a7a1a43199f3d0aa8a1a4deada8032567f87937a46f5a6"),
            (0x47E7D0, 46, "b79bcf06500b74e6944ff23a0167338f0167f2b2c508f0388ec95e8a6fc324ba"),
            (0x4823E0, 34, "a110a9d293a99540ae99fccb8af937a205c548384916ef4fb1d29a7868554c3d"),
        ):
            with self.subTest(address=hex(address)):
                self.assertEqual(sha256(self.read(address, size)).hexdigest(), digest)

    def test_required_base_and_reused_helper_call_targets(self):
        for address, target in (
            (0x47BBAB, 0x48CC20), (0x47BBC5, 0x469A40), (0x47BBDB, 0x4058A0),
            (0x47BBF4, 0x451190), (0x47BC04, 0x451190), (0x47BCDF, 0x463FF0),
            (0x47BCFF, 0x481ED0), (0x47BD0D, 0x481ED0), (0x47BD1B, 0x481ED0),
            (0x47BD32, 0x4CF360), (0x47BD40, 0x4CF360), (0x47BD4E, 0x4CF360),
            (0x47BF5E, 0x47E7D0), (0x47BF71, 0x4823E0), (0x47BFA3, 0x406460),
            (0x4511B5, 0x463FF0), (0x4511D4, 0x463FF0),
        ):
            with self.subTest(address=hex(address)):
                self.assertEqual(self.read(address, 1), b"\xe8")
                displacement, = struct.unpack("<i", self.read(address + 1, 4))
                self.assertEqual(address + 5 + displacement, target)

    def test_virtual_base_and_constructor_virtual_dispatch(self):
        self.assertEqual(struct.unpack("<ii", self.read(0x5AA8F4, 8)), (-0x130, 0x3300))
        self.assertEqual(0x130 + 0x3300, 0x3430)
        self.assertEqual(struct.unpack("<I", self.read(0x5AA794 + 0xC8, 4))[0], 0x480BA0)
        self.assertEqual(self.read(0x47E7F7, 6), bytes.fromhex("ff92c8000000"))

    def test_exact_float_halves_and_fudger_stride(self):
        self.assertEqual(self.read(0x5AA778, 8), bytes.fromhex("9a9999999999c93f"))
        self.assertEqual(self.read(0x5AA390, 8), self.read(0x5AA778, 8))
        self.assertEqual(self.read(0x47BBBE, 5), bytes.fromhex("bd3b000000"))
        self.assertEqual(self.read(0x47BBCA, 6), bytes.fromhex("81c7b8000000"))
        self.assertEqual(self.read(0x469A97, 3), bytes.fromhex("884834"))
        self.assertEqual(self.read(0x47BFFC, 3), bytes.fromhex("c20400"))


if __name__ == "__main__":
    unittest.main()
