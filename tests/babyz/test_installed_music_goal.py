"""Compare the baby's reaction to music on the Babyz pages with a supplied Babyz installation
(babyz/autonomous-play.md#reacting-to-music).

Run with `BABYZ_GAME_DIR` set: `python -m unittest tests.babyz.test_installed_music_goal`. Each case decodes the
instructions at the addresses that `searchEventGoals` and `PLANS[7]` in `web/babyz/entry-playback.mjs` and the section
of the documentation cite, or reads the scripts and groups the preparer takes for the dance, so a different build fails
instead of passing silently. The dance and singing scripts also run against rebuilt files.
"""
import itertools
import os
from pathlib import Path
import struct
import unittest

from server.petz.assets import PeFile
from server.petz.scp import ScpFile, command_table
from tools.babyz.entry_animation import (LIFT_STATES, MUSIC_CUES, MUSIC_FOLLOW_UP, MUSIC_GROUPS, MUSIC_METASCRIPTS,
                                         MUSIC_MOVES, MUSIC_VOCAL, follow_up_groups, metascripts, table_groups,
                                         transition_action, vocal_actions)
from tools.babyz.program import EXECUTABLE, script_source

GAME_DIR = os.environ.get("BABYZ_GAME_DIR")
IMAGE_BASE = 0x400000
BABY_VTABLE = 0x6ce744
GOAL_MANAGER_VTABLE = 0x6c9b30
RECORD_PLAYER_VTABLE = 0x6d9b48
RECORD_VTABLE = 0x6da064


@unittest.skipUnless(GAME_DIR and (Path(GAME_DIR) / EXECUTABLE).is_file(),
                     "Set BABYZ_GAME_DIR to compare with a Babyz installation.")
