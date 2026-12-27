"""Compare feeding with the rebuilt house or an installation selected by BABYZ_GAME_DIR.

The scripts, drawings and toy modules work with both sources. The original program comparisons
need Babyz.exe and Capstone. The Kitchen comparison generates the floor, refrigerator and Limbo records.
"""
import json
import os
from pathlib import Path
import struct
from tempfile import TemporaryDirectory
import unittest
import xml.etree.ElementTree as ET

from server.petz.assets import PeFile, lnz_sections
from server.petz.scp import ScpFile, command_table
from server.petz.textures import indexed_bitmap
from tests.babyz.room_fixture import write_room_keys
from tools.babyz.care_fields import POD_FIELDS
from tools.babyz.entry_animation import (CHAIR_HANDOFF_GROUPS, CHAIR_IDLE_GROUPS, REFUSAL_GROUPS, chair_frames,
                                         chair_tray_groups, eat_held_groups, food_reaction_groups, layered_poses,
                                         metascripts, table_groups, transition_action, vocal_actions)
from tools.babyz.kitchen_feeding import portion_views
from tools.babyz.kitchen_fridge import FOODS
from tools.babyz.kitchen_preview import KITCHEN_MODULE
from tools.babyz.nursery_browser import saved_toy_placements
from tools.babyz.nursery_inventory import sound_paths
from tools.babyz.nursery_preview import toy_filmstrip
from tools.babyz.pose_preview import TRAY_BALL, added_ball
from tools.babyz.program import EXECUTABLE, script_source
from tools.babyz.room_inventory import at_rva

GAME_DIR = os.environ.get("BABYZ_GAME_DIR")
IMAGE_BASE = 0x400000
BABY_VTABLE = 0x6ce744
XBRAIN_VTABLE = 0x6c8784
HIGH_CHAIR_HOST_VTABLE = 0x6d56b4
HIGH_CHAIR_VTABLE = 0x6d56ec
SPOON_VTABLE = 0x6da504
# The Milk Bottle module's image base.
MILK_BASE = 0x10000000
NEW_STATE = "0x5885da"
WRITE = "dword ptr [0x6c8308]"
TIME = "dword ptr [0x6c841c]"
RAND = "dword ptr [0x6c842c]"


@unittest.skipUnless(GAME_DIR and (Path(GAME_DIR) / EXECUTABLE).is_file(),
                     "Set BABYZ_GAME_DIR to the Babyz installation to compare the feeding rules with Babyz.exe.")
class InstalledFeedingTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        import capstone
        cls.exe = PeFile(Path(GAME_DIR) / EXECUTABLE)
        cls.decoder = capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_32)

    def read(self, address, size):
        offset = self.exe.rva_offset(address - IMAGE_BASE, size)
        return self.exe.data[offset:offset + size]

    def at(self, *addresses):
        """The instruction that starts at each address, as (mnemonic, operands)."""
        found = []
        for address in addresses:
            instruction = next(self.decoder.disasm(self.read(address, 15), address))
            found.append((instruction.mnemonic, instruction.op_str))
        return found

    def same(self, rows):
        """Each (address, mnemonic, operands) row decodes as written."""
        self.assertEqual(self.at(*(row[0] for row in rows)), [row[1:] for row in rows])

    def slot(self, table, offset):
        return struct.unpack("<I", self.read(table + offset, 4))[0]

    def literal(self, address):
        return self.read(address, 64).partition(b"\0")[0].decode("cp1252")

    def test_save_body_starts_with_the_fields_and_brain_values_of_petzinfopod(self):
        # PetzInfo::StreamOut begins with PetzInfoPODandThumb::StreamOut, which begins with PetzInfoPOD::StreamOut.
        self.same([(0x60136c, "call", "0x603f70"), (0x603f7e, "call", "0x603b72")])
        # Each ostream::write call as (object field added to the base, immediates pushed since the last write).
        writes, pushed, field = [], [], None
        for instruction in self.decoder.disasm(self.read(0x603b72, 0x200), 0x603b72):
            if instruction.mnemonic == "push" and instruction.op_str[0].isdigit():
                pushed.append(int(instruction.op_str, 0))
            elif instruction.mnemonic == "add" and instruction.op_str.split(", ")[1][0].isdigit():
                field = int(instruction.op_str.split(", ")[1], 0)
            elif (instruction.mnemonic, instruction.op_str) == ("call", WRITE):
                writes.append((field, tuple(pushed)))
                pushed, field = [], None
            elif instruction.mnemonic == "ret":
                break
        # The marker literal, the packed fields and the block, then the field after the nine brain values.
        self.assertEqual(writes[0], (None, (9, 0x6d17f0)))
        self.assertEqual(self.read(0x6d17f0, 9), b"pfmagic1\0")
        self.assertEqual(writes[1:-1], [(name, (width,)) for name, width in POD_FIELDS])
        self.assertEqual(writes[-1], (0x9c4, (4,)))
        self.same([(0x603d1a, "cmp", "dword ptr [ebp - 4], 9"), (0x603d27, "imul", "edx, edx, 0x2c"),
                   (0x603d2d, "mov", "ecx, dword ptr [eax + 0x9b8]"), (0x603d40, "call", "dword ptr [eax + 0x38]")])
        # The vector holds plain XBrain objects; StreamOut writes the four-byte value at +4.
        self.same([(0x5f0f24, "call", "0x492ee0"), (0x49342d, "push", "4"), (0x493432, "add", "eax, 4"),
                   (0x493439, "call", WRITE)])
        for offset, target in ((0xc, 0x492f70), (0x10, 0x492f81), (0x14, 0x4930f9), (0x18, 0x49311b),
                               (0x28, 0x493180), (0x2c, 0x4931b0), (0x38, 0x493426), (0x3c, 0x493445)):
            self.assertEqual(self.slot(XBRAIN_VTABLE, offset), target, hex(offset))

    def test_brain_values_stay_between_0_and_100_and_drift_toward_their_centre(self):
        self.same([(0x492f8a, "cmp", "dword ptr [ebp + 8], 0"), (0x492f90, "mov", "dword ptr [ebp + 8], 0"),
                   (0x492f97, "cmp", "dword ptr [ebp + 8], 0x64"), (0x492f9d, "mov", "dword ptr [ebp + 8], 0x64")])
        self.same([(0x493106, "add", "ecx, dword ptr [ebp + 8]"), (0x493112, "call", "dword ptr [eax + 0x10]")])
        # The constructor clears the deadline. Type 2 steps once only when timeGetTime() / 17 passes it,
        # then schedules the next step from a fresh reading of the clock.
        self.same([(0x492f25, "mov", "dword ptr [eax + 0x24], 0"), (0x55a288, "call", "dword ptr [edx + 8]"),
                   (0x4931e1, "cmp", "dword ptr [ebp - 0x34], 2"),
                   (0x49339d, "call", "dword ptr [0x6c8710]"),
                   (0x4933a5, "mov", "ecx, 0x11"), (0x4933af, "cmp", "dword ptr [edx + 0x24], eax"),
                   (0x4933b2, "jae", "0x49340e"), (0x4933bd, "cmp", "edx, dword ptr [ecx + 0x14]"),
                   (0x4933c8, "add", "ecx, 1"), (0x4933e5, "sub", "ecx, 1"),
                   (0x4933ee, "call", "dword ptr [0x6c8710]"), (0x493400, "mov", "ecx, dword ptr [edx + 0x18]"),
                   (0x493403, "imul", "ecx, ecx, 0x3c"), (0x49340b, "mov", "dword ptr [edx + 0x24], eax")])
        # LoadBabyBiorhythms: energy and fullness are type 2 with centre 0 and rate 30.
        self.same([(0x58bfab, "push", "0"), (0x58bfad, "push", "2"), (0x58c00b, "call", "dword ptr [edx + 0x28]"),
                   (0x58c01d, "push", "0x1e"), (0x58c043, "call", "dword ptr [eax + 0x2c]"),
                   (0x58c055, "push", "1"), (0x58c057, "push", "2"), (0x58c059, "mov", "eax, 1"),
                   (0x58c0bb, "call", "dword ptr [eax + 0x28]"), (0x58c0cd, "push", "0x1e"),
                   (0x58c0f6, "call", "dword ptr [edx + 0x2c]"), (0x58c108, "push", "2"), (0x58c10a, "push", "1")])
        # Shell mode zero sets the age to GetJuvenileAge. A long visit adds six every 1,209,600 updates.
        self.same([(0x58c3bb, "mov", "ecx, 8"), (0x58c3d4, "call", "0x6010c2"), (0x58c3e8, "call", "dword ptr [edx + 0x10]"),
                   (0x55a2ae, "cmp", "dword ptr [eax + 0x46e0], 0x127500"), (0x55a2d9, "push", "6")])

    def test_a_new_launch_day_advances_age_and_code_adoption_starts_at_zero(self):
        # LoadAdoptedPets checks the shell's new-day flag, reads brain 8 and compares it with GetJuvenileAge.
        self.same([(0x5fee09, "mov", "dl, byte ptr [ecx + 0x678]"), (0x5fee11, "je", "0x5fef38"),
                   (0x5fee30, "mov", "eax, 8"), (0x5fee5a, "call", "dword ptr [edx + 0xc]"),
                   (0x5fee63, "call", "0x6010c2"), (0x6010c5, "mov", "eax, 0xc"),
                   (0x5fee68, "cmp", "dword ptr [ebp - 0xcbc], eax"), (0x5fee6e, "jg", "0x5fee81"),
                   (0x5fee76, "add", "eax, 3"), (0x5fee87, "add", "ecx, 6"),
                   (0x5fee90, "cmp", "dword ptr [ebp - 0xcbc], 0x64"), (0x5fee97, "jle", "0x5feea3"),
                   (0x5fee99, "mov", "dword ptr [ebp - 0xcbc], 0x64"), (0x5feec2, "mov", "eax, 8"),
                   (0x5feeec, "call", "dword ptr [edx + 0x10]")])
        # The shell normally starts in mode one. CreateBaby writes zero after InitBabySprite.
        self.same([(0x4cc485, "mov", "dword ptr [ecx + 0x594], 1"), (0x58c320, "cmp", "dword ptr [ecx + 0x594], 0"),
                   (0x58c327, "jne", "0x58c3eb"), (0x60fc8e, "call", "0x60ffb7"),
                   (0x61016e, "call", "dword ptr [eax + 0x538]"), (0x610209, "push", "0"),
                   (0x61020b, "mov", "edx, 8"), (0x610235, "call", "dword ptr [eax + 0x10]"),
                   (0x64fd84, "mov", "eax, 8"), (0x64fda0, "call", "0x6010c2")])
        # The long visit and the appearance update. UpdateLinezFileStuff averages both Linez caches.
        self.assertEqual(self.slot(BABY_VTABLE, 0x90c), 0x58be3e)
        self.same([(0x55a299, "add", "ecx, 1"), (0x55a2ae, "cmp", "dword ptr [eax + 0x46e0], 0x127500"),
                   (0x55a2b8, "jl", "0x55a305"), (0x55a2c0, "mov", "dword ptr [ecx + 0x46e0], 0"),
                   (0x55a2d9, "push", "6"), (0x55a2db, "mov", "ecx, 8"),
                   (0x55a302, "call", "dword ptr [edx + 0x14]"), (0x55a39f, "call", "dword ptr [eax + 0x90c]"),
                   (0x58be5a, "mov", "edx, 8"), (0x58be95, "mov", "ecx, 0x64"),
                   (0x58be9a, "sub", "ecx, dword ptr [ebp - 8]"), (0x58bea1, "add", "edx, 0x628a0"),
                   (0x58beab, "add", "eax, 0x31450"), (0x58beb4, "call", "0x4c234e")])
        self.same([(0x6014cb, "add", "eax, 0x9547c"), (0x6014df, "add", "ecx, 0x95480")])

    def test_area_entry_sets_the_shell_mode_and_the_screen_saver_toggles_its_flag(self):
        self.same([(0x4cc485, "mov", "dword ptr [ecx + 0x594], 1"),
                   (0x687aa7, "call", "dword ptr [edx + 0xf0]"),
                   (0x687aad, "mov", "ecx, dword ptr [0x7c4858]"),
                   (0x687ab3, "mov", "dword ptr [ecx + 0x594], eax")])
        # Area, Playpen, Fullscreen and ScreenSaver answer GetShlMode on entry.
        for table, mode in ((0x6c8c04, 1), (0x6d0f74, 1), (0x6cd4d8, 2), (0x6cd624, 3)):
            start = self.slot(table, 0xf0)
            self.same([(start + 7, "mov", f"eax, {mode}"), (start + 15, "ret", "")])
        self.same([(0x690f53, "mov", "edx, dword ptr [0x7c4858]"),
                   (0x690f59, "mov", "byte ptr [edx + 0x2b], 1"),
                   (0x6913bb, "mov", "eax, dword ptr [0x7c4858]"),
                   (0x6913c0, "mov", "byte ptr [eax + 0x2b], 0"),
                   (0x691633, "mov", "edx, dword ptr [0x7c4858]"),
                   (0x691639, "mov", "byte ptr [edx + 0x2b], 0")])

    def test_loading_rests_a_baby_that_was_away_more_than_180_minutes(self):
        self.same([(0x591181, "call", TIME), (0x59119f, "mov", "dword ptr [eax + 0x50], edx"),
                   (0x58c40b, "mov", "eax, dword ptr [edx + 0x50]"), (0x58c413, "call", "dword ptr [0x6c8420]"),
                   (0x58c41c, "fdiv", "qword ptr [0x6c8b40]"), (0x58c42c, "cmp", "dword ptr [ebp - 0x74], 0xb4"),
                   (0x58c43e, "cmp", "dword ptr [eax + 0x594], 0"), (0x58c445, "je", "0x58c495"),
                   (0x58c458, "mov", "dl, byte ptr [ecx + 0x2b]"), (0x58c482, "jne", "0x58c495"),
                   (0x58c48f, "je", "0x58cb90"),
                   (0x58c4a4, "push", "0x64"), (0x58c4a6, "xor", "ecx, ecx"), (0x58c4ca, "call", "dword ptr [edx + 0x10]")])
        self.assertEqual(struct.unpack("<d", self.read(0x6c8b40, 8))[0], 60.0)
        # With shell byte 0x2b fullness becomes 50; value 4 becomes 0.
        self.same([(0x58c4dd, "mov", "cl, byte ptr [eax + 0x2b]"), (0x58c519, "push", "0x32"), (0x58c51b, "mov", "edx, 1"),
                   (0x58c542, "call", "dword ptr [eax + 0x10]"), (0x58c554, "push", "0"), (0x58c556, "mov", "eax, 4"),
                   (0x58c57d, "call", "dword ptr [edx + 0x10]")])
        # A long absence below fullness 10 can set value 5 to 1; a positive value 5 later resets fullness to 50.
        self.same([(0x58c6b1, "mov", "eax, 1"), (0x58c6e1, "cmp", "dword ptr [ebp - 0x14], 0xa"), (0x58c6f3, "push", "0x19"),
                   (0x58c781, "cmp", "dword ptr [ebp - 0x10], 0"), (0x58c78b, "push", "1"), (0x58c7c9, "push", "1"),
                   (0x58c7cb, "mov", "ecx, 5"), (0x58c7f5, "call", "dword ptr [edx + 0x10]"),
                   (0x58c81c, "cmp", "dword ptr [ebp - 0x10], 0"), (0x58c8dd, "push", "0x32"), (0x58c8df, "mov", "eax, 1"),
                   (0x58c909, "call", "dword ptr [edx + 0x10]")])

    def test_each_meal_raises_fullness_and_fatness_and_stamps_the_time(self):
        self.assertEqual(self.slot(BABY_VTABLE, 0x65c), 0x5a19e4)
        self.same([(0x5a19f8, "mov", "dword ptr [ebp - 4], 4"), (0x5a1a0f, "mov", "eax, 1"),
                   (0x5a1a2d, "call", "dword ptr [edx + 0x14]"), (0x5a1a30, "push", "7"),
                   (0x5a1a3a, "call", "dword ptr [edx + 0x238]"), (0x5a1a40, "cmp", "eax, 5"), (0x5a1a45, "push", "0x32"),
                   (0x5a1a4f, "call", "dword ptr [edx + 0x394]"), (0x5a1a65, "mov", "dword ptr [ebp - 8], 3"),
                   (0x5a1a7c, "mov", "eax, 2"), (0x5a1a9a, "call", "dword ptr [edx + 0x14]"), (0x5a1a9f, "call", TIME),
                   (0x5a1abd, "mov", "dword ptr [eax + 0x40], edx")])

    def test_chewing_swallows_once_the_chew_count_runs_out(self):
        # RunUpdate calls HandleVocalization before the state can bite or pop a frame. A bite at
        # the start of this update skips ordinary speech, including on the swallow.
        self.assertEqual([self.slot(BABY_VTABLE, at) for at in (0x59c, 0xa8)], [0x434098, 0x4d86ae])
        self.same([(0x5880d4, "call", "dword ptr [edx + 0x59c]"), (0x5881df, "call", "dword ptr [edx + 0x10]"),
                   (0x4340a4, "cmp", "dword ptr [eax + 0x7540], 0"), (0x4340ab, "jle", "0x43417a"),
                   (0x4340b1, "push", "0"), (0x4340bb, "call", "dword ptr [edx + 0xa8]"),
                   (0x4340c3, "jg", "0x434175"), (0x4340c9, "push", "0x5a"),
                   (0x4340d3, "call", "dword ptr [edx + 0x394]"), (0x4340e0, "je", "0x434175"),
                   (0x4340ef, "sub", "ecx, 1"), (0x43410b, "push", "0x155"),
                   (0x434124, "push", "0x156"), (0x434137, "push", "0xb"), (0x43415f, "call", "dword ptr [edx + 0x65c]"),
                   (0x43416f, "call", "dword ptr [edx + 0x658]"), (0x434175, "jmp", "0x43463f")])
        # PossiblyChompDownOnFood: food within 10 of the open mouth, actions 279 and 346 (443 and 464 in a chair).
        self.same([(0x5a001a, "cmp", "dword ptr [ebp + 0x10], 0xa"), (0x5a003d, "and", "ecx, 0xa4"),
                   (0x5a0043, "add", "ecx, 0x117"), (0x5a005f, "and", "ecx, 0x76"), (0x5a0062, "add", "ecx, 0x15a"),
                   (0x5a017f, "push", "7"), (0x5a0181, "push", "3"), (0x5a0183, "call", "0x4f9165"), (0x5a018b, "add", "eax, 1"),
                   (0x5a0191, "mov", "dword ptr [ecx + 0x7540], eax"), (0x5a0197, "push", "0x11"),
                   (0x5a01e2, "push", "0x157"), (0x5a0205, "push", "0x7959d0"), (0x5a0311, "push", "0x158"),
                   (0x5a0355, "cmp", "eax, 0x1c"), (0x5a0393, "push", "0x7959f0"), (0x5a04c1, "call", "dword ptr [edx + 0x7c]"),
                   (0x5a0adf, "push", "0x50"), (0x5a0b3f, "mov", "dword ptr [eax + 0x7618], 0xf")])
        for address in (0x7959d0, 0x7959f0):
            self.assertEqual(self.literal(address), "\\Resource\\Toyz\\Food Blob.toy")

    def test_food_on_a_spoon_can_go_to_the_cursor_and_back_to_another_spoon(self):
        # RunClicks checks the filled flag, XBallz::HitTest's strict edges and a ball number above 18.
        self.same([(0x63d405, "mov", "cl, byte ptr [eax + 0xa20]"), (0x63d40d, "je", "0x63d661"),
                   (0x63d539, "call", "0x489ff5"), (0x48a11c, "jle", "0x48a14f"), (0x48a129, "jge", "0x48a14f"),
                   (0x48a137, "jle", "0x48a14f"), (0x48a145, "jge", "0x48a14f"),
                   (0x63d541, "cmp", "dword ptr [ebp - 0x14], 0x13"), (0x63d545, "jl", "0x63d661"),
                   (0x63d613, "call", "dword ptr [edx + 0x450]"), (0x63d632, "call", "dword ptr [edx + 0x290]")])
        # MakeFoodBlob clears the Spoon before reading its flavor. It keeps the color and concept.
        self.assertEqual([self.slot(SPOON_VTABLE, at) for at in (0x444, 0x448, 0x44c, 0x450)],
                         [0x63e1cc, 0x58b7f0, 0x63e221, 0x63d66d])
        self.same([(0x63d67e, "call", "dword ptr [edx + 0x444]"), (0x63e20b, "push", "0xd"),
                   (0x63d6d6, "mov", "edx, dword ptr [ecx + 0x3e08]"), (0x63d6dd, "push", "7"),
                   (0x63d6e7, "call", "dword ptr [edx + 0x238]"), (0x63d6f1, "mov", "ecx, dword ptr [eax + 0x3da4]"),
                   (0x63d70a, "call", "dword ptr [edx + 0x440]")])
        # RunClicksDropped looks for a BowlMatch (8) first, then an empty SpoonMatch (50), then drops as usual.
        self.assertEqual(self.slot(0x6d3fd4, 0x254), 0x6276a0)
        self.same([(0x411af9, "cmp", "eax, 8"), (0x62773d, "call", "0x506140"),
                   (0x6277b4, "call", "dword ptr [edx + 0x40]"), (0x6277d3, "call", "dword ptr [eax + 0x38]"),
                   (0x62785c, "call", "dword ptr [edx + 0x7c]"), (0x411bd9, "cmp", "eax, 0x32"),
                   (0x6278d1, "call", "0x506140"), (0x627a09, "call", "dword ptr [eax + 0x448]"),
                   (0x627a82, "call", "dword ptr [edx + 0x44c]"), (0x627a98, "call", "dword ptr [edx + 0x7c]"),
                   (0x627b2d, "call", "0x67af23")])

    def test_a_serving_in_the_babys_hand_uses_the_tug_grip(self):
        # A scoop on the tray or floor and a bite taken back out of the mouth in the chair or on the floor
        # all pass true for AttachSprite argument seven. The floor fight uses universal ball 23 instead of 20.
        for start, call, register, ball in ((0x55d69d, 0x55d6c6, "edx", 20), (0x533cb2, 0x533cdb, "edx", 23),
                                            (0x5c6a33, 0x5c6a5f, "edx", 20), (0x55f802, 0x55f82b, "eax", 20)):
            with self.subTest(call=hex(call)):
                self.assertEqual(self.read(start, 14), bytes.fromhex("6a006a016a006aff6a006a006a") + bytes([ball]))
                self.same([(call, "call", f"dword ptr [{register} + 0x49c]")])
        # The Food Blob passes HandleUserTugging's character exclusion. The tenth update detaches it
        # and calls AttachedToGrabbing. test_installed_tickling follows the shift grip and count.
        self.assertEqual(self.slot(BABY_VTABLE, 0x49c), 0x5d7cea)
        self.assertEqual(self.slot(0x6d3fd4, 0x18), 0x419810)
        self.same([(0x55b148, "call", "dword ptr [edx + 0x18]"), (0x419817, "xor", "al, al"),
                   (0x55b16f, "mov", "edx, dword ptr [ecx + 0x39fc]"),
                   (0x55b2c6, "cmp", "dword ptr [ecx + 0x7458], 0xa"),
                   (0x55b314, "call", "dword ptr [edx + 0x4a8]"), (0x55b322, "call", "dword ptr [edx + 0x2f8]")])
        blob = PeFile(Path(GAME_DIR) / "Resource/Toyz/Food Blob.toy")
        for offset, thunk, address, name in ((0x18, 0x1e5e, 0x2494, b"?GetIsChrz@XSprite@@UBE_NXZ"),
                                             (0x2f8, 0x1a14, 0x21b8, b"?AttachedToGrabbing@AlpoSprite@@UAEXXZ")):
            self.assertEqual(at_rva(blob, 0x25f0 + offset, 4), struct.pack("<I", 0x10000000 + thunk))
            self.assertEqual(at_rva(blob, thunk, 6), b"\xff\x25" + struct.pack("<I", 0x10000000 + address))
            symbol = struct.unpack("<I", at_rva(blob, address, 4))[0] + 2
            self.assertEqual(at_rva(blob, symbol, len(name) + 1), name + b"\0")

    def test_a_stopped_food_blob_spreads_its_balls_before_deletion(self):
        # Sprite_FoodBlob::RunUpdate pops first, then checks the draw point against both copies
        # of its last position. A match starts the five-update countdown and plays foley 5.
        table = 0x6d3fd4
        self.assertEqual([self.slot(table, at) for at in (0x40, 0x78, 0x7c, 0x198, 0x384)],
                         [0x42c6e0, 0x42cb70, 0x642af6, 0x4e5b6b, 0x643791])
        self.same([(0x6265d4, "call", "0x4d5ed1"), (0x6265dc, "cmp", "dword ptr [eax + 0xa20], 0"),
                   (0x6265f6, "mov", "dword ptr [edx + 0x8a8], 0x4e20"), (0x626603, "mov", "byte ptr [eax + 0x8b4], 1"),
                   (0x62670a, "call", "dword ptr [edx + 0x40]"), (0x626716, "cmp", "edx, dword ptr [eax]"),
                   (0x626740, "cmp", "edx, dword ptr [eax + 4]"), (0x626767, "cmp", "edx, dword ptr [eax]"),
                   (0x62678d, "cmp", "edx, dword ptr [eax + 4]"), (0x626795, "mov", "dword ptr [eax + 0xa20], 5"),
                   (0x6267a1, "push", "5"), (0x6267b5, "call", "dword ptr [eax + 0x384]"),
                   (0x6267ff, "mov", "dword ptr [eax + 0xa24], ecx"), (0x62681d, "mov", "dword ptr [ecx + 0xa2c], edx")])
        # A hit on a baby sets the same depth and sort flag immediately, before the countdown.
        self.same([(0x626b60, "mov", "dword ptr [ecx + 0x43f8], 0x4e20"), (0x626b70, "mov", "byte ptr [edx + 0x4404], 1")])
        # Decrement, delete at zero, otherwise give fudgers 27 and 26 offsets of 150 and -9
        # times six minus the remaining count. Oberon draws before collecting deleted sprites.
        self.same([(0x626613, "sub", "edx, 1"), (0x626619, "mov", "dword ptr [eax + 0xa20], edx"),
                   (0x626629, "jg", "0x626647"), (0x62663f, "call", "dword ptr [eax + 0x7c]"),
                   (0x62664a, "mov", "edx, 6"), (0x62664f, "sub", "edx, dword ptr [ecx + 0xa20]"),
                   (0x626655, "imul", "edx, edx, 0x96"), (0x62665c, "mov", "eax, 0x1b"), (0x626671, "call", "0x4ae3f7"),
                   (0x626679, "mov", "eax, 6"), (0x62667e, "sub", "eax, dword ptr [edx + 0xa20]"),
                   (0x626684, "imul", "eax, eax, 9"), (0x626689, "sub", "ecx, eax"),
                   (0x62668c, "mov", "edx, 0x1a"), (0x6266a1, "call", "0x4ae3f7"),
                   (0x5f331b, "call", "0x4f599e"), (0x5f34bb, "call", "0x5f3d88")])
        # PopScriptOnHoldPoint calls UpdateFudgers before MoveFrameRect, using both default scales.
        self.same([(0x4d5f07, "call", "0x4dd395"), (0x4dd400, "call", "dword ptr [edx + 0x198]"),
                   (0x4dd42c, "call", "0x485102"), (0x4e5d20, "mov", "ecx, 0x1a"),
                   (0x4e5d94, "mov", "ecx, dword ptr [eax + 0x22fd8]"), (0x4e5da6, "mov", "dword ptr [edx + 0x38b8], ecx"),
                   (0x4e5de8, "mov", "ecx, 0x1b"), (0x4e5e5c, "mov", "ecx, dword ptr [eax + 0x22fd4]"),
                   (0x4e5e6e, "mov", "dword ptr [edx + 0x3890], ecx")])

    def test_the_spoon_and_food_blob_copy_texture_entries_and_paint_with_the_palette_color(self):
        # Both SetFood methods copy 0x108-byte entries, then use SetBallColor. The Food Blob's
        # filmstrip and the stain use RemapColor with the ten colors starting at 135.
        self.same([(0x63e283, "add", "ecx, 0x3d98"), (0x63e33c, "imul", "edx, edx, 0x108"),
                   (0x63e3a7, "mov", "dword ptr [eax + 0x3da4], ecx"), (0x63e3c7, "mov", "dword ptr [ebp - 4], 0x13"),
                   (0x63e3d9, "cmp", "dword ptr [ebp - 4], 0x16"), (0x63e3fc, "call", "0x48916f"),
                   (0x627c08, "add", "ecx, 0x3d98"), (0x627cdd, "imul", "edx, edx, 0x108"),
                   (0x627d3e, "mov", "dword ptr [edx + 0x3da4], eax"), (0x627d44, "mov", "dword ptr [ebp - 4], 0"),
                   (0x627d56, "cmp", "dword ptr [ebp - 4], 0xa"), (0x627d79, "call", "0x48916f"),
                   (0x627d80, "push", "0xa"), (0x627d8c, "push", "0x87"), (0x627d9a, "call", "0x4ad6d1"),
                   (0x628abb, "push", "0xa"), (0x628aca, "push", "0x87"), (0x628adb, "call", "0x4ad6d1")])

    def test_bottle_feeding_alternates_two_actions_until_the_baby_is_full(self):
        # The suckle goal answers event 20 at priority 99; its plan refuses an unneeded medicine, walks, then suckles.
        self.same([(0x54daa6, "cmp", "dword ptr [ebp + 0x10], 0x14"), (0x54e238, "mov", "dword ptr [eax], 0x63"),
                   (0x576365, "push", "0x10"), (0x57637d, "push", "3"), (0x576395, "push", "4"), (0x5763ae, "push", "0x24"),
                   (0x576447, "push", "0x29a")])
        self.assertEqual(self.at(0x52d295, 0x52d29a), [("push", "0x2e"), ("call", NEW_STATE)])
        self.same([(0x58ae83, "mov", "dword ptr [ecx + 0x5420], 0x3e"), (0x58b2c1, "call", "dword ptr [eax + 0x40c]"),
                   (0x58b2ca, "cmp", "dword ptr [ebp - 0x10], 0x64"), (0x58b2ee, "call", "dword ptr [edx + 0x438]"),
                   (0x58b390, "push", "0x10"), (0x58b3df, "cmp", "eax, 0x23"), (0x58b408, "call", "dword ptr [edx + 0x448]"),
                   (0x58b42a, "mov", "edx, 4"), (0x58b45d, "add", "ecx, 0x19"), (0x58b463, "cmp", "dword ptr [ebp - 0x20], 0x64"),
                   (0x58b483, "mov", "edx, 4"), (0x58b4c0, "cmp", "dword ptr [ebp - 0x20], 0x64"), (0x58b4c6, "push", "3"),
                   (0x58b4dc, "call", "dword ptr [edx + 0x5c]"), (0x58b4f2, "and", "ecx, 0x80000001"),
                   (0x58b521, "call", "dword ptr [eax + 0x65c]"), (0x58b53b, "cmp", "eax, 0x5f"),
                   (0x58b54e, "call", "dword ptr [eax + 0x4fc]"), (0x58b556, "cmp", "eax, 0x1e"),
                   (0x58b55d, "and", "ecx, 0xfffffff1"), (0x58b560, "add", "ecx, 0x14"),
                   (0x58b5d2, "cmp", "dword ptr [eax + 0x7564], 0xa"), (0x58b65a, "cmp", "dword ptr [eax + 0x5420], 0x28b"),
                   (0x58b679, "cmp", "edx, 0x4b"), (0x58b688, "and", "eax, 0xfffffdb3"), (0x58b6b0, "cmp", "edx, 0x5f")])
        # On exit a hungry baby wants the bottle again.
        self.same([(0x58b0d6, "cmp", "dword ptr [ebp - 0x18], 0xa"), (0x58b0dc, "cmp", "dword ptr [ebp - 0x18], 0x1e"),
                   (0x58b0f9, "cmp", "edx, 0x1e"), (0x58b127, "push", "0x64"), (0x58b146, "call", "dword ptr [edx + 0x608]"),
                   (0x58b186, "call", "dword ptr [edx + 0x878]")])

    def test_hand_feeding_needs_an_edible_offer_and_ends_when_full(self):
        self.assertEqual(self.at(0x52c15f, 0x52c164), [("push", "0x17"), ("call", NEW_STATE)])
        self.same([(0x59e69e, "push", "0xc"), (0x59e6b4, "cmp", "eax, 0x63"), (0x59e6b9, "push", "4"),
                   (0x59e795, "cmp", "eax, 0x1e"), (0x59e7e7, "cmp", "eax, 0x32"), (0x59e914, "and", "eax, 0x1af"),
                   (0x59e919, "add", "eax, 2"), (0x59f216, "cmp", "dword ptr [ebp - 0x18], 0x5f"),
                   (0x59f223, "cmp", "dword ptr [ecx + 0x7540], 0"), (0x59f248, "and", "edx, 0xfffffff6"),
                   (0x59f24b, "add", "edx, 0x14"), (0x59f24e, "imul", "edx, edx, 0xe"), (0x59f632, "cmp", "eax, 0x1e"),
                   (0x59f639, "and", "ecx, 0xffffffec"), (0x59f63c, "add", "ecx, 0x19")])
        for address, offset, target in ((0x59f292, 0x640, 0x59f906), (0x59f2a4, 0x644, 0x59fab0),
                                        (0x59f2be, 0x648, 0x59ff67), (0x59f2d8, 0x64c, 0x5a0b59),
                                        (0x59f2ee, 0x650, 0x5a0cea)):
            self.assertEqual(self.at(address)[0][0], "call", hex(address))
            self.assertTrue(self.at(address)[0][1].endswith(f"+ {hex(offset)}]"), hex(address))
            self.assertEqual(self.slot(BABY_VTABLE, offset), target, hex(offset))
        # The mouth opens for food closer than 100 in script states 42, 24 or 3.
        self.same([(0x59f922, "cmp", "dword ptr [ecx + 0x7540], 0"), (0x59f942, "cmp", "dword ptr [ebp + 0x10], 0x64"),
                   (0x59f9a3, "cmp", "dword ptr [ecx + 0x5420], 0x15b"), (0x59f9b6, "cmp", "dword ptr [edx + 0x5420], 0x1cf"),
                   (0x59f9d2, "cmp", "dword ptr [ebp - 4], 0x2a"), (0x59f9e4, "cmp", "dword ptr [ebp - 8], 0x18"),
                   (0x59f9f6, "cmp", "dword ptr [ebp - 0xc], 3"), (0x59faa3, "mov", "byte ptr [eax + 0x760c], 1")])
        # A spoon dipped in food takes the food's flavor and becomes edible 99; a jar gives one portion per dip.
        self.same([(0x63e22f, "push", "7"), (0x63e239, "call", "dword ptr [edx + 0x23c]"), (0x63e23f, "push", "0x63"),
                   (0x63e241, "push", "0xc"), (0x63e24b, "call", "dword ptr [edx + 0x23c]"),
                   (0x69dcae, "cmp", "edx, dword ptr [ecx + 0x455c]"), (0x69dcbf, "add", "ecx, 1")])

    def test_hand_feeding_tests_grasp_on_an_empty_spoon_at_a_completed_action(self):
        # A bite calls ClearFood. Its Edible is exactly zero, unlike a Milk Bottle (1) or a Rattle (-1).
        self.assertEqual(self.slot(SPOON_VTABLE, 0x444), 0x63e1cc)
        self.same([(0x5a0130, "call", "dword ptr [eax + 0x444]"), (0x63e1df, "push", "0"),
                   (0x63e1e1, "push", "0xc"), (0x63e1eb, "call", "dword ptr [edx + 0x23c]")])
        # After the pop and long refusal, test the offered sprite at +0x5430. A successful grasp
        # ends state 23 with status 3 even when the mouth is shut and the baby has chews left.
        self.assertEqual(self.slot(BABY_VTABLE, 0x630), 0x44a0c8)
        self.same([(0x59f30e, "call", "dword ptr [eax + 0x578]"), (0x59f325, "and", "ecx, 1"),
                   (0x59f32a, "je", "0x59f825"), (0x59f3d9, "je", "0x59f406"),
                   (0x59f409, "mov", "edx, dword ptr [ecx + 0x5430]"), (0x59f41c, "je", "0x59f492"),
                   (0x59f439, "push", "0xc"), (0x59f449, "call", "dword ptr [edx + 0x238]"),
                   (0x59f44f, "neg", "eax"), (0x59f451, "sbb", "eax, eax"), (0x59f453, "inc", "eax"),
                   (0x59f45b, "je", "0x59f492"), (0x59f465, "call", "dword ptr [edx + 0x630]"),
                   (0x59f472, "jne", "0x59f492"), (0x59f474, "push", "3"),
                   (0x59f48a, "call", "dword ptr [edx + 0x5c]"), (0x59f48d, "jmp", "0x59f8fe")])
        # Only the following open-mouth check requires a chair (toy type 30).
        self.same([(0x59e64a, "cmp", "eax, 0x1e"), (0x59e66f, "mov", "dword ptr [ebp - 8], ecx"),
                   (0x59f497, "mov", "cl, byte ptr [eax + 0x760c]"), (0x59f49f, "je", "0x59f4ed"),
                   (0x59f4a1, "cmp", "dword ptr [ebp - 8], 0"), (0x59f4a5, "je", "0x59f4ed"),
                   (0x59f4b4, "mov", "eax, dword ptr [edx + 0x5430]"), (0x59f4cf, "push", "3")])

    def test_a_long_refusal_on_the_floor_sends_the_baby_away_from_the_food(self):
        # State 23 counts updates without chews. Only a finished action checks the dislike after 168.
        self.same([(0x59ea05, "mov", "dword ptr [edx + 0x761c], 0"), (0x59ea1f, "mov", "dword ptr [ecx + 0x7624], 0"),
                   (0x59f223, "cmp", "dword ptr [ecx + 0x7540], 0"), (0x59f22a, "jg", "0x59f27a"),
                   (0x59f235, "add", "eax, 1"), (0x59f23b, "mov", "dword ptr [ecx + 0x761c], eax"),
                   (0x59f30e, "call", "dword ptr [eax + 0x578]"), (0x59f325, "and", "ecx, 1"), (0x59f32a, "je", "0x59f825"),
                   (0x59f3a0, "mov", "dl, byte ptr [ecx + 0x760e]"), (0x59f3a8, "je", "0x59f406"),
                   (0x59f3ad, "cmp", "dword ptr [eax + 0x761c], 0xa8"), (0x59f3b7, "jle", "0x59f406"),
                   (0x59f3b9, "call", RAND), (0x59f3bf, "sar", "eax, 2"), (0x59f3c3, "mov", "ecx, 0x64"),
                   (0x59f3c8, "idiv", "ecx"), (0x59f3cc, "cmp", "edx, 0x19"), (0x59f3cf, "setl", "al"),
                   (0x59f3d9, "je", "0x59f406"), (0x59f3de, "mov", "dword ptr [ecx + 0x7624], 1"),
                   (0x59f3e8, "push", "3"), (0x59f3fe, "call", "dword ptr [eax + 0x5c]")])
        # Step 6 of plan 14 routes a refusal to 8, a mouth pickup to 36 and an ordinary finish to 12.
        steps = self.read(0x56d627, 41)
        self.assertEqual([self.slot(0x56d603, steps[i] * 4) for i in (6, 8, 9, 12, 36, 38, 40)],
                         [0x56d10a, 0x56d188, 0x56d3b7, 0x56d3e7, 0x56d470, 0x56d51b, 0x56d492])
        self.same([(0x56d10d, "cmp", "dword ptr [eax + 0x7624], 1"), (0x56d114, "jne", "0x56d138"),
                   (0x56d116, "push", "8"), (0x56d130, "call", "dword ptr [eax + 0x68]"),
                   (0x56d13b, "cmp", "dword ptr [ecx + 0x7624], 2"), (0x56d142, "jne", "0x56d166"),
                   (0x56d144, "push", "0x24"), (0x56d15e, "call", "dword ptr [edx + 0x68]"),
                   (0x56d166, "push", "0xc"), (0x56d180, "call", "dword ptr [edx + 0x68]")])
        # Step 8 adds emotion 2 at priority 75, strength 25 for 42 updates. It projects (0, -200)
        # from the baby's draw point at its own turn and starts LocomoteToPoint2 with the reset limits.
        self.assertEqual([self.slot(BABY_VTABLE, at) for at in (0x47c, 0x40, 0x4c8, 0x858, 0x7e8)],
                         [0x5d6aa5, 0x42c6e0, 0x5d8cf5, 0x52d84a, 0x52c272])
        self.same([(0x56d18b, "mov", "dword ptr [eax + 0x4c], 0xc"), (0x56d196, "push", "0x2a"),
                   (0x56d198, "push", "0x19"), (0x56d19a, "push", "0x4b"), (0x56d1e5, "push", "2"),
                   (0x56d1f1, "call", "0x5a24f0"), (0x56d22a, "call", "dword ptr [eax + 0x10]"),
                   (0x56d330, "mov", "dword ptr [ebp - 0x1c], 0"), (0x56d337, "mov", "dword ptr [ebp - 0x18], 0xffffff38"),
                   (0x56d33e, "push", "0"), (0x56d354, "call", "dword ptr [eax + 0x47c]"),
                   (0x56d367, "call", "dword ptr [eax + 0x40]"), (0x56d37d, "call", "dword ptr [edx + 0x4c8]"),
                   (0x5d8d0e, "je", "0x5d8d30"), (0x5d8d42, "call", "0x4f8da1"),
                   (0x56d396, "call", "dword ptr [edx + 0x858]"), (0x56d3ac, "call", "dword ptr [eax + 0x7e8]")])
        # Step 9 skips to 12 once the step's own elapsed seconds exceed five.
        self.same([(0x5adf26, "sub", "eax, dword ptr [ecx + 0x48]"), (0x5adf2a, "mov", "ecx, 0xe"),
                   (0x5adf2f, "idiv", "ecx"), (0x5adf34, "mov", "dword ptr [edx + 0x40], eax"),
                   (0x56d3ba, "cmp", "dword ptr [ecx + 0x40], 5"), (0x56d3be, "jle", "0x56d3e2"),
                   (0x56d3c0, "push", "0xc"), (0x56d3da, "call", "dword ptr [edx + 0x68]")])

    def test_taking_a_bite_from_the_mouth_requires_the_blob_then_a_grip_at_the_end(self):
        # Result 2 leaves fifteen chews. Step 36 enters state 20, which starts action 393.
        self.assertEqual([self.slot(BABY_VTABLE, at) for at in (0x7d8, 0x154, 0x49c, 0xf4)],
                         [0x52c05e, 0x58b9c8, 0x5d7cea, 0x4db7c6])
        self.same([(0x5a1049, "mov", "dword ptr [eax + 0x7540], 0xf"), (0x5a1056, "mov", "dword ptr [ecx + 0x7624], 2"),
                   (0x5a1060, "push", "3"), (0x5a1076, "call", "dword ptr [eax + 0x5c]"),
                   (0x56d487, "call", "dword ptr [eax + 0x7d8]"), (0x52c085, "push", "0x14"),
                   (0x52c08a, "call", NEW_STATE), (0x55f6ec, "push", "0x189"), (0x55f6f9, "call", "dword ptr [eax + 0x8e8]"),
                   (0x55f707, "call", "dword ptr [edx + 0xf0]"), (0x55f70d, "push", "0"),
                   (0x55f717, "call", "dword ptr [edx + 0x514]")])
        # Cue 2 attaches the type 28 sprite at universal ball 20. Half the time the baby looks at the player.
        self.assertEqual(self.slot(0x794694, 20 * 4), 119)
        self.same([(0x55f76f, "mov", "eax, dword ptr [edx + 0x7550]"), (0x55f77c, "je", "0x55f7a5"),
                   (0x55f790, "push", "2"), (0x55f79a, "call", "dword ptr [edx + 0x238]"),
                   (0x55f7a0, "cmp", "eax, 0x1c"), (0x55f7a3, "je", "0x55f7c3"), (0x55f7a5, "push", "4"),
                   (0x55f7c3, "push", "2"), (0x55f7c8, "call", "0x4d4774"), (0x55f7f1, "call", "0x5f3a73"),
                   (0x55f80e, "push", "0x14"), (0x55f818, "call", "dword ptr [eax + 0x154]"),
                   (0x55f82b, "call", "dword ptr [eax + 0x49c]"), (0x55f8eb, "mov", "dword ptr [eax + 0x7540], 0"),
                   (0x55f8f8, "mov", "byte ptr [ecx + 0x7568], 1"), (0x55f8ff, "call", RAND),
                   (0x55f912, "cmp", "edx, 0x32"), (0x55f915, "setl", "al"), (0x55f929, "call", "dword ptr [edx + 0xf4]")])
        # Only the last pop tests the grip. Success takes the ordinary completed step 38 to 40.
        self.same([(0x55f932, "and", "eax, 1"), (0x55f937, "je", "0x55f985"),
                   (0x55f93c, "mov", "edx, dword ptr [ecx + 0x39fc]"), (0x55f94f, "jne", "0x55f96c"),
                   (0x55f951, "push", "4"), (0x55f967, "call", "dword ptr [edx + 0x5c]"),
                   (0x55f96c, "push", "3"), (0x55f982, "call", "dword ptr [edx + 0x5c]"),
                   (0x56d598, "cmp", "ecx, 2"), (0x56d5a0, "mov", "dword ptr [edx + 0x34], 5"),
                   (0x56d5bf, "call", "dword ptr [edx + 0x50]")])

    def test_hand_feeding_rewards_mark_only_the_mouth_pickup_for_a_throw(self):
        # Steps 12 and 40 write different values to the goal. Both reward its sprite, then succeed.
        for start, value in ((0x56d3fe, 0), (0x56d4a9, 1)):
            self.same([(start, "mov", f"dword ptr [eax + 0x30], {value}"),
                       (start + 0x1e, "add", "eax, 8"), (start + 0x2d, "mov", "ecx, dword ptr [eax + 0xc]"),
                       (start + 0x36, "push", "0"), (start + 0x38, "push", "1"),
                       (start + 0x3a, "mov", "edx, dword ptr [0x7c8c10]"),
                       (start + 0x50, "call", "dword ptr [edx + 0x8dc]"),
                       (start + 0x6a, "call", "dword ptr [edx + 0x54]")])
        # HandleRewarded skips soothing and draws only with a sprite. LearnByReinforcement returns immediately.
        self.assertEqual([self.slot(BABY_VTABLE, at) for at in (0x8dc, 0x8e4)], [0x5cf0e8, 0x5cfd9e])
        self.same([(0x5cf10c, "mov", "eax, dword ptr [ebp + 0x10]"), (0x5cf116, "jne", "0x5cf149"),
                   (0x5cf128, "call", "dword ptr [edx + 0x87c]"), (0x5cf14c, "cmp", "eax, dword ptr [0x7c8c10]"),
                   (0x5cf157, "cmp", "ecx, dword ptr [0x7c8c10]"), (0x5cf15f, "jmp", "0x5cf51d"),
                   (0x5cf171, "push", "0x5f"), (0x5cf181, "call", "dword ptr [edx + 0x394]"),
                   (0x5cf1d1, "call", "dword ptr [edx + 0x8e4]"), (0x5cf384, "call", "dword ptr [edx + 0x8e4]"),
                   (0x5cfda8, "ret", "0x10")])

    def test_food_fight_landing_passes_the_edible_container_to_goal_11_and_plan_13(self):
        # BabyStateHeld tries type 8. GetSpecialSpriteDroppedOn skips a container with Edible zero.
        self.assertEqual(self.slot(BABY_VTABLE, 0x9a0), 0x592eb9)
        # on_last_blob_taken is empty. The stock modules below all inherit this handler.
        self.assertEqual(self.slot(0x6eb54c, 0x40c), 0x69dd26)
        self.same([(0x69dcf3, "cmp", "edx, dword ptr [ecx + 0x455c]"), (0x69dd03, "call", "dword ptr [edx + 0x40c]"),
                   (0x69dd26, "push", "ebp"), (0x69dd27, "mov", "ebp, esp"), (0x69dd29, "push", "ecx"),
                   (0x69dd2a, "mov", "dword ptr [ebp - 4], ecx"), (0x69dd2d, "mov", "esp, ebp"),
                   (0x69dd2f, "pop", "ebp"), (0x69dd30, "ret", "")])
        self.same([(0x53b0b9, "push", "8"), (0x53b0c3, "call", "dword ptr [edx + 0x9a0]"),
                   (0x593094, "cmp", "dword ptr [ebp + 8], 8"), (0x59309a, "push", "0xc"),
                   (0x5930b9, "call", "dword ptr [eax + 0x238]"), (0x5930c3, "jmp", "0x59307f"),
                   (0x53b0df, "cmp", "dword ptr [eax + 0x4730], 0x64"), (0x53b0e6, "jge", "0x53b236"),
                   (0x53b1e4, "push", "0xa"), (0x53b1e9, "call", NEW_STATE)])
        # State 10 turns within ten units and glides universal ball 24 to 25 pixels above the jar.
        self.same([(0x533097, "push", "0x21a"), (0x5330aa, "push", "0xa"), (0x5330ac, "push", "-0xa"),
                   (0x533294, "push", "0"), (0x5332f8, "sub", "edx, 0x19"), (0x533304, "push", "0x18"),
                   (0x53330e, "call", "dword ptr [edx + 0x154]"),
                   (0x53337b, "mov", "dword ptr [eax + 0x7474], 0x19"),
                   (0x533481, "push", "0x63"), (0x533483, "push", "0xb"), (0x533492, "call", "0x5a9f57"),
                   (0x533597, "call", "dword ptr [edx + 0x66c]")])
        self.assertEqual(self.slot(BABY_VTABLE, 0x7d0), 0x52bf5b)
        self.same([(0x546196, "mov", "byte ptr [edx + 0x15c], 1"), (0x5461a0, "mov", "byte ptr [eax + 0x15f], 1"),
                   (0x5461aa, "mov", "dword ptr [ecx + 0x44], 0xd"), (0x56cdf6, "cmp", "dword ptr [ebp - 0x1c], 4"),
                   (0x56ce01, "mov", "edx, dword ptr [ecx + 0x14]"), (0x56ce13, "call", "dword ptr [edx + 0x7d0]"),
                   (0x52c027, "push", "0x12"), (0x52c02c, "call", NEW_STATE)])

    def test_food_fight_reaches_for_a_portion_and_can_stop_before_the_next_scoop(self):
        # State 18 saves the container's draw point. Moving it over 25 pixels fails the step.
        self.same([(0x5337dd, "push", "1"), (0x5337e7, "call", "dword ptr [edx + 0x514]"),
                   (0x53380d, "call", "dword ptr [edx + 0x7f4]"), (0x53384b, "mov", "dword ptr [eax + 0x75d4], ecx"),
                   (0x533851, "mov", "dword ptr [eax + 0x75d8], edx"), (0x53392c, "push", "2"),
                   (0x533a35, "mov", "eax, dword ptr [ebp - 0x18]"), (0x533a38, "add", "eax, 0x75d4"),
                   (0x533af6, "cmp", "eax, 0x19"), (0x533af9, "jle", "0x533b19"), (0x533afb, "push", "4")])
        # Cue 2 checks ball 20. Attach at 23, then call on_grab_food on the source container.
        self.assertEqual(self.slot(0x6eb54c, 0x400), 0x69dc9b)
        self.same([(0x533b39, "push", "2"), (0x533b5f, "push", "0x14"),
                   (0x533b69, "call", "dword ptr [eax + 0x154]"), (0x533b7f, "call", "dword ptr [eax + 0x498]"),
                   (0x533b87, "cmp", "eax, 0x32"), (0x533b8a, "setle", "cl"), (0x533c63, "push", "7"),
                   (0x533c9c, "call", "dword ptr [edx + 0x440]"), (0x533cbe, "push", "0x17"),
                   (0x533cdb, "call", "dword ptr [edx + 0x49c]"), (0x533d12, "cmp", "eax, 8"),
                   (0x533d40, "call", "dword ptr [edx + 0x400]"), (0x69dcbf, "add", "ecx, 1"),
                   (0x69dcc5, "mov", "dword ptr [edx + 0x4558], ecx")])
        # With food in hand the choice is 650 or 608. Empty-handed, stop on five percent or an empty container.
        self.same([(0x534719, "cmp", "edx, 0x32"), (0x53472c, "push", "0x28a"), (0x5347e3, "push", "0x260"),
                   (0x5348b4, "mov", "eax, dword ptr [ecx + 0x455c]"), (0x5348ba, "sub", "eax, dword ptr [edx + 0x4558]"),
                   (0x5348ce, "call", RAND), (0x5348e1, "cmp", "edx, 5"), (0x5348fd, "push", "3"),
                   (0x53491b, "push", "0x29f")])

    def test_food_fight_throws_at_a_distant_baby_and_reacts_to_hits(self):
        # Cue 3 detaches the portion. Each candidate can replace the target outside a 100-pixel radius.
        self.assertEqual(self.slot(BABY_VTABLE, 0x618), 0x55fcdf)
        self.same([(0x533d65, "push", "3"), (0x533d8b, "call", "dword ptr [edx + 0x4a8]"),
                   (0x533fac, "cmp", "edx, 0x32"), (0x534041, "cmp", "eax, 0x64"), (0x534044, "jle", "0x534152"),
                   (0x53405c, "add", "eax, 0x5410"), (0x53416a, "cmp", "edx, 0x4b"),
                   (0x534179, "push", "0x80"), (0x53417e, "push", "0x60"), (0x53418a, "push", "-1"),
                   (0x53418c, "push", "1"), (0x5341a1, "push", "0x7f"), (0x5341a3, "push", "-0x7f"),
                   (0x5341c6, "call", "dword ptr [edx + 0x618]"), (0x5341cf, "mov", "dword ptr [eax + 0x7618], 0x1c"),
                   (0x560356, "cmp", "dword ptr [ebp + 0xc], 0xfffffd66"), (0x56035f, "mov", "edx, dword ptr [ebp + 0xc]")])
        # The thrower can play 675. A hit on this baby calls for a sound and a look at the other baby.
        self.same([(0x53423b, "mov", "al, byte ptr [edx + 0x51dc]"), (0x534248, "mov", "byte ptr [ecx + 0x760c], 1"),
                   (0x534252, "mov", "eax, dword ptr [edx + 0x51c8]"), (0x5342dc, "push", "0x4b"),
                   (0x534337, "push", "2"), (0x5343d8, "push", "0x32"), (0x5343da, "push", "0x14"),
                   (0x534400, "cmp", "edx, 0x32"), (0x534418, "push", "8"), (0x53441a, "push", "6"),
                   (0x53441c, "push", "1"), (0x534437, "call", "dword ptr [eax + 0x5b8]"),
                   (0x53445d, "call", "dword ptr [edx + 0x7f4]"), (0x5346b4, "push", "0x2a3"),
                   (0x5346cf, "cmp", "dword ptr [eax + 0x7618], 0"), (0x5349bd, "mov", "byte ptr [eax + 0x760c], 0")])

    def test_the_eat_goal_throws_the_grabbed_portion_then_returns_to_hand_feeding(self):
        # A successful phase 3 with the pickup flag restarts in phase 4. A successful phase 4 restarts in phase 3.
        self.same([(0x545275, "cmp", "dword ptr [ebp - 0x7c], 3"), (0x545279, "je", "0x54589d"),
                   (0x5458a0, "cmp", "dword ptr [edx + 0x3c], 3"), (0x5458a9, "cmp", "dword ptr [eax + 0x30], 1"),
                   (0x5458ad, "jne", "0x5458f3"), (0x5458b2, "mov", "dword ptr [ecx + 0x3c], 4"),
                   (0x5458d0, "mov", "dword ptr [eax + 0x34], 0"), (0x5458eb, "call", "dword ptr [edx + 0x14]"),
                   (0x5458f6, "cmp", "dword ptr [eax + 0x3c], 4"), (0x5458ff, "mov", "dword ptr [ecx + 0x3c], 3"),
                   (0x54591d, "mov", "dword ptr [eax + 0x34], 0"), (0x545938, "call", "dword ptr [edx + 0x14]")])
        # Phases 3 and 4 skip the ordinary food search. Only a draw below 50 looks for another baby.
        self.assertEqual([self.slot(0x5459f0, i * 4) for i in (3, 4)], [0x5454a7, 0x5454b6])
        self.assertEqual([self.slot(BABY_VTABLE, at) for at in (0x448, 0x718, 0x834, 0x618)],
                         [0x5d699c, 0x5cb874, 0x52d381, 0x55fcdf])
        self.same([(0x5452ca, "cmp", "dword ptr [eax + 0x3c], 2"), (0x5452ce, "jg", "0x545438"),
                   (0x5454c0, "call", RAND), (0x5454d3, "cmp", "edx, 0x32"), (0x5454d6, "setl", "al"),
                   (0x5454e0, "je", "0x5457ca"), (0x5454f2, "call", "dword ptr [eax + 0x448]"),
                   (0x5455bf, "push", "1"), (0x5455d1, "call", "dword ptr [eax + 0x718]"),
                   (0x545710, "mov", "eax, dword ptr [0x7c8c10]"), (0x5457ca, "mov", "eax, dword ptr [0x7c8c10]")])
        # Plan 41 skips aiming when the target is empty. State 48 releases the portion on cue 3 of action 392.
        self.same([(0x5788fd, "cmp", "edx, dword ptr [0x7c8c10]"), (0x57890f, "push", "4"),
                   (0x578929, "call", "dword ptr [eax + 0x68]"), (0x578b82, "call", "dword ptr [edx + 0x834]"),
                   (0x52d520, "push", "0x30"), (0x52d525, "call", NEW_STATE), (0x55f363, "push", "0x188"),
                   (0x55f376, "push", "1"), (0x55f42e, "push", "3"), (0x55f433, "call", "0x4d4774"),
                   (0x55f43f, "je", "0x55f47d"), (0x55f450, "call", "dword ptr [edx + 0x4a8]"),
                   (0x55f45c, "push", "0xfffffd66"), (0x55f46d, "call", "dword ptr [edx + 0x618]")])

    def test_hand_feeding_counts_shut_empty_updates_and_requests_a_sound(self):
        self.same([(0x5880d4, "call", "dword ptr [edx + 0x59c]"), (0x5881cd, "add", "ecx, 0xa60"),
                   (0x5881df, "call", "dword ptr [edx + 0x10]")])
        self.assertEqual([self.slot(BABY_VTABLE, at) for at in (0x640, 0x644, 0x648, 0x3d4, 0x9d4, 0x5b8)],
                         [0x59f906, 0x59fab0, 0x59ff67, 0x43563b, 0x590a30, 0x434d05])
        self.same([(0x59e9cf, "call", "dword ptr [edx + 0x9d4]"), (0x59e9d8, "mov", "byte ptr [ecx + 0x760e], al"),
                   (0x59e9eb, "mov", "dword ptr [eax + 0x7614], 0"),
                   (0x59f2a4, "call", "dword ptr [eax + 0x644]"),
                   (0x59fad9, "mov", "cl, byte ptr [eax + 0x760c]"), (0x59fae1, "jne", "0x59ff57"),
                   (0x59faec, "mov", "al, byte ptr [edx + 0x760d]"), (0x59faf4, "jne", "0x59ff57"),
                   (0x59fb03, "sub", "edx, 1"), (0x59fb09, "mov", "dword ptr [eax + 0x7614], edx"),
                   (0x59fb19, "jg", "0x59ff57"), (0x59fc81, "call", "dword ptr [edx + 0x3d4]"),
                   (0x59fc8e, "jne", "0x59feb0"), (0x59febb, "cmp", "eax, dword ptr [0x7c71a0]"),
                   (0x59fecc, "je", "0x59ff20"), (0x59fed3, "mov", "al, byte ptr [edx + 0x760e]"),
                   (0x59fedb, "je", "0x59fef5"), (0x59ff18, "call", "dword ptr [eax + 0x5b8]"),
                   (0x59ff39, "call", "dword ptr [edx + 0x5b8]"), (0x59ff4b, "imul", "eax, eax, 0xe"),
                   (0x59ff51, "mov", "dword ptr [ecx + 0x7614], eax")])
        # The last arguments pushed before each PickFrom or rand2, in call order.
        for call, helper, choices in [(0x59fee5, 0x4f8fdc, (6, 21, 1, 8)), (0x59fef9, 0x4f8f5f, (4, 8)),
                                      (0x59ff28, 0x4f8f9a, (4, 10, 10)), (0x59ff43, 0x4f9165, (2, 5)),
                                      (0x43585d, 0x4f9033, (22, 22, 22, 22, 25)),
                                      (0x435840, 0x4f9033, (25, 25, 25, 24, 22))]:
            self.same([(call, "call", hex(helper))] +
                      [(call - 2 * i, "push", str(value) if value < 10 else hex(value))
                       for i, value in enumerate(choices, 1)])
        kinds = (1, 4, 6, 8, 10, 21)
        self.assertEqual([self.slot(0x434ee4, (kind - 1) * 4) for kind in kinds],
                         [0x434d4d, 0x434d83, 0x434db1, 0x434ddf, 0x434e03, 0x434ec5])
        self.assertEqual([self.slot(BABY_VTABLE, at) for at in (0x5d0, 0x5cc)], [0x43584c, 0x43582f])
        self.same([(0x434d17, "call", "0x5993e8"), (0x434d25, "jmp", "0x434ede"),
                   (0x434d50, "mov", "dword ptr [eax + 0x7518], 0x76"), (0x434d8b, "call", "dword ptr [edx + 0x5d0]"),
                   (0x434db4, "mov", "dword ptr [eax + 0x7518], 0x6c"),
                   (0x434de2, "mov", "dword ptr [edx + 0x7518], 0x6d"), (0x434e0b, "call", "dword ptr [edx + 0x5cc]"),
                   (0x434ec8, "mov", "dword ptr [edx + 0x7518], 0x70")])

    def test_the_held_spoon_aims_at_the_nearer_food_container_or_mouth(self):
        # Sprite_Spoon::RunUpdate calls the toy update before RunUpdateTugging. While the hand alone
        # holds the Spoon, the target can be either the baby's snap ball or a container's draw point.
        self.assertEqual([self.slot(SPOON_VTABLE, at) for at in (0x3f8, 0x400, 0x408, 0x414, 0x418)],
                         [0x63dbfb, 0x67c125, 0x67c53b, 0x67c778, 0x63d7f3])
        self.same([(0x63c79e, "call", "0x67abfb"), (0x63c82d, "call", "dword ptr [eax + 0x3f0]"),
                   (0x67b21b, "call", "dword ptr [edx + 0x3f8]"), (0x67b26e, "call", "dword ptr [edx + 0x41c]"),
                   (0x67b27d, "call", "dword ptr [edx + 0x154]"), (0x67b2b3, "call", "dword ptr [edx + 0x40]"),
                   (0x67b2ea, "call", "dword ptr [eax + 0x414]"), (0x67b2fe, "call", "dword ptr [edx + 0x400]")])
        # FindClosetSpriteToAimAt truncates the distance to the mouth and rounds those to the containers.
        # It keeps the first container on a tie between containers and chooses it on a tie with the baby.
        self.same([(0x63dd74, "call", "dword ptr [eax + 0x408]"), (0x67c5fb, "call", "0x6b50fe"),
                   (0x67c606, "call", "0x6b4fe4"), (0x63de1c, "call", "dword ptr [edx + 0x40]"),
                   (0x63de78, "call", "dword ptr [edx + 0x40]"), (0x63df00, "call", "0x492cb0"),
                   (0x63df0e, "cmp", "edx, dword ptr [ebp - 0x1c]"), (0x63df11, "jge", "0x63df1f"),
                   (0x63e02b, "cmp", "ecx, dword ptr [ebp - 0x1c]"), (0x63e02e, "jge", "0x63e03b")])
        # AlignToPoints returns early for coincident points. The angle is in 256ths of a turn. The Spoon
        # sets fudger 0 to the negated angle after adding a quarter turn and folding, 2 to a fifth and 1 to zero.
        self.assertEqual(struct.unpack("<d", self.read(0x6c8a50, 8)), (256.0,))
        self.same([(0x67c95d, "jmp", "0x67d119"), (0x67c9cb, "call", "0x6b50f2"),
                   (0x67c9d9, "fmul", "qword ptr [0x6c8a50]"), (0x67c9e5, "fdiv", "qword ptr [0x7c8cc0]"),
                   (0x67c9ff, "call", "0x492cb0"), (0x67ca28, "call", "dword ptr [edx + 0x418]"),
                   (0x63d7ff, "add", "eax, 0x40"), (0x63d803, "call", "0x4f8c16"), (0x63d80b, "neg", "eax"),
                   (0x63d814, "xor", "edx, edx"), (0x63d826, "call", "0x4ae505"), (0x63d82f, "mov", "ecx, 5"),
                   (0x63d834, "idiv", "ecx"), (0x63d837, "mov", "edx, 2"), (0x63d84c, "call", "0x4ae505"),
                   (0x63d851, "push", "0"), (0x63d853, "mov", "ecx, 1"), (0x63d868, "call", "0x4ae505"),
                   (0x4d0f74, "push", "0x3e8"), (0x4d0f8b, "call", "0x4ae569"),
                   (0x4d1029, "push", "0x3e8"), (0x4d1043, "call", "0x4ae569")])

    def test_the_spoon_in_the_hand_can_shrink_its_depth_in_two_passes(self):
        # The first two AlignToyPoints flags default to zero. The hand sets just the second, a bite both.
        self.same([(0x67a4a3, "mov", "dword ptr [eax + 0x4538], 0x3e8"),
                   (0x67a349, "mov", "byte ptr [eax], 0"), (0x67a34f, "mov", "byte ptr [ecx + 1], 0"),
                   (0x67b231, "call", "0x67a33f"), (0x67b236, "mov", "byte ptr [ebp - 0x4f], 1"),
                   (0x67b146, "mov", "byte ptr [ebp - 0x23], 1"), (0x67b14a, "mov", "byte ptr [ebp - 0x24], 1")])
        # AlignToPoints clears the offset, then projects, rounds the two distances and rescales twice.
        # Without the first flag a positive offset goes back to zero.
        self.same([(0x67c968, "mov", "dword ptr [eax + 0x388c], 0"),
                   (0x67ca40, "cmp", "dword ptr [ebp - 0x24], 2"), (0x67ca44, "jge", "0x67cd1e"),
                   (0x67ca6e, "call", "0x487475"), (0x67cae5, "call", "0x485837"), (0x67cb26, "call", "0x485837"),
                   (0x67cbcd, "call", "0x492cb0"), (0x67cc5c, "call", "0x492cb0"),
                   (0x67cc6a, "cmp", "ecx, dword ptr [ebp - 0x30]"), (0x67cc79, "je", "0x67cd19"),
                   (0x67cc85, "mov", "ecx, dword ptr [eax + 0x3890]"), (0x67cc91, "add", "ecx, dword ptr [edx + 0x388c]"),
                   (0x67cc9d, "imul", "eax, dword ptr [ebp - 0x1c]"), (0x67cca2, "idiv", "dword ptr [ebp - 0x58]"),
                   (0x67ccbd, "mov", "dword ptr [edx + 0x388c], ecx"), (0x67ccdc, "jle", "0x67ccee"),
                   (0x67cce4, "mov", "dword ptr [edx + 0x388c], 0")])
        # XBallz::GetCartesianCoordinates adds BallState +0x10 to the base at +0x14 for Z only.
        self.same([(0x488408, "mov", "eax, dword ptr [edx + 0x14]"), (0x48840e, "add", "eax, dword ptr [ecx + 0x10]"),
                   (0x488411, "mov", "dword ptr [ebp - 0x154], eax"), (0x48844d, "mov", "ecx, dword ptr [ebp - 0x154]"),
                   (0x488453, "mov", "dword ptr [ebp - 0x78], ecx"), (0x488462, "mov", "ecx, dword ptr [ebp - 0x78]"),
                   (0x488465, "mov", "dword ptr [ebp - 0x10], ecx"), (0x488579, "movsx", "ecx, word ptr [eax + ecx + 4]"),
                   (0x48857e, "imul", "ecx, dword ptr [ebp - 0x10]"), (0x488582, "sar", "ecx, 8")])

    def test_a_bitten_spoon_anchors_ball_four_to_the_babys_mouth(self):
        # Sprite_Spoon's constructor, the bite's attachment, and RunUpdateTugging. Byte 0x4534 sends the Spoon
        # down the AlignToPoints branch instead of AlignHeldToyToChrz.
        self.assertEqual([self.slot(SPOON_VTABLE, at) for at in (0x3f0, 0x404, 0x414, 0x41c)],
                         [0x67b037, 0x63d8c1, 0x67c778, 0x67d1de])
        self.same([(0x63c689, "mov", "dword ptr [ecx], 0x6da504"),
                   (0x63c6fb, "mov", "dword ptr [ecx + 0x4528], 4"), (0x63c708, "mov", "dword ptr [edx + 0x452c], 2"),
                   (0x63c715, "mov", "byte ptr [eax + 0x4534], 1"), (0x5a00ae, "mov", "dword ptr [eax + 0x4564], ecx"),
                   (0x5a00c3, "mov", "dword ptr [ecx + 0x4568], 3"), (0x63c82d, "call", "dword ptr [eax + 0x3f0]"),
                   (0x67b088, "mov", "ecx, dword ptr [eax + 0x4564]"), (0x67b130, "mov", "dl, byte ptr [ecx + 0x4534]"),
                   (0x67b138, "je", "0x67b1d8"), (0x67b14e, "mov", "byte ptr [ebp - 0x18], 1"),
                   (0x67b152, "mov", "byte ptr [ebp - 0x17], 0"), (0x67b170, "call", "dword ptr [eax + 0x41c]"),
                   (0x67b17f, "call", "dword ptr [edx + 0x154]"), (0x67b1a2, "call", "0x4857c4"),
                   (0x67b1d0, "call", "dword ptr [edx + 0x414]"), (0x67b1ea, "call", "dword ptr [edx + 0x404]")])
        # AlignToPoints reads the first ball at 0x4528 and moves the rectangle by the first target less
        # that ball's point. The second target is the pointer.
        self.same([(0x67c795, "mov", "ecx, dword ptr [eax + 0x4528]"), (0x67c79b, "mov", "dword ptr [ebp - 0x38], ecx"),
                   (0x67cd9a, "mov", "edx, dword ptr [ebp - 0x38]"), (0x67cdb9, "call", "0x485837"),
                   (0x67cdc3, "mov", "dword ptr [ebp - 0x60], ecx"), (0x67cfcb, "mov", "eax, dword ptr [ebp + 8]"),
                   (0x67cfd1, "sub", "ecx, dword ptr [ebp - 0x5c]"), (0x67cfdf, "sub", "eax, dword ptr [ebp - 0x60]"),
                   (0x67d0f9, "call", "dword ptr [edx + 0x3c]")])

    def test_a_full_baby_can_refuse_the_feeder_in_front_of_its_face(self):
        # Fullness over 95, then the end draw, the two 50 percent tests around the open mouth check, the
        # cursor exception and IsSpriteInFrontOfMyFace. The chair adds 116 to action 347.
        self.assertEqual(self.slot(BABY_VTABLE, 0x998), 0x58db95)
        self.same([(0x59f216, "cmp", "dword ptr [ebp - 0x18], 0x5f"), (0x59f21d, "mov", "byte ptr [ebp - 0x1c], al"),
                   (0x59f645, "call", RAND), (0x59f68d, "mov", "cl, byte ptr [eax + 0x760e]"),
                   (0x59f697, "mov", "edx, dword ptr [ebp - 0x1c]"), (0x59f6a8, "call", RAND),
                   (0x59f6bb, "cmp", "edx, 0x32"), (0x59f6d3, "mov", "dl, byte ptr [ecx + 0x760c]"),
                   (0x59f6e1, "call", RAND), (0x59f6f4, "cmp", "edx, 0x32"),
                   (0x59f70a, "mov", "edx, dword ptr [ecx + 0x540c]"), (0x59f712, "cmp", "edx, dword ptr [0x7c71a0]"),
                   (0x59f746, "call", "dword ptr [edx + 0x998]"), (0x59f75c, "and", "eax, 0x74"),
                   (0x59f75f, "add", "eax, 0x15b"), (0x59f767, "mov", "dword ptr [ecx + 0x5420], eax"),
                   (0x59f77f, "call", "dword ptr [edx + 0x8e8]")])
        # An empty layer permits PickFrom4(6, 21, 1, 8) and a fresh wait. The action blocks the opening of
        # the mouth after the 10 percent chance.
        self.same([(0x59f78f, "call", "dword ptr [edx + 0xa8]"), (0x59f797, "jg", "0x59f7d2"),
                   (0x59f79b, "push", "8"), (0x59f79d, "push", "1"), (0x59f79f, "push", "0x15"),
                   (0x59f7a1, "push", "6"), (0x59f7a3, "call", "0x4f8fdc"),
                   (0x59f7b4, "call", "dword ptr [edx + 0x5b8]"), (0x59f7ba, "push", "5"),
                   (0x59f7bc, "push", "2"), (0x59f7be, "call", "0x4f9165"), (0x59f7c6, "imul", "eax, eax, 0xe"),
                   (0x59f7cc, "mov", "dword ptr [ecx + 0x7614], eax"), (0x59f983, "push", "0xa"),
                   (0x59f9b6, "cmp", "dword ptr [edx + 0x5420], 0x1cf"), (0x59f9c0, "je", "0x59faaa")])

    def test_hunger_chooses_a_favorite_and_sets_a_temporary_want(self):
        self.assertEqual([self.slot(BABY_VTABLE, offset) for offset in (0x604, 0x608, 0x60c, 0x610, 0x9bc, 0x9c4)],
                         [0x52fa71, 0x52fbd0, 0x52fc1a, 0x52fc56, 0x58f9e2, 0x58fc91])
        # InitNewBabySprite clears the current favorite. PickSomethingToWant(1) checks the list first.
        # It can choose a new favorite when none is found, or at 20 percent. The want has strength 50.
        self.same([(0x58f548, "push", "0"), (0x58f558, "call", "dword ptr [edx + 0x9bc]"),
                   (0x52fb0b, "call", "dword ptr [edx + 0x9c4]"), (0x52fb4c, "je", "0x52fb67"),
                   (0x52fb4e, "push", "0x14"), (0x52fb73, "push", "1"),
                   (0x52fb7d, "call", "dword ptr [edx + 0x9bc]"), (0x52fbad, "call", "dword ptr [edx + 0x9c4]"),
                   (0x52fbb6, "push", "0x32"), (0x52fbc4, "call", "dword ptr [edx + 0x608]")])
        # GetAFavoriteConcept includes the current favorite. PickNewFavoriteCurrentFood draws only
        # from foods 108 through 116 that pass DoIHateConcept.
        self.same([(0x58fde4, "add", "ecx, 0x954ac"), (0x58fe0b, "cmp", "dword ptr [ecx + 0x95490], -1"),
                   (0x58fe90, "call", "0x4f9165"), (0x58fa3a, "mov", "dword ptr [ebp - 0x10], 0x6c"),
                   (0x58fa4c, "cmp", "dword ptr [ebp - 0x10], 0x74"), (0x58fa64, "call", "dword ptr [edx + 0x9d4]"),
                   (0x58fadd, "call", "0x4f9165"), (0x58fb11, "mov", "dword ptr [ecx + 0x95490], edx"),
                   (0x58fb19, "call", TIME), (0x58fb37, "mov", "dword ptr [eax + 0x95494], edx")])
        # PetzInfo writes both the single field and the second favorite list. IsThisSpriteAFavorite
        # checks the sprite's concept against both when testing comfort.
        self.same([(0x601532, "add", "edx, 0x95490"), (0x601542, "push", "4"), (0x601547, "add", "eax, 0x95494"),
                   (0x601550, "call", "dword ptr [0x6c8308]"), (0x6015db, "mov", "edx, dword ptr [ecx + 0x954b0]"),
                   (0x5908ef, "cmp", "dword ptr [ecx + 0x95490], eax"),
                   (0x5909b5, "mov", "esi, dword ptr [ecx + 0x954ac]"),
                   (0x5909cc, "cmp", "dword ptr [esi + ecx*4], eax")])
        # SetWhatICurrentlyWant and the chance of forgetting after ten seconds in HandleBiorhythms.
        self.same([(0x52fbdd, "mov", "dword ptr [eax + 0x74cc], ecx"),
                   (0x52fbe9, "mov", "dword ptr [edx + 0x74d0], eax"),
                   (0x52fbfe, "mov", "dword ptr [ecx + 0x74d4], eax"), (0x55aad7, "cmp", "eax, 0xa"),
                   (0x55aae0, "mov", "dword ptr [ebp - 0x6c], 0x19"),
                   (0x55aaf2, "sub", "ecx, dword ptr [eax + 0x74d0]"), (0x55ab41, "call", "dword ptr [eax + 0x394]"),
                   (0x55ab5e, "call", "dword ptr [edx + 0x610]")])

    def test_offering_food_can_answer_a_cry_and_a_want(self):
        # Hand feeding recognizes the right concept and accepts any food as an answer below fullness 30.
        self.same([(0x59e70f, "call", "dword ptr [edx + 0x5e8]"), (0x59e726, "call", "dword ptr [edx + 0x5ec]"),
                   (0x59e764, "call", "dword ptr [edx + 0x60c]"), (0x59e77b, "call", "dword ptr [edx + 0x610]"),
                   (0x59e795, "cmp", "eax, 0x1e"), (0x59e7a2, "call", "dword ptr [edx + 0x5ec]"),
                   (0x59e7b0, "call", "dword ptr [edx + 0x610]"), (0x52fa63, "mov", "dword ptr [ecx + 0x5494], 4")])
        # A favorite can comfort a crying baby. The bottle clears a matching want in the absence of a matching cry.
        self.same([(0x52fc90, "call", "dword ptr [edx + 0x9cc]"), (0x5908ef, "cmp", "dword ptr [ecx + 0x95490], eax"),
                   (0x58af3b, "jmp", "0x58af92"), (0x58af75, "call", "dword ptr [edx + 0x60c]"),
                   (0x58af8c, "call", "dword ptr [edx + 0x610]")])

    def test_hunger_goal_priority_follows_fullness(self):
        self.same([(0x5447d6, "push", "0xc"), (0x5447ec, "cmp", "eax, 0x63"), (0x545011, "cmp", "dword ptr [ebp - 0x44], 0xa"),
                   (0x545017, "cmp", "dword ptr [ebp - 0x40], 0xa"), (0x545020, "mov", "dword ptr [ecx], 0x63"),
                   (0x545037, "cmp", "dword ptr [ebp - 0x44], 0x5f"), (0x545058, "call", "dword ptr [eax + 0x444]"),
                   (0x54505e, "cmp", "eax, dword ptr [0x7c71a0]"), (0x545069, "mov", "dword ptr [ecx], 0x62"),
                   (0x54515d, "cmp", "dword ptr [ebp - 0x44], 0x14"), (0x545166, "mov", "dword ptr [edx], 0x4b")])
        # The eat goal's plans: pick the food up, eat a held food, be hand fed, throw it.
        self.same([(0x545482, "mov", "dword ptr [eax + 0x44], 0x17"), (0x54549b, "mov", "dword ptr [edx + 0x44], 9"),
                   (0x5454aa, "mov", "dword ptr [eax + 0x44], 0xe"), (0x5454b9, "mov", "dword ptr [ecx + 0x44], 0x29")])
        # After the 140-update countdown a baby below 10, or below 30 at five percent, picks something to want.
        self.same([(0x55a5a8, "mov", "dword ptr [eax + 0x46e4], 0x8c"), (0x55a5e6, "cmp", "dword ptr [ebp - 0x40], 0xa"),
                   (0x55a5ec, "cmp", "dword ptr [ebp - 0x40], 0x1e"), (0x55a5f2, "push", "5"),
                   (0x55a611, "push", "1"), (0x55a621, "call", "dword ptr [edx + 0x604]")])
        # XBallz starts with the ordinary sizes, then subtracts the signed integer quotient
        # from each adjustment. The two sides use different tables.
        self.same([(0x488a99, "cmp", "dword ptr [ebp + 8], 0x32"),
                   (0x488adc, "mov", "eax, dword ptr [eax + edx*4 + 0x22fdc]"),
                   (0x488ae3, "imul", "eax, dword ptr [ebp + 8]"),
                   (0x488aed, "idiv", "esi"), (0x488af9, "sub", "ecx, eax"),
                   (0x488b09, "mov", "edx, 0x64"), (0x488b0e, "sub", "edx, dword ptr [ebp + 8]"),
                   (0x488b1d, "mov", "eax, dword ptr [eax + esi*4 + 0x239f0]"),
                   (0x488b2d, "idiv", "esi"), (0x488b39, "sub", "ecx, eax"),
                   (0x488b59, "add", "ecx, dword ptr [ebp - 0xc]")])
        # Fatness above 75 or below 20 changes the drawn body.
        self.same([(0x55a3b7, "mov", "eax, 2"), (0x55a40b, "mov", "dword ptr [ebp - 0x1c], 0x4b"),
                   (0x55a412, "mov", "dword ptr [ebp - 0x18], 0x14"), (0x55a4b5, "call", "0x4889e9")])
        # Locomotion calls PetGetsTiredAndHungry(1, 1).
        self.assertEqual(self.slot(BABY_VTABLE, 0x8f0), 0x58bbc3)
        self.same([(0x5634dc, "push", "1"), (0x5634de, "push", "1"), (0x5634e8, "call", "dword ptr [edx + 0x8f0]"),
                   (0x58bbcc, "push", "0x32"), (0x58bbea, "push", "0xa"), (0x58bc13, "xor", "eax, eax"),
                   (0x58bc2e, "call", "dword ptr [edx + 0x18]"), (0x58bc3b, "and", "eax, 5"), (0x58bc3e, "add", "eax, 0xa"),
                   (0x58bc6d, "mov", "eax, 1"), (0x58bc8b, "call", "dword ptr [edx + 0x18]"), (0x58bcb3, "mov", "edx, 2"),
                   (0x58bce3, "cmp", "eax, dword ptr [ecx + 0x95484]"), (0x58bd19, "call", "dword ptr [eax + 0x18]")])

    def test_goal_plan_and_state_numbers(self):
        for address, state in ((0x59e594, "0x17"), (0x58ac84, "0x2e"), (0x5c545c, "0x19"), (0x55cfab, "0x22"),
                               (0x5c3c06, "0xc"), (0x5a1b0a, "0x10")):
            self.assertEqual(self.at(address, address + 5), [("push", state), ("call", "0x5c24af")], hex(address))
        # Eat, high chair, suckle and BabyGoalEmotional, which other pages call goal 8.
        for address, goal in ((0x54449f, "0x4e28"), (0x5461d7, "0x4e2d"), (0x54d842, "0x4e43"), (0x545a18, "0x4e29")):
            self.assertEqual(self.at(address), [("push", goal)], hex(address))
        names = [self.literal(struct.unpack("<I", self.read(0x7925a8 + 4 * plan, 4))[0]) for plan in range(45)]
        self.assertEqual([names[plan] for plan in (9, 14, 15, 23, 37, 41)],
                         ["eatSprite", "handFed", "highchair", "pickUpSprite", "suckleSprite", "throwSpriteAtSprite"])

    def test_goal_seven_uses_plan_nine_for_the_babys_own_snack(self):
        # The eat goal compares its target with the baby's shift sprite. Case 2 selects eatSprite.
        self.same([(0x5453d9, "mov", "edx, dword ptr [ecx + 0x39fc]"), (0x5453e5, "mov", "ecx, dword ptr [eax + 0x14]"),
                   (0x5453ee, "cmp", "edx, dword ptr [ebp - 0x40]"), (0x5453f1, "jne", "0x5453ff"),
                   (0x5453f6, "mov", "dword ptr [eax + 0x3c], 2"), (0x545457, "jmp", "dword ptr [ecx*4 + 0x5459f0]"),
                   (0x54549b, "mov", "dword ptr [edx + 0x44], 9")])
        self.assertEqual(self.slot(0x5459f0, 2 * 4), 0x545498)
        # Step 0 checks edible 100 and GetWhatThisSpriteIsHolding1(baby) before EatSprite1. Failure ends the plan.
        self.assertEqual([self.slot(BABY_VTABLE, offset) for offset in (0x448, 0x7cc, 0x8dc)],
                         [0x5d699c, 0x52be7f, 0x5cf0e8])
        self.same([(0x56bd2a, "mov", "eax, dword ptr [edx + 0x14]"), (0x56bd30, "push", "0xc"),
                   (0x56bd3a, "call", "dword ptr [edx + 0x238]"), (0x56bd40, "cmp", "eax, 0x64"),
                   (0x56bd43, "jne", "0x56bd65"), (0x56bd5a, "call", "dword ptr [edx + 0x448]"),
                   (0x56bd60, "cmp", "eax, dword ptr [ebp - 0x10]"), (0x56bd63, "je", "0x56bd81"),
                   (0x56bd79, "call", "dword ptr [edx + 0x58]"), (0x56bd96, "call", "dword ptr [edx + 0x7cc]")])
        # ResetStack(0, 5), keep the snack in the interactor pointer at +0x5400 and start state 16.
        self.same([(0x52be88, "push", "5"), (0x52be8a, "push", "0"), (0x52be94, "call", "dword ptr [edx + 0x98]"),
                   (0x52be9d, "add", "eax, 0x5400"), (0x52bf1a, "mov", "dword ptr [eax + 0xc], ecx"),
                   (0x52bf4b, "push", "0x10"), (0x52bf50, "call", NEW_STATE)])
        # Step 4 after success calls HandleRewarded with the active goal's sprite and g_EmptySprite, then PlanSuccess.
        self.same([(0x56bd12, "cmp", "dword ptr [ebp - 0x24], 4"), (0x56bd16, "je", "0x56bd9e"),
                   (0x56bdb2, "call", "dword ptr [edx + 0xc]"), (0x56bdb5, "add", "eax, 8"),
                   (0x56bdbe, "mov", "ecx, dword ptr [eax + 0xc]"), (0x56bdc4, "push", "0"), (0x56bdc6, "push", "1"),
                   (0x56bdc8, "mov", "edx, dword ptr [0x7c8c10]"), (0x56bddb, "call", "dword ptr [edx + 0x8dc]"),
                   (0x56bdf5, "call", "dword ptr [edx + 0x54]")])

    def test_state_16_chooses_the_babys_own_bite_action_and_cue(self):
        # Look forward, push 376 plus 75 in a chair of type 30, clear the bite flag, suspend automatic talk and look.
        self.same([(0x5a1b94, "mov", "edx, dword ptr [ecx + 0x5444]"), (0x5a1bbb, "push", "2"),
                   (0x5a1bcb, "call", "dword ptr [edx + 0x238]"), (0x5a1bd3, "cmp", "eax, 0x1e"),
                   (0x5a1c0a, "call", "dword ptr [edx + 0xf0]"), (0x5a1c13, "neg", "eax"),
                   (0x5a1c15, "sbb", "eax, eax"), (0x5a1c17, "and", "eax, 0x4b"), (0x5a1c1a, "add", "eax, 0x178"),
                   (0x5a1c28, "call", "dword ptr [edx + 0x8e8]"), (0x5a1c31, "mov", "byte ptr [eax + 0x760c], 0"),
                   (0x5a1c38, "push", "0"), (0x5a1c42, "call", "dword ptr [edx + 0x524]"),
                   (0x5a1c48, "push", "0"), (0x5a1c52, "call", "dword ptr [edx + 0x514]")])

    def test_picking_up_a_baby_uses_its_self_feeding_pose(self):
        for state, case, pickup in ((9, 0x594312, 54), (11, 0x594312, 54), (44, 0x5943cb, 442)):
            self.assertEqual(self.slot(0x5944d2, 4 * self.read(0x59450a + state - 2, 1)[0]), case)
            self.assertEqual(self.at(case, case + 6), [("cmp", "dword ptr [ebp + 8], 1"), ("mov", f"eax, {pickup:#x}")])

    def test_a_chair_offer_checks_grasp_twice_and_times_the_reach(self):
        # State 25 excludes the spoon and size 100 before ShouldWeFumbleGrasp. State 40 repeats the
        # check once ball 91 touches the offer. The latter fumble fails the step and releases the toy.
        self.assertEqual(self.slot(BABY_VTABLE, 0x630), 0x44a0c8)
        self.same([(0x5c59b6, "push", "2"), (0x5c59cc, "cmp", "eax, 0x32"), (0x5c59cf, "je", "0x5c5a2a"),
                   (0x5c59ec, "push", "8"), (0x5c5a02, "cmp", "eax, 0x64"), (0x5c5a05, "jge", "0x5c5a2a"),
                   (0x5c5a0f, "call", "dword ptr [edx + 0x630]"), (0x5c5a1c, "jne", "0x5c5a2a"),
                   (0x5c5a70, "cmp", "dword ptr [ecx + 0x7564], 3"), (0x5c5a77, "jle", "0x5c5aa9"),
                   (0x55e7c9, "cmp", "dword ptr [edx + 0x761c], 5"), (0x55e7e0, "push", "7"),
                   (0x55e8a6, "call", "dword ptr [eax + 0x630]"), (0x55e8b3, "je", "0x55e902"),
                   (0x55e8e4, "push", "0x29a"), (0x55e8f3, "call", "dword ptr [edx + 0x4a8]"),
                   (0x55ed77, "push", "8"), (0x55ed81, "call", "dword ptr [edx + 0x5b8]"),
                   (0x55ed93, "push", "4"), (0x55f11a, "push", "3"), (0x55f1cf, "push", "0x11")])
        # Plan 15, steps 48 to 51. Only once after seven seconds of the step does the baby draw for
        # a cry. IsThisSpriteComforting adds 30 to the chance of 20. Otherwise it gets emotion 2.
        steps = self.read(0x56e18c, 52)
        targets = struct.unpack("<17I", self.read(0x56e148, 68))
        self.assertEqual([targets[step] for step in steps[48:]], [0x56dcce, 0x56dd0e, 0x56e09e, 0x56e09e])
        self.same([(0x56dd02, "mov", "byte ptr [eax + 0x8c], 0"), (0x56dd11, "cmp", "dword ptr [ecx + 0x40], 7"),
                   (0x56dd28, "jne", "0x56e049"), (0x56dd31, "mov", "byte ptr [ecx + 0x8c], 1"),
                   (0x56dd64, "cmp", "eax, -1"), (0x56dd88, "call", "dword ptr [edx + 0x9d0]"),
                   (0x56dd97, "and", "eax, 0x1e"), (0x56dd9a, "add", "eax, 0x14"),
                   (0x56ddff, "call", "dword ptr [edx + 0x878]"), (0x56de60, "push", "0x19"),
                   (0x56dead, "push", "2"), (0x56e064, "call", "dword ptr [edx + 0x41c]"),
                   (0x56e06a, "cmp", "eax, 0x190"), (0x56e06f, "jg", "0x56e07a"),
                   (0x56e074, "cmp", "dword ptr [eax + 0x40], 0xa"), (0x56e078, "jle", "0x56e09c"),
                   (0x56e07a, "push", "0"), (0x56e09e, "push", "0")])

    def test_a_reach_for_a_toy_in_the_hand_uses_actions_460_and_462(self):
        # Step 48 requests state 40. A seated baby with core pose 433 reaches with action 460 and grabs
        # with 462, ending in the same hold (44) as a toy taken from the tray.
        self.assertEqual(self.slot(BABY_VTABLE, 0x818), 0x52cf9c)
        self.same([(0x56dcf9, "call", "dword ptr [edx + 0x818]"), (0x52d068, "push", "0x28"),
                   (0x55de9d, "call", "dword ptr [edx + 0x994]"), (0x55df59, "cmp", "dword ptr [ebp - 0x1dc], 0x1b1"),
                   (0x55df63, "je", "0x55dfd9"), (0x55dfdc, "mov", "dword ptr [ecx + 0x5420], 0x1cc"),
                   (0x55dfe9, "mov", "dword ptr [edx + 0x7624], 0x2e"),
                   (0x55dff6, "mov", "dword ptr [eax + 0x7628], 0x1ce"),
                   (0x55e003, "mov", "dword ptr [ecx + 0x762c], 0x2c")])
        # Picking up a reaching baby still uses lift 442.
        self.assertEqual(self.read(0x59450a + 46 - 2, 1), bytes([7]))
        self.assertEqual(self.slot(0x5944d2, 4 * 7), 0x5943cb)
        self.same([(0x5943d1, "mov", "eax, 0x1ba")])

    def test_picking_up_a_baby_with_a_tray_toy_uses_lift_442(self):
        # GetNearestActionForCorePose lifts both of the held poses with action 442.
        self.assertEqual(self.read(0x59450a + 44 - 2, 2), b"\x07\x07")
        self.assertEqual(self.slot(0x5944d2, 4 * 7), 0x5943cb)
        self.same([(0x5943d1, "mov", "eax, 0x1ba")])

    def test_state_16_rechecks_the_snack_then_chews_and_finishes(self):
        # Until the bite, losing the target, its edible 100 or the grip ends the step with status 4.
        self.same([(0x5a1c95, "call", "dword ptr [edx + 0x578]"), (0x5a1cae, "mov", "cl, byte ptr [eax + 0x760c]"),
                   (0x5a1cb6, "jne", "0x5a1d52"), (0x5a1cc6, "mov", "eax, dword ptr [edx + 0x540c]"),
                   (0x5a1cdc, "jne", "0x5a1d34"), (0x5a1cf6, "push", "0xc"), (0x5a1d0c, "cmp", "eax, 0x64"),
                   (0x5a1d0f, "jne", "0x5a1d34"), (0x5a1d29, "call", "dword ptr [edx + 0x448]"),
                   (0x5a1d2f, "cmp", "eax, dword ptr [ebp - 0x68]"), (0x5a1d32, "je", "0x5a1d52"),
                   (0x5a1d34, "push", "4"), (0x5a1d4a, "call", "dword ptr [edx + 0x5c]")])
        # Cue 3 creates a Food Blob with the snack's concept and flavor. A failed allocation skips the bite.
        self.assertEqual(self.literal(0x795a18), r"\Resource\Toyz\Food Blob.toy")
        self.same([(0x5a1d52, "push", "3"), (0x5a1d57, "call", "0x4d4774"), (0x5a1d63, "je", "0x5a2341"),
                   (0x5a1d79, "push", "0x795a18"), (0x5a1d80, "call", "0x49fda2"), (0x5a1da4, "je", "0x5a2341"),
                   (0x5a1e12, "call", "dword ptr [eax + 0x240]"), (0x5a1e19, "push", "7"),
                   (0x5a1e29, "call", "dword ptr [edx + 0x238]"), (0x5a1e4c, "call", "dword ptr [edx + 0x440]")])
        # rand2(3, 7) + 1 chews, SetChewingSprite, layered chomp 344, DetachSprites(-1, 666), delete the snack.
        self.assertEqual([self.slot(BABY_VTABLE, offset) for offset in (0x658, 0x8ec, 0x4a8)],
                         [0x5a1876, 0x58bb98, 0x5d8114])
        self.same([(0x5a1e52, "push", "7"), (0x5a1e54, "push", "3"), (0x5a1e56, "call", "0x4f9165"),
                   (0x5a1e5e, "add", "eax, 1"), (0x5a1e64, "mov", "dword ptr [ecx + 0x7540], eax"),
                   (0x5a1e76, "call", "dword ptr [edx + 0x658]"), (0x5a1e7c, "push", "4"),
                   (0x5a1e7e, "push", "1"), (0x5a1e80, "push", "0x158"), (0x5a1e8d, "call", "dword ptr [edx + 0x8ec]"),
                   (0x5a1e93, "push", "0x29a"), (0x5a1e98, "push", "-1"), (0x5a1ea2, "call", "dword ptr [edx + 0x4a8]"),
                   (0x5a1ec0, "push", "1"), (0x5a1ed0, "call", "dword ptr [edx + 0x7c]")])
        # Change the interactor and active goal and plan targets to the cursor. At action end report 4 minus
        # the bite flag (3 on success). Exit restores automatic talk and look mode 2.
        self.same([(0x5a1ed3, "mov", "eax, dword ptr [0x7c71a0]"), (0x5a1f2f, "add", "edx, 0x5400"),
                   (0x5a2036, "mov", "eax, dword ptr [0x7c71a0]"), (0x5a20a6, "add", "eax, 8"),
                   (0x5a21ab, "mov", "eax, dword ptr [0x7c71a0]"), (0x5a221b, "add", "eax, 0x48"),
                   (0x5a233a, "mov", "byte ptr [eax + 0x760c], 1"), (0x5a2344, "and", "ecx, 1"),
                   (0x5a2350, "mov", "al, byte ptr [edx + 0x760c]"), (0x5a2356, "neg", "eax"),
                   (0x5a2358, "sbb", "eax, eax"), (0x5a235a, "add", "eax, 4"), (0x5a2372, "call", "dword ptr [edx + 0x5c]"),
                   (0x5a1c64, "push", "1"), (0x5a1c6e, "call", "dword ptr [edx + 0x524]"),
                   (0x5a1c74, "push", "2"), (0x5a1c7e, "call", "dword ptr [edx + 0x514]")])

    def test_dropping_the_baby_into_a_high_chair_adds_the_high_chair_goal(self):
        self.same([(0x62bcd9, "mov", "ecx, dword ptr [ebp + 8]"), (0x62bce4, "je", "0x62be10"), (0x62bcea, "push", "0x1e"),
                   (0x62bcec, "push", "2"), (0x62bcf6, "call", "dword ptr [eax + 0x23c]")])
        self.assertEqual(self.slot(HIGH_CHAIR_HOST_VTABLE, 0x18), 0x62d004)
        self.same([(0x5c3dfa, "add", "ecx, 0x3b50"), (0x5c3e09, "call", "dword ptr [eax + 0x18]"),
                   (0x5c3f26, "push", "0x1b3"), (0x5c3f33, "call", "dword ptr [edx + 0x8e8]"), (0x5c46a6, "push", "0x64"),
                   (0x5c46af, "and", "eax, 0xb"), (0x5c46b2, "add", "eax, 1"), (0x5c46c0, "call", "0x5a9f57"),
                   (0x5c46f9, "call", "dword ptr [edx + 0x10]")])
        # The goal search never picks the high chair goal; it runs plan 15.
        self.same([(0x5461fb, "xor", "eax, eax"), (0x54622c, "mov", "byte ptr [edx + 0x15c], 1"),
                   (0x54624a, "mov", "dword ptr [edx + 0x44], 0xf")])
        self.assertEqual(self.at(0x52c23b, 0x52c240), [("push", "0x19"), ("call", NEW_STATE)])
        self.same([(0x5c5554, "mov", "dword ptr [edx + 0x5420], 0x2a5"), (0x5c5575, "and", "eax, 0x10"),
                   (0x5c5578, "add", "eax, 0x1b1")])
        # Plan 15's steps and the held-item tests after step 0.
        self.same([(0x56d75b, "call", "dword ptr [edx + 0x7e0]"), (0x56d7a6, "push", "2"), (0x56d7bc, "cmp", "eax, 8"),
                   (0x56d7e5, "call", "dword ptr [edx + 0x3fc]"), (0x56d82a, "push", "0x2c"), (0x56d84c, "push", "0x28"),
                   (0x56d8a9, "call", "dword ptr [eax + 0x350]"), (0x56d8e3, "call", "dword ptr [eax + 0x408]"),
                   (0x56d8e9, "cmp", "eax, 0x64"), (0x56d90a, "push", "0x10"), (0x56d924, "push", "3"), (0x56d93c, "push", "4"),
                   (0x56d950, "cmp", "eax, 0x32"), (0x56d955, "push", "0x24"), (0x56d992, "push", "0xc"),
                   (0x56d9a8, "cmp", "eax, 0x63"), (0x56d9ad, "push", "0x30"), (0x56da8e, "call", "dword ptr [edx + 0x7dc]"),
                   (0x56db91, "call", "dword ptr [edx + 0x82c]"), (0x56dbf8, "call", "dword ptr [edx + 0x800]"),
                   (0x56dc7e, "call", "dword ptr [edx + 0x7fc]"), (0x56dcf9, "call", "dword ptr [edx + 0x818]")])
        for offset, target in ((0x7dc, 0x52c093), (0x7e0, 0x52c16f), (0x7fc, 0x52c5de), (0x818, 0x52cf9c),
                               (0x82c, 0x52d1c9), (0x448, 0x5d699c)):
            self.assertEqual(self.slot(BABY_VTABLE, offset), target, hex(offset))
        self.assertEqual(self.at(0x52c6aa, 0x52c6af), [("push", "0x22"), ("call", NEW_STATE)])
        # Plan 14 (hand fed) walks to a food 500 or more away, then enters the hand-fed state.
        self.same([(0x56d005, "cmp", "eax, 0x1f4"), (0x56d00c, "push", "4"), (0x56d04c, "push", "0x29a"),
                   (0x56d0b1, "call", "dword ptr [edx + 0x7ec]"), (0x56d0ff, "call", "dword ptr [edx + 0x7dc]"),
                   (0x56d10d, "cmp", "dword ptr [eax + 0x7624], 1"), (0x56d116, "push", "8"),
                   (0x56d13b, "cmp", "dword ptr [ecx + 0x7624], 2"), (0x56d144, "push", "0x24"), (0x56d166, "push", "0xc")])

    def test_toy_temperature_moves_by_its_delta_and_steams_above_50(self):
        self.same([(0x64107d, "call", "0x679881"), (0x67988d, "cmp", "dword ptr [eax + 0x4520], 0"),
                   (0x6798b2, "push", "0x14"), (0x679903, "add", "eax, dword ptr [ecx + 0x4520]"),
                   (0x679915, "cmp", "dword ptr [eax + 0x451c], 0x64"), (0x679930, "cmp", "dword ptr [edx + 0x451c], 0"),
                   (0x67995b, "call", "0x67983a"), (0x679844, "cmp", "dword ptr [eax + 0x451c], 0x32"),
                   (0x679858, "call", "0x6795e9"), (0x679876, "call", "0x6797ca")])

    # The rules the prepared Kitchen's feeding loop follows (babyz/feeding.md#the-feeding-loop-in-the-browser).
    def test_a_release_near_a_free_high_chair_enters_state_12(self):
        # BabyStateHeld asks GetChairNearby for a chair of toy type 30 or 3, unless shell byte 0x5ec is set.
        self.same([(0x53a968, "mov", "dl, byte ptr [ecx + 0x5ec]"), (0x53a97e, "call", "dword ptr [edx + 0x4e0]"),
                   (0x53a9ad, "cmp", "eax, 0x1e"), (0x53a9c8, "cmp", "eax, 3"), (0x53aaca, "push", "0xc"),
                   (0x53aacf, "call", NEW_STATE)])
        for offset, target in ((0x4e0, 0x5d9911), (0x420, 0x5d5961), (0x40, 0x42c6e0)):
            self.assertEqual(self.slot(BABY_VTABLE, offset), target, hex(offset))
        # The draw point lies from 100 left to 100 right of the seat point and from 200 above to 10 below it, and the
        # chair is not occupied. HighchairMatch takes toy type 30.
        self.same([(0x5d994e, "call", "dword ptr [eax + 0x420]"), (0x5d9a48, "call", "dword ptr [eax + 0x400]"),
                   (0x5d9a5c, "sub", "eax, 0x64"), (0x5d9a65, "add", "ecx, 0x64"), (0x5d9a6e, "sub", "edx, 0xc8"),
                   (0x5d9a7a, "add", "eax, 0xa"), (0x5d9a88, "call", "dword ptr [edx + 0x3fc]"),
                   (0x5d9aa1, "jl", "0x5d9ac7"), (0x5d9aa9, "jge", "0x5d9ac7"), (0x5d9ab1, "jl", "0x5d9ac7"),
                   (0x5d9ab9, "jge", "0x5d9ac7"), (0x411b89, "cmp", "eax, 0x1e")])
        # The seat lies 50 above the chair's draw point, and a chair holding a sprite at 0x45ac is occupied.
        for offset, target in ((0x400, 0x62c3a0), (0x3fc, 0x560420), (0x404, 0x560450)):
            self.assertEqual(self.slot(HIGH_CHAIR_VTABLE, offset), target, hex(offset))
        self.same([(0x62c3b5, "call", "dword ptr [edx + 0x40]"), (0x62c3d5, "add", "ecx, 0x32"),
                   (0x62c3db, "sub", "edx, ecx"), (0x560433, "mov", "ecx, dword ptr [eax + 0x45ac]"),
                   (0x560468, "and", "al, 0xc4"), (0x56046a, "add", "eax, 0x1e")])

    def test_state_12_glides_ball_70_onto_the_seat_and_resumes_the_planner(self):
        self.same([(0x5c3d6a, "push", "5"), (0x5c3d6c, "push", "2"), (0x5c3d76, "call", "dword ptr [eax + 0x98]"),
                   (0x5c3d84, "call", "dword ptr [edx + 0xd4]"), (0x5c3f26, "push", "0x1b3"),
                   (0x5c3f33, "call", "dword ptr [edx + 0x8e8]"), (0x5c3f4b, "call", "dword ptr [edx + 0x400]"),
                   (0x5c3f85, "mov", "dword ptr [ecx + 0x745c], edx"), (0x5c3f91, "push", "0x11"),
                   (0x5c3fa4, "mov", "dword ptr [ecx + 0x7464], eax"), (0x5c3fd5, "mov", "dword ptr [eax + 0x7468], ecx"),
                   (0x5c3ffb, "mov", "dword ptr [edx + 0x7470], 0"), (0x5c4008, "mov", "dword ptr [eax + 0x7474], 0x12"),
                   (0x5c48dd, "call", "dword ptr [eax + 0x66c]")])
        # GetSitAlignAngle returns 30 for the first chair and -30 with the reversed byte set. State 12 aims at rate 400.
        self.assertEqual(self.slot(HIGH_CHAIR_VTABLE, 0x404), 0x560450)
        self.same([(0x56045c, "mov", "cl, byte ptr [eax + 0x45b0]"), (0x560468, "and", "al, 0xc4"),
                   (0x56046a, "add", "eax, 0x1e"), (0x5c406a, "mov", "byte ptr [edx + ecx + 0x204], 0")])
        self.same([(0x5c3efd, "call", "dword ptr [edx + 0x404]"), (0x5c3f12, "mov", "dword ptr [eax + 0x7614], ecx"),
                   (0x5c4075, "mov", "ecx, dword ptr [eax + 0x7614]"), (0x5c408e, "call", "0x4ae505"),
                   (0x5c4093, "push", "0x190"), (0x5c40aa, "call", "0x4ae5f2")])
        for offset, target in ((0x98, 0x59129f), (0xd4, 0x4d8ed2), (0x66c, 0x53dfd9), (0x154, 0x58b9c8),
                               (0x16c, 0x4d5d97)):
            self.assertEqual(self.slot(BABY_VTABLE, offset), target, hex(offset))

    def test_state_25_hands_a_bottle_at_the_suckle_ball_to_plan_15s_suckle_step(self):
        # Highchair1 and SuckleSprite1 keep the rest of the current action and enter states 25 and 46.
        self.same([(0x52c229, "push", "5"), (0x52c22b, "push", "0"), (0x52c235, "call", "dword ptr [edx + 0x98]"),
                   (0x52c23b, "push", "0x19"), (0x52c240, "call", NEW_STATE), (0x52d283, "push", "5"),
                   (0x52d285, "push", "0"), (0x52d28f, "call", "dword ptr [edx + 0x98]"), (0x52d295, "push", "0x2e"),
                   (0x52d29a, "call", NEW_STATE)])
        # State 25 pushes 433, 449 while holding or 677, draws rand2(30, 500), then counts its updates and ends with
        # status 3 after the third while the held sprite's ball lies within 20 of the suckle ball.
        self.same([(0x5c5554, "mov", "dword ptr [edx + 0x5420], 0x2a5"), (0x5c5575, "and", "eax, 0x10"),
                   (0x5c5578, "add", "eax, 0x1b1"), (0x5c55a6, "call", "dword ptr [edx + 0x8e8]"),
                   (0x5c5704, "mov", "dword ptr [ecx + 0x7564], 0"), (0x5c5718, "push", "0x1f4"),
                   (0x5c571d, "push", "0x1e"), (0x5c571f, "call", "0x4f9165"), (0x5c5798, "add", "ecx, 1"),
                   (0x5c57a7, "mov", "ecx, dword ptr [eax + 0x5430]"), (0x5c57e5, "call", "dword ptr [eax + 0x350]"),
                   (0x5c5821, "call", "dword ptr [eax + 0x408]"), (0x5c5827, "cmp", "eax, 0x14"),
                   (0x5c593f, "cmp", "eax, 0x63"), (0x5c5a0f, "call", "dword ptr [edx + 0x630]"),
                   (0x5c5a3d, "cmp", "dword ptr [ebp - 0x10], 0"), (0x5c5a70, "cmp", "dword ptr [ecx + 0x7564], 3"),
                   (0x5c5a79, "push", "5"), (0x5c5a7b, "push", "0"), (0x5c5a85, "call", "dword ptr [eax + 0x98]"),
                   (0x5c5a8b, "push", "3"), (0x5c5aa1, "call", "dword ptr [edx + 0x5c]")])
        # ShouldWeFumbleGrasp answers true without a draw at development stage 0 in skill 3.
        self.assertEqual(self.slot(BABY_VTABLE, 0x630), 0x44a0c8)
        self.same([(0x44a0d1, "mov", "byte ptr [ebp - 8], 1"), (0x44a0e8, "cmp", "dword ptr [ebp - 4], 1"),
                   (0x44a0ec, "jl", "0x44a109")])
        # States 25 and 46 hold ball 70 on the seat after each pop.
        self.same([(0x5c7729, "call", "dword ptr [edx + 0x400]"), (0x5c773a, "push", "0x11"),
                   (0x5c77ef, "call", "dword ptr [edx + 0x3c]"), (0x58b720, "call", "dword ptr [edx + 0x400]"),
                   (0x58b7e0, "call", "dword ptr [edx + 0x3c]")])
        # Plan 15's step 2 sends a held sprite within 100 whose medicine adjective is 0 or less to step 36.
        self.same([(0x56d8a9, "call", "dword ptr [eax + 0x350]"), (0x56d8e3, "call", "dword ptr [eax + 0x408]"),
                   (0x56d8e9, "cmp", "eax, 0x64"), (0x56d90a, "push", "0x10"), (0x56d955, "push", "0x24"),
                   (0x56d96f, "call", "dword ptr [edx + 0x68]"), (0x56da51, "push", "0"),
                   (0x56db91, "call", "dword ptr [edx + 0x82c]"), (0x56db9c, "push", "0")])
        steps = self.read(0x56e18c, 0x34)
        targets = struct.unpack("<17I", self.read(0x56e148, 68))
        # Step 3 and steps 38 and 39, after the suckle state, go back to step 0.
        self.assertEqual([targets[steps[step]] for step in (0, 2, 3, 36, 38, 39)],
                         [0x56d746, 0x56d766, 0x56da51, 0x56db76, 0x56db9c, 0x56db9c])

    def test_state_25_empty_hands_choose_the_next_action_before_testing_the_wait(self):
        # With an empty tray and no look target, a 50 percent look at the user (70) or a point (two draws).
        self.same([(0x5c6f40, "add", "esi, 0x32"), (0x5c6f43, "call", RAND), (0x5c6f7b, "cmp", "edx, 0x46"),
                   (0x5c6f92, "call", "dword ptr [edx + 0xf4]"), (0x5c6fa8, "call", "dword ptr [edx + 0xfc]"),
                   (0x4dba49, "call", RAND), (0x4dba9e, "call", RAND)])
        # With nothing held, action 438 at 30 or 50 percent, else 433 at 90 percent or 436.
        self.same([(0x5c712f, "je", "0x5c7205"), (0x5c7259, "mov", "dl, byte ptr [ecx + 0x7568]"),
                   (0x5c7263, "and", "edx, 0x14"), (0x5c7266, "add", "edx, 0x1e"), (0x5c726f, "call", RAND),
                   (0x5c729e, "add", "ecx, 0x1b6"), (0x5c72be, "call", RAND), (0x5c72d1, "cmp", "edx, 0x5a"),
                   (0x5c72e0, "and", "al, 0xfd"), (0x5c72e2, "add", "eax, 0x1b4")])
        # Count above wait * 14 or last cry less than 30 seconds ago. A 75 percent draw replaces the action with
        # 631, takes away automatic speech, and records the frame. The other branch restores automatic speech.
        self.same([(0x5c7320, "imul", "ecx, ecx, 0xe"), (0x5c7326, "cmp", "dword ptr [edx + 0x7564], ecx"),
                   (0x5c732c, "jg", "0x5c7357"), (0x5c7331, "cmp", "dword ptr [eax + 0x51b0], 0"),
                   (0x5c7352, "cmp", "eax, 0x1e"), (0x5c7355, "jge", "0x5c7361"),
                   (0x5c735a, "mov", "byte ptr [eax + 0x7568], 1"), (0x5c7398, "cmp", "edx, 0x4b"),
                   (0x5c73aa, "mov", "dword ptr [ecx + 0x5420], 0x277"), (0x5c73b4, "push", "0"),
                   (0x5c73be, "call", "dword ptr [eax + 0x524]"), (0x5c73d3, "mov", "dword ptr [ecx + 0x51b0], eax"),
                   (0x5c73db, "push", "1"), (0x5c73e5, "call", "dword ptr [edx + 0x524]")])
        self.same([(0x5c7440, "cmp", "edx, 0x4b"), (0x5c7460, "push", "0x1e"), (0x5c7464, "call", "0x4f9165"),
                   (0x5c7474, "push", "0x64"), (0x5c7478, "call", "0x4f9165"), (0x5c74a6, "cmp", "edx, 0x32"),
                   (0x5c76f4, "call", "dword ptr [edx + 0x8e8]"), (0x5c7706, "call", "dword ptr [edx + 0x578]")])
        # GetNearestActionForCorePose reaches the same case for states 42 and 43.
        self.assertEqual(self.read(0x59450a + 42 - 2, 2), b"\x07\x07")
        self.assertEqual(self.slot(0x5944d2, 4 * 7), 0x5943cb)

    def test_high_chair_grab_area_and_moving_its_contents(self):
        # The chair keeps AlpoSprite's grab flag, clears saveable and inherits RunClicks.
        self.assertEqual(self.slot(HIGH_CHAIR_HOST_VTABLE, 0), 0x64029f)
        self.assertEqual(self.slot(HIGH_CHAIR_HOST_VTABLE, 8), 0x62c3f7)
        self.same([(0x63f0f5, "mov", "byte ptr [eax + 0x3ddd], 1"),
                   (0x62b7c7, "mov", "byte ptr [edx + 0x3de0], 0"),
                   (0x6403dc, "mov", "dl, byte ptr [ecx + 0x28d]")])
        self.assertEqual([self.slot(HIGH_CHAIR_VTABLE, offset) for offset in (0x250, 0x254, 0x2e8, 0x2fc, 0x3f4)],
                         [0x62c516, 0x62c558, 0x598b90, 0x410920, 0x62ce92])
        # Hold magic (300, 300). FixRects adds the distance to the tray top twice for the grab strip.
        self.same([(0x598b99, "mov", "dword ptr [ebp - 8], 0x12c"),
                   (0x598ba0, "mov", "dword ptr [ebp - 4], 0x12c"),
                   (0x62e072, "add", "ecx, 0x14"), (0x62e2f6, "mov", "ecx, dword ptr [eax + 0x4564]"),
                   (0x62e323, "sub", "edx, dword ptr [ecx + 4]"), (0x62e335, "add", "ecx, dword ptr [ebp - 0x20]"),
                   (0x62e33e, "mov", "dword ptr [edx + 0x4448], ecx")])
        # IsChairEmpty checks the seated baby and all three tray links on pickup and release.
        self.same([(0x62c527, "call", "dword ptr [edx + 0x3f4]"), (0x62c569, "call", "dword ptr [edx + 0x3f4]"),
                   (0x62ce9e, "mov", "ecx, dword ptr [eax + 0x45ac]"), (0x62ceb0, "mov", "eax, dword ptr [edx + 0x4534]"),
                   (0x62cec2, "mov", "edx, dword ptr [ecx + 0x4544]"), (0x62ced4, "mov", "ecx, dword ptr [eax + 0x4554]")])
        self.assertEqual([self.literal(struct.unpack_from("<I", self.read(at, 7), 3)[0])
                          for at in (0x62c536, 0x62c53f, 0x62c578, 0x62c581)],
                         ["GrabbedA", "RestingA", "DroppedA", "RestingA"])
        # FixRects shifts each hosted sprite by the change of draw point. RunUpdate caps speed at 40.
        self.same([(0x62de21, "call", "dword ptr [edx + 0x40]"), (0x62de32, "add", "ecx, dword ptr [ebp - 0x40]"),
                   (0x62de46, "add", "ecx, dword ptr [ebp - 0x3c]"), (0x62de80, "call", "dword ptr [edx + 0x44]"),
                   (0x62c423, "mov", "dword ptr [ecx + 0x914], 0x40440000"),
                   (0x62bd68, "add", "edx, 0x46"), (0x62bd6c, "push", "0xa"),
                   (0x62bdfc, "add", "edx, 5"), (0x62be00, "push", "0x1a")])
        # Pickup and drop use slots 3–6 and 0–2 of the same list as a tray tap.
        self.same([(0x62c1e9, "call", RAND), (0x62c1f2, "and", "eax, 0x80000003"), (0x62c1fe, "add", "eax, 3"),
                   (0x62c21e, "call", RAND), (0x62c228, "mov", "ecx, 3"), (0x62c22d, "idiv", "ecx")])

    def test_high_chair_drop_uses_the_nearest_of_three_places_for_baskable_toys(self):
        # AlpoSprite::RunClicks asks for GetDropTest before RunClicksDropped chooses the Spoon's resting angles.
        self.assertEqual(self.slot(SPOON_VTABLE, 0x254), 0x67af23)
        self.same([(0x640a78, "call", "dword ptr [edx + 0x260]"), (0x640c83, "call", "dword ptr [eax + 0x254]"),
                   (0x67b027, "push", "1"), (0x67b02c, "call", "0x67d3bf")])
        # Sprite_Spoon, Sprite_Milk and Sprite_Food_Container set the flag GetBaskable reads.
        self.same([(0x63c6c6, "mov", "byte ptr [edx + 0x3dcc], 1"), (0x69ff46, "mov", "byte ptr [edx + 0x3dcc], 1"),
                   (0x69d951, "mov", "byte ptr [eax + 0x3dcc], 1"), (0x40e58a, "mov", "al, byte ptr [eax + 0x3dcc]")])
        self.assertEqual([self.slot(HIGH_CHAIR_VTABLE, offset) for offset in (0x260, 0x264, 0x408)],
                         [0x62cefa, 0x67e920, 0x62c59f])
        # GetDropTest asks for the draw point, the half-open rectangle, GetBaskable and the chair's slot +0x264.
        self.same([(0x62cf0f, "call", "dword ptr [edx + 0x40]"), (0x62cf2a, "jl", "0x62cf5e"),
                   (0x62cf37, "jge", "0x62cf5e"), (0x62cf45, "jl", "0x62cf5e"), (0x62cf53, "jge", "0x62cf5e"),
                   (0x62cfc8, "call", "dword ptr [edx + 0x1c0]"), (0x62cfdf, "call", "dword ptr [edx + 0x264]"),
                   (0x67e927, "mov", "al, 1"), (0x62cfee, "mov", "eax, 2")])
        # FixRects for the first chair. Each point is relative to the tray's left and bottom.
        self.same([(0x62e057, "sub", "ecx, 0x1e"), (0x62e072, "add", "ecx, 0x14"), (0x62e08d, "add", "ecx, 0x3c"),
                   (0x62e0a8, "add", "ecx, 0x3c"), (0x62e0c3, "sub", "ecx, 0x14"), (0x62e0de, "add", "ecx, 0x64"),
                   (0x62e0f9, "sub", "ecx, 0xf"), (0x62e114, "add", "ecx, 0x87"), (0x62e132, "sub", "ecx, 0xa")])
        # The reversed chair starts its tray 30 pixels inside the left edge. The three places still run left to right.
        self.same([(0x62df45, "mov", "dl, byte ptr [ecx + 0x45b0]"), (0x62df4d, "je", "0x62e04b"),
                   (0x62df5f, "add", "ecx, 0x1e"), (0x62df7a, "add", "ecx, 0x14"), (0x62df95, "add", "ecx, 0x3c"),
                   (0x62dfb0, "add", "ecx, 0x14"), (0x62dfcb, "sub", "ecx, 0xa"), (0x62dfe6, "add", "ecx, 0x3c"),
                   (0x62e001, "sub", "ecx, 0xf"), (0x62e01c, "add", "ecx, 0x64"), (0x62e037, "sub", "ecx, 0x14")])
        # MoveAlpoInside rounds the three distances and compares left against right, then the winner against middle.
        self.assertEqual(struct.unpack("<d", self.read(0x6cae98, 8))[0], 0.5)
        self.same([(0x492cd7, "fcomp", "qword ptr [0x6cae98]"), (0x62d181, "call", "0x492cb0"),
                   (0x62d221, "call", "0x492cb0"), (0x62d2e8, "call", "0x492cb0"),
                   (0x62d325, "jge", "0x62d337"), (0x62d32f, "setge", "dl"), (0x62d33f, "setl", "cl"),
                   (0x62d356, "mov", "eax, dword ptr [edx + 0x9e4]"), (0x62d46e, "mov", "ecx, dword ptr [eax + 0x9f4]"),
                   (0x62d588, "mov", "ecx, dword ptr [eax + 0xa04]")])
        # PositionToysOnTray sets the draw point half a frame height above the slot.
        self.same([(0x62c620, "mov", "ecx, dword ptr [eax + 0x4570]"), (0x62c626, "mov", "edx, dword ptr [eax + 0x4574]"),
                   (0x62c63b, "sar", "eax, 1"), (0x62c640, "sub", "ecx, eax"), (0x62c88e, "call", "dword ptr [eax + 0x44]")])

    def test_play_toy_constructors_set_the_high_chair_flag(self):
        # Block Bucket, Block, Drum, Piano, Ball, Bowl, Brush, Chew, Clock, Doll, Rattle and Seed Box.
        for address, register in [(0x615983, "eax"), (0x61641b, "edx"), (0x6259e6, "edx"), (0x633afb, "ecx"),
                                  (0x691c26, "edx"), (0x696386, "edx"), (0x696d16, "edx"), (0x697446, "edx"),
                                  (0x6977b6, "edx"), (0x69c638, "eax"), (0x6a80e6, "edx"), (0x6a9662, "edx")]:
            with self.subTest(address=hex(address)):
                self.same([(address, "mov", f"byte ptr [{register} + 0x3dcc], 1")])

    def test_the_treat_container_sets_the_tray_flag(self):
        self.same([(0x6a9fe3, "mov", "byte ptr [edx + 0x3dcc], 1")])

    def test_the_car_checks_tray_bottles_but_only_room_bottles_run_physics(self):
        # InitToyHostStuff sets the chair's host mode to 3. The car's GetHostList(8) recurses into
        # that host. The watering can passes zero and stays in the room (test_installed_garden.py).
        self.assertEqual(self.slot(HIGH_CHAIR_VTABLE, 0x3ec), 0x62d6cf)
        self.same([(0x62d6da, "push", "3"), (0x62d6e5, "call", "0x5e3313"),
                   (0x5e33b6, "mov", "byte ptr [eax + 8], 1"), (0x5e33cc, "mov", "dword ptr [eax + 0x10c], ecx"),
                   (0x5e3f8b, "and", "edx, 8"), (0x5e3f9c, "cmp", "dword ptr [eax + 0x10c], 3"),
                   (0x5e409e, "mov", "dl, byte ptr [ecx + 0x3b58]"), (0x5e40dd, "call", "0x5e3a9f"),
                   (0x6aab3e, "push", "0"), (0x5e4105, "and", "eax, 1"), (0x5e410a, "je", "0x5e41ef")])
        # The Area cast enables DoPhysics. In SetUsed the same cast makes foley 1 require speed >= 30.
        self.assertEqual(self.read(0x77b8d8, 10), b".?AVArea@@")
        self.assertEqual(struct.unpack("<d", self.read(0x6daa08, 8)), (30.0,))
        self.same([(0x641192, "push", "0x77b8d0"), (0x6411ba, "je", "0x6411d4"),
                   (0x6411ce, "call", "dword ptr [eax + 0x398]"), (0x64308c, "push", "0x77b8d0"),
                   (0x6430ca, "mov", "byte ptr [ebp - 4], 1"), (0x6431a9, "fcomp", "qword ptr [0x6daa08]"),
                   (0x6431b4, "je", "0x6431c3"), (0x6431c1, "jne", "0x6431d5"), (0x6431c5, "push", "1")])

    def test_state_25_looks_at_tray_objects_and_checks_each_one_on_a_tap(self):
        # The baby's reach for a tray toy needs at least development stage 4 in skill 3.
        self.assertEqual(self.slot(BABY_VTABLE, 0x624), 0x44a03c)
        self.same([(0x5c5aa9, "push", "3"), (0x5c5ab3, "call", "dword ptr [edx + 0x624]"),
                   (0x5c5ab9, "cmp", "eax, 4"), (0x5c5abc, "jl", "0x5c60c6")])
        # The three places get a look at 10 percent each. A previous target raises the later draw by 40.
        self.same([(0x5c6b86, "mov", "ecx, dword ptr [eax + 0x4534]"), (0x5c6bb2, "cmp", "edx, 0xa"),
                   (0x5c6c9c, "mov", "ecx, dword ptr [eax + 0x4544]"), (0x5c6cc8, "cmp", "edx, 0xa"),
                   (0x5c6db2, "mov", "ecx, dword ptr [eax + 0x4554]"), (0x5c6dde, "cmp", "edx, 0xa"),
                   (0x5c6f27, "mov", "ecx, dword ptr [eax + 0x7658]"), (0x5c6f3d, "and", "esi, 0x28")])
        self.assertEqual(self.slot(HIGH_CHAIR_VTABLE, 0x394), 0x4113d0)
        self.same([(0x4113d7, "call", RAND), (0x4113dd, "sar", "eax, 2"), (0x4113e1, "mov", "ecx, 0x64"),
                   (0x4113ea, "cmp", "edx, dword ptr [ebp + 8]"), (0x4113ed, "setl", "al"),
                   (0x62c2b3, "push", "0x4b"), (0x62c2e8, "call", "dword ptr [edx + 0x354]"),
                   (0x62c300, "push", "0x4b"), (0x62c335, "call", "dword ptr [edx + 0x354]"),
                   (0x62c34d, "push", "0x4b"), (0x62c382, "call", "dword ptr [edx + 0x354]")])
        # AlpoSprite and Sprite_Food_Container ask for foley 1. The latter also looks up two level groups.
        self.same([(0x6431c5, "push", "1"), (0x6431cf, "call", "dword ptr [edx + 0x384]"),
                   (0x69e052, "call", "0x69dd31"), (0x69e0c3, "call", "0x69dd31"),
                   (0x69e11b, "push", "1"), (0x69e12b, "call", "dword ptr [edx + 0x384]")])

    def test_state_25_tries_the_tray_in_order_and_checks_the_grasp_after_choosing(self):
        # Each slot has the same test. Size below 100 gives Edible 100 a 3 percent chance, others 1.
        # A food container with portions left has another path to the interactor.
        self.same([(0x5c5a41, "jne", "0x5c60c6"), (0x5c5a77, "jle", "0x5c5aa9"),
                   (0x5c5ac5, "mov", "ecx, dword ptr [eax + 0x4534]"), (0x5c5ad8, "je", "0x5c5ca2"),
                   (0x5c5ca5, "mov", "edx, dword ptr [ecx + 0x4544]"), (0x5c5cb8, "je", "0x5c5e82"),
                   (0x5c5e85, "mov", "edx, dword ptr [ecx + 0x4554]"), (0x5c5e98, "je", "0x5c605d"),
                   (0x5c5bb1, "cmp", "eax, 8"), (0x5c5be3, "call", "dword ptr [edx + 0x3fc]"),
                   (0x5c5c13, "sub", "ecx, dword ptr [eax + 0x4558]"), (0x5c5c50, "cmp", "edx, 1")])
        for offset in (0, 0x1e0, 0x3c0):
            self.same([(0x5c5af9 + offset, "push", "8"), (0x5c5b0f + offset, "cmp", "eax, 0x64"),
                       (0x5c5b2f + offset, "push", "0xc"), (0x5c5b45 + offset, "sub", "eax, 0x64"),
                       (0x5c5b4c + offset, "and", "al, 0xfe"), (0x5c5b4e + offset, "add", "eax, 3"),
                       (0x5c5b57 + offset, "call", RAND), (0x5c5b70 + offset, "setl", "al"),
                       (0x5c5c92 + offset, "add", "ecx, 0x5400"), (0x5c5c98 + offset, "call", "0x611ef0")])
        self.assertEqual(self.slot(BABY_VTABLE, 0x630), 0x44a0c8)
        self.same([(0x5c6060, "mov", "edx, dword ptr [ecx + 0x540c]"), (0x5c607d, "call", "dword ptr [edx + 0x630]"),
                   (0x44a109, "cmp", "dword ptr [ebp - 4], 4"), (0x44a10f, "cmp", "dword ptr [ebp - 4], 6"),
                   (0x44a115, "push", "0x14"), (0x44a11f, "call", "dword ptr [edx + 0x394]"),
                   (0x44a136, "mov", "byte ptr [ebp - 8], 0"), (0x5c6094, "je", "0x5c60c6"),
                   (0x5c60a2, "call", "dword ptr [edx + 0x98]"), (0x5c60a8, "push", "3"),
                   (0x5c60be, "call", "dword ptr [edx + 0x5c]")])

    def test_step_40_reaches_to_one_of_three_places_and_attaches_after_cue_two(self):
        # In state 36 the chair supplies the action and bypasses the floor's attachment simulation.
        self.same([(0x56d84c, "push", "0x28"), (0x56dbf8, "call", "dword ptr [edx + 0x800]"),
                   (0x56dc1b, "call", "dword ptr [edx + 0x7f4]"), (0x55c775, "cmp", "dword ptr [ebp - 0x14], 0"),
                   (0x55c782, "mov", "edx, dword ptr [ecx + 0x4534]"),
                   (0x55c7af, "mov", "dword ptr [eax + 0x5420], 0x1c0"),
                   (0x55c7be, "mov", "edx, dword ptr [ecx + 0x4554]"),
                   (0x55c7eb, "mov", "dword ptr [eax + 0x5420], 0x1bf"),
                   (0x55c7fa, "mov", "dword ptr [ecx + 0x5420], 0x1be"),
                   (0x55c97f, "push", "2"), (0x55c984, "call", "0x4d4774"),
                   (0x55c99c, "mov", "dword ptr [ebp - 0x44], 0"), (0x55c9a3, "mov", "dword ptr [ebp - 0x3c], 0"),
                   (0x55c9aa, "jmp", "0x55c9e9"), (0x55ca3a, "add", "ecx, 1"),
                   (0x55ca67, "push", "0x14"), (0x55ca87, "call", "dword ptr [eax + 0x49c]"),
                   (0x55ce71, "push", "3"), (0x55ce8f, "push", "4"), (0x56dc26, "push", "0")])

    def test_a_seated_baby_can_keep_tapping_put_a_toy_back_throw_it_or_eat_a_treat(self):
        # The first draw offers the return to the tray and the three throws. A second draw is for
        # an edible. The later tap and hold replace the empty-handed actions 438 and 433.
        self.same([(0x5c7107, "cmp", "eax, 0x64"), (0x5c7148, "cmp", "edx, 0x32"),
                   (0x5c7155, "jne", "0x5c71ac"), (0x5c717b, "je", "0x5c71ac"),
                   (0x5c71db, "push", "0x1c6"), (0x5c71e0, "push", "0x1c5"), (0x5c71e5, "push", "0x1c4"),
                   (0x5c71ea, "push", "0x1c2"), (0x5c71ef, "call", "0x4f8fdc"),
                   (0x5c7225, "cmp", "edx, 0x32"), (0x5c7237, "mov", "dword ptr [ecx + 0x5420], 0x1c3"),
                   (0x5c7249, "call", "dword ptr [eax + 0xf0]"), (0x5c729b, "and", "ecx, 0x13"),
                   (0x5c729e, "add", "ecx, 0x1b6"), (0x5c72b2, "mov", "dword ptr [ebp - 0x36c], 0x1c1"),
                   (0x5c7374, "jne", "0x5c73db")])
        # On cue 3, MoveAlpoInside for 450, a chew count and layered 344 for 451, and velocity for a throw.
        self.same([(0x5c62c6, "push", "3"), (0x5c62cb, "call", "0x4d4774"),
                   (0x5c62fa, "call", "dword ptr [edx + 0x4a8]"), (0x5c630d, "cmp", "dword ptr [eax + 0x5420], 0x1c2"),
                   (0x5c6324, "add", "ecx, 0x3b50"), (0x5c6333, "call", "dword ptr [edx + 0x18]"),
                   (0x5c633e, "cmp", "dword ptr [eax + 0x5420], 0x1c3"), (0x5c63ef, "push", "7"),
                   (0x5c63f1, "push", "3"), (0x5c63fb, "add", "eax, 1"), (0x5c641d, "push", "0x158"),
                   (0x5c642a, "call", "dword ptr [edx + 0x8ec]"), (0x5c643a, "call", "dword ptr [edx + 0x7c]"),
                   (0x5c697f, "add", "eax, 0x32"), (0x5c6983, "push", "0x80"), (0x5c6988, "push", "0x60"),
                   (0x5c698a, "call", "0x4f9165"), (0x5c69aa, "setle", "cl"), (0x5c69bc, "call", "0x4f8da1"),
                   (0x5c69db, "call", "dword ptr [edx + 0x374]")])

    def test_high_chair_food_fight_aims_at_a_playmate_then_tries_the_wall(self):
        # Cue 3 sends only a Food Blob to FindABabyOrWallToThrowAt with the third argument false.
        # Success skips the ordinary velocity. Failure sets the five-update collision delay.
        self.assertEqual(self.slot(BABY_VTABLE, 0x718), 0x5cb874)
        self.same([(0x5c68a1, "push", "2"), (0x5c68ab, "call", "dword ptr [edx + 0x238]"),
                   (0x5c68b1, "cmp", "eax, 0x1c"), (0x5c68b4, "jne", "0x5c6951"),
                   (0x5c68e8, "push", "0"), (0x5c68fa, "call", "dword ptr [eax + 0x718]"),
                   (0x5c690e, "jne", "0x5c691d"), (0x5c6913, "mov", "dword ptr [edx + 0x3db0], 5"),
                   (0x5c695b, "jne", "0x5c69e1")])
        # The shared head/belly and facing checks are covered in test_installed_toys. For food
        # another 50 percent draw decides whether to start a flight to that ball. Keep searching.
        self.same([(0x5cbc43, "jne", "0x5cbc68"), (0x5cbc45, "push", "0x32"),
                   (0x5cbc55, "call", "dword ptr [eax + 0x394]"), (0x5cbc62, "je", "0x5cc203"),
                   (0x5cbd3f, "mov", "dword ptr [ecx + 0x7480], edx"),
                   (0x5cbd48, "mov", "dword ptr [ecx + 0x7484], eax"),
                   (0x5cbe3a, "call", "0x492cb0"), (0x5cbe43, "mov", "ecx, 0x32"), (0x5cbe48, "idiv", "ecx"),
                   (0x5cbe6b, "mov", "dword ptr [ecx + 0x7494], 2"),
                   (0x5cc0c7, "call", "dword ptr [edx + 0x7f4]"), (0x5cc0cd, "push", "0"),
                   (0x5cc0d7, "call", "dword ptr [edx + 0x200]"), (0x5cc0e0, "add", "eax, 0x3db8"),
                   (0x5cc1e5, "mov", "dword ptr [ecx + 0x3db0], eax"), (0x5cc1f7, "add", "edx, 3"),
                   (0x5cc1fd, "mov", "dword ptr [eax + 0x3db4], edx"), (0x5cc203, "jmp", "0x5cbaf7")])
        # Only a miss tries Area row 10. The right edge must be below x + 150 for the second
        # rand2, whose low bound then exceeds its high bound. The y draw runs even on a miss.
        self.same([(0x5cc291, "jne", "0x5cc88c"), (0x5cc2ad, "push", "0xa"),
                   (0x5cc2c9, "call", "dword ptr [edx + 0x54]"), (0x5cc2e2, "jle", "0x5cc88c"),
                   (0x5cc2e8, "push", "0x32"), (0x5cc2f8, "call", "dword ptr [eax + 0x394]"),
                   (0x5cc305, "je", "0x5cc88c"), (0x5cc30b, "mov", "dword ptr [ebp - 0x58], 0x96"),
                   (0x5cc324, "cmp", "dword ptr [ebp - 0x54], 0xa"), (0x5cc328, "jge", "0x5cc88c"),
                   (0x5cc351, "sar", "eax, 2"), (0x5cc355, "idiv", "dword ptr [ebp - 0x13c]"),
                   (0x5cc3ac, "jge", "0x5cc3c6"), (0x5cc3b9, "call", "0x4f9165"),
                   (0x5cc3d8, "cmp", "dword ptr [ebp - 0x68], ecx"), (0x5cc3db, "jge", "0x5cc3f3"),
                   (0x5cc3e8, "call", "0x4f9165"), (0x5cc3fb, "call", "0x4f9165"),
                   (0x5cc40d, "je", "0x5cc887"), (0x5cc420, "mov", "byte ptr [ebp - 0x10], 1"),
                   (0x5cc61c, "mov", "dword ptr [ecx + 0x7494], 2"),
                   (0x5cc744, "mov", "dword ptr [ebp - 0x17c], 0"), (0x5cc84a, "push", "0"),
                   (0x5cc854, "call", "dword ptr [edx + 0x200]"),
                   (0x5cc869, "mov", "dword ptr [eax + 0x3db0], edx"), (0x5cc87b, "add", "ecx, 3"),
                   (0x5cc881, "mov", "dword ptr [edx + 0x3db4], ecx")])

    def test_high_chair_tap_draws_twelve_frames_and_moves_each_occupied_place(self):
        # SetUsed resets the draw counter. The first chair takes Banging plus the counter, then rests after 12.
        self.same([(0x62bccf, "mov", "dword ptr [eax + 0x4558], 0xffffffff"),
                   (0x62c297, "mov", "dword ptr [eax + 0x4558], 0"), (0x62e7e6, "push", "0x7a05f8"),
                   (0x62e805, "add", "edx, dword ptr [eax + 0x4558]"), (0x62e841, "add", "edx, 1"),
                   (0x62e856, "cmp", "dword ptr [ecx + 0x4558], 0xc"),
                   (0x62e865, "mov", "dword ptr [edx + 0x4558], 0xffffffff")])
        self.assertEqual(self.literal(0x7a05f8), "Banging")
        self.same([(0x62e7af, "mov", "al, byte ptr [edx + 0x45b0]"), (0x62e7b9, "push", "0x7a05ec"),
                   (0x62e7d8, "add", "edx, dword ptr [eax + 0x4558]"),
                   (0x62e879, "mov", "cl, byte ptr [eax + 0x45b0]"), (0x62e883, "push", "0x7a0600")])
        self.assertEqual([self.literal(address) for address in (0x7a05ec, 0x7a0600)], ["BangingRev", "RestingARev"])
        # RunUpdate positions the toys every update. The limit is three and slot +0x394 is percentChance.
        self.assertEqual(self.slot(HIGH_CHAIR_VTABLE, 0x394), 0x4113d0)
        self.same([(0x62c4f4, "call", "dword ptr [edx + 0x408]"), (0x62c5ae, "mov", "dword ptr [ebp - 4], 3"),
                   (0x62c64b, "cmp", "dword ptr [edx + 0x4558], 0"), (0x62c652, "jl", "0x62c807"),
                   (0x62c658, "push", "0x32"), (0x62c67b, "push", "0x32"), (0x62c740, "push", "0x32"),
                   (0x62c6a6, "add", "ecx, 1"), (0x62c6fe, "sub", "edx, 1"),
                   (0x62c81f, "mov", "dword ptr [edx], 0"), (0x62c82b, "mov", "dword ptr [eax + 4], 0")])
        for calls in [(0x62c668, 0x62c68b, 0x62c750), (0x62c944, 0x62c967, 0x62ca2c), (0x62cc2c, 0x62cc4f, 0x62cd2f)]:
            self.same([(call, "call", "dword ptr [edx + 0x394]") for call in calls])

    def test_a_baby_in_a_high_chair_draws_the_tray_after_its_belly_ball(self):
        # Slot +0x1c is GetIsBaby. BabySprite answers true. CharacterSprite, PetSprite, the high chair, ToySprite,
        # ToySprite3D and Sprite_Milk answer false.
        self.assertEqual(self.slot(BABY_VTABLE, 0x1c), 0x67e920)
        for table in (0x6c90a4, 0x6d114c, HIGH_CHAIR_VTABLE, 0x6e141c, 0x6e188c, 0x6ec2d4):
            self.assertEqual(self.slot(table, 0x1c), 0x419810, hex(table))
        self.same([(0x67e927, "mov", "al, 1"), (0x419817, "xor", "al, al")])
        # MoveAlpoInside, the slot +0x18 that state 12 calls on the chair's Host, links a baby at Host 0xa5c. It stores
        # ball 4 and the chair, which starts 0x3b50 before its Host, in the baby at 0x39c8 and 0x39cc.
        self.assertEqual(self.slot(HIGH_CHAIR_HOST_VTABLE, 0x18), 0x62d004)
        self.same([(0x62d01b, "call", "dword ptr [edx + 0x1c]"), (0x62d025, "je", "0x62d0df"),
                   (0x62d031, "add", "eax, 0xa50"), (0x62d06a, "mov", "dword ptr [eax + 0xc], ecx"),
                   (0x62d0a1, "mov", "edx, dword ptr [ecx + 0xa5c]"), (0x62d0ad, "mov", "dword ptr [eax + 0x39c8], 4"),
                   (0x62d0cc, "sub", "eax, 0x3b50"), (0x62d0d4, "mov", "dword ptr [ecx + 0x39cc], eax"),
                   (0x62d0da, "jmp", "0x62d692")])
        # XSprite::DrawStacked calls Draw, slot +0x84. BabySprite::Draw calls ScriptSprite::Draw, which hands
        # DisplayBallzFrame the ball state at 0x387c of the sprite: the two fields are its 0x14c and 0x150.
        for table, draw in ((BABY_VTABLE, 0x5887a0), (HIGH_CHAIR_VTABLE, 0x62e41d)):
            self.assertEqual([self.slot(table, offset) for offset in (0x80, 0x84)], [0x4f406f, draw])
        self.same([(0x4f4099, "call", "dword ptr [edx + 0x84]"), (0x5887c8, "call", "0x4dc00b"),
                   (0x4dc023, "add", "edx, 0x387c"), (0x4dc035, "call", "0x48c419")])
        # DisplayBallzFrame takes each ball of the draw order in turn and goes to the next from four places before it
        # draws one: for a ball that is not active, an iris, an omitted ball, and a ball without a positive half-width
        # or of body area 14.
        self.same([(0x48d15d, "jge", "0x48de29"), (0x48d16f, "mov", "edx, dword ptr [ecx + eax*4 + 0xbac4]"),
                   (0x48d176, "mov", "dword ptr [ebp - 0xd64], edx"),
                   *((address, "jmp", "0x48d142") for address in (0x48d382, 0x48d442, 0x48d501, 0x48d55d)),
                   (0x48d33a, "mov", "edx, dword ptr [ecx + 0x150]"), (0x48d352, "jl", "0x48d387"),
                   (0x48d378, "cmp", "dword ptr [ecx + eax*4 + 0xbe0], 0"), (0x48d380, "jg", "0x48d387"),
                   (0x48d401, "cmp", "eax, dword ptr [edx + 0xac8]"), (0x48d415, "cmp", "edx, dword ptr [ecx + 0xacc]"),
                   (0x48d440, "je", "0x48d447"),
                   (0x48d45b, "mov", "cl, byte ptr [edx + eax + 0x42ac]"), (0x48d464, "je", "0x48d506"),
                   (0x48d512, "movsx", "edx, word ptr [ecx + eax*2 + 0x170]"), (0x48d527, "jle", "0x48d55d"),
                   (0x48d53b, "lea", "eax, [ecx + edx*4 + 0x74]"), (0x48d54d, "cmp", "dword ptr [ecx], 0xe"),
                   (0x48d55b, "je", "0x48d562")])
        # XSpeciesInfo::ParseBodyAreas gives a ball the row, from 1 to 20, of the section that lists it. Row 14 is
        # [Whisker Balls], which the master does not have.
        self.same([(0x4f0cf5, "cmp", "dword ptr [ebp - 4], 0x15"), (0x4f0cf9, "jge", "0x4f0d56"),
                   (0x4f0cfe, "cmp", "dword ptr [eax*8 + 0x6cc3f0], 0"),
                   (0x4f0d0b, "mov", "edx, dword ptr [ecx*8 + 0x6cc3f0]"),
                   (0x4f0d4e, "mov", "dword ptr [eax + edx*4 + 0x74], ecx")])
        self.assertEqual(self.literal(self.slot(0x6cc3f0, 14 * 8)), "[Whisker Balls]")
        # A drawn ball gets the lines before it, its paint balls, whiskers and faces, the sprite held at it, then the
        # state's sprite when the ball is the state's ball, and last the lines after it.
        self.same([(0x48d711, "call", "0x48bbe4"), (0x48da50, "call", "0x48b894"), (0x48daea, "call", "0x48beda"),
                   (0x48db58, "call", "0x48bdeb"), (0x48db60, "mov", "eax, dword ptr [edx + 0x108]"),
                   (0x48db87, "je", "0x48dbf4"), (0x48db9d, "mov", "edx, dword ptr [ecx + eax + 0xc]"),
                   (0x48dbae, "je", "0x48dbf4"), (0x48dbec, "call", "0x48c1db"),
                   (0x48dbf1, "mov", "dword ptr [ebp + 8], eax"),
                   (0x48dbf7, "cmp", "dword ptr [eax + 0x150], 0"), (0x48dbfe, "je", "0x48dc3a"),
                   (0x48dc03, "mov", "edx, dword ptr [ecx + 0x14c]"), (0x48dc09, "cmp", "edx, dword ptr [ebp - 0xd64]"),
                   (0x48dc0f, "jne", "0x48dc3a"), (0x48dc21, "mov", "eax, dword ptr [edx + 0x150]"),
                   (0x48dc32, "call", "0x48c1db"), (0x48dcc1, "call", "0x48bbe4")])
        # HandleOutlineDraw draws the state's sprite through slot +0x88, DrawExtraHackedStacked, and any other sprite
        # through DrawStacked. The chair's slot draws its tray, and the baby's and ToySprite's slots are empty.
        self.same([(0x48c2a1, "cmp", "ecx, dword ptr [eax + 0x150]"), (0x48c2a7, "jne", "0x48c2bd"),
                   (0x48c2b5, "call", "dword ptr [edx + 0x88]"), (0x48c2cd, "call", "dword ptr [eax + 0x80]"),
                   (0x48c3c3, "cmp", "ecx, dword ptr [eax + 0x150]"), (0x48c3c9, "jne", "0x48c3df"),
                   (0x48c3d7, "call", "dword ptr [edx + 0x88]"), (0x48c3ef, "call", "dword ptr [eax + 0x80]")])
        self.assertEqual([self.slot(table, 0x88) for table in (HIGH_CHAIR_VTABLE, BABY_VTABLE, 0x6e141c)],
                         [0x62e623, 0x40e570, 0x40e570])
        self.same([(0x40e574, "mov", "dword ptr [ebp - 4], ecx"), (0x40e577, "mov", "esp, ebp"),
                   (0x40e57a, "ret", "4")])
        # The chair's Draw: its own picture, each sprite of its Host that is a baby, its tray only when it drew no
        # baby, then each sprite of its Host that is no baby.
        self.same([(0x62e488, "call", "0x649942"), (0x62e4ba, "add", "ecx, 0x3b50"), (0x62e4c0, "call", "0x5e3a9f"),
                   (0x62e4d4, "mov", "byte ptr [ebp - 0x20], 0"), (0x62e50c, "call", "dword ptr [edx + 0x1c]"),
                   (0x62e516, "je", "0x62e53c"), (0x62e518, "push", "0"), (0x62e532, "call", "dword ptr [edx + 0x80]"),
                   (0x62e538, "mov", "byte ptr [ebp - 0x20], 1"), (0x62e548, "jne", "0x62e55c"),
                   (0x62e556, "call", "dword ptr [eax + 0x88]"), (0x62e590, "call", "dword ptr [edx + 0x1c]"),
                   (0x62e59a, "jne", "0x62e5bc"), (0x62e59c, "push", "0"),
                   (0x62e5b6, "call", "dword ptr [edx + 0x80]")])
        self.assertEqual([self.slot(table, 0x80) for table in (0x6e141c, 0x6ec2d4)], [0x4f406f, 0x4f406f])

    def test_leaving_the_high_chair_clears_the_sprite_the_baby_draws_within_its_balls(self):
        # Entering the held state, a baby in a container that is no character moves to the area. Its
        # IsSpriteInContainer1 is slot +0x460, and the chair's slot +0x18 answers false.
        self.assertEqual(self.slot(BABY_VTABLE, 0x460), 0x5d6528)
        self.assertEqual(self.slot(HIGH_CHAIR_VTABLE, 0x18), 0x419810)
        self.same([(0x539cbb, "mov", "eax, dword ptr [ebp + 0xc]"), (0x539cc5, "je", "0x53a5fe"),
                   (0x539f7b, "call", "dword ptr [edx + 0x460]"), (0x539f88, "je", "0x539f9a"),
                   (0x539f8a, "push", "-1"), (0x539f90, "mov", "ecx, 0x7c7410"), (0x539f95, "call", "0x5f3a73"),
                   (0x5d6542, "call", "0x649b88"), (0x5d6571, "mov", "ecx, dword ptr [eax + 0x43f0]"),
                   (0x5d660a, "call", "dword ptr [eax + 0x18]"), (0x5d6614, "je", "0x5d6636"),
                   (0x5d6636, "mov", "dword ptr [ebp - 0x28], 1")])
        # Oberon::MoveAlpoToHere removes the sprite from its Host, and Host::RemAlpo calls slot +0x30. The chair's
        # RemAlpoExtraCode clears the field of the baby it held, and BabySprite::ResetCharacter clears it too.
        self.assertEqual(self.slot(HIGH_CHAIR_HOST_VTABLE, 0x30), 0x62d736)
        self.assertEqual(self.slot(BABY_VTABLE, 0x3c8), 0x58e338)
        self.same([(0x5f3bdf, "mov", "ecx, dword ptr [eax + 0x43f0]"), (0x5f3c01, "call", "0x5e69ae"),
                   (0x5f3c1a, "call", "0x5e669c"), (0x5e6a71, "call", "dword ptr [edx + 0x30]"),
                   (0x62d76f, "mov", "edx, dword ptr [ecx + 0xa5c]"), (0x62d777, "cmp", "edx, dword ptr [ebp + 8]"),
                   (0x62d77a, "sete", "al"), (0x62d784, "je", "0x62d85a"),
                   (0x62d799, "mov", "dword ptr [eax + 0x39cc], 0"), (0x58e47a, "mov", "dword ptr [ecx + 0x39cc], 0")])

    def test_the_baby_is_drawn_in_outline_ports_that_the_tray_parts(self):
        # InitBabySprite sets the two outline bytes of the baby's ball state, 0x105 and 0x106 of the state.
        self.same([(0x5831d8, "mov", "byte ptr [eax + 0x3981], 1"), (0x5831e5, "mov", "byte ptr [ecx + 0x3982], 1")])
        # With either set, DisplayBallzFrame fills its two ports with index 0xfd, keeps the port it was given and
        # draws in the first. It starts each frame with the count of parts at 0.
        self.same([(0x48c55a, "mov", "dword ptr [eax + 0xd900], 0"), (0x48c9ac, "mov", "dl, byte ptr [ecx + 0x105]"),
                   (0x48c9b4, "jne", "0x48c9c9"), (0x48c9bb, "mov", "cl, byte ptr [eax + 0x106]"),
                   (0x48c9c3, "je", "0x48cf9e"), (0x48cf3a, "push", "0xfd"),
                   (0x48cf49, "mov", "ecx, dword ptr [ecx + 0xd904]"), (0x48cf5d, "call", "dword ptr [edx + 0x18]"),
                   (0x48cf60, "push", "0xfd"), (0x48cf6f, "mov", "ecx, dword ptr [ecx + 0xd908]"),
                   (0x48cf83, "call", "dword ptr [edx + 0x18]"), (0x48cf86, "mov", "eax, dword ptr [ebp + 8]"),
                   (0x48cf89, "mov", "dword ptr [ebp - 0x2ec], eax"),
                   (0x48cf95, "mov", "edx, dword ptr [ecx + 0xd904]"), (0x48cf9b, "mov", "dword ptr [ebp + 8], edx")])
        # For the tray it hands HandleOutlineDraw the port it kept and goes on in the port that returns.
        self.same([(0x48dc11, "mov", "eax, dword ptr [ebp - 0x2ec]"), (0x48dc32, "call", "0x48c1db"),
                   (0x48dc37, "mov", "dword ptr [ebp + 8], eax")])
        # HandleOutlineDraw with a sprite and an outline byte: the first part is copied from the first port with its
        # outline, the sprite is drawn in the given port, the count goes up and the second port returns.
        self.same([(0x48c282, "mov", "al, byte ptr [edx + 0x105]"), (0x48c28a, "jne", "0x48c2db"),
                   (0x48c291, "mov", "dl, byte ptr [ecx + 0x106]"), (0x48c299, "jne", "0x48c2db"),
                   (0x48c2de, "cmp", "dword ptr [ecx + 0xd900], 0"), (0x48c2e5, "jne", "0x48c323"),
                   (0x48c2ec, "mov", "al, byte ptr [edx + 0x106]"), (0x48c2f8, "mov", "dl, byte ptr [ecx + 0x105]"),
                   (0x48c2ff, "push", "0xfd"), (0x48c30c, "mov", "edx, dword ptr [ebp + 0x18]"),
                   (0x48c313, "mov", "ecx, dword ptr [eax + 0xd904]"), (0x48c319, "call", "0x478f62"),
                   (0x48c3cb, "mov", "edx, dword ptr [ebp + 0x18]"), (0x48c3d7, "call", "dword ptr [edx + 0x88]"),
                   (0x48c3fe, "add", "edx, 1"), (0x48c404, "mov", "dword ptr [eax + 0xd900], edx"),
                   (0x48c40d, "mov", "eax, dword ptr [ecx + 0xd908]")])
        # With both a held toy and a tray, the second sprite first copies port 2 onto port 1. It then copies
        # port 2 with port 1 as its mask and clears port 2 for the part in front of both sprites.
        self.same([(0x48c326, "cmp", "dword ptr [ecx + 0xd900], 1"), (0x48c32d, "jne", "0x48c3bd"),
                   (0x48c343, "mov", "edx, dword ptr [ecx + 0xd904]"), (0x48c34d, "mov", "ecx, dword ptr [eax + 0xd908]"),
                   (0x48c353, "call", "0x478cbd"), (0x48c384, "mov", "eax, dword ptr [edx + 0xd904]"),
                   (0x48c38b, "mov", "ecx, dword ptr [ebp + 0x18]"), (0x48c392, "mov", "ecx, dword ptr [edx + 0xd908]"),
                   (0x48c398, "call", "0x4794d4"), (0x48c39d, "push", "0xfd"),
                   (0x48c3a9, "mov", "ecx, dword ptr [ecx + 0xd908]"), (0x48c3ba, "call", "dword ptr [edx + 0x18]")])
        # After the last ball it is called without a sprite: a frame of one part is copied with its outline, and the
        # second port of a parted frame is copied with the first port as its mask.
        self.same([(0x48df55, "mov", "al, byte ptr [edx + 0x105]"), (0x48df64, "mov", "dl, byte ptr [ecx + 0x106]"),
                   (0x48df6c, "je", "0x48df8c"), (0x48df6e, "mov", "eax, dword ptr [ebp - 0x2ec]"),
                   (0x48df79, "push", "0"), (0x48df7b, "push", "0"), (0x48df87, "call", "0x48c1db"),
                   (0x48c1e2, "cmp", "dword ptr [ebp + 0xc], 0"), (0x48c1e6, "jne", "0x48c27d"),
                   (0x48c1ef, "cmp", "dword ptr [eax + 0xd900], 0"), (0x48c1f6, "jne", "0x48c231"),
                   (0x48c224, "mov", "ecx, dword ptr [edx + 0xd904]"), (0x48c22a, "call", "0x478f62"),
                   (0x48c25d, "mov", "edx, dword ptr [ecx + 0xd904]"), (0x48c264, "mov", "eax, dword ptr [ebp + 0x18]"),
                   (0x48c26b, "mov", "ecx, dword ptr [ecx + 0xd908]"), (0x48c271, "call", "0x4794d4")])
        # XCopyBitsWithOutline writes index 0xf4 over the first and the last pixel of each run of a row that is not
        # 0xfd for the first byte, then over those of each column's runs for the second.
        self.same([(0x479114, "cmp", "dword ptr [ebp + 0x18], 0"), (0x479118, "je", "0x47938c"),
                   (0x4791eb, "cmp", "ecx, 0xfd"), (0x4791f1, "jne", "0x47920d"), (0x4791fe, "jne", "0x479207"),
                   (0x479203, "mov", "byte ptr [eax - 1], 0xf4"), (0x479218, "je", "0x479222"),
                   (0x47921d, "mov", "byte ptr [edx], 0xf4"), (0x47922a, "mov", "byte ptr [eax], dl"),
                   (0x479249, "cmp", "dword ptr [ebp + 0x1c], 0"), (0x47924d, "je", "0x479387"),
                   (0x479332, "cmp", "edx, 0xfd"), (0x47934c, "sub", "edx, dword ptr [ecx + 0x1c]"),
                   (0x47934f, "mov", "byte ptr [edx], 0xf4"), (0x479367, "mov", "byte ptr [ecx], 0xf4")])
        # XCopyBitsWithOutlineAndMask reads the mask port's pixel beside each one. A run's first pixel takes the
        # outline only where the mask is 0xfd there, and its last only where the mask is 0xfd after the run.
        self.same([(0x479818, "cmp", "dword ptr [ebp + 0x20], 0"), (0x4798d3, "mov", "ecx, dword ptr [ebp + 0xc]"),
                   (0x4798df, "mov", "dword ptr [ebp - 0x20], edx"), (0x479940, "cmp", "edx, 0xfd"),
                   (0x479954, "mov", "ecx, dword ptr [ebp - 0x20]"), (0x47995b, "cmp", "edx, 0xfd"),
                   (0x479961, "jne", "0x47996a"), (0x479966, "mov", "byte ptr [eax - 1], 0xf4"),
                   (0x47997d, "mov", "edx, dword ptr [ebp - 0x20]"), (0x479984, "cmp", "eax, 0xfd"),
                   (0x479989, "jne", "0x479993"), (0x47998e, "mov", "byte ptr [ecx], 0xf4"),
                   (0x47999b, "mov", "byte ptr [edx], cl"), (0x4799d2, "cmp", "dword ptr [ebp + 0x24], 0")])

    def test_state_25_cue_six_plays_the_chair_tray_recordings(self):
        self.same([(0x5c628f, "call", "dword ptr [eax + 0x578]"), (0x5c62a3, "push", "6"),
                   (0x5c62a8, "call", "0x4d4774"), (0x5c62c0, "call", "dword ptr [edx + 0x354]")])
        self.assertEqual(self.slot(HIGH_CHAIR_VTABLE, 0x354), 0x62c28b)
        self.same([(0x62c297, "mov", "dword ptr [eax + 0x4558], 0"), (0x62c38a, "push", "5"),
                   (0x62c394, "call", "dword ptr [edx + 0x384]")])
        self.assertEqual(self.slot(HIGH_CHAIR_VTABLE, 0x384), 0x62c1bb)
        self.same([(0x62c1d6, "cmp", "dword ptr [ebp - 0x44], 5"), (0x62c1da, "je", "0x62c244"),
                   (0x62c24c, "call", RAND), (0x62c252, "sar", "eax, 2"), (0x62c256, "mov", "ecx, 6"),
                   (0x62c25b, "idiv", "ecx"), (0x62c25d, "add", "edx, 7")])

    def test_state_46_feeds_every_other_action_until_the_bottle_leaves_or_the_baby_is_full(self):
        self.same([(0x58adf2, "cmp", "eax, 0x24"), (0x58ae12, "push", "0"), (0x58ae14, "push", "3"),
                   (0x58ae1c, "call", "0x488b6d"), (0x58ae83, "mov", "dword ptr [ecx + 0x5420], 0x3e"),
                   (0x58ae9f, "call", "dword ptr [edx + 0x8e8]"), (0x58b2c1, "call", "dword ptr [eax + 0x40c]"),
                   (0x58b2ca, "cmp", "dword ptr [ebp - 0x10], 0x64"), (0x58b2ee, "call", "dword ptr [edx + 0x438]"),
                   (0x58b33f, "call", "dword ptr [eax + 0x5c]"), (0x58b353, "call", "dword ptr [eax + 0x578]"),
                   (0x58b390, "push", "0x10"), (0x58b3a8, "jle", "0x58b4e9"), (0x58b4f2, "and", "ecx, 0x80000001"),
                   (0x58b521, "call", "dword ptr [eax + 0x65c]"), (0x58b53b, "cmp", "eax, 0x5f"),
                   (0x58b54e, "call", "dword ptr [eax + 0x4fc]"), (0x58b556, "cmp", "eax, 0x1e"),
                   (0x58b5d2, "cmp", "dword ptr [eax + 0x7564], 0xa"), (0x58b5db, "push", "3"),
                   (0x58b5f1, "call", "dword ptr [edx + 0x5c]"), (0x58b60c, "cmp", "edx, 0x14"),
                   (0x58b632, "call", "dword ptr [edx + 0x114]"), (0x58b651, "call", "dword ptr [edx + 0x110]"),
                   (0x58b65a, "cmp", "dword ptr [eax + 0x5420], 0x28b"), (0x58b679, "cmp", "edx, 0x4b"),
                   (0x58b6b0, "cmp", "edx, 0x5f"), (0x58b6e4, "call", "dword ptr [edx + 0x8e8]"),
                   (0x58b6f6, "call", "dword ptr [edx + 0x578]")])
        # Leaving it: the want draw between fullness 10 and 30, the bottle's foley 5 and its ball 3 shown again.
        self.same([(0x58b0d6, "cmp", "dword ptr [ebp - 0x18], 0xa"), (0x58b0dc, "cmp", "dword ptr [ebp - 0x18], 0x1e"),
                   (0x58b1c3, "push", "-1"), (0x58b1c5, "push", "5"), (0x58b1d5, "call", "dword ptr [eax + 0x384]"),
                   (0x58b20c, "cmp", "eax, 0x24"), (0x58b232, "push", "1"), (0x58b234, "push", "3"),
                   (0x58b23c, "call", "0x488b6d")])
        for offset, target in ((0x114, 0x4dbd2a), (0x110, 0x4dbc50), (0x4fc, 0x5da839), (0x84c, 0x52dc30),
                               (0x438, 0x5d60c9), (0x578, 0x588a4d), (0x394, 0x4113d0)):
            self.assertEqual(self.slot(BABY_VTABLE, offset), target, hex(offset))
        # Trait 0 of a personality without goal attitudes is DataValue(50, 0): 50 plus a drift of 0.
        self.same([(0x5da87e, "call", "0x5b599b"), (0x5da88b, "mov", "ecx, dword ptr [ebp - 0x28]"),
                   (0x5da894, "add", "edx, dword ptr [ebp - 0x18]"), (0x5b59cf, "je", "0x5b59e4"),
                   (0x5b59e4, "push", "0"), (0x5b59e6, "push", "0x32"), (0x5b59eb, "call", "0x5e1fd1"),
                   (0x5e1844, "mov", "dword ptr [edx + 4], eax"), (0x5e1ff1, "mov", "dword ptr [edx + 0x14], 0")])

    def test_both_fullness_checks_use_the_first_saved_goal_attitude_and_its_drift(self):
        # States 46 and 23 ask GetTraitValue2 about the baby itself, index 0.
        self.assertEqual(self.slot(BABY_VTABLE, 0x4fc), 0x5da839)
        self.same([(0x58b53e, "jle", "0x58b59a"), (0x58b540, "push", "0"),
                   (0x58b54e, "call", "dword ptr [eax + 0x4fc]"), (0x58b556, "cmp", "eax, 0x1e"),
                   (0x58b560, "add", "ecx, 0x14"), (0x59f61a, "je", "0x59f688"), (0x59f61c, "push", "0"),
                   (0x59f62a, "call", "dword ptr [eax + 0x4fc]"), (0x59f632, "cmp", "eax, 0x1e"),
                   (0x59f63c, "add", "ecx, 0x19")])
        # GetBehavioralAttitude indexes the descriptor the baby streams second. The in-memory stride is 32.
        self.same([(0x5da87e, "call", "0x5b599b"), (0x5b59c3, "call", "0x5b4df3"),
                   (0x5b4e96, "mov", "eax, dword ptr [edx + 0x7560]"), (0x5b4ea2, "mov", "edx, dword ptr [ecx + 0x953bc]"),
                   (0x5b59d4, "shl", "eax, 5"), (0x60194c, "mov", "ecx, dword ptr [ecx + 0x953bc]"),
                   (0x601952, "call", "0x5ba097"), (0x5ba29f, "call", "0x5e1f94"),
                   (0x5ba2cc, "call", "0x5e238b"), (0x5ba2d8, "shl", "eax, 5"), (0x5ba2e3, "call", "0x5e228a")])
        # DataValue::StreamIn reads 8+1+4+1+1 bytes for the allele, then two integers. The base, fixed flag,
        # drift and rate start at file offsets 0, 8, 15 and 19 respectively. There is no saved deadline.
        self.same([(0x5e2399, "call", "0x5e1f22"), (0x5e1f29, "push", "8"), (0x5e1f2e, "add", "eax, 4"),
                   (0x5e1f3b, "push", "1"), (0x5e1f40, "add", "ecx, 0x12"), (0x5e1f4d, "push", "4"),
                   (0x5e1f5f, "push", "1"), (0x5e1f71, "push", "1"), (0x5e23a3, "add", "ecx, 0x14"),
                   (0x5e23b5, "add", "edx, 0x18"), (0x5e1fba, "mov", "dword ptr [edx + 0x1c], 0")])
        # Assignment updates the source. GetTraitValue2 also updates its freshly constructed copy.
        self.same([(0x5da85a, "call", "0x5e1f94"), (0x5b5a1b, "call", "0x5e228a"), (0x5e2294, "call", "0x5e20c6"),
                   (0x5e22ab, "mov", "eax, dword ptr [edx + 0x14]"), (0x5e22b7, "mov", "eax, dword ptr [edx + 0x18]"),
                   (0x5da886, "call", "0x5e20c6"), (0x5da88b, "mov", "ecx, dword ptr [ebp - 0x28]"),
                   (0x5da894, "add", "edx, dword ptr [ebp - 0x18]")])
        self.same([(0x5e20d2, "mov", "cl, byte ptr [eax + 0x12]"), (0x5e20e3, "jne", "0x5e21a6"),
                   (0x5e20ec, "cmp", "dword ptr [eax + 0x14], 0"), (0x5e20f0, "je", "0x5e21a6"),
                   (0x5e20f6, "call", "dword ptr [0x6c8710]"), (0x5e20fe, "mov", "ecx, 0x11"), (0x5e2103, "div", "ecx"),
                   (0x5e2111, "jae", "0x5e21a6"), (0x5e211d, "sub", "eax, dword ptr [ecx + 0x1c]"),
                   (0x5e2126, "imul", "ecx, ecx, 0x3c"), (0x5e212b, "div", "ecx"),
                   (0x5e2156, "sub", "ecx, dword ptr [ebp - 8]"), (0x5e2189, "add", "edx, dword ptr [ebp - 8]"),
                   (0x5e2198, "imul", "edx, edx, 0x3c"), (0x5e219e, "add", "eax, edx"),
                   (0x5e21a3, "mov", "dword ptr [ecx + 0x1c], eax")])

    def test_saving_updates_each_live_attitude_and_writes_the_adjustment_and_rate(self):
        self.same([(0x60192e, "mov", "ecx, dword ptr [ecx + 0x953b8]"), (0x601934, "call", "0x5ba097"),
                   (0x60194c, "mov", "ecx, dword ptr [ecx + 0x953bc]"), (0x601952, "call", "0x5ba097"),
                   (0x5ba0df, "shl", "ecx, 5"), (0x5ba0e5, "mov", "eax, dword ptr [edx + 4]"),
                   (0x5ba0e8, "add", "eax, ecx"), (0x5ba0ea, "mov", "dword ptr [ebp - 0x14], eax"),
                   (0x5ba0f2, "mov", "ecx, dword ptr [ebp - 0x14]"), (0x5ba0f5, "call", "dword ptr [edx + 8]"),
                   (0x5e1fc4, "mov", "dword ptr [eax], 0x6d07b8"), (0x5e2350, "call", "0x5e20c6"),
                   (0x5e235c, "call", "0x5e1ebb"), (0x5e2366, "add", "ecx, 0x14"),
                   (0x5e236d, "call", "dword ptr [0x6c8308]"), (0x5e2378, "add", "edx, 0x18"),
                   (0x5e237f, "call", "dword ptr [0x6c8308]")])
        self.assertEqual(self.slot(0x6d07b8, 8), 0x5e2346)

    def test_the_hand_carries_the_bottle_at_ball_0_and_the_suckle_tests_measure_to_ball_123(self):
        # GetHandDistFromChrzMouth measures from the hand, GetToyDistFromChrzMouth from the toy's ball at 0x4528
        # (3 for the Milk Bottle), each to the character's ball for the toy's snap ball.
        self.same([(0x67c625, "mov", "edx, dword ptr [ecx + eax + 0x614]"), (0x67c64d, "call", "dword ptr [edx + 0x41c]"),
                   (0x67c65c, "call", "dword ptr [edx + 0x154]"), (0x67c553, "mov", "eax, dword ptr [edx + 0x4528]"),
                   (0x67c58f, "call", "dword ptr [edx + 0x41c]"), (0x67c59e, "call", "dword ptr [edx + 0x154]"),
                   (0x69ff85, "mov", "dword ptr [edx + 0x4528], 3")])
        # GetSnapToUBall: 19 when slot +0x350 answers true or the toy type is 50 or 35, otherwise 3.
        self.same([(0x67d1ef, "call", "dword ptr [edx + 0x350]"), (0x67d20e, "cmp", "eax, 0x32"),
                   (0x67d223, "cmp", "eax, 0x23"), (0x67d24a, "and", "eax, 0x10"), (0x67d24d, "add", "eax, 3"),
                   (0x58b9d4, "mov", "ecx, dword ptr [eax*4 + 0x794694]")])
        self.assertEqual(struct.unpack("<i", self.read(0x794694 + 4 * 19, 4))[0], 123)
        # Every sprite holds its hold point on the hand; the Milk Bottle's is ball 0 while the shift ball is -1, and
        # its grabbed and resting Z turns are both 64.
        self.same([(0x63f4c8, "mov", "byte ptr [ecx + 0x4438], 1"), (0x6412c4, "mov", "cl, byte ptr [eax + 0x4438]"),
                   (0x64130f, "call", "dword ptr [edx + 0x4c]"), (0x4cf5ca, "mov", "dword ptr [ecx + 0x3a00], 0xffffffff"),
                   (0x6a000d, "cmp", "dword ptr [eax + 0x3a00], -1"), (0x6a0040, "push", "0"),
                   (0x6a005e, "call", "0x4857c4"), (0x649e77, "mov", "eax, 0x40"),
                   (0x649e8f, "call", "dword ptr [edx + 0x430]")])

    def test_state_46_anchors_bottle_ball_three_to_the_mouth_until_exit(self):
        # BabyStateSuckleSprite sets the bottle's holder to the baby on entry and clears it on exit.
        self.same([(0x58ad96, "mov", "eax, dword ptr [edx + 0x537c]"),
                   (0x58ada5, "mov", "dword ptr [ecx + 0x4564], edx"), (0x58adba, "mov", "dword ptr [edx + 0x4568], 3"),
                   (0x58b022, "mov", "eax, dword ptr [edx + 0x537c]"),
                   (0x58b034, "mov", "dword ptr [ecx + 0x4564], 0"), (0x58b053, "mov", "dword ptr [ecx + 0x4568], 0")])
        # Sprite_Milk sets ball 3 first and enables AlignToPoints. RunUpdateTugging uses the baby's snap
        # ball and the hand. RunClicksDropped also clears the holder if the hand lets go first.
        self.same([(0x69ff85, "mov", "dword ptr [edx + 0x4528], 3"), (0x69ff92, "mov", "dword ptr [eax + 0x452c], 1"),
                   (0x69ff9f, "mov", "byte ptr [ecx + 0x4534], 1"), (0x649e4a, "call", "0x67abfb"),
                   (0x649e61, "call", "dword ptr [edx + 0x3f0]"), (0x67b088, "mov", "ecx, dword ptr [eax + 0x4564]"),
                   (0x67b130, "mov", "dl, byte ptr [ecx + 0x4534]"), (0x67b170, "call", "dword ptr [eax + 0x41c]"),
                   (0x67b1a2, "call", "0x4857c4"), (0x67b1b6, "lea", "edx, [ecx + eax + 0x614]"),
                   (0x67b1d0, "call", "dword ptr [edx + 0x414]"), (0x67aff8, "mov", "dword ptr [eax + 0x4564], 0")])

    def test_the_milk_bottle_aims_the_auxiliary_turns_and_sets_the_angle_from_the_hand(self):
        # The constructor's PreTilt, PreRotation and PreRoll. The default alignment stores the angle
        # directly at +0x48, with the auxiliary turns on fudgers 48, 49 and 50.
        self.same([(0x69ffa9, "mov", "dword ptr [edx + 0x453c], 0xc"),
                   (0x69ffb6, "mov", "dword ptr [eax + 0x4548], 0"),
                   (0x69ffc3, "mov", "dword ptr [ecx + 0x4554], 0x40"),
                   (0x67b21b, "call", "dword ptr [edx + 0x3f8]"), (0x67b2ea, "call", "dword ptr [eax + 0x414]"),
                   (0x67b2fe, "call", "dword ptr [edx + 0x400]"), (0x67ca28, "call", "dword ptr [edx + 0x418]"),
                   (0x67d16e, "mov", "ecx, 0x30"), (0x67d183, "call", "0x4ae505"),
                   (0x67d18c, "mov", "ecx, 0x31"), (0x67d1a1, "call", "0x4ae505"),
                   (0x67d1aa, "mov", "ecx, 0x32"), (0x67d1bf, "call", "0x4ae505"),
                   (0x67d1d2, "mov", "edx, dword ptr [ebp + 8]"), (0x67d1d5, "mov", "dword ptr [ecx + 0x48], edx"),
                   (0x4e5f07, "mov", "dword ptr [eax + 0xc8], ecx"), (0x4e5fad, "mov", "dword ptr [ecx + 0xd0], edx"),
                   (0x4e6054, "mov", "dword ptr [edx + 0xcc], eax"),
                   (0x4885ce, "call", "0x486c26"), (0x48860d, "call", "0x486c26")])

    def test_spoon_foley_uses_metal_or_the_default_food_sound(self):
        # SetFood writes adjective 7 from the food and ClearFood puts back 13.
        self.same([(0x63e20b, "push", "0xd"), (0x63e20d, "push", "7"), (0x63e217, "call", "dword ptr [eax + 0x23c]"),
                   (0x63e22f, "push", "7"), (0x63e239, "call", "dword ptr [edx + 0x23c]"),
                   (0x6437ef, "push", "7"), (0x643817, "sub", "ecx, 8"), (0x643827, "ja", "0x643d01")])
        self.assertEqual(self.slot(0x643f16, self.read(0x643f2a + 13 - 8, 1)[0] * 4), 0x643bcd)
        self.assertEqual([self.slot(0x643f76, kind * 4) for kind in (0, 1, 4)], [0x643bf0, 0x643c27, 0x643cca])
        self.assertEqual([self.slot(0x643f8a, self.read(0x643fb6 + kind, 1)[0] * 4) for kind in (0, 1, 4)],
                         [0x643d2c, 0x643d67, 0x643e18])
        self.same([(0x643c06, "mov", "ecx, 3"), (0x643c0d, "add", "edx, 0x27"),
                   (0x643c3d, "mov", "ecx, 3"), (0x643c44, "add", "edx, 0x17"),
                   (0x643ce0, "mov", "ecx, 3"), (0x643ce7, "add", "edx, 0x17"),
                   (0x643d41, "and", "eax, 0x80000001"), (0x643d4d, "add", "eax, 0x1a"),
                   (0x643d7c, "and", "eax, 0x80000001"), (0x643d88, "add", "eax, 0x1a"),
                   (0x643e2d, "and", "eax, 0x80000001"), (0x643e39, "add", "eax, 0x1a")])


