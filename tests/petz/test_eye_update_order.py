"""Opt-in read-only landmarks for native eye updates, geometry and target conversion."""

from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

from server.petz.assets import PeFile
from server.petz.scp import command_table


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for native eye-order evidence")
class NativeEyeUpdateOrderTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pe = PeFile(Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe")
        expected = "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab"
        if sha256(cls.pe.data).hexdigest() != expected:
            raise AssertionError("Eye-order landmarks require the verified supplied executable revision")

    def read(self, address: int, size: int) -> bytes:
        offset = self.pe.rva_offset(address - 0x400000, size)
        return self.pe.data[offset:offset + size]

    def uint(self, address: int) -> int:
        return struct.unpack("<I", self.read(address, 4))[0]

    def assert_call(self, address: int, target: int) -> None:
        self.assertEqual(self.read(address, 1), bytes([0xE8]))
        displacement = struct.unpack("<i", self.read(address + 1, 4))[0]
        self.assertEqual(address + 5 + displacement, target)

    def assert_virtual_call(self, address: int, register: int, slot: int) -> None:
        instruction = (bytes([0xFF, 0x50 + register, slot]) if slot < 0x80 else
                       bytes([0xFF, 0x90 + register]) + struct.pack("<I", slot))
        self.assertEqual(self.read(address, len(instruction)), instruction)

    def test_added_ball_fill_and_outline_apply_definition_palette_aliases(self):
        for address, field in ((0x470CBB, 0x10), (0x470CF3, 0x14)):
            with self.subTest(field=field):
                expected = bytes.fromhex(
                    f"8b 47 {field:02x} 85 c0 75 07 c7 47 {field:02x} f4 00 00 00 "
                    f"81 7f {field:02x} ff 00 00 00 75 07 c7 47 {field:02x} f5 00 00 00 "
                    f"83 7f {field:02x} 08 75 07 c7 47 {field:02x} f8 00 00 00 "
                    f"83 7f {field:02x} 09 75 07 c7 47 {field:02x} 07 00 00 00")
                self.assertEqual(self.read(address, len(expected)), expected)

    def test_base_ball_fill_and_outline_apply_definition_palette_aliases(self):
        self.assertEqual(self.read(0x471543, 18), bytes.fromhex(
            "8b 4c 24 10 8d 84 8d d4 d7 00 00 8b 8c 8d d4 d7 00 00"))
        self.assertEqual(self.read(0x471583, 18), bytes.fromhex(
            "8b 54 24 10 8b 8c 95 d4 e7 00 00 8d 84 95 d4 e7 00 00"))
        expected = bytes.fromhex(
            "85 c9 75 06 c7 00 f4 00 00 00 81 38 ff 00 00 00 75 06 c7 00 f5 00 00 00 "
            "83 38 08 75 06 c7 00 f8 00 00 00 83 38 09 75 06 c7 00 07 00 00 00")
        for address in (0x471555, 0x471595):
            self.assertEqual(self.read(address, len(expected)), expected)

    def test_line_fill_and_both_edges_apply_definition_palette_aliases(self):
        self.assert_call(0x4712EC, 0x472A80)
        for address, modrm, store in ((0x472D18, 0x38, 0), (0x472D47, 0x3A, 2),
                                       (0x472D76, 0x3F, 7)):
            with self.subTest(address=address):
                expected = bytes.fromhex(
                    f"83 {modrm:02x} 00 75 06 c7 {store:02x} f4 00 00 00 "
                    f"81 {modrm:02x} ff 00 00 00 75 06 c7 {store:02x} f5 00 00 00 "
                    f"83 {modrm:02x} 08 75 06 c7 {store:02x} f8 00 00 00 "
                    f"83 {modrm:02x} 09 75 06 c7 {store:02x} 07 00 00 00")
                self.assertEqual(self.read(address, len(expected)), expected)

    def test_callback_blocks_pass_resolved_operands_in_order_and_store_the_full_count(self):
        self.assert_call(0x482BFC, 0x48D6C0)
        self.assert_call(0x482C2A, 0x48D6C0)
        self.assertEqual(self.read(0x482C2F, 14), bytes.fromhex(
            "8b 16 50 57 8b ce ff 92 1c 01 00 00 8b f8"))
        self.assertEqual(self.read(0x482C42, 21), bytes.fromhex(
            "42 50 89 91 98 00 00 00 8b 16 57 8b ce ff 92 1c 01 00 00 8b f8"))
        self.assertEqual(self.read(0x482D72, 15), bytes.fromhex(
            "8b 96 c0 2f 00 00 85 ff 89 bc 96 ec 2f 00 00"))

    def test_pet_callbacks_dispatch_percent_adult_sound_and_shell_mode_without_parameter_comparison(self):
        for vtable in (0x5B88C0, 0x5B92D8):
            self.assertEqual(self.uint(vtable + 0x11C), 0x57E250)
            self.assertEqual(self.uint(vtable + 0x2B8), 0x420B90)
            self.assertEqual(self.uint(vtable + 0x8E4), 0x57E2A0)
        self.assertEqual(self.read(0x57E250, 77), bytes.fromhex(
            "8b 44 24 04 83 e8 00 74 2f 48 74 1c 48 74 05 33 c0 c2 08 00 "
            "e8 87 a1 ef ff 8b 50 30 33 c9 85 d2 0f 94 c1 8b c1 c2 08 00 "
            "8b 11 ff 92 e4 08 00 00 25 ff 00 00 00 c2 08 00 "
            "8b 54 24 08 8b 01 52 ff 90 b8 02 00 00 25 ff 00 00 00 c2 08 00"))

    def test_pet_percent_callback_uses_shifted_raw_rand_and_a_strict_unclamped_threshold(self):
        self.assertEqual(self.read(0x420B90, 31), bytes.fromhex(
            "ff 15 a8 73 5a 00 c1 f8 02 99 b9 64 00 00 00 f7 f9 "
            "8b 4c 24 04 33 c0 3b d1 0f 9c c0 c2 04 00"))

    def test_fudger_selectors_clear_previous_requests_then_select_individual_or_verified_groups(self):
        self.assertEqual(self.read(0x4813A4, 17), bytes.fromhex(
            "b9 3b 00 00 00 8d b2 48 2c 00 00 33 c0 8b fe f3 ab"))
        self.assertEqual(self.read(0x4813B5, 36), bytes.fromhex(
            "8b 44 24 0c 83 f8 3b 7d 1b 8d 0c 40 5f c1 e1 03 2b c8 5e "
            "8d 8c ca e0 01 00 00 89 8c 82 48 2c 00 00 c2 04 00"))
        self.assertEqual(self.read(0x481480, 14), bytes.fromhex(
            "00 01 02 04 04 04 04 04 04 04 04 04 04 03"))
        self.assertEqual([self.uint(0x48146C + index * 4) for index in range(5)],
                         [0x4813F4, 0x481411, 0x48144E, 0x48142E, 0x481466])
        self.assertEqual(self.read(0x4813F4, 29), bytes.fromhex(
            "8d 82 30 06 00 00 8d 8a e8 06 00 00 89 82 60 2c 00 00 "
            "5f 89 8a 64 2c 00 00 5e c2 04 00"))
        self.assertEqual(self.read(0x481411, 29), bytes.fromhex(
            "8d 82 a0 07 00 00 8d 8a 58 08 00 00 89 82 68 2c 00 00 "
            "5f 89 8a 6c 2c 00 00 5e c2 04 00"))
        self.assertEqual(self.read(0x48144E, 29), bytes.fromhex(
            "8d 82 88 0f 00 00 8d 8a 40 10 00 00 89 82 94 2c 00 00 "
            "89 8a 98 2c 00 00 5f 5e c2 04 00"))
        self.assertEqual(self.read(0x48142E, 32), bytes.fromhex(
            "8d 8a e0 01 00 00 8b c6 ba 3b 00 00 00 89 08 83 c0 04 "
            "81 c1 b8 00 00 00 4a 75 f2 5f 5e c2 04 00"))

    def test_fudger_target_command_resolves_two_operands_once_then_visits_selected_channels_in_order(self):
        index = self.read(0x485450 + 0x3A, 1)[0]
        self.assertEqual(self.uint(0x485360 + index * 4), 0x48391E)
        self.assert_call(0x48393B, 0x48D6C0)
        self.assert_call(0x48396A, 0x48D6C0)
        self.assertEqual(self.read(0x48397C, 42), bytes.fromhex(
            "57 8b ce e8 1c da ff ff 8d be 48 2c 00 00 bd 3b 00 00 00 "
            "8b 0f 85 c9 74 06 53 e8 45 62 fe ff 83 c7 04 4d 75 ee e9 89 ed ff ff"))
        self.assertEqual(self.read(0x469BE0, 45), bytes.fromhex(
            "56 8b f1 8b 4c 24 08 8b 06 89 4e 10 83 f8 01 c7 46 08 02 00 00 00 "
            "74 05 83 f8 02 75 0c 51 e8 5d 6b 02 00 83 c4 04 89 46 10 5e c2 04 00"))

    def test_closure_group_channels_feed_right_and_left_ballstate_outputs_without_touching_slants(self):
        for offset, channel in ((0x630, 6), (0x6E8, 7), (0x7A0, 8), (0x858, 9)):
            self.assertEqual((offset - 0x1E0) // 0xB8, channel)
        self.assertEqual(self.read(0x485C5E, 6), bytes.fromhex("8d 8e e8 06 00 00"))
        self.assertEqual(self.read(0x485C6A, 6), bytes.fromhex("8b 86 2c 32 00 00"))
        self.assert_call(0x485C82, 0x46A4A0)
        self.assertEqual(self.read(0x485C87, 6), bytes.fromhex("8d 8e 30 06 00 00"))
        self.assertEqual(self.read(0x485C8D, 6), bytes.fromhex("89 86 2c 32 00 00"))
        self.assertEqual(self.read(0x485C93, 6), bytes.fromhex("8b 86 28 32 00 00"))
        self.assert_call(0x485CAB, 0x46A4A0)
        self.assertEqual(0x322C - 0x31B8, 0x74)
        self.assertEqual(0x3228 - 0x31B8, 0x70)

    def test_fuzz_lookup_allocates_eight_triangular_tables_and_consumes_shifted_raw_rand(self):
        self.assertEqual(self.read(0x46488F, 10), bytes.fromhex("bf 08 00 00 00 68 c1 20 00 00"))
        self.assertEqual(self.read(0x464B07, 16), bytes.fromhex(
            "0f be 1c 2a 8a c3 d0 e0 2a c8 88 8d 30 35 66 00"))
        self.assertEqual(self.read(0x464B2B, 53), bytes.fromhex(
            "ff 15 a8 73 5a 00 c1 f8 02 99 8d 4f 01 f7 f9 8b c7 8b ca 99 "
            "2b c2 8a d3 d1 f8 2b c8 8d 04 76 02 d1 46 8b 0c 85 28 33 66 00 "
            "83 fe 08 89 74 24 14 88 14 29 7c b9"))
        self.assertEqual(self.read(0x464B70, 7), bytes.fromhex("41 81 f9 81 00 00 00"))
        self.assertEqual(129 * 130 // 2, 0x20c1)

    def test_port_flag_gates_circle_offsets_and_global_fuzz_generation_happens_once(self):
        self.assertEqual(self.read(0x464388, 11), bytes.fromhex("84 db 74 07 8b ce e8 fd 03 00 00"))
        self.assert_call(0x46438E, 0x464790)
        self.assertEqual(self.read(0x464790, 30), bytes.fromhex(
            "a0 1c 56 66 00 83 ec 10 84 c0 53 55 56 57 8b f9 75 0c e8 c9 00 00 00 c6 05 1c 56 66 00 01"))
        self.assert_call(0x4647A2, 0x464870)
        self.assertEqual(self.read(0x4647AE, 30), bytes.fromhex(
            "8d 77 2c bb 08 00 00 00 89 74 24 18 68 c1 20 00 00 8b ce e8 ba 50 00 00 83 c6 0c 4b 75 ee"))

    def test_main_port_startup_seeds_math_before_requesting_the_flagged_backing_port(self):
        self.assert_call(0x4F1EE2, 0x490590)
        self.assert_call(0x4F1F3B, 0x48DAA0)
        self.assertEqual(self.read(0x4F1F5C, 27), bytes.fromhex(
            "6a 01 e8 8d 64 f8 ff 8a 50 2a 8b 0d 30 8e 66 00 84 d2 0f 94 c0 50 e8 c9 bd f9 ff"))
        self.assert_call(0x4F1F72, 0x48DD40)
        self.assertEqual(self.read(0x48DD71, 2), bytes.fromhex("33 db"))
        self.assertEqual(self.read(0x48DE17, 35), bytes.fromhex(
            "8b 54 24 34 8b 4c 24 0c 52 51 53 8d 54 24 20 57 52 8b c8 "
            "c7 44 24 40 ff ff ff ff 89 46 08 e8 f6 64 fd ff"))
        self.assert_call(0x48DE35, 0x464330)
        self.assertEqual(self.read(0x48DEA5, 31), bytes.fromhex(
            "6a 01 6a 01 6a 01 8d 4c 24 20 6a 18 51 8b c8 c7 44 24 40 ff ff ff ff 89 46 0c e8 6c 64 fd ff"))
        self.assert_call(0x48DEBF, 0x464330)

    def test_main_backing_port_expands_each_side_by_the_aligned_128_pixel_margin(self):
        self.assertEqual(self.uint(0x5AB488), 128)
        self.assertEqual(self.uint(0x6395B8), 0x48DA90)
        self.assertEqual(self.read(0x48DA90, 16), bytes.fromhex(
            "a1 88 b4 5a 00 83 c0 03 24 fc a3 20 8e 66 00 c3"))
        self.assertEqual(self.read(0x48DE4A, 56), bytes.fromhex(
            "38 5c 24 38 74 74 a1 20 8e 66 00 8b 4c 24 14 8b 7c 24 18 8b 54 24 1c "
            "2b c8 2b f8 89 4c 24 14 8b 4c 24 20 03 d0 03 c8 68 ac 00 00 00 "
            "89 7c 24 1c 89 54 24 20 89 4c 24 24"))

    def test_main_backing_port_drawing_translates_both_axes_by_its_margin(self):
        self.assertEqual(self.uint(0x5AA34C + 0x20), 0x469840)
        self.assertEqual(self.read(0x469840, 17), bytes.fromhex(
            "8b 44 24 04 8b 54 24 08 89 41 0c 89 51 10 c2 08 00"))
        self.assertEqual(self.read(0x48E350, 28), bytes.fromhex(
            "83 ec 1c a1 20 8e 66 00 53 55 8b e9 56 57 8b 4d 0c 50 50 89 6c 24 1c 8b 11 ff 52 20"))
        self.assert_virtual_call(0x48ECF6, 2, 0x20)

    def test_cat_moment_plan_dispatches_state_51_and_verified_unified_actions(self):
        self.assertEqual(self.uint(0x5BEB68 + 4), 0x555B30)
        self.assertEqual(self.uint(0x5BE198 + 4), 0x50ADB0)
        self.assert_virtual_call(0x555BAC, 2, 0x668)
        self.assertEqual(self.uint(0x5B88C0 + 0x668), 0x4F3F50)
        self.assertEqual(self.read(0x4F3F5F, 2), bytes.fromhex("6a 33"))
        self.assert_call(0x4F3F63, 0x4D32F0)
        self.assertEqual([self.uint(0x6527FC + action * 4) for action in (1, 2, 27)], [210, 146, 13])
        self.assert_virtual_call(0x50B130, 2, 0x8B8)
        self.assert_virtual_call(0x50B13F, 0, 0x4A0)

    def test_cat_moment_entry_initializes_counters_and_consumes_five_raw_samples(self):
        self.assertEqual(self.read(0x50ADE4, 35), bytes.fromhex(
            "89 9e 68 4b 00 00 88 9e 6c 4b 00 00 c6 86 a0 3e 00 00 01 "
            "89 9e 8c 3e 00 00 c7 86 90 3e 00 00 01 00 00 00"))
        self.assertEqual(self.read(0x50AE07, 20), bytes.fromhex(
            "ff d7 c1 f8 02 99 b9 03 00 00 00 f7 f9 42 89 96 94 3e 00 00"))
        for address in (0x50AE07, 0x50AE3A, 0x50AE7A, 0x50AE9B, 0x50AEBA):
            self.assertEqual(self.read(address, 2), bytes.fromhex("ff d7"))
        self.assertEqual(self.uint(0x50AEA1 + 1), 90)
        self.assertEqual(self.uint(0x50AEC0 + 1), 90)
        self.assertEqual(self.read(0x50AEE0, 1), b"\x41")
        self.assertEqual(self.read(0x50AEEB, 1), b"\x40")

    def test_cat_moment_script_gates_precede_countdown_and_look_updates(self):
        self.assert_virtual_call(0x50AF32, 2, 0x4A0)
        self.assertEqual(self.read(0x50AF38, 8), bytes.fromhex("84 c0 0f 85 05 02 00 00"))
        self.assert_virtual_call(0x50AF44, 2, 0x4E8)
        self.assertEqual(self.read(0x50AF76, 22), bytes.fromhex(
            "ff d7 c1 f8 02 99 b9 28 00 00 00 f7 f9 83 c2 09 89 96 8c 3e 00 00"))
        self.assertEqual(self.read(0x50AF99, 9), bytes.fromhex("83 fa 4b 0f 8d 92 00 00 00"))
        self.assertEqual(self.read(0x50B04B, 5), bytes.fromhex("83 fa 46 7d 2a"))
        self.assertEqual(self.read(0x50B0B0, 18), bytes.fromhex(
            "48 89 86 8c 3e 00 00 f6 44 24 14 01 0f 84 83 00 00 00"))
        for address in (0x50B010, 0x50B020, 0x50B05D):
            self.assert_call(address, 0x469C90)
        self.assert_call(0x50B075, 0x469BE0)
        self.assert_virtual_call(0x50B02C, 0, 0xC4)

    def test_cat_moment_toggles_after_five_cycles_and_finishes_after_a_final_neutral_action(self):
        self.assertEqual(self.read(0x50B07A, 54), bytes.fromhex(
            "83 be 68 4b 00 00 05 7e 34 ff d7 c1 f8 02 99 b9 64 00 00 00 f7 f9 "
            "83 fa 28 7d 22 8b 96 90 3e 00 00 83 ea 02 f7 da 1b d2 83 e2 e7 "
            "83 c2 1b 89 96 90 3e 00 00 eb 07"))
        self.assertEqual(self.read(0x50B0E0, 86), bytes.fromhex(
            "8b 86 68 4b 00 00 8b 8e 94 3e 00 00 3b c1 7e 27 83 f8 05 bb 19 00 00 00 "
            "7c 05 bb 5a 00 00 00 ff d7 c1 f8 02 99 b9 64 00 00 00 f7 f9 3b d3 7d 07 "
            "c6 86 6c 4b 00 00 01 8a 86 6c 4b 00 00 8b 16 3c 01 74 09 8b 86 90 3e 00 00 "
            "50 eb 02 6a 01 8b ce ff 92 b8 08 00 00"))
        self.assertEqual(self.read(0x50B0D2, 2), bytes.fromhex("6a 03"))
        self.assert_virtual_call(0x50B0D6, 0, 0x5C)
        self.assert_call(0x50AF0E, 0x469BE0)
        self.assert_call(0x50AF15, 0x469B80)
        self.assert_virtual_call(0x50AF1E, 0, 0x3AC)

    def test_normal_fuzzy_circles_use_separate_fixed_widths_and_shifted_texture_windows(self):
        self.assertEqual(self.read(0x465862, 23), bytes.fromhex(
            "8d 88 30 35 66 00 89 4c 24 10 8b 4a 0c 8d 0c 49 8b 4c 8f 2c 8d 34 41"))
        self.assertEqual(self.read(0x4658BC, 18), bytes.fromhex(
            "8b 44 24 10 8b 5c 24 38 33 d2 8b f1 8a 10 80 7b 18 00"))
        self.assertEqual(self.read(0x46482C, 11), bytes.fromhex("66 0f be 5c 33 ff 2b eb 66 01 2a"))
        self.assertEqual(self.read(0x464413, 11), bytes.fromhex("8b 7b 0c 8b 44 24 3c 8b 16 03 f8"))
        self.assert_call(0x46588D, 0x4643D0)

    def test_circle_dispatch_clamps_signed_fuzz_and_combined_extent_before_normal_fill(self):
        self.assertEqual(self.read(0x467535, 8), bytes.fromhex("c7 44 24 14 07 00 00 00"))
        self.assertEqual(self.read(0x46753D, 30), bytes.fromhex(
            "3b d3 89 5c 24 10 7d 06 8d 54 24 10 eb 0b 83 fa 07 8d 54 24 14 7f 02 8b d0 8b 12 89 10 8b"))
        self.assertEqual(self.read(0x46755F, 7), bytes.fromhex("8d 44 10 ff 83 f8 7f"))
        self.assertEqual(self.read(0x467587, 7), bytes.fromhex("b8 80 00 00 00 2b c2"))
        self.assert_call(0x467715, 0x4657C0)

    def test_circle_outline_modes_dispatch_to_distinct_native_material_paths(self):
        self.assertEqual([self.uint(0x467764 + index * 4) for index in range(5)],
                         [0x4676df, 0x4676c4, 0x46772d, 0x467712, 0x46772d])
        self.assert_call(0x4676C7, 0x467360)
        self.assert_call(0x467715, 0x4657C0)
        self.assert_call(0x467730, 0x465A70)
        self.assert_call(0x46774B, 0x466000)
        self.assertEqual(self.read(0x465B6B, 16), bytes.fromhex(
            "8b 41 1c 85 c0 0f 94 c0 83 79 10 00 88 44 24 13"))
        self.assertEqual(self.read(0x465BF5, 11), bytes.fromhex("8b 43 14 33 d2 47 8a 16 8b f1 4a"))

    def test_thick_outline_uses_smaller_fuzzy_lookup_and_asymmetric_left_edge_clamp(self):
        self.assertEqual(self.read(0x4660DE, 17), bytes.fromhex(
            "8b 42 1c 48 89 44 24 28 8d 0c 00 3b e9 89 4c 24 34"))
        self.assertEqual(self.read(0x4660EF, 2), bytes.fromhex("7f 73"))
        self.assert_call(0x46617C, 0x4643D0)
        self.assertEqual(self.read(0x4663DB, 51), bytes.fromhex(
            "8a 0e 2b d1 8b 4c 24 34 89 54 24 40 0f be 31 0f be 0f 2b ce 03 c8 "
            "83 f9 01 89 4c 24 44 7d 06 8d 44 24 3c eb 0c 3b ca 8d 44 24 40 "
            "7f 04 8d 44 24 44 8b 08"))
        # Texture orientation is updated before material dispatch, even if its fill never samples.
        self.assert_call(0x459687, 0x458740)
        self.assert_call(0x4596AE, 0x467500)

    def test_textured_one_pixel_two_edge_outline_differs_from_flat_right_edge_addressing(self):
        self.assertEqual(self.read(0x4661E6, 16), bytes.fromhex(
            "8a 08 8b 54 24 20 83 e9 02 80 7b 18 00 8d 45 03"))
        self.assertEqual(self.read(0x4662E5, 6), bytes.fromhex("8a 17 8b 74 24 20"))
        self.assertEqual(self.read(0x4662EB, 2), bytes.fromhex("88 10"))
        self.assertEqual(self.read(0x4666BE, 13), bytes.fromhex("8a 10 33 c9 8a 0f 8d 2c 4e 88 54 29 fd"))

    def test_circle_viewport_admission_rejects_crossing_bounds_after_extent_capping(self):
        self.assertEqual(self.read(0x4675FC, 63), bytes.fromhex(
            "8b 47 0c 8b 29 8b d8 f7 db 3b eb 7c 26 8b 5f 14 2b d8 8b 46 28 3b c3 7f 1a "
            "8b 47 10 8b 6e 24 8b d8 f7 db 3b eb 7c 0c 8b 5f 18 2b d8 8b 46 2c 3b c3 7e 0c "
            "5f 5e 5d 32 c0 5b 83 c4 1c c2 04 00"))
        self.assertEqual(self.read(0x4675EA, 11), bytes.fromhex(
            "89 51 04 8b 51 0c 03 d0 89 51 0c"))

    def test_parent_clipped_circles_bypass_admission_and_rejected_parents_skip_child_dispatch(self):
        self.assertEqual(self.read(0x4675F5, 7), bytes.fromhex("8b 56 3c 85 d2 75 3f"))
        self.assertEqual(self.read(0x46768B, 9), bytes.fromhex("85 d2 b3 01 74 1d 56 8b cf"))
        self.assert_call(0x467694, 0x466920)
        self.assert_call(0x4596AE, 0x467500)
        self.assertEqual(self.read(0x4596B3, 4), bytes.fromhex("84 c0 74 7a"))
        self.assert_call(0x4596DF, 0x458B70)
        self.assert_call(0x459705, 0x459BA0)

    def test_rejected_circle_skips_whiskers_but_still_visits_endpoint_and_after_lines(self):
        self.assertEqual(self.read(0x4596B3, 4), bytes.fromhex("84 c0 74 7a"))
        self.assert_call(0x45972C, 0x458F00)
        self.assert_call(0x458FB7, 0x467E50)
        self.assertEqual(self.read(0x459731, 8), bytes.fromhex("c6 84 37 14 90 00 00 01"))
        self.assertEqual(self.read(0x45975B, 34), bytes.fromhex(
            "8b 8f 84 01 00 00 8b 54 24 38 8d 04 0a 8a 8c 0a f8 87 00 00 84 c9 74 26 "
            "8b 88 d4 87 00 00 85 c9 7e 1c"))
        self.assert_call(0x459794, 0x458E30)

    def test_highlight_material_uses_fixed_palette_layers_and_zero_fuzz_untextured_children(self):
        self.assertEqual(self.read(0x467368, 7), bytes.fromhex("33 db b8 f4 00 00 00"))
        self.assertEqual(self.read(0x467378, 36), bytes.fromhex(
            "89 5c 24 30 89 44 24 34 89 44 24 38 89 5c 24 3c 89 5c 24 40 89 5c 24 44 "
            "88 5c 24 48 c7 44 24 4c ff ff ff ff"))
        for index, color in enumerate((27, 20, 19, 17, 14, 12, 10)):
            instruction = 0x4673D4 + index * 8
            self.assertEqual(self.read(instruction, 4), bytes([0xc7, 0x44, 0x24, 0x18 + index * 4]))
            self.assertEqual(self.uint(instruction + 4), color)
        self.assert_call(0x467410, 0x467500)
        self.assert_call(0x4674CD, 0x467500)
        self.assertEqual(self.uint(0x467420), 0x99999999)
        self.assertEqual(self.read(0x467434, 3), bytes.fromhex("c1 fa 02"))
        self.assertEqual(self.read(0x467459, 2), bytes.fromhex("d1 fa"))
        self.assertEqual(self.uint(0x46746D), 0xd5555555)
        self.assertEqual(self.read(0x467475, 2), bytes.fromhex("d1 fa"))
        self.assertEqual(self.read(0x46748F, 9), bytes.fromhex("f7 ea 8b c2 c1 e8 1f 03 d0"))

    def test_line_layering_defaults_before_balls_and_tenth_field_overrides_after_flag(self):
        self.assertEqual(self.read(0x46E9D8, 5), bytes.fromhex("bd 01 00 00 00"))
        self.assertEqual(self.read(0x46E9E0, 6), bytes.fromhex("89 ae 20 32 00 00"))
        self.assertEqual(self.read(0x46ED82, 6), bytes.fromhex("8d 91 20 32 00 00"))
        self.assertEqual(self.uint(0x46EE01), 0x640D58)
        name = b"[Draw Linez Before Ballz]\0"
        self.assertEqual(self.read(0x640D58, len(name)), name)
        self.assertEqual(self.read(0x4712D3, 18), bytes.fromhex(
            "8b 85 20 32 00 00 3b c3 8d bc d5 d4 37 00 00 0f 94 c1"))
        self.assert_call(0x4712EC, 0x472A80)
        self.assertEqual(self.read(0x472CFE, 16), bytes.fromhex(
            "83 f9 ff 74 07 85 c9 0f 95 c1 eb 04 8a 4c 24 40"))
        self.assertEqual(self.read(0x472D15, 3), bytes.fromhex("88 4e 24"))

    def test_line_widths_use_odd_diameters_integer_percentages_and_symmetric_corner_rounding(self):
        self.assertEqual(self.uint(0x5A9498), 127)
        self.assertEqual(self.read(0x45A691, 12), bytes.fromhex("0f bf 94 71 44 01 00 00 8d 44 12 ff"))
        self.assertEqual(self.read(0x45A6E1, 27), bytes.fromhex(
            "8b 49 0c 0f af c8 b8 1f 85 eb 51 f7 e9 c1 fa 05 8b 4c 24 60 8b c2 c1 e8 1f 03 d0"))
        for address in (0x468575, 0x4685A2, 0x4685F7, 0x46861F):
            self.assert_call(address, 0x45B320)
        self.assertEqual(struct.unpack("<d", self.read(0x5A9570, 8))[0], 0.5)
        self.assertEqual(struct.unpack("<d", self.read(0x5A9578, 8))[0], 0.0)
        self.assertEqual(self.read(0x45B356, 4), bytes.fromhex("8d 41 01 c3"))
        self.assertEqual(self.read(0x45B38C, 4), bytes.fromhex("8d 41 ff c3"))

    def test_line_scanlines_are_inclusive_with_native_edge_ties_and_separate_lazy_fuzz(self):
        self.assertEqual(self.read(0x468134, 46), bytes.fromhex(
            "8b 51 30 8b c3 2b c6 2b de 8d 44 10 01 8b d5 2b d7 89 41 28 42 "
            "89 51 2c 8b 41 30 99 2b c2 8b d6 d1 f8 2b d0 89 79 24 85 db 89 51 20 7f 10"))
        self.assertEqual(self.read(0x468308, 4), bytes.fromhex("85 db 7c 0c"))
        self.assertEqual(self.read(0x468353, 4), bytes.fromhex("85 db 7c 08"))
        self.assertEqual(self.read(0x4683BD, 13), bytes.fromhex("3b f8 7d 76 8b 1d 8c 34 66 00 8b ce 53"))
        self.assertEqual(self.read(0x468409, 34), bytes.fromhex(
            "8b 54 24 14 8b 5a 30 ff d5 c1 f8 02 99 8d 4b 01 f7 f9 8b c3 8b ca "
            "99 2b c2 8b 16 d1 f8 2b c8 89 0c ba"))

    def test_line_viewport_clamps_four_vertices_inside_asymmetric_fuzz_margins(self):
        self.assertEqual(self.read(0x468641, 79), bytes.fromhex(
            "8b 43 14 89 bc 24 80 00 00 00 8b 7b 0c 03 d5 2b c7 89 54 24 78 89 44 24 30 "
            "8b 46 0c 99 2b c2 89 4c 24 7c 8b c8 8b 43 10 d1 f9 2b cf 8b 7b 18 2b f8 "
            "83 c4 20 4f 89 4c 24 18 f7 d8 89 7c 24 28 89 44 24 14 8d 6c 24 44 c7 44 24 3c 04 00 00 00"))
        self.assertEqual(self.read(0x468690, 100), bytes.fromhex(
            "8b 46 0c 99 2b c2 8b 56 0c d1 f8 2b c2 8b 54 24 10 8d 54 10 ff 8b 45 00 3b c1 "
            "89 54 24 1c 7d 06 8d 44 24 18 eb 0a 3b c2 8d 44 24 1c 7f 02 8b c5 8b 00 "
            "8b 54 24 14 89 45 00 8b 45 04 3b c2 7d 06 8d 44 24 14 eb 0b 3b c7 8d 44 24 28 "
            "7f 03 8d 45 04 8b 10 8b 44 24 3c 89 55 04 83 c5 08 48 89 44 24 3c 75 9c"))

    def test_line_bounds_are_rebuilt_after_clamping_and_only_point_collapse_is_rejected(self):
        self.assert_call(0x4686F8, 0x4680E0)
        self.assertEqual(self.read(0x4686FD, 8), bytes.fromhex("84 c0 0f 84 4f 0b 00 00"))
        self.assertEqual(self.read(0x46815B, 23), bytes.fromhex(
            "85 db 89 51 20 7f 10 2b ef 85 ed 7f 0a 5f 5e 5d 33 c0 5b 83 c4 14 c3"))

    def test_whisker_thin_line_requires_both_endpoints_inside_half_open_port(self):
        self.assert_call(0x467FF9, 0x467BF0)
        self.assertEqual(self.read(0x467C12, 121), bytes.fromhex(
            "8b c2 f7 d8 3b f0 89 5c 24 18 89 44 24 38 0f 8c 1e 02 00 00 8b 43 14 2b c2 3b f0 "
            "89 44 24 3c 0f 8d 0d 02 00 00 8b 7b 10 8b c7 f7 d8 3b c8 89 44 24 10 0f 8c fa 01 00 00 "
            "8b 43 18 8b d0 2b d7 3b ca 89 54 24 14 0f 8d e7 01 00 00 3b 6c 24 38 0f 8c dd 01 00 00 "
            "3b 6c 24 3c 0f 8d d3 01 00 00 8b 54 24 24 8b 7c 24 10 3b d7 0f 8c c3 01 00 00 "
            "3b 54 24 14 0f 8d b9 01 00 00"))

    def test_whisker_thin_line_includes_endpoints_and_steps_secondary_axis_on_zero_error(self):
        self.assertEqual(self.read(0x467D78, 28), bytes.fromhex(
            "3b e8 0f 84 bd 00 00 00 8b 44 24 38 85 c0 7c 0c 8b 54 24 18 03 f2 8b 54 24 3c 2b c2"))
        self.assertEqual(self.read(0x467E07, 30), bytes.fromhex(
            "3b 44 24 24 74 2c 85 d2 7c 14 8b 44 24 1c 8b 5c 24 40 03 d8 8b 44 24 10 89 5c 24 40 2b d0"))

    def test_whisker_twitch_uses_the_supplied_draw_counter_not_the_animation_frame(self):
        self.assertEqual(self.read(0x458F03, 23), bytes.fromhex(
            "8b 44 24 20 53 8b d9 56 8b 48 04 8b 44 24 30 89 4c 24 08 8b 4c 24 2c"))
        self.assertEqual(self.read(0x467E69, 46), bytes.fromhex(
            "3b c8 89 44 24 0c 89 54 24 10 89 4c 24 14 89 74 24 18 75 08 3b f2 "
            "0f 84 79 01 00 00 8b 03 b9 06 00 00 00 99 f7 f9 85 d2 0f 85 50 01 00 00"))

    def test_whisker_draw_reads_the_current_ballstate_serial_used_by_primary_reference_capture(self):
        self.assertEqual(self.read(0x481BB0, 23), bytes.fromhex(
            "8b 54 24 08 8d 81 b8 31 00 00 8b 89 80 30 00 00 50 8b 44 24 10 52 50"))
        self.assert_call(0x481BC7, 0x459140)
        self.assertEqual(self.read(0x459177, 7), bytes.fromhex("8b 9c 24 bc 02 00 00"))
        self.assertEqual(self.read(0x45971D, 20), bytes.fromhex(
            "8b 54 24 14 8d 4c 24 2c 51 56 52 53 55 8b cf e8 cf f7 ff ff"))
        self.assertEqual(self.read(0x47E705, 6), bytes.fromhex("8d ab b8 31 00 00"))
        self.assertEqual(self.read(0x47E73B, 7), bytes.fromhex("84 c0 74 03 ff 45 04"))

    def test_native_random_imports_and_timer_seeding_use_unsigned_milliseconds_divided_by_seventeen(self):
        self.assertEqual(self.read(0x400000 + self.uint(0x5A73A8) + 2, 5), b"rand\0")
        self.assertEqual(self.read(0x400000 + self.uint(0x5A73D4) + 2, 6), b"srand\0")
        self.assertEqual(self.read(0x400000 + self.uint(0x5A7624) + 2, 12), b"timeGetTime\0")
        self.assertEqual(self.read(0x490570, 27), bytes.fromhex(
            "ff 15 24 76 5a 00 8b c8 b8 f1 f0 f0 f0 f7 e1 c1 ea 04 52 ff 15 d4 73 5a 00 59 c3"))
        self.assertEqual(self.read(0x490592, 25), bytes.fromhex(
            "ff 15 24 76 5a 00 8b c8 b8 f1 f0 f0 f0 f7 e1 c1 ea 04 52 ff 15 d4 73 5a 00"))
        self.assert_call(0x4F1EE2, 0x490590)

    def test_native_random_has_field_based_reseeds_and_later_timer_reseeds_not_only_startup(self):
        self.assertEqual(self.read(0x43345D, 13), bytes.fromhex("8b 87 04 01 00 00 50 ff 15 d4 73 5a 00"))
        self.assertEqual(self.read(0x488FC4, 13), bytes.fromhex("8b 85 70 ec 01 00 50 ff 15 d4 73 5a 00"))
        for address in (0x433B4E, 0x433C22):
            self.assertEqual(self.read(address, 6), bytes.fromhex("ff 15 d4 73 5a 00"))
        for address in (0x433C91, 0x433CD5, 0x48974B):
            self.assert_call(address, 0x490570)

    def test_lnz_loading_calls_the_seeded_linez_cache_before_texture_list_lookup(self):
        self.assertEqual(self.read(0x470656, 57), bytes.fromhex(
            "8b 8c 24 28 01 00 00 50 8b 85 b8 08 00 00 50 56 8b b4 24 40 01 00 00 "
            "51 8b ce e8 0b 35 fc ff 85 c0 0f 85 54 1b 00 00 "
            "8d be 7c 01 00 00 68 38 0f 64 00 8b cf e8 11 29 fc ff"))
        self.assert_call(0x470670, 0x433B80)
        self.assertEqual(self.read(0x640F38, 15), b"[Texture List]\0")

    def test_lnz_loader_preserves_nonzero_seed_bits_but_zero_draws_one_unshifted_raw_sample(self):
        self.assertEqual(self.read(0x47060A, 47), bytes.fromhex(
            "8b b4 24 2c 01 00 00 89 5d 08 85 f6 77 21 ff 15 a8 73 5a 00 "
            "89 44 24 20 83 f8 01 c7 44 24 14 01 00 00 00 8d 44 24 14 "
            "7c 04 8d 44 24 20 8b 30"))
        self.assertEqual(self.read(0x47065E, 8), bytes.fromhex("8b 85 b8 08 00 00 50 56"))
        self.assert_call(0x470670, 0x433B80)

    def test_pet_info_records_the_primary_loaded_lnz_seed_without_adjusting_it(self):
        self.assertEqual(self.read(0x46DEA0, 13), bytes.fromhex("8b 81 b0 08 00 00 8b 80 04 01 00 00 c3"))
        self.assertEqual(self.read(0x57EA52, 12), bytes.fromhex("8b be 64 4b 00 00 8d 8f 14 14 00 00"))
        self.assert_call(0x57EA5E, 0x46DEA0)
        self.assertEqual(self.read(0x57EA63, 3), bytes.fromhex("89 47 4c"))
        self.assertEqual(self.read(0x57F00A, 12), bytes.fromhex("8b b7 64 4b 00 00 8d 8e 14 14 00 00"))
        self.assert_call(0x57F016, 0x46DEA0)
        self.assertEqual(self.read(0x57F01B, 3), bytes.fromhex("89 46 4c"))
        self.assertEqual(self.read(0x4DB45B, 3), bytes.fromhex("8b f9 56"))
        self.assert_call(0x4DB45E, 0x4DC280)
        self.assertEqual(self.read(0x4DB481, 7), bytes.fromhex("56 8d 8f 14 14 00 00"))
        self.assert_call(0x4DB488, 0x4C7580)

    def test_pet_info_packed_scalar_writer_and_reader_place_lnz_seed_at_file_offset_895(self):
        self.assertEqual(self.read(0x4DC290, 11), bytes.fromhex("6a 11 68 38 9d 5b 00 8b cf ff d3"))
        self.assertEqual(self.read(0x5B9D38, 17), b"p.f.magicpetzIII\0")
        fields = [(4, 1), (8, 4), (0xc, 4), (0x10, 4), (0x14, 4), (0x18, 4), (0x1c, 4),
                  (0x24, 4), (0x28, 4), (0x2c, 1), (0x30, 4), (0x34, 4), (0x38, 4),
                  (0x3c, 4), (0x40, 4), (0x44, 4), (0x48, 4), (0x4c, 4)]
        for index, (offset, width) in enumerate(fields):
            for start, phase in ((0x4DC29B, 0), (0x4DC3BE, 1)):
                register = (index + phase) % 3
                with self.subTest(start=start, field=offset):
                    self.assertEqual(self.read(start + index * 10, 10),
                                     bytes([0x8d, 0x46 + register * 8, offset, 0x6a, width,
                                            0x50 + register, 0x8b, 0xcf, 0xff, 0xd3]))
        self.assertEqual(sum(width for _, width in fields), 66)
        self.assertEqual(0x330 + 17 + sum(width for _, width in fields[:-1]), 895)
        self.assertEqual(self.read(0x4DC34F, 13), bytes.fromhex("8d 46 50 68 60 09 00 00 50 8b cf ff d3"))
        self.assertEqual(self.read(0x4DC472, 13), bytes.fromhex("8d 4e 50 68 60 09 00 00 51 8b cf ff d3"))

    def test_separate_large_appearance_reseed_method_is_owned_by_xsex_not_the_lnz_cache(self):
        table = 0x5AA99C
        descriptor = self.uint(self.uint(table - 4) + 12)
        name = b".?AVXSex@@\0"
        self.assertEqual(self.read(descriptor + 8, len(name)), name)
        self.assertEqual(self.uint(table + 0x94), 0x488F50)
        self.assertEqual(self.read(0x488FC4, 13), bytes.fromhex("8b 85 70 ec 01 00 50 ff 15 d4 73 5a 00"))

    def test_linez_cache_seeds_with_stored_seed_plus_one_and_fills_26_slots_backwards(self):
        self.assertEqual(self.read(0x433C1A, 47), bytes.fromhex(
            "89 83 04 01 00 00 40 50 ff 15 d4 73 5a 00 8b 3d a8 73 5a 00 "
            "83 c4 04 be 19 00 00 00 85 f6 7c 0f ff d7 c1 f8 02 "
            "89 84 b3 08 01 00 00 4e eb ed"))
        self.assertEqual(0x108 + 25 * 4, 0x16C)

    def test_linez_block_parse_reseeds_with_original_seed_and_clears_indexed_random_history(self):
        self.assert_call(0x433C63, 0x433450)
        self.assert_call(0x433C7E, 0x433450)
        self.assertEqual(self.read(0x43345D, 33), bytes.fromhex(
            "8b 87 04 01 00 00 50 ff 15 d4 73 5a 00 83 c4 04 "
            "8d b7 98 01 00 00 33 c0 89 46 04 89 87 94 01 00 00"))

    def test_linez_letter_choices_read_the_separate_cached_table_without_a_new_draw(self):
        self.assertEqual(self.read(0x43376A, 41), bytes.fromhex(
            "0f be 17 52 ff 15 74 73 5a 00 8b 4c 24 18 83 e8 61 83 c4 04 "
            "8b 84 81 08 01 00 00 99 f7 7c 24 20 8b 44 24 20 42 89 54 24 24"))
        self.assertEqual(self.read(0x43370B, 14), bytes.fromhex(
            "3b 98 9c 01 00 00 7c 3f ff 15 a8 73 5a 00"))
        self.assertEqual(self.read(0x4337FB, 28), bytes.fromhex(
            "8b 16 8b 04 9a 8b 91 94 01 00 00 42 89 91 94 01 00 00 "
            "99 f7 7c 24 20 42 89 54 24 24"))

    def test_linez_variations_choose_once_then_compare_labels_until_the_double_hash(self):
        self.assertEqual(self.read(0x433696, 21), bytes.fromhex(
            "80 7d 00 23 75 0f 33 c0 89 44 24 1c 89 44 24 24 e9 eb fd ff ff"))
        self.assertEqual(self.read(0x4336D4, 12), bytes.fromhex(
            "8b 44 24 1c 85 c0 0f 8f 37 01 00 00"))
        self.assertEqual(self.read(0x433817, 9), bytes.fromhex("8b 44 24 20 e9 72 fc ff ff"))
        self.assertEqual(self.read(0x433820, 18), bytes.fromhex(
            "8b 44 24 1c 85 c0 7e 0a 3b 44 24 24 0f 85 64 fc ff ff"))

    def test_linez_parse_reseeds_from_timer_on_completion_and_its_registered_error_path(self):
        self.assertEqual(self.read(0x433B83, 7), bytes.fromhex("6a ff 68 c0 56 59 00"))
        self.assertEqual(self.read(0x5956C0, 10), bytes.fromhex("b8 d0 8e 5d 00 e9 f0 eb ff ff"))
        self.assertEqual(self.uint(0x5D8ED0 + 12), 1)
        self.assertEqual(self.uint(0x5D8ED0 + 16), 0x5D8F00)
        self.assertEqual(struct.unpack("<5I", self.read(0x5D8F00, 20)),
                         (0, 0, 1, 1, 0x5D8F18))
        self.assertEqual(self.uint(0x5D8F18 + 12), 0x433CD5)
        self.assert_call(0x433C91, 0x490570)
        self.assert_call(0x433CD5, 0x490570)
        self.assert_call(0x433D0A, 0x5942C0)

    def test_linez_comments_bypass_section_closing_but_blank_lines_reset_header_state(self):
        self.assertEqual(self.read(0x4334F0, 77), bytes.fromhex(
            "8a 45 00 3c 3b 74 9f 3c 2f 75 05 38 45 01 74 96 "
            "8a 4c 24 12 84 c9 74 35 84 c0 74 04 3c 5b 75 2d "
            "8a 44 24 11 84 c0 75 16 8b 54 24 14 6a 00 68 24 88 65 00 "
            "8d 8a 7c 01 00 00 e8 a2 03 00 00 "
            "c6 44 24 13 00 c6 44 24 11 00 c6 44 24 12 00"))

    def test_linez_existing_section_flag_suppresses_both_repeated_header_and_payload(self):
        self.assertEqual(self.read(0x4335ED, 9), bytes.fromhex("85 c0 0f 95 c2 88 54 24 11"))
        self.assertEqual(self.read(0x433649, 24), bytes.fromhex(
            "84 d2 0f 85 45 fe ff ff 8b 4c 24 30 55 55 e8 74 02 00 00 e9 35 fe ff ff"))
        self.assertEqual(self.read(0x43384F, 38), bytes.fromhex(
            "8a 44 24 11 84 c0 0f 85 3b fc ff ff 8b 7c 24 14 6a 00 55 8b cf "
            "e8 a7 01 00 00 50 8d 8f 7c 01 00 00 e8 5b 00 00 00"))

    def test_linez_inline_comments_select_the_earlier_marker_and_trim_the_payload(self):
        self.assertEqual(self.read(0x433A62, 26), bytes.fromhex(
            "6a 3b 53 ff d7 83 c4 08 89 44 24 0c 85 f6 75 32 85 c0 74 25 8b f0 c6 06 00 4e"))
        self.assertEqual(self.read(0x433AA4, 20), bytes.fromhex(
            "85 c0 74 d0 3b f0 8d 44 24 14 72 04 8d 44 24 0c 8b 30 eb c0"))

    def test_whisker_twitch_draws_once_and_offsets_only_the_tip_before_port_admission(self):
        self.assertEqual(self.read(0x467E99, 79), bytes.fromhex(
            "ff 15 a8 73 5a 00 c1 f8 02 99 b9 06 00 00 00 8b 74 24 18 f7 f9 8b 44 24 1c "
            "8b 4c 24 14 2b c1 8b fa 8b 54 24 20 2b f2 8b d0 8b ce 0f af d0 0f af ce "
            "03 d1 83 ef 03 89 54 24 28 0f af c7 db 44 24 28 d9 fa 89 44 24 28 dc c0 db 44 24 28 d8 f1"))
        self.assertEqual(self.read(0x467FD1, 22), bytes.fromhex(
            "8b 4c 24 14 5f 03 c8 8b 44 24 14 03 c5 89 4c 24 10 89 44 24 14 5d"))
        self.assertEqual(struct.unpack("<d", self.read(0x5A9570, 8))[0], 0.5)
        self.assertEqual(struct.unpack("<d", self.read(0x5A9578, 8))[0], 0)
        self.assertEqual(self.read(0x467F08, 18), bytes.fromhex("dc 1d 70 95 5a 00 df e0 f6 c4 01 dd d8 75 39 45 eb 36"))
        self.assertEqual(self.read(0x467F3A, 16), bytes.fromhex("dc 1d 70 95 5a 00 df e0 f6 c4 01 dd d8 75 07 4d"))
        self.assert_call(0x467FF9, 0x467BF0)

    def test_flat_line_outline_modes_distinguish_scanline_edges_from_straight_overlays(self):
        self.assertEqual(self.read(0x468D42, 30), bytes.fromhex(
            "8b 4e 38 83 f9 ff 0f 84 54 01 00 00 85 c9 74 0e 83 f9 01 "
            "0f 84 47 01 00 00 e9 99 01 00 00"))
        self.assertEqual(self.read(0x468D73, 15), bytes.fromhex(
            "8b 4d 04 2b c8 41 83 f9 02 0f 8e ce 00 00 00"))
        self.assertEqual(self.read(0x468EFD, 10), bytes.fromhex("83 7e 38 01 0f 85 44 03 00 00"))

    def test_paintball_parser_defaults_projection_normalizes_direction_and_resolves_materials(self):
        self.assertEqual(self.read(0x47424F, 7), bytes.fromhex("c6 45 44 01 89 7d 48"))
        self.assertEqual(self.read(0x4743FA, 12), bytes.fromhex("8b 44 24 58 85 c0 0f 95 c1 88 4d 44"))
        self.assertEqual(self.read(0x474414, 42), bytes.fromhex(
            "81 7d 38 ff 00 00 00 75 07 c7 45 38 f5 00 00 00 83 7d 38 08 75 07 "
            "c7 45 38 f8 00 00 00 83 7d 38 09 75 07 c7 45 38 07 00 00 00"))
        self.assertEqual(self.read(0x474476, 31), bytes.fromhex(
            "8b 45 68 8b 55 38 83 f8 ff 89 55 50 74 0a 83 f8 fc 74 05 83 f8 fd 75 07 c7 45 54 ff ff ff ff"))
        self.assertEqual(self.read(0x4744B0, 10), bytes.fromhex("de c1 d9 fa dc 3d 40 95 5a 00"))
        self.assertEqual(struct.unpack("<d", self.read(0x5A9540, 8))[0], 1.0)

    def test_paintball_parent_size_integer_percentage_and_front_projection(self):
        self.assertEqual(self.read(0x458B97, 20), bytes.fromhex(
            "8b 42 28 2b c5 49 48 83 f8 04 89 44 24 1c 0f 8c 35 02 00 00"))
        self.assertEqual(self.read(0x474659, 32), bytes.fromhex(
            "8b 4b 18 b8 1f 85 eb 51 0f af ce f7 e9 c1 fa 05 8b c2 57 c1 e8 1f 03 d0 b9 06 00 00 00 89 53 24"))
        self.assertEqual(self.read(0x4748E4, 9), bytes.fromhex("8b 43 08 33 f6 3b c6 7c 0c"))
        self.assertEqual(self.read(0x4748F9, 36), bytes.fromhex(
            "8b 57 20 8d 4f 20 f7 d8 3b d0 89 44 24 2c 8b d1 7c 04 8d 54 24 2c "
            "8b 47 24 0f af 02 99 f7 39 83 f8 01 7f 0c"))

    def test_paintball_rear_pole_culls_and_rear_offsets_use_radius_plus_depth(self):
        self.assertEqual(self.read(0x47499F, 36), bytes.fromhex(
            "8b 4b 08 85 c9 0f 8e 57 01 00 00 8b 2b 85 ed 75 13 8b 43 04 85 c0 75 0c "
            "5f 5e 5d 32 c0 5b 83 c4 18 c2 08 00"))
        self.assertEqual(self.read(0x4749C3, 43), bytes.fromhex(
            "8b 43 04 8b d5 8b d8 0f af d5 0f af d8 03 d3 8b 7f 20 89 54 24 2c "
            "03 f9 db 44 24 2c 0f af c7 d9 fa 89 44 24 2c db 44 24 2c d8 f1"))

    def test_paintballs_draw_after_parent_with_clipping_and_persistent_texture_offsets(self):
        self.assert_call(0x4596AE, 0x467500)
        self.assert_call(0x4596DF, 0x458B70)
        self.assert_call(0x459705, 0x459BA0)
        self.assert_call(0x458BFF, 0x474640)
        self.assert_call(0x458C29, 0x456070)
        self.assert_call(0x458C6B, 0x456170)
        self.assert_call(0x458C7D, 0x458E00)
        self.assertEqual(self.read(0x474B53, 7), bytes.fromhex("52 89 be 88 00 00 00"))
        self.assert_call(0x474B5A, 0x467500)
        self.assertEqual(self.read(0x458D9C, 12), bytes.fromhex("8b 13 03 d1 89 13 8b 50 04 01 53 04"))

    def test_paintball_actor_rotation_follows_head_and_uses_the_raw_fixed_point_kernel(self):
        self.assert_call(0x458C6B, 0x456170)
        self.assertEqual(self.read(0x458C70, 13), bytes.fromhex(
            "8b 4c 24 50 8d 54 24 34 8d 41 40 50 52"))
        self.assert_call(0x458C7D, 0x458E00)
        self.assertEqual(self.read(0x458E00, 24), bytes.fromhex(
            "8b 44 24 08 8b 48 0c 8b 50 04 51 8b 48 08 52 8b 10 8b 44 24 0c 51 52 50"))
        self.assert_call(0x458E18, 0x456070)
        self.assertEqual(self.read(0x456080, 50), bytes.fromhex(
            "8b 58 08 8b 30 8b 3c 8d 74 94 66 00 8b 0c 8d 70 90 66 00 8b ee 8b d3 "
            "0f af e9 0f af d7 0f af cb 0f af f7 2b d5 03 ce c1 fa 08 c1 f9 08 89 08 89 50 08"))

    def test_paintball_clipping_insets_parent_and_visits_definitions_backwards(self):
        self.assertEqual(self.read(0x466A72, 22), bytes.fromhex(
            "8b 51 1c 89 5c 24 2c 4a 8d 44 24 54 89 54 24 50 78 04 8d 44 24 50"))
        self.assertEqual(self.read(0x458DC2, 23), bytes.fromhex(
            "8b 4c 24 14 8b 44 24 18 81 e9 90 00 00 00 48 89 4c 24 14 89 44 24 18"))

    def test_color_snapshot_copies_512_mask_bytes_15_group_colors_and_512_ball_colors(self):
        self.assertEqual(self.read(0x457737, 26), bytes.fromhex(
            "8b f5 8b c2 2b f2 8d be e9 78 00 00 be 00 02 00 00 8a 18 88 1c 07 40 4e 75 f7"))
        self.assertEqual(self.read(0x457751, 32), bytes.fromhex(
            "8d 81 08 02 00 00 8b f5 2b f0 8d be ec 7a 00 00 be 0f 00 00 00 "
            "8b 18 89 1c 07 83 c0 04 4e 75 f5"))
        self.assertEqual(self.read(0x4577FD, 30), bytes.fromhex(
            "8d 8e ec 7a 00 00 8d ba 08 02 00 00 2b f9 bd 0f 00 00 00 8b 19 89 1c 0f 83 c1 04 4d 75 f5"))
        self.assertEqual(self.read(0x45781B, 38), bytes.fromhex(
            "8b 4e 0c 5d be 00 02 00 00 5b 8b 89 84 01 00 00 81 c1 d4 d7 00 00 "
            "81 c2 44 02 00 00 8b 39 83 c1 04 89 3a 83 c2 04"))

    def test_paint_colors_reset_then_apply_nonnegative_group_overrides(self):
        self.assertEqual(self.read(0x4748B8, 6), bytes.fromhex("8b 43 38 89 43 50"))
        self.assertEqual(self.read(0x458C82, 24), bytes.fromhex(
            "8b 45 48 83 c4 08 85 c0 7c 0e 8b 84 87 ec 7a 00 00 85 c0 7c 03 89 43 04"))

    def test_color_snapshot_restore_keeps_inactive_balls_and_restores_original_lid_for_negative_values(self):
        self.assertEqual(self.read(0x45771D, 23), bytes.fromhex(
            "8b 51 04 8b 80 84 01 00 00 05 c0 35 00 00 85 d2 7d 03 8b 50 04 89 10"))
        self.assertEqual(self.read(0x46D9AB, 5), bytes.fromhex("8b 16 89 56 04"))
        self.assertEqual(self.read(0x457771, 40), bytes.fromhex(
            "b8 d4 d7 00 00 80 3a 00 74 13 8b 75 0c 8b bc 01 70 2a ff ff 8b b6 84 01 00 00 "
            "89 3c 06 83 c0 04 42 3d d4 df 00 00 7c dd"))
        self.assertEqual(self.read(0x46881D, 47), bytes.fromhex(
            "3d ff 00 00 00 75 07 b8 f4 00 00 00 eb 21 85 c0 75 07 b8 f5 00 00 00 eb 16 "
            "83 f8 08 75 07 b8 07 00 00 00 eb 0a 83 f8 09 75 05 b8 f8 00 00 00"))

    def test_native_depth_order_initializes_identity_and_marks_first_draw_for_zero_threshold(self):
        self.assertEqual(self.read(0x453A4A, 23), bytes.fromhex(
            "8d ae 20 a2 00 00 8d be 04 11 00 00 8b 54 24 48 53 89 95 00 f8 ff ff"))
        self.assertEqual(self.read(0x453AEB, 16), bytes.fromhex(
            "40 3d 00 02 00 00 89 44 24 48 0f 8c 5b ff ff ff"))
        self.assertEqual(self.read(0x453B87, 7), bytes.fromhex("c6 86 e8 78 00 00 01"))

    def test_native_depth_order_swaps_adjacent_signed_depths_only_above_threshold_and_repeats(self):
        self.assertEqual(self.read(0x458390, 21), bytes.fromhex(
            "83 fd 01 c6 44 24 13 00 7e 5e 4d 8d 87 20 9a 00 00 89 6c 24 14"))
        self.assertEqual(self.read(0x4583AC, 50), bytes.fromhex(
            "8b 48 04 8b b2 44 05 00 00 8b 10 8d 1c 89 8d 2c 92 "
            "0f bf 5c 5e 04 0f bf 74 6e 04 2b de 8b b4 24 40 08 00 00 "
            "3b de 7e 0a 89 50 04 89 08 c6 44 24 13 01"))
        self.assertEqual(self.read(0x4583DE, 26), bytes.fromhex(
            "8b 4c 24 14 83 c0 04 49 89 4c 24 14 75 b9 8a 44 24 13 8b 6c 24 18 84 c0 75 98"))

    def test_native_draw_selects_zero_or_four_threshold_then_visits_persistent_order(self):
        self.assertEqual(self.read(0x4592D1, 2), bytes.fromhex("33 f6"))
        self.assertEqual(self.read(0x459319, 46), bytes.fromhex(
            "8a 87 e8 78 00 00 84 c0 74 16 8b 54 24 14 56 52 8b cf e8 e0 ef ff ff "
            "c6 87 e8 78 00 00 00 eb 0e 8b 44 24 14 6a 04 50 8b cf e8 c9 ef ff ff"))
        self.assertEqual(self.read(0x45934F, 26), bytes.fromhex(
            "8d 8f 20 9a 00 00 89 6c 24 34 89 4c 24 28 8b 54 24 28 8b 87 84 01 00 00 8b 32"))

    def test_native_eye_fields_follow_first_and_second_parsed_eye_columns(self):
        self.assertEqual(self.read(0x48B0C5, 23), bytes.fromhex(
            "8d 86 a4 08 00 00 6a 00 8d 8e a0 08 00 00 50 51 8b cf e8 f4 8c fa ff"))

    def test_native_order_prefix_ends_after_last_positive_activity_or_head_flag_addition(self):
        self.assertEqual(self.read(0x45462E, 10), bytes.fromhex("89 be c0 10 00 00 89 7c 24 10"))
        self.assertEqual(self.read(0x454796, 67), bytes.fromhex(
            "8b 09 8b 54 24 18 8b 84 8e 88 09 00 00 85 c0 89 02 7f 23 "
            "8b 86 50 01 00 00 8b 4c 24 10 8b 96 84 01 00 00 03 c1 "
            "8b 44 82 74 8a 14 c5 9c aa 5a 00 84 d2 74 0f eb 04 "
            "8b 4c 24 10 8d 51 01 89 96 c0 10 00 00"))
        self.assertEqual([area for area in range(21) if self.read(0x5AAA9C + area * 8, 1)[0]],
                         [8, 11, 12, 14, 15, 16, 17, 18, 20])

    def test_native_order_reset_cache_starts_with_all_bits_set_and_pending_reset(self):
        self.assertEqual(self.read(0x453B72, 28), bytes.fromhex(
            "83 c8 ff 89 86 c4 10 00 00 89 86 c8 10 00 00 89 86 14 92 00 00 c6 86 e8 78 00 00 01"))

    def test_native_group_reset_masks_test_positive_activity_not_magnitude(self):
        self.assertEqual(self.read(0x454804, 32), bytes.fromhex(
            "8b 8e 84 01 00 00 33 c0 89 44 24 10 89 44 24 14 "
            "8b 91 0c 51 01 00 3b d0 7e 35 8d 9e 88 09 00 00"))
        self.assertEqual(self.read(0x454824, 39), bytes.fromhex(
            "83 3b 00 7e 22 83 f8 20 73 0f bf 01 00 00 00 8b c8 d3 e7 "
            "09 7c 24 10 eb 0e 8d 48 e0 bf 01 00 00 00 d3 e7 09 7c 24 14"))
        self.assertEqual(self.read(0x454853, 28), bytes.fromhex(
            "8b 54 24 10 8b 86 c4 10 00 00 3b d0 75 0e "
            "8b 44 24 14 8b 8e c8 10 00 00 3b c1 74 7b"))
        self.assertEqual(self.read(0x4548EA, 20), bytes.fromhex(
            "8b 44 24 10 8b 4c 24 14 89 86 c4 10 00 00 89 8e c8 10 00 00"))

    def test_native_group_activity_initializes_sixteen_signed_slots(self):
        self.assertEqual(self.read(0x453B60, 14), bytes.fromhex(
            "8d 8e 88 09 00 00 6a 10 51 e8 22 e4 02 00"))
        self.assertEqual(self.read(0x481F90, 17), bytes.fromhex(
            "8b 4c 24 08 57 8b 7c 24 08 33 c0 f3 ab 5f c2 08 00"))

    def test_native_group_setter_checks_minus_one_lock_before_equality_and_force(self):
        self.assertEqual(self.read(0x4545F1, 16), bytes.fromhex(
            "8b 8c 96 88 09 00 00 83 f9 ff 0f 84 fd 02 00 00"))
        self.assertEqual(self.read(0x454601, 18), bytes.fromhex(
            "8b 45 0c 3b c8 75 0b 8a 4d 10 84 c9 0f 84 eb 02 00 00"))
        self.assertEqual(self.read(0x45461D, 7), bytes.fromhex("89 84 96 88 09 00 00"))

    def test_native_declared_group_count_is_highest_added_group_plus_one(self):
        self.assertEqual(self.read(0x472912, 50), bytes.fromhex(
            "8b 46 0c c7 86 0c 51 01 00 00 00 00 00 85 c0 7e 21 "
            "8d 8e 3c 51 01 00 8b d0 8b 01 8b be 0c 51 01 00 "
            "40 3b c7 7e 06 89 86 0c 51 01 00 83 c1 38 4a 75 e7"))

    def test_native_group_geometry_scale_zero_extends_the_requested_activity_word(self):
        self.assertEqual(self.read(0x454613, 21), bytes.fromhex(
            "33 ff 89 44 24 20 89 7c 24 24 89 84 96 88 09 00 00 df 6c 24 20"))
        self.assertEqual(self.read(0x454638, 13), bytes.fromhex(
            "dc 0d e8 89 5a 00 39 78 0c dd 5c 24 20"))
        self.assertEqual(struct.unpack("<d", self.read(0x5A89E8, 8))[0], .01)

    def test_native_group_geometry_restores_only_matching_original_offsets(self):
        self.assertEqual(self.read(0x454664, 24), bytes.fromhex(
            "39 94 07 3c 51 01 00 8d 8c 07 3c 51 01 00 89 4c 24 1c 0f 85 1a 01 00 00"))
        self.assertEqual(self.read(0x45467C, 26), bytes.fromhex(
            "8d 94 07 14 51 01 00 8d 4b f8 8b 1a 89 19 8b 5a 04 89 59 04 8b 52 08 89 51 08"))

    def test_native_group_geometry_preserves_referenced_size_cache_and_rounds_own_size(self):
        self.assertEqual(self.read(0x454696, 32), bytes.fromhex(
            "8b 8c 07 44 51 01 00 85 c9 7d 34 db 84 07 34 51 01 00 "
            "8b 9e 50 01 00 00 dc 4c 24 20 dd 5c 24 28"))
        self.assert_call(0x4546C0, 0x45B320)
        self.assertEqual(self.read(0x4546C5, 16), bytes.fromhex(
            "8b 54 24 18 83 c4 08 03 da 89 84 9e 88 01 00 00"))

    def test_native_group_geometry_rounds_xyz_with_shared_factor_and_signed_half_steps(self):
        self.assertEqual(self.read(0x4546D9, 11), bytes.fromhex(
            "db 43 f8 dc 4c 24 20 dd 5c 24 28"))
        self.assert_call(0x4546EE, 0x45B320)
        self.assertEqual(self.read(0x4546F3, 14), bytes.fromhex(
            "db 43 fc 89 43 f8 dc 4c 24 28 dd 5c 24 30"))
        self.assert_call(0x45470B, 0x45B320)
        self.assertEqual(self.read(0x454710, 12), bytes.fromhex(
            "db 03 89 43 fc 83 c4 10 dc 4c 24 20"))
        self.assert_call(0x45472B, 0x594300)
        self.assert_call(0x454763, 0x594300)
        self.assertEqual(self.read(0x45473A, 8), bytes.fromhex("d8 e9 dc 1d 70 95 5a 00"))
        self.assertEqual(self.read(0x454772, 8), bytes.fromhex("d8 e1 dc 1d 70 95 5a 00"))
        self.assertEqual(self.read(0x45474F, 3), bytes.fromhex("8d 41 01"))
        self.assertEqual(self.read(0x454787, 3), bytes.fromhex("8d 41 ff"))
        self.assertEqual(struct.unpack("<d", self.read(0x5A9570, 8))[0], .5)
        self.assertEqual(struct.unpack("<d", self.read(0x5A9578, 8))[0], 0.)

    def test_native_group_geometry_refreshes_every_added_activity_cache_after_geometry(self):
        self.assertEqual(self.read(0x454790, 23), bytes.fromhex(
            "8b 4c 24 1c 89 03 8b 09 8b 54 24 18 8b 84 8e 88 09 00 00 85 c0 89 02"))

    def test_native_added_pose_visits_only_extent_and_tests_cached_signed_activity(self):
        self.assertEqual(self.read(0x4566D4, 20), bytes.fromhex(
            "8b 85 c0 10 00 00 33 c9 3b c1 89 4c 24 10 0f 8e 6a 01 00 00"))
        self.assertEqual(self.read(0x4566E8, 12), bytes.fromhex(
            "8d 95 cc 09 00 00 8d 85 40 7b 00 00"))
        self.assertEqual(self.read(0x456718, 6), bytes.fromhex("8b 08 85 c9 7f 5a"))
        self.assertEqual(self.read(0x456832, 14), bytes.fromhex(
            "8b 85 c0 10 00 00 83 c6 0c 83 c2 38 3b c8"))

    def test_native_inactive_added_pose_writes_all_xyz_but_retains_rotation_bytes(self):
        self.assertEqual(self.read(0x45671E, 21), bytes.fromhex(
            "b8 00 50 00 00 66 89 46 04 66 89 46 02 66 89 06 e9 e7 00 00 00"))

    def test_native_active_added_pose_copies_parent_before_rotating_cached_int32_offsets(self):
        self.assertEqual(self.read(0x456778, 17), bytes.fromhex(
            "8b 8d 84 01 00 00 8b 44 24 28 8b 8c 01 10 51 01 00"))
        self.assertEqual(self.read(0x456792, 18), bytes.fromhex(
            "8b 3a 89 38 8b 7a 04 89 78 04 66 8b 52 08 66 89 50 08"))
        self.assertEqual(self.read(0x4567A4, 23), bytes.fromhex(
            "8b 54 24 20 8b 42 f8 85 c0 75 0c 8b 7a fc 85 ff 75 05 83 3a 00 74 5b"))
        self.assertEqual(self.read(0x4567DE, 20), bytes.fromhex(
            "0f be 48 06 0f be 50 08 0f be 40 07 51 52 8d 4c 24 44 50 51"))
        self.assert_call(0x4567F2, 0x456070)
        self.assertEqual(self.read(0x456806, 14), bytes.fromhex(
            "66 01 16 66 01 46 02 83 c4 14 66 01 4e 04"))
        self.assertEqual(self.read(0x456097, 22), bytes.fromhex(
            "0f af e9 0f af d7 0f af cb 0f af f7 2b d5 03 ce c1 fa 08 c1 f9 08"))

    def test_native_group_reset_repairs_prefix_by_swapping_tail_entries_not_reinitializing_order(self):
        self.assertEqual(self.read(0x45488E, 21), bytes.fromhex(
            "c6 86 e8 78 00 00 01 85 c9 7e 51 8d be 20 9a 00 00 89 4c 24 18"))
        self.assertEqual(self.read(0x4548A3, 57), bytes.fromhex(
            "8b 07 3b c1 89 44 24 1c 7c 2f 3b cb 8b c1 7d 29 "
            "8d 94 8e 20 9a 00 00 39 0a 7c 0a 40 83 c2 04 3b c3 7c f4 eb 14 "
            "8b 94 86 20 9a 00 00 89 17 8b 54 24 1c 89 94 86 20 9a 00 00"))

    def test_native_radius_initialization_zeroes_inactive_added_slots_before_dynamic_references(self):
        self.assertEqual(self.read(0x456B09, 29), bytes.fromhex(
            "8b 85 50 01 00 00 8b 4c 24 10 3b c8 7c 23 8b d1 2b d0 "
            "8b 84 95 cc 09 00 00 85 c0 7f 14"))
        self.assertEqual(self.read(0x456B26, 20), bytes.fromhex(
            "b8 00 50 00 00 89 44 24 30 89 44 24 2c 33 c0 e9 c9 00 00 00"))
        self.assertEqual(self.read(0x456BE6, 25), bytes.fromhex(
            "c1 f8 09 83 ba 3c 32 00 00 00 74 0d 85 c0 7f 09 85 c9 7e 05 b8 01 00 00 00"))
        self.assertEqual(self.read(0x456C07, 3), bytes.fromhex("66 89 02"))

    def test_native_head_rotation_skips_nonpositive_added_activity_and_keeps_raw_bytes(self):
        self.assertEqual(self.read(0x4569C8, 25), bytes.fromhex(
            "8b 8d 50 01 00 00 3b c1 7c 0f 8b d0 2b d1 8b 8c 95 cc 09 00 00 85 c9 7e 72"))
        self.assertEqual(self.read(0x456A35, 26), bytes.fromhex(
            "66 8b 4c 24 2c 66 89 08 66 8b 54 24 30 66 89 50 02 "
            "66 8b 4c 24 34 66 89 48 04"))

    def test_native_projection_passes_partition_rows_by_base_endpoints_only(self):
        self.assert_call(0x45BB2B, 0x450CC0)
        self.assert_call(0x4607BB, 0x450CC0)
        self.assertEqual(self.read(0x450D63, 29), bytes.fromhex(
            "8b 0c 16 8b bb 50 01 00 00 3b cf 0f 8d 9c 00 00 00 "
            "8b 44 16 04 3b c7 0f 8d 90 00 00 00"))
        self.assertEqual(self.read(0x456885, 23), bytes.fromhex(
            "8b 4c 10 04 8b b5 50 01 00 00 3b ce 7d 09 39 34 10 0f 8c d0 00 00 00"))

    def test_native_added_projection_addresses_full_storage_without_activity_or_extent_checks(self):
        self.assertEqual(self.read(0x45689C, 52), bytes.fromhex(
            "8b 44 24 28 8d 0c 89 d1 e1 8b 7c 10 08 8b 34 10 8b 54 24 14 "
            "8d 34 b6 8b 9a 44 05 00 00 8d 82 44 05 00 00 d1 e6 "
            "0f bf 14 19 66 8b 04 33 89 44 24 24 0f bf c0"))
        self.assertEqual(self.read(0x4568D0, 32), bytes.fromhex(
            "2b d0 b8 1f 85 eb 51 0f af d7 f7 ea c1 fa 05 8b c2 c1 e8 1f "
            "03 d0 8b 44 24 24 03 d0 66 89 14 19"))
        self.assertEqual(self.read(0x456963, 5), bytes.fromhex("66 89 54 19 04"))
        self.assertEqual(self.read(0x456977, 9), bytes.fromhex("83 c0 0c 8b b2 6c b2 01 00"))

    def test_native_inactive_scaling_carries_the_previous_z_local_before_short_storage(self):
        self.assertEqual(self.read(0x456B26, 20), bytes.fromhex(
            "b8 00 50 00 00 89 44 24 30 89 44 24 2c 33 c0 e9 c9 00 00 00"))
        self.assertEqual(self.read(0x456B71, 19), bytes.fromhex(
            "0f bf 54 0e 04 0f af 54 24 40 c1 fa 08 84 c0 89 54 24 34"))
        self.assertEqual(self.read(0x456C29, 9), bytes.fromhex("66 8b 54 24 34 66 89 50 04"))

    def test_native_radius_records_replace_cached_diameter_results_before_eye_word_offsets(self):
        self.assertEqual(self.read(0x45705A, 25), bytes.fromhex(
            "0f bf 37 8b 94 b1 18 92 00 00 8b 84 b1 88 01 00 00 03 d0 "
            "0f bf 47 02 03 d0"))
        self.assertEqual(self.read(0x45709C, 4), bytes.fromhex("66 89 04 73"))
        self.assertEqual(self.read(0x4570C0, 8), bytes.fromhex("66 8b 55 6c 66 01 14 43"))
        self.assertEqual(self.read(0x4570D8, 8), bytes.fromhex("66 8b 55 68 66 01 14 43"))

    def test_native_eye_size_offsets_use_right_then_left_keys_and_skip_negative_references(self):
        self.assertEqual(self.read(0x4570B6, 18), bytes.fromhex(
            "8b 82 a0 08 00 00 3b c6 7c 08 66 8b 55 6c 66 01 14 43"))
        self.assertEqual(self.read(0x4570C8, 24), bytes.fromhex(
            "8b 81 84 01 00 00 8b 80 a4 08 00 00 3b c6 7c 08 "
            "66 8b 55 68 66 01 14 43"))

    def test_native_radius_references_read_cached_own_size_without_activity_or_fatness_gate(self):
        self.assertEqual(self.read(0x457106, 41), bytes.fromhex(
            "8b 94 10 44 51 01 00 85 d2 7c 1e 8b 81 50 01 00 00 03 c6 "
            "8b bc 81 88 01 00 00 0f af 7d 3c c1 ff 08 66 03 3c 53 66 89 3c 43"))
        self.assertEqual(self.read(0x457133, 18), bytes.fromhex(
            "8b 81 c0 10 00 00 46 83 c2 38 3b f0 89 54 24 18 7c b7"))

    def test_native_radius_final_clamp_visits_only_base_plus_eligible_added_extent(self):
        self.assertEqual(self.read(0x457011, 6), bytes.fromhex("8b 81 50 01 00 00"))
        self.assertEqual(self.read(0x457019, 19), bytes.fromhex(
            "8b b1 c0 10 00 00 8b d0 57 03 d6 8b 74 24 18 89 54 24 0c"))
        self.assertEqual(self.read(0x45714E, 16), bytes.fromhex(
            "c7 44 24 18 40 00 00 00 c7 44 24 14 00 00 00 00"))
        self.assertEqual(self.read(0x45717C, 12), bytes.fromhex(
            "66 8b 09 66 89 08 83 c0 02 4a 75 da"))

    def test_additional_presentation_paths_set_pending_order_reset(self):
        self.assertEqual(self.read(0x4D37C1, 13), bytes.fromhex(
            "8b 86 80 30 00 00 c6 80 e8 78 00 00 01"))
        self.assertEqual(self.read(0x4D3A46, 21), bytes.fromhex(
            "8b 85 80 30 00 00 6a 00 6a 00 8d 4c 24 24 c6 80 e8 78 00 00 01"))

    def test_native_dispatch_filters_inactive_additions_irises_and_nonpositive_radii_after_sorting(self):
        self.assertEqual(self.read(0x4593D5, 29), bytes.fromhex(
            "8b 87 50 01 00 00 3b f0 7c 13 8b ce 2b c8 8b 84 8f cc 09 00 00 85 c0 0f 8e a7 03 00 00"))
        self.assertEqual(self.read(0x459414, 24), bytes.fromhex(
            "3b b0 a8 08 00 00 0f 84 79 03 00 00 3b b0 ac 08 00 00 0f 84 6d 03 00 00"))
        self.assertEqual(self.read(0x45946D, 35), bytes.fromhex(
            "8b 54 24 14 0f bf 8c 72 44 01 00 00 85 c9 89 4c 24 20 0f 8e 14 03 00 00 "
            "83 7c b0 74 0e 0f 84 09 03 00 00"))

    def test_native_face_order_requires_head_both_eyes_and_jaw_before_strict_eye_repairs(self):
        self.assertEqual(self.read(0x4584DC, 62), bytes.fromhex(
            "8b 87 84 01 00 00 8b 90 74 08 00 00 85 d2 0f 8c 1c 02 00 00 "
            "8b 88 a0 08 00 00 85 c9 0f 8c 0e 02 00 00 "
            "8b b0 a4 08 00 00 85 f6 0f 8c 00 02 00 00 "
            "8b 88 80 08 00 00 85 c9 0f 8c f2 01 00 00"))
        self.assertEqual(self.read(0x458547, 24), bytes.fromhex(
            "66 8b 4c 48 04 66 3b 4c 68 04 7d 66 8b 44 b4 38 8b 4c 94 38 3b c1 7d 5a"))
        self.assertEqual(self.read(0x4585D7, 24), bytes.fromhex(
            "66 8b 74 72 04 66 3b 74 5a 04 7d 66 8b 4c 8c 38 8b 54 84 38 3b ca 7d 5a"))

    def test_native_mouth_order_uses_jaw_chin_tongue_keys_and_fixed_growing_prefixes(self):
        self.assertEqual(self.read(0x458649, 76), bytes.fromhex(
            "8b 87 84 01 00 00 8a 88 9e 08 00 00 84 c9 0f 84 af 00 00 00 "
            "8a 88 9d 08 00 00 84 c9 0f 84 a1 00 00 00 "
            "8b 88 80 08 00 00 8b 90 8c 08 00 00 89 4c 24 28 "
            "8b 88 84 08 00 00 89 54 24 2c 8b 90 88 08 00 00 33 c0 89 4c 24 30 89 54 24 34"))
        self.assertEqual(self.read(0x458699, 16), bytes.fromhex(
            "85 c0 7e 65 8d 4c 24 28 89 44 24 1c 89 4c 24 14"))
        self.assertEqual(self.read(0x4586E8, 36), bytes.fromhex(
            "8b 44 24 14 83 c0 04 89 44 24 14 8b 44 24 1c 48 89 44 24 1c 75 ad "
            "8b 44 24 18 40 83 f8 04 89 44 24 18 7c 8d"))

    def test_native_mouth_flags_require_both_tongues_and_chin_or_jaw(self):
        self.assertEqual(self.read(0x48B054, 27), bytes.fromhex(
            "8b 86 84 08 00 00 85 c0 7c 11 8b 86 88 08 00 00 85 c0 7c 07 b8 01 00 00 00 eb 02"))
        self.assertEqual(self.read(0x48B079, 23), bytes.fromhex(
            "74 11 8b 8e 8c 08 00 00 85 c9 7c 07 b9 01 00 00 00 eb 02 33 c9 84 c0"))
        self.assertEqual(self.read(0x48B096, 21), bytes.fromhex(
            "74 11 8b 86 80 08 00 00 85 c0 7c 07 b8 01 00 00 00 eb 02 33 c0"))

    def test_body_shading_bypass_checks_eye_parents_not_color_snapshot_masks(self):
        self.assertEqual(self.read(0x4593F2, 34), bytes.fromhex(
            "8b 87 84 01 00 00 3b b0 a0 08 00 00 74 0f "
            "8b 88 a4 08 00 00 c6 44 24 12 00 3b f1 75 05 c6 44 24 12 01"))
        self.assertEqual(self.read(0x4595D3, 21), bytes.fromhex(
            "8a 4c 24 12 84 c9 74 0d 8b 94 b0 d4 d7 00 00 89 54 24 54 eb 67"))

    def test_line_masks_force_inheritance_and_only_minus_one_selects_start(self):
        self.assertEqual(self.read(0x45A784, 30), bytes.fromhex(
            "8a 84 1e e9 78 00 00 84 c0 0f 85 90 00 00 00 "
            "8a 84 1f e9 78 00 00 84 c0 0f 85 81 00 00 00"))
        self.assertEqual(self.read(0x45A823, 24), bytes.fromhex(
            "83 f9 ff 8b ee 74 02 8b ef 8b 4c 24 10 8b 8c a9 d4 d7 00 00 89 4c 24 18"))

    def test_depth_shading_initializes_512_zero_shades_and_9999_cached_offsets(self):
        self.assertEqual(self.read(0x453953, 2), bytes.fromhex("33 db"))
        self.assertEqual(self.read(0x453A4A, 36), bytes.fromhex(
            "8d ae 20 a2 00 00 8d be 04 11 00 00 8b 54 24 48 53 89 95 00 f8 ff ff "
            "89 5d 00 c7 85 00 08 00 00 0f 27 00 00"))
        self.assertEqual(self.read(0x453AEB, 16), bytes.fromhex(
            "40 3d 00 02 00 00 89 44 24 48 0f 8c 5b ff ff ff"))

    def test_depth_shading_requires_two_references_and_nonzero_scale_then_truncates_signed_midpoint(self):
        self.assertEqual(self.read(0x458352, 62), bytes.fromhex(
            "8b 88 78 08 00 00 85 c9 7c 34 8b 80 94 08 00 00 85 c0 7c 2a 85 d2 74 26 "
            "8b 96 44 05 00 00 8d 04 80 8d 0c 89 c6 44 24 12 01 0f bf 44 42 04 "
            "0f bf 54 4a 04 03 c2 99 2b c2 d1 f8 89 44 24 1c"))
        self.assertEqual(self.read(0x45842C, 25), bytes.fromhex(
            "8b 87 50 01 00 00 3b c8 7c 0f 8b d1 2b d0 8b 84 97 cc 09 00 00 85 c0 7e 7c"))

    def test_shading_reference_fields_are_second_and_ninth_entries_in_reset_key_ball_table(self):
        self.assertEqual(self.read(0x64402C, 12), b"[Key Balls]\x00")
        self.assertEqual(self.read(0x48AFF8, 38), bytes.fromhex(
            "68 2c 40 64 00 8d 8f 7c 01 00 00 e8 98 7f fa ff 84 c0 74 48 "
            "8d 96 74 08 00 00 b9 0a 00 00 00 83 c8 ff 8b fa f3 ab"))
        self.assertEqual(self.read(0x48B038, 23), bytes.fromhex(
            "8b 4c 24 10 55 e8 3e 8d fa ff 84 c0 74 09 47 83 c5 04 83 ff 0a 7c e9"))
        self.assertEqual((0x878 - 0x874) // 4, 1)
        self.assertEqual((0x894 - 0x874) // 4, 8)

    def test_added_shading_eligibility_copies_group_activity_not_ball_size(self):
        self.assertEqual(self.read(0x453B55, 5), bytes.fromhex("68 bd 01 00 00"))
        self.assertEqual(self.read(0x45464B, 6), bytes.fromhex("8d 8e cc 09 00 00"))
        self.assertEqual(self.read(0x454796, 19), bytes.fromhex(
            "8b 09 8b 54 24 18 8b 84 8e 88 09 00 00 85 c0 89 02 7f 23"))

    def test_shading_denominator_is_full_width_unpadded_cartesian_depth_span(self):
        self.assertEqual(self.read(0x4564DA, 29), bytes.fromhex(
            "89 44 24 44 89 44 24 48 89 44 24 4c b8 f1 d8 ff ff "
            "89 44 24 50 89 44 24 54 89 44 24 58"))
        self.assertEqual(self.read(0x456D2F, 38), bytes.fromhex(
            "0f bf 49 04 8b 74 24 4c 8b c1 2b c2 3b c6 7d 06 8b f0 89 74 24 4c "
            "8b 44 24 58 03 d1 3b d0 7e 06 8b c2 89 44 24 58"))
        self.assertEqual(self.read(0x456E1C, 56), bytes.fromhex(
            "89 87 28 01 00 00 89 83 18 01 00 00 89 87 28 01 00 00 "
            "89 b7 24 01 00 00 89 b3 14 01 00 00 2b c6 89 b7 24 01 00 00 "
            "89 87 2c 01 00 00 89 83 1c 01 00 00 89 87 2c 01 00 00"))

    def test_depth_shading_uses_strict_ten_unit_deadband_and_only_commits_updated_offsets(self):
        self.assertEqual(self.read(0x45845A, 34), bytes.fromhex(
            "8b 44 24 14 0f bf 74 02 04 8b 44 24 1c 8b 93 00 08 00 00 2b f0 "
            "8b c6 2b c2 79 02 f7 d8 83 f8 0a 7e 45"))
        self.assertEqual(self.read(0x45849F, 34), bytes.fromhex(
            "83 f8 06 89 03 7e 06 c7 03 06 00 00 00 83 3b fa 7d 06 c7 03 fa ff ff ff "
            "8b 4c 24 18 89 b3 00 08 00 00"))

    def test_depth_shading_scales_six_times_offset_and_uses_signed_half_away_rounding(self):
        self.assertEqual(self.read(0x458406, 22), bytes.fromhex(
            "db 80 30 32 00 00 dc 0d 88 95 5a 00 dc 05 80 95 5a 00 dd 5c 24 28"))
        self.assertEqual(struct.unpack("<d", self.read(0x5A9580, 8))[0], 2.2)
        self.assertEqual(struct.unpack("<d", self.read(0x5A9588, 8))[0], .02)
        self.assertEqual(self.read(0x45847C, 27), bytes.fromhex(
            "8d 0c 76 83 ec 08 d1 e1 89 4c 24 2c db 44 24 2c dc 4c 24 30 da 74 24 28 dd 1c 24"))
        self.assert_call(0x458497, 0x45B320)
        self.assertEqual(struct.unpack("<d", self.read(0x5A9570, 8))[0], .5)
        self.assert_call(0x45B333, 0x594300)
        self.assert_call(0x45B369, 0x594300)
        self.assertEqual(self.read(0x45B344, 22), bytes.fromhex(
            "dc 1d 70 95 5a 00 df e0 f6 c4 01 dd d8 74 03 8b c1 c3 8d 41 01 c3"))
        self.assertEqual(self.read(0x45B37A, 22), bytes.fromhex(
            "dc 1d 70 95 5a 00 df e0 f6 c4 01 dd d8 74 03 8b c1 c3 8d 41 ff c3"))

    def test_ball_and_paint_use_parent_shade_but_lines_truncate_the_endpoint_average(self):
        self.assertEqual(self.read(0x4595E8, 14), bytes.fromhex(
            "8b ac b0 d4 d7 00 00 8b 8c b7 20 a2 00 00"))
        self.assertEqual(self.read(0x458C9A, 10), bytes.fromhex("8b 84 b7 20 a2 00 00 8b 73 04"))
        self.assertEqual(self.read(0x45A7A2, 23), bytes.fromhex(
            "8b 84 bb 20 a2 00 00 8b bc b3 20 a2 00 00 03 c7 99 2b c2 8b f0 d1 fe"))
        self.assertEqual(self.read(0x45A83B, 21), bytes.fromhex(
            "8b 84 bb 20 a2 00 00 03 84 b3 20 a2 00 00 99 2b c2 8b f0 d1 fe"))

    def test_paint_shading_uses_signed_addition_and_both_native_clamp_edges(self):
        self.assert_call(0x458CB6, 0x45ADC0)
        self.assertEqual(self.read(0x458CBB, 59), bytes.fromhex(
            "8d 0c 80 8d 44 80 05 d1 e0 8d 54 09 13 8b 4c 24 2c 89 54 24 30 89 44 24 34 "
            "8d 54 24 30 03 f1 8d 44 24 34 52 8d 4c 24 30 50 51 89 74 24 38 e8 22 27 00 00 "
            "8b 30 83 c4 10 89 73 04"))
        self.assertEqual(self.read(0x45B410, 29), bytes.fromhex(
            "8b 54 24 04 8b 44 24 08 56 8b 0a 8b 30 3b ce 7c 0a 8b 44 24 10 3b 08 7f 02 8b c2 5e c3"))

    def test_iris_draw_uses_definition_outline_colors_fuzz_and_parent_but_no_texture(self):
        self.assertEqual(self.read(0x459D02, 4), bytes.fromhex("89 54 24 7c"))
        self.assertEqual(self.read(0x459D9C, 61), bytes.fromhex(
            "8b 8c b8 d4 ef 00 00 89 8c 24 84 00 00 00 8b 94 b8 d4 d7 00 00 89 54 24 6c "
            "8b 8c b8 d4 e7 00 00 89 4c 24 70 8b 4d 18 8b 94 b8 70 ca 01 00 "
            "89 8c 24 a4 00 00 00 8b 4c 24 24 89 54 24 74"))
        self.assertEqual(self.read(0x459DD9, 4), bytes.fromhex("85 c9 75 16"))
        self.assert_call(0x459DE5, 0x467500)
        self.assert_call(0x45A4E4, 0x467500)

    def test_lid_draw_follows_iris_clears_fuzz_and_parent_and_uses_rotated_circle_mode(self):
        self.assertEqual(self.read(0x45A525, 57), bytes.fromhex(
            "89 44 24 6c 33 c0 89 44 24 74 89 84 24 a4 00 00 00 8d 44 24 68 "
            "89 8c 24 a0 00 00 00 50 8b cf c7 44 24 74 f4 00 00 00 "
            "c7 84 24 88 00 00 00 fc ff ff ff 89 94 24 a0 00 00 00"))
        self.assert_call(0x45A55E, 0x467500)

    def test_iris_dispatch_skips_parent_paint_and_eye_paths_return_after_circle_draws(self):
        for address in (0x45941A, 0x459426):
            self.assertEqual(self.read(address, 2), bytes.fromhex("0f 84"))
            self.assertEqual(address + 6 + self.uint(address + 2), 0x459799)
        self.assertEqual(self.read(0x459799, 12), bytes.fromhex("8b 4c 24 28 8b 44 24 34 83 c1 04 48"))
        self.assert_call(0x4596DF, 0x458B70)
        self.assert_call(0x459705, 0x459BA0)
        for draw, end in ((0x459DE5, 0x459DEA), (0x45A55E, 0x45A563)):
            self.assert_call(draw, 0x467500)
            self.assertEqual(self.read(end, 9), bytes.fromhex("5f 5e 5b 8b e5 5d c2 1c 00"))

    def test_paintball_texture_branch_advances_clipped_source_and_bypasses_flat_outline(self):
        self.assertEqual(self.read(0x466B56, 29), bytes.fromhex(
            "8b 43 10 85 c0 0f 84 58 02 00 00 8b 54 24 74 8d 4c 24 3c 51 56 52 8b cd e8 5d d8 ff ff"))
        self.assertEqual(self.read(0x466C58, 16), bytes.fromhex(
            "8b 4c 24 40 8d 14 43 8d 34 08 8b 4c 24 74 03 c2"))
        self.assertEqual(self.read(0x466DB9, 31), bytes.fromhex(
            "8b 4c 24 3c 8d 04 09 3b f0 0f 8e 60 03 00 00 83 7b 1c ff 0f 84 56 03 00 00 8b ce 2b c8 8d 41"))

    def test_line_coats_select_inherited_endpoint_and_share_texture_remapping(self):
        self.assertEqual(self.read(0x45A823, 24), bytes.fromhex(
            "83 f9 ff 8b ee 74 02 8b ef 8b 4c 24 10 8b 8c a9 d4 d7 00 00 89 4c 24 18"))
        self.assertEqual(self.read(0x45A8B0, 23), bytes.fromhex(
            "8b 34 aa 3b f7 74 47 83 f9 0a 7c 42 81 f9 96 00 00 00 7d 3a 51 8b ce"))
        self.assert_call(0x45A8C7, 0x492360)

    def test_line_coats_center_rectangles_and_sample_interior_after_left_edge(self):
        self.assertEqual(self.read(0x46894F, 19), bytes.fromhex(
            "8b 54 24 18 2b c2 8b cb 99 2b c2 8b 13 d1 f8 89 44 24 2c"))
        self.assertEqual(self.read(0x468977, 19), bytes.fromhex(
            "8b 54 24 1c 2b c2 8b cb 99 2b c2 8b 13 d1 f8 89 44 24 30"))
        self.assertEqual(self.read(0x468A25, 19), bytes.fromhex(
            "8b 54 24 1c 8b 4d 00 8d 42 fe 8b 54 24 24 8d 54 11 01 41"))
        self.assertEqual(self.read(0x468D0F, 24), bytes.fromhex(
            "8b 44 24 24 8b 4c 24 10 8b 54 24 28 03 c1 8b 4c 24 14 83 ed 08 03 fa 49"))

    def test_lines_are_endpoint_owned_reverse_order_once_and_skip_zero_radius(self):
        self.assert_call(0x45957D, 0x458E30)
        self.assert_call(0x4596AE, 0x467500)
        self.assertEqual(self.read(0x459731, 8), bytes.fromhex("c6 84 37 14 90 00 00 01"))
        self.assert_call(0x459794, 0x458E30)
        self.assertEqual(self.read(0x458E62, 8), bytes.fromhex("8b 8c 28 d4 87 00 00 49"))
        self.assertEqual(self.read(0x458E90, 7), bytes.fromhex("8a 14 1e 84 d2 75 4f"))
        self.assertEqual(self.read(0x458E97, 43), bytes.fromhex(
            "8a 90 f8 37 00 00 84 d2 74 21 8b 90 d4 37 00 00 "
            "80 bc 3a 14 90 00 00 00 74 35 8b 80 d8 37 00 00 "
            "8a 94 38 14 90 00 00 84 d2 74 24"))
        self.assert_call(0x458ED9, 0x45A570)
        self.assertEqual(self.read(0x458EE2, 5), bytes.fromhex("c6 04 1e 01 49"))
        self.assertEqual(self.read(0x45A60F, 30), bytes.fromhex(
            "66 83 bc 70 44 01 00 00 00 0f 8e 16 03 00 00 "
            "66 83 bc 78 44 01 00 00 00 0f 8e 07 03 00 00"))

    def test_pet_vtables_resolve_update_and_script_methods(self):
        primary = 0x5B7E28
        for slot, target in [
            (0x120, 0x47E700), (0x124, 0x485960), (0x128, 0x4824F0),
            (0x4A0, 0x4D35D0), (0x4F0, 0x51D770), (0x4F4, 0x51D8D0), (0x50C, 0x51D5E0),
        ]:
            with self.subTest(slot=hex(slot)):
                self.assertEqual(self.uint(primary + slot), target)
        self.assertEqual(self.uint(0x4CFB23 + 2), primary)
        self.assertEqual(self.uint(0x4CFB3D + 6), 0x5B7DC0)
        self.assertEqual(self.uint(0x5B7DC0 + 0x10), 0x48FD00)
        self.assertEqual(self.uint(0x5B7DC0 + 4), 0x4D33C0)

    def test_normal_update_blinks_before_state_dispatch(self):
        self.assert_virtual_call(0x4D315F, 2, 0x4F4)
        self.assert_virtual_call(0x4D3169, 0, 0x50C)
        self.assert_virtual_call(0x51D5E5, 0, 0x4F0)
        # Host + 0x8d0 is primary + 0x3d00, the state-machine subobject.
        self.assertEqual(self.read(0x4D2DB6, 2), bytes([0x8D, 0xB7]))
        self.assertEqual(struct.unpack("<i", self.read(0x4D2DB8, 4))[0], -0x3430)
        self.assertEqual(self.read(0x4D31C8, 6), bytes([0x8D, 0x8F]) + struct.pack("<I", 0x8D0))
        self.assert_virtual_call(0x4D31CE, 2, 0x10)
        self.assertEqual(self.read(0x48FD0A, 3), bytes([0xFF, 0x50, 4]))
        self.assert_call(0x4D33E5, 0x50C100)
        self.assert_virtual_call(0x50502A, 0, 0x4A0)

    def test_script_gate_uses_tick_equality_and_completion_bit(self):
        self.assertEqual(self.read(0x4D35D8, 6), bytes([0x8B, 0x8E]) + struct.pack("<I", 0x3E18))
        self.assertEqual(self.read(0x4D35DE, 6), bytes([0x8B, 0x90]) + struct.pack("<I", 0x368))
        self.assertEqual(self.read(0x4D35E4, 2), bytes([0x3B, 0xCA]))
        self.assertEqual(self.read(0x4D35E6, 2), bytes([0x75, 0x4D35EE - 0x4D35E8]))
        self.assertEqual(self.read(0x4D35E8, 6), bytes([0xB0, 1, 0x5E, 0xC2, 4, 0]))
        self.assert_call(0x4D35F0, 0x4826C0)
        self.assertEqual(self.read(0x4D35F9, 2), bytes([0xA8, 1]))
        self.assertEqual(self.read(0x4D35FB, 2), bytes([0x89, 2]))
        self.assertEqual(self.read(0x4D35FD, 2), bytes([0x75, 0x4D3610 - 0x4D35FF]))
        self.assertEqual(self.read(0x4D3604, 6), bytes([0x8B, 0x80]) + struct.pack("<I", 0x368))
        self.assertEqual(self.read(0x4D360A, 6), bytes([0x89, 0x86]) + struct.pack("<I", 0x3E18))

    def test_primary_queue_consumes_one_plain_frame_and_increments_the_script_counter_after_assignment(self):
        self.assertEqual(self.read(0x48279D, 19), bytes.fromhex(
            "8b da 40 89 5c 24 18 89 81 98 00 00 00 81 fb 00 00 00 40"))
        self.assertEqual(self.read(0x484A80, 19), bytes.fromhex(
            "89 9e b8 31 00 00 8b 96 94 2f 00 00 42 89 96 94 2f 00 00"))
        self.assert_virtual_call(0x485167, 0, 0x124)

    def test_stored_action_variant_selection_precedes_transition_preparation_and_keeps_signed_remainders(self):
        self.assertEqual(self.uint(0x5B7E28 + 0xAC), 0x480860)
        self.assertEqual(self.read(0x4808BD, 44), bytes.fromhex(
            "81 be c0 2d 00 00 96 00 00 00 7c 0a c7 86 c0 2d 00 00 00 00 00 00 "
            "8b 8e c0 2d 00 00 8b 86 f4 33 00 00 8b 04 88 41 89 8e c0 2d 00 00"))
        self.assertEqual(self.read(0x48090F, 4), bytes.fromhex("99 f7 79 04"))
        self.assertEqual(self.read(0x48093B, 23), bytes.fromhex(
            "85 db 8b 48 1c 8d 6c 8d 00 7e 0c 8b c3 8b 55 00 48 8d 6c 95 00 75 f6"))
        self.assert_call(0x48097E, 0x480330)

    def test_action_boundary_dispatch_and_start_reset_current_action_counter_and_metadata_flag(self):
        for opcode, target in [(0, 0x48272F), (1, 0x482955), (2, 0x4827D4), (3, 0x483849)]:
            index = self.read(0x485450 + opcode, 1)[0]
            self.assertEqual(self.uint(0x485360 + index * 4), target)
        self.assert_call(0x4827F0, 0x48D6C0)
        self.assertEqual(self.read(0x4827FE, 14), bytes.fromhex(
            "33 d2 89 86 30 30 00 00 89 96 94 2f 00 00"))
        self.assertEqual(self.read(0x482834, 14), bytes.fromhex(
            "66 83 79 10 fe 0f 94 c1 88 8e 14 30 00 00"))
        self.assertEqual(self.read(0x482870, 7), bytes.fromhex("8b 49 08 3b cf 74 2f"))
        self.assertEqual(self.read(0x48289D, 21), bytes.fromhex(
            "8b 49 08 89 8e 2c 30 00 00 39 96 d8 01 00 00 0f 85 7d fe ff ff"))

    def test_action_start_role_dispatch_reads_partner_and_draws_shifted_parity_only_for_partner_role_five(self):
        self.assertEqual(self.read(0x4828D5, 24), bytes.fromhex(
            "bf 03 00 00 00 0f bf 40 16 3b c7 0f 87 49 fe ff ff ff 24 85 b4 54 48 00"))
        self.assertEqual([self.uint(0x4854B4 + index * 4) for index in range(4)],
                         [0x4828ED, 0x4828F8, 0x482907, 0x48294A])
        self.assertEqual(self.read(0x482907, 62), bytes.fromhex(
            "8b ce e8 d2 a0 ff ff 8b 80 d8 01 00 00 2b c7 74 e0 48 74 d2 48 "
            "0f 85 0d fe ff ff ff 15 a8 73 5a 00 c1 f8 02 25 01 00 00 80 79 05 "
            "48 83 c8 fe 40 f7 d8 1b c0 f7 d8 03 c7 89 86 d8 01 00 00"))

    def test_action_done_preserves_sentinel_state_and_only_root_completion_notifies_a_waiting_partner(self):
        self.assertEqual(self.read(0x482955, 14), bytes.fromhex(
            "8b 86 30 30 00 00 85 c0 0f 8c 92 00 00 00"))
        self.assertEqual(self.read(0x482989, 13), bytes.fromhex(
            "8b 51 0c 8b 8e 1e 30 00 00 3b d1 74 2c"))
        self.assertEqual(self.read(0x4829B9, 60), bytes.fromhex(
            "8b 40 0c 89 86 2c 30 00 00 8b 86 64 2d 00 00 85 c0 75 29 "
            "8b ce c7 86 d8 01 00 00 00 00 00 00 e8 03 a0 ff ff 85 c0 74 14 "
            "83 b8 d8 01 00 00 02 75 0b 8b 10 56 8b c8 ff 92 a0 00 00 00"))
        self.assert_virtual_call(0x4829EF, 2, 0xA0)

    def test_action_done_freezes_yaw_aim_and_resets_flags_before_the_completion_check_gate(self):
        self.assertEqual(self.read(0x4829F5, 52), bytes.fromhex(
            "c6 86 14 30 00 00 01 c6 86 14 02 00 00 01 c7 86 4c 30 00 00 fe ff ff ff "
            "8a 86 89 33 00 00 84 c0 0f 84 fd 00 00 00 8b 86 ec 32 00 00 85 c0 0f 85 ef 00 00 00"))
        # Actor +0x214 is yaw Fudger +0x34: a set byte bypasses aiming.
        self.assertEqual(0x1E0 + 0x34, 0x214)
        self.assertEqual(self.read(0x469E4E, 22), bytes.fromhex(
            "8a 46 34 84 c0 74 0f 8b 45 08 89 46 20 5f 5e 5b 8b e5 5d c2 04 00"))

    def test_action_done_checks_reference_then_displayed_frame_and_retains_explicit_recovery_paths(self):
        self.assertEqual(self.read(0x482A71, 27), bytes.fromhex(
            "8b be 80 30 00 00 8b 86 84 30 00 00 8b 8f 7c 01 00 00 85 c9 74 12 6a 00 50 8b cf"))
        self.assertEqual(self.read(0x482A99, 27), bytes.fromhex(
            "8b be 80 30 00 00 8b 86 b8 31 00 00 8b 8f 7c 01 00 00 85 c9 74 12 6a 00 50 8b cf"))
        self.assert_call(0x482A8C, 0x451EF0)
        self.assert_call(0x482AB4, 0x451EF0)
        self.assertEqual(self.read(0x482AC1, 44), bytes.fromhex(
            "8a 8e 88 33 00 00 b0 01 84 c9 74 45 8b 86 64 2d 00 00 85 c0 75 50 "
            "8b 86 18 34 00 00 8b 88 90 00 00 00 8b 90 98 00 00 00 3b ca 7f 3a"))
        self.assert_call(0x482AFC, 0x47D800)
        self.assertEqual(self.read(0x482B10, 18), bytes.fromhex(
            "32 c0 88 86 88 33 00 00 c7 86 30 30 00 00 ff ff ff ff"))

    def test_align_scripts_only_sets_the_retained_pending_flag_during_primary_dispatch(self):
        self.assertEqual(self.read(0x483849, 7), bytes.fromhex("c6 86 60 2d 00 00 01"))

    def test_stored_action_preparation_inserts_action_start_then_body_then_align_and_done(self):
        self.assertEqual(self.read(0x480978, 81), bytes.fromhex(
            "8b ce 8b 40 08 50 e8 ad f9 ff ff 8b 0e 68 63 00 00 40 57 68 02 00 00 40 "
            "56 ff 91 90 00 00 00 8b 86 18 34 00 00 8b 16 83 c4 10 83 c5 04 8b ce "
            "50 6a 00 55 ff 92 a4 00 00 00 8b 0e 68 63 00 00 40 68 01 00 00 40 "
            "68 03 00 00 40 56 ff 91 90 00 00 00"))
        self.assertEqual(self.uint(0x5B7E28 + 0x90), 0x481340)
        self.assertEqual(self.uint(0x5B7E28 + 0xA4), 0x481020)
        index = self.read(0x48130C + 0x63 - 0x33, 1)[0]
        self.assertEqual(self.uint(0x4812F8 + index * 4), 0x4812F1)

    def test_stored_action_transition_suppression_precedes_preserve_and_default_state_gates(self):
        self.assertEqual(self.read(0x480330, 85), bytes.fromhex(
            "83 ec 14 32 c0 56 8b f1 57 8b 7c 24 20 8b 8e 28 30 00 00 3b f9 "
            "0f 84 e2 00 00 00 8a 96 15 30 00 00 84 d2 0f 85 d4 00 00 00 "
            "8b 96 1e 30 00 00 3b fa 0f 84 c6 00 00 00 3b ca 0f 84 be 00 00 00 "
            "8b 96 1a 30 00 00 3b fa 0f 84 aa 00 00 00 3b ca 0f 84 a2 00 00 00"))
        self.assertEqual(self.read(0x480427, 6), bytes.fromhex("89 96 28 30 00 00"))
        self.assert_virtual_call(0x48040D, 2, 0xAC)

    def test_stored_action_non_preserve_end_clears_suppression_and_advances_queued_state(self):
        self.assertEqual(self.read(0x4809F2, 21), bytes.fromhex(
            "8b 54 08 0c 03 c1 3b 96 1e 30 00 00 74 48 c6 86 15 30 00 00 00"))
        for address in (0x480A20, 0x480A42):
            self.assertEqual(self.read(address, 6), bytes.fromhex("89 86 28 30 00 00"))

    def test_primary_action_call_lookahead_restores_cursor_not_randomness_and_prepares_all_repetitions(self):
        for address in (0x483372, 0x4833A5, 0x4833FB, 0x483463):
            self.assert_call(address, 0x48D6C0)
        self.assertEqual(self.read(0x48343F, 6), bytes.fromhex("89 90 98 00 00 00"))
        self.assert_virtual_call(0x48349A, 2, 0x130)
        self.assertEqual(self.read(0x48351B, 23), bytes.fromhex(
            "8b 44 24 20 8b 16 6a 00 55 50 8b ce ff 92 ac 00 00 00 4b 8b f8 75 e9"))

    def test_primary_action_call_special_lookahead_precedes_the_signed_nonpositive_repeat_gate(self):
        self.assertEqual(self.read(0x483415, 50), bytes.fromhex(
            "33 ed 81 fb 0d 00 00 40 89 6c 24 34 89 6c 24 2c 74 4e "
            "81 fb 0e 00 00 40 74 18 8b 86 18 34 00 00 8b 88 84 00 00 00 "
            "8b 54 88 5c 89 90 98 00 00 00 eb 34"))
        self.assertEqual(self.read(0x48347B, 37), bytes.fromhex(
            "8b 88 84 00 00 00 49 3b fd 89 88 84 00 00 00 0f 8e d8 00 00 00 "
            "8b 16 8b ce 83 cd ff 83 cf ff ff 92 30 01 00 00"))
        self.assertEqual(self.read(0x483721, 26), bytes.fromhex(
            "8b 44 24 14 85 c0 0f 84 02 f0 ff ff 8b 86 28 30 00 00 8b ce 50 e8 f5 cb ff ff"))

    def test_primary_queue_allocation_uses_explicit_capacity_and_six_slots_in_the_largest_constructor_mode(self):
        self.assertEqual(self.read(0x47CB17, 30), bytes.fromhex(
            "c7 86 4c 2d 00 00 88 13 00 00 c7 86 50 2d 00 00 06 00 00 00 "
            "c7 86 54 2d 00 00 05 00 00 00"))
        self.assertEqual(self.read(0x47CAE4, 10), bytes.fromhex("c7 86 50 2d 00 00 01 00 00 00"))
        self.assertEqual(self.read(0x47CB09, 6), bytes.fromhex("89 86 50 2d 00 00"))
        self.assertEqual(self.read(0x47CC75, 32), bytes.fromhex(
            "8b 86 50 2d 00 00 45 83 c7 04 3b e8 7c b2 89 9e 64 2d 00 00 "
            "8b 86 00 34 00 00 89 86 18 34 00 00"))

    def test_primary_dispatch_returns_through_exhausted_parents_before_assigning_another_frame(self):
        self.assertEqual(self.read(0x48272F, 68), bytes.fromhex(
            "8b 86 18 34 00 00 8b 88 90 00 00 00 8b 90 98 00 00 00 3b ca 7f 2e "
            "8b 86 64 2d 00 00 85 c0 0f 84 33 23 00 00 8b 16 8b ce ff 92 2c 01 00 00 "
            "8b 86 18 34 00 00 8b 88 90 00 00 00 8b 90 98 00 00 00 3b ca 7e d2"))
        self.assert_virtual_call(0x482757, 2, 0x12C)

    def test_primary_child_queue_saves_parent_planned_state_and_action_and_starts_from_live_state(self):
        self.assertEqual(self.uint(0x5B7E28 + 0x130), 0x47F7B0)
        self.assertEqual(self.read(0x47F7B0, 89), bytes.fromhex(
            "8b 81 18 34 00 00 8b 91 28 30 00 00 89 90 88 00 00 00 "
            "8b 81 18 34 00 00 8b 91 30 30 00 00 89 90 8c 00 00 00 "
            "8b 81 64 2d 00 00 40 33 d2 89 81 64 2d 00 00 8b 84 81 00 34 00 00 "
            "89 81 18 34 00 00 89 90 98 00 00 00 89 90 90 00 00 00 "
            "8b 81 2c 30 00 00 89 81 28 30 00 00 c3"))
        self.assertEqual(self.uint(0x5B7E28 + 0x12C), 0x47F770)
        self.assertEqual(self.read(0x47F770, 57), bytes.fromhex(
            "8b 81 64 2d 00 00 48 89 81 64 2d 00 00 8b 84 81 00 34 00 00 "
            "89 81 18 34 00 00 8b 91 18 34 00 00 8b 80 88 00 00 00 89 81 28 30 00 00 "
            "8b 82 8c 00 00 00 89 81 30 30 00 00 c3"))

    def test_primary_completion_is_decided_after_the_last_frame_not_on_a_later_exhaustion_call(self):
        self.assertEqual(self.read(0x484A9F, 42), bytes.fromhex(
            "8b 86 18 34 00 00 8b 90 90 00 00 00 8b 88 98 00 00 00 3b d1 7f 14 "
            "8b 86 2c 30 00 00 c7 44 24 24 01 00 00 00 89 86 28 30 00 00"))
        self.assertEqual(self.read(0x482745, 14), bytes.fromhex(
            "8b 86 64 2d 00 00 85 c0 0f 84 33 23 00 00"))
        self.assertEqual(self.read(0x4826EF, 5), bytes.fromhex("c6 44 24 11 00"))

    def test_primary_block_opcodes_resolve_to_distinct_loop_callback_chance_and_else_handlers(self):
        specs = {spec.opcode: spec for spec in command_table(self.pe.data)}
        for opcode, name, arity, target in [
            (0x55, "startBlockLoop1", 1, 0x482B5B),
            (0x56, "startBlockCallback2", 2, 0x482BDF),
            (0x57, "startBlockChance1", 1, 0x482B91),
            (0x59, "startBlockElse0", 0, 0x482C5C),
        ]:
            with self.subTest(opcode=hex(opcode)):
                spec = specs[0x40000000 + opcode]
                self.assertEqual((spec.name, spec.argument_count), (name, arity))
                index = self.read(0x485450 + opcode, 1)[0]
                self.assertEqual(self.uint(0x485360 + index * 4), 0x482B45)
                self.assertEqual(self.uint(0x4854C4 + (opcode - 0x55) * 4), target)
        self.assertEqual(specs[0x40000011].name, "endBlock0")
        self.assertEqual(specs[0x40000012].name, "endBlockAlign0")

    def test_primary_chance_evaluates_its_threshold_before_an_unconditional_shifted_raw_draw(self):
        self.assert_call(0x482BAE, 0x48D6C0)
        self.assertEqual(self.read(0x482BC0, 26), bytes.fromhex(
            "ff 15 a8 73 5a 00 c1 f8 02 99 b9 64 00 00 00 f7 f9 "
            "33 c0 3b d7 0f 9c c0 8b f8"))

    def test_primary_else_inverts_the_sprite_previous_result_at_the_current_depth(self):
        self.assertEqual(self.read(0x482C5C, 31), bytes.fromhex(
            "8b 86 c0 2f 00 00 33 c9 8b 94 86 ec 2f 00 00 "
            "8d 84 86 ec 2f 00 00 85 d2 0f 94 c1 8b f9 89 38"))

    def test_primary_blocks_skip_only_zero_and_store_counter_and_resume_cursor_in_actor_state(self):
        self.assert_call(0x482B77, 0x48D6C0)
        self.assertEqual(self.read(0x482D72, 17), bytes.fromhex(
            "8b 96 c0 2f 00 00 85 ff 89 bc 96 ec 2f 00 00 75 13"))
        self.assert_call(0x482D8C, 0x481D30)
        self.assertEqual(self.read(0x482D96, 47), bytes.fromhex(
            "8b 8e c0 2f 00 00 41 8b c1 89 8e c0 2f 00 00 89 bc 86 98 2f 00 00 "
            "8b 8e 18 34 00 00 8b 96 c0 2f 00 00 8b 81 98 00 00 00 89 84 96 c4 2f 00 00"))
        self.assertEqual(self.read(0x482DCB, 9), bytes.fromhex("83 f8 0a 0f 8c 5b f9 ff ff"))
        self.assert_call(0x482DD9, 0x4098F0)

    def test_primary_block_end_decrements_signed_counts_except_999_and_rewinds_before_dispatch(self):
        self.assertEqual(self.read(0x4838B1, 8), bytes.fromhex("85 c0 0f 84 76 ee ff ff"))
        self.assertEqual(self.read(0x4838B9, 23), bytes.fromhex(
            "8b 8c 86 98 2f 00 00 81 f9 e7 03 00 00 74 08 49 89 8c 86 98 2f 00 00"))
        self.assertEqual(self.read(0x4838D6, 36), bytes.fromhex(
            "8b 8c 86 98 2f 00 00 85 c9 7e 31 8b 8e 18 34 00 00 "
            "8b 94 86 c4 2f 00 00 81 fb 12 00 00 40 89 91 98 00 00 00"))
        self.assertEqual(self.read(0x483912, 7), bytes.fromhex("48 89 86 c0 2f 00 00"))
        self.assert_call(0x483904, 0x47E790)

    def test_primary_skip_block_matches_nested_markers_and_samples_standalone_random_tokens(self):
        self.assertEqual(self.read(0x481D44, 26), bytes.fromhex(
            "8b 04 88 3d 2f 00 00 40 75 09 8b ce e8 6b b9 00 00 eb 07 41 89 8e 98 00 00 00"))
        self.assert_call(0x481D50, 0x48D6C0)
        self.assertEqual(self.read(0x481D5E, 57), bytes.fromhex(
            "3d 11 00 00 40 74 07 3d 12 00 00 40 75 07 8b cf 4f 85 c9 74 53 "
            "3d 55 00 00 40 74 1c 3d 57 00 00 40 74 15 3d 56 00 00 40 74 0e "
            "3d 59 00 00 40 74 07 3d 58 00 00 40 75 01 47"))

    def test_primary_skip_block_skips_command_operands_without_sampling_their_random_ranges(self):
        self.assertEqual(self.read(0x481D97, 27), bytes.fromhex(
            "3d 00 00 00 40 7c 14 8d 14 40 8b ce c1 e2 04 8b 82 e0 1a 64 00 50 e8 ce b8 00 00"))
        self.assert_call(0x481DAD, 0x48D680)
        self.assertEqual(self.read(0x48D692, 36), bytes.fromhex(
            "8b 81 98 00 00 00 8b 3c 82 40 81 ff 2f 00 00 40 89 81 98 00 00 00 "
            "75 09 83 c0 02 89 81 98 00 00 00 4e 75 dc"))

    def test_full_and_light_script_paths_update_existing_eye_outputs(self):
        self.assert_virtual_call(0x485167, 0, 0x124)
        self.assert_virtual_call(0x48261A, 2, 0x124)
        self.assert_call(0x48263D, 0x454B50)
        for read_at, call_at, write_at, output in [
            (0x485C6A, 0x485C82, 0x485C8D, 0x322C),
            (0x485C93, 0x485CAB, 0x485CB6, 0x3228),
        ]:
            with self.subTest(output=hex(output)):
                self.assertEqual(self.read(read_at, 6), bytes([0x8B, 0x86]) + struct.pack("<I", output))
                self.assert_call(call_at, 0x46A4A0)
                self.assertEqual(self.read(write_at, 6), bytes([0x89, 0x86]) + struct.pack("<I", output))

    def test_screen_targets_use_projected_neck_and_only_set_aim_targets(self):
        self.assertEqual(self.uint(0x5B7E28 + 0xC4), 0x480CB0)
        self.assertEqual(self.uint(0x5B7E28 + 0xC8), 0x480BA0)
        for key_at, call_at in [(0x480BF2, 0x480C0A), (0x480D48, 0x480D60)]:
            with self.subTest(call=hex(call_at)):
                self.assertEqual(self.read(key_at, 6), bytes([0x8B, 0x82]) + struct.pack("<I", 0x87C))
                self.assert_call(call_at, 0x455140)
        self.assert_call(0x455147, 0x4564B0)
        for at in (0x455162, 0x455181):
            self.assertEqual(self.read(at, 2)[0], 0x2B)
        for at in (0x45516A, 0x455186):
            self.assertEqual(self.read(at, 2)[0], 0x03)
        for at in (0x480BB6, 0x480C71, 0x480C99, 0x480CDA, 0x480CE6,
                   0x480CF2, 0x480CFE, 0x480DD7, 0x480DFF, 0x480F95, 0x480FA1):
            self.assert_call(at, 0x469BE0)
        self.assertEqual(self.read(0x480C9E, 10),
                         bytes([0xC7, 0x86]) + struct.pack("<II", 0x3240, 1))

    def test_script_look_reset_restores_divisor_modes_and_iris_targets_not_head_dynamics(self):
        self.assertEqual(self.read(0x47E7D0, 46), bytes.fromhex(
            "8b 81 40 30 00 00 8b 11 89 81 3c 30 00 00 33 c0 50 "
            "c7 81 40 32 00 00 01 00 00 00 89 81 30 32 00 00 "
            "88 81 34 30 00 00 ff 92 c8 00 00 00 c3"))
        for vtable in (0x5B88C0, 0x5B92D8):
            self.assertEqual(self.uint(vtable + 0xC4), 0x480CB0)
            self.assertEqual(self.uint(vtable + 0xC8), 0x480BA0)
        self.assert_call(0x480BB6, 0x469BE0)
        self.assert_call(0x480C99, 0x469BE0)
        self.assertEqual(self.read(0x469BE7, 15), bytes.fromhex(
            "8b 06 89 4e 10 83 f8 01 c7 46 08 02 00 00 00"))

    def test_script_random_look_uses_shell_rectangle_two_draws_and_clears_tracking_before_target(self):
        for opcode, target in ((0x19, 0x484035), (0x1D, 0x4841E5), (0x1E, 0x484257)):
            index = self.read(0x485450 + opcode, 1)[0]
            self.assertEqual(self.uint(0x485360 + index * 4), target)
        self.assert_call(0x484037, 0x47E7D0)
        for address in (0x48403C, 0x484080):
            self.assertEqual(self.read(address, 11), bytes.fromhex("ff 15 a8 73 5a 00 8b f8 c1 ff 02"))
        self.assertEqual(self.read(0x484066, 26), bytes.fromhex(
            "8b 6d 08 8b c8 8b 03 2b e8 8b c7 99 f7 fd "
            "8b 81 ac 02 00 00 03 c2 89 44 24 3c"))
        self.assertEqual(self.read(0x4840AA, 33), bytes.fromhex(
            "8b 5b 0c 8b c8 8b 45 04 2b d8 8b c7 99 f7 fb 8b 81 b0 02 00 00 "
            "8b 8e 84 33 00 00 03 c2 89 44 24 40"))
        self.assertEqual(self.read(0x4840F1, 7), bytes.fromhex("c7 40 0c 00 00 00 00"))
        self.assertEqual(self.read(0x4840F8, 17), bytes.fromhex(
            "8b 06 8d 4c 24 3c 6a 00 51 8b ce ff 90 c4 00 00 00"))

    def test_script_user_and_forward_look_set_distinct_modes_and_clear_tracking_without_roll_reset(self):
        self.assertEqual(self.read(0x4841E5, 46), bytes.fromhex(
            "8b ce c6 44 24 11 01 e8 df a5 ff ff 8b 96 f8 31 00 00 "
            "8d 8e 08 04 00 00 f7 da 52 e8 db 59 fe ff 33 ff "
            "8d 8e c0 04 00 00 57 e8 cd 59 fe ff"))
        self.assertEqual(self.read(0x48423F, 3), bytes.fromhex("89 78 0c"))
        self.assertEqual(self.read(0x484242, 21), bytes.fromhex(
            "c7 86 40 32 00 00 02 00 00 00 89 be 30 32 00 00 e9 d8 e4 ff ff"))
        self.assertEqual(self.read(0x484257, 21), bytes.fromhex(
            "8b ce e8 72 a5 ff ff 8b 06 6a 00 6a 00 8b ce ff 90 c4 00 00 00"))
        self.assertEqual(self.read(0x48429C, 7), bytes.fromhex("c7 40 0c 00 00 00 00"))
        for address in (0x480CDA, 0x480CE6, 0x480CF2, 0x480CFE):
            self.assert_call(address, 0x469BE0)

    def test_user_look_glue_flag_lasts_one_script_call_and_retargets_after_easing_and_correction(self):
        self.assertEqual(self.read(0x4826EF, 5), bytes.fromhex("c6 44 24 11 00"))
        self.assert_virtual_call(0x485167, 0, 0x124)
        self.assertEqual(self.read(0x4851CB, 10), bytes.fromhex("83 f8 06 7f 05 83 f8 fa 7d 33"))
        self.assert_call(0x4851DE, 0x490760)
        self.assertEqual(self.read(0x4851E9, 31), bytes.fromhex(
            "8a 44 24 15 83 c4 04 84 c0 74 14 8b 86 f8 31 00 00 "
            "8d 8e 08 04 00 00 f7 d8 50 e8 d8 49 fe ff"))
        self.assert_call(0x485216, 0x454C80)

    def test_iris_conversion_uses_negative_ten_and_explicit_reverse_flag(self):
        self.assertEqual(struct.unpack("<f", self.read(0x5AA910, 4))[0], -1.0)
        for at in (0x480C26, 0x480D7A):
            self.assertEqual(self.read(at, 6), bytes([0x8A, 0x86]) + struct.pack("<I", 0x3048))
        for at in (0x480C59, 0x480C81, 0x480DBF, 0x480DE7):
            with self.subTest(multiply=hex(at)):
                self.assertEqual(self.read(at, 5), bytes([0xB8]) + struct.pack("<I", 0x99999999))
                self.assertEqual(self.read(at + 5, 5), bytes([0xF7, 0xE9, 0xC1, 0xFA, 2]))
        for at in (0x480C52, 0x480C7A, 0x480DB8, 0x480DE0, 0x480E58, 0x480E93, 0x480EA0):
            self.assert_call(at, 0x594300)
        self.assertEqual(self.read(0x594300, 6), bytes([0xFF, 0x25]) + struct.pack("<I", 0x5A73B0))

    def test_head_target_distance_and_seam_thresholds(self):
        self.assertEqual(self.read(0x480E42, 2), bytes([0xD9, 0xF3]))  # fpatan
        self.assertEqual(self.read(0x480E56, 2), bytes([0xD9, 0xFA]))  # fsqrt
        self.assertEqual(self.read(0x480E5E, 6), bytes([0xF7, 0xBE]) + struct.pack("<I", 0x303C))
        self.assertEqual(self.read(0x480E64, 5), bytes([0x8D, 0x04, 0x40, 0xD1, 0xE0]))
        self.assertEqual(self.read(0x480E69, 3), bytes([0x83, 0xF8, 64]))
        self.assertEqual(self.read(0x480E7C, 3), bytes([0x83, 0xF8, 192]))
        self.assertEqual(self.read(0x480E8F, 2), bytes([0xD9, 0xFF]))  # fcos
        self.assertEqual(self.read(0x480E9A, 2), bytes([0xD9, 0xFE]))  # fsin
        self.assertEqual(self.read(0x480EF9, 3), bytes([0x83, 0xF8, 64]))
        self.assertEqual(self.uint(0x480F3B + 2), 130)
        self.assertEqual(self.uint(0x480F5F + 2), (-130) & 0xFFFFFFFF)
        self.assertEqual(self.read(0x480F56, 3), bytes([0x83, 0xF8, 192]))
        self.assertEqual(self.read(0x480F7E, 3), bytes([0x83, 0xF8, 64]))
        self.assert_call(0x480F86, 0x490760)

    def test_pet_initialization_overrides_generic_head_yaw_and_pitch_rates(self):
        for at in (0x4D0DB3, 0x4D0DC9):
            with self.subTest(setup=hex(at)):
                self.assertEqual(self.read(at, 11),
                                 bytes([0x6A, 0, 0x6A, 90, 0x6A, 2, 0x68]) + struct.pack("<I", 2000))
        self.assertEqual(self.read(0x4D0DBE, 6), bytes([0x8D, 0x8E]) + struct.pack("<I", 0x408))
        self.assertEqual(self.read(0x4D0DD4, 6), bytes([0x8D, 0x8E]) + struct.pack("<I", 0x4C0))
        self.assert_call(0x4D0DC4, 0x469C10)
        self.assert_call(0x4D0DDA, 0x469C10)

    def test_tracked_refresh_uses_hold_point_and_preserves_absent_or_eyes_only_gates(self):
        self.assertEqual(self.read(0x484C8D, 6), bytes([0x8B, 0x8E]) + struct.pack("<I", 0x3384))
        self.assertEqual(self.read(0x484C95, 2), bytes([0x74, 0x484CFA - 0x484C97]))
        self.assert_virtual_call(0x484C9E, 2, 0x34)
        self.assertEqual(self.read(0x484CA1, 6), bytes([0x8A, 0x86]) + struct.pack("<I", 0x3034))
        self.assertEqual(self.read(0x484CA9, 2), bytes([0x74, 0x484CBC - 0x484CAB]))
        self.assert_virtual_call(0x484CB4, 2, 0xC8)
        self.assertEqual(self.read(0x484CBA, 2), bytes([0xEB, 0x484CFA - 0x484CBC]))
        self.assert_virtual_call(0x484CC9, 2, 0x58)
        self.assertEqual(self.read(0x484CD0, 5), bytes([0xBF]) + struct.pack("<I", 1))
        self.assert_virtual_call(0x484CE0, 2, 0x54)
        self.assertEqual(self.read(0x484CE7, 3), bytes([0x83, 0xCF, 0xFF]))
        self.assert_virtual_call(0x484CF4, 0, 0xC4)
        self.assertEqual(self.read(0x4819DE, 6), bytes([0x8D, 0x8E]) + struct.pack("<I", 0x3378))
        self.assertEqual(self.read(0x481A32, 6), bytes([0x88, 0x9E]) + struct.pack("<I", 0x3034))

    def test_pet_depth_relations_compare_draw_bottoms_strictly(self):
        for slot, target in [(0x34, 0x48D490), (0x54, 0x420C30), (0x58, 0x420C60)]:
            self.assertEqual(self.uint(0x5B7E28 + slot), target)
        for start, condition in [(0x420C30, 0x9F), (0x420C60, 0x9C)]:
            with self.subTest(getter=hex(start)):
                self.assert_virtual_call(start + 0x0A, 0, 0x28)
                self.assert_virtual_call(start + 0x13, 2, 0x28)
                self.assertEqual(self.read(start + 0x16, 6), bytes([0x8B, 0x40, 0x0C, 0x8B, 0x57, 0x0C]))
                self.assertEqual(self.read(start + 0x1E, 5), bytes([0x3B, 0xC2, 0x0F, condition, 0xC1]))

    def test_tracked_conversion_reads_actual_rectangle_live_yaw_limits_and_actor_tracking_context(self):
        self.assert_virtual_call(0x480BC5, 0, 0x28)
        self.assert_virtual_call(0x480D1B, 2, 0x28)
        self.assertEqual(self.read(0x480CBB, 12), bytes.fromhex(
            "8b 86 1c 04 00 00 8b 8e 20 04 00 00"))
        self.assertEqual((0x41C - 0x408, 0x420 - 0x408), (0x14, 0x18))
        self.assertEqual(self.read(0x480E5E, 6), bytes.fromhex("f7 be 3c 30 00 00"))
        self.assertEqual(self.read(0x480EA7, 6), bytes.fromhex("8b 86 44 30 00 00"))
        self.assertEqual(self.read(0x480F29, 6), bytes.fromhex("8b 86 44 30 00 00"))
        self.assertEqual(self.read(0x480ED9, 6), bytes.fromhex("2b be dc 32 00 00"))

    def test_snapshot_restores_the_tracked_reference_through_its_reference_wrapper(self):
        self.assertEqual(self.read(0x47C819, 18), bytes.fromhex(
            "8b bd 84 33 00 00 8b 83 84 33 00 00 8d b3 78 33 00 00"))
        self.assertEqual(self.read(0x47C83B, 5), bytes.fromhex("85 ff 89 7e 0c"))
        self.assertEqual(0x3378 + 0xC, 0x3384)
        self.assert_virtual_call(0x47C857, 2, 4)

    def test_target_refresh_precedes_swing_overlays_easing_and_alignment_cache_write(self):
        self.assert_virtual_call(0x484CF4, 0, 0xC4)
        self.assert_virtual_call(0x484D08, 2, 0x128)
        self.assertEqual(self.read(0x484D0E, 6), bytes([0x8B, 0x86]) + struct.pack("<I", 0x2D54))
        self.assertEqual(self.read(0x484D1C, 2), bytes([0x0F, 0x8E]))
        displacement = struct.unpack("<i", self.read(0x484D1E, 4))[0]
        self.assertEqual(0x484D22 + displacement, 0x485163)
        self.assertEqual(self.read(0x484D22, 6), bytes([0x8D, 0xBE]) + struct.pack("<I", 0x341C))
        self.assertEqual(self.read(0x48513E, 2), bytes([0x7E, 0x485163 - 0x485140]))
        self.assert_virtual_call(0x485167, 0, 0x124)
        self.assert_call(0x485186, 0x452750)
        self.assertEqual(self.read(0x48518B, 5), bytes([0x2B, 0xF8, 0x83, 0xC7, 64]))
        self.assert_call(0x485191, 0x490760)
        self.assertEqual(self.read(0x48519F, 6), bytes([0x89, 0x86]) + struct.pack("<I", 0x32DC))
        self.assert_call(0x485230, 0x454B50)

    def test_swing_virtual_method_gates_target_then_samples_its_hold_point_and_actual_actor_height(self):
        for table in (0x5B7E28, 0x5B88C0, 0x5B92D8):
            self.assertEqual(self.uint(table + 0x128), 0x4824F0)
        self.assertEqual(self.read(0x4824F6, 14), bytes.fromhex(
            "8b 8e 64 33 00 00 85 c9 0f 84 ad 00 00 00"))
        self.assert_virtual_call(0x48250B, 0, 0x34)
        self.assertEqual(self.read(0x48250E, 10), bytes.fromhex("8a 86 3a 2d 00 00 84 c0 74 30"))
        self.assert_virtual_call(0x48251C, 0, 0x28)
        self.assertEqual(self.read(0x48251F, 41), bytes.fromhex(
            "8b c8 8b 41 0c 8b 51 04 2b c2 8d 8e 3c 2d 00 00 99 2b c2 "
            "8b 11 d1 f8 89 44 24 04 3b d0 8b c1 7f 04 8d 44 24 04 8b 10 89 11"))

    def test_swing_configures_pitch_from_negative_x_and_roll_from_signed_divided_negative_y(self):
        self.assertEqual(self.read(0x482548, 41), bytes.fromhex(
            "8b 86 44 2d 00 00 8b 8e 40 2d 00 00 8b 96 3c 2d 00 00 "
            "50 8a 86 38 2d 00 00 51 8b 4c 24 10 52 f7 d9 50 51 8d 8e 98 02 00 00"))
        self.assert_call(0x482571, 0x469DA0)
        self.assertEqual(self.read(0x48258F, 29), bytes.fromhex(
            "50 8b 44 24 14 51 8b 8e 80 30 00 00 52 99 f7 b9 1c 9a 00 00 "
            "8d 8e 50 03 00 00 f7 d8 50"))
        self.assert_call(0x4825AC, 0x469DA0)
        self.assertEqual((0x298 - 0x1E0) // 0xB8, 1)
        self.assertEqual((0x350 - 0x1E0) // 0xB8, 2)

    def test_swing_setter_saves_old_target_and_resets_double_velocity_only_on_mode_change(self):
        self.assertEqual(self.read(0x469DB9, 18), bytes.fromhex(
            "89 81 9c 00 00 00 0f 95 c2 83 c2 06 89 79 10 89 51 08"))
        self.assertEqual(self.uint(0x5AA398), 5)
        self.assertEqual(struct.unpack("<d", self.read(0x5AA3A0, 8))[0], .001)
        self.assertEqual(self.read(0x469E01, 8), bytes.fromhex("3b f2 89 a9 b0 00 00 00"))
        self.assertEqual(self.read(0x469E12, 28), bytes.fromhex(
            "74 1a c7 81 a0 00 00 00 00 00 00 00 89 b9 9c 00 00 00 "
            "c7 81 a4 00 00 00 00 00 00 00"))

    def test_swing_modes_share_a_handler_whose_displacement_branch_uses_target_delta_not_mode_flag(self):
        self.assertEqual(self.uint(0x46A6C4 + 6 * 4), 0x46A689)
        self.assertEqual(self.uint(0x46A6C4 + 7 * 4), 0x46A692)
        self.assertEqual(self.read(0x46A689, 18), bytes.fromhex(
            "8b 54 24 0c 6a 00 52 eb 07 8b 44 24 0c 6a 01 50 8b ce"))
        self.assert_call(0x46A69B, 0x46A370)
        self.assertEqual(self.read(0x46A37C, 59), bytes.fromhex(
            "8b 46 10 8b 8e 9c 00 00 00 2b c1 dd 54 24 08 dc 3d a8 a3 5a 00 "
            "89 44 24 04 db 44 24 14 dc 0d 50 56 66 00 74 16 d9 c0 d9 fe "
            "dc 4c 24 08 da 44 24 04 d9 c9 d9 ff dc 4c 24 08 d9 f3"))

    def test_swing_uses_gravity_over_length_and_damped_angular_velocity_with_half_acceleration_position(self):
        self.assertEqual(struct.unpack("<d", self.read(0x5AA3A8, 8))[0], 10)
        self.assertEqual(struct.unpack("<d", self.read(0x5A9570, 8))[0], .5)
        self.assertEqual(self.read(0x46A3B7, 72), bytes.fromhex(
            "d9 c0 d9 fe d8 ca d9 e0 dd 86 b0 00 00 00 dc 8e a0 00 00 00 de e9 "
            "dd 54 24 08 dc 0d 70 95 5a 00 dc 86 a0 00 00 00 d8 c1 dd da dd d8 "
            "dd 44 24 08 dc 86 a0 00 00 00 dd 9e a0 00 00 00 dc 0d 40 56 66 00 "
            "dc 15 78 95 5a 00"))
        self.assertEqual(self.read(0x46A790, 19), bytes.fromhex(
            "dd 05 78 76 5a 00 dc 35 88 a3 5a 00 dd 1d 40 56 66 00 c3"))
        self.assertEqual(self.read(0x46A7B0, 19), bytes.fromhex(
            "dd 05 88 a3 5a 00 dc 0d 80 76 5a 00 dd 1d 50 56 66 00 c3"))
        self.assertEqual(struct.unpack("<d", self.read(0x5A7678, 8))[0], 256)
        self.assertEqual(struct.unpack("<d", self.read(0x5A7680, 8))[0], 1 / 256)
        self.assertEqual(struct.unpack("<d", self.read(0x5AA388, 8))[0], 6.283185307179586)

    def test_swing_snapshot_restores_target_reference_and_bulk_copies_length_flags_and_controller_history(self):
        self.assertEqual(self.read(0x47C797, 18), bytes.fromhex(
            "8b bd 64 33 00 00 8b 83 64 33 00 00 8d b3 58 33 00 00"))
        self.assertEqual(self.read(0x47C7B9, 5), bytes.fromhex("85 ff 89 7e 0c"))
        self.assert_virtual_call(0x47C7D5, 2, 4)
        self.assertEqual(self.read(0x47C5F0, 19), bytes.fromhex(
            "b9 a9 0b 00 00 8d b5 cc 01 00 00 8d bb cc 01 00 00 f3 a5"))
        for field in (0x2D38, 0x2D39, 0x2D3A, 0x2D3C, 0x2D40, 0x2D44, 0x298 + 0xA0, 0x350 + 0xA0):
            self.assertTrue(0x1CC <= field < 0x3070)

    def test_actor_geometry_rotates_scaled_ints_before_final_short_storage(self):
        self.assertEqual(self.read(0x456BAF, 21), bytes.fromhex(
            "8b 53 4c 8b 43 44 8b 4b 48 52 8b 53 40 50 51 8d 44 24 38 52 50"))
        self.assert_call(0x456BC4, 0x456070)
        self.assertEqual(self.read(0x456C17, 27), bytes.fromhex(
            "66 8b 54 24 2c 41 66 89 10 66 8b 54 24 30 66 89 50 02 "
            "66 8b 54 24 34 66 89 50 04"))

    def test_coordinate_factors_add_signed_axis_offsets_before_multiply_and_shift(self):
        self.assertEqual(self.read(0x456A8F, 26), bytes.fromhex(
            "8b 43 14 8b 4b 08 03 c8 89 4c 24 38 8b 4b 0c 03 c8 "
            "89 4c 24 3c 8b 4b 10 03 c8"))
        for address, expected in (
            (0x456B40, "0f bf 0c 06 0f af 4c 24 38 c1 f9 08"),
            (0x456B56, "0f bf 44 16 02 0f af 44 24 3c c1 f8 08"),
            (0x456B71, "0f bf 54 0e 04 0f af 54 24 40 c1 fa 08"),
        ):
            code = bytes.fromhex(expected)
            self.assertEqual(self.read(address, len(code)), code)

    def test_auxiliary_coordinate_rotation_gate_and_call_precede_primary_rotation(self):
        self.assertEqual(self.read(0x456AA9, 54), bytes.fromhex(
            "8b 83 a4 00 00 00 85 c0 89 4c 24 40 75 23 "
            "8b 83 a8 00 00 00 85 c0 75 19 8b 83 ac 00 00 00 85 c0 75 0f "
            "8b 83 b0 00 00 00 c6 44 24 60 01 85 c0 74 05 c6 44 24 60 00"))
        self.assertEqual(self.read(0x456B86, 33), bytes.fromhex(
            "8b 83 b0 00 00 00 8b 8b a8 00 00 00 8b 93 ac 00 00 00 "
            "50 8b 83 a4 00 00 00 51 52 8d 4c 24 38 50 51"))
        self.assert_call(0x456BA7, 0x456070)
        self.assert_call(0x456BC4, 0x456070)

    def test_actor_surface_basis_and_paint_share_the_geometry_rotation_order(self):
        self.assertEqual(self.read(0x456489, 17), bytes.fromhex(
            "8b 4b 4c 8b 53 44 8b 43 48 51 8b 4b 40 52 50 51 57"))
        self.assert_call(0x456484, 0x456170)
        self.assert_call(0x45649A, 0x456070)
        self.assertEqual(self.read(0x458E00, 33), bytes.fromhex(
            "8b 44 24 08 8b 48 0c 8b 50 04 51 8b 48 08 52 8b 10 "
            "8b 44 24 0c 51 52 50 e8 53 d2 ff ff 83 c4 14 c3"))
        self.assert_call(0x458C6B, 0x456170)
        self.assert_call(0x458C7D, 0x458E00)
        for address in (0x4587E7, 0x4587F6, 0x458805, 0x459E33, 0x459E5A, 0x459ECD, 0x459EF4):
            self.assert_call(address, 0x456420)
        for address in (0x459E6E, 0x459F0B):
            self.assert_call(address, 0x45B3C0)

    def test_actor_axis_stages_keep_roll_and_final_tilt_separate(self):
        self.assertEqual(self.read(0x456070, 14), bytes.fromhex(
            "8b 4c 24 08 8b 44 24 04 53 55 56 57 85 c9"))
        self.assertEqual(self.read(0x4560B2, 8), bytes.fromhex("8b 4c 24 1c 85 c9 74 32"))
        self.assertEqual(self.read(0x4560EC, 8), bytes.fromhex("8b 54 24 20 85 d2 74 34"))
        self.assertEqual(self.read(0x456128, 8), bytes.fromhex("8b 54 24 24 85 d2 74 34"))

    def test_actor_tilt_initializes_minus_seven_and_forced_tilt_skips_recalculation(self):
        self.assertEqual(self.read(0x453AFB, 17), bytes.fromhex(
            "b8 f9 ff ff ff 89 9e 30 7b 00 00 89 86 18 9a 00 00"))
        self.assertEqual(self.read(0x456A72, 29), bytes.fromhex(
            "8a 43 50 84 c0 75 16 8b 54 24 18 8b 4b 40 8d 42 0e "
            "50 51 8b cd e8 14 f8 ff ff 89 43 4c"))
        self.assert_call(0x456A87, 0x4562A0)

    def test_actor_tilt_zero_base_skips_reference_and_rotates_forward_vector_from_second_key(self):
        self.assertEqual(self.read(0x4562A4, 14), bytes.fromhex(
            "8b b9 18 9a 00 00 85 ff 0f 84 65 01 00 00"))
        self.assertEqual(self.read(0x4562BD, 16), bytes.fromhex(
            "8b 88 78 08 00 00 85 c9 0f 8c f5 00 00 00 8b c1"))
        self.assertEqual(self.read(0x4562D1, 58), bytes.fromhex(
            "c7 44 24 08 00 00 00 00 c7 44 24 0c 00 00 00 00 8d 04 80 "
            "c7 44 24 10 64 00 00 00 6a 00 0f be 54 41 06 8d 04 41 52 "
            "0f be 48 08 0f be 50 07 51 8d 44 24 14 52 50 e8 65 fd ff ff"))
        self.assert_call(0x456306, 0x456070)
        self.assertEqual(struct.unpack("<d", self.read(0x5A9490, 8))[0], 6.283185307179586)
        self.assertEqual(self.read(0x453E3B, 11), bytes.fromhex("a3 a0 31 66 00 89 0d a4 31 66 00"))

    def test_actor_tilt_normalizes_heading_then_subtracts_truncated_tenth_of_side_angle_distance(self):
        self.assert_call(0x4563C1, 0x490760)
        self.assertEqual(self.read(0x4563C0, 58), bytes.fromhex(
            "56 e8 9a a3 03 00 83 c4 04 8b c8 85 c9 5e 7e 2a b8 40 00 00 00 "
            "2b c1 99 8b c8 b8 99 99 99 99 33 ca 2b ca f7 e9 c1 fa 02 "
            "8b ca c1 e9 1f 03 d1 03 fa 8b c7 5f 83 c4 0c c2 08 00"))
        self.assertEqual(self.read(0x4563FA, 37), bytes.fromhex(
            "8d 41 40 99 8b c8 b8 99 99 99 99 33 ca 2b ca f7 e9 c1 fa 02 "
            "8b c2 c1 e8 1f 03 d0 03 fa 8b c7 5f 83 c4 0c c2 08"))

    def test_secondary_slot_loop_copies_all_flags_before_the_fudger_virtual_call(self):
        self.assertEqual(self.read(0x485122, 26), bytes.fromhex(
            "8b 86 54 2d 00 00 43 83 c7 04 3b d8 89 5c 24 18 "
            "89 7c 24 34 0f 8c f0 fb ff ff"))
        self.assertEqual(self.read(0x48513C, 39), bytes.fromhex(
            "85 c0 7e 23 b9 6c cd ff ff 8d 86 94 32 00 00 2b ce "
            "8a 90 24 fb ff ff 88 10 8b be 54 2d 00 00 40 8d 14 01 3b d7 7c ea"))
        self.assertEqual(0x3294 - 0x31B8, 0xDC)
        self.assert_virtual_call(0x485167, 0, 0x124)

    def test_look_geometry_uses_primary_ball_state_and_cartesian_cache_key(self):
        self.assertEqual(self.read(0x480BFE, 6), bytes([0x8D, 0x86]) + struct.pack("<I", 0x31B8))
        self.assert_call(0x480C0A, 0x455140)
        self.assert_call(0x455147, 0x4564B0)
        self.assertEqual(self.read(0x456510, 5), bytes([0xB9]) + struct.pack("<I", 0x39))
        self.assertEqual(self.read(0x456519, 2), bytes([0xF3, 0xA7]))
        self.assertEqual(self.read(0x456525, 5), bytes([0xB9]) + struct.pack("<I", 4))
        self.assertEqual(self.read(0x4565C6, 6), bytes([0x8D, 0xBB]) + struct.pack("<I", 0xB4))
        self.assertEqual(self.read(0x4565D2, 3), bytes([0x8B, 0x4F, 0x14]))
        self.assertEqual(self.read(0x4565FC, 7), bytes([0x8A, 0x84, 0x1E]) + struct.pack("<I", 0xDC))
        self.assert_call(0x456612, 0x455920)
        self.assertEqual(self.read(0x45661F, 3), bytes([0x83, 0xFE, 5]))

    def test_native_frame_origin_includes_radii_margin_and_short_storage(self):
        self.assertEqual(self.read(0x4564D5, 5), bytes([0xB8]) + struct.pack("<I", 9999))
        self.assert_call(0x456C67, 0x457010)
        # Radius zero still reaches subtraction/comparison; it is not a visibility gate.
        self.assertEqual(self.read(0x456CE6, 16),
                         bytes.fromhex("0f bf 10 03 4c 24 24 0f bf 01 2b c2 3b c6 7d 04"))
        self.assertEqual(self.read(0x456D13, 2), bytes([0x2B, 0xC2]))
        self.assertEqual(self.read(0x456D93, 6), bytes([0x83, 0xE9, 5, 0x83, 0xEA, 5]))
        self.assertEqual(self.read(0x456DFB, 3), bytes([0x66, 0x89, 0x0F]))
        self.assertEqual(self.read(0x456E03, 4), bytes([0x66, 0x89, 0x4F, 2]))
        self.assertEqual(self.read(0x45515F, 3), bytes([0x0F, 0xBF, 0x10]))
        self.assertEqual(self.read(0x45517D, 4), bytes([0x0F, 0xBF, 0x78, 2]))

    def test_normal_rectangle_movement_delegates_nonnegative_glue_after_state_equality(self):
        self.assertEqual(self.read(0x454B61, 5), bytes.fromhex("b9 39 00 00 00"))
        self.assertEqual(self.read(0x454B70, 8), bytes.fromhex("f3 a7 0f 84 f4 00 00 00"))
        self.assertEqual(self.read(0x454B78, 10), bytes.fromhex("8b 8b a0 00 00 00 85 c9 7c 19"))
        self.assert_call(0x454B8C, 0x454C80)
        self.assert_call(0x454B9E, 0x4564B0)

    def test_glued_rectangle_queries_previous_then_current_twice_saving_first_current_bounds(self):
        self.assertEqual(self.read(0x454C91, 5), bytes.fromhex("b9 39 00 00 00"))
        self.assertEqual(self.read(0x454CA0, 8), bytes.fromhex("f3 a7 0f 84 39 01 00 00"))
        self.assertEqual(self.read(0x454CAC, 1), bytes.fromhex("52"))
        for address in (0x454CBC, 0x454D00, 0x454D32):
            self.assert_call(address, 0x4564B0)
        self.assertEqual(self.read(0x454CCF, 1), bytes.fromhex("53"))
        self.assertEqual(self.read(0x454D05, 18), bytes.fromhex(
            "8b 8b 04 01 00 00 8b 93 0c 01 00 00 8b 83 08 01 00 00"))
        self.assertEqual(self.read(0x454D1B, 7), bytes.fromhex("8b 8b 10 01 00 00 53"))
        self.assertEqual(self.read(0x454D2A, 8), bytes.fromhex("89 54 24 2c 89 44 24 28"))

    def test_glued_rectangle_uses_signed_short_points_origins_and_saved_dimensions(self):
        self.assertEqual(self.read(0x454CC5, 6), bytes.fromhex("8b 90 44 05 00 00"))
        self.assertEqual(self.read(0x454CD0, 10), bytes.fromhex("8d 6c ad 00 d1 e5 0f bf 34 2a"))
        self.assertEqual(self.read(0x454CDD, 11), bytes.fromhex(
            "0f bf 10 0f bf 49 02 0f bf 40 02"))
        self.assertEqual(self.read(0x454CE8, 20), bytes.fromhex(
            "2b f2 8b 54 24 24 03 f2 8b 54 24 28 2b c8 03 ca 89 4c 24 20"))
        self.assertEqual(self.read(0x454D44, 14), bytes.fromhex(
            "0f bf 10 89 4c 24 38 0f bf 09 0f bf 40 02"))
        self.assertEqual(self.read(0x454D7E, 21), bytes.fromhex(
            "8b 74 24 20 2b ce 8b 74 24 28 89 57 04 03 ce 8b 74 24 2c 2b d0"))
        self.assertEqual(self.read(0x454D97, 8), bytes.fromhex("03 d6 89 4f 08 89 57 0c"))

    def test_glued_depth_adjustment_uses_either_tail_flag_and_previous_minus_current_z(self):
        self.assertEqual(self.read(0x454CCB, 4), bytes.fromhex("89 44 24 14"))
        self.assertEqual(self.read(0x454D9F, 20), bytes.fromhex(
            "8a 88 e8 00 00 00 84 c9 75 0a 8a 83 e8 00 00 00 84 c0 74 2e"))
        self.assertEqual(self.read(0x454DBD, 4), bytes.fromhex("8b 4c 24 14"))
        self.assertEqual(self.read(0x454DC1, 5), bytes.fromhex("0f bf 44 2a 04"))
        self.assertEqual(self.read(0x454DCC, 21), bytes.fromhex(
            "0f bf 4c 2a 04 2b c8 8b 83 00 01 00 00 03 c1 89 83 00 01 00 00"))

    def test_primary_alignment_consumes_an_intermediate_frame_and_resumes_dispatch(self):
        self.assertEqual(self.read(0x48492F, 14), bytes.fromhex(
            "8a 86 60 2d 00 00 84 c0 0f 84 43 01 00 00"))
        self.assertEqual(self.read(0x48494E, 7), bytes.fromhex("c6 86 60 2d 00 00 00"))
        self.assert_call(0x48495D, 0x454B50)
        self.assertEqual(self.read(0x484966, 3), bytes.fromhex("89 45 00"))
        self.assert_call(0x484973, 0x4528D0)
        self.assertEqual(self.read(0x484978, 10), bytes.fromhex("83 f8 06 7f 05 83 f8 fa 7d 33"))
        self.assert_call(0x48498B, 0x490760)
        self.assert_call(0x4849B0, 0x469BE0)
        self.assertEqual(self.read(0x4849BB, 2), bytes.fromhex("6a ff"))
        self.assert_call(0x4849BF, 0x47E790)
        self.assert_call(0x4849CE, 0x454C80)
        self.assertEqual(self.read(0x4849D5, 2), bytes.fromhex("6a 00"))
        self.assert_virtual_call(0x4849D9, 2, 0x120)
        self.assertEqual(self.read(0x4849DF, 1), bytes.fromhex("e9"))
        displacement = struct.unpack("<i", self.read(0x4849E0, 4))[0]
        self.assertEqual(0x4849E4 + displacement, 0x48272F)

    def test_reference_snapshot_copies_full_record_but_preserves_destination_container(self):
        self.assertEqual(self.read(0x4512BB, 5), bytes.fromhex("b9 4d 00 00 00"))
        self.assertEqual(self.read(0x4512C2, 6), bytes.fromhex("8b 98 e4 00 00 00"))
        self.assertEqual(self.read(0x4512CA, 8), bytes.fromhex("f3 a5 89 98 e4 00 00 00"))
        self.assertEqual(self.read(0x4512D2, 6), bytes.fromhex("8b ba e4 00 00 00"))
        self.assertEqual(self.read(0x4512DF, 3), bytes.fromhex("8b 77 04"))
        self.assertEqual(self.read(0x45132F, 3), bytes.fromhex("89 73 04"))
        self.assertEqual(self.read(0x45133C, 9), bytes.fromhex("83 c7 10 83 c5 10 8b 40 0c"))
        self.assert_call(0x451346, 0x481E80)
        self.assertEqual(self.read(0x451352, 6), bytes.fromhex("8d 4b 0c 8b 42 18"))

    def test_snapshot_container_records_assign_shared_resource_references_not_resource_contents(self):
        self.assertEqual(self.read(0x481E80, 3), bytes.fromhex("8b 41 0c"))
        self.assertEqual(self.read(0x481E88, 4), bytes.fromhex("3b f0 74 39"))
        self.assertEqual(self.read(0x481EA8, 7), bytes.fromhex("85 f6 89 71 0c 74 16"))
        self.assertEqual(self.read(0x481EAF, 6), bytes.fromhex("8b 96 30 01 00 00"))
        self.assert_virtual_call(0x481EC2, 0, 4)
        self.assertEqual(self.read(0x45137B, 7), bytes.fromhex("85 c0 89 41 0c 74 16"))
        self.assertEqual(self.read(0x451382, 6), bytes.fromhex("8b b0 30 01 00 00"))

    def test_reference_capture_sets_change_and_saved_flags_before_optional_serial_increment(self):
        self.assertEqual(self.read(0x47E712, 5), bytes.fromhex("b9 39 00 00 00"))
        self.assertEqual(self.read(0x47E71E, 11), bytes.fromhex(
            "f3 a7 0f 95 c1 88 8b 48 2d 00 00"))
        self.assert_call(0x47E72B, 0x4512B0)
        self.assertEqual(self.read(0x47E734, 14), bytes.fromhex(
            "c6 83 49 2d 00 00 01 84 c0 74 03 ff 45 04"))

    def test_primary_entry_skips_an_already_saved_reference_then_clears_the_saved_flag(self):
        self.assertEqual(self.read(0x482702, 8), bytes.fromhex("8a 86 49 2d 00 00 84 c0"))
        self.assertEqual(self.read(0x48270E, 2), bytes.fromhex("75 0c"))
        self.assertEqual(self.read(0x482712, 2), bytes.fromhex("6a 01"))
        self.assert_virtual_call(0x482716, 0, 0x120)
        self.assertEqual(self.read(0x48271C, 7), bytes.fromhex("c6 86 49 2d 00 00 00"))

    def test_alignment_heading_difference_is_raw_subtraction_with_absent_heading_sentinels(self):
        self.assertEqual(self.read(0x4528D2, 4), bytes.fromhex("8b 6c 24 0c"))
        self.assertEqual(self.read(0x452AC2, 10), bytes.fromhex("8b 04 aa 3d 0f 27 00 00 74 1a"))
        self.assertEqual(self.read(0x452AD2, 11), bytes.fromhex("8b 1c 99 81 fb 0f 27 00 00 74 09"))
        self.assertEqual(self.read(0x452ADF, 2), bytes.fromhex("2b c3"))
        self.assertEqual(self.read(0x452AE9, 2), bytes.fromhex("33 c0"))

    def test_random_look_geometry_uses_actor_draw_rect_not_primary_local_alignment_rect(self):
        self.assert_virtual_call(0x480BC5, 0, 0x28)
        self.assertEqual(self.read(0x480BCA, 11), bytes.fromhex(
            "89 4c 24 18 8b 50 04 89 54 24 1c"))
        self.assertEqual(self.read(0x480BFE, 6), bytes.fromhex("8d 86 b8 31 00 00"))
        self.assert_call(0x480C0A, 0x455140)

    def test_fudger_update_captures_history_then_forced_target_bypasses_mode_dispatch(self):
        self.assertEqual(self.read(0x46A4A4, 28), bytes.fromhex(
            "8b 46 20 89 46 1c 8a 46 04 84 c0 74 0f 8b 4e 10 "
            "c6 46 04 00 89 4e 20 e9 e0 01 00 00"))
        self.assertEqual(self.read(0x46A4C0, 19), bytes.fromhex(
            "8b 46 08 83 f8 07 0f 87 d4 01 00 00 ff 24 85 c4 a6 46 00"))
        self.assertEqual([self.uint(0x46A6C4 + index * 4) for index in range(8)],
                         [0x46A4D3, 0x46A4D3, 0x46A4DF, 0x46A4F0,
                          0x46A516, 0x46A57F, 0x46A689, 0x46A692])
        self.assert_call(0x46A4E6, 0x469E40)
        self.assert_call(0x46A69B, 0x46A370)

    def test_fudger_outer_limits_are_sequential_and_do_not_clear_velocity(self):
        self.assertEqual(self.read(0x46A6A0, 26), bytes.fromhex(
            "8b 46 14 8b 4e 20 3b c8 7d 03 89 46 20 "
            "8b 46 18 8b 4e 20 3b c8 7e 03 89 46 20"))

    def test_aim_bypass_precedes_difference_and_inclusive_limits_clear_velocity(self):
        self.assertEqual(self.read(0x469E4E, 22), bytes.fromhex(
            "8a 46 34 84 c0 74 0f 8b 45 08 89 46 20 5f 5e 5b 8b e5 5d c2 04 00"))
        self.assertEqual(self.read(0x469E69, 15), bytes.fromhex(
            "83 e8 00 74 1b 48 74 07 48 74 15 33 d2 eb 16"))
        self.assert_call(0x469E7D, 0x490730)
        self.assertEqual(self.read(0x469E89, 5), bytes.fromhex("8b 56 10 2b d7"))
        self.assert_call(0x46A17D, 0x490760)
        self.assertEqual(self.read(0x46A188, 38), bytes.fromhex(
            "8b 46 14 8b 4e 20 3b c8 7f 09 89 7e 28 89 46 20 89 7e 2c "
            "8b 46 18 8b 4e 20 3b c8 7c 09 89 7e 28 89 46 20 89 7e 2c"))

    def test_minimum_angle_difference_only_folds_descending_targets_and_subtracts_once(self):
        self.assertEqual(self.read(0x490730, 46), bytes.fromhex(
            "8b 4c 24 08 8b 54 24 04 3b ca 8b c1 7d 11 8b c2 2b c1 "
            "05 ff 00 00 00 c1 e8 08 c1 e0 08 03 c1 2b c2 3d 80 00 00 00 "
            "7e 05 05 00 ff ff ff c3"))

    def test_aim_stopping_distance_has_a_native_10000_iteration_cap(self):
        self.assertEqual(self.read(0x469EFA, 13), bytes.fromhex(
            "3b f8 75 09 41 81 f9 10 27 00 00 7c ce"))

    def test_drift_and_alignment_normalize_after_integer_motion_and_alignment_counts_wrap(self):
        self.assertEqual(self.read(0x46A4F0, 21), bytes.fromhex(
            "8b 46 74 8b 7c 24 0c 8b 0e 03 c7 83 f9 01 74 05 83 f9 02 75 09"))
        self.assert_call(0x46A506, 0x490760)
        self.assert_call(0x46A51C, 0x594300)
        self.assertEqual(self.read(0x46A521, 20), bytes.fromhex(
            "dd 86 90 00 00 00 dc 86 88 00 00 00 8b f8 dd 96 88 00 00 00"))
        self.assert_call(0x46A535, 0x594300)
        self.assertEqual(self.read(0x46A53C, 8), bytes.fromhex("2b c7 8b 7c 24 0c 03 c7"))
        self.assert_call(0x46A54F, 0x490760)
        self.assertEqual(self.read(0x46A557, 32), bytes.fromhex(
            "8b be 84 00 00 00 8b 96 80 00 00 00 47 8b cf "
            "89 be 84 00 00 00 3b ca 7c 07 c7 46 08 00 00 00 00"))

    def test_coasting_normalizes_before_drift_and_retains_signed_overshoot_velocity(self):
        self.assertEqual(self.read(0x46A57F, 7), bytes.fromhex("db 44 24 0c dc 46 28"))
        self.assert_call(0x46A595, 0x594300)
        self.assert_call(0x46A5CD, 0x594300)
        self.assertEqual(self.read(0x46A5B9, 3), bytes.fromhex("8d 41 01"))
        self.assertEqual(self.read(0x46A5F1, 3), bytes.fromhex("8d 41 ff"))
        self.assert_call(0x46A609, 0x490760)
        self.assertEqual(self.read(0x46A626, 8), bytes.fromhex("8b 8e 98 00 00 00 f7 d9"))
        self.assertEqual(self.read(0x46A645, 3), bytes.fromhex("dd 56 28"))
        self.assertEqual(self.read(0x46A674, 19), bytes.fromhex(
            "3b c8 74 07 c7 46 08 00 00 00 00 8b 4e 74 03 ca 89 4e 20"))

    def test_actor_fudgers_seed_pose_input_before_idle_gate_and_use_relative_breed_scales(self):
        self.assertEqual(self.read(0x485978, 14), bytes.fromhex(
            "85 d2 89 41 20 75 07 8a 51 04 84 d2 74 06"))
        self.assert_call(0x485987, 0x46A4A0)
        for address, instruction, field in [
            (0x485A02, "2b 87", 0x11900), (0x485A1C, "8b af", 0x11900),
            (0x485A48, "2b 87", 0x118FC), (0x485A62, "8b 8f", 0x118FC),
        ]:
            self.assertEqual(self.read(address, 6), bytes.fromhex(instruction) + struct.pack("<I", field))
        self.assertEqual(self.read(0x485A28, 2), bytes.fromhex("03 c5"))
        self.assertEqual(self.read(0x485A68, 2), bytes.fromhex("03 c8"))

    def test_actor_fudger_channel_mapping_matches_pose_storage_and_self_output(self):
        mappings = [
            (0, 0x485972, 0x485992, 0x40), (1, 0x48598C, 0x4859BB, 0x48),
            (2, 0x4859B5, 0x4859DE, 0x44), (17, 0x4859EA, 0x485A2A, 0x3C),
            (18, 0x485A22, 0x485A73, 0x14), (39, 0x485A87, 0x485AA7, 0xA4),
            (40, 0x485AA1, 0x485AD0, 0xAC), (41, 0x485ACA, 0x485AF3, 0xA8),
            (14, 0x485B14, 0x485B34, 8), (15, 0x485B2E, 0x485B5D, 0xC),
            (16, 0x485B57, 0x485B80, 0x10), (3, 0x485BA0, 0x485BC0, 0x54),
            (4, 0x485BBA, 0x485BE9, 0x58), (5, 0x485BE3, 0x485C12, 0x5C),
            (9, 0x485C0C, 0x485C3B, 0x60), (8, 0x485C35, 0x485C64, 0x64),
            (7, 0x485C5E, 0x485C8D, 0x74), (6, 0x485C87, 0x485CB6, 0x70),
            (10, 0x485CB0, 0x485CDF, 0x80), (11, 0x485CD9, 0x485D08, 0x84),
            (31, 0x485D02, 0x485D31, 0x1C), (19, 0x485D60, 0x485D80, 0x6C),
            (20, 0x485D7A, 0x485DA3, 0x68),
        ]
        for channel, pointer, store, offset in mappings:
            with self.subTest(channel=channel):
                self.assertEqual(self.read(pointer, 6), bytes.fromhex("8d 8e") +
                                 struct.pack("<I", 0x1E0 + channel * 0xB8))
                self.assertEqual(self.read(store, 6), bytes([0x89, 0x8E if channel == 18 else 0x86]) +
                                 struct.pack("<I", 0x31B8 + offset))
        self.assertEqual(self.read(0x485D2B, 6), bytes.fromhex("8d 8e 90 2b 00 00"))
        self.assertEqual(self.read(0x485D37, 12), bytes.fromhex("8b 86 b0 2b 00 00 8b 51 08 89 41 20"))
        self.assertEqual(0x2B90 + 0x20, 0x2BB0)
        self.assert_call(0x485D4F, 0x46A4A0)

    def test_actor_mode_gates_special_pose_then_returns_before_normal_head_and_groups(self):
        self.assertEqual(self.read(0x485A6A, 17), bytes.fromhex(
            "8b 86 5c 2d 00 00 83 f8 02 89 8e cc 31 00 00 75 7e"))
        self.assertEqual(self.read(0x485AF9, 15), bytes.fromhex(
            "8b 86 5c 2d 00 00 85 c0 74 05 83 f8 02 75 7e"))
        self.assertEqual(self.read(0x485B86, 14), bytes.fromhex(
            "8b 86 5c 2d 00 00 85 c0 0f 85 7b 02 00 00"))

    def test_group_fudgers_skip_equal_targets_and_locked_activity_before_seeding_or_forcing(self):
        self.assertEqual(self.read(0x485DA9, 16), bytes.fromhex(
            "bd 2b 00 00 00 bb ac 00 00 00 8d be d0 20 00 00"))
        self.assertEqual(self.read(0x485DBF, 19), bytes.fromhex(
            "8b 4f 08 8b 84 13 e0 08 00 00 3b c1 74 30 83 f8 ff 74 2b"))
        self.assertEqual(self.read(0x485DD2, 16), bytes.fromhex(
            "8b 0f 89 47 18 85 c9 75 07 8a 4f fc 84 c9 74 09"))
        self.assert_call(0x485DE6, 0x46A4A0)
        self.assertEqual(self.read(0x485DF1, 7), bytes.fromhex("6a 00 50 8d 45 d6 50"))
        self.assert_call(0x485DF8, 0x4545E0)
        self.assertEqual(self.read(0x485DFD, 18), bytes.fromhex(
            "83 c3 04 45 81 c7 b8 00 00 00 81 fb e8 00 00 00 7c aa"))

    def test_primary_exit_copies_requested_glue_selector_before_post_primary_work(self):
        self.assertEqual(self.read(0x484A93, 12), bytes.fromhex(
            "8b 8e 4c 30 00 00 89 8e 58 32 00 00"))
        self.assertEqual(0x3258 - 0x31B8, 0xA0)

    def test_post_fudger_look_cache_precedes_glue_correction_and_invalid_selectors_use_normal_movement(self):
        self.assert_virtual_call(0x485167, 0, 0x124)
        self.assertEqual(self.read(0x48516D, 6), bytes.fromhex("8b 96 b8 31 00 00"))
        self.assertEqual(self.read(0x485179, 6), bytes.fromhex("8b be f8 31 00 00"))
        self.assert_call(0x485186, 0x452750)
        self.assertEqual(self.read(0x48518B, 6), bytes.fromhex("2b f8 83 c7 40 57"))
        self.assert_call(0x485191, 0x490760)
        self.assertEqual(self.read(0x48519D, 10), bytes.fromhex("85 db 89 86 dc 32 00 00 7c 76"))
        self.assertEqual(self.read(0x4851AD, 8), bytes.fromhex("3b 99 50 01 00 00 7d 68"))
        self.assert_call(0x4851C6, 0x4528D0)
        self.assert_call(0x485216, 0x454C80)
        self.assert_call(0x485230, 0x454B50)

    def test_single_frame_heading_maps_only_absent_heading_to_zero(self):
        self.assertEqual(self.read(0x4528B8, 16), bytes.fromhex(
            "8b 34 b2 8b c6 2d 0f 27 00 00 f7 d8 1b c0 23 c6"))

    def test_positional_alignment_truncates_old_float32_totals_before_adding_increments(self):
        self.assertEqual(self.read(0x4816F7, 6), bytes.fromhex("d9 86 dc 2d 00 00"))
        self.assert_call(0x4816FD, 0x594300)
        self.assertEqual(self.read(0x481702, 10), bytes.fromhex("d9 86 e0 2d 00 00 89 44 24 08"))
        self.assert_call(0x48170C, 0x594300)
        self.assertEqual(self.read(0x481711, 16), bytes.fromhex(
            "d9 86 d4 2d 00 00 d8 86 dc 2d 00 00 89 44 24 0c"))

    def test_positional_alignment_spills_float32_without_popping_live_sums_and_subtracts_before_truncation(self):
        self.assertEqual(self.read(0x481721, 24), bytes.fromhex(
            "d9 96 dc 2d 00 00 d9 86 d8 2d 00 00 "
            "d8 86 e0 2d 00 00 d9 96 e0 2d 00 00"))
        self.assertEqual(self.read(0x481739, 6), bytes.fromhex("db 44 24 0c d8 e9"))
        self.assert_call(0x48173F, 0x594300)
        self.assertEqual(self.read(0x481744, 10), bytes.fromhex(
            "dd d8 db 44 24 08 8b f8 d8 e9"))
        self.assert_call(0x48174E, 0x594300)

    def test_positional_alignment_translates_all_edges_before_signed_elapsed_completion(self):
        self.assertEqual(self.read(0x481759, 30), bytes.fromhex(
            "8b 11 03 d0 89 11 8b 51 04 03 d7 89 51 04 "
            "8b 51 08 03 d0 8b 41 0c 03 c7 89 51 08 89 41 0c"))
        self.assertEqual(self.read(0x481777, 32), bytes.fromhex(
            "8b 96 e4 2d 00 00 8b 8e e8 2d 00 00 42 8b c2 "
            "89 96 e4 2d 00 00 3b c1 7c 07 c6 86 c4 2d 00 00 00"))

    def test_post_geometry_translation_seeds_zero_in_channel13_then_channel12_and_retains_idle_gates(self):
        self.assertEqual(self.read(0x48524B, 25), bytes.fromhex(
            "8d 8e 38 0b 00 00 33 ff 89 79 20 8b 41 08 "
            "3b c7 75 07 8a 41 04 84 c0 74 08"))
        self.assert_call(0x485265, 0x46A4A0)
        self.assertEqual(self.read(0x48526C, 31), bytes.fromhex(
            "8d 8e 80 0a 00 00 c7 41 20 00 00 00 00 8b 41 08 "
            "85 c0 75 0b 8a 41 04 84 c0 75 04 33 c0 eb 07"))
        self.assertEqual(self.read(0x48528B, 2), bytes.fromhex("6a 00"))
        self.assert_call(0x48528D, 0x46A4A0)
        self.assertEqual((0xB38 - 0x1E0) // 0xB8, 13)
        self.assertEqual((0xA80 - 0x1E0) // 0xB8, 12)

    def test_post_geometry_translation_adds_screen_offsets_before_reading_the_old_hold_point(self):
        self.assertEqual(self.read(0x485292, 22), bytes.fromhex(
            "8b 54 24 5c 8b 4c 24 50 8b 5c 24 58 8b 6c 24 54 03 d7 03 c8 03 d8"))
        self.assertEqual(self.read(0x4852B6, 3), bytes.fromhex("03 ef 50"))
        self.assertEqual(self.read(0x4852BB, 8), bytes.fromhex("89 6c 24 58 89 5c 24 5c"))
        self.assert_virtual_call(0x4852C3, 2, 0x34)

    def test_pet_hold_point_reads_actual_actor_rectangle_with_wrapped_signed_midpoint(self):
        for table in (0x5B7E28, 0x5B88C0, 0x5B92D8):
            self.assertEqual(self.uint(table + 0x34), 0x48D490)
        for address, opcode, field in [
            (0x48D490, "8b 81", 0x148), (0x48D496, "8b 91", 0x140),
            (0x48D4A2, "8b 91", 0x144), (0x48D4AA, "8b 81", 0x14C),
        ]:
            self.assertEqual(self.read(address, 6), bytes.fromhex(opcode) + struct.pack("<I", field))
        self.assertEqual(self.read(0x48D49C, 6), bytes.fromhex("03 c2 56 99 2b c2"))
        self.assertEqual(self.read(0x48D4B4, 14), bytes.fromhex(
            "03 c2 99 2b c2 d1 fe d1 f8 89 31 89 41 04"))

    def test_pet_constraint_type_gates_and_ground_eligibility_leave_edge_recovery_separate(self):
        for table in (0x5B7E28, 0x5B88C0, 0x5B92D8):
            for slot in (8, 12):
                self.assertEqual(self.uint(table + slot), 0x4CFDB0)
            self.assertEqual(self.uint(table + 0x5C), 0x57DF30)
            self.assertEqual(self.uint(table + 0x60), 0x57DFB0)
        self.assertEqual(self.read(0x4CFDB0, 3), bytes.fromhex("b0 01 c3"))
        self.assert_virtual_call(0x485E29, 0, 8)
        self.assertEqual(self.read(0x485E34, 14), bytes.fromhex(
            "8b 86 64 3b 00 00 85 c0 0f 84 39 03 00 00"))
        self.assert_call(0x485E51, 0x59430C)
        self.assertEqual(self.read(0x643CA0, 11), b".?AVArea@@\0")
        self.assertEqual(self.read(0x63BF38, 11), b".?AVHost@@\0")
        self.assertEqual(self.read(0x485E59, 8), bytes.fromhex("85 c0 0f 84 1a 03 00 00"))
        self.assert_virtual_call(0x485E66, 2, 12)
        self.assertEqual(self.read(0x485E6D, 8), bytes.fromhex("84 c0 0f 84 51 02 00 00"))
        self.assert_virtual_call(0x485E79, 0, 0x5C)
        self.assertEqual(self.read(0x485E7C, 8), bytes.fromhex("84 c0 0f 84 42 02 00 00"))

    def test_ground_correction_uses_working_midpoint_and_strict_top_comparison(self):
        self.assertEqual(self.read(0x485E84, 25), bytes.fromhex(
            "8b 47 08 8b 17 03 c2 8b 6f 04 99 2b c2 8b c8 "
            "8b 47 0c 03 c5 99 d1 f9 2b c2"))
        self.assert_virtual_call(0x485EB4, 2, 0xBC)
        self.assertEqual(self.read(0x485EBA, 9), bytes.fromhex("39 47 04 0f 8d 03 02 00 00"))
        self.assert_virtual_call(0x485ECE, 2, 0x60)
        self.assertEqual(self.read(0x485EE3, 7), bytes.fromhex("2b ca 83 f9 05 7c 1c"))
        self.assertEqual(self.read(0x485EF7, 7), bytes.fromhex("2b d1 83 fa 05 7c 08"))

    def test_ground_feet_use_native_frame_masks_and_key_order_with_boundary_override(self):
        for mask, push_at, call_at, key, key_at, point_at, ground_at, register in [
            (8, 0x485F11, 0x485F15, 6, 0x485F25, 0x485F37, 0x485F57, 5),
            (16, 0x485F77, 0x485F7B, 7, 0x485F8B, 0x485F9D, 0x485FBD, 3),
            (32, 0x485FE3, 0x485FE7, 8, 0x485FF7, 0x486009, 0x486029, 3),
            (64, 0x48604F, 0x486053, 9, 0x486063, 0x486075, 0x486095, 3),
        ]:
            with self.subTest(key=key):
                self.assertEqual(self.read(push_at, 2), bytes([0x6A, mask]))
                self.assert_virtual_call(call_at, 0 if mask in (8, 32) else 2, 0xEC)
                self.assertEqual(self.read(key_at, 2), bytes([0x6A, key]))
                self.assert_virtual_call(point_at, register, 0xF8)
                self.assert_virtual_call(ground_at, 2 if key in (6, 8) else 0, 0xBC)
        self.assertEqual(self.read(0x485F1B, 8), bytes.fromhex("84 c0 74 04 84 db 74 52"))
        self.assertEqual(self.uint(0x5B88C0 + 0xEC), 0x486190)
        self.assertEqual(self.read(0x4861A7, 7), bytes.fromhex("33 f6 53 66 8b 70 0c"))
        self.assertEqual(self.read(0x4861BA, 2), bytes.fromhex("85 c6"))

    def test_constraint_ball_points_use_actual_actor_rectangle_and_current_ballstate(self):
        self.assertEqual(self.uint(0x5B88C0 + 0xF8), 0x47F0C0)
        self.assert_virtual_call(0x47F0DE, 2, 0x28)
        self.assertEqual(self.read(0x47F0E1, 7), bytes.fromhex("50 81 c6 b8 31 00 00"))
        self.assert_call(0x47F0F0, 0x455140)
        for table, expected in [(0x653FA4, [22, 23, 34, 35]), (0x654020, [13, 37, 12, 36])]:
            self.assertEqual([self.uint(table + key * 4) for key in range(6, 10)], expected)

    def test_ground_correction_takes_maximum_signed_positive_delta_before_translating_y(self):
        self.assertEqual(self.read(0x485F5D, 24), bytes.fromhex(
            "2b 44 24 20 89 44 24 14 8d 44 24 10 78 04 8d 44 24 14 8b 28 89 6c 24 10"))
        for at in (0x485FCB, 0x486037, 0x4860A3):
            self.assertEqual(self.read(at, 8), bytes.fromhex("3b e8 8d 44 24 10 7f 04"))
        self.assertEqual(self.read(0x4860B1, 21), bytes.fromhex(
            "85 ed 5b 7e 10 8b 4f 04 8b 47 0c 03 cd 03 c5 89 4f 04 89 47 0c"))

    def test_scene_edges_compare_opposite_rectangle_edges_and_recover_overlap_in_order(self):
        for at, code in [
            (0x4860CB, "8b 4f 08 8b 90 ac 02 00 00 3b ca 5d 7d 1a"),
            (0x4860F8, "8b 57 0c 8b 88 b0 02 00 00 3b d1 7d 1c"),
            (0x486126, "8b 0f 8b 90 b4 02 00 00 3b ca 7e 1b"),
            (0x486152, "8b 57 04 8b 88 b8 02 00 00 3b d1 7e 1c"),
        ]:
            expected = bytes.fromhex(code)
            self.assertEqual(self.read(at, len(expected)), expected)
        for at in (0x4860E8, 0x486115, 0x486142, 0x48616F):
            self.assertEqual(self.read(at, 2), bytes.fromhex("2b c6"))

    def test_native_cue_command_reads_runtime_operands_and_ors_an_x86_shift_into_actor_mask(self):
        spec = command_table(self.pe.data)[9]
        self.assertEqual((spec.name, spec.opcode, spec.argument_count), ("cueCode1", 0x40000009, 1))
        self.assert_call(0x484813, 0x48D6C0)
        self.assertEqual(self.read(0x484821, 23), bytes.fromhex(
            "ba 01 00 00 00 8b c8 8b 86 68 30 00 00 d3 e2 0b c2 89 86 68 30 00 00"))
        self.assertEqual(self.read(0x47E627, 14), bytes.fromhex(
            "8b 4c 24 04 8b 80 68 30 00 00 d3 e2 23 c2"))

    def test_primary_entry_clears_cue_mask_once_before_dispatch_loop(self):
        self.assertEqual(self.read(0x4826C9, 2), bytes.fromhex("33 ff"))
        self.assertEqual(self.read(0x482723, 6), bytes.fromhex("89 be 68 30 00 00"))
        self.assertEqual(self.read(0x48272F, 6), bytes.fromhex("8b 86 18 34 00 00"))
        self.assertEqual(self.read(0x4849DF, 1), bytes([0xE9]))
        displacement = struct.unpack("<i", self.read(0x4849E0, 4))[0]
        self.assertEqual(0x4849E4 + displacement, 0x48272F)

    def test_contact_dispatch_samples_and_inverts_predicate_once_before_any_cue_test(self):
        for table in (0x5B88C0, 0x5B92D8):
            self.assertEqual(self.uint(table + 0x64), 0x57E000)
        self.assert_virtual_call(0x4861DB, 0, 0x64)
        self.assertEqual(self.read(0x4861DE, 9), bytes.fromhex("84 c0 0f 94 c1 88 4c 24 10"))
        self.assertEqual(self.read(0x4861F0, 4), bytes.fromhex("8b 7c 24 10"))
        self.assertEqual(self.read(0x4852F0, 11), bytes.fromhex(
            "8b 86 68 30 00 00 8b 16 50 8b ce"))
        self.assert_virtual_call(0x4852FB, 2, 0xF0)

    def test_contacts_pair_cues_in_key_order_and_prefer_primary_kind_zero(self):
        for primary, primary_at, secondary, secondary_at, key, key_at, point_at, repeat_at, type_at, emit_at in [
            (19, 0x4861E7, 23, 0x4861F8, 6, 0x486207, 0x486219, 0x486226, 0x486231, 0x486246),
            (20, 0x48624C, 24, 0x486259, 7, 0x486268, 0x48627A, 0x486287, 0x486292, 0x4862A7),
            (21, 0x4862AD, 25, 0x4862BA, 8, 0x4862C9, 0x4862DB, 0x4862E8, 0x4862F3, 0x486308),
            (22, 0x48630E, 26, 0x48631B, 9, 0x48632A, 0x48633C, 0x486349, 0x486354, 0x486369),
        ]:
            with self.subTest(key=key):
                for at, code in [(primary_at, primary), (secondary_at, secondary), (repeat_at, primary)]:
                    self.assertEqual(self.read(at, 2), bytes([0x6A, code]))
                    self.assert_call(at + (6 if at == repeat_at else 4), 0x47E620)
                self.assertEqual(self.read(key_at, 2), bytes([0x6A, key]))
                self.assert_virtual_call(point_at, 3, 0xF8)
                self.assertEqual(self.read(type_at, 13), bytes.fromhex(
                    "f6 d8 1b c0 8b ce 40 50 8b 06 ff 50 18"))
                self.assert_virtual_call(emit_at, 5, 0x10C)

    def test_contact_species_getters_return_cat_zero_and_dog_one_without_consuming_the_kind_argument(self):
        for table, name in [(0x5B88C0, b".?AVCatSprite@@\0"), (0x5B92D8, b".?AVDogSprite@@\0")]:
            descriptor = self.uint(self.uint(table - 4) + 12)
            self.assertEqual(self.read(descriptor + 8, len(name)), name)
        self.assertEqual(self.uint(0x5B88C0 + 0x18), 0x4B9230)
        self.assertEqual(self.uint(0x5B92D8 + 0x18), 0x4FA790)
        self.assertEqual(self.read(0x4B9230, 3), bytes.fromhex("32 c0 c3"))
        self.assertEqual(self.read(0x4FA790, 3), bytes.fromhex("b0 01 c3"))
        self.assertEqual(self.read(0x486238, 14), bytes.fromhex(
            "50 8b 06 ff 50 18 8d 4c 24 18 50 51 8b cb"))

    def test_cue27_uses_fresh_hold_x_and_actual_rectangle_bottom_then_contact_kind_two(self):
        self.assertEqual(self.read(0x48636F, 2), bytes.fromhex("6a 1b"))
        self.assert_call(0x486373, 0x47E620)
        self.assert_virtual_call(0x486385, 2, 0x34)
        self.assertEqual(self.read(0x48638C, 4), bytes.fromhex("89 4c 24 10"))
        self.assert_virtual_call(0x486392, 2, 0x28)
        self.assertEqual(self.read(0x486395, 3), bytes.fromhex("8b 40 0c"))
        self.assertEqual(self.read(0x4863A1, 4), bytes.fromhex("89 44 24 18"))
        self.assertEqual(self.read(0x4863A7, 2), bytes.fromhex("6a 02"))
        self.assert_virtual_call(0x4863AB, 2, 0x18)
        self.assert_virtual_call(0x4863B6, 5, 0x10C)
        self.assertEqual(self.read(0x4863C3, 3), bytes.fromhex("c2 04 00"))

    def test_area_rtti_resolves_download_contact_override_and_base_noop(self):
        for table, name, handler in [
            (0x5B590C, b"Area", 0x4CFDC0),
            (0x5B5A7C, b"DownloadArea", 0x4B0530),
            (0x5B5BEC, b"TransitionArea", 0x4B0530),
            (0x5B5EC0, b"Area_Transitory", 0x4CFDC0),
            (0x5B5D84, b"Area_ScreenSaver", 0x4CFDC0),
            (0x5B7B10, b"Area_Fullscreen", 0x4CFDC0),
            (0x5B7C54, b"Area_Crib", 0x4CFDC0),
        ]:
            with self.subTest(name=name):
                descriptor = self.uint(self.uint(table - 4) + 12)
                expected = b".?AV" + name + b"@@\0"
                self.assertEqual(self.read(descriptor + 8, len(expected)), expected)
                self.assertEqual(self.uint(table + 0x10C), handler)
        self.assertEqual(self.read(0x4CFDC0, 3), bytes.fromhex("c2 10 00"))
        for table in (0x5B5A7C, 0x5B5BEC):
            self.assertEqual(self.uint(table + 0xB4), 0x4AFC60)
            self.assertEqual(self.uint(table + 0x12C), 0x4B0D70)

    def test_download_surface_clamps_to_game_bounds_then_decrements_right_and_bottom(self):
        self.assertEqual(self.read(0x4AFC69, 6), bytes.fromhex("8b a9 28 0c 00 00"))
        self.assert_call(0x4AFC7E, 0x4783F0)
        self.assertEqual(self.read(0x4AFC8E, 10), bytes.fromhex("3b f1 8d 4c 24 10 7f 02 8b c8"))
        self.assertEqual(self.read(0x4AFCA0, 12), bytes.fromhex("3b d6 89 54 24 10 7d 04 8d 4c 24 10"))
        self.assertEqual(self.read(0x4AFCB4, 12), bytes.fromhex("3b da 89 7c 24 10 7e 04 8d 4c 24 14"))
        self.assertEqual(self.read(0x4AFCC8, 12), bytes.fromhex("3b ca 89 4c 24 14 7d 04 8d 44 24 14"))
        self.assertEqual(self.read(0x4AFCDB, 9), bytes.fromhex("3b b8 b4 02 00 00 75 01 4f"))
        self.assertEqual(self.read(0x4AFCE9, 9), bytes.fromhex("3b b0 b8 02 00 00 75 01 4e"))

    def test_download_surface_grid_uses_signed_division_and_absolute_byte_index(self):
        self.assertEqual(self.read(0x4AFCF2, 34), bytes.fromhex(
            "8b 4d 14 8b c6 99 f7 f9 8b f0 8b c7 99 0f af 75 10 f7 f9 "
            "5f 03 f0 8b 45 08 33 c9 8a 0c 06 5e 5d 8b c1"))
        self.assertEqual(self.read(0x4AFD18, 3), bytes.fromhex("c2 04 00"))

    def test_download_contact_selects_surface_then_one_shifted_random_sound_variation(self):
        self.assert_virtual_call(0x4B0555, 0, 0xB4)
        self.assertEqual(self.read(0x4B055D, 9), bytes.fromhex("ff 15 a8 73 5a 00 c1 f8 02"))
        self.assertEqual(self.read(0x4B0566, 12), bytes.fromhex("99 b9 0a 00 00 00 8b 7c 24 70 f7 f9"))
        self.assertEqual(self.read(0x4B0578, 5), bytes.fromhex("25 ff 00 00 00"))
        self.assertEqual(self.read(0x4B0583, 23), bytes.fromhex(
            "8d 0c 47 03 c1 8b 8c b3 2c 0c 00 00 8d 04 81 8b cb 8d 04 80 8d 04 42"))
        self.assertEqual(self.read(0x4B0576, 2), bytes.fromhex("6a 00"))
        self.assertEqual(self.read(0x4B057D, 6), bytes.fromhex("6a 00 6a 64 6a 00"))
        self.assert_virtual_call(0x4B05A2, 2, 0x12C)

    def test_download_contact_gates_only_the_sprite_after_requesting_sound(self):
        self.assertEqual(self.read(0x4B05A8, 21), bytes.fromhex(
            "83 ff 02 0f 84 da 00 00 00 8a 44 24 74 84 c0 0f 85 ce 00 00 00"))
        self.assertEqual(self.read(0x4B05BD, 12), bytes.fromhex(
            "8d 46 ff 83 f8 0b 0f 87 c2 00 00 00"))
        self.assertEqual(self.read(0x4B06B8, 12), bytes([0, 1, 5, 5, 2, 5, 5, 5, 5, 5, 3, 4]))
        self.assertEqual([self.uint(0x4B06A0 + index * 4) for index in range(6)],
                         [0x4B05D8, 0x4B05E3, 0x4B05EE, 0x4B05F9, 0x4B0604, 0x4B068B])
        for instruction, address, code in [
            (0x4B05DC, 0x647740, b"D1\0"), (0x4B05E7, 0x64773C, b"G1\0"),
            (0x4B05F2, 0x647738, b"C1\0"), (0x4B05FD, 0x647734, b"S1\0"),
            (0x4B0608, 0x647730, b"W1\0"),
        ]:
            self.assertEqual(self.read(instruction, 5), b"\xbf" + struct.pack("<I", address))
            self.assertEqual(self.read(address, 3), code)

    def test_download_contact_constructs_sprite_foot_with_original_point_then_inserts_into_area(self):
        self.assertEqual(self.read(0x4B054C, 4), bytes.fromhex("8b 6c 24 60"))
        self.assertEqual(self.read(0x4B0618, 5), bytes.fromhex("68 6c 3c 00 00"))
        self.assert_call(0x4B062F, 0x463FF0)
        self.assert_call(0x4B064B, 0x4E8140)
        self.assertEqual(self.read(0x4E81AE, 6), bytes.fromhex("c7 06 78 b0 5b 00"))
        descriptor = self.uint(self.uint(0x5BB078 - 4) + 12)
        self.assertEqual(self.read(descriptor + 8, 18), b".?AVSprite_Foot@@\0")
        self.assertEqual(self.read(0x4B0662, 11), bytes.fromhex("8d 4c 24 24 51 55 68 a0 0f 00 00"))
        self.assert_call(0x4B066D, 0x4AC930)
        self.assert_call(0x4B0678, 0x4E8220)
        self.assertEqual(self.read(0x4B067D, 9), bytes.fromhex("6a ff 53 56 b9 10 a8 66 00"))
        self.assert_call(0x4B0686, 0x4CDF00)

    def test_foot_sprite_4000_argument_starts_unique_id_search_not_a_lifetime_or_resource_id(self):
        self.assertEqual(self.read(0x4AC9DC, 4), bytes.fromhex("8b 74 24 3c"))
        self.assertEqual(self.read(0x4AC9EE, 12), bytes.fromhex(
            "66 3b b3 94 36 00 00 75 03 46 b2 01"))
        self.assertEqual(self.read(0x4ACA0E, 8), bytes.fromhex("66 3b 31 75 03 46 b2 01"))
        self.assertEqual(self.read(0x4ACA21, 4), bytes.fromhex("3a d3 75 bb"))
        self.assertEqual(self.read(0x4ACA42, 3), bytes.fromhex("66 8b c6"))

    def test_foot_initializer_loads_named_spr_resource_selects_foota_and_uses_actor_geometry_hooks(self):
        for address, expected in [
            (0x64AD14, b"Foot\0"), (0x64ACF4, b"\\Art\\Sprites\\Foot\\Foot_%s.spr\0"),
            (0x64ACEC, b"FootA\0"),
        ]:
            self.assertEqual(self.read(address, len(expected)), expected)
        self.assertEqual(self.read(0x4E828A, 5), bytes.fromhex("68 f4 ac 64 00"))
        self.assert_call(0x4E82EE, 0x434C40)
        self.assertEqual(self.read(0x4E82F9, 5), bytes.fromhex("68 ec ac 64 00"))
        self.assert_call(0x4E82FE, 0x4351A0)
        self.assert_call(0x4E8315, 0x4391E0)
        self.assert_virtual_call(0x4E831D, 7, 0x2C)
        self.assert_virtual_call(0x4E8337, 2, 0x38)
        self.assert_call(0x4E8340, 0x4CDCA0)

    def test_spr_container_reads_count_and_relative_sequence_offsets(self):
        self.assertEqual(self.read(0x434703, 13), bytes.fromhex(
            "8b 02 53 57 8d 7a 04 8d 54 82 04 33 db"))
        self.assertEqual(self.read(0x434732, 8), bytes.fromhex("8b 28 8b 44 24 18 03 e8"))
        self.assert_call(0x434764, 0x43B040)

    def test_spr_sequence_reads_length_prefixed_name_flags_24_byte_frames_and_sized_payload(self):
        self.assertEqual(self.read(0x43B099, 7), bytes.fromhex("8a 03 43 88 44 24 28"))
        self.assertEqual(self.read(0x43B0DE, 18), bytes.fromhex(
            "8d 5c 0b 01 8b 13 83 c3 04 89 16 8b 03 83 c3 04 3b c7"))
        self.assertEqual(self.read(0x43B18D, 19), bytes.fromhex(
            "8b 55 04 b9 06 00 00 00 42 8b f3 8b c2 89 55 04 83 c3 18"))
        self.assertEqual(self.read(0x43B1B4, 10), bytes.fromhex("b9 06 00 00 00 8b fa 48 f3 a5"))
        self.assertEqual(self.read(0x43B1CE, 7), bytes.fromhex("8b 03 3b c7 89 46 04"))

    def test_spr_frame_rectangle_uses_signed_origin_unsigned_height_then_width(self):
        self.assertEqual(self.read(0x43A8FF, 25), bytes.fromhex(
            "0f bf 34 c1 0f bf 7c c1 02 66 8b 54 c1 08 8d 04 c1 33 c9 03 d7 66 8b 48 0a"))
        self.assertEqual(self.read(0x43A91E, 9), bytes.fromhex("03 ce 89 33 89 7b 04 5f 5e"))
        self.assertEqual(self.read(0x43A927, 6), bytes.fromhex("89 4b 08 89 53 0c"))
        self.assertEqual(self.read(0x43A951, 9), bytes.fromhex("8b 44 c2 0c 8b 51 08 03 c2"))

    def test_indexed_spr_runs_use_high_bit_transparency_and_zero_low_bits_as_128(self):
        self.assertEqual(self.uint(0x43AF54), 0x43AAEF)
        self.assertEqual(self.read(0x43AAD2, 29), bytes.fromhex(
            "8b 42 14 03 ef 83 c3 04 48 89 4c 24 64 83 f8 03 0f 87 4a 04 00 00 ff 24 85 54 af 43 00"))
        self.assertEqual(self.read(0x43AB18, 41), bytes.fromhex(
            "8a 03 43 8a c8 80 e1 7f 88 4c 24 60 75 05 c6 44 24 60 80 "
            "8b 7c 24 60 a8 80 74 0e 81 e7 ff 00 00 00 8d 04 2f 8d 2c 78 eb 3c"))
        self.assertEqual(self.read(0x43AB4B, 46), bytes.fromhex(
            "8a 0b 43 88 4c 24 1c 8b 44 24 1c 25 ff 00 00 00 45 45 "
            "8d 0c 85 d8 2c 66 00 45 4e 8a 01 88 45 fd 8a 41 01 88 45 fe 8a 49 02 88 4d ff 75 d2"))

    def test_indexed_spr_rows_start_at_height_minus_y_minus_one_and_step_up_the_bottom_up_dib(self):
        self.assertEqual(self.read(0x43AA0E, 15), bytes.fromhex(
            "8b 51 04 8b 48 04 8b 44 24 64 2b ea 2b e9 4d"))
        self.assertEqual(self.read(0x43AB7D, 45), bytes.fromhex(
            "33 c9 03 f7 66 8b 4a 0a 89 74 24 18 3b f1 72 1d 8b c6 33 d2 f7 f1 "
            "8b 44 24 14 f7 d8 8b f2 8d 14 49 2b c2 8b 54 24 58 89 74 24 18 03 e8"))

    def test_pet_and_foot_vtables_share_actual_rectangle_hold_point_and_invalidation_hooks(self):
        for table in (0x5B88C0, 0x5B92D8, 0x5BB078):
            for slot, target in [
                (0x28, 0x420C10), (0x2C, 0x4A8040), (0x38, 0x4A80A0),
                (0x44, 0x420840), (0x48, 0x4207B0), (0x4C, 0x4A7D00),
                (0x160, 0x420620), (0x208, 0x4A83A0), (0x228, 0x420970), (0x22C, 0x4209A0),
            ]:
                with self.subTest(table=table, slot=slot):
                    self.assertEqual(self.uint(table + slot), target)

    def test_actual_rectangle_setter_marks_geometry_and_clears_auxiliary_before_both_hooks(self):
        self.assertEqual(self.read(0x4A8046, 31), bytes.fromhex(
            "c6 86 cc 3b 00 00 01 89 86 b0 3b 00 00 89 86 b4 3b 00 00 "
            "89 86 b8 3b 00 00 89 86 bc 3b 00 00"))
        self.assertEqual(self.read(0x4A8069, 8), bytes.fromhex("8d be 40 01 00 00 6a 01"))
        self.assertEqual(self.read(0x4A8071, 22), bytes.fromhex(
            "8b 08 89 0f 8b 50 08 89 57 08 8b 48 04 89 4f 04 8b 50 0c 89 57 0c"))
        self.assert_virtual_call(0x4A808B, 0, 0x4C)
        self.assert_virtual_call(0x4A8092, 2, 0x208)

    def test_hold_setter_invalidates_and_returns_fresh_midpoint_after_bounds_hook(self):
        self.assertEqual(self.read(0x4A80A8, 31), bytes.fromhex(
            "c6 86 cc 3b 00 00 01 89 86 b0 3b 00 00 89 86 b4 3b 00 00 "
            "89 86 b8 3b 00 00 89 86 bc 3b 00 00"))
        self.assertEqual(self.read(0x4A80D9, 10), bytes.fromhex("6a 01 8d 04 2b 99 2b c2 8b f8"))
        self.assert_virtual_call(0x4A812E, 0, 0x4C)
        self.assert_virtual_call(0x4A8135, 2, 0x208)
        self.assertEqual(self.read(0x4A813B, 14), bytes.fromhex(
            "8b 86 48 01 00 00 8b 8e 40 01 00 00 03 c1"))
        self.assertEqual(self.read(0x4A8164, 10), bytes.fromhex("d1 f9 d1 f8 89 0a 5e 89 42 04"))
        self.assertEqual(self.read(0x4A8172, 3), bytes.fromhex("c2 0c 00"))

    def test_actor_invalidation_casts_host_to_alposprite_and_forwards_new_rect_then_old_regions(self):
        name = b".?AVAlpoSprite@@\0"
        self.assertEqual(self.read(0x63BFB0 + 8, len(name)), name)
        self.assertEqual(self.read(0x4A7D13, 10), bytes.fromhex("68 b0 bf 63 00 68 30 bf 63 00"))
        self.assert_call(0x4A7D20, 0x59430C)
        self.assertEqual(self.read(0x4A7D30, 11), bytes.fromhex("8a 86 3c 01 00 00 53 84 c0 74 6a"))
        self.assert_virtual_call(0x4A7D6F, 0, 0x28)
        self.assert_virtual_call(0x4A7D75, 5, 0x48)
        self.assertEqual(self.read(0x4A7DD0, 6), bytes.fromhex("81 c6 60 01 00 00"))
        self.assert_virtual_call(0x4A7DDA, 2, 0x44)
        self.assertEqual(self.read(0x4208BC, 5), bytes.fromhex("8b 4e 2c 85 c9"))
        self.assertEqual(self.read(0x4208CE, 3), bytes.fromhex("8b 46 04"))
        self.assert_call(0x4208F2, 0x47B240)
        self.assertEqual(self.read(0x4208F7, 6), bytes.fromhex("43 83 c7 10 eb bf"))

    def test_root_actor_invalidation_sets_local_flags_instead_of_forwarding_regions(self):
        self.assertEqual(self.read(0x4A7DE4, 22), bytes.fromhex(
            "8a 44 24 08 b1 01 84 c0 74 06 88 8e 37 01 00 00 88 8e 3c 01 00 00"))

    def test_actor_bounds_gate_and_scene_identity_choose_area_or_game_rectangle(self):
        self.assertEqual(self.read(0x420620, 7), bytes.fromhex("8a 81 65 36 00 00 c3"))
        self.assert_virtual_call(0x4A83AB, 0, 0x160)
        self.assertEqual(self.read(0x4A83B1, 8), bytes.fromhex("84 c0 0f 84 1d 02 00 00"))
        self.assertEqual(self.read(0x4A83C9, 10), bytes.fromhex("68 98 3c 64 00 68 30 bf 63 00"))
        self.assert_call(0x4A83D6, 0x59430C)
        self.assertEqual(self.read(0x4A83E6, 9), bytes.fromhex("a1 20 a8 66 00 85 c0 74 4b"))
        self.assert_call(0x4A83F4, 0x4E0950)
        self.assertEqual(self.read(0x4E0980, 5), bytes.fromhex("a1 54 ab 66 00"))
        self.assertEqual(self.read(0x4A8403, 2), bytes.fromhex("3b f1"))
        self.assertEqual(self.read(0x4A8421, 4), bytes.fromhex("84 db 74 15"))
        self.assert_virtual_call(0x4A8432, 0, 0xF0)
        self.assert_call(0x4A843A, 0x4783F0)

    def test_actor_bounds_correct_right_bottom_left_top_then_reinvalidate_and_translate_auxiliary(self):
        self.assert_virtual_call(0x4A8467, 0, 0x28)
        self.assert_virtual_call(0x4A8489, 0, 0x228)
        for address, expected in [
            (0x4A84D9, "3b f8 7e 10"), (0x4A84F1, "3b e8 7e 14"),
            (0x4A850D, "3b d8 7d 10"), (0x4A8529, "3b d0 7d 10"),
        ]:
            self.assertEqual(self.read(address, 4), bytes.fromhex(expected))
        self.assertEqual(self.read(0x4A8549, 7), bytes.fromhex("c6 86 cc 3b 00 00 01"))
        self.assert_call(0x4A8557, 0x4063A0)
        self.assert_virtual_call(0x4A8562, 2, 0x4C)
        self.assertEqual(self.read(0x4A8581, 4), bytes.fromhex("85 c0 74 51"))
        self.assertEqual(self.read(0x4A85A6, 11), bytes.fromhex("d1 f9 99 2b cb 2b c2 89 4c 24 10"))
        self.assertEqual(self.read(0x4A85B5, 4), bytes.fromhex("d1 f8 2b c7"))
        self.assert_call(0x4A85C2, 0x42C510)
        self.assert_virtual_call(0x4A85D0, 2, 0x22C)

    def test_auxiliary_getter_falls_back_to_actual_rectangle_only_for_all_zero_fields(self):
        self.assertEqual(self.read(0x420970, 14), bytes.fromhex(
            "8b 91 b0 3b 00 00 8d 81 b0 3b 00 00 85 d2"))
        self.assertEqual(self.read(0x420980, 26), bytes.fromhex(
            "8b 50 08 85 d2 75 13 8b 50 04 85 d2 75 0c 8b 50 0c 85 d2 75 05 8b 01 ff 60 28"))
        self.assertEqual(self.read(0x4209A0, 6), bytes.fromhex("8d 81 b0 3b 00 00"))
        self.assertEqual(self.read(0x4209AA, 22), bytes.fromhex(
            "8b 11 89 10 8b 51 08 89 50 08 8b 51 04 89 50 04 8b 49 0c 89 48 0c"))

    def test_foot_constructor_explicitly_disables_the_shared_bounds_hook(self):
        self.assertEqual(self.read(0x4E815E, 2), bytes.fromhex("33 db"))
        self.assertEqual(self.read(0x4E81DC, 6), bytes.fromhex("88 9e 65 36 00 00"))

    def test_post_geometry_positional_request_and_scene_constraints_precede_rectangle_publication(self):
        self.assertEqual(self.read(0x485235, 10), bytes.fromhex("8a 86 c4 2d 00 00 84 c0 74 0c"))
        self.assert_call(0x485246, 0x4816F0)
        self.assert_virtual_call(0x4852C3, 2, 0x34)
        self.assertEqual(self.read(0x4852C8, 6), bytes.fromhex("89 8e d0 01 00 00"))
        self.assertEqual(self.read(0x4852D1, 6), bytes.fromhex("89 96 d4 01 00 00"))
        self.assertEqual(self.read(0x4852D7, 10), bytes.fromhex("8b 86 ec 32 00 00 85 c0 75 20"))
        self.assert_virtual_call(0x4852EA, 0, 0xE4)
        self.assert_virtual_call(0x4852FB, 2, 0xF0)
        self.assert_virtual_call(0x48530A, 2, 0x2C)
        for table in (0x5B7E28, 0x5B88C0, 0x5B92D8):
            self.assertEqual(self.uint(table + 0xE4), 0x485E20)
            self.assertEqual(self.uint(table + 0xF0), 0x4861D0)
            self.assertEqual(self.uint(table + 0x2C), 0x4A8040)
        self.assert_virtual_call(0x4A808B, 0, 0x4C)
        self.assert_virtual_call(0x4A8092, 2, 0x208)

    def test_completed_primary_queue_rebuilds_alignment_tail_only_after_rectangle_publication(self):
        self.assert_virtual_call(0x48530A, 2, 0x2C)
        self.assertEqual(self.read(0x485311, 5), bytes.fromhex("f6 c3 01 74 16"))
        self.assertEqual(self.read(0x485318, 11), bytes.fromhex(
            "68 63 00 00 40 68 03 00 00 40 56"))
        self.assert_virtual_call(0x485323, 1, 0x90)

    def test_alignment_and_throw_use_distinct_two_level_dispatch_cases(self):
        self.assertEqual(self.read(0x4827C7, 13), bytes.fromhex(
            "8a 88 50 54 48 00 ff 24 8d 60 53 48 00"))
        for opcode, case, handler in [(3, 3, 0x483849), (4, 4, 0x484660),
                                     (5, 5, 0x484701), (6, 0, 0x48272F),
                                     (7, 6, 0x484720), (0x62, 58, 0x483F21),
                                     (0x63, 0, 0x48272F)]:
            self.assertEqual(self.read(0x485450 + opcode, 1), bytes([case]))
            self.assertEqual(self.uint(0x485360 + case * 4), handler)
        self.assertEqual(self.read(0x483F23, 17), bytes.fromhex(
            "c6 44 24 13 01 89 86 58 03 00 00 89 86 a0 02 00 00"))
        self.assertEqual(self.read(0x48532C, 4), bytes.fromhex("8a 44 24 12"))
        self.assert_call(0x48533B, 0x4817A0)
        self.assertEqual(self.read(0x485340, 4), bytes.fromhex("8a 44 24 13"))
        self.assert_call(0x48534F, 0x481490)

    def test_completion_builder_uses_current_queue_and_does_not_append_endpos(self):
        for table in (0x5B88C0, 0x5B92D8):
            self.assertEqual(self.uint(table + 0x90), 0x481340)
            self.assertEqual(self.uint(table + 0xA4), 0x481020)
        self.assertEqual(self.read(0x481382, 6), bytes.fromhex("8b 81 18 34 00 00"))
        self.assert_virtual_call(0x481391, 2, 0xA4)
        self.assert_call(0x48102C, 0x48D730)
        self.assertEqual(self.read(0x48130C + 0x30, 1), bytes([3]))
        self.assertEqual(self.uint(0x4812F8 + 3 * 4), 0x4812F1)
        self.assertEqual(self.read(0x4812F1, 7), bytes.fromhex("5f 5e 5d 5b c2 0c 00"))
        self.assertEqual(self.read(0x4812D2, 3), bytes.fromhex("89 04 91"))

    def test_queue_compaction_subtracts_consumed_words_and_resets_only_cursor(self):
        self.assertEqual(self.read(0x48D731, 10), bytes.fromhex(
            "8b b9 98 00 00 00 85 ff 74 42"))
        self.assertEqual(self.read(0x48D747, 17), bytes.fromhex(
            "2b d7 56 85 d2 8d 34 b8 7e 0d 8b 3e 83 c6 04 89 38"))
        self.assertEqual(self.read(0x48D76A, 21), bytes.fromhex(
            "2b d0 c7 81 98 00 00 00 00 00 00 00 89 91 90 00 00 00 5e 5f c3"))

    def test_channel_alignment_setup_marks_pending_raw_targets_and_go_defers_work(self):
        self.assertEqual(self.read(0x469CF0, 14), bytes.fromhex(
            "8b 44 24 04 c6 41 7c 01 89 41 78 c2 04 00"))
        self.assertEqual(self.read(0x484720, 17), bytes.fromhex(
            "c7 86 c8 2d 00 00 f4 ff ff ff c6 86 c5 2d 00 00 01"))
        self.assert_call(0x48474E, 0x48D6C0)
        self.assert_call(0x48477D, 0x48D6C0)
        self.assert_call(0x484792, 0x4813A0)
        self.assert_call(0x4847A9, 0x469CF0)
        self.assertEqual(self.read(0x484701, 14), bytes.fromhex(
            "8a 86 c5 2d 00 00 84 c0 0f 84 20 e0 ff ff"))
        self.assertEqual(self.read(0x48470F, 12), bytes.fromhex(
            "c6 44 24 12 01 c6 86 c5 2d 00 00 00"))

    def test_positional_setup_reads_three_runtime_operands_and_cancels_invocation_deferral(self):
        for address in (0x48467C, 0x4846AC, 0x4846DC):
            self.assert_call(address, 0x48D6C0)
        for address, field in ((0x48468A, 0x2DC8), (0x4846BA, 0x2DCC), (0x4846EA, 0x2DD0)):
            self.assertEqual(self.read(address, 6), b"\x89\x86" + struct.pack("<I", field))
        self.assertEqual(self.read(0x4846F0, 12), bytes.fromhex(
            "c6 44 24 12 00 c6 86 c5 2d 00 00 01"))

    def test_positional_snapshot_uses_base_actor_copy_not_a_full_derived_pet_clone(self):
        for table in (0x5B88C0, 0x5B92D8):
            self.assertEqual(self.uint(table + 0x7C), 0x47C550)
            self.assertEqual(self.uint(table + 0x80), 0x47C5D0)
        self.assertEqual(self.read(0x47C56A, 5), bytes.fromhex("68 3c 34 00 00"))
        self.assert_call(0x47C589, 0x47BB50)
        self.assertEqual(self.read(0x47C59F, 13), bytes.fromhex(
            "c6 86 34 01 00 00 01 88 86 35 01 00 00"))
        self.assert_call(0x47C5AC, 0x47C5E0)
        self.assert_call(0x47C5D5, 0x47C5E0)
        self.assert_call(0x47C5EB, 0x48CE20)
        self.assertEqual(self.read(0x47C5F0, 19), bytes.fromhex(
            "b9 a9 0b 00 00 8d b5 cc 01 00 00 8d bb cc 01 00 00 f3 a5"))
        self.assertEqual(0x1CC + 0xBA9 * 4, 0x3070)

    def test_snapshot_copies_resource_references_and_both_ball_states_separately(self):
        self.assertEqual(self.read(0x47C603, 13), bytes.fromhex(
            "8b 85 80 30 00 00 8d 8b 74 30 00 00 50"))
        self.assert_call(0x47C610, 0x45ACA0)
        self.assert_call(0x47C622, 0x4512B0)
        self.assert_call(0x47C634, 0x4512B0)
        self.assert_call(0x47C646, 0x481E80)
        self.assertEqual(self.read(0x47C85A, 18), bytes.fromhex(
            "8b 8d 18 34 00 00 8d bb 00 34 00 00 89 8b 18 34 00 00"))

    def test_alignment_snapshot_shares_queues_and_pushes_then_restores_only_the_current_cursor(self):
        self.assertEqual(self.read(0x47C8A6, 43), bytes.fromhex(
            "8a 83 35 01 00 00 84 c0 74 24 8b ad 18 34 00 00 5f 5e "
            "8b 85 84 00 00 00 8b 95 98 00 00 00 40 89 85 84 00 00 00 89 54 85 5c 5d 5b"))
        self.assertEqual(self.read(0x47C90C, 52), bytes.fromhex(
            "8b 83 ec 32 00 00 8a 88 35 01 00 00 84 c9 74 24 8b 9b 18 34 00 00 5f 5e 5d "
            "8b 83 84 00 00 00 8b 4c 83 5c 48 89 8b 98 00 00 00 89 83 84 00 00 00 5b c2 04 00"))
        self.assert_call(0x47C8E1, 0x48D780)
        self.assert_call(0x47C947, 0x48D7F0)

    def test_snapshot_base_copy_restores_actual_rectangle_flags_and_region_collection_without_setter_hooks(self):
        self.assertEqual(self.read(0x48CE36, 12), bytes.fromhex(
            "8a 8e 37 01 00 00 88 8f 37 01 00 00"))
        self.assertEqual(self.read(0x48CE4E, 12), bytes.fromhex(
            "8a 86 3c 01 00 00 88 87 3c 01 00 00"))
        self.assertEqual(self.read(0x48CE66, 48), bytes.fromhex(
            "8b 96 40 01 00 00 89 97 40 01 00 00 8b 86 48 01 00 00 89 87 48 01 00 00 "
            "8b 8e 44 01 00 00 89 8f 44 01 00 00 8b 96 4c 01 00 00 89 97 4c 01 00 00"))
        self.assert_call(0x48CED5, 0x48D360)
        self.assert_call(0x48CEEA, 0x47B910)
        self.assertEqual(self.read(0x48CFF0, 7), bytes.fromhex("5f 5e 5d 5b c2 04 00"))

    def test_snapshot_destructor_does_not_destroy_shared_script_queues(self):
        self.assertEqual(self.read(0x47C2BB, 10), bytes.fromhex("8a 86 34 01 00 00 33 db 3a c3"))
        self.assertEqual(self.read(0x47C2CD, 6), bytes.fromhex("0f 85 ad 00 00 00"))
        self.assertEqual(self.read(0x47C2D4, 11), bytes.fromhex("8d be 00 34 00 00 bd 06 00 00 00"))
        self.assertEqual(self.read(0x47C2F3, 11), bytes.fromhex("8d be 1c 34 00 00 bd 05 00 00 00"))
        self.assert_call(0x47C427, 0x4ACBF0)
        self.assert_call(0x47C469, 0x4ACBF0)

    def test_positional_prediction_reuses_existing_snapshot_then_runs_exactly_count_primary_updates(self):
        self.assertEqual(self.read(0x481895, 25), bytes.fromhex(
            "8b 86 ec 32 00 00 85 c0 75 0f 8b 06 6a 01 8b ce ff 50 7c 89 86 ec 32 00 00"))
        self.assertEqual(self.read(0x4818B4, 10), bytes.fromhex("8b ce e8 05 0e 00 00 4f 75 f6"))
        self.assert_call(0x4818B6, 0x4826C0)
        self.assert_virtual_call(0x4818C2, 2, 0x28)
        self.assertEqual(self.read(0x481936, 43), bytes.fromhex(
            "8b 86 ec 32 00 00 3b c7 74 21 8b 16 50 8b ce ff 92 80 00 00 00 "
            "8b 8e ec 32 00 00 3b cf 74 0c 8b 01 6a 01 ff 10 89 be ec 32 00 00"))

    def test_snapshot_begin_reuses_one_actor_pointer_and_restore_deletes_it_instead_of_popping_a_stack(self):
        self.assertEqual(self.read(0x47C973, 28), bytes.fromhex(
            "8b 86 ec 32 00 00 85 c0 75 12 8b 4c 24 08 8b 06 51 8b ce ff 50 7c 89 86 ec 32 00 00"))
        self.assertEqual(self.read(0x47C9A3, 45), bytes.fromhex(
            "8b 86 ec 32 00 00 85 c0 74 23 8b 16 50 ff 92 80 00 00 00 "
            "8b 8e ec 32 00 00 85 c9 74 10 8b 01 6a 01 ff 10 c7 86 ec 32 00 00 00 00 00 00"))
        self.assertEqual(self.read(0x481940, 33), bytes.fromhex(
            "8b 16 50 8b ce ff 92 80 00 00 00 8b 8e ec 32 00 00 3b cf 74 0c "
            "8b 01 6a 01 ff 10 89 be ec 32 00 00"))

    def test_prediction_reads_live_point_key_before_restore_and_restored_targets_after_it(self):
        self.assertEqual(self.read(0x4818DC, 8), bytes.fromhex("8b 86 c8 2d 00 00 85 c0"))
        self.assert_virtual_call(0x481945, 2, 0x80)
        self.assertEqual(self.read(0x481961, 16), bytes.fromhex(
            "8b 8e cc 2d 00 00 8b 54 24 14 db 44 24 10 2b ca"))
        self.assertEqual(self.read(0x481971, 6), bytes.fromhex("8b 96 d0 2d 00 00"))

    def test_prediction_snapshot_restores_selector_cursor_inside_bulk_copy_not_the_external_random_stream(self):
        self.assertEqual(self.read(0x47C5F0, 19), bytes.fromhex(
            "b9 a9 0b 00 00 8d b5 cc 01 00 00 8d bb cc 01 00 00 f3 a5"))
        self.assertEqual(self.read(0x480720, 22), bytes.fromhex(
            "8b 96 c0 2d 00 00 8b 86 f4 33 00 00 8b 04 90 42 89 96 c0 2d 00 00"))
        self.assertTrue(0x1CC <= 0x2DC0 < 0x1CC + 0xBA9 * 4)
        self.assertGreater(0x33F4, 0x1CC + 0xBA9 * 4)
        self.assert_call(0x4833FB, 0x48D6C0)

    def test_snapshot_restores_saved_current_queue_before_popping_cursor_and_later_calls_reset_child_storage(self):
        self.assertEqual(self.read(0x47C85A, 18), bytes.fromhex(
            "8b 8d 18 34 00 00 8d bb 00 34 00 00 89 8b 18 34 00 00"))
        self.assertEqual(self.read(0x47C91C, 6), bytes.fromhex("8b 9b 18 34 00 00"))
        self.assertEqual(self.read(0x47F7D4, 15), bytes.fromhex(
            "8b 81 64 2d 00 00 40 33 d2 89 81 64 2d 00 00"))
        self.assertEqual(self.read(0x47F7E3, 25), bytes.fromhex(
            "8b 84 81 00 34 00 00 89 81 18 34 00 00 "
            "89 90 98 00 00 00 89 90 90 00 00 00"))

    def test_snapshot_shares_all_six_allocated_primary_queue_pointers_including_inactive_slots(self):
        self.assertEqual(self.read(0x47C86C, 22), bytes.fromhex(
            "8b cd 8b c7 2b cb ba 06 00 00 00 8b 34 01 89 30 83 c0 04 4a 75 f5"))

    def test_snapshot_copies_secondary_actor_metadata_but_shares_all_five_queue_pointers(self):
        self.assertEqual(self.read(0x47C5F0, 19), bytes.fromhex(
            "b9 a9 0b 00 00 8d b5 cc 01 00 00 8d bb cc 01 00 00 f3 a5"))
        for start, size in ((0x2D54, 4), (0x2D68, 20), (0x2D7C, 20), (0x2D90, 20), (0x2DB8, 5)):
            with self.subTest(field=hex(start)):
                self.assertTrue(0x1CC <= start < start + size <= 0x3070)
        self.assertEqual(self.read(0x47C882, 26), bytes.fromhex(
            "8d 83 1c 34 00 00 ba 05 00 00 00 89 44 24 14 "
            "8b 34 08 89 30 83 c0 04 4a 75 f5"))
        self.assertEqual(self.read(0x47C8B0, 6), bytes.fromhex("8b ad 18 34 00 00"))
        self.assertEqual(self.read(0x47C91C, 6), bytes.fromhex("8b 9b 18 34 00 00"))

    def test_child_calls_overwrite_shared_parent_metadata_and_return_without_resetting_its_cursor(self):
        self.assertEqual(self.read(0x47F7B0, 36), bytes.fromhex(
            "8b 81 18 34 00 00 8b 91 28 30 00 00 89 90 88 00 00 00 "
            "8b 81 18 34 00 00 8b 91 30 30 00 00 89 90 8c 00 00 00"))
        self.assertEqual(self.read(0x47F77D, 44), bytes.fromhex(
            "8b 84 81 00 34 00 00 89 81 18 34 00 00 8b 91 18 34 00 00 "
            "8b 80 88 00 00 00 89 81 28 30 00 00 8b 82 8c 00 00 00 "
            "89 81 30 30 00 00 c3"))

    def test_primary_loop_depth_counts_and_restart_cursors_live_inside_snapshot_bulk_range(self):
        self.assertEqual(self.read(0x482D96, 47), bytes.fromhex(
            "8b 8e c0 2f 00 00 41 8b c1 89 8e c0 2f 00 00 89 bc 86 98 2f 00 00 "
            "8b 8e 18 34 00 00 8b 96 c0 2f 00 00 8b 81 98 00 00 00 89 84 96 c4 2f 00 00"))
        for field in (0x2F98, 0x2FC0, 0x2FC4, 0x2FEC):
            self.assertTrue(0x1CC <= field < 0x3070)
        self.assertEqual(self.read(0x47C8B0, 33), bytes.fromhex(
            "8b ad 18 34 00 00 5f 5e 8b 85 84 00 00 00 8b 95 98 00 00 00 "
            "40 89 85 84 00 00 00 89 54 85 5c 5d 5b"))

    def test_compaction_subtracts_saved_cursor_without_clamping_after_a_shared_queue_rewrite(self):
        self.assertEqual(self.read(0x48D747, 10), bytes.fromhex("2b d7 56 85 d2 8d 34 b8 7e 0d"))
        self.assertEqual(self.read(0x48D76A, 18), bytes.fromhex(
            "2b d0 c7 81 98 00 00 00 00 00 00 00 89 91 90 00 00 00"))
        self.assertEqual(self.read(0x47C930, 12), bytes.fromhex(
            "89 8b 98 00 00 00 89 83 84 00 00 00"))

    def test_positional_prediction_selects_ball_screen_point_midpoint_or_zero_for_negative_keys(self):
        self.assert_call(0x481902, 0x455140)
        self.assert_call(0x455147, 0x4564B0)
        self.assertEqual(self.read(0x45515B, 9), bytes.fromhex("0f bf 3c 11 0f bf 10 2b fa"))
        self.assertEqual(self.read(0x45516A, 8), bytes.fromhex("03 fe 8b 74 24 0c 89 3e"))
        self.assertEqual(self.read(0x455178, 16), bytes.fromhex(
            "0f bf 4c 39 02 0f bf 78 02 2b cf 8b 7a 04 03 cf"))
        self.assertEqual(self.read(0x48190B, 43), bytes.fromhex(
            "83 f8 f5 75 1c 8d 04 11 99 2b c2 d1 f8 89 44 24 14 "
            "8d 04 1f 99 2b c2 d1 f8 89 44 24 18 33 ff eb 0a 33 ff 89 7c 24 14 89 7c 24 18"))

    def test_positional_initialization_wraps_target_subtraction_and_stores_float32_after_dividing(self):
        self.assertEqual(self.read(0x48196B, 6), bytes.fromhex("db 44 24 10 2b ca"))
        self.assertEqual(self.read(0x48197F, 13), bytes.fromhex(
            "db 44 24 1c 2b d0 c6 86 c4 2d 00 00 01"))
        self.assertEqual(self.read(0x481990, 30), bytes.fromhex(
            "89 be e0 2d 00 00 d8 f1 89 be dc 2d 00 00 89 be e4 2d 00 00 "
            "89 ae e8 2d 00 00 d9 9e d4 2d"))
        self.assertEqual(self.read(0x4819AA, 18), bytes.fromhex(
            "d9 9e d4 2d 00 00 db 44 24 20 d8 f1 d9 9e d8 2d 00 00"))

    def test_pending_fudger_alignment_resets_accumulators_and_preserves_reversed_linear_difference(self):
        self.assertEqual(self.read(0x469D06, 5), bytes.fromhex("38 4e 7c 74 4c"))
        self.assertEqual(self.read(0x469D0F, 12), bytes.fromhex(
            "89 8e 88 00 00 00 89 86 80 00 00 00"))
        self.assertEqual(self.read(0x469D1F, 15), bytes.fromhex(
            "88 4e 7c 89 8e 84 00 00 00 89 8e 8c 00 00 00"))
        self.assertEqual(self.read(0x469D36, 8), bytes.fromhex("8b 4e 20 8b 46 78 2b c8"))
        self.assertEqual(self.read(0x469D42, 21), bytes.fromhex(
            "db 44 24 04 c7 46 08 04 00 00 00 da 74 24 0c dd 9e 90 00 00 00"))
        self.assertEqual(self.read(0x469D5C, 8), bytes.fromhex("8b 56 78 8b 46 20 52 50"))
        self.assert_call(0x469D64, 0x490730)

    def test_deferred_alignment_scan_samples_frame_tokens_skips_operands_and_stops_at_boundaries(self):
        self.assertEqual(self.read(0x4817E1, 7), bytes.fromhex("3d 2f 00 00 40 75 07"))
        self.assert_call(0x4817E8, 0x48D6C0)
        for address, opcode in [(0x4817F6, 6), (0x4817FD, 1), (0x481804, 2)]:
            self.assertEqual(self.read(address, 5), bytes([0x3D]) + struct.pack("<I", 0x40000000 + opcode))
        self.assertEqual(self.read(0x48180B, 10), bytes.fromhex("3d 00 00 00 40 7d 03 45 eb 18"))
        self.assertEqual(self.read(0x481815, 12), bytes.fromhex(
            "8d 0c 40 c1 e1 04 8b 91 e0 1a 64 00"))
        self.assert_call(0x481828, 0x48D680)
        self.assertEqual(self.read(0x48183F, 4), bytes.fromhex("3b ca 7f 89"))

    def test_deferred_alignment_restores_cursor_before_initializing_all_fifty_nine_channels(self):
        self.assertEqual(self.read(0x4817C1, 11), bytes.fromhex(
            "41 89 88 84 00 00 00 89 54 88 5c"))
        self.assertEqual(self.read(0x481853, 19), bytes.fromhex(
            "8b 54 88 5c 49 85 ed 89 90 98 00 00 00 89 88 84 00 00 00"))
        self.assertEqual(self.read(0x481866, 17), bytes.fromhex(
            "0f 8e 52 01 00 00 8d be e0 01 00 00 bb 3b 00 00 00"))
        self.assert_call(0x48187A, 0x469D00)
        self.assertEqual(self.read(0x48187F, 9), bytes.fromhex("81 c7 b8 00 00 00 4b 75 ef"))
        self.assertEqual(self.read(0x481888, 13), bytes.fromhex(
            "83 be c8 2d 00 00 f4 0f 84 29 01 00 00"))

    def test_cartesian_cache_starts_empty_and_scans_valid_slots_in_index_order(self):
        self.assertEqual(self.read(0x453953, 2), bytes.fromhex("33 db"))
        for address, field in [(0x4539FA, 0x7B28), (0x453A00, 0x7B2C)]:
            self.assertEqual(self.read(address, 6), bytes([0x89, 0x9E]) + struct.pack("<I", field))
        self.assertEqual(self.read(0x4543C0, 10),
                         bytes([0xC7, 0x85]) + struct.pack("<II", 0x130, 0))
        self.assertEqual(self.read(0x4564F7, 2), bytes.fromhex("33 c0"))
        self.assertEqual(self.read(0x456506, 6), bytes([0x8B, 0x8E]) + struct.pack("<I", 0x120))
        self.assertEqual(self.read(0x45650C, 4), bytes.fromhex("85 c9 74 11"))
        self.assertEqual(self.read(0x45652A, 5), bytes.fromhex("40 03 f1 3b c1"))

    def test_normal_fudgers_write_head_packet_consumed_by_cartesian_rotation(self):
        self.assertEqual(self.read(0x485B86, 6), bytes([0x8B, 0x86]) + struct.pack("<I", 0x2D5C))
        self.assertEqual(self.read(0x485B8C, 8), bytes.fromhex("85 c0 0f 85 7b 02 00 00"))
        for address, field in [(0x485BC0, 0x320C), (0x485BE9, 0x3210), (0x485C12, 0x3214)]:
            self.assertEqual(self.read(address, 6), bytes([0x89, 0x86]) + struct.pack("<I", field))
        self.assertEqual(self.read(0x456A1A, 3), bytes.fromhex("8d 4b 54"))
        self.assert_call(0x456A26, 0x456170)

    def test_eye_outputs_use_left_slant_60_right_slant_64_but_reversed_closure_order(self):
        for address, field in [(0x485C3B, 0x3218), (0x485C64, 0x321C),
                               (0x485C8D, 0x322C), (0x485CB6, 0x3228)]:
            self.assertEqual(self.read(address, 6), bytes([0x89, 0x86]) + struct.pack("<I", field))
        self.assertEqual(self.read(0x45A0EF, 18),
                         bytes.fromhex("3b 88 a4 08 00 00 75 05 8b 7f 60 eb 05 8b 7f 64 f7 df"))
        self.assertEqual(self.read(0x459BD2, 18),
                         bytes.fromhex("3b d1 75 08 8b 45 10 8b 40 74 eb 06 8b 4d 10 8b 41 70"))

    def test_iris_output_storage_matches_draw_mode_and_offset_fields(self):
        for address, field in [(0x485CDF, 0x3238), (0x485D08, 0x323C)]:
            self.assertEqual(self.read(address, 6), bytes([0x89, 0x86]) + struct.pack("<I", field))
        self.assertEqual(self.read(0x480C9E, 10),
                         bytes([0xC7, 0x86]) + struct.pack("<II", 0x3240, 1))
        self.assertEqual(self.read(0x459C4F, 6), bytes.fromhex("8b 92 88 00 00 00"))
        self.assertEqual(self.read(0x459C6A, 6), bytes.fromhex("03 82 80 00 00 00"))
        self.assertEqual(self.read(0x459C70, 6), bytes.fromhex("03 8a 84 00 00 00"))

    def test_cartesian_misses_advance_round_robin_but_hits_only_set_selected_slot(self):
        self.assertEqual(self.read(0x456535, 15),
                         bytes.fromhex("8b 95 2c 7b 00 00 42 8b c2 89 95 2c 7b 00 00"))
        self.assertEqual(self.read(0x456544, 14),
                         bytes.fromhex("3b c1 7c 0a c7 85 2c 7b 00 00 00 00 00 00"))
        self.assertEqual(self.read(0x45655D, 6), bytes([0x89, 0x85]) + struct.pack("<I", 0x7B28))
        self.assertEqual(self.read(0x456733, 13),
                         bytes.fromhex("89 85 28 7b 00 00 8b 8c 85 cc 10 00 00"))

    def test_cartesian_copies_key_before_generation_can_rewrite_transform(self):
        self.assertEqual(self.read(0x456558, 5), bytes([0xB9]) + struct.pack("<I", 0x4D))
        self.assertEqual(self.read(0x456575, 14),
                         bytes.fromhex("8b 90 e4 00 00 00 f3 a5 89 90 e4 00 00 00"))
        self.assertEqual(self.read(0x4565AE, 10),
                         bytes([0xC7, 0x80]) + struct.pack("<II", 0x120, 1))
        self.assert_call(0x456A87, 0x4562A0)
        self.assertEqual(self.read(0x456A8C, 3), bytes.fromhex("89 43 4c"))

    def test_explicit_cache_invalidation_clears_validity_without_resetting_cursor(self):
        self.assertEqual(self.read(0x4545B0, 39), bytes.fromhex(
            "81 c1 cc 10 00 00 ba 04 00 00 00 8b 01 83 c1 04 83 c0 10 4a "
            "c7 80 20 01 00 00 00 00 00 00 c7 00 ff ff ff ff 75 e5 c3"))

    def test_native_bounds_skip_inactive_groups_and_omissions_not_whisker_roles(self):
        self.assertEqual(self.read(0x456CA3, 6), bytes([0x3B, 0x8D]) + struct.pack("<I", 0x150))
        self.assertEqual(self.read(0x456CB5, 7), bytes([0x8B, 0x94, 0x29]) + struct.pack("<I", 0x9CC))
        self.assertEqual(self.read(0x456CBE, 2), bytes([0x0F, 0x8E]))
        self.assertEqual(self.read(0x456CCE, 8), bytes([0x80, 0xBC, 0x11]) + struct.pack("<I", 0x35CC) + b"\0")
        self.assertEqual(self.read(0x456CD6, 2), bytes([0x75, 0x456D55 - 0x456CD8]))
        self.assertEqual(self.read(0x640EC0, 12), b"[Omissions]\0")
        self.assertEqual(self.read(0x470ED7, 5), bytes([0x68]) + struct.pack("<I", 0x640EC0))
        self.assertEqual(self.read(0x470EE7, 6), bytes([0x8D, 0x9D]) + struct.pack("<I", 0x35CC))

    def test_secondary_pair_reuses_scratch_and_rotates_wide_deltas_before_short_addition(self):
        self.assertEqual(self.read(0x455987, 6), bytes([0x8B, 0x83]) + struct.pack("<I", 0x7B34))
        self.assertEqual(self.read(0x455991, 4), bytes([0x3B, 0xC5, 0x74, 0x4559E1 - 0x455995]))
        self.assertEqual(self.read(0x455BA6, 2), bytes([0x2B, 0xCF]))
        self.assertEqual(self.read(0x455BAB, 2), bytes([0x2B, 0xC7]))
        self.assertEqual(self.read(0x455BB5, 2), bytes([0x2B, 0xD7]))
        self.assertEqual(self.read(0x455BD4, 2), bytes([0x75, 0x455C09 - 0x455BD6]))
        self.assert_call(0x455BFD, 0x456070)
        self.assertEqual(self.read(0x455C15, 5), bytes([0x66, 0x01, 0x4C, 0x02, 0x0E]))
        self.assertEqual(self.read(0x455C2D, 4), bytes([0x66, 0x01, 0x50, 4]))

    def test_primary_frame_uses_required_lookup_while_secondary_slots_gate_before_optional_lookup(self):
        self.assertEqual(self.read(0x4565B8, 3), bytes.fromhex("8b 13 52"))
        self.assert_call(0x4565BB, 0x451F80)
        self.assertEqual(self.read(0x4565CC, 17),
                         bytes.fromhex("8b 07 85 c0 7c 49 8b 4f 14 85 c9 7c 42 3b c1 74 3e"))
        self.assertEqual(self.read(0x4565DD, 3), bytes.fromhex("6a 00 50"))
        self.assert_call(0x4565E2, 0x451EF0)
        self.assertEqual(self.read(0x4565E7, 4), bytes.fromhex("85 c0 74 30"))
        self.assert_call(0x4565F3, 0x451EF0)
        self.assertEqual(self.read(0x4565F8, 4), bytes.fromhex("85 c0 74 1f"))

    def test_resource_lookup_searches_linked_ranges_and_can_return_null_without_throwing(self):
        self.assertEqual(self.read(0x451EF8, 22), bytes.fromhex(
            "8b 90 58 01 00 00 3b f2 7c 0c 8b b8 54 01 00 00 03 fa 3b f7 7c 60"))
        self.assertEqual(self.read(0x451F0E, 15),
                         bytes.fromhex("8b 40 04 3b c1 75 e3 8a 44 24 10 84 c0 74 4f"))
        self.assertEqual(self.read(0x451F6C, 7), bytes.fromhex("33 c0 5f 5e c2 08 00"))

    def test_secondary_plain_frames_write_reference_target_slots_and_completion_clears_both(self):
        self.assertEqual(self.read(0x484D22, 6), bytes([0x8D, 0xBE]) + struct.pack("<I", 0x341C))
        self.assertEqual(self.read(0x485110, 18), bytes.fromhex(
            "8b 87 4c f9 ff ff 89 87 50 fe ff ff 89 af 64 fe ff ff"))
        self.assertEqual(self.read(0x484D90, 15), bytes.fromhex(
            "83 c8 ff 89 87 64 fe ff ff 89 87 50 fe ff ff"))
        self.assertEqual(self.read(0x485145, 6), bytes([0x8D, 0x86]) + struct.pack("<I", 0x3294))
        self.assertEqual(self.read(0x48514D, 8), bytes.fromhex("8a 90 24 fb ff ff 88 10"))

    def test_secondary_sizes_use_area_16_maxima_and_emit_nonzero_accumulators_as_shorts(self):
        self.assertEqual(self.read(0x455A29, 2), bytes([0x29, 0x16]))
        self.assertEqual(self.read(0x455A45, 4), bytes([0x01, 0x54, 0x8C, 0x58]))
        self.assertEqual(self.read(0x455B00, 5), bytes([0x83, 0x7C, 0x81, 0x74, 0x10]))
        self.assertEqual(self.read(0x455B4A, 2), bytes([0x03, 0xCA]))
        self.assertEqual(self.read(0x455EA2, 3), bytes([0x83, 0x3A, 0]))
        self.assertEqual(self.read(0x455EAA, 3), bytes([0x66, 0x8B, 0x3A]))
        self.assertEqual(self.read(0x455EAD, 4), bytes([0x66, 0x89, 0x79, 2]))

    def test_secondary_tongue_correction_uses_jaw_basis_and_integer_size_weight(self):
        for address, field in [(0x455C60, 0x89E), (0x455C8E, 0x880), (0x455C94, 0x884)]:
            self.assertEqual(self.uint(address + 2), field)
        self.assert_call(0x455D58, 0x456070)
        self.assertEqual(self.read(0x455D96, 4), bytes([0xF7, 0x7C, 0x24, 0x48]))
        self.assertEqual(self.read(0x455D9A, 4), bytes([0x2B, 0x6C, 0x24, 0x38]))
        self.assertEqual(self.read(0x455DA0, 5), bytes([0xB8]) + struct.pack("<I", 0x51EB851F))
        self.assertEqual(self.read(0x455DB6, 2), bytes([0x03, 0xD0]))
        self.assertEqual(self.read(0x48B0B6, 6), bytes([0x88, 0x86]) + struct.pack("<I", 0x89E))

    def test_frame_rect_compares_state_before_dispatching_glue(self):
        self.assertEqual(self.read(0x454B61, 5), bytes([0xB9]) + struct.pack("<I", 0x39))
        self.assertEqual(self.read(0x454B70, 2), bytes([0xF3, 0xA7]))
        self.assertEqual(self.read(0x454B72, 6), bytes([0x0F, 0x84]) + struct.pack("<i", 0x454C6C - 0x454B78))
        self.assertEqual(self.read(0x454B78, 6), bytes([0x8B, 0x8B]) + struct.pack("<I", 0xA0))
        self.assertEqual(self.read(0x454B80, 2), bytes([0x7C, 0x454B9B - 0x454B82]))
        self.assert_call(0x454B8C, 0x454C80)
        self.assertEqual(self.read(0x454B98, 3), bytes([0xC2, 12, 0]))

    def test_secondary_loop_skips_inactive_references_and_reads_one_plain_word_per_slot(self):
        self.assertEqual(self.read(0x484D2C, 14), bytes.fromhex(
            "8b 87 4c f9 ff ff 85 c0 0f 8c e8 03 00 00"))
        self.assertEqual(self.read(0x484D3C, 16), bytes.fromhex(
            "8b 81 90 00 00 00 8b 91 98 00 00 00 3b c2 7f 6c"))
        self.assertEqual(self.read(0x484DC4, 3), bytes.fromhex("8b 2c 82"))
        self.assertEqual(self.read(0x484DD8, 7), bytes.fromhex("40 89 81 98 00 00 00"))
        self.assertEqual(self.read(0x484DDF, 12), bytes.fromhex(
            "81 fd 00 00 00 40 0f 8c 25 03 00 00"))
        self.assertEqual(self.read(0x48511C, 6), bytes.fromhex("89 af 64 fe ff ff"))
        self.assertEqual(self.read(0x485128, 6), bytes.fromhex("43 83 c7 04 3b d8"))

    def test_secondary_entry_exhaustion_decrements_repeat_and_clears_reference_action_and_flag(self):
        self.assertEqual(self.read(0x484D4C, 17), bytes.fromhex(
            "8b 87 74 f9 ff ff 48 85 c0 89 87 74 f9 ff ff 7e 33"))
        self.assertEqual(self.read(0x484D90, 35), bytes.fromhex(
            "83 c8 ff 89 87 64 fe ff ff 89 87 50 fe ff ff "
            "89 87 4c f9 ff ff 89 87 60 f9 ff ff c6 84 33 b8 2d 00 00 00"))
        self.assertEqual(self.read(0x485145, 6), bytes.fromhex("8d 86 94 32 00 00"))
        self.assertEqual(self.read(0x48514D, 8), bytes.fromhex("8a 90 24 fb ff ff 88 10"))

    def test_secondary_repeat_999_is_restored_and_restarts_action_selection_not_cursor(self):
        self.assertEqual(self.read(0x484D5D, 17), bytes.fromhex(
            "3d e6 03 00 00 75 0a c7 87 74 f9 ff ff e7 03 00 00"))
        self.assertEqual(self.read(0x484D7C, 7), bytes.fromhex("6a ff 53 50 6a ff 51"))
        self.assert_virtual_call(0x484D85, 2, 0xB8)
        self.assertEqual(self.uint(0x5B7E28 + 0xB8), 0x480690)
        self.assertEqual(self.read(0x480701, 9), bytes.fromhex("8b 44 24 10 83 f8 ff 75 2c"))
        self.assertEqual(self.read(0x48072C, 3), bytes.fromhex("8b 04 90"))
        self.assertEqual(self.read(0x480761, 3), bytes.fromhex("f7 7f 04"))

    def test_secondary_variant_selector_wraps_before_read_and_increments_once(self):
        self.assertEqual(self.read(0x48070A, 22), bytes.fromhex(
            "81 be c0 2d 00 00 96 00 00 00 7c 0a c7 86 c0 2d 00 00 00 00 00 00"))
        self.assertEqual(self.read(0x480720, 22), bytes.fromhex(
            "8b 96 c0 2d 00 00 8b 86 f4 33 00 00 8b 04 90 42 89 96 c0 2d 00 00"))
        self.assertEqual(self.read(0x480760, 4), bytes.fromhex("99 f7 7f 04"))
        self.assertEqual(self.read(0x480788, 18), bytes.fromhex(
            "85 d2 8b 49 1c 8d 3c 8b 7e 08 8b 07 4a 8d 3c 87 75 f8"))

    def test_layered_action_dispatch_resolves_all_three_operands_before_calling_the_secondary_start(self):
        index = self.read(0x485450 + 0x2A, 1)[0]
        self.assertEqual(self.uint(0x485360 + index * 4), 0x482E4B)
        for address in (0x482E68, 0x482E97, 0x482EC5):
            self.assert_call(address, 0x48D6C0)
        self.assertEqual(self.read(0x482ED3, 17), bytes.fromhex(
            "8b 16 6a ff 50 57 6a ff 53 8b ce ff 92 b8 00 00 00"))
        for vtable in (0x5B7E28, 0x5B88C0, 0x5B92D8):
            self.assertEqual(self.uint(vtable + 0xB8), 0x480690)

    def test_layered_start_gates_zero_repeats_then_sets_action_and_count_without_positive_count_test(self):
        self.assertEqual(self.read(0x480694, 48), bytes.fromhex(
            "8b 86 c4 33 00 00 85 c0 0f 84 71 01 00 00 "
            "8b 4c 24 14 85 c9 0f 84 65 01 00 00 8b 44 24 18 "
            "89 8c 86 90 2d 00 00 8b 4c 24 0c 89 8c 86 7c 2d 00 00"))
        self.assertEqual(self.read(0x4807FB, 26), bytes.fromhex(
            "8b 84 9e 68 2d 00 00 5f 85 c0 5d 7d 0b "
            "c7 84 9e 68 2d 00 00 00 00 00 00 5e 5b"))

    def test_layered_start_prepares_a_base_prefix_on_secondary_stack_and_restores_primary_stack(self):
        self.assertEqual(self.read(0x48079A, 97), bytes.fromhex(
            "8b 44 24 20 8b 16 8b 9e 18 34 00 00 8b ae 64 2d 00 00 "
            "8b 8c 86 1c 34 00 00 68 63 00 00 40 50 8b 44 24 2c 50 "
            "68 3e 00 00 40 56 89 8e 18 34 00 00 ff 92 90 00 00 00 "
            "8b 16 89 9e 18 34 00 00 8b 5c 24 34 83 c4 14 89 ae 64 2d 00 00 "
            "83 c7 04 8b 84 9e 1c 34 00 00 8b ce 50 6a 00 57 ff 92 a4 00 00 00"))

    def test_script_selector_fills_150_dwords_from_shifted_imported_rand_samples(self):
        self.assertEqual(self.read(0x47CBFB, 6), bytes.fromhex("8b 3d a8 73 5a 00"))
        self.assertEqual(self.read(0x400000 + self.uint(0x5A73A8) + 2, 5), b"rand\0")
        self.assertEqual(self.read(0x47CC01, 6), bytes.fromhex("89 86 f4 33 00 00"))
        self.assertEqual(self.read(0x47CC07, 28), bytes.fromhex(
            "33 ed ff d7 8b 8e f4 33 00 00 83 c5 04 c1 f8 02 "
            "89 44 29 fc 81 fd 58 02 00 00 7c e6"))

    def test_script_selector_cursor_reset_uses_a_separate_shifted_draw_modulo_150(self):
        self.assertEqual(self.read(0x47D94B, 15), bytes.fromhex(
            "ff 15 a8 73 5a 00 c1 f8 02 99 b9 96 00 00 00"))
        self.assertEqual(self.read(0x47D960, 2), bytes.fromhex("f7 f9"))
        self.assertEqual(self.read(0x47D96D, 6), bytes.fromhex("89 93 c0 2d 00 00"))

    def test_selector_cursor_reset_precedes_script_file_loading_on_verified_call_paths(self):
        self.assertEqual(self.read(0x47D910, 3), bytes.fromhex("55 8b ec"))
        self.assertEqual(self.read(0x47D92D, 2), bytes.fromhex("8b d9"))
        self.assertEqual(self.read(0x47D9D3, 12), bytes.fromhex(
            "8b 55 08 6a 01 56 68 9c b7 63 00 52"))
        self.assertEqual(self.read(0x63B79C, 3), b"rb\0")
        self.assert_call(0x47D9E6, 0x441CE0)
        self.assert_call(0x47DA2E, 0x441CE0)
        warning = b'#####WARNING:  Child script file "%s"'
        self.assertEqual(self.read(0x643804, len(warning)), warning)
        for address in (0x4CB2C4, 0x4D1B52, 0x4EC47D):
            with self.subTest(address=hex(address)):
                self.assert_call(address, 0x47D910)
        # Two callers initialize geometry/table storage before loading scripts.
        self.assert_call(0x4CB2B5, 0x47C9F0)
        self.assert_call(0x4EC468, 0x47C9F0)
        self.assertEqual(self.uint(0x4CB2BD + 1), 0x649588)
        self.assertEqual(self.read(0x649588, 26), b"\\ptzfiles\\mouse\\mouse.scp\0")

    def test_native_operand_reads_literals_or_two_raw_rand_bounds_without_recursion(self):
        self.assertEqual(self.read(0x480FB5, 16), bytes.fromhex(
            "8b 16 8b 02 83 c2 04 3d 2f 00 00 40 89 16 75 52"))
        self.assertEqual(self.read(0x480FC6, 29), bytes.fromhex(
            "8b 3a 83 c2 04 89 16 8b 02 83 c2 04 2b c7 89 16 "
            "40 8b f0 83 fe 01 7d 05 be 01 00 00 00"))
        self.assertEqual(self.read(0x481017, 4), bytes.fromhex("5e c2 04 00"))

    def test_random_operands_and_plain_sampler_use_the_same_selector_fields(self):
        wrap = bytes.fromhex("81 b9 c0 2d 00 00 96 00 00 00 7c 0a c7 81 c0 2d 00 00 00 00 00 00")
        consume = bytes.fromhex("8b 91 c0 2d 00 00 8b 81 f4 33 00 00 8b 04 90 42 89 91 c0 2d 00 00")
        self.assertEqual(self.read(0x47D2C0, len(wrap)), wrap)
        self.assertEqual(self.read(0x480FE3, len(wrap)), wrap)
        self.assertEqual(self.read(0x47D2D6, len(consume)), consume)
        self.assertEqual(self.read(0x480FF9, len(consume)), consume)
        self.assertEqual(self.read(0x48100F, 7), bytes.fromhex("99 f7 fe 8b c2 03 c7"))

    def test_sequence_preparation_consumes_random_endpoints_from_the_shared_table_in_order(self):
        self.assertEqual(self.read(0x48130C, 1), b"\0")
        self.assertEqual(self.uint(0x4812F8), 0x481058)
        self.assertEqual(self.read(0x48105D, 6), bytes.fromhex("81 f9 2f 00 00 40"))
        self.assertEqual(self.read(0x481079, 10), bytes.fromhex("83 fb 01 7d 05 bb 01 00 00 00"))
        self.assertEqual(self.read(0x48109F, 6), bytes.fromhex("8b 85 f4 33 00 00"))
        self.assertEqual(self.read(0x4810A9, 3), bytes.fromhex("99 f7 fb"))
        self.assertEqual(self.read(0x4810BF, 6), bytes.fromhex("81 fa 2f 00 00 40"))
        self.assertEqual(self.read(0x4810D5, 17), bytes.fromhex(
            "83 f8 01 89 44 24 1c 7d 08 c7 44 24 1c 01 00 00 00"))
        self.assertEqual(self.read(0x481102, 6), bytes.fromhex("8b 85 f4 33 00 00"))
        self.assertEqual(self.read(0x481112, 7), bytes.fromhex("99 f7 7c 24 1c 03 d3"))

    def test_boundary_sequence_preparation_samples_one_operand_from_the_selector_table(self):
        self.assertEqual(self.read(0x48130D, 2), bytes([1, 2]))
        self.assertEqual(self.uint(0x4812FC), 0x481169)
        self.assertEqual(self.uint(0x481300), 0x481219)
        for address in (0x481169, 0x481219):
            with self.subTest(address=hex(address)):
                self.assertEqual(self.read(address, 13), bytes.fromhex("8b 17 83 c7 04 81 fa 2f 00 00 40 75 53"))
                self.assertEqual(self.read(address + 13, 20), bytes.fromhex(
                    "8b 0f 8b 47 04 83 c7 04 2b c1 83 c7 04 40 8b d8 89 4c 24 1c"))
                self.assertEqual(self.read(address + 33, 10), bytes.fromhex("83 fb 01 7d 05 bb 01 00 00 00"))
                self.assertEqual(self.read(address + 43, 22), bytes.fromhex(
                    "81 bd c0 2d 00 00 96 00 00 00 7c 0a c7 85 c0 2d 00 00 00 00 00 00"))
                self.assertEqual(self.read(address + 65, 31), bytes.fromhex(
                    "8b 8d c0 2d 00 00 8b 95 f4 33 00 00 8b 04 8a 41 99 f7 fb "
                    "8b 44 24 1c 89 8d c0 2d 00 00 03 d0"))

    def test_boundary_sequences_append_inclusive_frames_before_testing_unsigned_header_flags(self):
        for setup, loop, step, lookup, flags, unlock, test, mask in (
                (0x4811C9, 0x4811CC, 0x4811D8, 0x4811F4, 0x4811FC, 0x481208, 0x48120D, 2),
                (0x481279, 0x48127C, 0x481288, 0x4812A4, 0x4812AC, 0x4812B8, 0x4812BD, 1)):
            with self.subTest(mask=mask):
                self.assertEqual(self.read(setup, 3), bytes.fromhex("8d 5a ff" if mask == 2 else "8d 5a 01"))
                self.assertEqual(self.read(step, 4), bytes.fromhex("43 89 1c 81" if mask == 2 else "4b 89 1c 81"))
                self.assert_call(lookup, 0x451F80)
                self.assertEqual(self.read(flags - 3, 3), bytes.fromhex("33 c9 53"))
                self.assertEqual(self.read(flags, 8), bytes.fromhex("66 8b 48 0c 89 4c 24 18"))
                self.assert_call(unlock, 0x452580)
                self.assertEqual(self.read(test, 7), bytes.fromhex("f6 44 24 14") + bytes([mask, 0x74, 0xb8]))
                self.assertEqual(test + 7 - 72, loop)
        # The resource-release call removes its argument, making saved +18 become +14.
        self.assertEqual(self.read(0x452639, 3), bytes.fromhex("c2 04 00"))

    def test_native_frame_pointer_adds_resource_directory_offset_before_returning_header(self):
        self.assertEqual(self.read(0x452549, 15), bytes.fromhex(
            "8b 8f 64 01 00 00 8b b4 9a 66 0c 00 00 03 f0"))
        self.assert_call(0x452558, 0x442700)
        self.assertEqual(self.read(0x452560, 2), bytes.fromhex("8b c6"))

    def test_sequence_expansion_writes_before_signed_inclusive_comparisons_in_both_directions(self):
        self.assertEqual(self.read(0x481119, 4), bytes.fromhex("3b ca 7f 26"))
        self.assertEqual(self.read(0x481129, 3), bytes.fromhex("89 0c 83"))
        self.assertEqual(self.read(0x481132, 12), bytes.fromhex(
            "40 41 3b ca 89 86 90 00 00 00 7e df"))
        self.assertEqual(self.read(0x48114F, 3), bytes.fromhex("89 0c 83"))
        self.assertEqual(self.read(0x481158, 12), bytes.fromhex(
            "40 49 3b ca 89 86 90 00 00 00 7d df"))

    def test_script_preparation_appends_plain_words_and_continues_after_each_sequence(self):
        self.assertEqual(self.read(0x48103A, 15), bytes.fromhex(
            "8d 88 cd ff ff bf 83 f9 30 0f 87 7d 02 00 00"))
        self.assertEqual(self.read(0x481035, 5), bytes.fromhex("8b 07 83 c7 04"))
        self.assertEqual(self.read(0x4812D2, 3), bytes.fromhex("89 04 91"))
        self.assertEqual(self.read(0x4812DB, 7), bytes.fromhex("40 89 86 90 00 00 00"))
        for address in (0x48113E, 0x481164):
            self.assertEqual(self.read(address, 1), b"\xe9")
            displacement = struct.unpack("<i", self.read(address + 1, 4))[0]
            self.assertEqual(address + 5 + displacement, 0x4812E2)
        self.assertEqual(self.read(0x4812EB, 6), bytes.fromhex("0f 85 44 fd ff ff"))

    def test_stack_random_resolution_advances_three_words_and_calls_raw_rand_in_both_span_branches(self):
        self.assertEqual(self.read(0x48D6C9, 6), bytes.fromhex("89 91 98 00 00 00"))
        for address in (0x48D6DD, 0x48D6E9):
            self.assertEqual(self.read(address, 6), bytes.fromhex("89 81 98 00 00 00"))
        for address in (0x48D6F4, 0x48D712):
            self.assertEqual(self.read(address, 6), bytes.fromhex("ff 15 a8 73 5a 00"))
        for address in (0x48D6FA, 0x48D718):
            self.assertEqual(self.read(address, 3), bytes.fromhex("c1 f8 02"))
        self.assertEqual(self.read(0x400000 + self.uint(0x5A73A8) + 2, 5), b"rand\0")

    def test_stack_random_negative_span_uses_upper_bound_unlike_selector_operands(self):
        self.assertEqual(self.read(0x48D6EF, 5), bytes.fromhex("2b f3 46 79 14"))
        self.assertEqual(self.read(0x48D6FD, 7), bytes.fromhex("99 f7 fe 8b c2 03 c7"))
        self.assertEqual(self.read(0x48D708, 10), bytes.fromhex("83 fe 01 7d 05 be 01 00 00 00"))
        self.assertEqual(self.read(0x48D71B, 3), bytes.fromhex("99 f7 fe"))
        self.assertEqual(self.read(0x48D720, 4), bytes.fromhex("8b c2 03 c3"))

    def test_secondary_random_base_scan_and_emission_resolve_separately_restoring_only_queue_position(self):
        self.assertEqual(self.read(0x484DC7, 8), bytes.fromhex("81 fd 2f 00 00 40 75 09"))
        self.assert_call(0x484DCF, 0x48D6C0)
        self.assertEqual(self.read(0x484FA2, 7), bytes.fromhex("3d 2f 00 00 40 75 07"))
        self.assert_call(0x484FA9, 0x48D6C0)
        self.assertEqual(self.read(0x485001, 31), bytes.fromhex(
            "8b 54 88 5c 89 90 98 00 00 00 8b 88 84 00 00 00 "
            "49 85 db 89 88 84 00 00 00 75 04 89 5c 24 20"))

    def test_secondary_restart_prepares_layered_base_prefix_before_selected_script(self):
        self.assertEqual(self.read(0x4807B3, 17), bytes.fromhex(
            "68 63 00 00 40 50 8b 44 24 2c 50 68 3e 00 00 40 56"))
        self.assert_virtual_call(0x4807CA, 2, 0x90)
        self.assertEqual(self.uint(0x5B7E28 + 0x90), 0x481340)
        self.assertEqual(self.read(0x4807E5, 3), bytes.fromhex("83 c7 04"))
        self.assert_virtual_call(0x4807F5, 2, 0xA4)
        self.assertEqual(self.uint(0x5B7E28 + 0xA4), 0x481020)
        self.assert_call(0x48102C, 0x48D730)
        self.assertEqual(self.read(0x48D76A, 18), bytes.fromhex(
            "2b d0 c7 81 98 00 00 00 00 00 00 00 89 91 90 00 00 00"))
        # Restart exits to the next slot, not back to this slot's token loop.
        self.assertEqual(self.read(0x484D8B, 5), bytes([0xE9]) + struct.pack("<i", 0x485122 - 0x484D90))

    def test_secondary_restart_pushes_only_the_selected_record_after_variant_traversal(self):
        self.assertEqual(self.read(0x480792, 8), bytes.fromhex("8b 07 4a 8d 3c 87 75 f8"))
        self.assertEqual(self.read(0x4807E5, 16), bytes.fromhex(
            "83 c7 04 8b 84 9e 1c 34 00 00 8b ce 50 6a 00 57"))
        self.assert_virtual_call(0x4807F5, 2, 0xA4)
        self.assertEqual(self.uint(0x5B7E28 + 0xA4), 0x481020)

    def test_layered_base_prefix_scans_first_frame_then_restores_cursor_before_emission(self):
        self.assertEqual(self.read(0x484F42, 9), bytes.fromhex("83 fb ff 0f 85 d5 00 00 00"))
        self.assertEqual(self.read(0x484F67, 4), bytes.fromhex("89 54 88 5c"))
        self.assertEqual(self.read(0x484FB7, 11), bytes.fromhex("3d 00 00 00 40 89 44 24 20 7c 32"))
        self.assertEqual(self.read(0x485001, 10), bytes.fromhex("8b 54 88 5c 89 90 98 00 00 00"))
        self.assertEqual(self.read(0x48502C, 9), bytes.fromhex("89 84 ae 68 2d 00 00 eb 67"))

    def test_frame_rect_requeries_previous_pose_with_current_transform_then_restores(self):
        self.assert_call(0x454B9E, 0x4564B0)
        self.assertEqual(self.read(0x454BA3, 3), bytes([0x8D, 0x75, 0x40]))
        self.assertEqual(self.read(0x454BC2, 3), bytes([0x8D, 0x53, 0x40]))
        self.assertEqual(self.read(0x454BCB, 2), bytes([0x89, 8]))
        self.assertEqual(self.read(0x454BD0, 3), bytes([0x89, 0x48, 4]))
        self.assertEqual(self.read(0x454BD6, 3), bytes([0x89, 0x48, 8]))
        self.assertEqual(self.read(0x454BE4, 3), bytes([0x89, 0x50, 12]))
        self.assertEqual(self.read(0x454BE0, 4), bytes([0xC6, 0x45, 0x50, 1]))
        self.assert_call(0x454BE7, 0x4564B0)
        self.assertEqual(self.read(0x456A72, 3), bytes([0x8A, 0x43, 0x50]))
        self.assertEqual(self.read(0x456A77, 2), bytes([0x75, 0x456A8F - 0x456A79]))
        self.assert_call(0x456A87, 0x4562A0)
        self.assertEqual(self.read(0x454C59, 2), bytes([0x89, 6]))
        self.assertEqual(self.read(0x454C5F, 3), bytes([0x89, 0x4E, 4]))
        self.assertEqual(self.read(0x454C62, 3), bytes([0x89, 0x56, 8]))
        self.assertEqual(self.read(0x454C65, 3), bytes([0x89, 0x46, 12]))
        self.assertEqual(self.read(0x454C68, 4), bytes([0xC6, 0x45, 0x50, 0]))

    def test_frame_rect_translates_minima_and_replaces_extents(self):
        for address, field in [(0x454BEC, 0x108), (0x454BF2, 0x108), (0x454BF8, 0x104),
                               (0x454C00, 0x104), (0x454C25, 0x10C), (0x454C2B, 0x104),
                               (0x454C3A, 0x110), (0x454C40, 0x108)]:
            self.assertEqual(self.uint(address + 2), field)
        for address, instruction in [
            (0x454BFE, "2b ca"), (0x454C06, "2b d0"), (0x454C11, "03 fa"), (0x454C1B, "03 f9"),
            (0x454C31, "2b ca"), (0x454C35, "03 ca"), (0x454C37, "89 48 08"),
            (0x454C46, "2b d1"), (0x454C4C, "03 d7"), (0x454C4E, "89 50 0c"),
        ]:
            expected = bytes.fromhex(instruction)
            self.assertEqual(self.read(address, len(expected)), expected)

    def test_cartesian_cache_restores_short_bounds_unlike_fresh_state_fields(self):
        self.assertEqual(self.read(0x4564E6, 5), bytes([0xB8]) + struct.pack("<i", -9999))
        for address in (0x456DA7, 0x456DB2):
            self.assertEqual(self.read(address, 3), bytes([0x83, 0xC2, 5]))
        for address, instruction in [
            (0x456742, "0f bf 11"), (0x456745, "89 93 04 01 00 00"),
            (0x45674B, "0f bf 51 02"), (0x45674F, "89 93 08 01 00 00"),
            (0x456755, "0f bf 51 06"), (0x456759, "89 93 0c 01 00 00"),
            (0x45675F, "0f bf 49 08"), (0x456763, "89 8b 10 01 00 00"),
            (0x456DEF, "89 8b 04 01 00 00"), (0x456DFB, "66 89 0f"),
        ]:
            expected = bytes.fromhex(instruction)
            self.assertEqual(self.read(address, len(expected)), expected)


if __name__ == "__main__":
    unittest.main()
