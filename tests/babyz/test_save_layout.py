"""Read-only layout checks with authored fields and deliberately distinct LNZ caches."""

from contextlib import redirect_stdout
import io
import json
from pathlib import Path
import struct
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

from server.petz.assets import AssetError
from tests.babyz.baby_fixture import (APPEARANCE, CACHES, GENOME, MARKER, NOTE, STAGES, TAIL,
                                      body, counted, framed, house_save, rows, text, wardrobe_records, word)
from tools.babyz import save_layout
from tools.babyz.care_fields import fed_copy, read_care_fields
from tools.babyz.clothing import saved_clothes
from tools.babyz.nursery_browser import matching_saved_appearance, saved_baby_identity, saved_body_and_portraits, storage_panel


class SaveLayoutTests(unittest.TestCase):
    def test_layout_keeps_opaque_ranges_and_agrees_with_the_care_reader(self):
        save = framed(body())
        layout = save_layout.save_layout(save)
        self.assertEqual(b"".join(save[part] for part in layout.values()), save)
        self.assertEqual(layout["brains"], slice(0xde8, 0xe0c))
        self.assertEqual(struct.unpack("<9i", save[layout["brains"]]), read_care_fields(save).brains)
        self.assertEqual(layout["appearanceAndClothing"].start, 0x1afb)
        self.assertEqual(save[layout["appearanceAndClothing"]], MARKER + APPEARANCE)
        self.assertEqual(save[layout["development"]], STAGES)
        self.assertEqual(save[layout["genome"]], GENOME)
        self.assertIn(NOTE, save[layout["textAndComments"]])
        self.assertEqual(save[layout["tail"]], TAIL)

    def test_the_house_import_can_carry_its_own_paired_appearance(self):
        cache = b"[Texture List]\n[256 Eyelid Color]\n41\n"
        source = house_save(1_000_000_000, cache=cache, worn={7: ("Dark Blue Socks", "Clot_SocksBlue2")}, energy=20)
        self.assertEqual(read_care_fields(source).brains[0], 20)
        self.assertEqual(saved_clothes(saved_body_and_portraits(source)[0], cache),
                         ["Dark Blue Socks", "White Diaper"])
        layout = save_layout.save_layout(source)
        self.assertEqual(matching_saved_appearance(source[layout["appearanceAndClothing"]]), cache)
        self.assertIn("dependent.pod", layout)
        self.assertEqual(len(saved_body_and_portraits(source)[1]), 2)

    def test_the_house_import_has_a_full_dependent_and_two_portraits(self):
        now = 1_000_000_000
        source = house_save(now)
        layout = save_layout.save_layout(source)
        self.assertIn("dependent.pod", layout)
        self.assertEqual(len(saved_body_and_portraits(source)[1]), 2)
        self.assertEqual(read_care_fields(source).saved_time, now)
        self.assertEqual(struct.unpack_from("<I", source, 0x484), (20,))
        self.assertTrue(source[0x330:0x430].startswith(b"9-"))
        self.assertEqual(read_care_fields(source).last_meal_time, now - 3600)

    def test_feeding_changes_only_the_first_babys_fullness_and_both_checksums(self):
        for dependent, portraits in ((b"", 1), (body(), 2)):
            with self.subTest(portraits=portraits):
                data = body(dependent=dependent)
                save = framed(data, portraits)
                brains = read_care_fields(save).brains
                self.assertTrue(all(0 <= value <= 100 for value in brains))
                self.assertEqual(fed_copy(save), save)
                fullness = 100 - brains[1]
                copy = fed_copy(save, fullness=fullness)
                self.assertEqual(read_care_fields(copy).brains, (brains[0], fullness, *brains[2:]))
                # Reframe the expected body independently, preserving the dependent and both portraits.
                at = save_layout.save_layout(save)["brains"].start - 0x435 + 4
                self.assertEqual(copy, framed(data[:at] + word(fullness) + data[at + 4:], portraits))

    def test_saved_wardrobe_follows_the_second_cache_and_keeps_the_remembered_names(self):
        cache = b"[Texture List]\n\0\xaa\xcc\xbb\x03"
        for diaper, diaper_art, socks in (("White Diaper", "Clot_DiaperWhite", ""),
                                          ("Blue Diaper", "Clot_DiaperBlue", "Dark Blue Socks")):
            with self.subTest(diaper=diaper):
                worn = {1: (diaper, diaper_art)}
                if socks:
                    worn[7] = (socks, "Clot_SocksBlue2")
                records = wardrobe_records(worn)
                remembered = struct.pack("<128s128s", diaper.encode("cp1252"), socks.encode("cp1252"))
                appearance = cache * 2 + word(6) + records + counted()
                save = framed(body(appearance=appearance, remembered=remembered))
                data, _ = saved_body_and_portraits(save)
                self.assertEqual(saved_clothes(data, matching_saved_appearance(data)),
                                 [name for name, _ in worn.values()])
                layout = save_layout.save_layout(save)
                start = layout["appearanceAndClothing"].stop - 4 - len(records)
                names = layout["careAndPreferences"].stop - 256
                panel = storage_panel("Nursery", save)
                self.assertIn(f'data-wardrobe-at="{start},{names}"', panel)
                self.assertIn(f'data-last-diaper="{diaper}"', panel)
                if socks:
                    self.assertIn(f'data-last-socks="{socks}"', panel)
                else:
                    self.assertNotIn("data-last-socks", panel)

    def test_only_a_fully_framed_save_gives_the_page_the_first_babys_spot_lists(self):
        data = body(dependent=body())
        save = framed(data, portraits=2)
        lists_at = save_layout.save_layout(save)["development"].stop + 9
        self.assertIn(f'data-spot-lists="{lists_at}"', storage_panel("Nursery", save))
        for invalid in (framed(data, portraits=1), framed(data[:-1], portraits=2), save[:-1], None):
            self.assertNotIn("data-spot-lists", storage_panel("Nursery", invalid))

    def test_the_word_offset_is_for_the_playable_baby_only_in_a_complete_save(self):
        data = body(dependent=body())
        save = framed(data, portraits=2)
        layout = save_layout.save_layout(save)
        at = layout["words"].start
        self.assertEqual(save[at:layout["development"].start], counted(word(4) + word(3) + counted(word(7), word(2))))
        panel = storage_panel("Kitchen", save)
        self.assertIn(f'data-words-at="{at}"', panel)
        self.assertNotIn(f'data-words-at="{layout["dependent.words"].start}"', panel)
        for invalid in (framed(data, portraits=1), framed(data[:-1], portraits=2), save[:-1], None):
            self.assertNotIn("data-words-at", storage_panel("Kitchen", invalid))

    def test_feeding_reads_the_first_babys_first_goal_attitude_only_with_a_complete_save(self):
        data = bytearray(body(dependent=body()))
        layout = save_layout.save_layout(framed(bytes(data), 2))
        # Each descriptor has a four-byte count. The sprite descriptor precedes the ten goals.
        at = layout["attitudes"].start - 0x435 + len(MARKER) + len(rows(43, 23)) + 4
        for value, fixed, drift, rate, expected in (
                (29, 0, 0, 0, "29,0,0"), (32, 0, -4, 2, "32,-4,2"), (25, 1, 7, 60, "25,7,0"),
                (101, 0, 0, 60, None), (25, 2, 0, 60, None), (20, 0, 1, 0, None), (20, 0, 101, 1, None)):
            with self.subTest(fields=(value, fixed, drift, rate)):
                data[at:at + 23] = word(value) + word(8) + bytes([fixed]) + bytes(6) + struct.pack("<ii", drift, rate)
                panel = storage_panel("Kitchen", framed(bytes(data), 2))
                if expected is None:
                    self.assertNotIn("data-trait-zero", panel)
                else:
                    self.assertIn(f'data-trait-zero="{expected}"', panel)
                    self.assertNotIn("data-trait-zero", storage_panel("Kitchen", framed(bytes(data))))

    def test_wardrobe_offsets_need_the_complete_save_and_the_live_babys_matching_caches(self):
        data = body(dependent=body())
        self.assertNotIn("data-wardrobe-at", storage_panel("Nursery", framed(data, 2)))
        caches = b"[Texture List]\n\0\xaa\xcc\xbb\x03" * 2
        data = data.replace(CACHES, caches, 1)
        records = 0x435 + data.index(caches) + len(caches) + 4
        names = 0x435 + data.index(MARKER + bytes((1, 0, 0, 0))) - 256
        panel = storage_panel("Nursery", framed(data, 2))
        self.assertIn(f'data-wardrobe-at="{records},{names}"', panel)
        self.assertNotIn("data-wardrobe-at", storage_panel("Nursery", framed(data)))

    def test_the_last_diaper_and_socks_are_terminated_names_before_the_history_marker(self):
        data = bytearray(body(dependent=body()))
        at = data.index(MARKER + bytes((1, 0, 0, 0))) - 256
        data[at:at + 128] = b'Blue & "White"\0'.ljust(128, b"x")
        data[at + 128:at + 256] = b"Caf\xe9 Socks\0".ljust(128, b"y")
        panel = storage_panel("Nursery", framed(bytes(data), 2))
        self.assertIn('data-last-diaper="Blue &amp; &quot;White&quot;"', panel)
        self.assertIn('data-last-socks="Café Socks"', panel)
        self.assertNotIn("data-last-", storage_panel("Nursery", framed(bytes(data))))
        data[at:at + 256] = b"x" * 128 + b"\x81\0".ljust(128, b"y")
        self.assertNotIn("data-last-", storage_panel("Nursery", framed(bytes(data), 2)))

    def test_the_nursery_distinguishes_an_explicit_clean_diaper_from_no_override(self):
        save = framed(body())
        self.assertNotIn("data-diaper-status", storage_panel("Nursery", save))
        for status in (0, 1):
            panel = storage_panel("Nursery", save, diaper_status=status)
            self.assertIn(f'data-diaper-status="{status}"', panel)
            self.assertIn("data-spot-lists", panel)

    def test_two_ancestry_branches_and_a_dependent_end_before_the_first_babys_tail(self):
        node = bytes(16) + text(b"a") + text(b"") + text(b"bc") + bytes(13)
        leaf = node + b"\0\0"
        ancestry = node + b"\1" + leaf + b"\1" + node + b"\0\1" + leaf
        save = framed(body(dependent=body(), ancestry=ancestry), 2)
        layout = save_layout.save_layout(save)
        self.assertEqual(b"".join(save[part] for part in layout.values()), save)
        self.assertEqual(save[layout["additionalGenomeAndAncestry"]], GENOME + APPEARANCE + ancestry + bytes(5))
        self.assertEqual(save[layout["dependent.development"]], STAGES)
        self.assertEqual(layout["dependent.tail"].stop, layout["tail"].start)

    def test_a_valid_checksum_cannot_hide_broken_counts_markers_or_trailing_data(self):
        data = body()
        for invalid in (data[:0x324], data[:-1], data + b"x",
                        data.replace(CACHES, CACHES.replace(b"\xaa", b"\xff", 1)),
                        data.replace(GENOME, word(42) + GENOME[4:]),
                        data.replace(rows(43, 23), rows(42, 23)),
                        data.replace(rows(645, 1), rows(644, 1)),
                        data.replace(b"pfmagic3\0", b"pfmagic2\0"),
                        data.replace(text(NOTE), word(0xffffffff) + NOTE),
                        body(ancestry=bytes(41) + b"\2\0"),
                        body(dependent=body(dependent=body()))):
            with self.subTest(length=len(invalid)):
                save = framed(invalid)
                self.assertEqual(saved_body_and_portraits(save)[0], invalid)
                with self.assertRaises(AssetError):
                    save_layout.save_layout(save)

    def test_both_checksums_and_the_number_and_framing_of_portraits_must_match(self):
        save = framed(body())
        for invalid in (save[:-1], save + b"x", framed(body(), 2), framed(body(dependent=body())),
                        bytes([save[0] ^ 1]) + save[1:], save.replace(NOTE, NOTE[:-1] + b"x")):
            with self.assertRaises(AssetError):
                save_layout.save_layout(invalid)

    def test_the_command_prints_only_part_names_offsets_and_sizes_without_writing_the_source(self):
        save = framed(body())
        output = io.StringIO()
        with TemporaryDirectory() as directory:
            source = Path(directory) / f"{saved_baby_identity(save)[0]}.baby"
            source.write_bytes(save)
            with patch("sys.argv", ["save_layout", str(source)]), redirect_stdout(output):
                save_layout.main()
            self.assertEqual(source.read_bytes(), save)
            self.assertEqual(list(source.parent.iterdir()), [source])
        ranges = json.loads(output.getvalue())
        self.assertEqual(ranges["header"], {"offset": 0, "size": 0x435})
        self.assertEqual(ranges["genome"]["size"], len(GENOME))
        self.assertEqual(set(ranges), set(save_layout.save_layout(save)))
        self.assertTrue(all(set(part) == {"offset", "size"} for part in ranges.values()))
        self.assertTrue(all(type(value) is int for part in ranges.values() for value in part.values()))