@unittest.skipUnless(GAME_DIR, "Set BABYZ_GAME_DIR to rebuilt Babyz files or an installation.")
class RebuiltKitchenFoodTests(unittest.TestCase):
    def test_saved_foods_match_their_stock_types_flavors_and_edibility(self):
        # The first visit puts one bottle on the floor. Every occupied refrigerator slot also has a Limbo record.
        foods = {"Milk Bottle": (36, 5, 1), "Veggies Food Bowl": (8, 2, 75),
                 "Banana Food Jar": (8, 0, 80), "Carrot Food Jar": (8, 0, 85)}
        with TemporaryDirectory() as folder:
            keys = write_room_keys(Path(folder))
            for host in ("Host Kitchen's AlpoInfo", "C Kitchen_Fridge_Cabinet.flm's Sprites", "Host Limbo's AlpoInfo"):
                data = (keys / f"{host}.lkv").read_bytes()
                placements = saved_toy_placements(data, foods)
                self.assertEqual(set(placements), {"Milk Bottle"} if host == "Host Kitchen's AlpoInfo" else set(foods))
                for toy, copies in placements.items():
                    record, = copies
                    values = struct.unpack_from("<39i", data, record.record * 736 + 0x220)
                    self.assertEqual((values[2], values[7], values[12]), foods[toy], (host, toy))
                    if toy == "Milk Bottle":
                        self.assertEqual(values[16], -1)  # Medicine

        # InitToyExtraCode pushes the value and adjective number before calling SetAdjValue (slot +0x23c).
        for toy, (kind, flavor, edible) in foods.items():
            module = PeFile(Path(GAME_DIR) / "Resource/Toyz" / f"{toy}.toy")

            def check(rva, code):
                expected = bytes.fromhex(code)
                start = module.rva_offset(rva, len(expected))
                self.assertEqual(module.data[start:start + len(expected)], expected, (toy, hex(rva)))

            if toy == "Milk Bottle":
                check(0x1147, f"6a{kind:02x}6a028bceff923c020000")
                check(0x1163, f"6a{flavor:02x}6a078bceff923c020000")
                check(0x11db, f"6a{edible:02x}6a0c8bceff923c020000")
            else:
                offset = 1 if "Jar" in toy else 0
                check(0x1143 + offset, f"6a{kind:02x}6a02ff903c020000")
                check(0x115d + offset, f"6a{flavor:02x}6a078bcbff903c020000")
                self.assertIn(edible, range(75, 86))

    def test_food_fight_jars_and_bowls_keep_edible_after_the_last_serving(self):
        for toy in FOODS:
            with self.subTest(toy=toy):
                module = PeFile(Path(GAME_DIR) / "Resource/Toyz" / f"{toy}.toy")

                def read(rva, size):
                    start = module.rva_offset(rva, size)
                    return module.data[start:start + size]

                # Edible is 75 + (rand() >> 2) % 11. The last serving calls the base handler.
                setter = bytes.fromhex("8b3bffd6c1f80299b90b000000f7f98bcb83c24b526a0cff973c020000")
                self.assertEqual(read(0x11d3 + int("Jar" in toy), len(setter)), setter)
                self.assertEqual(read(0x35c0 + 0x40c, 4), struct.pack("<I", 0x10001ad4))
                self.assertEqual(read(0x1ad4, 6), bytes.fromhex("ff2578300010"))
                name = b"?on_last_blob_taken@Sprite_Food_Container@@"
                self.assertEqual(read(int.from_bytes(read(0x3078, 4), "little") + 2, len(name)), name)


