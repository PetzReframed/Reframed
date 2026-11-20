"""Read-only, full-body evidence for LnZ construction/reset; no native execution."""

from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

from server.petz.assets import PeFile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original evidence")
class NativeLnzConstructionEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pe = PeFile(Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe")
        if sha256(cls.pe.data).hexdigest() != (
            "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab"
        ):
            raise AssertionError("LnZ evidence requires the verified original executable")

    def read(self, address, size):
        offset = self.pe.rva_offset(address - 0x400000, size)
        return self.pe.data[offset:offset + size]

    def test_complete_constructor_reset_and_reachable_helper_bodies(self):
        # Exclusive ends include every RET and branch, not alignment padding.
        # Optional deleting wrappers are pinned; their real nested destructors
        # remain explicit required host dependencies, not empty translations.
        for address, size, digest in (
            (0x46D9C0, 459, "e313a135887208bf212cdefdbe6c77820069127fa4d3da0d6fcd6416a699d7e6"),
            (0x46E930, 685, "2f9728463053e10500c6307232caeec5c132a4dca6d5fdf57cca5373289c07f9"),
            (0x48AF30, 120, "c249a5593392d2a9a692a43f685ee0cf06bce0bbc61028bc49e388fbfba3bc4f"),
            (0x474C10, 40, "9409a15412b68274c1e59ceebbbe9a050d0cb66d7cfc9e7df8f545400e93a691"),
            (0x46DB90, 64, "7ec9f570ee5c339cf2766b34067757c8632097b2c64f2bf22de7badcdaf7a053"),
            (0x41B300, 46, "647cd82c103e6dabc6c74091aa1e2d02192d12e9a0bc67a6decd7d4edcc47276"),
            (0x4CF360, 43, "66c1c42bc36bd47e678bb9db5e2af8db26c74ffd987e93d75c1b9affe311c320"),
            (0x433080, 153, "ec557c8db60afb4a56930d5e1932eb348029ee566bac913a2e1318e6bdb3672d"),
            (0x42B1D0, 69, "3028aebe206ab1867116bb9ac32dfac97260affcfe3b1b49a1ec524e6776af06"),
            (0x406460, 10, "599cf05ea479e2a4ab3495dfe1f0f128b7e0dd5cc97f51df2dcbad44d7fb88a2"),
            (0x469940, 29, "101b65e886830662f30b432d1466cd9ed1ab05aa3a6602730324e7ccbfb04c5c"),
            (0x474D40, 35, "08431a1b9eb5b0a2db3e909f1faca3f586494d85784903d5ef6bd2e66d789b7c"),
            (0x474D70, 35, "900e5b4a10f23ff66cbee51c44006d23a57a4118863297717555a5230578714f"),
            (0x519180, 3, "1d10894625976bca9d8906f3ecf1e766b94e9219ec3bf1c30e02feea5e18e45a"),
            (0x481F90, 17, "4210be50542a465e077636554709b37a123ee63ab35e682091aa0b4270354d4c"),
            (0x46E8C0, 107, "efec766a848c7ea152298c56c3184551b1b77330502b06c88c00de616b472a94"),
            (0x472970, 267, "127f81813671c6c892fc8294e5dfcd8b7132a9b292458d48ca8d91ac519730ec"),
            (0x474E50, 30, "5f48a4de1ad4172f36ea90120b05c90878db559353e6bf9516de9f1531d48b7a"),
            (0x474E70, 30, "dd561e36bb3e6c93dd5493109389ecb790460c1227779d5d771eca85db844103"),
            (0x451190, 231, "352e391c6d30a0475de5a9e4011f891250fb57bc250de63029063accf1fbd5b2"),
            (0x451110, 120, "885a0b1ef87a358b30a7a1a43199f3d0aa8a1a4deada8032567f87937a46f5a6"),
        ):
            with self.subTest(address=hex(address)):
                self.assertEqual(sha256(self.read(address, size)).hexdigest(), digest)

    def test_constructor_source_is_late_virtual_call_not_copy_or_implicit_reset(self):
        pins = {
            0x46D9E2: "c706c0a45a00e843d50100",
            0x46DA2F: "6810dc460068104c47008d86dc08000068000200006a1450c644243802",
            0x46DA51: "8d8edc300000c644242403e82f37feff",
            0x46DA88: "6880000000899f70010000899f74010000c7877801000004000000",
            0x46DAB1: "8d8f7c0100006a08c644242806894c2414e839d8faff",
            0x46DAD5: "538d8f98010000c644242808e87a1806008bcfc644242409881f899f04010000",
            0x46DB59: "8b4c242c3bcb740d8b11ff52088986b8080000eb06899eb8080000",
        }
        for address, expected in pins.items():
            with self.subTest(address=hex(address)):
                data = bytes.fromhex(expected)
                self.assertEqual(self.read(address, len(data)), data)
        for address, target in (
            (0x46D9E8, 0x48AF30), (0x46DA21, 0x463FF0),
            (0x46DA5C, 0x451190), (0x46DA71, 0x463FF0),
            (0x46DAA3, 0x463FF0), (0x46DAC2, 0x41B300),
            (0x46DAD0, 0x46DB90), (0x46DAE1, 0x4CF360),
            (0x46DAF5, 0x433080),
        ):
            self.assertEqual(self.read(address, 1), b"\xe8")
            self.assertEqual(address + 5 + struct.unpack("<i", self.read(address + 1, 4))[0], target)

    def test_reset_signed_limits_byte_stores_and_reverse_rows(self):
        pins = {
            0x46E948: "8dbed0300000899ed8080000bd000200008bcfc747f8ffffffffc647fc01e8f57af9ff83ef144d75e8",
            0x46E9C3: "8b86c80800003bc374088b8050010000eb0383c8ffbd01000000894608",
            0x46EA2B: "c786b0350000b0ffffffc786b435000050000000c786b8350000b5ffffffc786bc3500004b000000",
            0x46EB20: "8986fc180100c7860019010082000000",
            0x46EB62: "899e042901008dbe70ca0100b9000200008bc5889e08510100899e0c510100889e68b20100899e6cb201006800020000f3ab8dbe70d20100",
            0x472A59: "c786d4ff00000f00000033c08d8ed8ff000089014083c10483f80f7cf55e83c43cc3",
            0x48AF3A: "8d7a1cb91500000033c0885a04897208895a0c895a10c7421401000000895a18",
            0x48AF69: "8dba74080000b90a0000008bc6f3ab",
        }
        for address, expected in pins.items():
            with self.subTest(address=hex(address)):
                data = bytes.fromhex(expected)
                self.assertEqual(self.read(address, len(data)), data)
        self.assertEqual(
            [struct.unpack("<i", self.read(address, 4))[0]
             for address in (0x46EA31, 0x46EA3B, 0x46EA45, 0x46EA4F)],
            [-80, 80, -75, 75],
        )

    def test_embedded_ranges_and_intentionally_untouched_gaps(self):
        self.assertEqual(0x8DC + 512 * 0x14, 0x30DC)
        self.assertEqual(0x30DC + 77 * 4, 0x3210)
        self.assertEqual(0x35CC + 512, 0x37CC)
        self.assertEqual(0x37D4 + 512 * 40, 0x87D4)
        self.assertEqual(0x87D4 + 512 * 40, 0xD7D4)
        self.assertEqual(0xFFD8 + 15 * 4, 0x10014)
        self.assertEqual(0x10014 + 16 * 12, 0x100D4)
        self.assertEqual(0x100D4 + 512 * 12, 0x118D4)
        self.assertEqual(0x1DA70 + 512 * 4, 0x1E270)
        self.assertEqual(0x1414 + 0x35B0, 0x49C4)
        self.assertEqual(0x1414 + 0x118FC, 0x12D10)
        self.assertEqual(0x1414 + 0x3218, 0x462C)


if __name__ == "__main__":
    unittest.main()
