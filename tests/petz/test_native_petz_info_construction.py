"""Read-only original PetzInfo constructor evidence; never executes game code."""

from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

from server.petz.assets import PeFile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original evidence")
class NativePetzInfoConstructionEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pe = PeFile(Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe")
        if sha256(cls.pe.data).hexdigest() != (
            "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab"
        ):
            raise AssertionError("PetzInfo evidence requires the verified original executable")

    def read(self, address, size):
        offset = self.pe.rva_offset(address - 0x400000, size)
        return self.pe.data[offset:offset + size]

    def test_complete_constructor_and_reachable_helper_bytes(self):
        # Exclusive ends include RET, exclude padding. The setter's timed
        # branch and vector growth branch are pinned too, although fresh
        # construction cannot reach either (mode=0, capacity=request=9).
        for address, size, digest in (
            (0x4D7B10, 526, "debea0cfb7fa19a325adddfa09ca14b418330c683a2a6aba4c3e78835149ade2"),
            (0x4D75E0, 429, "a66c93c2f7056532ec496b94ec08b117d3a77195f5d93838e8a859ce75e309cb"),
            (0x4C7100, 250, "88f07a82746550063545fb2223866f2799e0202dc5fc49ff7476c591c985be00"),
            (0x4C6A50, 22, "08668e4c2610d5eb2c896aae1cd96d15b1f5fe81971edc4ea3d9177a07ebccf7"),
            (0x4CC500, 256, "9f9c4f70e03f5bb5d57b79748bb3981cd616ae12892f2299bb327b7f19e99d89"),
            (0x4CC600, 129, "dbcfa0e5179e2634a69c73424ed2fb9f88fa64d1f6abfe4f43d0955d86d7b781"),
            (0x46D910, 35, "9fc848752fc68343f4f89270c9ed93c1147073014b61441e646819bd540f0654"),
            (0x45B4E0, 37, "452cfe34bdd315540f0471a793442ce629465e47ae047e1342e98f622cdb9476"),
            (0x45B590, 271, "14e6baafcb2f82c5d25574fedb80b29b55093d19738e2fac8bcee063b89b5d8a"),
        ):
            with self.subTest(address=hex(address)):
                self.assertEqual(sha256(self.read(address, size)).hexdigest(), digest)

    def test_required_large_lnz_boundary_bodies_are_identified_not_stubbed(self):
        for address, size, digest in (
            (0x46D9C0, 459, "e313a135887208bf212cdefdbe6c77820069127fa4d3da0d6fcd6416a699d7e6"),
            (0x46E930, 685, "2f9728463053e10500c6307232caeec5c132a4dca6d5fdf57cca5373289c07f9"),
        ):
            with self.subTest(address=hex(address)):
                self.assertEqual(sha256(self.read(address, size)).hexdigest(), digest)

    def test_direct_head_native_initialization_order_and_no_sprite_vbtable(self):
        pins = {
            0x4D7B30: "e8abfaffff",
            0x4D7B43: "8dbe08140000",
            0x4D7B59: "8d8e14140000c644241c01e897f5feff",
            0x4D7BC4: "53c644242002899ec0bb0500899ec4bb0500899ec8bb0500e80fc4f8ff8986c0bb0500",
            0x4D7C6B: "68f0cb4a0068506a4c006a048d8604bc05006a10c644242c06899e00bc050050e882c60b00",
            0x4D7C90: "c707a49d5b00b90a00000033c08dbe44bc0500899e84bc0500c706909d5b00f3abb9060000008dbe6cbc0500f3ab",
            0x4D7CCF: "89198b50083bd374228b108d68fc3bd574168b6804896a088b50048b28896a048d50fc895004891089580883c10483c0104f75cc",
        }
        for address, expected in pins.items():
            with self.subTest(address=hex(address)):
                data = bytes.fromhex(expected)
                self.assertEqual(self.read(address, len(data)), data)

    def test_lnz_receivers_constructor_then_reset_and_descriptor_null_branch(self):
        pins = {
            0x4C7120: "5389742414e89668faff",
            0x4C7130: "538bcf895c2424e88468faff",
            0x4C7142: "538bcdc644242401e87168faff",
            0x4C714F: "8bcec644242002899e5ca70500e8cf77faff8bcfe8c877faff8bcde8c177faff",
            0x4C717E: "897c24143bfbc64424200374528befbb12",
            0x4C7192: "8bcde87767faff81c5c40000004b75f0",
            0x4C71A2: "33c08987c80d00006a10c6442424048987cc0d00008987d00d0000c787d40d000002000000e824cef9ff8987cc0d000083c404",
            0x4C71D5: "89be60a70500eb0833c0898660a70500",
        }
        for address, expected in pins.items():
            with self.subTest(address=hex(address)):
                data = bytes.fromhex(expected)
                self.assertEqual(self.read(address, len(data)), data)
        self.assertEqual(0x1414 + 3 * 0x1E274 + 8, 0x5BB78)
        self.assertEqual(18 * 0xC4 + 0x10, 0xDD8)
        self.assertEqual(0x1414 + 0x3218, 0x462C)
        self.assertEqual(0x1414 + 0x118FC, 0x12D10)

    def test_trait_allocation_memset_and_virtual_setter(self):
        allocation = bytes.fromhex("688c010000896c2418891e895e04c7460809000000")
        self.assertEqual(self.read(0x4D763D, len(allocation)), allocation)
        zero = bytes.fromhex("8bfec1e902f3ab8bcb83e103f3aa")
        self.assertEqual(self.read(0x4CC62D, len(zero)), zero)
        self.assertEqual(struct.unpack("<I", self.read(0x5A95BC + 0x10, 4))[0], 0x45B590)
        self.assertEqual(self.read(0x45B5B4, 4), bytes.fromhex("837f1c03"))
        self.assertEqual(self.read(0x45B4EF, 3), bytes.fromhex("89481c"))
        self.assertEqual(9 * 0x2C, 0x18C)

    def test_shared_petz_info_reference_table_slots(self):
        self.assertEqual(struct.unpack('<IIII', self.read(0x5a79ec,16)),
                         (0x406470,0x403300,0x4929b0,0x4098f0))


if __name__ == "__main__":
    unittest.main()
