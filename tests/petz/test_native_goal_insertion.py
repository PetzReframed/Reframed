"""Whole-body read-only evidence for GoalManager::AddGoal and reached helpers."""

from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

from server.petz.assets import PeFile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for AddGoal evidence")
class NativeGoalInsertionEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pe = PeFile(Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe")
        if sha256(cls.pe.data).hexdigest() != "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab":
            raise AssertionError("AddGoal evidence requires the verified original executable")

    def read(self, address, size):
        offset = self.pe.rva_offset(address - 0x400000, size)
        return self.pe.data[offset:offset + size]

    def uint(self, address):
        return struct.unpack("<I", self.read(address, 4))[0]

    def test_complete_bodies_including_continuation_beyond_first_ret(self):
        for address, size, digest in [
            (0x51B7C0, 0x321, "b04c26d73fc7a2629f90724fe11a906528d16be3561bd4dbf3d0c423e9540d15"),
            (0x51C040, 0x52, "2c06a721d7e39c926c92b308e9ccb03ba78a25fc926c542904cd8e15f960efde"),
            (0x57E4C0, 0x3F, "306339ef49921effb6879a032315f446c80f6d09bc4e70c24b25c662fbb4345a"),
            (0x5523F0, 0x9E, "d1eac494b3be62b76978960b877fcf90bfffca7d67327741a644216e2e0fed84"),
            (0x5201C0, 0x15B, "dec9a4bf94a7f4b2a277ef349a0b7630c23bd8a4ce3b8616c7b91d867eb51fd0"),
            (0x4098F0, 1, "ae3f4619b0413d70d3004b9131c3752153074e45725be13b9a148978895e359e"),
        ]:
            with self.subTest(address=hex(address)):
                self.assertEqual(sha256(self.read(address, size)).hexdigest(), digest)
        self.assertEqual(self.read(0x51B8AA, 3), bytes.fromhex("c20400"))
        self.assertEqual(self.read(0x51BADE, 3), bytes.fromhex("c20400"))
        self.assertEqual(self.read(0x51BAE1, 15), b"\x90" * 15)

    def test_vtables_for_manager_and_proven_pet_owners(self):
        for offset, body in {
            0x0C: 0x51BC70, 0x10: 0x51B7C0, 0x14: 0x51B520,
            0x1C: 0x51B690, 0x20: 0x51B6B0, 0x24: 0x51BAF0,
            0x28: 0x51BC90, 0x38: 0x51C040,
        }.items():
            self.assertEqual(self.uint(0x5BF1EC + offset), body)
        for table in (0x5B7E28, 0x5B88C0, 0x5B92D8):
            for offset, body in {
                0x310: 0x57E4C0, 0x2E4: 0x5201C0, 0x2E0: 0x5523F0, 0x2DC: 0x551FD0,
            }.items():
                self.assertEqual(self.uint(table + offset), body)

    def test_owner_gate_precedes_priority_zero_and_willingness_has_writable_local_and_raw_targets(self):
        self.assertEqual(self.read(0x51B7CE, 40), bytes.fromhex(
            "8b4e108b01ff90100300008b5c242484c0740a837b38640f85ec020000"
            "8b433885c00f84e1020000"))
        self.assertEqual(self.read(0x51B7FA, 28), bytes.fromhex(
            "8b43248b4e10508b43148b11508d442424508b430450ff92e4020000"))
        # 5201c0 exits without services for all priorities except 75.
        self.assertEqual(self.read(0x5201C6, 18), bytes.fromhex(
            "bb4b000000578b008bf93bc30f853d010000"))

    def test_all32_breeds_inherit_original_priority_adjustment(self):
        from tests.petz.test_native_breed_startup_values import NativeBreedStartupValuesTests
        NativeBreedStartupValuesTests.setUpClass()
        audit = NativeBreedStartupValuesTests()
        for row, module, original in audit.modules():
            with self.subTest(module=row['name']):
                self.assertEqual(sha256(original).hexdigest(), row['sha256'])
                pointer = struct.unpack('<I', module.get_data(row['vtableRva'] + 0x2e4, 4))[0]
                code = module.get_data(pointer - 0x10000000, 6)
                self.assertEqual(code[:2], b'\xff\x25')
                iat = struct.unpack('<I', code[2:])[0]
                entry = next(item for dll in module.DIRECTORY_ENTRY_IMPORT for item in dll.imports if item.address == iat)
                self.assertEqual(audit.exports[entry.ordinal][1], 0x5201c0)

    def test_duplicate_first_target_only_id10_exemption_and_advance_after_delete(self):
        self.assertEqual(self.read(0x51B81A, 57), bytes.fromhex(
            "8b4e148b53048d040f8b4c0f043bca75198b50148b43143bd0750f83f90a740a"
            "8b066a00558bceff502481c7400100004581ff800c00007cc7"))

    def test_signed_priority_cutoff98_ten_slots_and_ret_capacity(self):
        self.assertEqual(self.read(0x51B853, 63), bytes.fromhex(
            "8b54241c33c9894c241433c083fa627c098b7e143b5438387d1c"
            "8b7e143b5438387f130540010000413d800c00007cdc894c2414eb09"
            "83f90a894c24147c1b"))
        self.assertEqual(self.read(0x51B89B, 5), bytes.fromhex("e850e0eeff"))
        self.assertEqual(self.read(0x4098F0, 1), b"\xc3")

    def test_suspend_before_null_registry_dereference_and_last_goal_copy(self):
        self.assertEqual(self.read(0x51B8C2, 57), bytes.fromhex(
            "83fa010f85a8000000c700020000008b46148d3c288b44280485c07c13"
            "3b05c4b066007d0b8b15c0b066008b0482eb0233c08a501684d27478"))
        self.assertEqual(self.read(0x51B8FB, 11), bytes.fromhex("8d5e24578bcbe86adcffff"))
        self.assertEqual(self.read(0x51B96D, 6), bytes.fromhex("898664010000"))

    def test_temporary_active_replacement_shift_copy_and_clear_virtual_order(self):
        self.assertEqual(self.read(0x51B973, 70), bytes.fromhex(
            "85c975148b4e148a813801000084c07407c644241301eb228b442418bf08000000"
            "3bc77f158b168d470150578bceff52208b4424184f3bf87deb8b4424188b16508bceff521c"))

    def test_post_insert_limits_print_interrupt_pause_new_id_and_conditional_update(self):
        self.assertEqual(self.read(0x51BA88, 89), bytes.fromhex(
            "8b16ff52388b066a026a198bceff50388b168bceff52288b44241885c075308b4e10"
            "8b01ff90e00200008a44241384c074168b46148b4e108b40048b1150ff92dc020000"
            "84c075078b168bceff52145f5e5d5b83c410c20400"))
        # Delete advances its index even though each call shifts the remaining goals.
        self.assertEqual(self.read(0x51C072, 32), bytes.fromhex(
            "2b5424148d3c323bf77d0f8b036a01568bcbff5024463bf77cf15f5e5bc20800"))


if __name__ == "__main__":
    unittest.main()