class InstalledMusicGoalTests(unittest.TestCase):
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

    def slot(self, table, offset):
        return struct.unpack("<I", self.read(table + offset, 4))[0]

    def pose_actions(self, state):
        """GetNearestActionForCorePose's two actions for a script state from 2 to 66: the lift, for its argument 1, and
        the core pose, for 0 (case table at VA 0x59450a, its targets at 0x5944d2)."""
        case = self.read(0x59450a + state - 2, 1)[0]
        target, = struct.unpack("<I", self.read(0x5944d2 + 4 * case, 4))
        code = itertools.islice(self.decoder.disasm(self.read(target, 32), target), 7)
        return [int(ins.op_str.split(", ")[1], 0) for ins in code if ins.mnemonic == "mov"]

    def test_table_slots_name_the_routines_of_the_reaction(self):
        # EventMusic, AmIOKToDoStuff, GotPlayedWith, AreWeAsleep, WaitAndWatchSprite2, GetNearestActionForCorePose,
        # PlayScript3, RequestBabyVocalization, LocomoteToSprite1, ResetLocomoteVariables0, SetWhatICurrentlyWant and
        # IsSpriteInContainer1 of BabySprite.
        for offset, target in ((0x8b8, 0x5326a5), (0x8c8, 0x560933), (0x8cc, 0x560c66), (0x418, 0x58e202),
                               (0x840, 0x52d57e), (0x994, 0x5942ad), (0x814, 0x52cdf1), (0x5bc, 0x434cc7),
                               (0x7ec, 0x52c36c), (0x858, 0x52d84a), (0x608, 0x52fbd0), (0x460, 0x5d6528)):
            self.assertEqual(self.slot(BABY_VTABLE, offset), target, hex(offset))
        # DeleteAllGoalsBeyondIndex, SearchAndAddGoal, PlanSuccess, PlanFailure and SetupGoToStep of the goal manager.
        for offset, target in ((0x34, 0x5accfc), (0x3c, 0x5ad095), (0x54, 0x5ac328), (0x58, 0x5ac391),
                               (0x68, 0x5ae165)):
            self.assertEqual(self.slot(GOAL_MANAGER_VTABLE, offset), target, hex(offset))
        # GetRecordOnPlayer and GetPlaying of the Record Player, and GetMusicStyle of the record.
        self.assertEqual([self.slot(RECORD_PLAYER_VTABLE, 0x3f0), self.slot(RECORD_PLAYER_VTABLE, 0x3f4),
                          self.slot(RECORD_VTABLE, 0x3f0)], [0x554cd0, 0x639f25, 0x63bfcf])

    def test_event_17_deletes_the_goals_and_searches_context_0(self):
        # HandleEvents marks event 17 about a sprite whose adjective 2, its toy type, is 47 and calls EventMusic.
        self.assertEqual(self.at(0x530950, 0x53095a, 0x530960, 0x530965, 0x530f37),
                         [("push", "2"), ("call", "dword ptr [edx + 0x238]"), ("cmp", "eax, 0x2f"),
                          ("cmp", "dword ptr [ebp - 0x2c], 0x11"), ("call", "dword ptr [edx + 0x8b8]")])
        # An unfamiliar sprite is handled before the music, with only the event 38 camera check in between.
        self.assertEqual(self.at(0x530ecf, 0x530ed5, 0x530ed9, 0x530f10),
                         [("call", "dword ptr [edx + 0x8c0]"), ("cmp", "dword ptr [ebp - 0x2c], 0x26"),
                          ("jne", "0x530f06"), ("je", "0x530f3d")])
        # EventMusic calls DeleteAllGoalsBeyondIndex(-1, 0) when the active goal's priority lies below 100 and the baby
        # is awake.
        self.assertEqual(self.at(0x5326c3, 0x5326d1, 0x5326e0, 0x5326e2, 0x5326f8),
                         [("cmp", "dword ptr [eax + 0x38], 0x64"), ("call", "dword ptr [edx + 0x418]"), ("push", "0"),
                          ("push", "-1"), ("call", "dword ptr [edx + 0x34]")])
        # An event whose second sprite is the cursor, at 0x7c71a0, counts the baby as played with, and the search of
        # context 0 follows: SearchAndAddGoal(0, event, sprite, second sprite, flag).
        self.assertEqual(self.at(0x53100e, 0x531030, 0x531046, 0x531062),
                         [("cmp", "ecx, dword ptr [0x7c71a0]"), ("call", "dword ptr [eax + 0x8cc]"), ("push", "0"),
                          ("call", "dword ptr [eax + 0x3c]")])
        # The Record Player pushes event 17 as its song starts and event 13 while it plays with the empty sprite, at
        # 0x7c8c10, as their second sprite, so neither counts the baby as played with.
        self.assertEqual(self.at(0x639617, 0x639625, 0x639627, 0x639b3c, 0x639b4c, 0x639b4e),
                         [("mov", "edx, dword ptr [0x7c8c10]"), ("push", "0x11"), ("call", "0x5f4c66"),
                          ("mov", "edx, dword ptr [0x7c8c10]"), ("push", "0xd"), ("call", "0x5f4c66")])

    def test_the_filters_of_context_0_and_goal_27(self):
        # The filters of goals 4, 20 and 21 call AmIOKToDoStuff, and goal 23's after FilterCryingForIt. Goal 23 answers
        # the player at priority 25.
        self.assertEqual(self.at(0x543953, 0x547da1, 0x548327, 0x549fb6, 0x54a191, 0x54a664),
                         [*[("call", "dword ptr [edx + 0x8c8]")] * 3, ("call", "dword ptr [eax + 0x588]"),
                          ("call", "dword ptr [edx + 0x8c8]"), ("mov", "dword ptr [ebp - 0x1d8], 0x19")])
        # Goal 27's filter answers context 0 only, calls AmIOKToDoStuff, needs event 17 or 13 and a sprite of toy type
        # 47, and answers at priority 99 with weight 500.
        self.assertEqual(self.at(0x54c69c, 0x54c76c, 0x54c782, 0x54c788, 0x54c7fb, 0x54c801, 0x54c9e8, 0x54c9ee),
                         [("cmp", "dword ptr [ebp + 0xc], 0"), ("call", "dword ptr [edx + 0x8c8]"),
                          ("cmp", "dword ptr [ebp + 0x10], 0x11"), ("cmp", "dword ptr [ebp + 0x10], 0xd"),
                          ("call", "dword ptr [edx + 0x238]"), ("cmp", "eax, 0x2f"), ("mov", "dword ptr [eax], 0x63"),
                          ("mov", "dword ptr [ebp - 0x14], 0x1f4")])
        # Its Execute selects plan 7 at status 0, turns statuses 3 and 4 into 5 and leaves byte 0x15c clear.
        self.assertEqual(self.at(0x54cab2, 0x54cabe),
                         [("mov", "dword ptr [edx + 0x44], 7"), ("mov", "dword ptr [eax + 0x34], 5")])
        code = [(ins.mnemonic, ins.op_str) for ins in self.decoder.disasm(self.read(0x54ca89, 0x42), 0x54ca89)]
        self.assertEqual([instruction for instruction in code if "0x15c" in instruction[1]], [])

    def test_the_player_s_adjectives_0_and_34_and_the_tests_on_them(self):
        # ToySprite::InitToy passes kind 6 to InitAlpoSprite, slot +0x2c8 of the Record Player, which sets adjective 0
        # to it, and the AlpoSprite constructor sets each of the 39 adjectives to -1.
        self.assertEqual([self.slot(RECORD_PLAYER_VTABLE, 0x2c8), self.slot(RECORD_PLAYER_VTABLE, 0x3e8)],
                         [0x63ff03, 0x639d9b])
        self.assertEqual(self.at(0x6790fc, 0x67910f, 0x63ff1a, 0x63ff24, 0x63f1b2, 0x63f1c1),
                         [("push", "6"), ("call", "dword ptr [edx + 0x2c8]"), ("push", "0"),
                          ("call", "dword ptr [eax + 0x23c]"), ("cmp", "dword ptr [ebp - 0x10], 0x27"),
                          ("mov", "dword ptr [eax + edx*4 + 0x4348], 0xffffffff")])
        # The Record Player's InitToyExtraCode, slot +0x3e8, sets adjectives 2, 6 to 10, 19, 23, 24 and 26 with
        # SetAdjValue, slot +0x23c, and leaves adjectives 0 and 34 alone.
        code = list(self.decoder.disasm(self.read(0x639d9b, 0xd1), 0x639d9b))
        self.assertEqual([(int(code[index - 4].op_str, 0), int(code[index - 5].op_str, 0))
                          for index, instruction in enumerate(code)
                          if (instruction.mnemonic, instruction.op_str) == ("call", "dword ptr [edx + 0x23c]")],
                         [(2, 47), (6, 5), (7, 8), (8, 100), (9, 50), (10, 50), (19, 10), (23, 10), (24, 10), (26, 10)])
        # SetUsed clears the holder through SetGrabbing when a baby swats the player in the room.
        self.assertEqual([self.slot(RECORD_PLAYER_VTABLE, offset) for offset in (0x354, 0x290)], [0x638e2e, 0x642b58])
        self.assertEqual(self.at(0x638fcc), [("call", "dword ptr [edx + 0x290]")])
        # HandleEvents calls EventMusicalInstrument only for a sprite whose adjective 34 is above 0. Goal 22 refuses a
        # sprite whose adjective 34 is not, and goal 23 one whose adjective 34 is. Goal 4 refuses a sprite whose
        # adjective 0 is 4 or 5 before it asks AmIOKToDoStuff.
        self.assertEqual(self.at(0x530f3d, 0x530f4f, 0x530f76, 0x54930b, 0x549323, 0x549f1c, 0x549f34, 0x5438e1,
                                 0x5438eb, 0x5438f1, 0x543921),
                         [("push", "0x22"), ("jle", "0x530f7c"), ("call", "dword ptr [edx + 0x8bc]"), ("push", "0x22"),
                          ("jg", "0x54932c"), ("push", "0x22"), ("jle", "0x549f3d"), ("push", "0"),
                          ("call", "dword ptr [edx + 0x238]"), ("cmp", "eax, 4"), ("cmp", "eax, 5")])

    def test_plan_7_s_steps(self):
        # The jump table: counters 0, 1, 2, 4, 8, 10, 12, 14, 16, 20, 44 and 46 have code of their own, and every other
        # one up to 46 and any above it goes to the tail.
        self.assertEqual(self.at(0x56a657, 0x56a65e), [("cmp", "dword ptr [ebp - 0x1dc], 0x2e"), ("ja", "0x56b432")])
        cases = {0: 0x56a679, 1: 0x56a76a, 2: 0x56a8a1, 4: 0x56aacc, 8: 0x56ab03, 10: 0x56ac8d, 12: 0x56b0be,
                 14: 0x56b26b, 16: 0x56b2d1, 20: 0x56b31a, 44: 0x56b385, 46: 0x56b410}
        targets = [struct.unpack("<I", self.read(0x56b99f + 4 * case, 4))[0] for case in self.read(0x56b9d3, 47)]
        self.assertEqual(targets, [cases.get(counter, 0x56b432) for counter in range(47)])
        # Each Execute turns automatic talking off and sets the look mode to 1. Step 0 resets the locomotion variables,
        # sets the reach to 200 and byte 0x4629 and goes to the player.
        self.assertEqual(self.at(0x56a635, 0x56a63b, 0x56a645, 0x56a727, 0x56a730, 0x56a73d, 0x56a75f),
                         [("call", "dword ptr [eax + 0x524]"), ("push", "1"), ("call", "dword ptr [edx + 0x514]"),
                          ("call", "dword ptr [edx + 0x858]"), ("mov", "dword ptr [eax + 0x4608], 0xc8"),
                          ("mov", "byte ptr [ecx + 0x4629], 1"), ("call", "dword ptr [eax + 0x7ec]")])
        # Counter 1 asks once, at a percent draw below 5, for PickFrom3(23, 23, 111) and adds emotion 0 at priority 75
        # and strength 100 for 42 updates (EmotionToken::EmotionToken, VA 0x5a24f0), which the plan keeps at +0x50.
        self.assertEqual(self.at(0x56a76f, 0x56a790, 0x56a7a5, 0x56a7a7, 0x56a7ab, 0x56a7bc, 0x56a7c5, 0x56a7d0,
                                 0x56a7d2, 0x56a7d4, 0x56a822, 0x56a82e, 0x56a867, 0x56a86d),
                         [("mov", "dl, byte ptr [ecx + 0x8e]"), ("cmp", "edx, 5"), ("push", "0x6f"), ("push", "0x17"),
                          ("call", "0x4f8f9a"), ("call", "dword ptr [edx + 0x5bc]"),
                          ("mov", "byte ptr [eax + 0x8e], 1"), ("push", "0x2a"), ("push", "0x64"), ("push", "0x4b"),
                          ("push", "0"), ("call", "0x5a24f0"), ("call", "dword ptr [eax + 0x10]"),
                          ("mov", "dword ptr [ecx + 0x50], eax")])
        # Counter 2 asks the player of toy type 47 for its record and the record for its style: byte 0x90 for styles 0
        # and 1, field 0x28 for style 1 and byte 0x8d for style 2, which compares the energy with 50 and sets it to 10
        # at the draws below 50 and 10. A baby that dances and does not cry goes to step 8, and any other to step 44.
        self.assertEqual(self.at(0x56a8e3, 0x56a912, 0x56a945, 0x56a969, 0x56a988, 0x56a999, 0x56a9a5, 0x56a9e8,
                                 0x56aa01, 0x56aa23, 0x56aa41, 0x56aa6a, 0x56aa72, 0x56aa7f, 0x56aa88, 0x56aaa2,
                                 0x56aaaa, 0x56aac4),
                         [("cmp", "eax, 0x2f"), ("call", "dword ptr [edx + 0x3f0]"), ("cmp", "eax, 1"),
                          ("mov", "byte ptr [eax + 0x90], cl"), ("mov", "dword ptr [ecx + 0x28], eax"),
                          ("cmp", "eax, 2"), ("mov", "byte ptr [ecx + 0x8d], 1"),
                          ("cmp", "dword ptr [ebp - 0x1c], 0x32"), ("cmp", "edx, 0x32"), ("cmp", "edx, 0xa"),
                          ("push", "0xa"), ("call", "dword ptr [edx + 0x10]"), ("mov", "cl, byte ptr [eax + 0x90]"),
                          ("cmp", "dword ptr [edx + 0x5490], -1"), ("push", "0x2c"), ("call", "dword ptr [edx + 0x68]"),
                          ("push", "8"), ("call", "dword ptr [edx + 0x68]")])
        # Counter 8 plays the dance with PlayScript3, and counter 10 looks for the other babies. Counter 16 watches the
        # player with GetNearestActionForCorePose(0), and counter 20 rewards the baby and succeeds. Counter 44 sets the
        # resume step to 0 and plays 65 for a crying baby at a percent draw below 20 and 387 otherwise, and counter 46
        # goes back to step 44.
        self.assertEqual(self.at(0x56ac78, 0x56ace1, 0x56b2f9, 0x56b30f, 0x56b363, 0x56b37d, 0x56b388, 0x56b3a2,
                                 0x56b3b4, 0x56b3bd, 0x56b3c9, 0x56b408, 0x56b410, 0x56b42a),
                         [("call", "dword ptr [edx + 0x814]"), ("call", "dword ptr [eax + 0x508]"),
                          ("call", "dword ptr [eax + 0x994]"), ("call", "dword ptr [eax + 0x840]"),
                          ("call", "dword ptr [edx + 0x8dc]"), ("call", "dword ptr [edx + 0x54]"),
                          ("mov", "dword ptr [eax + 0x4c], 0"), ("cmp", "edx, 0x14"),
                          ("cmp", "dword ptr [ecx + 0x5490], -1"), ("mov", "dword ptr [ebp - 0x230], 0x41"),
                          ("mov", "dword ptr [ebp - 0x230], 0x183"), ("call", "dword ptr [edx + 0x814]"),
                          ("push", "0x2c"), ("call", "dword ptr [edx + 0x68]")])
        # Counter 10 plays step 8 again when there is no other baby, or when no other baby wins its percent draw below
        # 30, and goes to step 12, the dance together, for the first that wins.
        self.assertEqual(self.at(0x56acee, 0x56ad18, 0x56adce, 0x56ade1, 0x56adee, 0x56aefc, 0x56af16, 0x56afac,
                                 0x56afc6),
                         [("je", "0x56afac"), ("jge", "0x56afac"), ("call", "dword ptr [0x6c842c]"),
                          ("cmp", "edx, 0x1e"), ("je", "0x56afa7"), ("push", "0xc"), ("call", "dword ptr [edx + 0x68]"),
                          ("push", "8"), ("call", "dword ptr [edx + 0x68]")])

    def test_plan_7_chooses_a_playmate_and_repeats_the_watch_or_resumes_the_dance(self):
        # GetOtherChrzSprites and GetActiveGoalToken. GetIsBaby precedes the goal test.
        self.assertEqual(self.slot(BABY_VTABLE, 0x508), 0x5da8d6)
        self.assertEqual(self.slot(GOAL_MANAGER_VTABLE, 0xc), 0x5ac5ba)
        # GetActiveGoalToken returns slot zero even when the stored goal ID is empty.
        self.assertEqual(self.at(0x5ac5c1, 0x5ac5c3, 0x5ac5cc, 0x5ac5cf, 0x5ac5d4),
                         [("xor", "eax, eax"), ("imul", "eax, eax, 0x164"), ("mov", "edx, dword ptr [ecx + 0x14]"),
                          ("add", "eax, edx"), ("ret", "")])
        for step, code in ((10, 0x56ac8d), (12, 0x56b0be), (14, 0x56b26b)):
            case = self.read(0x56b9d3 + step, 1)[0]
            self.assertEqual(self.slot(0x56b99f, 4 * case), code)
        # GoalToken constructs PlanToken at +0x40. The flag at goal +0xcc is plan +0x8c,
        # regardless of the peer's plan ID. The winning partner goes into the link at +0x64.
        self.assertEqual(self.at(0x5a9f22, 0x5a9f25, 0x56ac81, 0x56ad6b, 0x56ad75, 0x56adab,
                                 0x56adb5, 0x56adc0, 0x56adc8, 0x56ae0a),
                         [("add", "ecx, 0x40"), ("call", "0x5a900f"), ("mov", "byte ptr [eax + 0x8c], 0"),
                          ("call", "dword ptr [eax + 0x1c]"), ("je", "0x56afa7"),
                          ("call", "dword ptr [eax + 0xc]"), ("je", "0x56afa7"),
                          ("mov", "dl, byte ptr [ecx + 0xcc]"), ("jne", "0x56afa7"), ("add", "ecx, 0x64")])
        # Step 12 resumes at 8 after interruption. Watch the partner with the sitting action from
        # GetNearestActionForCorePose(0). Replace the emotion with type 4 about the same partner.
        self.assertEqual(self.at(0x56b0c1, 0x56b0cb, 0x56b0d5, 0x56b0de, 0x56b0e8, 0x56b0fe, 0x56b11f,
                                 0x56b128, 0x56b12a, 0x56b12c, 0x56b135, 0x56b16a, 0x56b186, 0x56b195,
                                 0x56b1ce, 0x56b1d4),
                         [("mov", "dword ptr [eax + 0x4c], 8"), ("mov", "byte ptr [ecx + 0x8c], 1"),
                          ("mov", "eax, dword ptr [edx + 0x70]"), ("push", "0"),
                          ("call", "dword ptr [edx + 0x994]"), ("call", "dword ptr [edx + 0x840]"),
                          ("call", "dword ptr [eax + 0x18]"), ("push", "0x64"), ("push", "0xa"),
                          ("call", "0x4f9165"), ("push", "0x4b"), ("add", "ecx, 0x64"), ("push", "4"),
                          ("call", "0x5a24f0"), ("call", "dword ptr [eax + 0x10]"),
                          ("mov", "dword ptr [ecx + 0x50], eax")])
        self.assertEqual(self.at(0x56b27e, 0x56b28b, 0x56b28d, 0x56b2a7, 0x56b2af, 0x56b2c9),
                         [("cmp", "edx, 0x4b"), ("je", "0x56b2af"), ("push", "0xc"),
                          ("call", "dword ptr [eax + 0x68]"), ("push", "8"), ("call", "dword ptr [eax + 0x68]")])

    def test_plan_7_s_running_phase_and_clean_up(self):
        # The tail returns for another plan, runs phase 1 and fails the plan for a player in a container.
        self.assertEqual(self.at(0x56b438, 0x56b454, 0x56b478, 0x56b49b),
                         [("cmp", "ecx, dword ptr [eax + 4]"), ("cmp", "eax, 1"), ("call", "dword ptr [edx + 0x460]"),
                          ("call", "dword ptr [edx + 0x58]")])
        # In counters 9 and 45 the baby sings below 6 while it sings along, 2 while it dances and 1 while it listens:
        # sound 24 below 20, 25 below 7, 109 below 7 and else 379.
        self.assertEqual(self.at(0x56b4a6, 0x56b4af, 0x56b4be, 0x56b4cd, 0x56b4d7, 0x56b4da, 0x56b4e5, 0x56b52b,
                                 0x56b53c, 0x56b564, 0x56b575, 0x56b59a, 0x56b5ab, 0x56b5bf, 0x56b5cc),
                         [("cmp", "dword ptr [eax + 0x38], 9"), ("cmp", "dword ptr [ecx + 0x38], 0x2d"),
                          ("mov", "al, byte ptr [edx + 0x90]"), ("mov", "dl, byte ptr [ecx + 0x8f]"), ("and", "edx, 4"),
                          ("add", "edx, 2"), ("mov", "dword ptr [ebp - 0x1c0], 1"), ("cmp", "edx, 0x14"),
                          ("push", "0x18"), ("cmp", "edx, 7"), ("push", "0x19"), ("cmp", "edx, 7"), ("push", "0x6d"),
                          ("push", "0x17b"), ("call", "dword ptr [edx + 0x5bc]")])
        # A percent draw below 2 then takes the plan's emotion away and adds one of strength rand2(10, 100), emotion 10
        # after a lullaby and 0 otherwise, and sets byte 0x8f below 50 for a song to sing along to, below 0 otherwise.
        self.assertEqual(self.at(0x56b5e5, 0x56b613, 0x56b61c, 0x56b61e, 0x56b620, 0x56b67c, 0x56b686, 0x56b6d0,
                                 0x56b6d6, 0x56b844, 0x56b860, 0x56b86c),
                         [("cmp", "edx, 2"), ("call", "dword ptr [edx + 0x18]"), ("push", "0x64"), ("push", "0xa"),
                          ("call", "0x4f9165"), ("mov", "cl, byte ptr [eax + 0x8d]"), ("and", "ecx, 0xa"),
                          ("call", "dword ptr [edx + 0x10]"), ("mov", "dword ptr [ecx + 0x50], eax"),
                          ("and", "eax, 0x32"), ("cmp", "edx, dword ptr [ebp - 0x1cc]"),
                          ("mov", "byte ptr [ecx + 0x8f], al")])
        # In every counter of phase 1 but 17, in an update the shell's count divides by 14, a player of toy type 47
        # whose song no longer plays sends the plan to step 16.
        self.assertEqual(self.at(0x56b875, 0x56b88b, 0x56b8c8, 0x56b8f3, 0x56b902, 0x56b91c),
                         [("cmp", "dword ptr [edx + 0x38], 0x11"), ("mov", "ecx, 0xe"), ("cmp", "eax, 0x2f"),
                          ("call", "dword ptr [edx + 0x3f4]"), ("push", "0x10"), ("call", "dword ptr [edx + 0x68]")])
        # CleanUp removes the emotion and checks drama variable 4. Only a draw below its urgency reaches the
        # second draw. Below 50 on that draw, and only with no current want, it requests concept 104 at strength 25.
        self.assertEqual(self.at(0x56ba43, 0x56ba46, 0x56ba51, 0x56ba59, 0x56ba6c, 0x56ba6f, 0x56ba79,
                                 0x56ba7b, 0x56ba8e, 0x56ba91, 0x56ba9b, 0x56baa0, 0x56baa7, 0x56baa9, 0x56baab,
                                 0x56bab5),
                         [("call", "dword ptr [edx + 0x18]"), ("push", "4"), ("call", "0x453851"),
                          ("call", "dword ptr [0x6c842c]"), ("cmp", "edx, dword ptr [ebp - 4]"), ("setl", "al"),
                          ("je", "0x56babb"), ("call", "dword ptr [0x6c842c]"), ("cmp", "edx, 0x32"),
                          ("setl", "al"), ("je", "0x56babb"), ("cmp", "dword ptr [ecx + 0x74cc], -1"),
                          ("jne", "0x56babb"), ("push", "0x19"), ("push", "0x68"), ("call", "dword ptr [eax + 0x608]")])
        # SetWhatICurrentlyWant writes the concept, strength and frame and marks drama variable 4.
        self.assertEqual(self.at(0x52fbdd, 0x52fbe9, 0x52fbfe, 0x52fc04, 0x52fc0f),
                         [("mov", "dword ptr [eax + 0x74cc], ecx"), ("mov", "dword ptr [edx + 0x74d0], eax"),
                          ("mov", "dword ptr [ecx + 0x74d4], eax"), ("push", "4"), ("call", "0x453870")])

    def test_plan_7_answers_a_cry_for_music_before_a_want(self):
        # Both constructors give the sprite concept 104. GetWordConceptIndex reads this field.
        for table in (RECORD_PLAYER_VTABLE, RECORD_VTABLE):
            self.assertEqual(self.slot(table, 0x240), 0x40f570)
        self.assertEqual(self.at(0x638d12, 0x63adcd, 0x40f57a),
                         [("mov", "dword ptr [edx + 0x3e08], 0x68"), ("mov", "dword ptr [eax + 0x3e08], 0x68"),
                          ("mov", "eax, dword ptr [eax + 0x3e08]")])
        # Step 0 checks the player's concept before locomotion. A matching cry takes substate 4 and skips
        # the want test. Otherwise GotWhatICurrentlyWant clears a matching want without setting another.
        self.assertEqual([self.slot(BABY_VTABLE, offset) for offset in (0x5e8, 0x5ec, 0x60c, 0x610)],
                         [0x52fa05, 0x52fa4d, 0x52fc1a, 0x52fc56])
        self.assertEqual(self.at(0x56a69f, 0x56a6ae, 0x56a6bb, 0x56a6c5, 0x56a6cb, 0x56a6f3, 0x56a702, 0x56a70f,
                                 0x56a719, 0x56a727),
                         [("call", "dword ptr [edx + 0x240]"), ("call", "dword ptr [edx + 0x5e8]"), ("je", "0x56a6cd"),
                          ("call", "dword ptr [edx + 0x5ec]"), ("jmp", "0x56a71f"), ("call", "dword ptr [edx + 0x240]"),
                          ("call", "dword ptr [edx + 0x60c]"), ("je", "0x56a71f"), ("call", "dword ptr [edx + 0x610]"),
                          ("call", "dword ptr [edx + 0x858]")])
        self.assertEqual(self.at(0x52fa11, 0x52fa1d, 0x52fa2f, 0x52fa63, 0x52fc26, 0x52fc38, 0x52fc60),
                         [("cmp", "dword ptr [eax + 0x5490], -1"), ("cmp", "dword ptr [ecx + 0x54b0], -1"),
                          ("cmp", "eax, dword ptr [ebp + 8]"), ("mov", "dword ptr [ecx + 0x5494], 4"),
                          ("cmp", "dword ptr [eax + 0x74cc], -1"), ("cmp", "edx, dword ptr [ebp + 8]"),
                          ("mov", "dword ptr [eax + 0x74cc], 0xffffffff")])

    def test_the_core_pose_of_the_watch_and_the_lift_of_the_dance_s_states(self):
        # GetNearestActionForCorePose(0) gives action 1 in states 2, 10, 22 and 29, 2 in states 3, 13, 16 and 25, 3 in
        # states 4 and 5, 283 in states 23 and 61, 525 in state 52 and 529 in state 55, and other actions in the states
        # the page takes action 2 for.
        poses = {2: 1, 10: 1, 22: 1, 29: 1, 3: 2, 13: 2, 16: 2, 25: 2, 4: 3, 5: 3, 23: 283, 61: 283, 52: 525, 55: 529,
                 9: 36, 11: 36, 12: 36, 14: 36, 7: 262, 31: 262, 59: 262, 27: 356, 41: 356, 50: 356, 58: 356, 42: 433,
                 46: 433, 47: 473, 64: 473, 65: 473, 66: 473, 53: 516, 54: 521, 35: 650}
        self.assertEqual({state: self.pose_actions(state)[1] for state in poses}, poses)
        # The ordinary dance draws on the floor poses. The disco moves all use the standing lift.
        for state in (22, 61, 64, 65, 66):
            self.assertEqual(self.pose_actions(state)[0], self.pose_actions(LIFT_STATES[state])[0], state)


