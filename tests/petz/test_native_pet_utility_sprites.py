"""Read-only original evidence for utility startup, identity and registration."""
from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

from server.petz.assets import PeFile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original evidence")
class NativePetUtilitySpriteEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pe = PeFile(Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe")
        if sha256(cls.pe.data).hexdigest() != (
            "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab"
        ):
            raise AssertionError("Utility evidence requires the verified original executable")

    def read(self, address, size):
        offset = self.pe.rva_offset(address - 0x400000, size)
        return self.pe.data[offset:offset + size]

    def words(self, address, count):
        return struct.unpack("<" + "I" * count, self.read(address, count * 4))

    def test_complete_recovered_bodies(self):
        for start, end, digest in (
            (0x4D0A10, 0x4D0C03, "90c956cd9f5a64bd8ef610b2fa551201eb5d8732b6f4dc441489b79d74460e3d"),
            (0x4EAD00, 0x4EADA9, "292adc54e8705842111bc5b4d09c10e9be676885388796f0bfbb83b705c17b38"),
            (0x4EADF0, 0x4EAE3C, "efd79c895fb5efb6de1cd8cd5a5a5b122a42482fcb8500b50ed69dda9f47761d"),
            (0x4C8F70, 0x4C9084, "95c3d336c566d8b6e35e199715c44aca3f496c4bb5f0cf28d37ae3d9020aa194"),
            (0x4CDCA0, 0x4CDE3D, "4b8261c717f256069ac62fa1c592251100efa50007f57e84d4e8a9f1551598dc"),
            (0x4CDF00, 0x4CDF35, "c64c21a9191c924229eb31e6109d2f26a153c9ed3441b349cc73f49d0496c664"),
            (0x47B130, 0x47B1B8, "a726328846ab46f728419d79a34e66f680d9343642a025c30b70d1410fcc0258"),
            (0x4058D0, 0x40593F, "f9c83992319f5c3406a50b0a2d953744ca4ccf95e1fca13a301c5a1e7346d947"),
        ):
            with self.subTest(start=hex(start)):
                self.assertEqual(sha256(self.read(start, end - start)).hexdigest(), digest)

    def test_three_actual_allocations_constructors_ids_and_initializers(self):
        for address, target in (
            (0x4D0A2F, 0x463FF0), (0x4D0AC7, 0x463FF0), (0x4D0B5F, 0x463FF0),
            (0x4D0A4B, 0x4EAD00), (0x4D0AE3, 0x4EAD00), (0x4D0B7B, 0x4EAD00),
            (0x4D0AB2, 0x4AC930), (0x4D0B4A, 0x4AC930), (0x4D0BE2, 0x4AC930),
            (0x4D0ABD, 0x4EADF0), (0x4D0B55, 0x4EADF0), (0x4D0BED, 0x4EADF0),
            (0x4EAD62, 0x4A6700), (0x4EAE18, 0x4C8F70), (0x4EAE2C, 0x4CDCA0),
            (0x4C903E, 0x4AC930),
        ):
            with self.subTest(address=hex(address)):
                self.assertEqual(self.read(address, 1), b"\xe8")
                relative, = struct.unpack("<i", self.read(address + 1, 4))
                self.assertEqual(address + 5 + relative, target)
        for address in (0x4D0A2A, 0x4D0AC2, 0x4D0B5A):
            self.assertEqual(self.read(address, 5), bytes.fromhex("686c3c0000"))

    def test_stack_abi_leaves_minus_one_for_two_argument_alpo_initializer(self):
        self.assertEqual(self.read(0x4EAE09, 3), bytes.fromhex("6aff50"))
        self.assertEqual(self.read(0x4C9081, 3), bytes.fromhex("c20800"))
        self.assertEqual(self.read(0x4EAE1D, 9), bytes.fromhex("508bceff97f4010000"))
        self.assertEqual(self.read(0x4A6E1F, 3), bytes.fromhex("c20800"))
        self.assertEqual(self.read(0x4EAE39, 3), bytes.fromhex("c20800"))
        self.assertEqual(self.read(0x64AF9C, 8), b"Utility\0")
        self.assertEqual(self.read(0x646F44, 5), b"Crib\0")

    def test_virtual_bases_identity_and_reference_dispatch(self):
        self.assertEqual(struct.unpack("<ii", self.read(0x5BC100, 8)), (-0x130, 0x3B30))
        self.assertEqual(struct.unpack("<ii", self.read(0x5BC0F8, 8)), (-4, 0x82C))
        for slot, target in ((0x10, 0x4B2670), (0x68, 0x420C90), (0x188, 0x4EADB0),
                             (0x190, 0x4206D0), (0x1F4, 0x4A6E00)):
            self.assertEqual(self.words(0x5BBE20 + slot, 1), (target,))
        self.assertEqual(self.read(0x4EADB0, 5), bytes.fromhex("66b8d300c3"))
        self.assertEqual(self.words(0x5B75E0, 4), (0x406470, 0x403300, 0x4929B0, 0x4098F0))

    def test_constructor_only_cleanup_states_and_virtual_head_cleanup(self):
        self.assertEqual(self.words(0x5DEC68, 3), (0x19930520, 3, 0x5DEC88))
        self.assertEqual(self.words(0x5DEC88, 6), (
            0xFFFFFFFF, 0x59AC20, 0xFFFFFFFF, 0x59AC2B, 0xFFFFFFFF, 0x59AC36,
        ))
        for address in (0x59AC20, 0x59AC2B, 0x59AC36):
            self.assertEqual(self.read(address, 4), bytes.fromhex("8b45f050"))
            relative, = struct.unpack("<i", self.read(address + 5, 4))
            self.assertEqual(address + 9 + relative, 0x463FE0)
        self.assertEqual(self.words(0x5E01F0, 3), (0x19930520, 1, 0x5E0210))
        self.assertEqual(self.words(0x5E0210, 2), (0xFFFFFFFF, 0x59C1B0))
        for address in (0x4D0A62, 0x4D0AFA, 0x4D0B92):
            self.assertEqual(self.read(address, 8), bytes.fromhex("c7442414ffffffff"))

    def test_real_empty_scene_guards_precede_registration_vector_append(self):
        self.assertEqual(self.read(0x4C1FF0, 6), bytes.fromhex("39bd643b0000"))
        self.assertEqual(self.read(0x4CDA25, 3), bytes.fromhex("8b4110"))
        self.assertEqual(self.read(0x4CDCC1, 7), bytes.fromhex("c683683b000001"))
        self.assertEqual(self.read(0x4CDDC2, 3), bytes.fromhex("894608"))
        self.assertEqual(self.read(0x4CDDD9, 4), bytes.fromhex("893ef3ab"))
        self.assertEqual(self.read(0x4CDE03, 9), bytes.fromhex("8b46048b0e40894604"))


if __name__ == "__main__":
    unittest.main()
