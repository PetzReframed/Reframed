"""Read-only original-PE evidence for EmotionManager and its real consumers."""

from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

from server.petz.assets import PeFile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for emotion evidence")
class NativePetEmotionsEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pe = PeFile(Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe")
        if sha256(cls.pe.data).hexdigest() != "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab":
            raise AssertionError("Emotion evidence requires the verified original executable")

    def read(self, address, size):
        offset = self.pe.rva_offset(address - 0x400000, size)
        return self.pe.data[offset:offset + size]

    def uint(self, address):
        return struct.unpack("<I", self.read(address, 4))[0]

    def test_complete_recovered_bodies(self):
        bodies = [
            (0x4FF2C0, 320, "5508bc8b1dc89fa0e823bd7304723434106483d6fdeeca1e792899db908bf101"),
            (0x4FF470, 80, "7bcb46ab122dd6a90f09e1c674748a37d891102e3406290aa584728af4ae3b88"),
            (0x4FF4C0, 92, "5791e0126b3428a2cf7e3df07544973201ea7ceec3cc9e049d12eb5a144f33b2"),
            (0x4FF520, 23, "e3e63831323b65b27e0c62988806bde81b7f0887cfb0711331487af6554b3e7f"),
            (0x4FF540, 54, "f95786010f7d19868f0c76b8d5a346db2cefb673676da1739b04e1d2248463dd"),
            (0x4FF580, 243, "18ef7fc6eb1319eea75c9d619aee87942d7ae20f3cd97f1e81d6397e81816555"),
            (0x4FF680, 53, "583d134fc49e13dd9b6c32c8dc5ca597cb5a72d8baed119d98b7e8945cc91c99"),
            (0x4FF6C0, 68, "7a5b756b36d0103c4bb884edc04df6833c0e403841412bc539e5596c5cf3418b"),
            (0x4FF710, 222, "03846923c19026bd01c07ec8d805cc2e8329a0df63c2b67bd8abb5b376ba2a32"),
            (0x4FF7F0, 59, "7015878af8054f8b8753c20fe2274f25a84fff6fab64ddb7b202e5fb3f8edfcb"),
            (0x4FF270, 18, "4adab01a129cafa81a80999329f13e458cdbbb6a622958daed4fb05a5dd876a7"),
            (0x519270, 167, "bd1f25b69aee01bfb3fdcf0f16ac74e334dff74c670da5ab4fcd5f68fe6c6447"),
            (0x519500, 100, "8932d7d5a3f1b2be8231a29c5ea0b5462e0fefa1b4603193c5eae04a03bc8a7b"),
            (0x519570, 160, "bbce14c36651dde019e78d07b3f3a099080475586156c11e7f4d9bd711173721"),
            (0x51AAF0, 83, "bded42f3161ba6deb2d3e0258ad6e9059403424e89a2934fc268ade69cfaca6e"),
            (0x535420, 181, "994750cde6d056c805a4e2b03c70ab9ae1760a26f95fa9cb36eafd5d87274a16"),
            (0x535500, 188, "4aaa6ab28e80d4a574f29f1793d7e3139a9402b5c7815e4f5e0873171aff59bc"),
            (0x5355F0, 76, "e77717f7fe4cd682a11d374ca3929a109d8ec8b777a18fa76ccf99fe6c1fdf5c"),
            (0x535860, 157, "af43553f7931a915415aa595e154f96dc2b01de638c823a83dca3fcd71a805a8"),
            (0x4FF8E0, 137, "c3d03a808f725cd85d0ab908d04a385e8bebae0dfde19359ed4cd6bae0a73a19"),
        ]
        for address, size, digest in bodies:
            with self.subTest(address=hex(address)):
                self.assertEqual(sha256(self.read(address, size)).hexdigest(), digest)

    def test_emotion5_canonical_virtual(self):
        for table in [0x5b7e28, 0x5b88c0, 0x5b92d8]:
            self.assertEqual(self.uint(table + 0x784), 0x535860)

    def test_manager_and_token_virtuals(self):
        self.assertEqual(struct.unpack("<10I", self.read(0x5BE078, 40)), (
            0x4FF400, 0x4FF470, 0x4FF4C0, 0x4FF520, 0x4FF540,
            0x4FF580, 0x4FF680, 0x4FF6C0, 0x4FF710, 0x4FF7F0))
        self.assertEqual(struct.unpack("<2I", self.read(0x5BE06C, 8)), (0x4CFC70, 0x4FF270))
        self.assertEqual(struct.unpack("<4I", self.read(0x5B57EC, 16)),
                         (0x406470, 0x403300, 0x4929B0, 0x4098F0))

    def test_countdown_signed_branch_reset_and_original_index_skip(self):
        self.assertEqual(self.read(0x4FF4C3, 24), bytes.fromhex(
            "8b56104a8bc289561085c07f4a535733dbc7461014000000"))
        self.assertEqual(self.read(0x4FF4DD, 28), bytes.fromhex(
            "8b460403c7837804ff74298b482c85c97f0a8b16538bceff5218eb0c"))
        self.assertEqual(self.read(0x4FF4F9, 24), bytes.fromhex(
            "8b4e14508b11ff92fc02000083c7304381ffa00500007ccc"))

    def test_dispatch_router_and_shared_simple_body(self):
        self.assertEqual(struct.unpack("<10I", self.read(0x5354D8, 40)), (
            0x53546C, 0x53547B, 0x5354D1, 0x53548A, 0x535499,
            0x5354A8, 0x5354D1, 0x5354B7, 0x5354D1, 0x5354C6))
        for table in (0x5B88C0, 0x5B92D8):
            self.assertEqual(self.uint(table + 0x2FC), 0x535420)
            self.assertEqual(self.uint(table + 0x728), 0x4F5C60)
            self.assertEqual(self.uint(table + 0x308), 0x535400)
            self.assertEqual(struct.unpack("<7I", self.read(table + 0x774, 28)), (
                0x5355F0, 0x5355F0, 0x535640, 0x535900, 0x535860, 0x535F60, 0x536170))
        self.assertEqual(self.read(0x4F5C60, 13), bytes.fromhex("8b4424048b80043d0000c20400"))
        self.assertEqual(self.uint(0x5BF1EC + 0x30), 0x51BF60)

    def test_diagnostics_native_gate_and_all_thirty_rows(self):
        self.assertEqual(self.read(0x4FF714, 17), bytes.fromhex(
            "8b43148b88e83c000085c90f84c6000000"))
        self.assertEqual(self.read(0x64C644, 42), b" " * 41 + b"\0")
        self.assertEqual(self.read(0x64C68C, 10), b"%s: %s %d\0")
        line_format = b"%d: %s of %d of %s from %s\0"
        self.assertEqual(self.read(0x64C670, len(line_format)), line_format)
        self.assertEqual(self.read(0x4FF7DC, 6), bytes.fromhex("81fda0050000"))

    def test_consumers_query_remove_and_add_are_real_manager_calls(self):
        # Actor removal cleanup calls +24, not just the ordinary update +08.
        self.assertEqual(self.read(0x51F016, 12), bytes.fromhex("8b8e543d0000578b11ff5224"))
        for address in (0x520437, 0x52044A, 0x52045D, 0x520470, 0x520483,
                        0x56DE96, 0x56DEA8, 0x56DEB8, 0x56DECA, 0x56DEDC,
                        0x503357, 0x508C97, 0x57A99E):
            self.assertEqual(self.read(address, 6), bytes.fromhex("8b8e543d0000"))
        # The aggregate actor getter sums the same live array, but stops at 0.
        self.assertEqual(self.read(0x535554, 6), bytes.fromhex("8b81543d0000"))
        self.assertEqual(self.read(0x535565, 6), bytes.fromhex("8b0885c97419"))


if __name__ == "__main__":
    unittest.main()