@unittest.skipUnless(GAME_DIR, "Set BABYZ_GAME_DIR to rebuilt Babyz files or an installation.")
class RebuiltMusicGoalTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        game = Path(GAME_DIR)
        module = PeFile(game / "Resource/BabyzRez.dll")
        specs = command_table(script_source(game))
        cls.master = ScpFile(module.get("SCP", "BABY"), specs)
        cls.sources = [("BABY", cls.master), ("CU", ScpFile(module.get("SCP", "CU"), specs))]

    def test_the_dance_s_metascripts_moves_and_groups(self):
        scripts = metascripts(self.sources, MUSIC_METASCRIPTS)
        self.assertEqual(sorted(scripts, key=int), sorted(map(str, MUSIC_METASCRIPTS), key=int))
        # 382 plays 378 at a chance of 66 and 381 otherwise. Each of their scripts plays one move again and again,
        # rand2(4, 8) times but the last of 381 rand2(8, 16), with 380, 12 and 13 between.
        self.assertEqual(scripts["382"], [[["startBlockChance1", 66], ["playAction2", 378, 1], ["endBlock0"],
                                           ["startBlockElse0"], ["playAction2", 381, 1], ["endBlock0"]]])
        moves = lambda script: [op[1] for op in script if op[0] == "playAction2" and op[1] not in (12, 13, 380)]
        self.assertEqual([moves(script) for script in scripts["378"]], [[43, 60, 44], [600], [46, 64, 47], [603]])
        self.assertEqual([moves(script) for script in scripts["381"]],
                         [[16], [375], [269], [370], [295], [63], [543], [614]])
        self.assertEqual([script[0] for script in [*scripts["378"], *scripts["381"]]],
                         [["startBlockLoop1", ["rand2", 4, 8]]] * 11 + [["startBlockLoop1", ["rand2", 8, 16]]])
        # 387 sits with action 3 or 2, and 65 plays action 114 and the vocal metascript 66.
        self.assertEqual([[op[1] for op in script if op[0] == "playAction2"] for script in scripts["387"]],
                         [[13, 3, 3], [13, 2, 2]])
        self.assertEqual([[op[:2] for op in script if op[0] in ("playAction2", "playVocalAction2")]
                          for script in scripts["65"]],
                         [[["playAction2", 114], ["playAction2", 2], ["playVocalAction2", 66], ["playAction2", 2],
                           ["playAction2", 2]],
                          [["playAction2", 114], ["playVocalAction2", 66], ["playAction2", 2],
                           ["playVocalAction2", 66], ["playAction2", 2], ["playAction2", 2]]])
        # BuildTransition takes each move that is a transition between its group's states.
        for action, prefix in MUSIC_MOVES.items():
            start, end = map(int, prefix.split("-")[1:3])
            self.assertEqual(transition_action(self.master, start, end), action, prefix)
        self.assertEqual({(start, end): transition_action(self.master, start, end)
                          for _, action, start, end, *_ in MUSIC_GROUPS if action is None},
                         {(2, 22): 267, (22, 2): 269, (3, 16): 61, (16, 3): 63, (3, 55): 527, (55, 3): 543,
                          (23, 61): 613, (61, 23): 615})
        # Every group plays to its end: 177 frames, and 68 of follow-up 696.
        groups, actions = table_groups(self.sources, self.master, {}, MUSIC_GROUPS, cues=MUSIC_CUES)
        self.assertEqual({prefix: len(frames) for prefix, _, _, frames in groups},
                         {"music-60-": 16, "music-600-0-": 11, "music-600-1-": 10, "music-600-2-": 13,
                          "music-600-3-": 13, "music-603-0-": 16, "music-603-1-": 13, "music-2-22-": 8,
                          "music-22-2-": 8, "music-3-16-": 9, "music-16-3-": 9, "music-3-55-": 6, "music-55-3-": 8,
                          "music-23-61-": 6, "music-614-0-": 13, "music-614-1-": 9, "music-61-23-": 9})
        self.assertEqual(sorted(actions), ["60", "600", "603", "614"])
        moves, move_actions = follow_up_groups(self.sources, self.master, MUSIC_FOLLOW_UP)
        self.assertEqual({prefix: len(frames) for prefix, _, _, frames in moves},
                         {"follow-43-0-": 11, "follow-43-1-": 11, "follow-375-0-": 11, "follow-2-10-": 8,
                          "follow-10-2-": 9, "follow-2-29-": 7, "follow-29-2-": 11})
        self.assertEqual(move_actions, {"43": ["follow-43-0-", "follow-43-1-"], "375": ["follow-375-0-"]})
        # The sound the baby sings when no other is drawn, action 379, has 17 scripts.
        vocal = vocal_actions(self.sources, MUSIC_VOCAL)
        self.assertEqual({action: len(found) for action, found in vocal.items()}, {"379": 17})


if __name__ == "__main__":
    unittest.main()
