"""Original constructor evidence; reads the installed EXE, never executes it."""

from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

from server.petz.assets import PeFile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for constructor evidence")
class NativePetConstructionEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pe = PeFile(Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe")
        if sha256(cls.pe.data).hexdigest() != (
            "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab"
        ):
            raise AssertionError("Construction evidence requires the verified original executable")

    def read(self, address, size):
        offset = self.pe.rva_offset(address - 0x400000, size)
        return self.pe.data[offset:offset + size]

    def test_complete_outer_and_small_member_constructor_bodies(self):
        for address, size, digest in (
            (0x4CF750, 1298, "5682b6324454af3c1947a42aafadb1e0a7d9bd518c6ccd0e175bc51fe976255b"),
            (0x4CFC90, 128, "033767ab85a2cfcc0f0a821cfbef9ec9d03b1d5dcd5b28f49b3feb45022d1652"),
            (0x4B92F0, 22, "47f7f0168dd9eb1ae753d5a2b4fa125c1e0a4a0c91c7126f132de02d52c9328c"),
            (0x4B9310, 22, "aa675603dd2dd189189930e4eb3be1211a0ac814be971a08aa07481b53e9fe0f"),
            (0x4ACBD0, 22, "4618842727d0650813d0ed9142c0434f1af63f19b5e3cd3f11b09bad73633844"),
            (0x4058A0, 15, "b6eadc662afbc018fea95faa7aab7739872526e287b0d9628f9239b05b6b077a"),
            (0x4D3FF0, 22, "6329bae5b8469fc952b64d20222cf25c720a6648d70c4957ea77ecd0cdc2d409"),
            (0x4D4010, 22, "559424e4c99f5b4fd39ff7a54bf22fc52f46ed2a388280b5c2d305b7e1de8835"),
            (0x48D270, 43, "5bccead4b5616385932eed417dbc23018146ff1b01d547088fd0cca79c2c13c0"),
            (0x42B8C0, 46, "e903812abf84050b7461a954596e139a57ff507388bcdde18177abcca09aea02"),
            (0x481ED0, 43, "3850126f5429f9e9866922fc3395020bcfac5499db8c41a6711cf2f064114542"),
        ):
            with self.subTest(address=hex(address)):
                self.assertEqual(sha256(self.read(address, size)).hexdigest(), digest)

    def test_complete_event_token_and_reference_lifetimes(self):
        for address, size, digest in (
            (0x4FFB10, 18, "f3a0e7bca3baab33722dfd588a3de44856b8ecc1d0734d4bf66d432610ca28a1"),
            (0x4FFB30, 227, "68046edebb12572f57f136c46282adbe5ef9bf594ef87408ffcbe060aaac173b"),
            (0x4FFC50, 19, "955eedaeed0e14d910b2869988c98ff6a4d26cddeb9694e72251739c847c1bc7"),
            (0x519270, 167, "bd1f25b69aee01bfb3fdcf0f16ac74e334dff74c670da5ab4fcd5f68fe6c6447"),
            (0x519320, 260, "429cc17285b8256842dee0f76494c93e0723666018e11486cdef6cc7095eaa62"),
            (0x519570, 161, "7d28c0b75cfb795bd820539289a8a7dd40f952e398bcb6dd34cf8122db012509"),
            (0x4FF830, 109, "c811ef74f40c024a7bbeaaf176f90030e19f989bec23b94ed430acbce2e090b2"),
            (0x4D3F80, 106, "d44d3209d890e0295ca3ba913295f3e5ecaf7d63dab4831ebd9b878666dbd668"),
            (0x4D3F20, 95, "11fdf1752e52a36bcf8e97836708c5ed76b1e50950f1872f903115f7d0cc0070"),
            (0x41B350, 65, "a56a1078a3274901d01ec5038a5aa84dfe2322e93a0280630623a66d0d1fc19a"),
            (0x51AAF0, 83, "bded42f3161ba6deb2d3e0258ad6e9059403424e89a2934fc268ade69cfaca6e"),
            (0x4EACE0, 6, "fd2b2f2f2304fe80589cbc3c1e9a7745d4199df5a33275488afb604b7c83a022"),
        ):
            with self.subTest(address=hex(address)):
                self.assertEqual(sha256(self.read(address, size)).hexdigest(), digest)

    def test_native_calls_receiver_offsets_conditionals_and_allocation_size(self):
        pins = {
            0x4CF77E: "7432",
            0x4CF786: "c78630010000bc875b00",
            0x4CF790: "c78634340000b4875b00",
            0x4CF7B2: "538bcee8466ffdff",
            0x4CF7BA: "8d8ed03c0000c744246002000000e8239bfeff",
            0x4CF7FB: "8d8e003d0000c744246003000000e87203fcff",
            0x4CF84E: "53c644246407ff150c745a00",
            0x4CF8F5: "e8e6b30100",
            0x4CF90E: "e8cdb30100",
            0x4CF922: "6aff8d4c2454c684248400000010e8fb010300",
            0x4CF950: "8bcfe8a90e0000",
            0x4CF957: "53c644246413ff150c745a00",
            0x4CFB4A: "6888bc0500",
            0x4CFB6B: "e88044f9ff",
            0x4CFB77: "3bc3c64424602774098bc8e8897f0000eb0233c0",
            0x4CFB95: "e886430000",
            0x4CFBA3: "8d8e584b0000e8a2b7f4ff",
            0x4CFBBC: "b820464544538bcfc6863a2d000001",
            0x4CFC42: "889e0f490000c6861849000001",
            0x4CFC5F: "c20400",
        }
        for address, hex_bytes in pins.items():
            with self.subTest(address=hex(address)):
                expected = bytes.fromhex(hex_bytes)
                self.assertEqual(self.read(address, len(expected)), expected)

    def test_vbtables_resolve_the_same_virtual_base_at_4bd8(self):
        root = struct.unpack("<ii", self.read(0x5B87BC, 8))
        update = struct.unpack("<ii", self.read(0x5B87B4, 8))
        self.assertEqual(root, (-0x130, 0x4AA8))
        self.assertEqual(update, (-4, 0x17A4))
        self.assertEqual(0x130 + root[1], 0x4BD8)
        self.assertEqual(0x3434 + update[1], 0x4BD8)

    def test_all_typed_references_share_real_unlink_link_destructor_release_bodies(self):
        for table in (0x5B63B4, 0x5B6400, 0x5B57EC, 0x5B5A3C, 0x5B9C78,
                      0x5B75E0, 0x5A79EC):
            with self.subTest(table=hex(table)):
                self.assertEqual(struct.unpack("<4I", self.read(table, 16)),
                                 (0x406470, 0x403300, 0x4929B0, 0x4098F0))
        # PetzInfo links target its direct +1408 head, not the sprite vbtable.
        self.assertEqual(self.read(0x4D3F5D, 5), bytes.fromhex("0508140000"))
        self.assertEqual(self.read(0x41B381, 6), bytes.fromhex("8d9608140000"))

    def test_zero_capacity_vectors_still_call_the_allocator(self):
        for call in (0x48D28B, 0x42B8DE, 0x481EEB):
            self.assertEqual(self.read(call, 1), b"\xe8")
            displacement = struct.unpack("<i", self.read(call + 1, 4))[0]
            self.assertEqual(call + 5 + displacement, 0x463FF0)


if __name__ == "__main__":
    unittest.main()
