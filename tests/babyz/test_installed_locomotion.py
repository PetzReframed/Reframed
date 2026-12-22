"""Compare the traced locomotion of the baby with a supplied Babyz installation (babyz/autonomous-play.md#locomotion).

Run with `BABYZ_GAME_DIR` set: `python -m unittest tests.babyz.test_installed_locomotion`. Each case decodes the
instructions at the addresses that the locomotion section of the documentation cites, so a different build fails instead
of passing silently.
"""
import os
from pathlib import Path
import re
import struct
import unittest

from server.petz.assets import PeFile, lnz_sections
from server.petz.scp import ScpFile, command_table
from tools.babyz.entry_animation import FUSS_METASCRIPTS, fuss_groups, metascripts, vocal_actions

GAME_DIR = os.environ.get("BABYZ_GAME_DIR")
IMAGE_BASE = 0x400000
BABY_VTABLE = 0x6ce744


@unittest.skipUnless(GAME_DIR, "Set BABYZ_GAME_DIR to compare the baby's locomotion with a Babyz installation")
class InstalledLocomotionTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        import capstone
        cls.exe = PeFile(Path(GAME_DIR) / "Babyz.exe")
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

    def double(self, address):
        return struct.unpack("<d", self.read(address, 8))[0]

    def test_slots_name_the_locomotion_routines(self):
        # LocomoteToPoint2, LocomoteToSprite1, TryToWalk0, ResetLocomoteVariables0, AreWeAbleToCrawl,
        # IsLocomotionTargetReached and GetDevelopmentStageForSkill.
        for offset, target in ((0x7e8, 0x52c272), (0x7ec, 0x52c36c), (0x83c, 0x52d557), (0x858, 0x52d84a),
                               (0x634, 0x44a141), (0x6b4, 0x563a63), (0x624, 0x44a03c)):
            self.assertEqual(struct.unpack("<I", self.read(BABY_VTABLE + offset, 4))[0], target, hex(offset))

    def test_moving_plans_reset_the_fields_and_enter_the_locomote_state(self):
        # ResetLocomoteVariables0: reach distance 100, turns from -128 to 128 and an angle tolerance of 128.
        self.assertEqual(self.at(0x52d856, 0x52d863, 0x52d870, 0x52d87d),
                         [("mov", "dword ptr [eax + 0x4608], 0x64"), ("mov", "dword ptr [ecx + 0x460c], 0xffffff80"),
                          ("mov", "dword ptr [edx + 0x4610], 0x80"), ("mov", "dword ptr [eax + 0x4614], 0x80")])
        # LocomoteToPoint2 keeps the point. Both Locomote routines ResetStack(0, 5) and enter state 27, and TryToWalk0
        # enters state 52.
        self.assertEqual(self.at(0x52c281), [("mov", "dword ptr [eax + 0x456c], ecx")])
        for push, call in ((0x52c35c, 0x52c361), (0x52c438, 0x52c43d)):
            self.assertEqual(self.at(push, call), [("push", "0x1b"), ("call", "0x5885da")])
        self.assertEqual(self.at(0x52d570, 0x52d575), [("push", "0x34"), ("call", "0x5885da")])
        # State 27 keeps a point target inside the shell rectangle and moves on to state 33.
        self.assertEqual(self.at(0x560fc8, 0x56104c, 0x561622, 0x561627),
                         [("cmp", "edx, dword ptr [ecx + 0x5c0]"), ("cmp", "edx, dword ptr [ecx + 0x5cc]"),
                          ("push", "0x21"), ("call", "0x5885da")])

    def test_the_target_point_keeps_to_the_room_and_below_the_horizon(self):
        self.assertEqual(self.at(0x56191e, 0x561943, 0x5619d0, 0x5619e1),
                         [("cmp", "eax, dword ptr [edx + 0x5c0]"), ("cmp", "ecx, dword ptr [eax + 0x5c8]"),
                          ("call", "dword ptr [edx + 0x78]"), ("add", "ecx, 0x1e")])
        # Reaching a point held below the horizon enters state 54 unless the target is in a shelf.
        self.assertEqual(self.at(0x562c01, 0x562c10), [("call", "dword ptr [edx + 0x450]"), ("push", "0x36")])
        # State 54 fails the step after its third action at a 25 percent chance.
        self.assertEqual(self.at(0x5639a8, 0x5639c0, 0x5639cf), [("cmp", "edx, 2"), ("cmp", "edx, 0x19"),
                                                                 ("push", "4")])

    def test_mode_9_watches_the_instrument_while_crawling_to_a_separate_point(self):
        # Plan 26 stores the instrument for the eyes and gives LocomoteToSprite1 the location sprite.
        self.assertEqual(self.at(0x571bea, 0x571bf1, 0x571bff, 0x571c0c, 0x571c1e, 0x571c27, 0x52c378),
                         [("mov", "ecx, dword ptr [eax + 0x14]"), ("add", "ecx, 0x4684"),
                          ("mov", "dword ptr [edx + 0x462c], 9"), ("mov", "ecx, dword ptr [eax + 0x53dc]"),
                          ("push", "edx"), ("call", "dword ptr [edx + 0x7ec]"), ("add", "eax, 0x4674")])
        # State 33 measures toward +0x4680. On entry and after a stride DoLocomoteHeadTracking
        # gives SetHeadTracking the sprite at +0x4690, so the gaze follows a moving instrument.
        self.assertEqual(self.at(0x56178b, 0x5617da, 0x56357e, 0x564659, 0x5646b0, 0x5646cd, 0x5646d7),
                         [("call", "dword ptr [edx + 0x6dc]"), ("mov", "eax, dword ptr [edx + 0x4680]"),
                          ("call", "dword ptr [edx + 0x6dc]"), ("mov", "ecx, dword ptr [eax + 0x4690]"),
                          ("mov", "eax, dword ptr [edx + 0x4690]"), ("push", "1"), ("call", "dword ptr [eax + 0x13c]")])
        # Even within 200 an untired crawler in mode 9 takes action 72 and skips the short-stride draw.
        self.assertEqual(self.at(0x5631ad, 0x5631b4, 0x5631b6, 0x5631c4, 0x5631c6, 0x5631d0, 0x5631d2),
                         [("cmp", "dword ptr [eax + 0x462c], 9"), ("jne", "0x5631d2"),
                          ("mov", "ecx, dword ptr [ebp - 0x150]"), ("jne", "0x5631d2"),
                          ("mov", "dword ptr [ebp - 0x378], 0x48"), ("jmp", "0x5631ff"), ("call", "dword ptr [0x6c842c]")])

    def test_state_33_uses_the_last_stop_and_fails_the_instrument_approach(self):
        # HandleDodging resets the current stop. The secondary link at 0x5210 needs only the projected x test.
        # The primary link at 0x5200 and current side at 0x51f0 need a stop. The draw side at 0x5218 can outlast it.
        self.assertEqual(self.at(0x557cab, 0x5583b7, 0x5584b6, 0x5584d1, 0x558580, 0x5585db, 0x5585e7, 0x5585ee),
                         [("mov", "dword ptr [ecx + 0x51f0], 0"), ("add", "ecx, 0x5204"), ("je", "0x558ae5"),
                          ("add", "ecx, 0x51f4"), ("mov", "dword ptr [ecx + 0xc], edx"),
                          ("mov", "dword ptr [ecx + 0x51f0], eax"), ("cmp", "dword ptr [edx + 0x5218], 0"),
                          ("jne", "0x558608")])
        # The last walk to an instrument sets mode 4. A primary link then gives the plan status 4 before the pop.
        self.assertEqual(self.at(0x571d3a, 0x561c39, 0x561c52, 0x561c57, 0x561c60, 0x561c76, 0x561c79),
                         [("mov", "dword ptr [eax + 0x462c], 4"), ("mov", "ecx, dword ptr [eax + 0x5200]"),
                          ("je", "0x561c7e"), ("cmp", "dword ptr [eax + 0x462c], 4"), ("push", "4"),
                          ("call", "dword ptr [edx + 0x5c]"), ("jmp", "0x5635fa")])
        self.assertEqual(self.at(0x561c8b, 0x561ca4, 0x561ca9, 0x561cb9, 0x561cff),
                         [("mov", "ecx, dword ptr [eax + 0x5200]"), ("je", "0x561cb6"), ("add", "eax, 0x51f4"),
                          ("add", "ecx, 0x5204"), ("mov", "eax, dword ptr [edx + 0xc]")])

    def test_the_toy_chest_detour(self):
        # Only a shelf target with the chest in the room takes the extra overlap test. For a floor target the
        # detour needs a stop, and an active detour keeps its point even if the baby meets another obstacle.
        self.assertEqual(self.at(0x680eb3), [("mov", "dword ptr [0x7c905c], eax")])
        self.assertEqual(self.at(0x561d38, 0x561d45, 0x561d53, 0x561d60, 0x561e9e, 0x561ea1),
                         [("call", "dword ptr [edx + 0x450]"), ("je", "0x561ec2"),
                          ("call", "dword ptr [edx + 0x458]"), ("je", "0x561ec2"), ("cmp", "edx, 0xa"),
                          ("jle", "0x561eaf")])
        self.assertEqual(self.at(0x561ec7, 0x561ecf, 0x561ed8, 0x561edf, 0x561f1a, 0x561ff3),
                         [("mov", "dl, byte ptr [ecx + 0x466d]"), ("jne", "0x562660"),
                          ("cmp", "dword ptr [eax + 0x51f0], 0"), ("je", "0x561f0f"), ("je", "0x562660"),
                          ("mov", "byte ptr [eax + 0x466d], 1")])
        # Turn the vector from the centre of the baby to the normal target. A draw below 50 turns it by
        # positive pi/2 for the primary link, so a target to the right gives a detour down the screen.
        self.assertEqual(self.at(0x5620ac, 0x56213c, 0x56214e, 0x5621ac, 0x5621ce, 0x5621e3, 0x5621f0, 0x56220c),
                         [("call", "dword ptr [edx + 0x40]"), ("sub", "eax, dword ptr [ebp - 0x118]"),
                          ("sub", "ecx, dword ptr [ebp - 0x11c]"), ("mov", "eax, dword ptr [edx + 0x5200]"),
                          ("je", "0x562234"), ("cmp", "edx, 0x32"), ("je", "0x562206"), ("fchs", "")])
        self.assertEqual(self.at(0x5621f2, 0x5621f8, 0x562256, 0x56225c),
                         [("fld", "qword ptr [0x6ce220]"), ("fdiv", "qword ptr [0x6caf10]"),
                          ("fld", "qword ptr [0x6ce220]"), ("fdiv", "qword ptr [0x6ce240]")])
        self.assertEqual((self.double(0x6ce220), self.double(0x6caf10), self.double(0x6ce240)),
                         (3.141592653589793, 2.0, 4.0))
        # cos, sin and _ftol. Truncate x*cos - y*sin and y*cos + x*sin before scaling.
        self.assertEqual(self.at(0x5622ab, 0x5622c7, 0x5622ed, 0x5622ef, 0x562312, 0x562314),
                         [("call", "0x6b5104"), ("call", "0x6b50f8"), ("fsubp", "st(1)"), ("call", "0x6b4fe4"),
                          ("faddp", "st(1)"), ("call", "0x6b4fe4")])
        # The larger obstacle dimension plus half the larger baby dimension, capped at 200 or 100.
        self.assertEqual(self.at(0x56236d, 0x5623a1, 0x5623da, 0x5623e4, 0x5623ec, 0x562448),
                         [("cmp", "edx, dword ptr [ebp - 0x1e4]"), ("cmp", "eax, dword ptr [ebp - 0x1ec]"),
                          ("sar", "eax, 1"), ("add", "ecx, eax"), ("mov", "dword ptr [ebp - 0x1f4], 0xc8"),
                          ("mov", "dword ptr [ebp - 0x1f8], 0x64")])
        self.assertEqual(self.at(0x5625d5, 0x5625ef, 0x562601, 0x562613, 0x56262e, 0x56265d),
                         [("idiv", "dword ptr [ebp - 0xb4]"), ("idiv", "dword ptr [ebp - 0xb4]"),
                          ("add", "edx, dword ptr [ebp - 0x11c]"), ("add", "eax, dword ptr [ebp - 0x118]"),
                          ("mov", "eax, dword ptr [edx + 0x53ec]"), ("call", "dword ptr [edx + 0x44]")])

    def test_reaching_the_detour_point_resumes_the_walk_instead_of_ending_the_step(self):
        # State 33 selects the helper sprite before PopScript. Its reach comes from BabyInternals::Init.
        self.assertEqual(self.at(0x562665, 0x56267e, 0x56269b, 0x5626aa, 0x562b61, 0x562b6d),
                         [("mov", "dl, byte ptr [ecx + 0x466d]"), ("mov", "edx, dword ptr [ecx + 0x53ec]"),
                          ("mov", "dword ptr [ebp - 0x48], ecx"), ("call", "dword ptr [edx + 0x578]"),
                          ("mov", "edx, dword ptr [ebp - 0x48]"), ("call", "dword ptr [edx + 0x6b4]")])
        self.assertEqual(self.at(0x5826bc, 0x5826c2, 0x5820ff, 0x582108),
                         [("add", "ecx, 0x46b0"), ("call", "0x5820f3"), ("mov", "dword ptr [eax], 0x82"),
                          ("mov", "dword ptr [ecx + 4], 0x46")])
        self.assertEqual(self.at(0x563a85, 0x563aa1, 0x563ad7, 0x563b0a, 0x563b3e),
                         [("mov", "cl, byte ptr [eax + 0x466d]"), ("mov", "ecx, dword ptr [eax + 0x46b0]"),
                          ("mov", "dword ptr [ebp - 0x9c], 0xffffff80"), ("mov", "dword ptr [ebp - 0xa0], 0x80"),
                          ("mov", "dword ptr [ebp - 0xa4], 0x80")])
        # Skip the area restriction, clear the detour and start the next walk with the already selected sprite.
        self.assertEqual(self.at(0x562ba5, 0x562bad, 0x562c92, 0x562ca8, 0x562cae, 0x5633d6, 0x5633d9),
                         [("mov", "cl, byte ptr [eax + 0x466d]"), ("je", "0x562d53"),
                          ("mov", "byte ptr [edx + 0x466d], 0"), ("mov", "dword ptr [eax + 0x4670], edx"),
                          ("jmp", "0x562d53"), ("mov", "eax, dword ptr [ebp - 0x48]"),
                          ("mov", "cx, word ptr [eax + 0x3e10]")])

    def test_reaching_the_target_ends_the_step(self):
        self.assertEqual(self.at(0x562b6d), [("call", "dword ptr [edx + 0x6b4]")])
        self.assertEqual(self.at(0x562cd6, 0x562cec), [("push", "3"), ("call", "dword ptr [eax + 0x5c]")])
        # A turn in place (mode 11) ends the step once the turn lies in the range.
        self.assertEqual(self.at(0x5629a5, 0x562a28, 0x562a3e),
                         [("cmp", "dword ptr [ecx + 0x462c], 0xb"), ("push", "3"), ("call", "dword ptr [eax + 0x5c]")])
        # IsLocomotionTargetReached: the distance to universal ball 15 against field 0x4608, shortened from 1 to 100 by
        # how far the baby faces into the room, and the turn range and angle tolerance.
        self.assertEqual(self.at(0x563ab5, 0x563ae9, 0x563b1c, 0x563b50, 0x563b8c),
                         [("mov", "eax, dword ptr [edx + 0x4608]"), ("mov", "ecx, dword ptr [eax + 0x460c]"),
                          ("mov", "edx, dword ptr [ecx + 0x4610]"), ("mov", "eax, dword ptr [edx + 0x4614]"),
                          ("push", "0xf")])
        self.assertEqual(self.at(0x563d18, 0x563d51, 0x563d87, 0x563dbb),
                         [("cmp", "dword ptr [ebp - 0x2c], 0x64"), ("cmp", "dword ptr [ebp - 0xb4], 0x46"),
                          ("sub", "ecx, 0x40"), ("fdiv", "qword ptr [0x6ce238]")])
        self.assertEqual(self.double(0x6ce238), 64.0)
        self.assertEqual(self.at(0x563e34, 0x563e3a), [("cmp", "dword ptr [ebp - 0xc], 0x40"),
                                                       ("cmp", "dword ptr [ebp - 0xc], -0x40")])

    def test_saved_stages_follow_the_variable_word_memory(self):
        # PetzInfo::StreamOut writes LnzInfo and the baby's word memory before the four stages.
        self.assertEqual(self.at(0x60138e, 0x6013a0, 0x6013b7, 0x6013bd, 0x6013c5, 0x6013d0),
                         [("call", "0x5e89b9"), ("call", "0x5997dc"), ("cmp", "dword ptr [ebp - 4], 4"),
                          ("push", "4"), ("lea", "eax, [edx + ecx*4 + 0x95448]"), ("call", "dword ptr [0x6c8308]")])
        # A word contributes fields +4 and +0x14, then a count at +0xc and that many four-byte entries from +8.
        self.assertEqual(self.at(0x5997e8, 0x59982e, 0x599849, 0x599862, 0x5998a5, 0x5998ac),
                         [("mov", "ecx, dword ptr [eax + 4]"), ("lea", "eax, [edx + eax + 4]"),
                          ("lea", "ecx, [eax + ecx + 0x14]"), ("mov", "edx, dword ptr [ecx + edx + 0xc]"),
                          ("mov", "ecx, dword ptr [eax + ecx + 8]"), ("lea", "eax, [ecx + edx*4]")])
        self.assertEqual(self.at(0x5997f4, 0x599821, 0x59983c, 0x59986f, 0x599898), [("push", "4")] * 5)
        self.assertEqual(self.at(0x601d20, 0x601d55, 0x601d5b, 0x601d66, 0x601d71),
                         [("call", "0x5998c6"), ("cmp", "dword ptr [ebp - 0x10], 4"), ("push", "4"),
                          ("lea", "ecx, [eax + edx*4 + 0x95448]"), ("call", "dword ptr [0x6c8304]")])
        self.assertEqual(self.at(0x44a08b, 0x44a091), [("cmp", "dword ptr [ebp + 0xc], 0"),
                                                      ("cmp", "dword ptr [ebp + 0xc], 0xa")])

    def test_development_advances_when_the_time_out_counter_reaches_five(self):
        # RunUpdate tests OutForAtLeast10MinutesToday before and after incrementing field +8.
        self.assertEqual(self.at(0x587560, 0x587587, 0x5875a8, 0x5875b9, 0x5875dc),
                         [("mov", "ecx, 0x348"), ("call", "dword ptr [eax + 0x8fc]"), ("add", "eax, 8"),
                          ("add", "edx, 1"), ("call", "dword ptr [eax + 0x8fc]")])
        self.assertEqual(self.at(0x598b37, 0x598b3b), [("cmp", "dword ptr [edx + 8], 5"), ("setge", "al")])
        self.assertEqual(self.at(0x5875f0, 0x5875fe, 0x587618, 0x587629, 0x58764c),
                         [("jne", "0x587652"), ("jne", "0x587652"), ("add", "edx, 0xc"), ("add", "ecx, 1"),
                          ("call", "dword ptr [edx + 0x638]")])
        # AdvanceDevelopment reads +0xc in order for skills 0, 1 and 3. The music routines handle skill 2.
        self.assertEqual(self.at(0x44a173, 0x44a1a1, 0x44a1a3, 0x44a1b2, 0x44a1b4, 0x44a1d6),
                         [("push", "0"), ("push", "3"), ("push", "2"), ("push", "0xa"), ("push", "8"),
                          ("mov", "ecx, dword ptr [eax + 0xc]")])
        self.assertEqual(self.at(0x44a1fc, 0x44a230, 0x44a232, 0x44a241, 0x44a243, 0x44a252, 0x44a254,
                                 0x44a276, 0x44a27c, 0x44a2a4, 0x44a2ae),
                         [("push", "1"), ("push", "3"), ("push", "2"), ("push", "5"), ("push", "4"),
                          ("push", "7"), ("push", "6"), ("mov", "ecx, dword ptr [eax + 0xc]"), ("jl", "0x44a2b4"),
                          ("push", "1"), ("call", "dword ptr [edx + 0x628]")])
        self.assertEqual(self.at(0x44a2b4, 0x44a2e8, 0x44a2f1, 0x44a2fa, 0x44a316, 0x44a34e),
                         [("push", "3"), ("mov", "dword ptr [ebp - 0xc], 1"), ("mov", "dword ptr [ebp - 0xc], 2"),
                          ("mov", "dword ptr [ebp - 0xc], 3"), ("mov", "ecx, dword ptr [eax + 0xc]"),
                          ("call", "dword ptr [edx + 0x628]")])

    def test_launch_clears_the_saved_minutes_on_a_different_local_day_of_year(self):
        # The shell compares tm_yday of the two local times and LoadAdoptedPets reads the flag.
        self.assertEqual(self.read(0x784b84, 19), b"Time Last Launched\0")
        self.assertEqual(self.at(0x4cc982, 0x4cc99a, 0x4cc9a3, 0x4cc9b3, 0x4cc9bc, 0x4cc9ca, 0x4cc9d0),
                         [("push", "0x784b84"), ("call", "dword ptr [0x6c8428]"), ("mov", "ecx, dword ptr [eax + 0x1c]"),
                          ("call", "dword ptr [0x6c8428]"), ("mov", "eax, dword ptr [eax + 0x1c]"), ("setne", "dl"),
                          ("mov", "byte ptr [eax + 0x678], dl")])
        # LoadAdoptedPets walks the loaded array, including babies without a live sprite.
        self.assertEqual(self.at(0x5fe7a9, 0x5fe7bb, 0x5fe7c4, 0x5fe7d6, 0x5fe7dc),
                         [("mov", "dword ptr [ebp - 0x11c], 0"), ("add", "eax, 1"),
                          ("mov", "ecx, dword ptr [0x7c75dc]"), ("cmp", "edx, dword ptr [ebp - 0xd24]"),
                          ("jge", "0x5fef3d")])
        self.assertEqual(self.at(0x5fee09, 0x5fee11, 0x5fee17, 0x5fee1d, 0x5fee20, 0x5fee26, 0x5fef31, 0x5fef38),
                         [("mov", "dl, byte ptr [ecx + 0x678]"), ("je", "0x5fef38"),
                          ("mov", "eax, dword ptr [ebp - 0x11c]"), ("shl", "eax, 4"),
                          ("mov", "ecx, dword ptr [0x7c75d8]"), ("mov", "edx, dword ptr [ecx + eax + 0xc]"),
                          ("mov", "dword ptr [ecx + 8], 0"), ("jmp", "0x5fe7b5")])
        # POD::StreamOut puts the counters after the nine-byte marker and one byte.
        self.assertEqual(self.at(0x603b7b, 0x603b8b, 0x603b90, 0x603b9d, 0x603ba2, 0x603baf, 0x603bb4),
                         [("push", "9"), ("push", "1"), ("add", "eax, 4"), ("push", "4"), ("add", "ecx, 8"),
                          ("push", "4"), ("add", "edx, 0xc")])

    def test_the_locomotion_action(self):
        # AreWeAbleToCrawl: a stage of at least 1 in skill 0, read from PetzInfo offset 0x95448.
        self.assertEqual(self.at(0x44a14a, 0x44a154, 0x44a15f),
                         [("push", "0"), ("call", "dword ptr [edx + 0x624]"), ("cmp", "dword ptr [ebp - 4], 1")])
        self.assertEqual(self.at(0x44a067), [("mov", "eax, dword ptr [eax + edx*4 + 0x95448]")])
        self.assertEqual(self.at(0x562ec6), [("call", "dword ptr [eax + 0x634]")])
        # Action 35 for a large turn: a percentage below 0, so it never plays.
        self.assertEqual(self.at(0x562f5a, 0x562f63, 0x562f84, 0x562fbb),
                         [("cmp", "dword ptr [ebp - 0x36c], 0x50"), ("cmp", "dword ptr [ebp - 0x134], 0xc8"),
                          ("setl", "al"), ("mov", "dword ptr [eax + 0x4668], 0x23")])
        # The distance scaled by how far the baby faces into the room, the turn rate and the tired draw.
        self.assertEqual(self.at(0x563041, 0x56305a, 0x56306e, 0x56307b),
                         [("fdiv", "qword ptr [0x6ce238]"), ("push", "0x64"), ("call", "0x4ae5f2"),
                          ("call", "dword ptr [edx + 0x9d8]")])
        # A control sprite: a baby that cannot crawl fails the step, one that can plays 384.
        self.assertEqual(self.at(0x5630ac, 0x5630ec, 0x5630ee, 0x563104, 0x56317a, 0x56317f, 0x563189),
                         [("mov", "edx, dword ptr [ecx + 0x39fc]"), ("jne", "0x56316d"), ("push", "4"),
                          ("call", "dword ptr [edx + 0x5c]"), ("je", "0x56318e"),
                          ("mov", "dword ptr [ecx + 0x4668], 0x180"), ("jmp", "0x563226")])
        # GetNearestActionForCorePose uses lift 18 and sitting action 262 in both holding states.
        self.assertEqual([self.read(0x59450a + state - 2, 1) for state in (7, 31)], [b"\x02"] * 2)
        self.assertEqual(struct.unpack("<I", self.read(0x5944d2 + 2 * 4, 4))[0], 0x59435c)
        self.assertEqual(self.at(0x59435c, 0x594362, 0x59436c, 0x594372),
                         [("cmp", "dword ptr [ebp + 8], 1"), ("mov", "eax, 0x12"),
                          ("cmp", "dword ptr [ebp + 8], 0"), ("mov", "eax, 0x106")])
        # A crawler takes the longer stride if past 200 or in mode 9 and the tired draw failed.
        # A short stride draws 15 at 99 percent and 71 otherwise.
        self.assertEqual((self.double(0x6ce238), self.double(0x6caee8)), (64.0, 1.0))
        self.assertEqual(self.at(0x562ff5, 0x563047, 0x563054, 0x56309a, 0x5631a8, 0x5631b4, 0x5631c4),
                         [("sub", "eax, 0x40"), ("fadd", "qword ptr [0x6caee8]"),
                          ("mov", "dword ptr [ebp - 0x154], eax"), ("cmp", "edx, dword ptr [ebp - 0x2ec]"),
                          ("jg", "0x5631b6"), ("jne", "0x5631d2"), ("jne", "0x5631d2")])
        self.assertEqual(self.at(0x56319e, 0x5631ad, 0x5631c6, 0x5631e5, 0x5631f4, 0x5631f6),
                         [("cmp", "dword ptr [ebp - 0x154], 0xc8"), ("cmp", "dword ptr [eax + 0x462c], 9"),
                          ("mov", "dword ptr [ebp - 0x378], 0x48"), ("cmp", "edx, 0x63"), ("and", "al, 0xc8"),
                          ("add", "eax, 0x47")])
        # A baby that cannot crawl plays 432.
        self.assertEqual(self.at(0x56320d), [("mov", "dword ptr [ebp - 0x37c], 0x1b0")])

    def test_the_standing_goal_is_separate_from_crawling_toward_a_toy(self):
        # Goal 38 needs stage 4, a draw of 50 or more and the urgency of drama variable 7.
        # Its plan 42 first calls TryToStand0 (state 51) and then TryToWalk0 (state 52).
        self.assertEqual(self.at(0x5502e8, 0x550312, 0x55033c, 0x5503d2, 0x5503d6, 0x5503eb, 0x5503f8,
                                 0x550401, 0x55040c, 0x550427, 0x5508de),
                         [("call", "dword ptr [edx + 0x8c8]"), ("call", "dword ptr [edx + 0x418]"),
                          ("cmp", "eax, 0x19"), ("cmp", "dword ptr [ebp - 0x14], 4"), ("jl", "0x5503fa"),
                          ("cmp", "edx, 0x32"), ("je", "0x550401"), ("push", "7"), ("call", "0x453851"),
                          ("cmp", "edx, dword ptr [ebp - 0x74]"), ("mov", "dword ptr [eax + 0x44], 0x2a")])
        # Even on a running step the plan sets automatic speech off and look mode 1 before dispatch.
        self.assertEqual([struct.unpack("<I", self.read(BABY_VTABLE + slot, 4))[0] for slot in (0x524, 0x514)],
                         [0x5db168, 0x5db136])
        self.assertEqual(self.at(0x57982e, 0x57983a, 0x579844, 0x57984a, 0x579854, 0x579878),
                         [("jne", "0x57983a"), ("push", "0"), ("call", "dword ptr [eax + 0x524]"),
                          ("push", "1"), ("call", "dword ptr [edx + 0x514]"), ("jmp", "dword ptr [edx*4 + 0x579a5f]")])
        self.assertEqual([self.read(0x579a77 + step, 1)[0] for step in (0, 3, 4, 6, 7, 72)], [0, 1, 2, 3, 3, 4])
        self.assertEqual(struct.unpack("<6I", self.read(0x579a5f, 24)),
                         (0x57987f, 0x579892, 0x579901, 0x579914, 0x579983, 0x5799df))
        self.assertEqual(self.at(0x579887, 0x52d549, 0x579895, 0x579909, 0x52d570, 0x579917),
                         [("call", "dword ptr [edx + 0x838]"), ("push", "0x33"),
                          ("cmp", "dword ptr [eax + 0x3c], 0xf"), ("call", "dword ptr [edx + 0x83c]"),
                          ("push", "0x34"), ("cmp", "dword ptr [eax + 0x3c], 0x1e")])
        # Each state checks for help, then has its own stage limit and skill increment.
        self.assertEqual(self.at(0x59c091, 0x59c0b4, 0x59c0cd, 0x59c124, 0x59c181, 0x59d34d, 0x59d395, 0x59d3f1),
                         [("call", "dword ptr [edx + 0x61c]"), ("cmp", "dword ptr [ebp - 0x124], 0x2f"),
                          ("cmp", "eax, 6"), ("cmp", "dword ptr [ebp - 0x28], 6"),
                          ("call", "dword ptr [edx + 0x628]"), ("call", "dword ptr [edx + 0x61c]"),
                          ("cmp", "dword ptr [ebp - 0x4c], 9"), ("call", "dword ptr [edx + 0x628]")])

    def test_standing_practice_uses_the_attempted_stage_and_the_hand_at_the_end_of_the_fall(self):
        # InitDramaManager gives variable 7 a period of 120 seconds and a draw of one.
        self.assertEqual(self.at(0x453b05), [("mov", "eax, 7")])
        self.assertEqual([struct.unpack("<I", self.read(address, 4))[0] for address in (0x453b1a, 0x453b33, 0x453b4c)],
                         [120, 1, 1])
        self.assertEqual(self.at(0x5507e8, 0x5507ee, 0x5508c2, 0x5508cb, 0x5798ae, 0x5798df),
                         [("mov", "dword ptr [eax], 0x63"), ("mov", "dword ptr [ebp - 0x18], 0xc8"),
                          ("cmp", "edx, 0x32"), ("mov", "byte ptr [ecx + 0x15c], al"),
                          ("cmp", "edx, 0x32"), ("push", "0x48")])
        # The opening chooses a side, may lower the attempted stage and can go straight to 511
        # only at stage 4. The two side poses are 389 and 398.
        self.assertEqual(struct.unpack("<3I", self.read(0x59ce86, 12)), (0x59bd6a, 0x59bdcf, 0x59bdf4))
        self.assertEqual(self.at(0x59bc46, 0x59bd12, 0x59bd7d, 0x59bd9e, 0x59bde1),
                         [("cmp", "edx, 0x4b"), ("cmp", "edx, 0x1e"), ("cmp", "edx, 0x32"),
                          ("mov", "dword ptr [ecx + 0x5420], 0x1ff"), ("add", "eax, 0x185")])
        # Empty hand, pointer inside the draw rectangle, +0x51e2 set on help and cleared on release.
        self.assertEqual(self.at(0x59dd47, 0x59dd59, 0x59dd95, 0x59ddb1, 0x59deee, 0x59df6e),
                         [("mov", "al, byte ptr [edx + 0x5f6]"), ("cmp", "dword ptr [ebp - 0x24], 0"),
                          ("cmp", "eax, dword ptr [edx + 8]"), ("cmp", "eax, dword ptr [edx + 0xc]"),
                          ("mov", "byte ptr [ecx + 0x51e2], 1"), ("mov", "byte ptr [edx + 0x51e2], 0")])
        # Attempted stage below the saved one skips the gain. The help bit subtracts 5 from 15.
        self.assertEqual(self.at(0x59c11f, 0x59c122, 0x59c12f, 0x59c13c, 0x59c187),
                         [("cmp", "edx, dword ptr [ebp - 0x28]"), ("jl", "0x59c187"),
                          ("mov", "cl, byte ptr [eax + 0x51e2]"), ("add", "ecx, 0xf"), ("push", "4")])
        self.assertEqual(self.read(0x59c135, 7), bytes.fromhex("f7d91bc983e1fb"))
        # Later choices try stage 6 with help. Without it the chances of ending the attempt
        # are 80 and 30. The later action marks variable 7 and can ask for the player in tone 2.
        self.assertEqual(self.at(0x59c1c0, 0x59c219, 0x59c386, 0x59c629, 0x59c6f7, 0x59c838, 0x59c83a, 0x59c848),
                         [("mov", "dword ptr [ebp - 0x24], 6"), ("cmp", "edx, 0x50"), ("cmp", "edx, 0x1e"),
                          ("cmp", "edx, 0x19"), ("push", "7"), ("push", "2"), ("push", "0x1f"),
                          ("call", "dword ptr [edx + 0x5a0]")])

    def test_standing_practice_marks_and_counts_shell_frames(self):
        # State 51 marks variable 7 after its opening action. SetJustOccured takes the shell frame.
        self.assertEqual(self.at(0x59c6f7, 0x59c6fc, 0x59c702, 0x453567, 0x45356d),
                         [("push", "7"), ("add", "ecx, 0x75c8"), ("call", "0x453870"),
                          ("mov", "edx, dword ptr [0x7c4858]"), ("add", "edx, 0x67c")])
        # The goal's urgency counts a mark only while elapsed shell frames < 14 * seconds.
        self.assertEqual(self.at(0x550401, 0x55040c, 0x45374a, 0x453752, 0x453758, 0x453761, 0x453764, 0x453766),
                         [("push", "7"), ("call", "0x453851"), ("mov", "eax, dword ptr [0x7c4858]"),
                          ("mov", "eax, dword ptr [eax + 0x67c]"), ("sub", "eax, dword ptr [edx + ecx*4]"),
                          ("imul", "edx, edx, 0xe"), ("cmp", "eax, edx"), ("jge", "0x453771")])

    def test_help_tracks_a_hand_and_draws_the_look_period_on_each_supported_update(self):
        # Both update routines call HandleBeingHelpedToStand before checking for the end of the action.
        self.assertEqual(struct.unpack("<I", self.read(BABY_VTABLE + 0x61c, 4))[0], 0x59dd25)
        self.assertEqual(self.at(0x59c091, 0x59d34d), [("call", "dword ptr [edx + 0x61c]")] * 2)
        # The old help flag gates GetSpriteRotation1, MapFromUBall, GetBallPoint and the cursor move.
        self.assertEqual(self.at(0x59ddee, 0x59ddf6, 0x59de08, 0x59de13, 0x59de17, 0x59de1a,
                                 0x59de26, 0x59de39, 0x59de4d, 0x59de5d),
                         [("mov", "cl, byte ptr [eax + 0x51e2]"), ("je", "0x59dec3"),
                          ("call", "dword ptr [edx + 0x47c]"), ("cmp", "dword ptr [ebp - 0x14], -0x20"),
                          ("setle", "al"), ("add", "eax, 6"), ("call", "dword ptr [edx + 0x154]"),
                          ("call", "dword ptr [edx + 0x16c]"), ("add", "eax, 0xa"), ("call", "0x49952c")])
        self.assertEqual(self.at(0x58b9d4), [("mov", "ecx, dword ptr [eax*4 + 0x794694]")])
        self.assertEqual(struct.unpack("<2I", self.read(0x794694 + 6 * 4, 8)), (90, 91))
        # Only a shell frame divisible by 14 * rand2(1, 2) draws 90% for LookAtUser, else LookForward.
        self.assertEqual(self.at(0x59de62, 0x59de64, 0x59de66, 0x59de70, 0x59de79, 0x59de80,
                                 0x59de84, 0x59de86, 0x59de90, 0x59de9d, 0x59dea7, 0x59deba),
                         [("push", "2"), ("push", "1"), ("call", "0x4f9165"), ("imul", "ecx, ecx, 0xe"),
                          ("mov", "eax, dword ptr [edx + 0x67c]"), ("idiv", "ecx"), ("jne", "0x59dec3"),
                          ("push", "0x5a"), ("call", "dword ptr [edx + 0x394]"), ("je", "0x59deb2"),
                          ("call", "dword ptr [edx + 0xf4]"), ("call", "dword ptr [edx + 0xf0]")])

    def test_help_closes_and_opens_the_hand_with_four_cursor_frames(self):
        self.assertEqual(self.at(0x59df1a, 0x59df22, 0x59df37, 0x59dfb1, 0x59dfb9),
                         [("push", "0xc"), ("call", "0x499157"), ("mov", "byte ptr [eax + 0x51e5], 1"),
                          ("push", "0xd"), ("call", "0x499157")])
        # Both states clear help on exit and include action 13 in the cursor reset.
        self.assertEqual(self.at(0x59bfb9, 0x59c029, 0x59c031, 0x59d275, 0x59d2e5, 0x59d2ed),
                         [("mov", "byte ptr [eax + 0x51e2], 0"), ("push", "0xd"), ("call", "0x499157"),
                          ("mov", "byte ptr [edx + 0x51e2], 0"), ("push", "0xd"), ("call", "0x499157")])
        # Each action row begins and ends with the cursor states. Resource IDs add 1000.
        self.assertEqual(self.at(0x4991a6, 0x499247, 0x49924d, 0x499715),
                         [("call", "0x4991e2"), ("imul", "edx, edx, 0x78"),
                          ("mov", "ecx, dword ptr [edx + eax*4 + 0x782900]"), ("add", "eax, 0x3e8")])
        for action, frames in ((12, (2, 240, 241, 242, 243, 3)), (13, (3, 243, 242, 241, 240, 2))):
            self.assertEqual(struct.unpack("<6I", self.read(0x782900 + action * 0x78, 24)), frames)

    def test_only_daily_growth_standing_and_walking_set_the_movement_stage(self):
        # The first section is the executable code. The indexed stage array appears in
        # InitDevelopment, the getter, the setter and the two PetzInfo streams.
        rva, size, _ = self.exe.sections[0]
        start = IMAGE_BASE + rva
        code = self.read(start, size)
        self.assertEqual([start + m.start() for m in re.finditer(struct.pack("<I", 0x95448), code)],
                         [0x44a02e, 0x44a06a, 0x44a0b1, 0x6013c8, 0x601d69])
        self.assertEqual(struct.unpack("<I", self.read(BABY_VTABLE + 0x628, 4))[0], 0x44a074)
        self.assertEqual(self.at(0x44a0ae), [("mov", "dword ptr [eax + edx*4 + 0x95448], ecx")])

        def calls(slot):
            # call dword ptr [register + offset] with the slot as a four-byte displacement.
            pattern = rb"\xff[\x90-\x97]" + re.escape(struct.pack("<I", slot))
            return [start + m.start() for m in re.finditer(pattern, code)]

        # The skill pushed for each SetDevelopmentStageForSkill call. The sound reaction
        # uses 1. All five instrument calls use 2. Only three sites use movement skill 0.
        self.assertEqual(calls(0x628), [0x44a1f6, 0x44a2ae, 0x44a34e, 0x575455, 0x59c181, 0x59d3f1,
                                        0x606ec6, 0x606ffe, 0x60744e, 0x6075b0, 0x60761a])
        self.assertEqual(self.at(0x44a1ec, 0x44a2a4, 0x44a344, 0x57544b, 0x59c177, 0x59d3e7,
                                 0x606eb6, 0x606fee, 0x607444, 0x6075a6, 0x607610),
                         [("push", str(skill)) for skill in (0, 1, 3, 1, 0, 0, 2, 2, 2, 2, 2)])
        # IfOffscreenThenAnimateOnscreen also sets the shared flag, but its two callers
        # are the metascript and look-around states.
        self.assertEqual(struct.unpack("<I", self.read(BABY_VTABLE + 0x668, 4))[0], 0x53dbd9)
        self.assertEqual(self.at(0x53dcdb), [("mov", "byte ptr [edx + 0x7568], 1")])
        self.assertEqual(calls(0x668), [0x539871, 0x53d3ab])

    def test_stage_six_balances_but_skips_the_walking_fall_and_gain(self):
        # Stages 7 and 8 normally start with the rise to script state 47. At stage 6 the baby first
        # holds 389 or 398 or plays 388 or 397. Stage 9 always goes straight to 472 or 468.
        self.assertEqual(self.at(0x59bc71, 0x59bc7d, 0x59bc99, 0x59be07, 0x59be28, 0x59be4b, 0x59be6e),
                         [("cmp", "dword ptr [edx + 0x7614], 9"), ("cmp", "dword ptr [eax + 0x7614], 7"),
                          ("cmp", "edx, 0x4b"), ("cmp", "edx, 0x5a"), ("add", "edx, 0x185"),
                          ("add", "edx, 0x184"), ("add", "edx, 0x1d8")])
        # State 52 clears the fall byte on entry, skips the gain while it is clear, dispatches
        # on the stage less six and jumps from the stage 6 branch straight to the action push.
        self.assertEqual(self.at(0x59cf3e, 0x59d366, 0x59d36e, 0x59d431, 0x59d5ae, 0x59d936),
                         [("mov", "byte ptr [edx + 0x7568], 0"), ("mov", "dl, byte ptr [ecx + 0x7568]"),
                          ("je", "0x59d415"), ("sub", "edx, 6"), ("jmp", "0x59d924"),
                          ("call", "dword ptr [edx + 0x8e8]")])
        self.assertEqual(struct.unpack("<4I", self.read(0x59dd15, 16)), (0x59d454, 0x59d5b3, 0x59d6cb, 0x59d819))
        # All direct references to the byte in this state. Only cases 7, 8 and 9 store the chance result.
        code = self.read(0x59cee9, 0x59dd15 - 0x59cee9)
        self.assertEqual([0x59cee9 + match.start() for match in re.finditer(struct.pack("<I", 0x7568), code)],
                         [0x59cf40, 0x59d368, 0x59d627, 0x59d632, 0x59d695, 0x59d73f, 0x59d74a, 0x59d7e3,
                          0x59d88d, 0x59d898, 0x59d8f3])
        self.assertEqual(self.at(0x59d625, 0x59d73d, 0x59d88b), [("mov", "byte ptr [ecx + 0x7568], dl")] * 3)
        # The stage 6 entry and repetition each choose 473 or 509, then ask for the player in tone 4
        # or a sound of type 11, 5 or 18. The original plan's retry check is after a finished attempt.
        self.assertEqual(self.at(0x59d026, 0x59d037, 0x59d467, 0x59d478, 0x59d4cd, 0x59d4cf, 0x579917, 0x579930),
                         [("cmp", "edx, 0x5a"), ("add", "eax, 0x1fd"), ("cmp", "edx, 0x4b"),
                          ("add", "eax, 0x1fd"), ("push", "4"), ("push", "0x1f"),
                          ("cmp", "dword ptr [eax + 0x3c], 0x1e"), ("cmp", "edx, 0x32")])
        for address in (0x59d212, 0x59d58f, 0x59dcd4):
            self.assertEqual(self.read(address, 8), bytes.fromhex("6a016a126a056a0b"))
        self.assertEqual([struct.unpack("<I", self.read(0x434ee4 + (kind - 1) * 4, 4))[0] for kind in (11, 5, 18)],
                         [0x434e1f, 0x434d9f, 0x434e98])
        self.assertEqual(self.at(0x434e27, 0x434da2, 0x434e9b),
                         [("call", "dword ptr [eax + 0x5d8]"), ("mov", "dword ptr [edx + 0x7518], 0x17"),
                          ("mov", "dword ptr [edx + 0x7518], 0x6f")])
        self.assertEqual(self.read(0x43588b, 8), bytes.fromhex("6a186a1a6a1a6a1a"))

    def test_later_walking_attempts_can_take_steps_fall_and_gain(self):
        # Stage 8 can try 7. Stage 9 skips this test. A lower attempt cannot earn a gain.
        self.assertEqual(self.at(0x59cf75, 0x59cf95, 0x59cfbc, 0x59d390, 0x59d393, 0x59d3ac, 0x59d3f7),
                         [("cmp", "dword ptr [edx + 0x7614], 9"), ("cmp", "dword ptr [ebp - 0x18], 7"),
                          ("cmp", "edx, 0x1e"), ("cmp", "ecx, dword ptr [ebp - 0x4c]"),
                          ("jl", "0x59d3f7"), ("add", "eax, 0x28"), ("push", "3")])
        # The help bit subtracts 10 from 40 on a completed fall. It also reduces the chance of falling.
        self.assertEqual(self.read(0x59d3a6, 6), bytes.fromhex("f7d81bc024f6"))
        self.assertEqual(self.at(0x59d5c6, 0x59d6de, 0x59d82c), [("cmp", "edx, 0x1e")] * 3)
        self.assertEqual(self.at(0x59d5f7, 0x59d70f, 0x59d85d), [("cmp", "edx, 0xa")] * 3)
        # The fall choices in argument order. Stage 8 sometimes steps, stage 9 steps on half its choices.
        for address, choices in ((0x59d63a, [510, 503, 511]), (0x59d752, [510, 503, 511, 652]),
                                 (0x59d8a0, [510, 503, 511, 652]), (0x59d79b, [494, 495]),
                                 (0x59d7b5, [473, 509]), (0x59d8c7, [494, 495, 473, 473])):
            self.assertEqual(self.read(address, len(choices) * 5),
                             b"".join(struct.pack("<BI", 0x68, action) for action in reversed(choices)))
        self.assertEqual(self.at(0x59d78c, 0x59db92), [("cmp", "edx, 0x19"), ("cmp", "edx, 0x1e")])

    def test_turning_in_place(self):
        # A turn of more than 30 at a distance between field 0x46b0 and twice it, or mode 11, enters state 45.
        self.assertEqual(self.at(0x5632d7, 0x563305, 0x56331b, 0x563330, 0x563347, 0x56335c),
                         [("cmp", "dword ptr [eax + 0x462c], 0xb"), ("cmp", "dword ptr [ebp - 0x380], 0x1e"),
                          ("cmp", "ecx, dword ptr [eax + 0x46b0]"), ("shl", "eax, 1"),
                          ("mov", "dword ptr [ecx + 0x7618], edx"), ("push", "0x2d")])
        # State 45 plays action 363 or 364 by the turn's sign, or 584 with a control sprite, and returns to state 33.
        self.assertEqual(self.at(0x5636c6, 0x5636c9, 0x5636ee, 0x5636fb, 0x56370a, 0x56370d, 0x5637b2),
                         [("setle", "al"), ("add", "eax, 0x16b"), ("mov", "ecx, dword ptr [eax + 0x39fc]"),
                          ("je", "0x563716"), ("and", "edx, 0"), ("add", "edx, 0x248"), ("push", "0x21")])
        # The rotation fudger at field 0x1d0, named "rotation".
        self.assertEqual(self.at(0x4d0f52, 0x4d0f62, 0x4d0f69),
                         [("push", "0x786f38"), ("lea", "ecx, [ecx + eax + 0x1d0]"), ("call", "0x4ae3e2")])
        self.assertEqual(self.read(0x786f38, 9), b"rotation\x00")
        # XBallz::MoveFrameRect moves the rectangle by the change in the frame's projected top-left.
        self.assertEqual(self.at(0x485102), [("push", "ebp")])

    def test_a_fresh_baby_is_turned_at_once(self):
        # InitBabySprite puts the rotation fudger, the one at 0x1d0, at rand2(-32, 32) (VA 0x585c29-0x585c4b).
        self.assertEqual(self.at(0x585c29, 0x585c2b, 0x585c2d, 0x585c38, 0x585c44, 0x585c4b),
                         [("push", "0x20"), ("push", "-0x20"), ("call", "0x4f9165"), ("imul", "ecx, ecx, 0xb8"),
                          ("lea", "ecx, [edx + ecx + 0x1d0]"), ("call", "0x4ae3f7")])

    def test_slots_name_the_routines_of_the_locomotion_states(self):
        # CheckForCustomLocomoteConditions, which state 33 calls at a completed pop, the slot state 27 asks before it
        # fusses, and SetTargetLocation and MakeFocusRectBall, which a script's target sprite uses.
        for offset, target in ((0x6c0, 0x5644c3), (0x6b0, 0x564391), (0xd8, 0x4d8ee7), (0x130, 0x4d68d1)):
            self.assertEqual(struct.unpack("<I", self.read(BABY_VTABLE + offset, 4))[0], target, hex(offset))

    def test_the_walk_toward_a_toy(self):
        # The routines the goal that plays with a toy and its plans call (babyz/autonomous-play.md#walking-toward-a-toy):
        # FilterCryingForIt, AmIOKToDoStuff, FindPlayToy, GetNearestActionForCorePose, PetGetsTiredAndHungry,
        # RequestBabyVocalization, PickUpSprite3, SwatSprite1, IsSpriteAboveHorizon1, IsPointAboveHorizon1 and the
        # test of whether the baby can grasp.
        for offset, target in ((0x588, 0x551748), (0x8c8, 0x560933), (0x9f0, 0x5952d4), (0x994, 0x5942ad),
                               (0x8f0, 0x58bbc3), (0x5bc, 0x434cc7), (0x800, 0x52c6ba), (0x830, 0x52d2a5),
                               (0x46c, 0x5d68ce), (0x470, 0x5d691e), (0x62c, 0x44a0bb)):
            self.assertEqual(struct.unpack("<I", self.read(BABY_VTABLE + offset, 4))[0], target, hex(offset))
        # BabyGoalPlayWithSprite::Execute asks for sound PickFrom2(23, 111).
        self.assertEqual(self.at(0x54b106, 0x54b108, 0x54b10a), [("push", "0x6f"), ("push", "0x17"),
                                                                 ("call", "0x4f8f5f")])
        # BabyPlanPickUpSprite sets the angle tolerance to 32 and the screen area to 2.
        self.assertEqual(self.at(0x56f935, 0x56f9b4), [("mov", "dword ptr [eax + 0x4614], 0x20"),
                                                       ("mov", "dword ptr [ecx + 0x4618], 2")])
        # BabyPlanSwatSprite draws rand2(30, 50), sets the tolerance to 32 and the reach to two thirds of field 0x46b0.
        self.assertEqual(self.at(0x576c94, 0x576c96, 0x576c98, 0x576d53, 0x576d60, 0x576d66, 0x576d69),
                         [("push", "0x32"), ("push", "0x1e"), ("call", "0x4f9165"),
                          ("mov", "dword ptr [eax + 0x4614], 0x20"), ("mov", "eax, dword ptr [ecx + 0x46b0]"),
                          ("shl", "eax, 1"), ("mov", "ecx, 3")])

    def test_the_dirty_diaper_fuss_before_locomotion(self):
        # State 27 tests the sit flag or a 50 percent draw with status 1 and no held sprite. In area 1
        # the goal can still veto the reaction. Check the second diaper and sprite test before 695 as well.
        self.assertEqual(self.at(0x561174, 0x56117c, 0x561186, 0x56118c, 0x561198, 0x5611ab, 0x5611c4, 0x5611d1),
                         [("mov", "dl, byte ptr [ecx + 0x461c]"), ("jne", "0x5611d7"),
                          ("call", "dword ptr [edx + 0x160]"), ("cmp", "eax, 1"),
                          ("mov", "ecx, dword ptr [eax + 0x39fc]"), ("jne", "0x561511"),
                          ("cmp", "edx, 0x32"), ("je", "0x561511")])
        self.assertEqual(self.at(0x5611e3, 0x5611e9, 0x5611ec, 0x56121e, 0x561235, 0x561268, 0x56126e,
                                 0x561271, 0x56127a, 0x56128d, 0x561293, 0x5612a0),
                         [("call", "dword ptr [eax + 0x6b0]"), ("cmp", "eax, 1"), ("jne", "0x561511"),
                          ("mov", "cl, byte ptr [eax + 0x19]"), ("jne", "0x561511"),
                          ("call", "dword ptr [edx + 0x160]"), ("cmp", "eax, 1"), ("jne", "0x561484"),
                          ("mov", "ecx, dword ptr [eax + 0x39fc]"), ("jne", "0x561484"),
                          ("push", "0x2b7"), ("call", "dword ptr [eax + 0x8e8]")])
        # rand2(3, 6) * 14 updates, strength 25, priority 75, emotion 1 + percentChance(75).
        self.assertEqual(self.at(0x5612aa, 0x5612ac, 0x5612ae, 0x5612b6, 0x5612ba, 0x5612bc, 0x561315, 0x561317,
                                 0x56132a, 0x561338, 0x561371),
                         [("push", "6"), ("push", "3"), ("call", "0x4f9165"), ("imul", "eax, eax, 0xe"),
                          ("push", "0x19"), ("push", "0x4b"), ("push", "0x4b"), ("call", "0x555400"),
                          ("add", "eax, 1"), ("call", "0x5a24f0"), ("call", "dword ptr [edx + 0x10]")])
        module = PeFile(Path(GAME_DIR) / "Resource/BabyzRez.dll")
        specs = command_table(self.exe.data)
        sources = [(name, ScpFile(module.get("SCP", name), specs)) for name in ("BABY", "CU")]
        look = ["lookAtUser0"]
        motion = [["playAction2", 644, 1], look, ["playAction2", 2, 1]]
        self.assertEqual(metascripts(sources, FUSS_METASCRIPTS), {
            "695": [[look, ["playAction2", 630, 1], *motion, ["startBlockLoop1", ["rand2", 0, 2]],
                     look, ["playAction2", 104, 1], *motion, ["endBlock0"]]],
            "630": [[["playLayeredVocalAction3", action, 1, 0]] for action in (112, 113)],
            "104": [[["playLayeredVocalAction3", 112, 1, 0]]]})
        self.assertEqual(set(vocal_actions(sources, (112, 113))), {"112", "113"})
        groups, choices = fuss_groups(sources, sources[0][1])
        self.assertEqual(choices, ["fuss-644-0-"] * 3 + ["fuss-644-3-"])
        self.assertEqual(groups, [(prefix, 3, 3, [(frame, (1 << 24) if frame in cues else 0, False, ())
                                                for frame in frames])
                                  for prefix, frames, cues in (("fuss-644-0-", range(7205, 7227), (7206, 7214, 7222)),
                                                               ("fuss-644-3-", range(7227, 7242), (7228, 7235)))])

    def test_the_frames_move_the_baby_and_each_action_aligns_to_the_last(self):
        # After a frame PopScript moves the rectangle with MoveFrameRect, or a glued frame with MoveFrameRectBall
        # after CheckAlignment's correction of more than 6 either way.
        self.assertEqual(self.at(0x4e4e95, 0x4e4e9d, 0x4e4ea3, 0x4e4f74, 0x4e4fb0),
                         [("call", "0x4826b6"), ("cmp", "dword ptr [ebp - 0x30], 6"),
                          ("cmp", "dword ptr [ebp - 0x30], -6"), ("call", "0x485294"), ("call", "0x485102")])
        # glueScriptsBall1 and glueScripts0 glue the next frame, and endBlockAlign0 the first frame of a repeat, to the
        # ball that GetGlueBall gives.
        self.assertEqual(self.at(0x4e046e, 0x4e047b, 0x4e0483, 0x4e0494, 0x4e055f, 0x4e0570, 0x4e0575),
                         [("call", "0x4d48af"), ("push", "-1"), ("call", "0x4d48af"),
                          ("mov", "dword ptr [ebp - 0x44], ecx"), ("cmp", "dword ptr [ebp - 0x54], 0x40000012"),
                          ("call", "0x4d48af"), ("mov", "dword ptr [ebp - 0x44], eax")])
        # GetGlueBall's default, which Linez::SetValid takes from [Default Glue Ball] or else from key ball 1.
        self.assertEqual(self.at(0x4d490f, 0x4b8c7a, 0x4b8cb0, 0x4b8cc9),
                         [("mov", "edx, dword ptr [ecx + 0x3edc]"), ("cmp", "dword ptr [eax + 0x3edc], 0"),
                          ("mov", "ecx, dword ptr [eax + edx + 0xa88]"), ("mov", "dword ptr [edx + 0x3edc], eax")])
        # PushStoredAction ends each action with alignScripts0 and actionDone0, playAction2 pushes its action once for
        # each repeat, and alignScripts0 marks the next frame.
        self.assertEqual(self.at(0x4d8df9, 0x4d8dfe, 0x4dfb99, 0x4e03ba),
                         [("push", "0x40000001"), ("push", "0x40000003"), ("call", "dword ptr [eax + 0xc4]"),
                          ("mov", "byte ptr [edx + 0x33f8], 1")])
        # The marked frame moves with MoveFrameRect, takes CheckAlignment's correction and is glued by the default.
        self.assertEqual(self.at(0x4e37cc, 0x4e3808, 0x4e384e, 0x4e3856, 0x4e385c, 0x4e3910, 0x4e3939),
                         [("mov", "byte ptr [edx + 0x33f8], 0"), ("call", "0x485102"), ("call", "0x4826b6"),
                          ("cmp", "dword ptr [ebp - 0x30], 6"), ("cmp", "dword ptr [ebp - 0x30], -6"),
                          ("call", "0x4d48af"), ("call", "0x485294")])
        # CheckAlignment gives 0 when either frame has no heading, 9999.
        self.assertEqual(self.at(0x482778, 0x48278d), [("cmp", "dword ptr [ecx + edx*4], 0x270f")] * 2)
        # The baby's slots: PushStoredAction and UpdateFudgers.
        for offset, target in ((0xc4, 0x4d8c29), (0x198, 0x4e5b6b)):
            self.assertEqual(struct.unpack("<I", self.read(BABY_VTABLE + offset, 4))[0], target, hex(offset))
        # BABYMASTER has no [Default Glue Ball], and its key ball 1 is the chest, ball 10.
        sections = lnz_sections(PeFile(Path(GAME_DIR) / "Resource/BabyzRez.dll").get("LNZ", "BABYMASTER"))
        self.assertNotIn("default glue ball", sections)
        self.assertEqual(sections["key balls"][1].split(), ["10", "chest"])

    def test_the_location_clipping_keeps_the_baby_on_the_floor(self):
        # After the move PopScript calls DoLocationClipping while field 0x39dc is 0, and then SetDrawRect.
        self.assertEqual(self.at(0x4e5111, 0x4e5137, 0x4e5170),
                         [("cmp", "dword ptr [ecx + 0x39dc], 0"), ("call", "dword ptr [edx + 0x150]"),
                          ("call", "dword ptr [eax + 0x3c]")])
        # GetShouldIDoHorizon, the horizon at the rectangle's centre against its top, and the rectangle within 4 pixels
        # of the shell rectangle's left or right edge.
        self.assertEqual(self.at(0x4e70f0, 0x4e7162, 0x4e7168, 0x4e719e, 0x4e71a4, 0x4e71b2, 0x4e71ba),
                         [("call", "dword ptr [edx + 0x68]"), ("call", "dword ptr [edx + 0x78]"),
                          ("cmp", "dword ptr [ecx + 4], eax"), ("sub", "eax, dword ptr [edx + 0x5c0]"),
                          ("cmp", "eax, 5"), ("mov", "eax, dword ptr [ecx + 0x5c8]"), ("cmp", "eax, 5")])
        # The four paws, universal balls 6 to 9, each after its in-air flag.
        self.assertEqual(self.at(0x4e71de, 0x4e720e, 0x4e72a1, 0x4e72d0, 0x4e7363, 0x4e7392, 0x4e742b, 0x4e745a),
                         [("push", "8"), ("push", "6"), ("push", "0x10"), ("push", "7"), ("push", "0x20"),
                          ("push", "8"), ("push", "0x40"), ("push", "9")])
        # The shell rectangle's four edges.
        self.assertEqual(self.at(0x4e758f, 0x4e75f5, 0x4e765a, 0x4e76bf),
                         [("cmp", "eax, dword ptr [edx + 0x5c0]"), ("cmp", "eax, dword ptr [edx + 0x5c4]"),
                          ("cmp", "eax, dword ptr [edx + 0x5c8]"), ("cmp", "eax, dword ptr [edx + 0x5cc]")])
        # GetShouldIDoHorizon reads the shell byte 0x2b, baby byte 0x51ec and fields 0x5454 and 0x5444, and
        # GetIfPawIsInAir the frame's flags.
        self.assertEqual(self.at(0x58cc2e, 0x58cc57, 0x58cc81, 0x58ccb0, 0x4e7754, 0x4e776a),
                         [("mov", "cl, byte ptr [eax + 0x2b]"), ("mov", "cl, byte ptr [eax + 0x51ec]"),
                          ("mov", "ecx, dword ptr [eax + 0x5454]"), ("mov", "ecx, dword ptr [eax + 0x5444]"),
                          ("mov", "ax, word ptr [edx + 0xc]"), ("and", "edx, dword ptr [ebp + 8]")])
        # The baby's slots: DoLocationClipping, GetShouldIDoHorizon, MapFromUBall and GetIfPawIsInAir.
        for offset, target in ((0x150, 0x4e7031), (0x68, 0x58cc15), (0x154, 0x58b9c8), (0x158, 0x4e771f)):
            self.assertEqual(struct.unpack("<I", self.read(BABY_VTABLE + offset, 4))[0], target, hex(offset))

    def test_the_after_tilt(self):
        # The base -7 that XBallz::XBallz sets, which CalcAfterTilt reads with key ball 12 and lowers by a tenth of the
        # angle's distance from 64 or -64 (babyz/live-drawing.md#the-after-tilt).
        self.assertEqual(self.at(0x4839a6, 0x486fb3, 0x486fcc, 0x486fdf, 0x487177, 0x487189, 0x48719d, 0x4871aa),
                         [("mov", "dword ptr [edx + 0xbabc], 0xfffffff9"), ("mov", "ecx, dword ptr [eax + 0xbabc]"),
                          ("mov", "eax, 0xc"), ("cmp", "dword ptr [edx + eax + 0xa88], 0"), ("mov", "edx, 0x40"),
                          ("mov", "ecx, 0xa"), ("add", "eax, 0x40"), ("mov", "ecx, 0xa")])
        # GetCartesianCoordinates keeps the result as the tilt at ball state offset 0x4c while byte 0x50 is clear.
        self.assertEqual(self.at(0x4883d3, 0x4883fa, 0x488402),
                         [("mov", "cl, byte ptr [eax + 0x50]"), ("call", "0x486fa7"),
                          ("mov", "dword ptr [ecx + 0x4c], eax")])
        # BABYMASTER's key ball 12, the facer, is ball 32.
        sections = lnz_sections(PeFile(Path(GAME_DIR) / "Resource/BabyzRez.dll").get("LNZ", "BABYMASTER"))
        self.assertEqual(sections["key balls"][12].split(), ["32", "aftertilt", "facer", "ball"])

    def ordered(self, start, size, *patterns):
        """Asserts that the `size` bytes of the routine at `start` hold each byte pattern, given in hex, after the one
        before it."""
        body, at = self.read(start, size), 0
        for pattern in patterns:
            found = body.find(bytes.fromhex(pattern), at)
            self.assertGreaterEqual(found, 0, f"{start:#x} lacks {pattern}")
            at = found + 1

    def test_the_toys_a_walk_goes_to(self):
        # The toy's slots that the walk reads (babyz/autonomous-play.md#walking-toward-a-toy). GetRooted, slot 0x334 of
        # a sprite's table, answers false in AlpoSprite's and reads byte 0x452d in Sprite_Seed's.
        alpo, seed = 0x6daa8c, 0x6eec44
        self.assertEqual(struct.unpack("<I", self.read(alpo + 0x334, 4))[0], 0x419810)
        self.assertEqual(self.read(0x419810, 13), bytes.fromhex("558bec51894dfc32c08be55dc3"))
        self.assertEqual(struct.unpack("<I", self.read(seed + 0x334, 4))[0], 0x6a94e7)
        self.assertEqual(self.read(0x6a94e7 + 7, 9), bytes.fromhex("8b45fc8a802d450000"))
        # The baby's slots: GetSpriteLocation1, which calls the sprite's slot 0x40, XSprite::GetDrawPoint, and
        # GetAFavoriteSprite.
        for offset, target in ((0x420, 0x5d5961), (0x9c8, 0x5903f9)):
            self.assertEqual(struct.unpack("<I", self.read(BABY_VTABLE + offset, 4))[0], target, hex(offset))
        self.ordered(0x5d5961, 48, "ff5240")

    def test_the_pick_up(self):
        # PickUpSprite3 and SwatSprite1 ResetStack(0, 5) and enter states 36 and 47 (babyz/toys.md#playing-with-the-toy).
        for offset, target in ((0x800, 0x52c6ba), (0x830, 0x52d2a5), (0x49c, 0x5d7cea), (0x918, 0x58da55),
                               (0x170, 0x4d5f6d)):
            self.assertEqual(struct.unpack("<I", self.read(BABY_VTABLE + offset, 4))[0], target, hex(offset))
        self.assertEqual(self.read(0x52c830, 4), bytes.fromhex("6a056a00"))
        self.assertEqual(self.at(0x52c842, 0x52c847), [("push", "0x24"), ("call", "0x5885da")])
        self.assertEqual(self.read(0x52d35f, 4), bytes.fromhex("6a056a00"))
        self.assertEqual(self.at(0x52d371, 0x52d376), [("push", "0x2f"), ("call", "0x5885da")])
        # Step 4 of plan 23: the look mode, the resume step 0 and PickUpSprite3(sprite, 0, 0).
        self.ordered(0x56f854, 1100, "ff9214050000", "c7404c00000000", "ff9260080000", "6a006a00", "ff9200080000")
        # State 36 measures from universal ball 22 and takes a toy within 200 pixels by the angle to it.
        self.assertEqual(self.read(0x55c5ff, 16), bytes.fromhex("6a168b45e88b108b4de8ff9254010000"))
        self.assertEqual(self.read(0x55c809, 9), bytes.fromhex("817ddcc80000000f8f"))
        choice = self.read(0x55c866, 0x55c915 - 0x55c866)
        signed = [value - 256 if value > 127 else value
                  for value in (found[0] for found in re.findall(rb"\x83\x7d\xd0(.)[\x7c\x7e\x7f]", choice, re.DOTALL))]
        self.assertEqual(signed, [-90, -60, -60, -30, -30, -15, -15, 15, 15, 30, 30, 60])
        self.assertEqual([found[0] for found in re.findall(rb"\x83\x7d\xdc(.)\x7d", choice, re.DOTALL)], [50, 20])
        self.assertEqual([struct.unpack("<I", found)[0]
                          for found in re.findall(rb"\xc7[\x80-\x82]\x20\x54\x00\x00(.{4})", choice, re.DOTALL)],
                         [259, 259, 256, 247, 250, 253])
        # Its update: cue 2, the simulation with its limit of 30, AttachSprite, cue 0's second AttachSprite and the
        # step's status 3 or 4.
        self.assertEqual(self.read(0x55c97f, 6), bytes.fromhex("6a028b4de8e8"))
        self.assertEqual(self.read(0x55c9e3, 6), bytes.fromhex("ff9218090000"))
        self.assertEqual(self.read(0x55ca02, 5), bytes.fromhex("837dc41e7f"))
        self.assertEqual([self.read(address, 6) for address in (0x55ca87, 0x55ce2b)],
                         [bytes.fromhex("ff909c040000")] * 2)
        self.assertEqual([self.read(address, 2) for address in (0x55ce71, 0x55ce8f)], [b"\x6a\x03", b"\x6a\x04"])
        # MapFromUBall's table: universal balls 20, 22 and 23 are balls 119, 120 and 121.
        self.assertEqual([struct.unpack("<i", self.read(0x794694 + ball * 4, 4))[0] for ball in (20, 22, 23)],
                         [119, 120, 121])

    def test_the_swat(self):
        # Plan 38 draws rand2(30, 50), resumes at step 0, calls SwatSprite1 and compares GetDistanceToSprite1 with
        # field 0x46b0 (babyz/toys.md#playing-with-the-toy).
        self.ordered(0x576c4e, 1800, "6a326a1e", "c7414c00000000", "ff9030080000", "ff921c040000", "b0460000")
        # State 47 pushes action 422, tests universal ball 7 at cue 6 against the toy's rectangle widened by 20 and 10
        # and a percent below 90, gives a toy that is not rooted a velocity from a draw modulo 50 and 100 less half its
        # size, adjective 8, uses the toy, and pushes action 422 less one at a percent below 50.
        self.ordered(0x55f9d6, 0x2e1, "68a6010000", "6a068b4df8e8", "6a078b45f88b108b4df8ff9254010000", "83e814",
                     "83c114", "83ea0a", "83c00a", "83fa5a", "ff9234030000", "be32000000", "6a08", "ff9038020000",
                     "992bc2d1f8b9640000002bc8", "ff9274030000", "ff9254030000", "83fa32", "05a6010000")
        # ProjectPoint moves x back by the first table's value and y on by the second's, each times the length and
        # divided by 256 toward zero.
        self.ordered(0x4f8da1, 120, "904e7c00", "c1f808", "94527c00", "c1f808")

    def test_the_goal_draws_its_phase_for_a_held_toy(self):
        # BabyGoalPlayWithSprite::Execute reads the baby's control sprite at field 0x39fc and draws a percent below 75
        # and one below 90 for its phase, and for a toy it does not hold a percent below 20 for the swat, else plan 23.
        self.ordered(0x54ae20, 2600, "fc390000", "83fa4b", "83fa5a", "83fa14", "6a17")


if __name__ == "__main__":
    unittest.main()
