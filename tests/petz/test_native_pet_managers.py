"""Read-only evidence for manager startup and shared token construction."""

from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

from server.petz.assets import PeFile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original manager evidence")
class NativePetManagerEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pe = PeFile(Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe")
        if sha256(cls.pe.data).hexdigest() != "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab":
            raise AssertionError("Manager evidence requires the verified executable")

    def read(self, address, size):
        offset = self.pe.rva_offset(address - 0x400000, size)
        return self.pe.data[offset:offset + size]

    def test_complete_manager_and_token_bodies(self):
        for address, size, digest in (
            (0x4D1150, 251, "16887ca8f89c6b9ec8ed47f90cf11159d0ef5a4c1625f3f60680d3d7d0dab863"),
            (0x51B170, 509, "698da807ee53a18d55e8d881cb4aaf299d8c211c2105db2a672c979631f1d8a9"),
            (0x51B510, 15, "988cfc16391ddc27d1b043263c54ca009bfcde0aaf929e0e4495b5ffdec048ac"),
            (0x5779F0, 101, "562d523d47b67ad5a1f5e3208953097b981daeab9b5f218ad4c8a8b267e9c1dc"),
            (0x4FA610, 10, "01caaa228fe4f4c7fe4269994a79702b290762107c5e6b67c17e8d8525fc7585"),
            (0x519A30, 244, "7274027cd600a28c8e4f3295f05f401aac0daa52c5d3f893dd5339d3f99fa06b"),
            (0x51A2F0, 365, "8fe6baf336dddc22f51be9e9b921ad1ce6f2739014acf381e02e4c8b0ea2e4ff"),
            (0x519EB0, 429, "4a4bc702984d8b47b8b926a69dd3caf2b9e7af74a43b4bb34a3e8f54f17df0cd"),
            (0x4FF2C0, 320, "5508bc8b1dc89fa0e823bd7304723434106483d6fdeeca1e792899db908bf101"),
        ):
            with self.subTest(address=hex(address)):
                self.assertEqual(sha256(self.read(address, size)).hexdigest(), digest)

    def test_manager_initializers_and_goal_diagnostic_dispatch(self):
        for table, offset, body in (
            (0x5BF1EC, 4, 0x51B510), (0x5BF1EC, 0x28, 0x51BC90),
            (0x5BE078, 4, 0x4FF470), (0x5B8804, 4, 0x4FA610),
            (0x5B8824, 4, 0x51A060), (0x5B8830, 4, 0x51A880),
        ):
            self.assertEqual(struct.unpack("<I", self.read(table + offset, 4))[0], body)

    def test_parameterized_goal_and_nested_by_value_constructors(self):
        for address, size, digest in (
            (0x51A460, 357, "563ffb0f700e7f5cb0fc5dbdbad415c6c18806540d70b492f8c70c1049432a52"),
            (0x519710, 248, "2fc4f81ba551445e958e45472b3fc2f03c1738b2b55417ff1572491d15b0235a"),
            (0x519320, 260, "429cc17285b8256842dee0f76494c93e0723666018e11486cdef6cc7095eaa62"),
            (0x4FF830, 109, "c811ef74f40c024a7bbeaaf176f90030e19f989bec23b94ed430acbce2e090b2"),
        ):
            with self.subTest(address=hex(address)):
                self.assertEqual(sha256(self.read(address, size)).hexdigest(), digest)
        self.assertEqual(self.read(0x51A574, 3), bytes.fromhex("894638"))
        self.assertEqual(self.read(0x51A5C2, 3), bytes.fromhex("c23400"))

    def test_stochastics_constructor_allocates_then_frees_only_temporary(self):
        self.assertEqual(self.read(0x577A1F, 3), bytes.fromhex("894604"))
        self.assertEqual(self.read(0x577A35, 12), bytes.fromhex("3bc7740950e8a1c5eeff83c4"))

    def test_history_storage_construction_growth_and_release(self):
        for address, size, digest in [(5362672, 147, 'ecba266068e907c7217aada659722359c065a08d6f7e0125531929eb0435de54'), (5362832, 98, 'a6c38d985e32936e573dd6ceab6e34e2cb18f5ecc98646462bd0dd37bfd18990'), (4382896, 55, 'c12e675e11a3c53f5188939762f1554dfbf615dddfc100a96a14364ef868b2d0'), (5353776, 32, '2f84ffd0942b49700671821efb5deb1285a4aa18992c427ab4061352996618e1'), (5353808, 25, '5043c7501337067f22a54b3bc04ea92049fa7b97c0e778e73c586a344b73f5a0')]:
            with self.subTest(address=hex(address)):
                self.assertEqual(sha256(self.read(address, size)).hexdigest(), digest)