@unittest.skipUnless(GAME_DIR, "Set BABYZ_GAME_DIR to rebuilt Babyz files or an installation.")
class RebuiltFeedingTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.game = Path(GAME_DIR)
        cls.library = PeFile(cls.game / "Resource/BabyzRez.dll")
        table = command_table(script_source(cls.game))
        cls.master = ScpFile(cls.library.get("SCP", "BABY"), table)
        cls.children = {name: ScpFile(cls.library.get("SCP", name), table) for name in ("CU", "CR", "SH")}

    def test_the_portions_share_one_food_blob_model_with_their_own_colors(self):
        _, _, _, colors = indexed_bitmap(PeFile(self.game / KITCHEN_MODULE).get("BMP", "KITCHEN"))
        html = portion_views(self.game, colors, 400, 300, {"banana-food-jar": 160})
        page = ET.fromstring(f"<g>{html}</g>")
        model = json.loads(page.find("script[@id='food-blob-live']").text)
        self.assertEqual(model["scales"], {"points": 55, "balls": 80})
        self.assertEqual([i for i, ball in enumerate(model["balls"]) if ball["shown"]], [0, 5, 6, 7, 8, 9, 10])
        self.assertEqual([ball["diameter"] for ball in model["balls"][5:]], [40] * 6)
        self.assertEqual([ball["texture"] for ball in model["balls"]], [None] * 11)
        self.assertEqual({item.get("data-food-portion"): item.find("svg/g").get("data-food-color")
                          for item in page.findall("template")}, {"banana-food-jar": "160", "treat": "184"})
        for portion in page.findall("template/svg/g"):
            left, top, right, bottom = map(int, portion.get("data-draw-rect").split(","))
            hit = portion.find("rect[@data-serving-hit]")
            self.assertEqual([int(hit.get(key)) for key in ("x", "y", "width", "height")],
                             [left, top, right - left, bottom - top])
            self.assertEqual((hit.get("fill"), hit.get("pointer-events")), ("none", "none"))

    def test_the_chair_refusal_scripts_choose_the_face_gestures(self):
        master = self.master
        for name, child in self.children.items():
            sources = [("BABY", master), (name, child)]
            scripts = metascripts(sources, (463, 12, 348))
            self.assertEqual([[op[1] for op in script if op[0] == "playAction2"] for script in scripts["463"]],
                             [[444], [12, 444, 348], [12, 433, 348, 433]])
            gestures = chair_frames(sources, master, REFUSAL_GROUPS, cues=(24,))
            self.assertEqual([(start, end, frames[0][0], frames[-1][0], frames[0][1])
                              for _, start, end, frames in gestures],
                             [(42, 42, 2639, 2662, 1 << 24)] * 2 + [(42, 42, 2663, 2678, 1 << 24)] * 2 +
                             [(42, 42, 2679, 2702, 0)])

    def test_prepared_spit_and_mouth_pickup_actions(self):
        master = self.master
        for child, script in self.children.items():
            with self.subTest(child=child):
                sources = [("BABY", master), (child, script)]
                candidate = {"scripts": {"actions": {}, "variants": {}}, "vocalActions": {},
                             "chairScripts": {"actions": {}, "variants": {}}, "chairVocal": {}}
                groups = food_reaction_groups(sources, candidate, chair=True) + food_reaction_groups(sources, candidate)
                self.assertEqual([(name, start, end, frames[0][0], frames[-1][0])
                                  for name, start, end, frames in groups], [
                    ("chair-445-", 42, 42, 2719, 2759), ("chair-677-", 42, 44, 2989, 2967),
                    ("floor-349-", 3, 3, 5434, 5474), ("floor-393-", 2, 11, 4317, 4301)])
                self.assertEqual([(frame, mask) for *_, frames in groups for frame, mask, *_ in frames if mask], [
                    (2739, 1), (2743, 8), (2977, 8), (5454, 1), (5458, 8), (4306, 4)])
                self.assertEqual(candidate["frameEvents"], {
                    "445-0": [(8, "action", 110, 1)], "349-0": [(8, "action", 110, 1)],
                    "677-0": [(10, "sound", (2420, 2421, 2422, 2423))],
                    "393-0": [(9, "sound", (2420, 2421, 2422, 2423))]})
                for key, meta, number in (("chairScripts", "465", 445), ("scripts", "352", 349)):
                    self.assertEqual(candidate[key]["actions"][meta],
                                     [[["playAction2", action, 1] for action in (12, number, 348)]])
                voices = candidate["chairVocal"]
                self.assertEqual(voices, candidate["vocalActions"])
                self.assertEqual([slots for _, events in voices["110"] for _, slots in events],
                                 [(slot,) for slot in range(335, 341)])
                self.assertEqual(voices["351"], [(7, ((1, (20, 21, 22, 23)),)), (7, ((1, (24, 25, 26)),))])
                poses = layered_poses(sources, voices)
                self.assertEqual(poses["110"][0][0], 4927 if child == "SH" else 4914)
                self.assertEqual(poses["351"], [(4698, (4698, 4702, 4703, 4704, 4705, 4706, 4707))] * 2)

    def test_hand_feeding_vocal_actions_select_the_childs_recordings(self):
        module = self.library
        master = self.master
        for name, child in self.children.items():
            listing = next(r for r in module.resources if (r.kind, r.name) == ("TXT", name + "SND"))
            paths = sound_paths(module, listing)[1]
            groups = {22: {"curious"}, 24: {"giggle"}, 25: {"idle"}, 108: {"disgust"}, 109: {"grunt"},
                      112: {"whimper", "whine"} if name == "SH" else {"whimper"}, 118: {"annoyed"}}
            vocal = vocal_actions([("BABY", master), (name, child)], groups)
            for action, terms in groups.items():
                slots = {slot for _, sounds in vocal[str(action)] for _, choices in sounds for slot in choices}
                self.assertEqual({paths[slot].split("_")[-1].rstrip().split(".")[0].rstrip("0123456789")
                                  for slot in slots}, terms, (name, action))

    def test_the_bite_scripts_signal_chewing_on_the_floor_and_in_the_chair(self):
        master = self.master
        for action, start, end, first, last, bite in ((376, 11, 2, 4301, 4317, 4307), (451, 44, 42, 2967, 2989, 2978)):
            self.assertEqual(len(master.actions[action].scripts), 2)
            rows = [("bite", action, start, end, variant) for variant in (0, 1)]
            groups = chair_frames([("BABY", master)], master, rows, cues=(3,), targets=True)
            self.assertEqual([[(frame, mask) for frame, mask, *_ in frames] for *_, frames in groups],
                             [[(i, 1 << 3 if i == bite else 0) for i in range(first, last + 1)]] * 2)
        self.assertEqual(vocal_actions([("BABY", master)], (344,)), {"344": [(0, ((0, (2420, 2421, 2422, 2423)),))]})

    def test_prepared_self_feeding_groups_keep_the_bite_and_eyelid_targets(self):
        master = self.master
        # The only transition into state 11 comes from 9. The chair reaches state 44 through a reach action.
        self.assertEqual([transition_action(master, start, end) for start, end in ((9, 11), (11, 9), (44, 42), (42, 44))],
                         [39, 42, 455, None])
        for child, script in self.children.items():
            sources = [("BABY", master), (child, script)]
            for chair, action, prefix, bite, shut, open_at, expected in (
                (False, 376, "eat-held-", 4307, 3, 9, [("eat-held-9-11-", 9, 11, 3945, 3957),
                                                      ("eat-held-11-9-", 11, 9, 4284, 4300),
                                                      ("eat-held-", 11, 2, 4301, 4317)]),
                (True, 451, "chair-eat-held-", 2978, 7, 20, [("chair-eat-held-44-42-", 44, 42, 2956, 2966),
                                                              ("chair-eat-held-", 44, 42, 2967, 2989)]),
            ):
                with self.subTest(child=child, action=action):
                    groups, variants, events = eat_held_groups(sources, master, chair=chair)
                    self.assertEqual([(name, start, end, frames[0][0], frames[-1][0])
                                      for name, start, end, frames in groups], expected)
                    self.assertEqual([(i, mask) for *_, frames in groups for i, mask, *_ in frames if mask],
                                     [(bite, 1 << 3)])
                    self.assertEqual(variants, {str(action): [prefix, prefix]})
                    self.assertEqual(events, {f"{action}-1": [(shut, "aim", 16, 100), (shut, "aim", 15, 100),
                                                               (open_at, "aim", 16, 32), (open_at, "aim", 15, 32)]})

    def test_prepared_chair_reach_for_a_toy_in_the_hand(self):
        master = self.master
        self.assertEqual((transition_action(master, 42, 46), transition_action(master, 46, 42)), (459, 461))
        for child, script in self.children.items():
            with self.subTest(child=child):
                sources = [("BABY", master), (child, script)]
                groups, variants = table_groups(sources, master, {}, CHAIR_HANDOFF_GROUPS, cues=(2, 24))
                self.assertEqual(variants, {"460": ["chair-460-"], "462": ["chair-462-"]})
                self.assertEqual([(name, start, end, frames[0][0], frames[-1][0]) for name, start, end, frames in groups],
                                 [("chair-42-46-", 42, 46, 2871, 2883), ("chair-460-", 46, 46, 3153, 3170),
                                  ("chair-46-42-", 46, 42, 3123, 3135), ("chair-462-", 46, 44, 3136, 3152)])
                self.assertEqual([(frame, mask) for *_, frames in groups for frame, mask, *_ in frames if mask],
                                 [(2874, 1 << 24), (3140, 1 << 2)])

    def test_prepared_chair_tray_reaches_holds_throws_and_taps(self):
        master = self.master
        self.assertEqual((transition_action(master, 44, 45), transition_action(master, 45, 44)), (456, 458))
        for child, script in self.children.items():
            with self.subTest(child=child):
                sources = [("BABY", master), (child, script)]
                groups, variants, events = chair_tray_groups(sources, master)
                self.assertEqual([(name, start, end, frames[0][0], frames[-1][0])
                                  for name, start, end, frames in groups], [
                    ("chair-44-45-", 44, 45, 3065, 3070), ("chair-45-44-", 45, 44, 3099, 3106),
                    ("chair-446-", 42, 44, 2766, 2781), ("chair-447-", 42, 44, 2835, 2853),
                    ("chair-448-", 42, 44, 2855, 2870), ("chair-449-", 44, 44, 3107, 3122),
                    ("chair-450-", 44, 42, 2990, 3005), ("chair-452-", 44, 42, 3025, 3042),
                    ("chair-453-", 44, 42, 3043, 3064), ("chair-454-", 44, 42, 3006, 3024),
                    ("chair-457-0-", 45, 45, 3071, 3084), ("chair-457-1-", 45, 45, 3085, 3098),
                    ("chair-506-", 42, 44, 2782, 2800), ("chair-507-", 42, 44, 2801, 2816),
                    ("chair-508-", 42, 44, 2817, 2834)])
                self.assertEqual([(frame, mask) for *_, frames in groups for frame, mask, *_ in frames if mask], [
                    (3065, 1 << 24), (3099, 1 << 24),
                    (2773, 4), (2775, 1), (2776, 8), (2842, 4), (2845, 1), (2846, 8),
                    (2863, 4), (2865, 1), (2866, 8), (2999, 8), (3033, 8), (3051, 8), (3014, 8),
                    (3071, 1 << 24), (3079, 1 << 6), (3085, 1 << 24), (3091, 1 << 6),
                    (2790, 4), (2793, 1), (2794, 8), (2809, 4), (2811, 1), (2812, 8),
                    (2825, 4), (2828, 1), (2829, 8)])
                self.assertEqual(variants, {
                    **{str(i): [f"chair-{i}-"] for i in (446, 447, 448, 449, 450, 452, 453, 454, 506, 507, 508)},
                    "457": ["chair-457-0-", "chair-457-1-", "chair-457-1-"]})
                self.assertEqual(events, {f"{action}-0": [(at, "action", 109, ("rand2", 0, 1))]
                                          for action, at in ((452, 4), (453, 6), (454, 5))})

    def test_play_toy_modules_set_the_high_chair_flag_but_the_big_teddy_clears_it(self):
        for name, load, store in [("Train", 0x114c, 0x11c8), ("Plane", 0x114c, 0x11c8), ("Firetruck", 0x114c, 0x11c8),
                                  ("Medicine Bottle", 0x114c, 0x11c8), ("Bubble Machine", 0x114c, 0x11c8),
                                  ("Drum", 0x114d, 0x11d1), ("Block Bucket", 0x114d, 0x11db),
                                  ("Intercom", 0x114d, 0x11c9), ("Thermometer", 0x114d, 0x11db)]:
            module = PeFile(self.game / f"Resource/Toyz/{name}.toy")
            with self.subTest(toy=name):
                # Load one into EBX and store BL at this+0x3dcc.
                self.assertEqual(at_rva(module, load, 5), bytes.fromhex("bb01000000"))
                self.assertEqual(at_rva(module, store, 6), bytes.fromhex("889ecc3d0000"))
        for name, store, value in [("Floor Piano", 0x11ee, 1), ("Red Toy Car", 0x1206, 1),
                                   ("Block", 0x11ef, 1), ("Big Teddy Bear", 0x1245, 0)]:
            module = PeFile(self.game / f"Resource/Toyz/{name}.toy")
            with self.subTest(toy=name):
                self.assertEqual(at_rva(module, store, 7), bytes.fromhex("c686cc3d0000") + bytes([value]))

    def test_kitchen_treats_sponge_and_rag_set_the_tray_flag(self):
        for name, offsets in [("Cracker Box", (0x120b, 0x15db, 0x19ab, 0x1d7b)), ("Cookie Jar", (0x120b,)),
                              ("Sponge", (0x16dc, 0x16e9)), ("Rag", (0x17bc, 0x17c9))]:
            module = PeFile(self.game / f"Resource/Toyz/{name}.toy")
            with self.subTest(toy=name):
                if name in ("Sponge", "Rag"):
                    # Load one into AL, then store it at this+0x3dcc.
                    first, second = offsets
                    at = module.rva_offset(first, 2)
                    self.assertEqual(module.data[at:at + 2], bytes.fromhex("b001"))
                    at = module.rva_offset(second, 6)
                    self.assertEqual(module.data[at:at + 6], bytes.fromhex("8886cc3d0000"))
                else:
                    for rva in offsets:
                        # Each treat sets +0x3dcc directly. The remainder on division by six plus
                        # five gives a size from 5 to 10 in adjective 8, below the tray reach limit.
                        at = module.rva_offset(rva, 7)
                        self.assertEqual(module.data[at:at + 7], bytes.fromhex("c685cc3d000001"))
                        start = module.rva_offset(rva + 0x38, 15)
                        self.assertEqual(module.data[start:start + 15], bytes.fromhex("b906000000f7f98bcd83c205526a08"))

    def test_both_chairs_have_pickup_and_drop_poses_and_sounds(self):
        for name, expected in (
                ("HIGHCHAIR_X1", [(188, 304, 353, 579), (187, 295, 353, 570), (188, 295, 353, 571)]),
                ("HIGHCHAIR_X1_REV", [(256, 304, 422, 579), (256, 295, 422, 570), (256, 295, 421, 571)])):
            poses = {frame["name"]: frame for frame in toy_filmstrip(self.game, "High Chair", name)}
            self.assertEqual([tuple(poses[group][k] for k in ("left", "top", "right", "bottom"))
                              for group in ("RestingA", "GrabbedA", "DroppedA")], expected)
        chair = PeFile(self.game / "Resource/Toyz/High Chair.toy")
        listing = next(r for r in chair.resources if (r.kind, r.name) == ("TXT", "SOUNDS_HIGHCHAIR_X1"))
        self.assertEqual(sound_paths(chair, listing)[1][:7],
                         [f"highchair{sound}0{n}.wav" for sound, count in (("drop", 3), ("pickup", 4))
                          for n in range(1, count + 1)])

    def test_a_high_chair_tap_uses_twelve_frames_and_six_recordings(self):
        frames = toy_filmstrip(self.game, "High Chair", "HIGHCHAIR_TRAY_X1")[:12]
        self.assertEqual([frame["name"] for frame in frames], ["Banging", *([""] * 10), "RestingA"])
        self.assertEqual({(frame["right"], frame["bottom"]) for frame in frames}, {(346, 349)})
        self.assertEqual([frame["height"] for frame in frames], [65, 66, 69, 70, 69, 67, 64, 64, 66, 66, 65, 65])
        chair = PeFile(self.game / "Resource/Toyz/High Chair.toy")
        listing = next(r for r in chair.resources if (r.kind, r.name) == ("TXT", "SOUNDS_HIGHCHAIR_X1"))
        self.assertEqual(sound_paths(chair, listing)[1][7:13], [f"highchairtray0{n}.wav" for n in range(1, 7)])

    def test_the_tray_splits_the_drawing_at_the_belly_ball(self):
        # Ball 4 is the belly, which the master does not omit, and the ball the prepared pages split a chair frame at.
        master = lnz_sections(self.library.get("LNZ", "BABYMASTER"))
        self.assertEqual(master["key balls"][9].split(), ["4", "belly"])
        self.assertNotIn("4", [row.split()[0] for row in master["omissions"]])
        self.assertNotIn("whisker balls", master)
        self.assertEqual(TRAY_BALL, 4)

    def test_the_bottle_suckle_point_is_on_the_fourth_added_ball(self):
        # Ball 123 is the CU appearance's fourth added ball, on ball 113.
        appearance = lnz_sections(self.library.get("LNZ", "CU"))
        self.assertEqual(added_ball(appearance, len(appearance["ballz info"]), 123), (113, (-4, 8, 10)))

    def test_the_later_chair_scripts_and_their_vocal_actions(self):
        master = self.master
        sources = [("BABY", master)]
        self.assertEqual((transition_action(master, 42, 43), transition_action(master, 43, 42)), (437, 439))
        groups = chair_frames(sources, master, CHAIR_IDLE_GROUPS, cues=(6, 24))
        self.assertEqual([(prefix, frames[0][0], frames[-1][0]) for prefix, _, _, frames in groups], [
            ("chair-436-0-", 2703, 2718), ("chair-436-1-", 2582, 2607), ("chair-436-2-", 2608, 2638),
            ("chair-42-43-", 2760, 2765), ("chair-438-0-", 2902, 2915), ("chair-438-1-", 2916, 2931),
            ("chair-43-42-", 2932, 2939)])
        self.assertEqual([(frame, mask) for *_, frames in groups for frame, mask, *_ in frames if mask],
                         [(2705, 1 << 24), (2716, 1 << 24), (2902, 1 << 24), (2910, 1 << 6),
                          (2916, 1 << 24), (2923, 1 << 6)])
        self.assertEqual(metascripts(sources, (631, 630, 632)), {
            "631": [[[look], ["playAction2", 630, 1], play]
                    for play in (["playAction2", 433, ["rand2", 2, 4]], ["playAction2", 632, 1])
                    for look in ("lookAtUser0", "lookAtRandomPt0")],
            "630": [[["playLayeredVocalAction3", action, 1, 0]] for action in (112, 113)],
            "632": [[["playAction2", action, 1]] for action in (438, 436)]})
        for name, counts in [("CU", (19, 23)), ("CR", (19, 23)), ("SH", (19, 19))]:
            vocal = vocal_actions(sources + [(name, self.children[name])], (112, 113))
            self.assertEqual((len(vocal["112"]), len(vocal["113"])), counts)

    def test_the_milk_bottle_module_passes_the_suckle_test_and_plays_its_own_foley(self):
        milk = PeFile(self.game / "Resource/Toyz/Milk Bottle.toy")

        def code(address, size):
            offset = milk.rva_offset(address - MILK_BASE, size)
            return milk.data[offset:offset + size]

        def slot(offset):
            return struct.unpack("<I", code(0x100025f0 + offset, 4))[0]

        # GetSprite installs the module's vtable. Its slot +0x350 answers true, and slot +0x384 is its foley.
        self.assertEqual(code(0x100013ff, 6), bytes.fromhex("c706f0250010"))
        self.assertEqual(code(0x10001405, 10), bytes.fromhex("c786503b0000b8250010"))
        # The car tests size < 100. InitToyExtraCode sets adjective 8 to 55 + (rand() >> 2) % 11.
        self.assertEqual(slot(0x3e8), 0x10001120)
        self.assertEqual(code(0x1000116f, 35), bytes.fromhex(
            "8b3dd02400108b1effd7c1f80299b90b000000f7f98bce83c237526a08ff933c020000"))
        # The car and watering can both ask for a toy's draw rectangle. The bottle is not rooted,
        # so the car can add velocity before SetUsed. It keeps AlpoSprite's normal physics.
        host_update = struct.unpack("<I", code(0x100025b8 + 8, 4))[0]
        for thunk, address, name in ((host_update, 0x1000206c, b"?RunUpdate@Sprite_Milk"),
                                     (slot(0x30), 0x1000247c, b"?GetIsToyz@ToySprite"),
                                     (slot(0x38), 0x10002474, b"?GetDrawRect@XSprite"),
                                     (slot(0x334), 0x10002178, b"?GetRooted@AlpoSprite"),
                                     (slot(0x354), 0x1000215c, b"?SetUsed@AlpoSprite"),
                                     (slot(0x378), 0x10002138, b"?AddVelocity@AlpoSprite"),
                                     (slot(0x398), 0x1000211c, b"?DoPhysics@AlpoSprite"),
                                     (slot(0x3f0), 0x100020c8, b"?RunUpdateTugging@ToySprite3D"),
                                     (slot(0x3f8), 0x100020c0, b"?FindClosetSpriteToAimAt@ToySprite3D"),
                                     (slot(0x400), 0x100020b8, b"?PutToyInHand@ToySprite3D"),
                                     (slot(0x414), 0x100020a4, b"?AlignToPoints@ToySprite3D"),
                                     (slot(0x418), 0x100020a0, b"?CustomAlignToPointsOrientation@ToySprite3D"),
                                     (slot(0x41c), 0x1000209c, b"?GetSnapToUBall@ToySprite3D"),
                                     (slot(0x254), 0x10002258, b"?RunClicksDropped@ToySprite3D")):
            self.assertEqual(code(thunk, 6), b"\xff\x25" + struct.pack("<I", address))
            rva = struct.unpack("<I", code(address, 4))[0]
            self.assertEqual(code(MILK_BASE + rva + 2, 80).partition(b"@@")[0], name)
        self.assertEqual((slot(0x350), code(0x100014a0, 3)), (0x100014a0, b"\xb0\x01\xc3"))
        self.assertEqual(slot(0x384), 0x10001270)
        # Foley types 0 to 5: a pickup plays slot rand % 3, a drop or contact 3 + rand % 3, type 5 slot 6.
        self.assertEqual(struct.unpack("<6I", code(0x10001330, 24)),
                         (0x100012c8, 0x1000128b, 0x1000131a, 0x1000131a, 0x1000128b, 0x100012f9))
        for address in (0x100012dc, 0x100012a9):
            self.assertEqual(code(address, 5), bytes.fromhex("b903000000"))
        self.assertEqual(code(0x100012b0, 2), bytes.fromhex("03d1"))
        self.assertEqual(code(0x10001307, 2), bytes.fromhex("6a06"))
        listing = next(r for r in milk.resources if (r.kind, r.name) == ("TXT", "SOUNDS_MILK_X1"))
        self.assertEqual(sound_paths(milk, listing)[1],
                         [f"ty_milkbottle0{n}.wav" for n in (2, 3, 4, 1, 5, 6)] + ["popout.wav"])

    def test_spoon_foley_uses_the_global_metal_and_food_recordings(self):
        spoon = PeFile(self.game / "Resource/Toyz/Spoon.toy")

        def read(rva, length):
            at = spoon.rva_offset(rva, length)
            return spoon.data[at:at + length]

        # New spoons have flavor 13. Drop and contact use surface sounds as well as AlpoSprite foley.
        self.assertEqual(read(0x117b, 12), bytes.fromhex("6a0d6a078bceff903c020000"))
        self.assertEqual(struct.unpack("<I", read(0x2600 + 0x384, 4))[0], 0x10001270)
        self.assertEqual(read(0x129c, 6), bytes.fromhex("ff9288030000"))
        self.assertEqual(read(0x12aa, 6), read(0x12be, 6))
        self.assertEqual(read(0x12be, 6), bytes.fromhex("ff1528200010"))
        name, = struct.unpack("<I", read(0x2028, 4))
        self.assertTrue(read(name + 2, 30).startswith(b"?PlayFoleySound@AlpoSprite@@"))
        library = self.library
        listing = next(r for r in library.resources if (r.kind, r.name) == ("TXT", "SOUNDS_GLOBAL"))
        names = sound_paths(library, listing)[1]
        self.assertEqual(names[39:42], [f"fo_pickmetal0{n}.wav" for n in range(1, 4)])
        self.assertEqual(names[23:28], [f"fo_dropmetal0{n}.wav" for n in range(4, 7)] + ["dropplain.wav", "dropplain2.wav"])

    def test_the_high_chair_actions_and_the_suckle_sounds_in_the_scripts(self):
        module = self.library
        script = self.master

        def commands(action):
            found = script.actions[action]
            self.assertEqual(len(found.scripts), 1)
            body = script.scripts[found.scripts[0]].instructions
            return (found.start_state, found.end_state), [(op.command, op.arguments) for op in body[1:-1]]

        scuffle = [("startBlockChance1", (50,)), ("soundPlay4", (2445, 2446, 2447, 2448)), ("endBlock0", ()),
                   ("startBlockElse0", ()), ("soundPlay3", (2449, 2450, 2451)), ("endBlock0", ())]
        self.assertEqual(commands(435), ((6, 42), [("sequence2", (2365, 2366)), ("cueCode1", (24,)),
                                                   ("sequence2", (2367, 2375)), *scuffle, ("sequence2", (2376, 2383)),
                                                   ("cueCode1", (24,)), ("sequence2", (2384, 2390))]))
        self.assertEqual(commands(433), ((42, 42), [("sequence2", (2940, 2955))]))
        self.assertEqual(commands(466), ((42, 16), [("cueCode1", (24,)), ("sequence2", (2893, 2901))]))
        self.assertEqual(commands(62), ((16, 16), [("sequence2", (6191, 6193)),
                                                   ("soundPlay5", (2395, 2396, 2397, 2398, 2399)),
                                                   ("sequence2", (6194, 6203))]))
        self.assertEqual(commands(651), ((16, 16), [("sequence2", (6253, 6268))]))
        self.assertEqual(commands(467), ((16, 42), [("cueCode1", (24,)), ("sequence2", (6235, 6243))]))
        self.assertEqual(commands(442), ((42, 6), [*scuffle, ("sequence2", (2390, 2365))]))
        self.assertEqual((transition_action(script, 42, 16), transition_action(script, 16, 42)), (466, 467))
        listing = next(r for r in module.resources if (r.kind, r.name) == ("TXT", "CUSND"))
        self.assertEqual([row.strip() for row in sound_paths(module, listing)[1][2395:2400]],
                         [f"shared\\suckle{n}.wav" for n in range(1, 6)])


if __name__ == "__main__":
    unittest.main()
