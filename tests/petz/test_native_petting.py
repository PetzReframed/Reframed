"""Read-only original-PE evidence for contact classification and petting producers."""

from hashlib import sha256
import os
from pathlib import Path
import re
import struct
import unittest

from server.petz.assets import PeFile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for native petting evidence")
class NativePettingEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pe = PeFile(Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe")
        if sha256(cls.pe.data).hexdigest() != "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab":
            raise AssertionError("Petting evidence requires the verified original executable")

    def read(self, address, size):
        offset = self.pe.rva_offset(address - 0x400000, size)
        return self.pe.data[offset:offset + size]

    def uint(self, address):
        return struct.unpack("<I", self.read(address, 4))[0]

    def test_default_area_is_actual_adoption_sprite_global_and_virtual_rect(self):
        self.assertEqual(self.read(0x51ebf2, 11), bytes.fromhex('8b0dccaa66008b01ff5028'))
        self.assertEqual(self.uint(0x5b9e98 + 0x28), 0x420c10)
        self.assertEqual(self.uint(self.uint(0x5b9e94) + 12), 0x64a418)
        self.assertEqual(self.read(0x64a420, 18), b'.?AVSprite_Adpt@@\0')

    def test_complete_producer_bodies(self):
        self.assertEqual(self.read(0x51ee8c,18),bytes.fromhex('8b4500689a0200006aff8bcdff90a0030000'))
        for table in (0x5b7e28,0x5b88c0,0x5b92d8):
            self.assertEqual(self.uint(table+0x3a0),0x4b6ee0)
        bodies = [
            (0x4D5DA0, 413, "047fdc8bbeac736b50a2044110aae7563471f9ba7160f48eb51351fdee98e6b0"),
            (0x4D57D0, 18, "fdad2c630ce50e4bfa5f851ea1d4ffdc9200fbcbfe12db54929e77e00c37f3c9"),
            (0x4D57F0, 37, "18cccce5ee2b66e8d3ccf66609dab9c363566b8c649abdf80893b0ffe2e1155c"),
            (0x4D5820, 14, "669690482b5e64f4a6503b1637309568720288c2e7a30200d32d973cbf7eb941"),
            (0x4D60E0, 18, "97329ad4a5e0c52f4a2f1bf6249d9f3993ef5a08a1d245c40f8d3f5d47605f06"),
            (0x4D6540, 35, "7634bc8e4ab7be2f7272a0378e2f7a493ffd057622da3bac5d5f027906c39bb1"),
            (0x51EB60, 1174, "daa0c8ab2f99266df0dd0dfae4c1a22be048f8160dc746d1c39e6a19c939463c"),
            (0x4D4320, 3864, "43daafea772d79c9655c59fa8fd4e00a18f036d83e68bf409e7699ccc71dc246"),
            (0x4D5750, 122, "aec14c10694e3d98cff40d67a52dde00f93d7a969c60b19b685254058c881a8c"),
            (0x4D5300, 573, "683dd434ce06bf4aa6cfd6f2352f60d257f08fae29a30123967a5876f88e316e"),
            (0x4D5600, 167, "38efbe30fc18b209c2c7adeb613c61106d9102bb8874e1234e00d5726f0a4a76"),
            (0x4D5930, 487, "3d74ce4384d77b62ad35e4f522c20fdcc4bb7b0685fa1a1f5fcb9be643167d1f"),
            (0x457D00, 290, "5e6b10bc121fbf3e2c1e3873385f29a566dd38c4609f33542d23b509ddd83ba1"),
            (0x57D6D0, 42, "a334fd83bbe940fd91d7e377b12c7f16cf4f3346c135d3eacaebfbcea11764c3"),
            (0x4D6100, 255, "6b8d19ed4c009abde23c3c819f2cf7f1d8383b8ac659200b96bb2f14052e8432"),
            (0x4D6220, 264, "a89e00d59aea1878b162f20d12c87f9b50542746e3817b5d51609b5c836ab4f9"),
            (0x4D6020, 20, "0dbb36c574e932bcb877ef426de15cc010af4c5af48a24599b03843a29430d5a"),
            (0x46DF60, 54, "bac09ce2c9c75f43d73866cf48f2ef5ec58561779b43f397b2c7298c49c1f7d1"),
            (0x46DFA0, 25, "f435d7369f2ab93b64cf9e1be6101b601cae7c850f8acec111ab519374099458"),
            (0x45F4B0, 30, "905d9ddb73752fddc4d884c9c6b5d4c62edc3a36c7f10a426e48f6946d7b76ae"),
            (0x4D5830, 244, "a8694468f63bb4e92d875bd09783f41aab3e04be6dff755d5968edbd7547b1e2"),
            (0x4D5CB0, 231, "a5a1696804d8cab76ba00749ddb45d2db714ee215280f8c3ad69130ded13b779"),
            (0x4D5F40, 215, "08870ad015eee93855c41e461f5dca4a57cadf2054da53bde3e3fd69af249882"),
        ]
        for address, size, digest in bodies:
            with self.subTest(address=hex(address)):
                self.assertEqual(sha256(self.read(address, size)).hexdigest(), digest)

    def test_both_pet_vtables_require_real_consumers(self):
        slots = {
            0x84: 0x57F980, 0xAC: 0x480860, 0x18C: 0x4206C0,
            0x5BC: 0x4D57D0, 0x5C0: 0x4D5930, 0x5C8: 0x4D5DA0,
            0x5CC: 0x4D57F0, 0x5D8: 0x4D5B20, 0x5E8: 0x4D60E0,
            0x5F8: 0x4D6540, 0x8B8: 0x57D400, 0x8BC: 0x57D460,
            0x8C0: 0x57D4C0, 0x8C4: 0x57D530,
            0x5C4: 0x4D6020, 0x5EC: 0x4D6100, 0x5F0: 0x4D6220,
        }
        for table in (0x5B88C0, 0x5B92D8):
            for slot, target in slots.items():
                self.assertEqual(self.uint(table + slot), target)

    def test_contact_mapping_and_scene_reference_use_original_tables(self):
        for table in (0x5B88C0, 0x5B92D8):
            self.assertEqual(self.uint(table + 0xE8), 0x57D6D0)
            self.assertEqual(self.uint(table + 0x5C0), 0x4D5930)
        module = Path(__file__).parents[2] / "web" / "petz" / "native-petting-contact.js"
        rows = re.findall(r"^\s+\[(-?[\d,-]+)\],$", module.read_text(encoding="utf-8"), re.MULTILINE)
        self.assertEqual(len(rows), 2)
        for address, row in zip((0x653FA4, 0x654020), rows):
            self.assertEqual(tuple(map(int, row.split(","))), struct.unpack("<31i", self.read(address, 124)))
        self.assertEqual(self.uint(0x5B1528), 0x403300)
        self.assertEqual(self.read(0x4E0980, 5), bytes.fromhex("a154ab6600"))

    def test_cursor_region_dispatch_and_fuzz_storage_are_original_consumers(self):
        self.assertEqual(struct.unpack("<7I", self.read(0x4D6200, 28)),
                         (0x4D6189, 0x4D61B4, 0x4D619C, 0x4D619C, 0x4D6189, 0x4D61CC, 0x4D6189))
        self.assertEqual(self.read(0x46DF8C, 7), bytes.fromhex("898c9070da0100"))
        self.assertEqual(self.read(0x46DFA6, 15), bytes.fromhex("8b420803c88dba70da010033c0f3ab"))

    def test_movement_rounding_intimacy_span_and_stop_history(self):
        self.assertEqual(struct.unpack("<d", self.read(0x5A9570, 8))[0], 0.5)
        self.assertEqual(struct.unpack("<d", self.read(0x5A9578, 8))[0], 0.0)
        self.assertEqual(self.read(0x4D5836, 16), bytes.fromhex("6a068b066a0a6a01b301ff9010040000"))
        self.assertEqual(self.read(0x4D5F92, 7), bytes.fromhex("8a8c38da020000"))

    def test_contact_edges_and_exclusions_are_not_generic_sphere_picking(self):
        self.assertEqual(self.read(0x457DC8, 33), bytes.fromhex(
            "2bef3bdd7e1b03cf3bd97d158b4c242c8bde2bdf8b49043bcb7e0603f73bce7c2d"))
        self.assertEqual(self.read(0x4D5AAF, 86), bytes.fromhex(
            "8bf885ff7c448b166a1e8bceff92e80000003bf87d348b066a158bceff90e8000000"
            "3bf874248b166a148bceff92e80000003bf874148bc75f5e5b8b4c243864890d00000000"
            "83c444c38b066a008bceff90e8000000"))

    def test_handle_petting_owns_reward_then_exact_history_and_fuzz_copy(self):
        self.assertEqual(self.read(0x51EE04, 33), bytes.fromhex(
            "8b75006a016a00e890b7f9ff50538bcdff96a80800008b55008bcdff92ec070000"))
        self.assertEqual(self.read(0x51ED39, 39), bytes.fromhex(
            "8db5584a0000bf030000008b55006a008bcdff92e80000008946f4c7060000000083c6044f75e4"))
        self.assertEqual(self.read(0x51EECB, 25), bytes.fromhex(
            "e8b04df9ff8b8050360000b9900000008bf0bf287d6400f3a5"))
        self.assertEqual(self.read(0x51EEE4, 68), bytes.fromhex(
            "8b45008bcdff907c04000084c0740d8b55006a228bcdff92880900008b45008bcd"
            "ff90d80500008b55006a056a018bcd8bf0ff92840000008b4500568bcdff90c8050000"))

    def test_species_ball_tables_are_not_screen_regions(self):
        expected = [
            [0,4,4,6,7,2,2,2,2,1,1,1,1,6,6,1,1,3,3,3,3,3,3,3,3,1,7,7,1,1,2,2,2,6,6,3,3,2,2,2,2,2,4,4,5,5,5,5,5,5,4,4,4,4,4,4,2,2,1,1,1,1,1,1,3,3],
            [0,4,1,1,1,1,1,1,6,1,3,3,3,4,3,1,2,6,1,2,7,4,4,4,3,4,1,1,1,1,1,1,6,1,3,3,3,4,3,1,2,6,1,2,7,4,4,4,3,6,7,2,2,1,2,2,1,2,5,5,5,5,5,5,2,2],
        ]
        returns = {0x4D5B87: 6, 0x4D5B92: 7, 0x4D5B9D: 2, 0x4D5BA8: 1,
                   0x4D5BB3: 3, 0x4D5BBE: 4, 0x4D5BC9: 5, 0x4D5BD4: 0}
        for table, jump_table, values in zip((0x4D5BFC, 0x4D5C60), (0x4D5BDC, 0x4D5C40), expected):
            actual = [returns[self.uint(jump_table + index * 4)] for index in self.read(table, 66)]
            self.assertEqual(actual, values)
        self.assertEqual(self.read(0x4D5B44, 12), bytes.fromhex("8d430183f8410f8786000000"))
        self.assertEqual(self.read(0x4D5B6B, 5), bytes.fromhex("83f8017566"))

    def test_exact_species_action_mappings_and_queue_abi(self):
        for action, cat, dog in ((1, 210, 305), (7, 181, 183), (19, 526, 298),
                                 (96, 215, 276), (190, 584, 99), (193, 308, 32)):
            self.assertEqual(self.uint(0x6527FC + 4 * action), cat)
            self.assertEqual(self.uint(0x65335C + 4 * action), dog)
        self.assertEqual(self.read(0x57D447, 15), bytes.fromhex("8b166a006aff508bceff92ac000000"))
        self.assertEqual(self.read(0x4D5E6A, 12), bytes.fromhex("8b166a6c8bceff92c0080000"))
        self.assertEqual(self.read(0x4D5E83, 15), bytes.fromhex("8b0668db0000008bceff90c4080000"))

    def test_real_entry_classifies_then_resets_then_switches_and_is_not_a_script_sample(self):
        self.assertEqual(self.read(0x51EF00, 40), bytes.fromhex(
            "8b45008bcdff90d80500008b55006a056a018bcd8bf0ff9284000000"
            "8b4500568bcdff90c8050000"))
        # Eligibility is owned upstream: disabled byte, goal-manager flag, state 41.
        self.assertEqual(self.read(0x51EB80, 6), bytes.fromhex("8a856c490000"))
        self.assertEqual(self.read(0x51EB96, 9), bytes.fromhex("8b85503d00008a4820"))
        self.assertEqual(self.read(0x51EBA7, 7), bytes.fromhex("83bd043d000041"))

    def test_override_only_reaction_two_uses_binary_choice_not_range(self):
        self.assertEqual(self.read(0x4D5EAE, 9), bytes.fromhex("6a076a13e849abfbff"))
        self.assertEqual(self.read(0x490A15, 17), bytes.fromhex(
            "83e8007407488b44240874048b442404c3"))
        self.assertEqual(self.read(0x4D60E0, 18), bytes.fromhex(
            "8b016a32ff90b8020000f6d81bc083c004c3"))

    def test_state_identity_and_entry_exit_arguments(self):
        self.assertEqual(self.read(0x4D4248, 2), bytes.fromhex("6a34"))
        self.assertEqual(self.read(0x4D56B8, 2), bytes.fromhex("6a37"))
        self.assertEqual(self.uint(0x5B9CB0 + 4), 0x4D4320)
        self.assertEqual(self.uint(0x5B9CE8 + 4), 0x4D5750)
        # With the original prologues, 50 is entry, 40/24 are EXIT.
        self.assertEqual(self.read(0x4D435D, 4), bytes.fromhex("8a442450"))
        self.assertEqual(self.read(0x4D446A, 8), bytes.fromhex("8a44244084c07429"))
        self.assertEqual(self.read(0x4D576B, 11), bytes.fromhex("8a44242483c41484c0740e"))
        self.assertEqual(self.uint(0x5B7DC0 + 12), 0x48FE80)
        self.assertEqual(self.read(0x48FE80, 4), bytes.fromhex("8b4108c3"))

    def test_executor_binds_pet_gate_and_checks_skipped_before_output(self):
        for table in (0x5B88C0, 0x5B92D8):
            self.assertEqual(self.uint(table + 0x4A0), 0x4D35D0)
        self.assertEqual(self.read(0x4D5793, 11), bytes.fromhex("84c0752ff6442408017428"))
        self.assertEqual(self.read(0x4D4F38, 21), bytes.fromhex(
            "ff92a004000084c0750be8a934faff89b0c8020000"))
        self.assertEqual(self.read(0x4D4822, 10), bytes.fromhex("8b168bceff92ac030000"))
        self.assertEqual(struct.unpack("<4I", self.read(0x4D5238, 16)),
                         (0x4D45E6, 0x4D4778, 0x4D4896, 0x4D493E))
        self.assertEqual(struct.unpack("<5I", self.read(0x4D5248, 20)),
                         (0x4D4D17, 0x4D5123, 0x4D5157, 0x4D51BD, 0x4D522A))

    def test_every_implemented_universal_cue_matches_both_original_species_tables(self):
        module = Path(__file__).parents[2] / "web" / "petz" / "native-petting.js"
        pairs = re.findall(r"^\s+(\d+): Object\.freeze\(\[(-?\d+), (-?\d+)\]\),$",
                           module.read_text(encoding="utf-8"), re.MULTILINE)
        self.assertEqual(len(pairs), 42)
        for universal, cat, dog in pairs:
            action = int(universal)
            self.assertEqual(struct.unpack("<i", self.read(0x6527FC + 4 * action, 4))[0], int(cat))
            self.assertEqual(struct.unpack("<i", self.read(0x65335C + 4 * action, 4))[0], int(dog))
        self.assertEqual(self.read(0x57D430, 23), bytes.fromhex(
            "8b166a018bceff928c010000f7d81bc024c7054a010000"))
        for neutral, cat, dog in ((2, 116, 47), (3, 116, 49), (4, 67, 25),
                                  (12, 24, -1), (22, 61, 53), (23, 118, 52)):
            self.assertEqual(struct.unpack("<i", self.read(0x653EBC + neutral * 4, 4))[0], cat)
            self.assertEqual(struct.unpack("<i", self.read(0x653F30 + neutral * 4, 4))[0], dog)

    def test_peer_notification_pushes_event_2b_with_empty_singleton_on_peer(self):
        # 4d4abf..4d4ae2: +424 suitable pet; peer=[ref+c]; push this, 4eace0(), 0x2b; call peer vtable+790.
        self.assertEqual(self.read(0x4D4ABF, 0x23), bytes.fromhex(
            "ff922404000084c074198b442424568bf88b18e809620100506a2b8bcfff9390070000"))
        self.assertEqual(self.read(0x4EACE0, 6), bytes.fromhex("a1f8ac6600c3"))  # mov eax,[66acf8]; ret

    def test_breed_percent_chance_returns_setl_byte(self):
        # 420b90: (rand()>>2)%100 < threshold via SETL AL; Cat/Dog +2b8 use it.
        self.assertEqual(self.read(0x420B90, 0x1F), bytes.fromhex(
            "ff15a8735a00c1f80299b964000000f7f98b4c240433c03bd10f9cc0c20400"))
        for table in (0x5B88C0, 0x5B92D8):
            self.assertEqual(self.uint(table + 0x2B8), 0x420B90)

    def test_executor_external_boundaries_are_actual_native_virtuals(self):
        slots = {
            0x3A8: 0x4B7330, 0x3AC: 0x4B7480, 0x3B0: 0x4B7420,
            0x3B4: 0x4B72C0, 0x3B8: 0x4B74D0, 0x3BC: 0x4B7510,
            0x3C0: 0x4B7530, 0x3C4: 0x4B7550,
            0x3CC: 0x4B75D0, 0x404: 0x4B87A0, 0x410: 0x4B8B40,
            0x414: 0x4B8CA0, 0x418: 0x4B8D20, 0x424: 0x4B8F80,
            0x47C: 0x4CFDF0, 0x5D0: 0x4D5820, 0x5D4: 0x4D5830,
            0x5DC: 0x4D5CB0, 0x5E0: 0x4D5F40, 0x5E4: 0x4D6040,
            0x5F4: 0x4D6330, 0x790: 0x4FFD90, 0x820: 0x56E230,
            0x828: 0x56E6C0, 0x8B4: 0x57D6A0,
        }
        for table in (0x5B88C0, 0x5B92D8):
            for slot, target in slots.items():
                self.assertEqual(self.uint(table + slot), target)
        self.assertEqual(struct.unpack("<f", self.read(0x5B9CA8, 4))[0],
                         struct.unpack("<f", struct.pack("<f", 0.6))[0])

    def test_mode_three_gaze_choice_calls_pet_look_random_slot(self):
        # 4d4807..4d4871: (rand()>>2)%3; 0 calls +3b0 then falls into +3ac, 1 calls +3a8 (4b7330,
        # LookRandom) and skips +3ac, 2 calls +3ac.
        self.assertEqual(self.read(0x4D4807, 0x25), bytes.fromhex(
            "ffd5c1f80299b903000000f7f985d2754a8b168bceff92b00300008b168bceff92ac030000"))
        self.assertEqual(self.read(0x4D4862, 0x11), bytes.fromhex("83fa0175bb8b068bceff90a8030000ebb9"))
        for table in (0x5B88C0, 0x5B92D8):
            self.assertEqual(self.uint(table + 0x3A8), 0x4B7330)

    def test_may_end_and_after_handlers_state_identity_flags_and_mode_decay(self):
        self.assertEqual(self.read(0x4D5268, 13), bytes.fromhex("6a35e8d1f70400c706c89c5b00"))
        self.assertEqual(self.read(0x4D5568, 13), bytes.fromhex("6a36e8d1f40400c706d89c5b00"))
        self.assertEqual(self.uint(0x5B9CC8 + 4), 0x4D5300)
        self.assertEqual(self.uint(0x5B9CD8 + 4), 0x4D5600)
        self.assertEqual(self.read(0x4D5324, 11), bytes.fromhex("8a44242c83c41484c07456"))
        self.assertEqual(self.read(0x4D5385, 8), bytes.fromhex("8a44241c84c07411"))
        self.assertEqual(self.read(0x4D561B, 11), bytes.fromhex("8a44242083c41484c07443"))
        self.assertEqual(self.read(0x4D5669, 8), bytes.fromhex("8a44241084c0740e"))
        self.assertEqual(self.read(0x4D54B7, 26), bytes.fromhex(
            "ffd5c1f80299b964000000f7f98bc78bca992bc2d1f83bc87d0c"))
        self.assertEqual(struct.unpack("<5I", self.read(0x4D5540, 20)),
                         (0x4D54F2, 0x4D54F8, 0x4D5509, 0x4D5509, 0x4D5509))

    def test_spray_hit_reaction_punishes_through_pet_8ac(self):
        # Event dispatch calls Pet+7b4 when the event's first sprite has adjective 18 = 100.
        # 501de0: only event 14 continues; +3a0(0x32, 0x29a), then +8ac(first, second, 0)
        # (57aa70, the counterpart of the +8a8 reward 57a750), then the +79c test.
        for table in (0x5B7E28, 0x5B88C0, 0x5B92D8):
            self.assertEqual(self.uint(table + 0x7B4), 0x501DE0)
            self.assertEqual(self.uint(table + 0x8A8), 0x57A750)
            self.assertEqual(self.uint(table + 0x8AC), 0x57AA70)
            self.assertEqual(self.uint(table + 0x79C), 0x5009E0)
        self.assertEqual(self.read(0x501E06, 0x3A), bytes.fromhex(
            "837f040e0f85240100008b06689a0200006a32ff90a00300008b47248b4f148b166a00"
            "50518bceff92ac0800008b06578bceff909c07000084c0"))

    def test_water_spray_bottle_sets_adjective_18_to_100(self):
        path = Path(os.environ["PETZ_GAME_DIR"]) / "Resource" / "Toyz" / "Water Spray Bottle.toy"
        module = PeFile(path)
        self.assertEqual(sha256(module.data).hexdigest(),
                         "32d108393c59429ae7bc86d1537d2506b895b41e325bbe62854ea8dd2ad04f26")
        # Sprite_Spra_W1 +2e4 (100012d0): +190(0x12, 0x64) when its first argument is set.
        slot = module.rva_offset(0x3870 + 0x2E4, 4)
        self.assertEqual(struct.unpack("<I", module.data[slot:slot + 4])[0], 0x100012D0)
        offset = module.rva_offset(0x1356, 14)
        self.assertEqual(module.data[offset:offset + 14], bytes.fromhex("8b066a646a128bceff9090010000"))

    def test_attachment_cast_and_attachment_class_bodies(self):
        # Report RF-0BCED3B1: HandlePetting 51ed60..51edbb casts Host +3b64 to
        # AlpoSprite (__RTDynamicCast Host 63bf30 -> AlpoSprite 63bfb0), then asks +8 and
        # +240; both true resets the stack (+84(0, 5)) and sets +4a7c.
        import pefile
        root = Path(os.environ["PETZ_GAME_DIR"])
        self.assertEqual(self.read(0x51ED60, 0x5B), bytes.fromhex(
            "8b85643b000085c0741b6a0068b0bf63006830bf63006a0050e88e55070083c4148bf0eb0233f6"
            "8a44241184c0754685f674428b068bceff500884c074378b168bceff924002000084c07429"
            "8b45006a056a008bcdff9084000000"))
        self.assertEqual(self.read(0x63BF38, 11), b".?AVHost@@\0")
        self.assertEqual(self.read(0x63BFB8, 17), b".?AVAlpoSprite@@\0")
        exe = pefile.PE(data=self.pe.data)
        rtti = {i.address: i.name for d in exe.DIRECTORY_ENTRY_IMPORT for i in d.imports}
        self.assertEqual(self.read(0x59430C, 2), b"\xff\x25")
        self.assertEqual(rtti[self.uint(0x59430E)], b"__RTDynamicCast")
        exports = {e.ordinal: (0x400000 + e.address, e.name) for e in exe.DIRECTORY_ENTRY_EXPORT.symbols}
        named = {name: address for address, name in exports.values()}
        self.assertEqual(named[b"?GetIsAlpo@AlpoSprite@@UBE_NXZ"], 0x4CFDB0)
        self.assertEqual(named[b"?IsBasketLike@Sprite_Bask@@UAE_NXZ"], 0x4CFDB0)
        self.assertEqual(named[b"?IsBasketLike@Sprite_Pres@@UAE_NXZ"], 0x4A0BE0)
        self.assertEqual(named[b"?IsBasketLike@AlpoSprite@@UAE_NXZ"], 0x4B2670)
        self.assertEqual(self.read(0x4CFDB0, 3), bytes.fromhex("b001c3"))
        self.assertEqual(self.read(0x4B2670, 3), bytes.fromhex("32c0c3"))
        # Sprite_Pres +240: open (+353c) and its Host +3b64 casts to Area (643c98).
        self.assertEqual(self.read(0x4A0BE0, 0x38), bytes.fromhex(
            "8b813c35000085c0742b8b81643b000085c074216a0068983c64006830bf63006a0050e804370f00"
            "83c41485c07406b801000000c333c0c3"))
        self.assertEqual(self.read(0x643CA0, 11), b".?AVArea@@\0")
        # Census of every EXE class with an AlpoSprite base: +8 is always 4cfdb0; +240
        # is 4cfdb0 for Sprite_Bask, 4a0be0 for Sprite_Pres and 4b2670 otherwise.
        # Garments keep their AlpoSprite at +20 (tables 5ad948/5adcac).
        def name(td):
            data = self.read(td + 8, 64)
            return data[:data.index(0)]
        seen = {}
        for section in exe.sections:
            data, base = section.get_data(), 0x400000 + section.VirtualAddress
            for at in range(0, len(data) - 8, 4):
                col = struct.unpack_from("<I", data, at)[0]
                if not 0x5C0000 <= col < 0x5E0000 or self.uint(col) != 0:
                    continue
                td, chd = self.uint(col + 12), self.uint(col + 16)
                if not 0x630000 <= td < 0x660000 or not 0x5C0000 <= chd < 0x5E0000:
                    continue
                count, array = self.uint(chd + 8), self.uint(chd + 12)
                if count > 64 or not 0x5C0000 <= array < 0x5E0000:
                    continue
                bases = [name(self.uint(self.uint(array + 4 * i))) for i in range(count)]
                if b".?AVAlpoSprite@@" not in bases or self.uint(col + 4) not in (0, 0x20):
                    continue
                table = base + at + 4
                if self.uint(col + 4) == 0x20 or not name(td).startswith(b".?AVSprite_Clot"):
                    seen[table] = (name(td), self.uint(table + 8), self.uint(table + 0x240))
        self.assertGreater(len(seen), 100)
        for table, (cls, alpo, basket) in seen.items():
            self.assertEqual(alpo, 0x4CFDB0, (hex(table), cls))
            want = {b".?AVSprite_Bask@@": 0x4CFDB0, b".?AVSprite_Pres@@": 0x4A0BE0}.get(cls, 0x4B2670)
            self.assertEqual(basket, want, (hex(table), cls))
        for table in (0x5ABCD0, 0x5B2768, 0x5B64C8, 0x5B7E28, 0x5B88C0, 0x5B92D8, 0x5BA5C8, 0x5AD948, 0x5ADCAC):
            self.assertIn(table, seen)
        # The basket modules and the Surprise import those bodies at their roots.
        for filename, digest, table, cls, basket in [
                ("Toyz/Wicker Basket.toy", "75107ff500c637bf03c7632e656cdd8af6ec2d633fed4e17f90b676028e74b9b", 0x24AC, b".?AVSprite_Bask_X1@@", 0x4CFDB0),
                ("Toyz/Nest Bed.toy", "9379a5cd016294efdd16cf2ecf2893bb0196c3c980f500bd493c1a53a3fa4261", 0x24FC, b".?AVSprite_Bask_N1@@", 0x4CFDB0),
                ("Toyz/Surprise.toy", "f9a3097ae4f4747ca0bb1c30559f6a35ab7d679332f08921b3c918cf07d2b426", 0x5038, b".?AVSprite_Pres_W1@@", 0x4A0BE0)]:
            raw = (root / "Resource" / filename).read_bytes()
            if digest:
                self.assertEqual(sha256(raw).hexdigest(), digest)
            pe = pefile.PE(data=raw)
            image = pe.OPTIONAL_HEADER.ImageBase
            word = lambda rva: struct.unpack("<I", pe.get_data(rva, 4))[0]
            col = word(table - 4) - image
            td = word(col + 12) - image
            self.assertEqual(pe.get_data(td + 8, len(cls) + 1), cls + b"\0")
            imports = {i.address: i.ordinal for d in pe.DIRECTORY_ENTRY_IMPORT for i in d.imports}
            def target(slot):
                code = pe.get_data(word(table + slot) - image, 6)
                self.assertEqual(code[:2], b"\xff\x25")
                return exports[imports[struct.unpack("<I", code[2:])[0]]][0]
            self.assertEqual(target(8), 0x4CFDB0, filename)
            self.assertEqual(target(0x240), basket, filename)
