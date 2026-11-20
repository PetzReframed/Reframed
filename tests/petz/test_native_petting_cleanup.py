"""Read-only original-PE evidence for petting cleanup and its GoalManager calls."""

from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

from server.petz.assets import PeFile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for cleanup evidence")
class NativePettingCleanupEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pe = PeFile(Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe")
        if sha256(cls.pe.data).hexdigest() != "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab":
            raise AssertionError("Cleanup evidence requires the verified original executable")

    def read(self, address, size):
        offset = self.pe.rva_offset(address - 0x400000, size)
        return self.pe.data[offset:offset + size]

    def uint(self, address):
        return struct.unpack("<I", self.read(address, 4))[0]

    def test_complete_native_bodies(self):
        bodies = [
            (0x4D6040, 146, "88732faeead98aa6f050fac017f5aa2a9053f47c6b129e5c3272a8c876eb707e"),
            (0x51BC70, 4, "01d3abacb68aac3537badfe563d0e21d0244fb61db1d805bcef8f455407fad96"),
            (0x51BAF0, 61, "c03462569a21f9b6aeae6ccc20de262bce83f0318309d267543ef557a5d6fd35"),
            (0x51BB30, 18, "8beb5a325094020ee0107eb0218522928b8ac8e052894f4f87bc92715b5daab8"),
            (0x51B520, 366, "990da8aed5c9f47650b5f16b97ec559575b91c325cc7a41589b4b6b46d10959d"),
            (0x51B690, 23, "f2e5ebb77b1fadc6b6feb660b01406e1751baedab4a602c6649afd0424c97491"),
            (0x51B6B0, 264, "a78ac4d6fd4c7155cc3b907ebd09e7de9303e7a574149a476b6ce30472e13a44"),
            (0x51CBD0, 261, "17f0449709269b0b62b34758abc30f3fc02e2ed045196b094f56e3f4f541cfce"),
            (0x51CCF0, 41, "a311a6a8237dbaadfa9204ed3d19791a607b9d61ddbd49e7e2a69b1d68597796"),
            (0x51CD20, 36, "dc38e9701d49c06535681124b1db4c5c9e2947d3af406de591281bc4c8f0faaa"),
            (0x51A0E0, 515, "fed2453e15045edf7af06814492389f4f35ebf41a874ffa08d7bb71cb2d9a74b"),
            (0x51A880, 140, "3d61cbe41aec620cc11519703eb9149d58e78d7c2c0752f6a06e075ec63d630d"),
            (0x51A060, 115, "c7289fddedfc2319c962a4715cf977ab3f05193f95ef0ae0f7f812624e307fdb"),
            (0x519EB0, 429, "4a4bc702984d8b47b8b926a69dd3caf2b9e7af74a43b4bb34a3e8f54f17df0cd"),
            (0x51C0F0, 235, "830640edd9c9987725dcdccabdf163481f74213a9fe1e2dfcb84ff7fc677a044"),
        ]
        for address, size, digest in bodies:
            with self.subTest(address=hex(address)):
                self.assertEqual(sha256(self.read(address, size)).hexdigest(), digest)

    def test_pet_virtuals_preserve_cursor_fuzz_eyes_look_order(self):
        for table in (0x5B88C0, 0x5B92D8):
            for slot, function in {
                0x5E4: 0x4D6040, 0x5C4: 0x4D6020, 0x47C: 0x4CFDF0,
                0x3BC: 0x4B7510, 0x3B4: 0x4B72C0, 0x3AC: 0x4B7480,
            }.items():
                self.assertEqual(self.uint(table + slot), function)
        self.assertEqual(self.read(0x4D6043, 23), bytes.fromhex(
            "8b0d383266006a00e8d08af8ff8b068bceff90c4050000"))
        self.assertEqual(self.read(0x4D605A, 46), bytes.fromhex(
            "8b168bceff927c04000084c0740c8b068bceff90bc030000eb0a"
            "8b168bceff92b40300008b068bceff90ac030000"))

    def test_cleanup_uses_active_goal_flag138_actor_flag4a74_and_exact_manager_arguments(self):
        self.assertEqual(self.read(0x4D6088, 74), bytes.fromhex(
            "8b8e503d00008b11ff520c8a883801000084c974268a86744a000084c0751c"
            "8b8e503d00006a016a008b01ff50248b8e503d00008b11ff52145ec3"
            "8b8e503d00006a028b01ff505c5ec3"))
        # The two branches are DeleteGoal(0,true); UpdateGoals(), or
        # SetPlanStepStatus(2), which itself calls UpdateGoals().
        for slot, function in {
            0x0C: 0x51BC70, 0x14: 0x51B520, 0x1C: 0x51B690,
            0x20: 0x51B6B0, 0x24: 0x51BAF0, 0x28: 0x51BC90,
            0x50: 0x51CBD0, 0x5C: 0x51BB30, 0x60: 0x51CCF0, 0x64: 0x51CD20,
        }.items():
            self.assertEqual(self.uint(0x5BF1EC + slot), function)
        self.assertEqual(self.read(0x51BB30, 18), bytes.fromhex(
            "8b41148b5424048950748b01ff5014c20400"))

    def test_empty_goal_invokes_live_owner_2d8_before_reloading_token(self):
        self.assertEqual(self.read(0x51b53c, 11), bytes.fromhex('8b4e108b01ff90d8020000'))
        self.assertEqual(self.read(0x51b55d, 3), bytes.fromhex('8b4e14'))

    def test_token_stride_and_copy_do_not_replace_tokens_or_copy_extra_references(self):
        self.assertEqual(self.read(0x51B694, 16), bytes.fromhex(
            "8b49148d0480c1e00603c88b11ff5204"))
        self.assertEqual(self.read(0x51B7A0, 18), bytes.fromhex(
            "8887380100008b8e3c010000898f3c010000"))
        # Plan operator= jumps directly from +bc to +e0/+e4, leaving the
        # reference objects at +c0/+d0 in the destination untouched.
        self.assertEqual(self.read(0x51A278, 30), bytes.fromhex(
            "8b8fbc000000898ebc0000008b97e00000008d8ee40000008996e0000000"))
        self.assertEqual(self.uint(0x5B8830 + 4), 0x51A880)
        self.assertEqual(self.uint(0x5B8824 + 4), 0x51A060)
        for table in (0x5B57EC, 0x5B5A3C):
            self.assertEqual(struct.unpack("<4I", self.read(table, 16)),
                             (0x406470, 0x403300, 0x4929B0, 0x4098F0))

    def test_update_goals_and_diagnostic_gates_and_real_owner_dispatch(self):
        self.assertEqual(self.read(0x51B526, 11), bytes.fromhex("8a462084c00f8458010000"))
        self.assertEqual(self.read(0x51BC96, 17), bytes.fromhex("8b4e108b81e43c000085c00f8456020000"))
        for table in (0x5B88C0, 0x5B92D8):
            for slot, function in {
                0x2D8: 0x51F860, 0x2DC: 0x551FD0,
                0x2F4: 0x551F90, 0x2F8: 0x56DD40, 0x134: 0x420D20,
            }.items():
                self.assertEqual(self.uint(table + slot), function)
        self.assertEqual(struct.unpack("<6I", self.read(0x51CCD8, 24)),
                         (0x51CC23, 0x51CC82, 0x51CC2C, 0x51CC54, 0x51CC60, 0x51CC6C))


if __name__ == "__main__":
    unittest.main()
