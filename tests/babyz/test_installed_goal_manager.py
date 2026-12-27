"""Compare the baby's goal manager on the Babyz pages with a supplied Babyz installation (babyz/autonomous-play.md).

Run with `BABYZ_GAME_DIR` set: `python -m unittest tests.babyz.test_installed_goal_manager`. Each case decodes the
instructions at the addresses that `createGoalManager` in `web/babyz/entry-playback.mjs` and the goal manager section of
the documentation cite, so a different build fails instead of passing silently.
"""
import os
from pathlib import Path, PureWindowsPath
import struct
import unittest

from server.petz.assets import PeFile
from server.petz.scp import ScpFile, command_table
from tools.babyz.entry_animation import (BABBLE_ACTIONS, CRY_ACTIONS, CRY_METASCRIPTS, CRY_REQUESTS, FOLLOW_UP_GROUPS,
                                         FOLLOW_UPS, IDLE_GROUPS, PHONEME_ACTIONS, POOP_LAYERED, POOP_METASCRIPTS,
                                         POOP_TRANSITION, SPEECH_ACTIONS, VOCAL_ACTIONS, add_child_voice, chair_frames,
                                         cry_groups, follow_up_groups, metascripts, poop_groups, transition_action,
                                         vocal_actions)
from tools.babyz.nursery_browser import SOUND_LIBRARIES, sound_bank
from tools.babyz.nursery_inventory import sound_paths

GAME_DIR = os.environ.get("BABYZ_GAME_DIR")
IMAGE_BASE = 0x400000
BABY_VTABLE = 0x6ce744
CURSOR_VTABLE = 0x6d034c
GOAL_MANAGER_VTABLE = 0x6c9b30


@unittest.skipUnless(GAME_DIR, "Set BABYZ_GAME_DIR to compare the goal manager with a Babyz installation")
class InstalledGoalManagerTests(unittest.TestCase):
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

    def slot(self, table, offset):
        return struct.unpack("<I", self.read(table + offset, 4))[0]

    def test_table_slots_name_the_goal_manager_and_baby_routines(self):
        # GetActiveGoalToken, AddGoal, UpdateGoals, ClearGoal, CopyGoal, DeleteGoal, PrintOutGoals, SetGoalProcessing,
        # DeleteAllGoalsBeyondIndex, TrimGoals, UpdatePlan, PlanSuccess, PlanFailure, SetPlanStepStatus,
        # AdvanceToNextStep, MoveToPhase and SetupGoToStep.
        for offset, target in ((0xc, 0x5ac5ba), (0x10, 0x5ab607), (0x14, 0x5ab1f2), (0x1c, 0x5ab5a4), (0x20, 0x5ab5d2),
                               (0x24, 0x5ac299), (0x28, 0x5ac5f7), (0x2c, 0x5acb05), (0x34, 0x5accfc), (0x38, 0x5acd8c),
                               (0x50, 0x5adee4), (0x54, 0x5ac328), (0x58, 0x5ac391), (0x5c, 0x5ac2fb), (0x60, 0x5ae0d9),
                               (0x64, 0x5ae12a), (0x68, 0x5ae165)):
            self.assertEqual(self.slot(GOAL_MANAGER_VTABLE, offset), target, hex(offset))
        # GenerateNewGoal, MaybeAddPauseGoal, CleanUpAfterPreviousGoal, FilterGoal, DispatchGoals, DispatchPlans,
        # AreWeAsleep, IsSpriteInContainer1 and ResumeAfterHeld of BabySprite.
        for offset, target in ((0x3d8, 0x453c16), (0x3dc, 0x555599), (0x3e0, 0x5561f6), (0x3e4, 0x5606ba),
                               (0x3f8, 0x555551), (0x3fc, 0x57de11), (0x418, 0x58e202), (0x460, 0x5d6528),
                               (0x66c, 0x53dfd9)):
            self.assertEqual(self.slot(BABY_VTABLE, offset), target, hex(offset))

    def test_putting_a_toy_in_the_chest_can_remove_goals_by_trait_two(self):
        # ToySprite calls AlpoSprite::AddInHostExtraCode. A former holder and the travelling
        # chest's Host are required for PushEventToAllChrz(1, toy, former holder, NULL).
        self.assertEqual(self.at(0x67a139, 0x641cc8, 0x641cd5, 0x641cdd, 0x641cee, 0x641d12, 0x641d2a, 0x641d2c),
                         [("call", "0x641cbc"), ("mov", "ecx, dword ptr [eax + 0x44f0]"), ("je", "0x641d34"),
                          ("mov", "eax, dword ptr [0x7c905c]"), ("add", "ecx, 0x3b50"), ("je", "0x641d34"),
                          ("push", "1"), ("call", "0x5f4c66")])
        # HandleEvents tests event 1 and IsThisAPet, then percentChance(MapTraitToRange(2, 75, 50)).
        self.assertEqual(self.slot(BABY_VTABLE, 0x4f8), 0x5da6bd)
        self.assertEqual(self.at(0x53075a, 0x530776, 0x530789, 0x53078b, 0x53078d, 0x53079d, 0x5307b2, 0x5307bf, 0x5307fc),
                         [("cmp", "dword ptr [ebp - 0x2c], 1"), ("call", "dword ptr [edx + 0x340]"),
                          ("push", "0x32"), ("push", "0x4b"), ("push", "2"), ("call", "dword ptr [edx + 0x4f8]"),
                          ("call", "dword ptr [edx + 0x394]"), ("jne", "0x5307fe"), ("je", "0x53085b")])
        # GetBehavioralAttitude and Update. For descending limits, subtract the fraction
        # from 1, multiply by the span and truncate before adding the smaller limit.
        self.assertEqual(self.at(0x5da702, 0x5da70a, 0x5da720, 0x5da724, 0x5da78b, 0x5da7a1, 0x5da7a7,
                                 0x5da7b0, 0x5da7b6, 0x5da7bb),
                         [("call", "0x5b599b"), ("call", "0x5e20c6"), ("add", "ecx, dword ptr [ebp - 0x18]"),
                          ("call", "0x5da751"), ("fdiv", "qword ptr [0x6c9df0]"), ("fld", "qword ptr [0x6caee8]"),
                          ("fsub", "qword ptr [ebp - 8]"), ("fmul", "qword ptr [ebp - 0x10]"),
                          ("call", "0x6b4fe4"), ("add", "eax, dword ptr [ebp + 0xc]")])
        self.assertEqual([struct.unpack("<d", self.read(a, 8))[0] for a in (0x6c9df0, 0x6caee8)], [100, 1])
        # DeleteAllGoalsWithSprite then MaybeAddPauseGoal(-1, NULL). Compare both goal
        # and plan sprites before DeleteGoal shifts all later slots up.
        self.assertEqual(self.slot(GOAL_MANAGER_VTABLE, 0x30), 0x5acb98)
        self.assertEqual(self.at(0x53081e, 0x530821, 0x530823, 0x530833, 0x5acbcc, 0x5acc4c, 0x5acc71,
                                 0x5acc95, 0x5accba, 0x5accde),
                         [("call", "dword ptr [edx + 0x30]"), ("push", "0"), ("push", "-1"),
                          ("call", "dword ptr [edx + 0x3dc]"), ("call", "dword ptr [edx + 0x460]"),
                          ("mov", "eax, dword ptr [edx + eax + 0x14]"), ("mov", "edx, dword ptr [ecx + edx + 0x24]"),
                          ("mov", "ecx, dword ptr [eax + ecx + 0x54]"), ("mov", "eax, dword ptr [edx + eax + 0x64]"),
                          ("call", "dword ptr [edx + 0x24]")])

    def test_update_goals_draws_starts_resumes_and_deletes(self):
        # With processing on, an empty slot 0 calls GenerateNewGoal, and an active goal at 60 or 50 returns to 75.
        self.assertEqual(self.at(0x5ab201, 0x5ab21b, 0x5ab230),
                         [("mov", "cl, byte ptr [eax + 0x20]"), ("cmp", "dword ptr [ecx + edx + 4], -1"),
                          ("call", "dword ptr [eax + 0x3d8]")])
        self.assertEqual(self.at(0x5ab246, 0x5ab25b, 0x5ab270),
                         [("cmp", "dword ptr [eax + ecx + 0x38], 0x3c"), ("cmp", "dword ptr [eax + ecx + 0x38], 0x32"),
                          ("mov", "dword ptr [eax + ecx + 0x38], 0x4b")])
        # A goal at status 0 initializes its plan token. One at status 2 takes status 1, its plan's step from the resume
        # field 0x8c unless that is -1, and plan status 2.
        self.assertEqual(self.at(0x5ab32b, 0x5ab331, 0x5ab35d),
                         [("cmp", "dword ptr [ebp - 0x2c], 0"), ("cmp", "dword ptr [ebp - 0x2c], 2"),
                          ("call", "dword ptr [eax + 4]")])
        self.assertEqual(self.at(0x5ab415, 0x5ab42b, 0x5ab458, 0x5ab46a),
                         [("mov", "dword ptr [edx + eax + 0x34], 1"), ("cmp", "dword ptr [edx + eax + 0x8c], -1"),
                          ("mov", "dword ptr [esi + ecx + 0x78], edx"), ("mov", "dword ptr [edx + eax + 0x74], 2")])
        # A status other than 1 runs the goal's Execute through DispatchGoals, and status 0 becomes 1.
        self.assertEqual(self.at(0x5ab480, 0x5ab4b9, 0x5ab4d8, 0x5ab4ed),
                         [("cmp", "dword ptr [edx + eax + 0x34], 1"), ("call", "dword ptr [edx + 0x3f8]"),
                          ("cmp", "dword ptr [edx + eax + 0x34], 0"), ("mov", "dword ptr [edx + eax + 0x34], 1")])
        # Status 5: DeleteGoal(0, 1), MaybeAddPauseGoal and UpdateGoals again. Status 1: UpdatePlan.
        self.assertEqual(self.at(0x5ab503, 0x5ab534, 0x5ab536, 0x5ab540, 0x5ab559, 0x5ab567),
                         [("cmp", "dword ptr [edx + eax + 0x34], 5"), ("push", "1"), ("push", "0"),
                          ("call", "dword ptr [eax + 0x24]"), ("call", "dword ptr [edx + 0x3dc]"),
                          ("call", "dword ptr [edx + 0x14]")])
        self.assertEqual(self.at(0x5ab57a, 0x5ab58f, 0x5ab59c),
                         [("cmp", "dword ptr [edx + eax + 0x34], 1"), ("lea", "eax, [edx + eax + 0x40]"),
                          ("call", "dword ptr [edx + 0x50]")])

    def test_update_plan_counts_seconds_and_moves_between_phases(self):
        # The plan's seconds and its step's seconds since the shell counts at 0x44 and 0x48, 14 updates a second.
        self.assertEqual(self.at(0x5adeff, 0x5adf05, 0x5adf0b, 0x5adf15, 0x5adf26, 0x5adf34),
                         [("mov", "ecx, dword ptr [edx + 0x67c]"), ("sub", "ecx, dword ptr [eax + 0x44]"),
                          ("mov", "ecx, 0xe"), ("mov", "dword ptr [edx + 0x3c], eax"),
                          ("sub", "eax, dword ptr [ecx + 0x48]"), ("mov", "dword ptr [edx + 0x40], eax")])
        # The switch on the plan status: 0 starts step 0, 2 resumes or restarts the step's phase 0, 3 and 4 move to
        # phases 2 and 3, and 5 advances to the next step with status 1 and no resume step.
        table = struct.unpack("<6I", self.read(0x5ae0c1, 24))
        self.assertEqual(table, (0x5adf9f, 0x5ae047, 0x5adfae, 0x5adffe, 0x5ae011, 0x5ae024))
        self.assertEqual(self.at(0x5adfa2, 0x5adfb1, 0x5adfbb, 0x5adfeb, 0x5adff9),
                         [("mov", "dword ptr [eax + 0x38], 0"), ("mov", "dword ptr [ecx + 0x34], 1"),
                          ("cmp", "dword ptr [edx + 0x4c], -1"), ("push", "0"), ("call", "dword ptr [eax + 0x64]")])
        self.assertEqual(self.at(0x5adffe, 0x5ae011, 0x5ae030, 0x5ae036, 0x5ae040),
                         [("push", "2"), ("push", "3"), ("call", "dword ptr [eax + 0x60]"),
                          ("mov", "dword ptr [ecx + 0x34], 1"), ("mov", "dword ptr [edx + 0x4c], 0xffffffff")])
        # DispatchPlans runs the step, and a step in phase 0 moves to phase 1.
        self.assertEqual(self.at(0x5ae05b, 0x5ae067, 0x5ae076, 0x5ae078, 0x5ae086),
                         [("call", "dword ptr [edx + 0x3fc]"), ("and", "ecx, 0x80000003"), ("jne", "0x5ae089"),
                          ("push", "1"), ("call", "dword ptr [edx + 0x64]")])

    def test_steps_advance_move_and_restart(self):
        # AdvanceToNextStep adds 4 less the phase and restarts the step's count. MoveToPhase adds the phase less the
        # current one. SetupGoToStep restarts the count for another step, sets status 2 and no resume step, and runs
        # UpdatePlan.
        self.assertEqual(self.at(0x5ae0f3, 0x5ae0f8, 0x5ae117, 0x5ae11d),
                         [("mov", "edx, 4"), ("sub", "edx, ecx"), ("mov", "dword ptr [eax + 0x48], edx"),
                          ("mov", "dword ptr [eax + 0x40], 0")])
        self.assertEqual(self.at(0x5ae146, 0x5ae149), [("mov", "edx, dword ptr [ebp + 0xc]"), ("sub", "edx, ecx")])
        self.assertEqual(self.at(0x5ae18f, 0x5ae1a2, 0x5ae1b5, 0x5ae1bb, 0x5ae1c5, 0x5ae1d8),
                         [("cmp", "ecx, eax"), ("mov", "dword ptr [eax + 0x48], edx"),
                          ("mov", "dword ptr [ecx + 0x38], edx"), ("mov", "dword ptr [eax + 0x34], 2"),
                          ("mov", "dword ptr [ecx + 0x4c], 0xffffffff"), ("call", "dword ptr [edx + 0x50]")])

    def test_hoarding_needs_grasp_seven_and_a_small_toy_away_from_the_collection_point(self):
        self.assertEqual(self.slot(0x6cdf60, 0xc), 0x546294)
        # Ordinary search, no crying, awake and well enough to play, grasp at least 7, energy at least 25.
        self.assertEqual(self.at(0x546316, 0x546326, 0x546337, 0x546355, 0x546407, 0x546411, 0x54641a, 0x54641e),
                         [("cmp", "dword ptr [ebp + 0xc], 3"), ("cmp", "dword ptr [ecx + 0x5490], -1"),
                          ("call", "dword ptr [eax + 0x418]"), ("call", "dword ptr [edx + 0x8c8]"), ("push", "3"),
                          ("call", "dword ptr [edx + 0x624]"), ("cmp", "dword ptr [ebp - 0x20], 7"), ("jge", "0x546427")])
        self.assertEqual(self.at(0x546427, 0x546435, 0x54643b, 0x54643e, 0x5467a0, 0x5467a6),
                         [("push", "0"), ("call", "dword ptr [edx + 0x84c]"), ("cmp", "eax, 0x19"), ("jge", "0x546447"),
                          ("mov", "dword ptr [ecx], 0x4b"), ("mov", "dword ptr [ebp - 0x14], 0x32")])
        # InitBabySprite and SwitchToNewEnvironment both keep GetHaulToPoint's result.
        self.assertEqual(self.slot(BABY_VTABLE, 0x9b4), 0x58ef20)
        self.assertEqual(self.at(0x583dc3, 0x583dd4, 0x583dda, 0x58e90b, 0x58e919, 0x58e91f),
                         [("call", "dword ptr [edx + 0x9b4]"), ("mov", "dword ptr [eax + 0x51a8], ecx"),
                          ("mov", "dword ptr [eax + 0x51ac], edx")] * 2)
        self.assertEqual(self.at(0x58ef29, 0x58ef42, 0x58ef52, 0x58ef56, 0x58ef7c, 0x58ef8d, 0x58ef94, 0x58ef98),
                         [("mov", "dword ptr [ebp - 4], 0x64"), ("sub", "ecx, dword ptr [ebp - 4]"),
                          ("add", "eax, dword ptr [ebp - 4]"), ("call", "0x4f9165"), ("call", "dword ptr [edx + 0x78]"),
                          ("sub", "ecx, dword ptr [ebp - 4]"), ("add", "edx, 0x19"), ("call", "0x4f9165")])
        # GetHoardingSprite matches kind 6 and size <= 99, then takes a random toy beyond 100.
        self.assertEqual(self.slot(BABY_VTABLE, 0x9b0), 0x58ea40)
        self.assertEqual(self.at(0x58eb2f, 0x58eb39, 0x58eb43, 0x58eb87, 0x58eb91, 0x58eb9b),
                         [("mov", "dword ptr [ebp - 0x94], 6"), ("mov", "dword ptr [ebp - 0x90], 0"),
                          ("mov", "dword ptr [ebp - 0x8c], 0"), ("mov", "dword ptr [ebp - 0xa0], 0x63"),
                          ("mov", "dword ptr [ebp - 0x9c], 2"), ("mov", "dword ptr [ebp - 0x98], 8")])
        self.assertEqual(self.at(0x58ec51, 0x58ec6c, 0x58ec72, 0x58ec75, 0x58ecb6, 0x58edad, 0x58edb3, 0x58edb7),
                         [("call", "dword ptr [eax + 0x420]"), ("call", "dword ptr [edx + 0x954]"), ("cmp", "eax, 0x64"),
                          ("jle", "0x58ecad"), ("jg", "0x58edad"), ("call", "dword ptr [0x6c842c]"), ("sar", "eax, 2"),
                          ("idiv", "dword ptr [ebp - 0x58]")])

    def test_hoarding_can_collect_a_small_toy_from_the_cursor(self):
        # GetHoardingSprite asks the current Area for the direct list. RunClicks
        # leaves a grabbed toy there (0x640643–0x640745).
        self.assertEqual(self.at(0x58eb1d, 0x58eb24, 0x58ebd2, 0x58ebde, 0x58ebe0, 0x58ebf1, 0x5061fb),
                         [("mov", "dword ptr [ebp - 0x4c], 0x6c8a7c"), ("mov", "dword ptr [ebp - 0x40], 0"),
                          ("mov", "ecx, dword ptr [0x7c7420]"), ("push", "0"), ("push", "0"),
                          ("call", "0x506140"), ("call", "0x5e3a9f")])
        # ManyMatch screens for deletion, then applies the kind and size tests.
        self.assertEqual([self.slot(0x6c8a7c, off) for off in (0xc, 0x14)], [0x5ed82b, 0x5edc56])
        self.assertEqual(self.at(0x5e423d, 0x5ed85b, 0x5ed8b9),
                         [("call", "dword ptr [edx + 0xc]"), ("call", "dword ptr [edx + 0x78]"),
                          ("call", "dword ptr [edx + 0x14]")])
        # An empty hand starts plan 23. Its container check permits the Area,
        # then state 36 can attach the toy exactly as for a request or a lesson.
        self.assertEqual(self.at(0x546a4f, 0x546a57, 0x546a84, 0x56fb4f, 0x56fb5c, 0x56fa64, 0x55ca87),
                         [("cmp", "edx, dword ptr [ebp - 0x24]"), ("mov", "dword ptr [eax + 0x3c], 2"),
                          ("mov", "dword ptr [ecx + 0x44], 0x17"), ("call", "dword ptr [edx + 0x460]"),
                          ("je", "0x56fb77"), ("call", "dword ptr [edx + 0x800]"),
                          ("call", "dword ptr [eax + 0x49c]")])

    def test_hoarding_alternates_pickup_and_delivery_and_can_name_the_toy(self):
        self.assertEqual((self.slot(0x6cdf60, 4), self.slot(0x6ce3ec, 4)), (0x546841, 0x56e21e))
        # Goal 13 selects plan 23 or 16 according to the hand. Success advances from
        # phase 2 to 3 or resets to zero for the next toy. Failure ends the goal.
        self.assertEqual(self.at(0x546884, 0x5468a4, 0x546a3a, 0x546a84, 0x546a9a, 0x546ab1, 0x546abd, 0x546afe),
                         [("je", "0x546afb"), ("call", "dword ptr [edx + 0x9b0]"), ("mov", "edx, dword ptr [ecx + 0x39fc]"),
                          ("mov", "dword ptr [ecx + 0x44], 0x17"), ("mov", "dword ptr [eax + 0x44], 0x10"),
                          ("mov", "dword ptr [edx + 0x3c], 3"), ("mov", "dword ptr [eax + 0x3c], 0"),
                          ("mov", "dword ptr [eax + 0x34], 5")])
        self.assertEqual([self.slot(0x56e552, 4 * step) for step in (0, 1, 4, 8)],
                         [0x56e27d, 0x56e2c2, 0x56e303, 0x56e339])
        self.assertEqual(self.at(0x56e287, 0x56e295, 0x56e29e, 0x56e2a8, 0x56e2b7, 0x56e2d7, 0x56e2f6),
                         [("call", "dword ptr [eax + 0x514]"), ("call", "dword ptr [edx + 0x858]"),
                          ("mov", "ecx, dword ptr [eax + 0x51ac]"), ("mov", "eax, dword ptr [edx + 0x51a8]"),
                          ("call", "dword ptr [edx + 0x7e8]"), ("call", "dword ptr [edx + 0x444]"),
                          ("call", "dword ptr [edx + 0x58]")])
        # Resume at step zero. Clear the drop flag for the short choice of scripts.
        self.assertEqual(self.at(0x56e316, 0x56e320, 0x56e327, 0x56e331),
                         [("mov", "dword ptr [eax + 0x4c], 0"), ("mov", "byte ptr [ecx + 0x760c], 0"),
                          ("push", "0"), ("call", "dword ptr [eax + 0x7c8]")])
        self.assertEqual(self.at(0x56e3ba, 0x56e3d6, 0x56e41b, 0x56e455, 0x56e462, 0x56e48a, 0x56e4bf, 0x56e4d8),
                         [("cmp", "eax, 1"), ("cmp", "edx, 1"), ("cmp", "eax, 0x1e"), ("call", "dword ptr [edx + 0x3d4]"),
                          ("jne", "0x56e4de"), ("cmp", "edx, 0x32"), ("call", "dword ptr [edx + 0x5a0]"),
                          ("call", "dword ptr [edx + 0x5a8]")])

    def test_a_zero_impression_and_two_throw_lists_gate_the_playmate_search(self):
        # GenerateNewGoal skips self, AlreadyInvolvedWith and any relationship other than zero.
        self.assertEqual((self.slot(BABY_VTABLE, 0x8c4), self.slot(BABY_VTABLE, 0x75c)), (0x5605d8, 0x57df68))
        self.assertEqual(self.at(0x453d4c, 0x453d6e, 0x453d7b, 0x453d99, 0x453da2, 0x453da6),
                         [("je", "0x454125"), ("call", "dword ptr [edx + 0x8c4]"), ("jne", "0x454125"),
                          ("call", "dword ptr [edx + 0x75c]"), ("cmp", "dword ptr [ebp - 0x20], 0"),
                          ("jne", "0x454125")])
        # AlreadyInvolvedWith(-1, false) checks both sprite fields of all ten goals at priority 98 or above.
        self.assertEqual(self.at(0x453d52, 0x453d54, 0x560613, 0x560632, 0x560637, 0x56064e, 0x560653,
                                 0x56066a, 0x560670, 0x56067d, 0x560694, 0x56069a, 0x5606a7, 0x5606a9), [
            ("push", "0"), ("push", "-1"), ("cmp", "dword ptr [ebp - 4], 0xa"),
            ("cmp", "dword ptr [edx + ecx + 4], -1"), ("je", "0x5606ad"),
            ("cmp", "dword ptr [eax + edx + 0x38], 0x62"), ("jl", "0x5606ad"),
            ("mov", "edx, dword ptr [ecx + eax + 0x14]"), ("cmp", "edx, dword ptr [ebp + 8]"),
            ("jne", "0x5606a9"), ("mov", "edx, dword ptr [ecx + eax + 0x24]"),
            ("cmp", "edx, dword ptr [ebp + 8]"), ("je", "0x5606ad"), ("mov", "al, 1")])
        # The second list before the clothing names. The last matching UUID wins.
        self.assertEqual(self.at(0x60173d, 0x601775, 0x601780, 0x6028db, 0x6029ef, 0x6029fd),
                         [("mov", "edx, dword ptr [ecx + 0x954e0]"), ("push", "0x18"),
                          ("mov", "eax, dword ptr [edx + 0x954dc]"), ("add", "edx, 0x954dc"),
                          ("push", "0x18"), ("mov", "eax, dword ptr [edx + 0x954dc]")])
        self.assertEqual(self.at(0x453e0c, 0x453e2f, 0x453e47, 0x453e4a, 0x453e8e, 0x453f1c, 0x453f45, 0x453fa1),
                         [("mov", "ecx, dword ptr [eax + 0x954dc]"), ("call", "dword ptr [0x6c84b4]"),
                          ("mov", "dword ptr [ebp - 0x30], edx"), ("jmp", "0x453dc8"),
                          ("lea", "edx, [ecx + edx + 0x10]"), ("mov", "ecx, dword ptr [eax + 0x954dc]"),
                          ("call", "dword ptr [0x6c84b4]"), ("lea", "edx, [ecx + edx + 0x10]")])
        self.assertEqual(struct.unpack("<d", self.read(0x6c8b40, 8))[0], 60)
        self.assertEqual(self.at(0x453eae, 0x453fc1, 0x453fcf, 0x453fd3, 0x453fd8, 0x453fdb, 0x453fe1, 0x453feb, 0x453fef),
                         [("fdiv", "qword ptr [0x6c8b40]")] * 2 + [
                             ("cmp", "dword ptr [ebp - 0x2c], -1"), ("je", "0x453ff5"),
                             ("cmp", "eax, dword ptr [ebp - 0x34]"), ("jle", "0x454125"),
                             ("cmp", "dword ptr [ebp - 0x34], -1"), ("cmp", "dword ptr [ebp - 0x34], 0xa"),
                             ("jle", "0x454125")])
        self.assertEqual(self.at(0x4540a1, 0x4540aa, 0x4540c6, 0x45418c),
                         [("mov", "ecx, dword ptr [0x7c8c10]"), ("push", "2"),
                          ("call", "dword ptr [eax + 0x3c]"), ("push", "3")])

    def test_a_directed_throw_picks_a_small_toy_and_records_one_hit(self):
        self.assertEqual(self.slot(BABY_VTABLE, 0xa04), 0x596ec7)
        self.assertEqual(self.at(0x54f500, 0x54f5d0, 0x54f5e9, 0x54f5fa, 0x54f610, 0x54f61a, 0x54f623, 0x54f676),
                         [("cmp", "dword ptr [ebp + 0xc], 2"), ("call", "dword ptr [edx + 0x8c8]"),
                          ("cmp", "dword ptr [eax + 0x5490], -1"), ("call", "dword ptr [edx + 0x418]"),
                          ("push", "3"), ("call", "dword ptr [edx + 0x624]"),
                          ("cmp", "dword ptr [ebp - 0x14], 4"), ("call", "dword ptr [edx + 0xa04]")])
        self.assertEqual(self.at(0x54f78f, 0x54f798, 0x54f7a1, 0x54f7a7),
                         [("mov", "dword ptr [eax], 0x62"), ("mov", "dword ptr [ecx], 0"),
                          ("mov", "dword ptr [edx], 1"), ("mov", "dword ptr [ebp - 8], 0xc8")])
        # A named peer bypasses the ordinary target draw. The flag goes to plan 41 at +0x2c.
        self.assertEqual(self.at(0x54fa67, 0x54fa8a, 0x54fa94, 0x54faa9, 0x54faaf, 0x54ffcb, 0x54ffce),
                         [("mov", "dword ptr [eax + 0x44], 0x17"), ("mov", "dword ptr [eax + 0x44], 0x29"),
                          ("mov", "edx, dword ptr [ecx + 0x24]"), ("je", "0x54ffb9"),
                          ("call", "dword ptr [0x6c842c]"), ("mov", "eax, dword ptr [edx + 0x2c]"),
                          ("mov", "dword ptr [ecx + 0x6c], eax")])
        self.assertEqual(self.at(0x578b8b, 0x578b9b, 0x578b9d, 0x578b9f, 0x578bf7, 0x578c45, 0x579786),
                         [("cmp", "dword ptr [eax + 0x2c], 0"), ("push", "0x32"), ("push", "1"),
                          ("call", "0x4f9165"), ("push", "5"), ("mov", "dword ptr [ecx + 0x50], eax"),
                          ("mov", "edx, dword ptr [ecx + 0x50]")])
        self.assertEqual(self.at(0x578c7f, 0x578c8e, 0x578ca1, 0x578cb2, 0x578cfe, 0x578d1b, 0x578d2b, 0x578d43, 0x578dfe),
                         [("cmp", "dword ptr [edx + 0x2c], 0"), ("mov", "cl, byte ptr [eax + 0x51dc]"),
                          ("mov", "al, byte ptr [edx + 0x8c]"), ("mov", "byte ptr [ecx + 0x8c], 1"),
                          ("add", "ecx, 0x4130"), ("mov", "dword ptr [ebp - 0x94], 0"),
                          ("mov", "dword ptr [ebp - 0x28], ecx"), ("add", "ecx, 0x954dc"),
                          ("call", "dword ptr [eax + 0x768]")])

    def test_a_pillow_sitter_remains_available_for_a_throw_and_its_reaction(self):
        # GenerateNewGoal and AlpoSprite::HandleBabyCollisions both use BabyMatch
        # on the Area. The periodic care check can generate goals during a sit.
        self.assertEqual(self.slot(BABY_VTABLE, 0x3d8), 0x453c16)
        self.assertEqual(self.at(0x55abd4, 0x55ac03, 0x453cd4, 0x453cec, 0x453cf7, 0x453d05,
                                 0x649492, 0x6494aa, 0x6494b5, 0x6494c3),
                         [("add", "eax, 0xf"), ("call", "dword ptr [edx + 0x3d8]"),
                          ("mov", "dword ptr [ebp - 0x44], 0x6c8840"), ("mov", "edx, dword ptr [0x7c7420]"),
                          ("push", "8"), ("call", "0x4543f0"),
                          ("mov", "dword ptr [ebp - 0x34], 0x6c8840"), ("mov", "edx, dword ptr [0x7c7420]"),
                          ("push", "8"), ("call", "0x4543f0")])
        # Only the drop clears +0x51ec. RunUpdate restores it at the end of the update.
        # Goal 18 is below 100. State 32 takes the pillow from the interactor at +0x540c,
        # separate from both host fields checked by GetShouldIDoHorizon.
        self.assertEqual(self.at(0x5ca1b5, 0x5885c5, 0x5ca8a9, 0x5ca8ab, 0x52c5ce, 0x5cab6d, 0x5cabc0,
                                 0x58cc57, 0x58cc81, 0x58ccb0),
                         [("mov", "byte ptr [edx + 0x51ec], 0"), ("mov", "byte ptr [edx + 0x169c], 1"),
                          ("push", "0x63"), ("push", "0x12"), ("push", "0x20"),
                          ("mov", "eax, dword ptr [edx + 0x540c]"), ("push", "0x241"),
                          ("mov", "cl, byte ptr [eax + 0x51ec]"), ("mov", "ecx, dword ptr [eax + 0x5454]"),
                          ("mov", "ecx, dword ptr [eax + 0x5444]")])

    def test_a_floor_hit_replaces_ordinary_goals_with_the_throw_reaction(self):
        # RunUpdate checks the thrower, priority, sleep, food fight and GetShouldIDoHorizon.
        self.assertEqual(self.slot(BABY_VTABLE, 0x68), 0x58cc15)
        self.assertEqual(self.at(0x587dcf, 0x587de2, 0x587e07, 0x587e0b, 0x587e34, 0x587e41,
                                 0x587e64, 0x587e68, 0x587e86, 0x587e90),
                         [("mov", "edx, dword ptr [ecx + 0x1678]"), ("je", "0x588062"),
                          ("cmp", "dword ptr [eax + 0x38], 0x64"), ("setl", "cl"),
                          ("call", "dword ptr [eax + 0x418]"), ("jne", "0x588062"),
                          ("cmp", "dword ptr [eax + 4], 0xb"), ("je", "0x588062"),
                          ("call", "dword ptr [edx + 0x68]"), ("je", "0x588062")])
        # DeleteAllGoalsBeyondIndex(-1, 0), then goal 37 with the projectile, thrower and value 1.
        self.assertEqual(self.at(0x587e96, 0x587e98, 0x587eb4, 0x587ebb, 0x587ec3, 0x587ef8, 0x587f15, 0x587f17, 0x587f65),
                         [("push", "0"), ("push", "-1"), ("call", "dword ptr [edx + 0x34]"), ("push", "1"),
                          ("add", "eax, 0x166c"), ("add", "edx, 0x167c"), ("push", "0x64"), ("push", "0x25"),
                          ("call", "dword ptr [eax + 0x10]")])
        # A nonzero value goes to plan 41 step 36. Detach, then draw duration before strength.
        self.assertEqual(self.at(0x54f89a, 0x54f8c2, 0x54f8cf, 0x54f8d2, 0x5788cd, 0x5788d3, 0x5788ed),
                         [("cmp", "dword ptr [eax + 0x28], 0"), ("mov", "dword ptr [ecx + 0x44], 0x29"),
                          ("mov", "ecx, dword ptr [eax + 0x28]"), ("mov", "dword ptr [edx + 0x68], ecx"),
                          ("cmp", "dword ptr [eax + 0x28], 0"), ("push", "0x24"), ("call", "dword ptr [eax + 0x68]")])
        self.assertEqual(self.at(0x57934e, 0x579358, 0x579362, 0x579364, 0x579366, 0x57936e,
                                 0x579372, 0x579374, 0x579376, 0x57937f, 0x5793ce),
                         [("push", "0x32"), ("call", "dword ptr [eax + 0x4a8]"), ("push", "0xa"), ("push", "3"),
                          ("call", "0x4f9165"), ("imul", "eax, eax, 0xe"), ("push", "0x4b"), ("push", "1"),
                          ("call", "0x4f9165"), ("push", "0x4b"), ("push", "2")])
        # DetachSprites(50, 666) sets the held toy's speed, then its angle from -128 to 127.
        self.assertEqual(self.slot(BABY_VTABLE, 0x4a8), 0x5d8114)
        self.assertEqual(self.at(0x579349, 0x5d827c, 0x5d828d, 0x5d8295, 0x5d82a4, 0x5d82a7, 0x5d82b5, 0x5d82df),
                         [("push", "0x29a"), ("fild", "dword ptr [ebp + 8]"), ("call", "dword ptr [edx + 0x35c]"),
                          ("cmp", "dword ptr [ebp + 0xc], 0x29a"), ("sar", "eax, 2"), ("and", "eax, 0x800000ff"),
                          ("sub", "eax, 0x80"), ("call", "dword ptr [edx + 0x364]")])
        # Only food (28) draws to skip action 672. The other path keeps the action and looks at the thrower.
        self.assertEqual(self.slot(BABY_VTABLE, 0xf0), 0x4db72f)
        self.assertEqual(self.at(0x5794d5, 0x5794d8, 0x5794ed, 0x5794f0, 0x5794fa, 0x5794fe, 0x579516,
                                 0x579524, 0x579550, 0x57955d, 0x57956a, 0x5795c7, 0x5795fd, 0x57960c),
                         [("cmp", "eax, 0x1c"), ("jne", "0x5794fc"), ("cmp", "edx, 0x32"), ("setl", "al"),
                          ("je", "0x579568"), ("push", "2"), ("call", "dword ptr [edx + 0xd4]"),
                          ("call", "dword ptr [edx + 0xf0]"), ("push", "0x2a0"), ("call", "dword ptr [edx + 0x814]"),
                          ("push", "0"), ("call", "dword ptr [eax + 0x7f4]"), ("call", "dword ptr [edx + 0x994]"),
                          ("call", "dword ptr [edx + 0x814]")])

        # The throw and the reaction reward the active goal's sprite before reporting success.
        self.assertEqual(self.at(0x5792da, 0x5792f7, 0x57930f, 0x579645, 0x57965d),
                         [("call", "dword ptr [edx + 0xc]"), ("push", "1"), ("call", "dword ptr [edx + 0x8dc]"),
                          ("push", "1"), ("call", "dword ptr [edx + 0x8dc]")])

    def test_step_status_success_and_failure_update_the_goals(self):
        self.assertEqual(self.at(0x5ac31f), [("call", "dword ptr [eax + 0x14]")])
        for ended, status in ((0x5ac37a, "3"), (0x5ac3e3, "4")):
            self.assertEqual(self.at(ended, ended + 0x10),
                             [("mov", f"dword ptr [edx + eax + 0x34], {status}"), ("call", "dword ptr [edx + 0x14]")])
        self.assertEqual(self.at(0x5ac352, 0x5ac366), [("call", "dword ptr [edx + 0x3fc]"),
                                                       ("call", "dword ptr [edx + 0x3e0]")])

    def test_add_goal_refuses_places_displaces_and_trims(self):
        # An asleep baby (AreWeAsleep) refuses a goal below priority 100 other than goal 9 while slot 0 holds one.
        self.assertEqual(self.at(0x5ab643, 0x5ab655, 0x5ab65e, 0x5ab675),
                         [("call", "dword ptr [edx + 0x418]"), ("cmp", "dword ptr [eax + 0x38], 0x64"),
                          ("cmp", "dword ptr [ecx + 4], 9"), ("cmp", "dword ptr [ecx + edx + 4], -1")])
        # Priority 0 is refused. The same goal and sprite at the same or a higher priority refuses it, FilterGoal
        # runs, and the same goal at a lower priority is deleted.
        self.assertEqual(self.at(0x5ab686, 0x5ab6c2, 0x5ab717, 0x5ab774, 0x5ab81f),
                         [("cmp", "dword ptr [edx + 0x38], 0"), ("cmp", "eax, dword ptr [edx + 4]"),
                          ("cmp", "ecx, dword ptr [eax + 0x38]"), ("call", "dword ptr [edx + 0x3e4]"),
                          ("call", "dword ptr [edx + 0x24]")])
        # The slot: the first whose priority is not passed, from 98 one at or below the goal's.
        self.assertEqual(self.at(0x5ab839, 0x5ab83f, 0x5ab85a, 0x5ab877, 0x5ab88e),
                         [("cmp", "dword ptr [ebp - 0x10], 0xa"), ("cmp", "dword ptr [ebp - 0x18], 0x62"),
                          ("cmp", "edx, dword ptr [eax + ecx + 0x38]"), ("cmp", "ecx, dword ptr [edx + eax + 0x38]"),
                          ("push", "0x796b74")])
        # A running goal there is cleaned up and waits with status 2. Slot 0 with byte 0x15c set is replaced, and
        # otherwise the goals move down.
        self.assertEqual(self.at(0x5ab8b8, 0x5ab8ef, 0x5ab909, 0x5ab921),
                         [("cmp", "dword ptr [ecx + edx + 0x34], 1"), ("call", "dword ptr [edx + 0x3fc]"),
                          ("call", "dword ptr [edx + 0x3e0]"), ("mov", "dword ptr [edx + eax + 0x34], 2")])
        self.assertEqual(self.at(0x5ab9e8, 0x5aba02, 0x5aba46, 0x5aba5d),
                         [("cmp", "dword ptr [ebp - 0x14], 0"), ("mov", "al, byte ptr [ecx + edx + 0x15c]"),
                          ("call", "dword ptr [eax + 0x20]"), ("call", "dword ptr [eax + 0x1c]")])
        # TrimGoals(50, 2) and TrimGoals(25, 2).
        self.assertEqual(self.at(0x5abbca, 0x5abbcc, 0x5abbdc, 0x5abbdf, 0x5abbe1, 0x5abbf1),
                         [("push", "2"), ("push", "0x32"), ("call", "dword ptr [edx + 0x38]"), ("push", "2"),
                          ("push", "0x19"), ("call", "dword ptr [edx + 0x38]")])

    def test_delete_trim_and_delete_all(self):
        # DeleteGoal copies each following slot up to slot 9 and clears slot 9.
        self.assertEqual(self.at(0x5ac2b3, 0x5ac2cc, 0x5ac2d1, 0x5ac2db),
                         [("cmp", "dword ptr [ebp - 4], 9"), ("call", "dword ptr [edx + 0x20]"), ("push", "9"),
                          ("call", "dword ptr [edx + 0x1c]")])
        # TrimGoals counts slots 1-9 at the priority and deletes from the first.
        self.assertEqual(self.at(0x5acda3, 0x5acdb5, 0x5acdce, 0x5ace0f, 0x5ace1d),
                         [("mov", "dword ptr [ebp - 4], 1"), ("cmp", "dword ptr [ebp - 4], 0xa"),
                          ("cmp", "ecx, dword ptr [ebp + 8]"), ("push", "1"), ("call", "dword ptr [edx + 0x24]")])
        # DeleteAllGoalsBeyondIndex asks IsSpriteInContainer1, then deletes from slot 9 down.
        self.assertEqual(self.at(0x5acd1a, 0x5acd38, 0x5acd61, 0x5acd76),
                         [("call", "dword ptr [eax + 0x460]"), ("mov", "dword ptr [ebp - 4], 9"),
                          ("cmp", "dword ptr [eax + ecx + 4], -1"), ("call", "dword ptr [eax + 0x24]")])

    def test_goals_mark_themselves_and_select_their_plans(self):
        # Byte 0x15c and the plan of Babble (0), Idle (21, with action 10), LookAroundAtToys (19), InCrib (17),
        # Highchair (15), Sleep (35, with the token's value), EnterPlayscene (11) and ReactToCursorHeldSprite (29), and
        # status 5 after the plan.
        for mark, plan, value in ((0x543243, 0x54324d, "0"), (0x546fa5, 0x546faf, "0x15"), (0x5477d5, 0x5477df, "0x13"),
                                  (0x54704f, 0x54706d, "0x11"), (0x54622c, 0x54624a, "0xf"),
                                  (0x54d737, 0x54d755, "0x23"), (0x546072, 0x54607c, "0xb"),
                                  (0x54c13e, 0x54c15c, "0x1d")):
            (_, marked), (_, selected) = self.at(mark, plan)
            self.assertTrue(marked.startswith("byte ptr [") and marked.endswith(" + 0x15c], 1"), hex(mark))
            self.assertTrue(selected.endswith(f" + 0x44], {value}"), hex(plan))
        for ended in (0x543259, 0x5477eb, 0x547079, 0x546256, 0x54d76d, 0x546088, 0x54c5c9, 0x54c5d5):
            self.assertTrue(self.at(ended)[0][1].endswith(" + 0x34], 5"), hex(ended))
        self.assertEqual(self.at(0x54d765, 0x546fb9), [("mov", "dword ptr [eax + 0x68], edx"),
                                                       ("mov", "dword ptr [ecx + 0x68], 0xa")])

    def test_resume_after_held_and_the_held_state(self):
        # ResumeAfterHeld turns processing on when it was off, and otherwise sets the step's status 3.
        self.assertEqual(self.at(0x53dff7, 0x53dffe, 0x53e014, 0x53e019, 0x53e02f),
                         [("mov", "al, byte ptr [edx + 0x20]"), ("push", "1"), ("call", "dword ptr [edx + 0x2c]"),
                          ("push", "3"), ("call", "dword ptr [edx + 0x5c]")])
        # BabyStateHeld turns goal processing off. When field 0x5444 is set it deletes active goal 12 or 1, and
        # otherwise when 0x5454 is set active goal 3, 31, 15 or 33, with DeleteGoal(0, 1).
        self.assertEqual(self.at(0x539ccb, 0x539ce1), [("push", "0"), ("call", "dword ptr [edx + 0x2c]")])
        self.assertEqual(self.at(0x539f9d, 0x53a0b7), [("mov", "edx, dword ptr [ecx + 0x5444]"),
                                                       ("mov", "ecx, dword ptr [eax + 0x5454]")])
        self.assertEqual(self.at(0x53a071, 0x53a08e, 0x53a094, 0x53a096, 0x53a0ac),
                         [("cmp", "dword ptr [eax + 4], 0xc"), ("cmp", "dword ptr [eax + 4], 1"), ("push", "1"),
                          ("push", "0"), ("call", "dword ptr [edx + 0x24]")])
        self.assertEqual(self.at(0x53a183, 0x53a1a0, 0x53a1bd, 0x53a1da, 0x53a1e0, 0x53a1e2, 0x53a1f8),
                         [("cmp", "dword ptr [eax + 4], 3"), ("cmp", "dword ptr [eax + 4], 0x1f"),
                          ("cmp", "dword ptr [eax + 4], 0xf"), ("cmp", "dword ptr [eax + 4], 0x21"), ("push", "1"),
                          ("push", "0"), ("call", "dword ptr [edx + 0x24]")])

    def test_the_page_hand_offs_add_and_delete_goals(self):
        # The high chair's drop resumes the planner with ResumeAfterHeld(true).
        self.assertEqual(self.at(0x5c48d3, 0x5c48dd), [("push", "1"), ("call", "dword ptr [eax + 0x66c]")])
        # A baby put down asleep: DeleteAllGoalsBeyondIndex(-1, false), then goal 32 at priority 99.
        self.assertEqual(self.read(0x53c279, 4).hex(), "6a006aff")
        self.assertEqual(self.at(0x53c291, 0x53c2e6, 0x53c2e8, 0x53c2f7),
                         [("call", "dword ptr [edx + 0x34]"), ("push", "0x63"), ("push", "0x20"), ("call", "0x5a9f57")])
        # The offer test: DeleteAllGoalsBeyondIndex(-1, false), then its goal at priority 99 with the toy.
        self.assertEqual(self.at(0x556be6, 0x556be8, 0x556c04, 0x556c90, 0x556ca6, 0x556ce5),
                         [("push", "0"), ("push", "-1"), ("call", "dword ptr [edx + 0x34]"), ("push", "0x63"),
                          ("call", "0x5a9f57"), ("call", "dword ptr [edx + 0x10]")])
        # State 43 ends its step with status 3 after action 572.
        self.assertEqual(self.at(0x564d61, 0x564d77), [("push", "3"), ("call", "dword ptr [edx + 0x5c]")])
        # Plan 29 fails after more than 10 seconds since it started.
        self.assertEqual(self.at(0x573796, 0x57379a), [("cmp", "dword ptr [edx + 0x3c], 0xa"), ("jg", "0x5737f6")])
        # ResetCharacter deletes every goal: DeleteAllGoalsBeyondIndex(-1, true).
        self.assertEqual(self.read(0x58e3a1, 4).hex(), "6a016aff")
        self.assertEqual(self.at(0x58e3b9), [("call", "dword ptr [edx + 0x34]")])

    def test_goals_continue_past_their_first_action(self):
        # BabySprite's LookAtUser, LookAtUserEarCock, LookAtRandomPoint, SetHeadTracking, PushEvent, GetAllToys,
        # SetFreeToAutoTalk, PopScript, RequestBabyVocalization, MapPhonemeToScript, LookAroundAtToys1, PlayScript3,
        # HandleRewarded, PushScript, PopStackList, PushStackList and PushStoredAction.
        for offset, target in CONTINUING_SLOTS:
            self.assertEqual(self.slot(BABY_VTABLE, offset), target, hex(offset))
        for address, expected in CONTINUING_CODE:
            self.assertEqual(self.at(address), [expected], hex(address))

    def test_the_idle_goal_s_metascripts_and_sitting_groups(self):
        module = PeFile(Path(GAME_DIR) / "Resource/BabyzRez.dll")
        specs = command_table((Path(GAME_DIR) / "Babyz.exe").read_bytes())
        master = ScpFile(module.get("SCP", "BABY"), specs)
        sources = [("BABY", master), ("CU", ScpFile(module.get("SCP", "CU"), specs))]
        self.assertEqual(metascripts(sources), IDLE_METASCRIPTS)
        pause = metascripts(sources, (48,))["48"]
        self.assertEqual([script[:3] for script in pause],
                         [[["lookAtUser0"], ["cueCode1", 23], ["playAction2", sit, 1]] for sit in (2, 1, 3)])
        for script in pause:
            self.assertEqual([op[1] for op in script if op[0] == "startBlockChance1"], [25, 30, 50])
            self.assertEqual([op[1] for op in script if op[0] == "cueCode1"], [23, 25, 23])
        # The transitions BuildTransition takes between the sitting states, and every idle group plays to its end.
        self.assertEqual({(start, end): transition_action(master, start, end)
                          for _, action, start, end, *_ in IDLE_GROUPS if action is None}, IDLE_TRANSITIONS)
        self.assertEqual([prefix for prefix, *_ in chair_frames(sources, master, IDLE_GROUPS)],
                         [prefix for prefix, *_ in IDLE_GROUPS])
        # GetNearestActionForCorePose(1) lifts a baby in state 2, 10 or 29 with action 54, in state 4 with 18 and in
        # state 13 with 17 (case table at 0x59450a).
        for state, action in ((2, 54), (4, 18), (10, 54), (29, 54), (13, 17)):
            case = self.read(0x59450a + state - 2, 1)[0]
            target, = struct.unpack("<I", self.read(0x5944d2 + 4 * case, 4))
            code = self.read(target, 11)
            self.assertEqual((code[:4].hex(), code[6], struct.unpack_from("<I", code, 7)[0]), ("837d0801", 0xb8, action))

    def test_babble_keeps_the_pose_it_chose_before_turning_to_the_player(self):
        # The first Execute stores GetNearestActionForCorePose(0) at +0xd4. Step 4 passes it to PlayScript3.
        self.assertEqual(self.slot(BABY_VTABLE, 0x994), 0x5942ad)
        self.assertEqual(self.at(0x568930, 0x568944, 0x56894e, 0x568957, 0x568b79, 0x568b7f, 0x568b88), [
            ("cmp", "dword ptr [eax + 0x34], 0"), ("push", "0"), ("call", "dword ptr [eax + 0x994]"),
            ("mov", "dword ptr [ecx + 0xd4], eax"), ("mov", "ecx, dword ptr [eax + 0xd4]"),
            ("push", "ecx"), ("call", "dword ptr [eax + 0x814]")])
        # The table indexes the current script state. For argument 0 each case skips its lifting action.
        self.assertEqual(self.at(0x5942bf), [("mov", "edx, dword ptr [ecx + 0x36c4]")])
        states = {1: (2, 10, 22, 29, 37, 38, 39), 3: (4, 5, 8, 17, 18, 19, 20, 21, 28, 40),
                  36: (9, 11, 12, 14), 262: (7, 31, 59), 283: (23, 26, 48, 49, 51, 61),
                  356: (27, 41, 50, 58), 433: (42, 43, 44, 45, 46), 473: (47, 64, 65, 66),
                  516: (53,), 521: (54,), 525: (52,), 529: (55,), 650: (35,)}
        for state in range(2, 67):
            action = next((number for number, group in states.items() if state in group), 2)
            case = self.read(0x59450a + state - 2, 1)[0]
            target = self.slot(0x5944d2, 4 * case)
            zero = target + 6 + self.read(target + 5, 1)[0]
            code = self.read(zero, 11)
            self.assertEqual((code[:4].hex(), code[6], struct.unpack_from("<I", code, 7)[0]),
                             ("837d0800", 0xb8, action), state)
        # LookAroundAtToys still asks for action 2 directly.
        self.assertEqual(self.at(0x56f114, 0x56f11e), [("push", "2"), ("call", "dword ptr [edx + 0x7f0]")])

    def test_the_entry_s_and_the_arrival_s_goals_end_with_their_plans(self):
        # InitBabySprite pushes its entry through BabySprite::PushScript with no fixed script.
        self.assertEqual(self.at(0x58629c), [("call", "dword ptr [edx + 0x8e8]")])
        self.assertEqual(self.slot(BABY_VTABLE, 0x8e8), 0x58baf8)
        self.assertEqual(self.at(0x58bb7e, 0x58bb8c), [("push", "-1"), ("call", "dword ptr [edx + 0xc4]")])
        self.assertEqual(self.slot(BABY_VTABLE, 0xc4), 0x4d8c29)
        for address, expected in ENTRY_CODE:
            self.assertEqual(self.at(address), [expected], hex(address))

    def test_the_baby_s_voice(self):
        for offset, target in VOICE_SLOTS:
            self.assertEqual(self.slot(BABY_VTABLE, offset), target, hex(offset))
        for address, expected in VOICE_CODE:
            self.assertEqual(self.at(address), [expected], hex(address))
        # The babble's action for each phoneme: MapPhonemeToScript's case for the phoneme compares the tone with 5 and
        # then moves the action (jump table at 0x4362cc).
        actions = []
        for phoneme in range(22):
            target, = struct.unpack("<I", self.read(0x4362cc + 4 * phoneme, 4))
            code = list(self.decoder.disasm(self.read(target, 0x80), target))
            for compare, jump, move in zip(code, code[1:], code[2:]):
                if (compare.mnemonic, compare.op_str) == ("cmp", "dword ptr [ebp + 0x10], 5"):
                    self.assertEqual((jump.mnemonic, move.mnemonic), ("jne", "mov"))
                    actions.append(int(move.op_str.removeprefix("eax, "), 16))
                    break
        self.assertEqual(tuple(actions), BABBLE_ACTIONS)

    def test_set_current_word_and_spontaneous_choices_before_drama_four(self):
        # SetCurrentWordIWantToSay always resets the count. A lesson keeps the strongest
        # word. ReactToSound, a dirty diaper and the two spontaneous choices ask for variety.
        self.assertEqual(self.at(0x43580a, 0x435816, 0x43581f),
                         [("mov", "dword ptr [eax + 0x74d8], ecx"), ("mov", "byte ptr [edx + 0x74dc], al"),
                          ("mov", "dword ptr [ecx + 0x74e0], 0")])
        self.assertEqual(self.at(0x577b47, 0x577b4c, 0x575bbc, 0x575bc1, 0x55a980, 0x55a989, 0x55a9a8, 0x55a9aa,
                                 0x55a9ba),
                         [("push", "0"), ("mov", "ecx, dword ptr [eax + 0x28]"), ("push", "1"),
                          ("mov", "eax, dword ptr [edx + 0x7638]"), ("cmp", "dword ptr [eax + 0x74d8], -1"),
                          ("push", "5"), ("push", "1"), ("push", "0x21"), ("call", "dword ptr [edx + 0x614]")])
        # If no word is pending, 25 percent then 50 percent for babble1 or babble2.
        # On the other half 10 percent gives any concept from ball through veggie.
        self.assertEqual(self.at(0x55ac84, 0x55ac8b, 0x55ac91, 0x55acae, 0x55acb4, 0x55acd1, 0x55acd3, 0x55acd5,
                                 0x55acd7, 0x55acd9, 0x55acf0),
                         [("cmp", "dword ptr [ecx + 0x74d8], -1"), ("jne", "0x55ad3a"), ("push", "0x19"),
                          ("je", "0x55ad3a"), ("push", "0x32"), ("je", "0x55acf8"), ("push", "1"),
                          ("push", "0x24"), ("push", "0x23"), ("call", "0x4f8f5f"),
                          ("call", "dword ptr [edx + 0x614]")])
        self.assertEqual(self.at(0x55acf8, 0x55ad15, 0x55ad17, 0x55ad19, 0x55ad1b, 0x55ad1d, 0x55ad34, 0x55ad3a),
                         [("push", "0xa"), ("je", "0x55ad3a"), ("push", "1"), ("push", "0x74"), ("push", "0x58"),
                          ("call", "0x4f9165"), ("call", "dword ptr [edx + 0x614]"), ("push", "4")])

    def test_pickup_can_call_for_the_player_or_burp_after_a_meal(self):
        # Answering a request for the player clears the want and marks search variable 5.
        self.assertEqual(self.at(0x539d7f, 0x539d85, 0x539d8a, 0x539d90),
                         [("call", "dword ptr [edx + 0x610]"), ("push", "5"),
                          ("add", "ecx, 0x75c8"), ("call", "0x453870")])
        # All diaper and bubble suit branches lead to IncrementSoothed(2).
        self.assertEqual(self.slot(BABY_VTABLE, 0x87c), 0x52f68f)
        self.assertEqual(self.at(0x539da6, 0x539e15, 0x539e3c, 0x539e46, 0x539e4c, 0x539e56),
                         [("jne", "0x539e4c"), ("jmp", "0x539e4c"), ("je", "0x539e4c"),
                          ("call", "dword ptr [edx + 0xa14]"), ("push", "2"), ("call", "dword ptr [edx + 0x87c]")])
        # Before the first held action, layer 0 must have no remaining frames. The player request
        # needs both 50 percent and the urgency of drama variable 0.
        self.assertEqual([self.slot(BABY_VTABLE, offset) for offset in (0xa8, 0x5ac, 0x84c, 0x5b8)],
                         [0x4d86ae, 0x4351e4, 0x52dc30, 0x434d05])
        self.assertEqual(self.at(0x53a1fb, 0x53a205, 0x53a20d, 0x53a226, 0x53a233, 0x53a235, 0x53a240, 0x53a25e,
                                 0x53a26e, 0x53a270, 0x53a272, 0x53a274, 0x53a27e, 0x53a284),
                         [("push", "0"), ("call", "dword ptr [edx + 0xa8]"), ("jg", "0x53a30d"),
                          ("cmp", "edx, 0x32"), ("je", "0x53a289"), ("push", "0"), ("call", "0x453851"),
                          ("cmp", "edx, dword ptr [ebp - 0x424]"), ("je", "0x53a289"), ("push", "0"),
                          ("push", "-1"), ("push", "0x1f"), ("call", "dword ptr [edx + 0x5ac]"), ("jmp", "0x53a30d")])
        # The concept overload checks for a pending token before getting a word in the current tone.
        self.assertEqual(self.at(0x435205, 0x43520b, 0x435217, 0x435219, 0x43522c, 0x43525c, 0x43527a),
                         [("add", "ecx, 0x7514"), ("call", "0x5993e8"), ("je", "0x43521e"), ("jmp", "0x4352ff"),
                          ("call", "dword ptr [edx + 0x5c4]"), ("call", "dword ptr [edx + 0x5a0]"),
                          ("mov", "dword ptr [ecx + 0x753c], edx")])
        # Otherwise choose type 12, reduced by 10 only when brain 1 is above 95 and a 50 percent draw succeeds.
        self.assertEqual(self.at(0x53a289, 0x53a297, 0x53a29d, 0x53a2a0, 0x53a2b5, 0x53a2c2, 0x53a2e6, 0x53a2f8,
                                 0x53a2fb, 0x53a307),
                         [("push", "1"), ("call", "dword ptr [edx + 0x84c]"), ("cmp", "eax, 0x5f"),
                          ("jle", "0x53a2d0"), ("cmp", "edx, 0x32"), ("je", "0x53a2d0"), ("push", "1"),
                          ("and", "edx, 0xfffffff6"), ("add", "edx, 0xc"), ("call", "dword ptr [edx + 0x5b8]")])
        self.assertEqual(self.at(0x434d17, 0x434d23, 0x434d25, 0x434d33, 0x434d46),
                         [("call", "0x5993e8"), ("je", "0x434d2a"), ("jmp", "0x434ede"), ("sub", "ecx, 1"),
                          ("jmp", "dword ptr [edx*4 + 0x434ee4]")])
        for kind, action in ((2, 350), (12, 34)):
            target = self.slot(0x434ee4, 4 * (kind - 1))
            self.assertEqual(self.slot(target, 9), action)

    def test_the_first_held_action_asks_for_the_player_with_drama_variable_zero(self):
        # BabyStateHeld clears the byte on entry. The first completed action tests the
        # urgency of variable 0 before the byte is set, even when the chance fails.
        self.assertEqual(self.at(0x539ed7, 0x53b474, 0x53b484, 0x53b48c, 0x53b492, 0x53b49d, 0x53b4bb, 0x53b4cb,
                                 0x53b58b),
                         [("mov", "byte ptr [eax + 0x7568], 0"), ("and", "ecx, 1"),
                          ("mov", "al, byte ptr [edx + 0x7568]"), ("jne", "0x53b588"), ("push", "0"),
                          ("call", "0x453851"), ("cmp", "edx, dword ptr [ebp - 0x484]"), ("je", "0x53b588"),
                          ("mov", "byte ptr [ecx + 0x7568], 1")])
        # The player in the current tone. RequestBabyVocalization records variable
        # zero on the copy and HandleVocalization marks it at the end of the word.
        self.assertEqual(self.at(0x53b4e3, 0x53b4e5, 0x53b4e7, 0x53b4e9, 0x53b4fa, 0x53b500, 0x53b511, 0x435347,
                                 0x43430c, 0x434328),
                         [("push", "0"), ("push", "0"), ("push", "-1"), ("push", "0x1f"),
                          ("call", "dword ptr [eax + 0x5a0]"), ("push", "0"), ("call", "dword ptr [eax + 0x5a8]"),
                          ("mov", "dword ptr [ecx + 0x753c], edx"), ("cmp", "dword ptr [ecx + 0x753c], -1"),
                          ("call", "0x453870")])
        # A word pushes the next syllable, skipping the mark until the last one.
        self.assertEqual(self.at(0x43422b, 0x43425b, 0x43425e, 0x434283),
                         [("call", "dword ptr [edx + 0x8ec]"), ("cmp", "eax, dword ptr [ebp - 0x20]"),
                          ("jl", "0x4342e8"), ("call", "0x453870")])
        # Period, minimum and maximum for variable 0. The shell clock counts
        # updates even in the hand and a frame exactly one period old falls out.
        self.assertEqual(self.at(0x45390f, 0x453925, 0x45393b, 0x453752, 0x453761, 0x453766),
                         [("mov", "dword ptr [edx + eax + 0x14], 0x1e"), ("mov", "dword ptr [edx + eax + 0x18], 1"),
                          ("mov", "dword ptr [edx + eax + 0x1c], 4"), ("mov", "eax, dword ptr [eax + 0x67c]"),
                          ("imul", "edx, edx, 0xe"), ("jge", "0x453771")])

    def test_a_wanted_word_uses_personal_memory_and_the_current_tone(self):
        self.assertEqual(self.slot(BABY_VTABLE, 0x5c4), 0x434a50)
        self.assertEqual(self.at(0x43486f, 0x43487d, 0x434a57, 0x434886, 0x43490c, 0x434925, 0x434927, 0x43492e,
                                 0x43493e),
                         [("cmp", "dword ptr [ebp + 0x10], -1"), ("call", "dword ptr [edx + 0x5c4]"),
                          ("xor", "eax, eax"),
                          ("cmp", "dword ptr [ebp + 0xc], 0"), ("cmp", "dword ptr [ebp + 0xc], 0xa6"), ("push", "-1"),
                          ("mov", "cl, byte ptr [ebp + 0x14]"), ("add", "edx, 0x9543c"), ("call", "0x44e500")])
        # GetBabyTalkWordForConcept returns a sole pronunciation directly. With several, one
        # missing word prevents a choice. Keep the first strongest or vary over all of them.
        self.assertEqual(self.at(0x44e672, 0x44e707, 0x44e70b, 0x44e719, 0x44e7a5, 0x44e7f7, 0x44e803, 0x44e809),
                         [("cmp", "dword ptr [ebp - 0x3c], 0"), ("cmp", "dword ptr [ebp - 0x3c], 1"),
                          ("jne", "0x44e7aa"), ("mov", "eax, dword ptr [edx + ecx + 4]"), ("jmp", "0x44eb5f"),
                          ("call", "0x59969a"), ("jne", "0x44e8e7"), ("mov", "dword ptr [ebp - 0x88], 0xffffffff")])
        self.assertEqual(self.at(0x44e8ea, 0x44e8ed, 0x44e953, 0x44e95e, 0x44e963, 0x44e967, 0x44e969),
                         [("cmp", "eax, dword ptr [ebp - 0x38]"), ("jle", "0x44e8fb"),
                          ("mov", "edx, dword ptr [ebp + 0x10]"),
                          ("je", "0x44e976"), ("sub", "eax, 1"), ("push", "0"), ("call", "0x4f9165")])
        self.assertEqual(self.at(0x434972, 0x434977, 0x434985, 0x43499d, 0x4349a8, 0x434a3a),
                         [("call", "0x59969a"), ("cmp", "dword ptr [ebp - 0x24], -1"),
                          ("call", "dword ptr [eax + 0x5cc]"),
                          ("call", "0x47500e"), ("mov", "dword ptr [eax + 0x20], ecx"),
                          ("call", "dword ptr [edx + 0x5c0]")])

    def test_a_wanted_word_is_chosen_before_its_wait_and_counted_on_copy(self):
        # A token in progress keeps the wait still. Its last syllable sets a fresh
        # wait, just as finishing a generic sound does, and returns without decrementing.
        self.assertEqual(self.slot(BABY_VTABLE, 0x59c), 0x434098)
        self.assertEqual(self.at(0x58518c, 0x4341bd, 0x4342a0, 0x4342b9, 0x4342bb, 0x4342ca, 0x4342cf,
                                 0x4342e2, 0x43438d, 0x4343c6, 0x4343dc),
                         [("mov", "dword ptr [eax + 0x5478], 1"), ("je", "0x434392"), ("push", "0x50"),
                          ("push", "0x32"), ("push", "0x14"), ("push", "0x96"), ("push", "0x64"),
                          ("mov", "dword ptr [ecx + 0x74e4], edx"), ("jmp", "0x43463f"), ("sub", "edx, 1"),
                          ("jg", "0x43463f")])
        # From the fifth attempt, 20 percent clears the word and forces the other branch.
        self.assertEqual(self.at(0x4344c1, 0x4344c8, 0x4344ca, 0x4344e7, 0x4344e9, 0x4344f3, 0x4344f9),
                         [("cmp", "dword ptr [eax + 0x74e0], 4"), ("jl", "0x4344fd"), ("push", "0x14"),
                          ("push", "0"), ("push", "-1"), ("call", "dword ptr [edx + 0x614]"),
                          ("mov", "byte ptr [ebp - 0x14], 1")])
        self.assertEqual(self.at(0x43450e, 0x434515, 0x43451a, 0x434533, 0x434539, 0x43453b, 0x43453d, 0x434548),
                         [("mov", "dl, byte ptr [ecx + 0x74dc]"), ("push", "-1"),
                          ("mov", "ecx, dword ptr [eax + 0x74d8]"),
                          ("call", "dword ptr [edx + 0x5a0]"), ("push", "0x78"), ("push", "0x28"),
                          ("call", "0x4f9165"),
                          ("mov", "dword ptr [ecx + 0x74e4], eax")])
        self.assertEqual(self.at(0x4345ed, 0x434604, 0x434619, 0x434628, 0x434633, 0x434639),
                         [("jne", "0x43463f"), ("je", "0x43463f"), ("call", "0x5992e4"), ("je", "0x43463f"),
                          ("add", "edx, 1"), ("mov", "dword ptr [eax + 0x74e0], edx")])

    def test_a_cry_clears_the_pending_sound_and_requests_its_own_word(self):
        # Start the clock at frame zero. The 20 percent branch excludes 105 and 107.
        # Clear the pending token and ask for the cry's concept, current tone and drama 1.
        self.assertEqual(self.slot(BABY_VTABLE, 0x5ac), 0x4351e4)
        self.assertEqual(self.at(0x52edbe, 0x52f124, 0x52f13c, 0x52f5a6, 0x52f5ad, 0x52f5b2, 0x52f5b9, 0x52f5de),
                         [("mov", "dword ptr [edx + 0x54b4], 0"), ("mov", "ecx, dword ptr [eax + 0x54b4]"),
                          ("jl", "0x52f677"), ("cmp", "dword ptr [eax + 0x54a8], 0x69"), ("je", "0x52f62b"),
                          ("cmp", "dword ptr [ecx + 0x54a8], 0x6b"), ("je", "0x52f62b"), ("je", "0x52f62b")])
        self.assertEqual(self.at(0x52f5e3, 0x52f5e9, 0x52f5ee, 0x52f5f0, 0x52f5f5, 0x52f604, 0x52f619, 0x52f622,
                                 0x52f629, 0x52f668),
                         [("add", "ecx, 0x7514"), ("call", "0x5993ab"), ("push", "1"), ("push", "-1"),
                          ("mov", "ecx, dword ptr [eax + 0x54b0]"), ("call", "dword ptr [eax + 0x5ac]"),
                          ("mov", "dword ptr [ecx + 0x54b4], eax"), ("mov", "byte ptr [ecx + 0x54b8], 1"),
                          ("jmp", "0x52f65c"), ("call", "dword ptr [edx + 0x394]")])
        # RequestBabyVocalization asks for the strongest pronunciation. HandleVocalization
        # bypasses crying until the last syllable or the single fallback sound is pushed.
        self.assertEqual(self.at(0x43522c, 0x435244, 0x435246, 0x43525c, 0x435269, 0x43526f, 0x43527a),
                         [("call", "dword ptr [edx + 0x5c4]"), ("push", "0"), ("push", "0"),
                          ("call", "dword ptr [edx + 0x5a0]"), ("add", "ecx, 0x7514"), ("call", "0x5992e4"),
                          ("mov", "dword ptr [ecx + 0x753c], edx")])
        # MapPhonemeToScript forces tone 3 while the baby is crying, before the phoneme dispatch.
        self.assertEqual(self.at(0x435900, 0x435907, 0x435909, 0x43591f),
                         [("cmp", "dword ptr [edx + 0x5490], -1"), ("je", "0x435910"),
                          ("mov", "dword ptr [ebp + 0x10], 3"), ("cmp", "dword ptr [ebp - 0x14], 0x15")])
        self.assertEqual(self.at(0x434193, 0x434299, 0x43433e),
                         [("jne", "0x4341a8"), ("mov", "byte ptr [ecx + 0x54b8], 0"),
                          ("mov", "byte ptr [ecx + 0x54b8], 0")])

    def test_a_previous_word_forces_a_new_sound_without_a_sprite(self):
        # Only a real sprite counts. With none, the word ID inside the automatic token
        # forces a new sound without the 3 percent draw. A generic sound can repeat.
        self.assertEqual(self.at(0x434418, 0x43441c, 0x434421, 0x434427, 0x43444a, 0x43444f, 0x434456, 0x434458),
                         [("cmp", "dword ptr [ebp - 0xc], 0"), ("je", "0x434432"),
                          ("cmp", "edx, dword ptr [0x7c8c10]"), ("je", "0x434432"), ("jne", "0x434461"),
                          ("cmp", "dword ptr [edx + 0x74f4], -1"), ("je", "0x434461"),
                          ("mov", "dword ptr [ebp - 0x38], 1")])
        self.assertEqual(self.at(0x43455e, 0x434560, 0x43456a, 0x434583, 0x4345ab, 0x434609, 0x434613),
                         [("jne", "0x434585"), ("mov", "eax, dword ptr [ebp - 0x14]"), ("jne", "0x434585"),
                          ("je", "0x4345d8"), ("add", "edx, 0x74e8"), ("add", "edx, 0x74e8"), ("add", "ecx, 0x7514")])
        # The stage 0, 1 and 4 shortcuts all discard the word ID, even for phoneme actions.
        for address in (0x434abe, 0x434b1a, 0x434ba1):
            self.assertEqual(self.at(address), [("mov", "dword ptr [edx + 0xc], 0xffffffff")])

    def test_automatic_speech_about_a_sprite_uses_certainty_and_practices_after_twelve_days_out(self):
        # The sprite overload always takes its 100 percent draw. No concept or no talk
        # word requests concept zero. A confident baby copies the whole word and tone.
        self.assertEqual([self.slot(BABY_VTABLE, off) for off in (0x5a4, 0x3d4, 0x5c8)],
                         [0x434643, 0x43563b, 0x435764])
        self.assertEqual(self.at(0x43466d, 0x4346a1, 0x4346c5, 0x4346d9, 0x4346ee, 0x4346fa, 0x434825, 0x434833),
                         [("call", "dword ptr [edx + 0x394]"), ("call", "dword ptr [edx + 0x240]"),
                          ("je", "0x43481f"), ("push", "0"), ("call", "0x44e500"), ("je", "0x43481f"),
                          ("push", "0"), ("call", "dword ptr [edx + 0x5a0]")])
        self.assertEqual(self.at(0x43470c, 0x434719, 0x43474b, 0x43475a, 0x434765, 0x4347d5),
                         [("call", "dword ptr [eax + 0x3d4]"), ("jne", "0x4347d7"), ("call", "0x59969a"),
                          ("call", "0x47500e"), ("mov", "dword ptr [eax + 0x20], ecx"), ("jmp", "0x434839")])
        # Always unsure at stage 0, below strength 40 at stage 1, below 75 thereafter.
        # When unsure, leave the old token intact even when practicing the word.
        self.assertEqual(self.at(0x4356db, 0x43578a, 0x435790, 0x435794, 0x43579a, 0x43579e, 0x4357a5, 0x4357a9),
                         [("call", "dword ptr [edx + 0x5c8]"), ("je", "0x435794"), ("je", "0x435798"),
                          ("mov", "al, 1"), ("cmp", "dword ptr [ebp + 8], 0x28"), ("setl", "al"),
                          ("cmp", "dword ptr [ebp + 8], 0x4b"), ("setl", "al")])
        self.assertEqual(self.at(0x4347d7, 0x4347ea, 0x4347ee, 0x4347ff, 0x434803, 0x434811, 0x434818, 0x43481d),
                         [("push", "1"), ("cmp", "dword ptr [ebp - 0x30], 7"), ("jl", "0x43481d"),
                          ("cmp", "dword ptr [edx + 0xc], 0xc"), ("jle", "0x43481d"), ("push", "1"),
                          ("call", "0x44df3f"), ("jmp", "0x434839")])

    def test_a_disliked_toy_or_food_sets_tone_two_for_automatic_speech(self):
        # DoIHateConcept checks a different current favorite, then explicit dislikes.
        self.assertEqual(self.slot(BABY_VTABLE, 0x9d4), 0x590a30)
        self.assertEqual(self.at(0x434487, 0x434496, 0x43449c, 0x434585, 0x434591, 0x434594),
                         [("call", "dword ptr [eax + 0x240]"), ("call", "dword ptr [edx + 0x9d4]"),
                          ("mov", "byte ptr [ebp - 0x10], al"), ("mov", "eax, dword ptr [ebp - 0x10]"),
                          ("and", "eax, 2"), ("push", "eax")])
        self.assertEqual(self.at(0x590a39, 0x590a43, 0x590a5c, 0x590a7a, 0x590a7d, 0x590a7f, 0x590aa7, 0x590ac7,
                                 0x590ad3, 0x590ad8),
                         [("cmp", "dword ptr [ebp + 8], 0x58"), ("cmp", "dword ptr [ebp + 8], 0x6b"),
                          ("cmp", "dword ptr [edx + 0x95488], -1"), ("cmp", "eax, dword ptr [ebp + 8]"),
                          ("je", "0x590a86"), ("mov", "al, 1"),
                          ("mov", "edx, dword ptr [ecx + 0x954bc]"), ("mov", "ecx, dword ptr [eax + 0x954b8]"),
                          ("cmp", "eax, dword ptr [ecx + edx*4]"), ("mov", "al, 1")])
        self.assertEqual(self.at(0x590ae1, 0x590aeb, 0x590b04, 0x590b22, 0x590b25, 0x590b27, 0x590b4c, 0x590b6c,
                                 0x590b78, 0x590b7d, 0x590b83),
                         [("cmp", "dword ptr [ebp + 8], 0x6c"), ("cmp", "dword ptr [ebp + 8], 0x74"),
                          ("cmp", "dword ptr [eax + 0x95490], -1"), ("cmp", "ecx, dword ptr [ebp + 8]"),
                          ("je", "0x590b2b"), ("mov", "al, 1"),
                          ("mov", "eax, dword ptr [edx + 0x954c8]"), ("mov", "edx, dword ptr [ecx + 0x954c4]"),
                          ("cmp", "ecx, dword ptr [edx + eax*4]"), ("mov", "al, 1"), ("xor", "al, al")])

    def test_a_sound_without_a_word_drama_variable_1_and_the_layer_s_queue(self):
        for offset, target in HEARD_SLOTS:
            self.assertEqual(self.slot(BABY_VTABLE, offset), target, hex(offset))
        for address, expected in HEARD_CODE:
            self.assertEqual(self.at(address), [expected], hex(address))

    def test_repetition_and_teaching_use_the_current_sound_event(self):
        # HandleVoiceRec sends a word (43) or, only without a word, a sound (42).
        # The level must reach three and the current frame must exceed the last plus 28.
        self.assertEqual(self.at(0x611a8d, 0x611a93, 0x611a97, 0x611aa9, 0x611ab3),
                         [("mov", "eax, dword ptr [edx + 0x10]"), ("cmp", "dword ptr [ebp - 8], -1"),
                          ("je", "0x611ab5"), ("push", "0x2b"), ("jmp", "0x611afc")])
        self.assertEqual(self.at(0x611ab5, 0x611ab9, 0x611ac0, 0x611ac9, 0x611acf, 0x611ae0, 0x611af6),
                         [("cmp", "dword ptr [ebp - 4], 3"), ("jl", "0x611afc"), ("add", "eax, 0x1c"),
                          ("cmp", "dword ptr [ecx + 0x67c], eax"), ("jle", "0x611afc"),
                          ("push", "0x2a"), ("mov", "dword ptr [0x7c7768], edx")])
        # RunUpdate clears +0x168e on the AlpoSprite. The same pointer minus 0x3b50
        # calls HandleEvents on the baby, where event 42 sets +0x51de for this update.
        self.assertEqual(self.slot(BABY_VTABLE, 0x8a0), 0x53012b)
        self.assertEqual(self.at(0x58767e, 0x587684, 0x587a8b, 0x587a91, 0x587aa3, 0x53061f),
                         [("mov", "ecx, dword ptr [ebp - 0x4e4]"), ("mov", "byte ptr [ecx + 0x168e], 0"),
                          ("mov", "ecx, dword ptr [ebp - 0x4e4]"), ("sub", "ecx, 0x3b50"),
                          ("call", "dword ptr [eax + 0x8a0]"), ("mov", "byte ptr [edx + 0x51de], 1")])
        # Plans 32 and 40 read the byte before LookAtUserEarCock.
        self.assertEqual(self.slot(BABY_VTABLE, 0xf8), 0x4db896)
        self.assertEqual(self.at(0x575802, 0x57585a, 0x5758bb, 0x57832a, 0x578332, 0x57833c),
                         [("mov", "dl, byte ptr [ecx + 0x51de]"), ("call", "dword ptr [edx + 0xf8]"),
                          ("mov", "al, byte ptr [edx + 0x51de]"), ("mov", "cl, byte ptr [eax + 0x51de]"),
                          ("je", "0x578353"), ("call", "dword ptr [eax + 0xf8]")])

    def test_the_crib_keeps_a_baby_in_the_area_that_receives_voice_events(self):
        # EventList::PushEvent requires an Area. The held state returns a contained baby to it.
        self.assertEqual(self.at(0x5a39ac, 0x5a39f1, 0x539f7b, 0x539f88, 0x539f95),
                         [("mov", "ecx, dword ptr [eax + 0x43f0]"), ("je", "0x5a3c1d"),
                          ("call", "dword ptr [edx + 0x460]"), ("je", "0x539f9a"), ("call", "0x5f3a73")])
        # Host::MoveAlpoInside is slot +0x18. Sprite_Crib refuses a character (+0x1c), while the high chair
        # seats it and continues into Host::MoveAlpoInside, which calls Oberon::MoveAlpoToHost.
        self.assertEqual(self.slot(BABY_VTABLE, 0x1c), 0x67e920)
        self.assertEqual(self.slot(0x6cfdac, 0x18), 0x67121a)
        self.assertEqual(self.slot(0x6d56b4, 0x18), 0x62d004)
        self.assertEqual(self.at(0x67e927, 0x67122b, 0x671235, 0x671237, 0x671239),
                         [("mov", "al, 1"), ("call", "dword ptr [edx + 0x1c]"), ("je", "0x67123e"),
                          ("xor", "al, al"), ("jmp", "0x6712d3")])
        self.assertEqual(self.at(0x62d01b, 0x62d025, 0x62d0da, 0x62d6c4, 0x5e5fa0),
                         [("call", "dword ptr [edx + 0x1c]"), ("je", "0x62d0df"), ("jmp", "0x62d692"),
                          ("call", "0x5e5f80"), ("call", "0x5f3c95")])

    def test_the_toy_lesson_and_no_response_skip_ordinary_voice_reactions(self):
        # Both words and sounds check InCustomListeningContext for goal 36 or plan 31.
        self.assertEqual(self.slot(BABY_VTABLE, 0x7b4), 0x59ba18)
        self.assertEqual(self.at(0x599bc7, 0x599c53, 0x59ba48, 0x59ba55),
                         [("call", "dword ptr [edx + 0x7b4]"), ("call", "dword ptr [edx + 0x7b4]"),
                          ("cmp", "dword ptr [eax + 4], 0x24"), ("cmp", "dword ptr [ecx + 0x44], 0x1f")])

        self.assertEqual(self.at(0x59ba4e, 0x59ba5b, 0x59ba5f),
                         [("mov", "al, 1"), ("mov", "al, 1"), ("xor", "al, al")])
        # Keep the heard phrase for the lesson but mark it handled without calling
        # ReactToVoiceInterpretation. The loud-sound path also skips that call.
        self.assertEqual(self.at(0x599bd4, 0x599c0c, 0x599c25, 0x599c60, 0x599c62, 0x599c6c, 0x599c72),
                         [("jne", "0x599c16"), ("call", "dword ptr [eax + 0x7a0]"),
                          ("mov", "byte ptr [eax + ecx + 0xc], 1"), ("jne", "0x599c72"),
                          ("push", "-2"), ("call", "dword ptr [edx + 0x7a0]"), ("mov", "esp, ebp")])

    def test_hearing_no_can_add_goal_28_at_the_active_priority_or_98(self):
        # Concept 4 uses the feedback handler. Discipline runs even when the current goal, priority
        # or draw bounds block a new reaction. The fallback glance and sound are in VOICE_CODE.
        self.assertEqual(self.slot(0x59ab65, 4 * (4 + 2)), 0x59a114)
        self.assertEqual(self.at(0x599cdd, 0x599d1c, 0x599d30, 0x599d44, 0x599d4d),
                         [("mov", "al, byte ptr [eax + 0x15e]"), ("cmp", "ecx, -0x14"), ("cmp", "eax, 0x14"),
                          ("cmp", "edx, 0x14"), ("mov", "byte ptr [ebp - 0x34], 0")])
        self.assertEqual(self.at(0x599d74, 0x599d78, 0x599d7a, 0x599d80, 0x599d8d),
                         [("cmp", "dword ptr [ebp - 0x3c], 0x64"), ("jge", "0x599d89"),
                          ("cmp", "dword ptr [ebp - 0x3c], 0x62"), ("mov", "dword ptr [ebp - 0x3c], 0x62"),
                          ("mov", "byte ptr [ebp - 0x34], 0")])
        self.assertEqual(self.at(0x59a174, 0x59a17a, 0x59a185, 0x59a1db, 0x59a1df, 0x59a1eb, 0x59a227),
                         [("call", "dword ptr [eax + 0x8e0]"), ("mov", "ecx, dword ptr [ebp - 0x34]"),
                          ("je", "0x59a345"), ("mov", "eax, dword ptr [ebp - 0x3c]"), ("push", "0x1c"),
                          ("call", "0x5a9f57"), ("call", "dword ptr [edx + 0x10]")])
        # The filter never nominates this goal. Once active it blocks new voice goals and starts plan 31.
        self.assertEqual([self.slot(0x6ce08c, off) for off in (0xc, 4)], [0x54cafc, 0x54cb0b])
        self.assertEqual(self.at(0x54cb03, 0x54cb34, 0x54cb3e, 0x54cb48, 0x54cb52, 0x54cb5c, 0x54cb68),
                         [("xor", "eax, eax"), ("mov", "byte ptr [edx + 0x15c], 1"),
                          ("mov", "byte ptr [eax + 0x15d], 0"), ("mov", "byte ptr [ecx + 0x15e], 0"),
                          ("mov", "byte ptr [edx + 0x15f], 1"), ("mov", "dword ptr [eax + 0x44], 0x1f"),
                          ("mov", "dword ptr [ecx + 0x34], 5")])

    def test_plan_31_turns_to_the_player_and_repeats_the_core_pose_and_sound(self):
        self.assertEqual([self.slot(0x6ce518, off) for off in (4, 8)], [0x574a81, 0x5751dd])
        self.assertEqual(struct.unpack("<9I", self.read(0x5751b9, 36)),
                         (0x574c22, 0x574f85, 0x574f85, 0x574f85, 0x574cda, 0x574f85, 0x574d44, 0x574f85, 0x574d96))
        self.assertEqual([self.slot(BABY_VTABLE, off) for off in (0xf8, 0x514, 0x524, 0x7ec, 0x814, 0x994)],
                         [0x4db896, 0x5db136, 0x5db168, 0x52c36c, 0x52cdf1, 0x5942ad])
        self.assertEqual(self.slot(0x434ee4, 4 * (20 - 1)), 0x434eb6)
        for address, expected in REACT_TO_NO_PLAN:
            self.assertEqual(self.at(address), [expected], hex(address))

    def test_the_active_goal_can_allow_no_while_blocking_words(self):
        # ReactToVoiceInterpretation keeps the two flags separately. The first gates
        # teaching and then goal 29, the second gates the reaction to negative feedback.
        self.assertEqual(self.at(0x599cbd, 0x599ce3, 0x59a417, 0x59a421, 0x59a811, 0x59a17a),
                         [("mov", "byte ptr [ebp - 0x38], al"), ("mov", "byte ptr [ebp - 0x34], al"),
                          ("mov", "eax, dword ptr [ebp - 0x38]"), ("je", "0x59a811"),
                          ("mov", "edx, dword ptr [ebp - 0x38]"), ("mov", "ecx, dword ptr [ebp - 0x34]")])
        # Goals clearing both in order. Bathtub, changing table, drop, emotion, high chair, crib,
        # picture book, No, couch, sleep, slide and teaching.
        for address, first, second in ((0x5432d9, "eax", "ecx"), (0x543791, "eax", "ecx"),
                                       (0x544454, "eax", "ecx"), (0x545acd, "ecx", "edx"),
                                       (0x546236, "eax", "ecx"), (0x547059, "eax", "ecx"),
                                       (0x548110, "edx", "eax"), (0x54cb3e, "eax", "ecx"),
                                       (0x54cd4f, "eax", "ecx"), (0x54d741, "eax", "ecx"),
                                       (0x54d7f7, "ecx", "edx"), (0x54f0aa, "ecx", "edx")):
            self.assertEqual(self.at(address, address + 10),
                             [("mov", f"byte ptr [{first} + 0x15d], 0"),
                              ("mov", f"byte ptr [{second} + 0x15e], 0")], hex(address))
        # PlayBlocks allows words for the approach (plan 23), then blocks them for construction
        # (25). The handoff and standing goals also block words when setting their plans.
        self.assertEqual(self.at(0x549174, 0x54917e, 0x5491ab, 0x5491b5, 0x54c148, 0x54c15c, 0x5508d4, 0x5508de),
                         [("mov", "byte ptr [edx + 0x15d], 1"), ("mov", "dword ptr [eax + 0x44], 0x17"),
                          ("mov", "byte ptr [ecx + 0x15d], 0"), ("mov", "dword ptr [edx + 0x44], 0x19"),
                          ("mov", "byte ptr [ecx + 0x15d], 0"), ("mov", "dword ptr [eax + 0x44], 0x1d"),
                          ("mov", "byte ptr [edx + 0x15d], 0"), ("mov", "dword ptr [eax + 0x44], 0x2a")])
        # HandFed and SuckleSprite allow words at step 0, then clear the flag at steps 4 and 8.
        for indices, branches, step, targets in ((0x56d627, 0x56d603, 4, [0x56cfea, 0x56d0bc]),
                                                (0x576bc9, 0x576ba5, 8, [0x576429, 0x576721])):
            self.assertEqual([self.slot(branches, 4 * self.read(indices + i, 1)[0]) for i in (0, step)], targets)
        self.assertEqual(self.at(0x54e318, 0x56d045, 0x56d0d3, 0x576440, 0x576738),
                         [("mov", "byte ptr [edx + 0x15d], 1"), ("mov", "byte ptr [eax + 0x15d], 1"),
                          ("mov", "byte ptr [eax + 0x15d], 0"), ("mov", "byte ptr [eax + 0x15d], 1"),
                          ("mov", "byte ptr [eax + 0x15d], 0")])

    def test_a_known_word_can_start_goal_29_when_teaching_does_not(self):
        # Concept >30 must be in the dictionary. The active goal's byte 0x15d permits goals 29 and 36.
        self.assertEqual(self.at(0x599cb7, 0x599d49, 0x599d89, 0x599da0, 0x599db7, 0x599dc3),
                         [("mov", "al, byte ptr [eax + 0x15d]"), ("mov", "byte ptr [ebp - 0x38], 0"),
                          ("mov", "byte ptr [ebp - 0x38], 0"), ("cmp", "dword ptr [ebp + 8], 0x1e"),
                          ("call", "0x44e369"), ("jne", "0x599e5b")])
        # The offered sprite, then a desktop match. No match, mic off, crying or already playing
        # with that sprite falls through to the check for goal 29 instead of teaching.
        self.assertEqual(self.at(0x59a46a, 0x59a484, 0x59a4bc, 0x59a4dd, 0x59a4f6, 0x59a520, 0x59a557),
                         [("mov", "eax, dword ptr [edx + 0x5430]"), ("call", "dword ptr [edx + 0x240]"),
                          ("call", "dword ptr [edx + 0x9e8]"), ("call", "dword ptr [edx + 0x528]"),
                          ("cmp", "dword ptr [eax + 0x5490], -1"), ("cmp", "dword ptr [eax + 4], 0x17"),
                          ("cmp", "ecx, dword ptr [ebp - 0x4c]")])
        self.assertEqual(self.at(0x59a4c9, 0x59a4ea, 0x59a4fd, 0x59a591),
                         [(jump, "0x59a811") for jump in ("je", "je", "jne", "jne")])
        self.assertEqual(self.at(0x59a811, 0x59a81c, 0x59a828, 0x59a82f, 0x59a885, 0x59a889, 0x59a895),
                         [("mov", "edx, dword ptr [ebp - 0x38]"), ("je", "0x59aaa3"),
                          ("cmp", "dword ptr [eax + 0x75c4], 0"), ("jg", "0x59aaa3"),
                          ("mov", "eax, dword ptr [ebp - 0x3c]"), ("push", "0x1d"), ("call", "0x5a9f57")])
        self.assertEqual(self.at(0x54cbb4, 0x54cbe5, 0x54cbef, 0x54cbf9, 0x54cc05),
                         [("xor", "eax, eax"), ("mov", "byte ptr [edx + 0x15c], 1"),
                          ("mov", "byte ptr [eax + 0x15f], 1"), ("mov", "dword ptr [ecx + 0x44], 0x20"),
                          ("mov", "dword ptr [edx + 0x34], 5")])

    def test_standing_practice_can_take_the_place_of_a_pillow_sit(self):
        # GenerateNewGoal passes two empty sprites, even though the active
        # sit targets a pillow. The standing filter checks both arguments.
        self.assertEqual(self.at(0x45417d, 0x454183, 0x45418c, 0x550463, 0x5505e3),
                         [("mov", "eax, dword ptr [0x7c8c10]"), ("mov", "ecx, dword ptr [0x7c8c10]"),
                          ("push", "3"), ("cmp", "edx, dword ptr [0x7c8c10]"),
                          ("cmp", "ecx, dword ptr [0x7c8c10]")])
        # From stage 4, draw at least 50 and pass urgency 7. Goal 38
        # matches the sit at 99, weighs 200 and selects plan 42.
        self.assertEqual(self.at(0x5503d2, 0x5503eb, 0x550401, 0x55040c, 0x5ca8a9, 0x5507e8, 0x5507ee, 0x5508de),
                         [("cmp", "dword ptr [ebp - 0x14], 4"), ("cmp", "edx, 0x32"), ("push", "7"),
                          ("call", "0x453851"), ("push", "0x63"), ("mov", "dword ptr [eax], 0x63"),
                          ("mov", "dword ptr [ebp - 0x18], 0xc8"), ("mov", "dword ptr [eax + 0x44], 0x2a")])

    def test_a_record_start_cancels_the_pillow_sit_but_a_later_music_event_can_interrupt_it(self):
        # Only event 17 about type 47 calls EventMusic. A priority of at least
        # 100 or a sleeping baby bypasses the deletion of all goals.
        self.assertEqual(self.at(0x530960, 0x530965, 0x530969, 0x530f37, 0x5326c3, 0x5326c7,
                                 0x5326d1, 0x5326de, 0x5326e2, 0x5326f8),
                         [("cmp", "eax, 0x2f"), ("cmp", "dword ptr [ebp - 0x2c], 0x11"),
                          ("jne", "0x530977"), ("call", "dword ptr [edx + 0x8b8]"),
                          ("cmp", "dword ptr [eax + 0x38], 0x64"), ("jge", "0x5326fb"),
                          ("call", "dword ptr [edx + 0x418]"), ("jne", "0x5326fb"),
                          ("push", "-1"), ("call", "dword ptr [edx + 0x34]")])
        # Goal 27 accepts event 13 as well. Priority 99 wins the tie with
        # the sit. A displaced running goal waits with status 2.
        self.assertEqual(self.at(0x54c782, 0x54c788, 0x54c78c, 0x54c9e8, 0x5ca8a9, 0x5ab83f,
                                 0x5ab85e, 0x5ab921, 0x54cab2),
                         [("cmp", "dword ptr [ebp + 0x10], 0x11"), ("cmp", "dword ptr [ebp + 0x10], 0xd"),
                          ("je", "0x54c795"), ("mov", "dword ptr [eax], 0x63"), ("push", "0x63"),
                          ("cmp", "dword ptr [ebp - 0x18], 0x62"), ("jl", "0x5ab862"),
                          ("mov", "dword ptr [edx + eax + 0x34], 2"), ("mov", "dword ptr [edx + 0x44], 7")])

    def test_an_awake_pillow_sitter_can_ask_to_be_picked_up(self):
        # The ordinary GenerateNewGoal search can run during goal 18. Its
        # constructor and first Execute leave +0x19 and +0x15f clear.
        self.assertEqual(self.at(0x55abd4, 0x55ac03, 0x454162, 0x454179, 0x45418c, 0x4541a8),
                         [("add", "eax, 0xf"), ("call", "dword ptr [edx + 0x3d8]"),
                          ("mov", "cl, byte ptr [eax + 0x19]"), ("jne", "0x4541ab"),
                          ("push", "3"), ("call", "dword ptr [eax + 0x3c]")])
        # Context 3, awake, player concept, clear busy flag. The two goals
        # excluded by ID are 24 and 10. The request matches the sit at 99.
        self.assertEqual(self.at(0x5509bb, 0x5509e5, 0x550a92, 0x550ad6, 0x550ba8, 0x550bac,
                                 0x550bcc, 0x550bd0, 0x55105f, 0x5ca8a9),
                         [("je", "0x5509c4"), ("je", "0x5509ee"), ("push", "0x1f"), ("je", "0x550adf"),
                          ("cmp", "dword ptr [eax + 4], 0x18"), ("jne", "0x550bb5"),
                          ("cmp", "dword ptr [eax + 4], 0xa"), ("jne", "0x550bd9"),
                          ("mov", "dword ptr [ecx], 0x63"), ("push", "0x63")])

    def test_a_pillow_sit_allows_the_care_search_and_yields_to_urgent_sleep(self):
        # The awake landing adds goal 18 at 99. Its constructor changes +0x18
        # only. Its first Execute selects plan 22 with the token defaults intact.
        self.assertEqual(self.at(0x5ca8a9, 0x5ca8ab, 0x547814, 0x5aa6ff, 0x547825),
                         [("push", "0x63"), ("push", "0x12"), ("call", "0x5aa69f"),
                          ("mov", "byte ptr [edx + 0x19], 0"), ("mov", "byte ptr [edx + 0x18], 0")])
        self.assertEqual(self.at(0x5aa281, 0x5aa29f, 0x547855, 0x547868, 0x54786f),
                         [("mov", "byte ptr [ecx + 0x15c], 0"), ("mov", "byte ptr [ecx + 0x15f], 0"),
                          ("je", "0x547865"), ("mov", "dword ptr [edx + 0x44], 0x16"), ("jmp", "0x54787b")])
        # HandleBiorhythms searches context 1. The separate crying check searches
        # context 3 every 70 updates. The diaper and cry filters both return 99.
        self.assertEqual(self.at(0x55a585, 0x55ab75, 0x55ab91, 0x5572ff, 0x55731b, 0x557337),
                         [("mov", "cl, byte ptr [eax + 0x19]"), ("push", "1"), ("call", "dword ptr [eax + 0x3c]"),
                          ("mov", "ecx, 0x46"), ("push", "3"), ("call", "dword ptr [edx + 0x3c]")])
        self.assertEqual(self.at(0x54bbc9, 0x54bf0a, 0x5442ae),
                         [("mov", "cl, byte ptr [eax + 0x15f]"), ("mov", "dword ptr [ecx], 0x63"),
                          ("mov", "dword ptr [eax], 0x63")])
        # Sleep matches the sit below ten energy. At ten through 29 it waits.
        self.assertEqual(self.at(0x54d62e, 0x54d632, 0x54d63e, 0x54d652, 0x54d656, 0x54d662),
                         [("cmp", "dword ptr [ebp - 0x24], 0xa"), ("jge", "0x54d652"),
                          ("mov", "dword ptr [eax], 0x63"), ("cmp", "dword ptr [ebp - 0x24], 0x1e"),
                          ("jge", "0x54d66a"), ("mov", "dword ptr [ecx], 0x4b")])
        self.assertEqual(self.at(0x5ab83f, 0x5ab85e, 0x5ab921),
                         [("cmp", "dword ptr [ebp - 0x18], 0x62"), ("jl", "0x5ab862"),
                          ("mov", "dword ptr [edx + eax + 0x34], 2")])

    def test_a_drop_or_reply_holds_off_a_due_diaper_and_a_new_request(self):
        # InternalInitialize leaves +0x15f clear. Execute sets it before picking the
        # plan on a drop, No, repetition, slide and teaching conversation.
        self.assertEqual(self.at(0x5aa29f), [("mov", "byte ptr [ecx + 0x15f], 0")])
        for instruction, first, second, plan in ((0x544468, "edx", "eax", "8"), (0x54cb52, "edx", "eax", "0x1f"),
                                                  (0x54cbef, "eax", "ecx", "0x20"), (0x54d80b, "eax", "ecx", "0x24"),
                                                  (0x54f0be, "eax", "ecx", "0x28")):
            self.assertEqual(self.at(instruction, instruction + 10),
                             [("mov", f"byte ptr [{first} + 0x15f], 1"),
                              ("mov", f"dword ptr [{second} + 0x44], {plan}")], hex(instruction))
        # The two filters return zero with the byte set. A helper to turn down
        # every incoming goal would also suppress unrelated actions.
        for address in (0x54bbc9, 0x550ace):
            self.assertEqual(self.at(address, address + 6, address + 8, address + 10),
                             [("mov", "cl, byte ptr [eax + 0x15f]"), ("test", "ecx, ecx"),
                              ("je", hex(address + 17)), ("xor", "eax, eax")], hex(address))

    def test_play_after_a_toy_lesson_postpones_goal_29_for_42_updates(self):
        # After the new search finds a toy, goal 36 sets the counter before it finishes.
        self.assertEqual(self.at(0x54f438), [("mov", "dword ptr [ecx + 0x75c4], 0x2a")])
        # RunUpdate uses a pointer 0x3b50 into the baby. Decrement once, stopping at zero.
        self.assertEqual(self.at(0x5876d8, 0x5876de, 0x5876e7, 0x5876f3, 0x5876fa, 0x587702),
                         [("mov", "eax, dword ptr [edx + 0x3a74]"), ("sub", "eax, 1"),
                          ("mov", "dword ptr [ecx + 0x3a74], eax"), ("cmp", "dword ptr [edx + 0x3a74], 0"),
                          ("jge", "0x58770c"), ("mov", "dword ptr [eax + 0x3a74], 0")])
        # Restore the baby pointer for HandleVoiceRecognition. Goal 29 waits for the same field.
        self.assertEqual(self.at(0x588068, 0x58807a, 0x59a828, 0x59a82f),
                         [("sub", "ecx, 0x3b50"), ("call", "dword ptr [edx + 0x79c]"),
                          ("cmp", "dword ptr [eax + 0x75c4], 0"), ("jg", "0x59aaa3")])

    def test_plan_32_promotes_a_beginner_before_the_next_word_can_train_it(self):
        # One skill read precedes promotion and training. The latter uses the saved stage.
        self.assertEqual([self.slot(BABY_VTABLE, off) for off in (0x624, 0x628)], [0x44a03c, 0x44a074])
        self.assertEqual(self.at(0x44a0ae), [("mov", "dword ptr [eax + edx*4 + 0x95448], ecx")])
        for address, expected in HEARD_WORD:
            self.assertEqual(self.at(address), [expected], hex(address))

    def test_plan_32_turns_and_requests_a_word_while_listening(self):
        self.assertEqual(struct.unpack("<9I", self.read(0x575b66, 36)),
                         (0x5756fa, 0x575a9f, 0x575a9f, 0x575a9f, 0x5757c0, 0x5757fd, 0x575958, 0x575a9f, 0x575a26))
        for address, expected in REACT_TO_SOUND_PLAN:
            self.assertEqual(self.at(address), [expected], hex(address))

    def test_a_beginner_attempts_a_word_with_its_first_phoneme_or_a_generic_sound(self):
        # A request must find the waiting slot free. DumbDownVocalization then tests the current stage.
        self.assertEqual(self.at(0x43531f, 0x43532d, 0x43533c, 0x43535e),
                         [("call", "0x5993e8"), ("jmp", "0x435364"), ("call", "0x5992e4"),
                          ("call", "dword ptr [edx + 0x5c0]")])
        self.assertEqual([self.slot(BABY_VTABLE, off) for off in (0x5c0, 0x5dc, 0x7b0)],
                         [0x434a5d, 0x43589f, 0x59b2ea])
        for address, expected in SPEECH_ATTEMPT:
            self.assertEqual(self.at(address), [expected], hex(address))
        # GetABabyTalkAttempt chooses one of six. MapBabyTalkWordIndexToAttemptSound instead
        # uses the first phoneme of the requested word and the same 22 actions as babble.
        self.assertEqual(self.at(*range(0x4358b0, 0x4358a4, -2)),
                         [("push", hex(action)) for action in (27, 28, 33, 29, 30, 31)])
        branches = struct.unpack("<22I", self.read(0x59b9c0, 88))
        for branch, action in zip(branches, BABBLE_ACTIONS, strict=True):
            command, operands = self.at(branch)[0]
            self.assertEqual((command, operands.rsplit(", ", 1)[-1]), ("mov", hex(action)), hex(branch))

    def test_word_memory_initial_strengths_and_learning(self):
        # Only empty memory uses the defaults. Concepts 31–87, 93 and 94 get 50 for the first
        # entry's first word and 20 for its alternatives. All other words start at 0.
        self.assertEqual(self.at(0x44d9fa, 0x44da09, 0x44dc23, 0x44dc67, 0x44dc7c, 0x44dcb0, 0x44dcc5),
                         [("mov", "eax, dword ptr [edx + 0x95440]"), ("sete", "cl"), ("je", "0x44df2e"),
                          ("cmp", "dword ptr [ecx + edx + 4], 0x1e"), ("cmp", "dword ptr [ecx + edx + 4], 0x58"),
                          ("cmp", "dword ptr [edx + eax + 4], 0x5d"), ("cmp", "dword ptr [edx + eax + 4], 0x5e")])
        self.assertEqual(self.at(0x44de28, 0x44de2e, 0x44de40, 0x44de55, 0x44de7a),
                         [("cmp", "dword ptr [ebp - 0x34], 0"), ("cmp", "dword ptr [ebp - 0x38], 0"),
                          ("and", "eax, 0x32"), ("and", "ecx, 0x14"), ("call", "0x59941a")])
        # A positive training adds 20 and takes 5 from every other word for this concept.
        # Stage 1 caps both writes at 50 before SetStrength applies the general 0–100 limits.
        self.assertEqual(self.at(0x44df70, 0x44dfab, 0x44dfbc, 0x44dfc8, 0x44dfec),
                         [("cmp", "dword ptr [ebp - 0x2c], 1"), ("add", "ecx, 0x14"),
                          ("cmp", "dword ptr [ebp - 0x2c], 1"), ("mov", "dword ptr [ebp - 0x28], 0x32"),
                          ("call", "0x599759")])
        self.assertEqual(self.at(0x44e0c2, 0x44e0c5, 0x44e10f, 0x44e120, 0x44e12c, 0x44e164),
                         [("cmp", "ecx, dword ptr [ebp + 0xc]"), ("je", "0x44e169"), ("sub", "ecx, 5"),
                          ("cmp", "dword ptr [ebp - 0x2c], 1"), ("mov", "dword ptr [ebp - 0x28], 0x32"),
                          ("call", "0x599759")])

    def test_whole_words_use_the_tone_only_for_the_last_phoneme(self):
        # The speech stage 4 shortcut, then the tiredness draw affecting tones 4 and 1 only.
        self.assertEqual(self.at(0x434b26, 0x434b3f, 0x434b67, 0x434b8c, 0x434bd7, 0x434be0, 0x434be9),
                         [("push", "0x46"), ("push", "0x32"), ("call", "dword ptr [eax + 0x7b0]"),
                          ("call", "dword ptr [edx + 0x5e0]"), ("cmp", "dword ptr [ecx + 0x20], 4"),
                          ("cmp", "dword ptr [edx + 0x20], 1"), ("mov", "dword ptr [eax + 0x20], 0")])
        # HandleVocalization plays each syllable once. Only the last one finishes the request.
        self.assertEqual(self.at(0x434212, 0x43422b, 0x43423a, 0x43425e, 0x434283),
                         [("call", "dword ptr [edx + 0x5e0]"), ("call", "dword ptr [edx + 0x8ec]"),
                          ("add", "ecx, 1"), ("jl", "0x4342e8"), ("call", "0x453870")])
        self.assertEqual(self.at(0x4358d3, 0x4358d9, 0x43592c, 0x4362c1),
                         [("add", "edx, 1"), ("jge", "0x4358f0"), ("jmp", "dword ptr [ecx*4 + 0x4362cc]"),
                          ("mov", "eax, 0x67")])
        # Each branch tests tones 1 through 5, then gives the default and the nonfinal action.
        branches = struct.unpack("<22I", self.read(0x4362cc, 88))
        for start, end, row, babble in zip(branches, (*branches[1:], 0x4362c1), PHONEME_ACTIONS, BABBLE_ACTIONS,
                                           strict=True):
            code = list(self.decoder.disasm(self.read(start, end - start), start))
            self.assertEqual([i.op_str for i in code if i.mnemonic == "cmp"],
                             [f"dword ptr [ebp + 0x10], {tone}" for tone in range(1, 6)])
            actions = [int(i.op_str.split(", ")[1], 0) for i in code
                       if i.mnemonic == "mov" and i.op_str.startswith("eax, 0x")]
            self.assertEqual(actions, [*row[2:], babble, row[1], row[0]], hex(start))

    def test_all_three_child_scripts_supply_the_spoken_syllables(self):
        # The 22 actions of tone 5 and the six stage 1 attempts already belong to the ordinary voice.
        # The other six columns and action 117 join the house with the microphone.
        self.assertTrue({27, 28, 33, 29, 30, 31, *BABBLE_ACTIONS} <= set(VOCAL_ACTIONS))
        actions = {action for row in PHONEME_ACTIONS for action in row}
        self.assertEqual(len(actions), 132)
        self.assertEqual(set(SPEECH_ACTIONS), actions | {117})
        self.assertTrue(set(SPEECH_ACTIONS).isdisjoint(VOCAL_ACTIONS))
        module = PeFile(Path(GAME_DIR) / "Resource/BabyzRez.dll")
        specs = command_table(self.exe.data)
        for name, count in (("CU", 1255), ("SH", 1149), ("CR", 1253)):
            with self.subTest(name=name):
                child = ScpFile(module.get("SCP", name), specs)
                scripts = vocal_actions([(name, child)], SPEECH_ACTIONS)
                self.assertEqual(sum(map(len, scripts.values())), count)
                self.assertTrue(all(len(sounds) == 1 and len(sounds[0][1]) == 1
                                    for variants in scripts.values() for _, sounds in variants))

    def test_the_microphone_and_a_matching_object_can_start_a_teaching_conversation(self):
        self.assertEqual(self.slot(BABY_VTABLE, 0x528), 0x5db181)
        self.assertEqual(self.at(0x5db18f), [("mov", "cl, byte ptr [eax + 9]")])
        # The earlier offered and desktop match tests lead here. Goal 36 uses the same
        # priority as 29 and passes the concept and a recognition word to plan 40.
        self.assertEqual(self.at(0x59a5c3, 0x59a5d4, 0x59a62c, 0x59a630, 0x59a63c, 0x59a678),
                         [("call", "0x44e500"), ("call", "0x44ed1c"), ("mov", "eax, dword ptr [ebp - 0x3c]"),
                          ("push", "0x24"), ("call", "0x5a9f57"), ("call", "dword ptr [edx + 0x10]")])
        self.assertEqual([self.slot(0x6ce12c, off) for off in (0xc, 4)], [0x54f01d, 0x54f02c])
        self.assertEqual(self.at(0x54f024, 0x54f0c8, 0x54f0d8, 0x54f0e4),
                         [("xor", "eax, eax"), ("mov", "dword ptr [ecx + 0x44], 0x28"),
                          ("mov", "dword ptr [edx + 0x68], ecx"), ("mov", "dword ptr [edx + 0x6c], ecx")])
        # Success searches again, drops the queue and adds goal 23 at priority 98.
        self.assertEqual(self.at(0x54f108, 0x54f133, 0x54f139, 0x54f190, 0x54f192, 0x54f438),
                         [("call", "dword ptr [eax + 0x9e8]"), ("call", "dword ptr [edx + 0x34]"),
                          ("mov", "dword ptr [eax + 0x38], 0x64"), ("push", "0x62"), ("push", "0x17"),
                          ("mov", "dword ptr [ecx + 0x75c4], 0x2a")])

    def test_teaching_uses_the_preferred_entry_and_adjusts_the_attempt_to_its_strength(self):
        # The strongest talk word's first recognition word selects the entry. The plan
        # starts with its first talk word and the preferred word's strength.
        self.assertEqual(self.at(0x44e8ed, 0x44edd5, 0x44ee11, 0x44ee1a, 0x577841, 0x577875, 0x577881),
                         [("jle", "0x44e8fb"), ("cmp", "eax, dword ptr [ebp + 8]"), ("xor", "edx, edx"),
                          ("mov", "eax, dword ptr [eax + edx + 4]"), ("call", "0x44eb6f"), ("call", "0x59969a"),
                          ("jne", "0x5778f3")])
        self.assertEqual(self.at(0x57792b, 0x5779d4, 0x5779ec, 0x577a43),
                         [("call", "0x44e500"), ("call", "0x5996fe"), ("call", "0x44ee3d"),
                          ("call", "dword ptr [edx + 0x7ac]")])
        self.assertEqual(self.slot(BABY_VTABLE, 0x7ac), 0x434bf6)
        self.assertEqual(self.at(0x434bff, 0x434c10, 0x434c1c, 0x434c22, 0x434c28),
                         [("cmp", "dword ptr [ebp + 0xc], 0"), ("mov", "dword ptr [eax + 4], 0x75"),
                          ("cmp", "dword ptr [ebp + 0xc], 0x32"), ("cmp", "dword ptr [ebp + 0xc], 0x1e"),
                          ("push", "0x32")])
        self.assertEqual(self.at(0x434c41, 0x434c43, 0x434c70, 0x434c8f, 0x434c98, 0x434c9e, 0x434cba),
                         [("push", "1"), ("push", "0x32"), ("call", "dword ptr [edx + 0x5e0]"),
                          ("mov", "dword ptr [edx + 0x20], 1"), ("cmp", "dword ptr [ebp + 0xc], 0x4b"),
                          ("push", "0x32"), ("mov", "dword ptr [eax + 0x20], 4")])

    def test_a_toy_lesson_addresses_following_words_to_the_learner(self):
        # ReactToUserTeaching rejects concept 2 before setting the listener at 0x7c710c + 12.
        # The shell frame goes beside it before the comparison with the taught concept.
        self.assertEqual(self.at(0x59b01d, 0x59b042, 0x59b04a, 0x59b04e, 0x59b06a, 0x59b077, 0x59b07a),
                         [("mov", "dword ptr [ebp - 0x4c], ecx"), ("call", "0x44e3cd"),
                          ("cmp", "dword ptr [ebp - 0x14], 2"), ("jne", "0x59b06a"),
                          ("mov", "dword ptr [ebp - 0x38], 0x7c710c"), ("cmp", "ecx, dword ptr [eax + 0xc]"),
                          ("je", "0x59b0d3")])
        self.assertEqual(self.at(0x59b09f, 0x59b0a2, 0x59b0d8, 0x59b0de, 0x59b0e7),
                         [("mov", "eax, dword ptr [ebp - 0x4c]"), ("mov", "dword ptr [edx + 0xc], eax"),
                          ("mov", "ecx, dword ptr [eax + 0x67c]"), ("mov", "dword ptr [0x7c711c], ecx"),
                          ("cmp", "edx, dword ptr [ebp + 8]")])
        # ReactToVoiceInterpretation keeps the same pointer, permits one's own name and
        # returns before the switch if a different baby is addressed.
        self.assertEqual(self.at(0x599ed2, 0x599ed8, 0x599ed9, 0x599ede, 0x611eff, 0x611f02, 0x599eef),
                         [("mov", "eax, dword ptr [ebp - 0x548]"), ("push", "eax"), ("mov", "ecx, 0x7c710c"),
                          ("call", "0x611ef0"), ("cmp", "ecx, dword ptr [eax + 0xc]"), ("je", "0x611f9f"),
                          ("mov", "dword ptr [0x7c711c], edx")])
        self.assertEqual(self.at(0x599ef5, 0x599ef9, 0x599f09, 0x599f23, 0x599f2b, 0x599f61, 0x599ff4),
                         [("cmp", "dword ptr [ebp + 8], 1"), ("je", "0x599ff9"), ("mov", "eax, dword ptr [0x7c7118]"),
                          ("mov", "edx, dword ptr [0x7c7118]"), ("cmp", "edx, dword ptr [ebp - 0x548]"),
                          ("je", "0x599ff9"), ("jmp", "0x59ab55")])

    def test_praise_reinforces_the_word_and_correction_can_suggest_another_one(self):
        self.assertEqual(self.slot(BABY_VTABLE, 0x7a8), 0x59b002)
        self.assertEqual(self.at(0x59b04a, 0x59b050, 0x59b0e7, 0x59b0ec, 0x59b0f2, 0x59b10c, 0x44ef58, 0x44ef5d),
                         [("cmp", "dword ptr [ebp - 0x14], 2"), ("mov", "byte ptr [ebp - 0x24], 0"),
                          ("cmp", "edx, dword ptr [ebp + 8]"), ("cmp", "dword ptr [ebp - 0x14], 3"),
                          ("cmp", "dword ptr [ebp - 0x14], 4"), ("call", "0x44ee3d"),
                          ("cmp", "eax, dword ptr [ebp + 0xc]"), ("mov", "al, 1")])
        # Adjust before positive training. Negative training reverses both amounts.
        self.assertEqual(self.at(0x59b170, 0x59b185, 0x59b18c, 0x59b1a5, 0x59b1ac, 0x44dfb6, 0x44e11a),
                         [("call", "dword ptr [eax + 0x7ac]"), ("push", "1"), ("call", "0x44df3f"),
                          ("push", "0"), ("call", "0x44df3f"), ("sub", "edx, 0x14"), ("add", "edx, 5")])
        # A corrected pronunciation follows the new word. No draws by position and
        # increments a position equal to the old ID. Both replies start with action 111.
        self.assertEqual(self.at(0x59b1c2, 0x59b1f3, 0x44e985, 0x44e993, 0x44e99b, 0x59b21b, 0x59b223),
                         [("call", "0x44eb6f"), ("call", "0x44e500"), ("call", "0x4f9165"),
                          ("cmp", "edx, dword ptr [ebp + 0x14]"), ("add", "eax, 1"), ("call", "0x59969a"),
                          ("mov", "dword ptr [eax + 4], 0x6f")])
        self.assertEqual(self.at(0x59b271, 0x59b27a, 0x59b2a8, 0x59b2b9, 0x435853, 0x435855, 0x43585d),
                         [("mov", "dword ptr [edx + 4], 0x75"), ("push", "0x32"),
                          ("mov", "dword ptr [ecx + 0x20], 1"), ("call", "dword ptr [eax + 0x5d0]"),
                          ("push", "0x19"), ("push", "0x16"), ("call", "0x4f9033")])

    def test_a_teaching_search_includes_the_toys_of_visible_characters(self):
        # GenericFindDesktopConceptMatch asks GetAllToys for the room. It follows
        # the room search with a loop over each character's host at +0x3b50.
        self.assertEqual(self.slot(BABY_VTABLE, 0x488), 0x5d7043)
        self.assertEqual(self.at(0x594bba, 0x594bcc, 0x5d721d, 0x5d7221, 0x5d727b, 0x5d7348,
                                 0x5d7395, 0x5d73ba, 0x5d73c0, 0x5d73c5),
                         [("push", "0"), ("call", "dword ptr [edx + 0x488]"),
                          ("cmp", "dword ptr [ebp + 0xc], 0"), ("jne", "0x5d73e0"), ("call", "0x5401e0"),
                          ("call", "0x5dbf40"), ("jge", "0x5d73c7"), ("add", "ecx, 0x3b50"),
                          ("call", "0x5e458f"), ("jmp", "0x5d737a")])
        # Plan 40 rejects contained toys, but a character is exempt.
        self.assertEqual(self.at(0x5d655b, 0x5d6565, 0x5d6567, 0x5d6569),
                         [("call", "dword ptr [edx + 0x18]"), ("je", "0x5d656e"),
                          ("xor", "al, al"), ("jmp", "0x5d6640")])

    def test_a_spoken_word_can_match_a_grabbed_toy_or_the_one_already_in_play(self):
        # RunClicks sets the cursor as grabber, then compares the host's Area
        # with the current one. Ordinary grabs keep or move the toy there.
        self.assertEqual(self.at(0x640643, 0x640661, 0x6406b2, 0x6406f9, 0x64070b, 0x640727, 0x640730, 0x640745),
                         [("mov", "eax, dword ptr [0x7c71a0]"), ("call", "dword ptr [eax + 0x290]"),
                          ("mov", "eax, dword ptr [edx + 0x43f0]"), ("mov", "ecx, dword ptr [0x7c7420]"),
                          ("je", "0x64074a"), ("call", "dword ptr [edx + 0x238]"), ("jne", "0x64074a"),
                          ("call", "0x5f3a73")])
        # Check goal 23's sprite against the match only after searching. The same
        # sprite takes the branch to the ordinary word response, goal 29.
        self.assertEqual(self.at(0x59a4bc, 0x59a520, 0x59a524, 0x59a552, 0x59a557, 0x59a55a, 0x59a591, 0x59a889),
                         [("call", "dword ptr [edx + 0x9e8]"), ("cmp", "dword ptr [eax + 4], 0x17"),
                          ("jne", "0x59a573"), ("mov", "ecx, dword ptr [eax + 0xc]"),
                          ("cmp", "ecx, dword ptr [ebp - 0x4c]"), ("sete", "dl"), ("jne", "0x59a811"),
                          ("push", "0x1d")])

    def test_a_greeting_pillow_sit_or_nap_rewards_the_main_sprite_before_success(self):
        # The pillow stays the first target for both the sleeping and awake landings.
        self.assertEqual(self.at(0x5ca744, 0x5ca765, 0x5ca88a, 0x5ca8ab),
                         [("add", "ecx, 0x47ac"), ("push", "0x20"), ("add", "ecx, 0x47ac"), ("push", "0x12")])
        for flags, reward in ((0x56c920, 0x56c93a), (0x56f740, 0x56f757), (0x57601a, 0x576031)):
            self.assertEqual(self.at(flags, flags + 2, reward, reward + 26),
                             [("push", "0"), ("push", "1"), ("call", "dword ptr [edx + 0x8dc]"),
                              ("call", "dword ptr [edx + 0x54]")])

    def test_play_after_a_lesson_or_request_can_take_a_toy_from_the_cursor(self):
        # Both searches feed goal 23. During pickup another holder only
        # fails the approach when IsSpriteInContainer1 also returns true.
        self.assertEqual(self.at(0x54f108, 0x54f192, 0x57a67f, 0x551411, 0x56fb29, 0x56fb35,
                                 0x56fb38, 0x56fb4f, 0x56fb5c, 0x56fb72),
                         [("call", "dword ptr [eax + 0x9e8]"), ("push", "0x17"),
                          ("call", "dword ptr [edx + 0x9e8]"), ("push", "0x17"),
                          ("call", "dword ptr [edx + 0x444]"), ("cmp", "eax, dword ptr [ebp - 8]"),
                          ("je", "0x56fb77"), ("call", "dword ptr [edx + 0x460]"),
                          ("je", "0x56fb77"), ("call", "dword ptr [edx + 0x58]")])
        # AttachSprite sets the baby as grabber. SetGrabbing clears the
        # cursor's toy when the earlier grabber was the cursor.
        self.assertEqual(self.at(0x55ca87, 0x5d8096, 0x642b6c, 0x642b83, 0x642bfe),
                         [("call", "dword ptr [eax + 0x49c]"), ("call", "dword ptr [edx + 0x290]"),
                          ("cmp", "ecx, dword ptr [0x7c71a0]"), ("mov", "dword ptr [ebp - 8], 0"),
                          ("mov", "dword ptr [0x7c8574], ecx")])

    def test_the_teaching_search_can_match_milk_or_food_in_the_hand(self):
        # GenericFindDesktopConceptMatch checks each toy's word, compares
        # distances between draw points and keeps the earlier toy on a tie.
        self.assertEqual(self.at(0x594bcc, 0x594c56, 0x594c5c, 0x594d1b, 0x594d84, 0x594e20, 0x594e23),
                         [("call", "dword ptr [edx + 0x488]"), ("call", "dword ptr [edx + 0x240]"),
                          ("cmp", "eax, dword ptr [ebp + 8]"), ("call", "dword ptr [eax + 0x40]"),
                          ("call", "dword ptr [eax + 0x40]"), ("cmp", "edx, dword ptr [ebp - 0x3c]"),
                          ("jge", "0x594e31")])
        # The Spoon and Bowl click handlers both delegate to AlpoSprite::RunClicks.
        # GetWordConceptIndex returns the field Sprite_Milk initializes to 108.
        self.assertEqual(self.at(0x63d664, 0x696569, 0x40f57a, 0x69ffd0),
                         [("call", "0x64029f"), ("call", "0x64029f"), ("mov", "eax, dword ptr [eax + 0x3e08]"),
                          ("mov", "dword ptr [edx + 0x3e08], 0x6c")])
        # GetSprite installs the click table for the Host and the toy's main table.
        for name, table, clicks in (("Milk Bottle", 0x25f0, b"AlpoSprite"), ("Spoon", 0x2600, b"Sprite_Spoon"),
                                    ("Banana Food Jar", 0x35c0, b"Sprite_Bowl"),
                                    ("Oatmeal Food Bowl", 0x35c0, b"Sprite_Bowl")):
            module = PeFile(Path(GAME_DIR) / "Resource/Toyz" / f"{name}.toy")

            def read(rva, size):
                offset = module.rva_offset(rva, size)
                return module.data[offset:offset + size]

            for slot, method in ((-0x38, b"?RunClicks@" + clicks), (0x240, b"?GetWordConceptIndex@AlpoSprite"),
                                 (0x290, b"?SetGrabbing@AlpoSprite")):
                thunk, = struct.unpack("<I", read(table + slot, 4))
                jump, address = struct.unpack("<2sI", read(thunk - 0x10000000, 6))
                self.assertEqual(jump, b"\xff\x25", name)
                symbol, = struct.unpack("<I", read(address - 0x10000000, 4))
                self.assertEqual(read(symbol + 2, len(method) + 2), method + b"@@", name)

    def test_plan_40_can_teach_the_food_on_an_offered_spoon(self):
        # SetFood copies the jar's concept. ReactToVoiceInterpretation gives a
        # matching offer at +0x5430 precedence over the ordinary desktop search.
        self.assertEqual(self.at(0x63cad9, 0x63e251, 0x63e25d, 0x59a46a, 0x59a484, 0x59a493, 0x59a4a8, 0x59a4bc),
                         [("call", "dword ptr [edx + 0x240]"), ("mov", "eax, dword ptr [ebp + 0x14]"),
                          ("call", "dword ptr [edx + 0x244]"), ("mov", "eax, dword ptr [edx + 0x5430]"),
                          ("call", "dword ptr [edx + 0x240]"), ("jne", "0x59a4a4"), ("jne", "0x59a4c5"),
                          ("call", "dword ptr [edx + 0x9e8]")])
        # Plan 40 rejects a contained, unrooted sprite. The cursor is the grabber.
        # IsSpriteInContainer1 checks the actual host before returning false for a loose sprite.
        self.assertEqual(self.at(0x5782b7, 0x5782c4, 0x5782ec, 0x5782f9, 0x57830f),
                         [("call", "dword ptr [eax + 0x460]"), ("je", "0x578325"),
                          ("call", "dword ptr [edx + 0x334]"), ("jne", "0x578325"),
                          ("call", "dword ptr [edx + 0x58]")])
        self.assertEqual(self.slot(BABY_VTABLE, 0x460), 0x5d6528)
        self.assertEqual(self.at(0x5d6542, 0x649bf6, 0x5d6571, 0x5d65b6, 0x5d661e, 0x5d662d),
                         [("call", "0x649b88"), ("cmp", "eax, dword ptr [0x7c71a0]"),
                          ("mov", "ecx, dword ptr [eax + 0x43f0]"), ("je", "0x5d6616"),
                          ("call", "dword ptr [edx + 0x334]"), ("mov", "dword ptr [ebp - 0x28], 0")])

    def test_plan_40_approaches_the_named_sprite_and_can_go_back_to_it(self):
        self.assertEqual([self.slot(0x6ce5cc, off) for off in (4, 8)], [0x5777b6, 0x5787ff])
        branches = struct.unpack("<9I", self.read(0x5787b0, 36))
        self.assertEqual({i: branches[j] for i, j in enumerate(self.read(0x5787d4, 43)) if branches[j] != 0x578262},
                         {0: 0x577de9, 4: 0x577eaf, 5: 0x577efc, 6: 0x577f8b, 8: 0x5780ba,
                          40: 0x578195, 41: 0x5781f7, 42: 0x578232})
        # Drama 2 counts occurrences in the last 60 seconds. The first deadline is 10 to 20 seconds.
        self.assertEqual(self.at(0x45398e, 0x45399f, 0x4539b8, 0x4539d1, 0x577817, 0x577822),
                         [("mov", "eax, 2"), ("mov", "dword ptr [edx + eax + 0x14], 0x3c"),
                          ("mov", "dword ptr [edx + eax + 0x18], 0"), ("mov", "dword ptr [edx + eax + 0x1c], 1"),
                          ("push", "2"), ("call", "0x453870")])
        self.assertEqual(self.at(0x577b58, 0x577b5e, 0x577b60, 0x577b62, 0x577b7f, 0x577b9a, 0x577c07, 0x577c21),
                         [("call", "dword ptr [eax + 0x614]"), ("push", "0x14"), ("push", "0xa"), ("call", "0x4f9165"),
                          ("mov", "byte ptr [edx + 0x8c], 1"), ("call", "dword ptr [edx + 0x994]"),
                          ("push", "0x28"), ("call", "dword ptr [edx + 0x68]")])
        # Walk to the object, turn toward the player and check reach during the core action.
        self.assertEqual(self.at(0x5781a6, 0x5781b3, 0x5781bd, 0x5781ef, 0x5781fa, 0x578200, 0x578232),
                         [("mov", "dword ptr [eax + 0x4614], 0x20"), ("mov", "byte ptr [ecx + 0x461c], 1"),
                          ("mov", "byte ptr [edx + 0x4629], 1"), ("call", "dword ptr [edx + 0x7ec]"),
                          ("cmp", "dword ptr [eax + 0x40], 0x1e"), ("push", "8"), ("push", "0")])
        self.assertEqual(self.at(0x577e1a, 0x577e64, 0x577ee7, 0x577f34, 0x577f3f, 0x577f56),
                         [("cmp", "dword ptr [ebp - 0xf8], 0x3c"), ("mov", "dword ptr [eax + 0x462c], 0xb"),
                          ("call", "dword ptr [eax + 0x814]"), ("call", "dword ptr [eax + 0x6b4]"),
                          ("cmp", "eax, 1"), ("push", "0x28")])
        self.assertEqual(self.at(0x577f94, 0x577f97, 0x577fb7, 0x577fbb, 0x57803b, 0x57805a, 0x57806f, 0x57808a),
                         [("cmp", "edx, dword ptr [ecx + 0x54]"), ("jg", "0x578008"),
                          ("cmp", "dword ptr [eax + 0x3c], 0xa"), ("jg", "0x578008"),
                          ("cmp", "dword ptr [ecx + 0x60], 0x46"), ("cmp", "edx, 0xa"),
                          ("call", "0x4f8f9a"), ("push", "4")])
        self.assertEqual(self.at(0x57810c, 0x578116, 0x578165, 0x57817f),
                         [("push", "0x15"), ("call", "dword ptr [edx + 0x410]"),
                          ("call", "dword ptr [edx + 0x8dc]"), ("call", "dword ptr [edx + 0x54]")])

    def test_teaching_looks_between_the_player_and_the_sprite_and_listens_for_corrections(self):
        self.assertEqual(self.at(0x577d3d, 0x577d94, 0x578293, 0x5782b7, 0x5782ec, 0x57830f),
                         [("call", "0x599055"), ("sub", "ecx, 1"), ("cmp", "ecx, 1"),
                          ("call", "dword ptr [eax + 0x460]"), ("call", "dword ptr [edx + 0x334]"),
                          ("call", "dword ptr [edx + 0x58]")])
        self.assertEqual(self.at(0x5783b0, 0x5783c9, 0x5783e0, 0x57840e, 0x578427, 0x578453),
                         [("cmp", "dword ptr [edx + 0x5c], 0x1c"), ("cmp", "edx, 5"), ("call", "dword ptr [edx + 0xf8]"),
                          ("cmp", "dword ptr [edx + 0x5c], 0xe"), ("cmp", "edx, 5"), ("call", "dword ptr [edx + 0x7f4]")])
        # Requests wait 28 updates. A recent phrase can change the reply and extends
        # the deadline by 5 to 8 seconds. After action 111 the next attempt uses tone 1.
        self.assertEqual(self.at(0x578500, 0x578513, 0x578545, 0x57855d, 0x578569, 0x5785bf),
                         [("call", "dword ptr [edx + 0x5a8]"), ("mov", "dword ptr [ecx + 0x78], 0x1c"),
                          ("cmp", "dword ptr [ebp - 0x10], 1"), ("cmp", "edx, dword ptr [ecx + 0x44]"),
                          ("cmp", "dword ptr [eax + 0x78], 0"), ("call", "dword ptr [eax + 0x7a8]")])
        # ReactToUserTeaching returns false for another name. The plan then goes to step 8.
        self.assertEqual(self.at(0x5785d1, 0x5785d4, 0x5785d6, 0x5785d8, 0x5785ec, 0x5785f5, 0x5785f7, 0x5785f9),
                         [("mov", "byte ptr [ebp - 0x58], cl"), ("push", "8"), ("push", "5"), ("call", "0x4f9165"),
                          ("mov", "edx, dword ptr [ebp - 0x58]"), ("test", "edx, edx"), ("jne", "0x578629"), ("push", "8")])
        self.assertEqual(self.at(0x578641, 0x578673),
                         [("cmp", "dword ptr [ecx + 0x759c], 0x6f"), ("mov", "dword ptr [eax + 0x75b8], 1")])

    def test_run_update_lowers_discipline_and_soothing_every_420_shell_frames(self):
        # RunUpdate uses the AlpoSprite subobject at +0x3b50. The two counts are at +0x7448 and +0x744c.
        self.assertEqual(self.at(0x5879ed, 0x5879f2, 0x5879f9, 0x5879fe, 0x587a00, 0x587a02),
                         [("mov", "eax, dword ptr [0x7c4858]"), ("mov", "eax, dword ptr [eax + 0x67c]"),
                          ("mov", "ecx, 0x1a4"), ("idiv", "ecx"), ("test", "edx, edx"), ("jne", "0x587a8b")])
        self.assertEqual(self.at(0x587a38, 0x587a3f, 0x587a4d, 0x587a56, 0x587a62, 0x587a69),
                         [("cmp", "dword ptr [eax + 0x38f8], 0"), ("jle", "0x587a5c"), ("sub", "edx, 1"),
                          ("mov", "dword ptr [eax + 0x38f8], edx"), ("cmp", "dword ptr [ecx + 0x38fc], 0"),
                          ("jle", "0x587a8b")])
        self.assertEqual(self.slot(BABY_VTABLE, 0x880), 0x52f6ce)
        self.assertEqual(self.at(0x587a6b, 0x587a73, 0x587a85, 0x52f6e6, 0x52f6ec, 0x52f70e),
                         [("push", "1"), ("sub", "ecx, 0x3b50"), ("call", "dword ptr [eax + 0x880]"),
                          ("sub", "ecx, dword ptr [ebp + 8]"), ("mov", "dword ptr [edx + 0x744c], ecx"),
                          ("mov", "dword ptr [edx + 0x7450], 0")])

    def test_a_no_starts_a_cry_and_the_crying_voice_and_soothing(self):
        for offset, target in CRY_SLOTS:
            self.assertEqual(self.slot(BABY_VTABLE, offset), target, hex(offset))
        # The cursor answers its word concept with AlpoSprite::GetWordConceptIndex, whose field its constructor, through
        # AlpoSprite's, sets to -1.
        self.assertEqual(self.slot(CURSOR_VTABLE, 0x240), 0x40f570)
        self.assertEqual(self.at(0x40f57a), [("mov", "eax, dword ptr [eax + 0x3e08]")])
        self.assertEqual(self.at(0x5dcb01), [("call", "0x63ec5c")])
        for address, expected in CRY_CODE:
            self.assertEqual(self.at(address), [expected], hex(address))

    def test_a_new_baby_starts_at_zero_visits_and_loading_biorhythms_counts_one(self):
        # InitNewBabySprite clears the saved counter. InitBabySprite calls LoadBabyBiorhythms.
        self.assertEqual(self.slot(BABY_VTABLE, 0x904), 0x58bf8d)
        self.assertEqual(self.at(0x58f7b2, 0x5846fe, 0x58cbf3, 0x58cc04, 0x58cc06, 0x58cc0f),
                         [("mov", "dword ptr [eax + 0x9547c], 0"), ("call", "dword ptr [eax + 0x904]"),
                          ("add", "eax, 0x9547c"), ("mov", "edx, dword ptr [ecx]"), ("add", "edx, 1"),
                          ("mov", "dword ptr [eax], edx")])
        # The other counter is RunUpdate's clock in the baby's Host, +0x3b50 + 0xb78.
        self.assertEqual(self.at(0x5874cf, 0x5874d5, 0x5874de),
                         [("mov", "ecx, dword ptr [eax + 0xb78]"), ("add", "ecx, 1"),
                          ("mov", "dword ptr [edx + 0xb78], ecx")])

    def test_leaving_for_grandma_gives_a_forward_look_pickup_sound_and_happy_expression(self):
        # FlyOffToGrandmasHouse resets the character, including goals and
        # emotions. The state machine sets the new state before entry.
        self.assertEqual(self.slot(BABY_VTABLE, 0x3c8), 0x58e338)
        self.assertEqual(self.at(0x598b51, 0x58e3b9, 0x58e45d, 0x598b6d, 0x598b70, 0x4f8003, 0x4f8023),
                         [("call", "dword ptr [edx + 0x3c8]"), ("call", "dword ptr [edx + 0x34]"),
                          ("call", "dword ptr [edx]"), ("call", "dword ptr [edx + 0x2c]"), ("push", "0x15"),
                          ("mov", "dword ptr [eax + 4], ecx"), ("call", "dword ptr [edx + 4]")])
        # AreWeAsleep checks the current state for 26 or 43. An ordinary
        # pickup checks the previous state at +0x45c0 instead.
        self.assertEqual(self.at(0x566858, 0x58e20e, 0x58e229, 0x53a32b),
                         [("call", "dword ptr [edx + 0x418]"), ("cmp", "dword ptr [eax + 0x45b4], 0x1a"),
                          ("cmp", "dword ptr [eax + 0x45b4], 0x2b"), ("cmp", "dword ptr [eax + 0x45c0], 0x2b")])
        self.assertEqual(self.at(0x5667ed, 0x5667f7, 0x566805, 0x56680b, 0x56680d, 0x566822,
                                 0x566827, 0x566829, 0x566833, 0x434e3e),
                         [("push", "0"), ("call", "dword ptr [eax + 0x514]"), ("call", "dword ptr [edx + 0xf0]"),
                          ("push", "-0x20"), ("mov", "eax, 3"), ("call", "0x4ae505"),
                          ("push", "1"), ("push", "0xc"), ("call", "dword ptr [eax + 0x5b8]"),
                          ("mov", "dword ptr [edx + 0x7518], 0x22")])
        # A temporary emotion about the player. Strength 25–75, priority 75.
        self.assertEqual(self.at(0x56690a, 0x56691e, 0x566936, 0x56693a, 0x56693c, 0x566947,
                                 0x566984, 0x566996, 0x5669de),
                         [("call", "0x4f9165"), ("call", "0x4f9165"), ("imul", "ecx, ecx, 0xe"),
                          ("push", "0x4b"), ("push", "0x19"), ("push", "0x4b"),
                          ("mov", "edx, dword ptr [0x7c71a0]"), ("push", "0"), ("call", "dword ptr [eax + 0x10]")])

    def test_grandma_departure_clears_the_tub_before_checking_for_a_diaper(self):
        # ResetCharacter clears the smart pointer's value at 0x5438 + 0xc.
        # FlyOffToGrandmasHouse then enters state 21, which skips the tub
        # branch and checks the bubble suit before ForceADiaperOnIfNeeded.
        self.assertEqual(self.slot(BABY_VTABLE, 0xa14), 0x5975d7)
        self.assertEqual(self.at(0x598b51, 0x58e494, 0x58e49e, 0x58e4d4, 0x58e4d7, 0x598b70, 0x598b75),
                         [("call", "dword ptr [edx + 0x3c8]"), ("mov", "dword ptr [ebp - 0x18], 0"),
                          ("add", "ecx, 0x5438"), ("mov", "edx, dword ptr [ebp - 0x18]"),
                          ("mov", "dword ptr [ecx + 0xc], edx"), ("push", "0x15"), ("call", "0x5885da")])
        self.assertEqual(self.at(0x5666ad, 0x5666b3, 0x5666bf, 0x5666d2, 0x566734, 0x56674c, 0x566756),
                         [("call", "dword ptr [edx + 0x160]"), ("cmp", "eax, 2"),
                          ("mov", "ecx, dword ptr [eax + 0x5444]"), ("je", "0x566727"),
                          ("mov", "edx, dword ptr [ecx + 0x54e4]"), ("je", "0x56675c"),
                          ("call", "dword ptr [edx + 0xa14]")])

    def test_leaving_for_grandma_lifts_the_baby_until_the_left_edge_or_deadline(self):
        # FlyOffToGrandmasHouse enters state 21. Aim at +64 and carry universal ball 17
        # toward (shell left - 1000, draw y - 200), starting at its current point.
        self.assertEqual(self.slot(BABY_VTABLE, 0xa28), 0x598b42)
        self.assertEqual(self.at(0x598b70, 0x598b75, 0x5668a3, 0x566a3a, 0x566a53, 0x566a65, 0x566a73,
                                 0x566a7d, 0x566aac),
                         [("push", "0x15"), ("call", "0x5885da"), ("mov", "dword ptr [ecx + 0x7620], 0x40"),
                          ("call", "dword ptr [edx + 0x40]"), ("sub", "ecx, 0x3e8"), ("sub", "eax, 0xc8"),
                          ("push", "0x11"), ("call", "dword ptr [eax + 0x154]"), ("call", "dword ptr [eax + 0x16c]")])
        self.assertEqual(self.at(0x566af0, 0x566af9, 0x566afe, 0x566b15, 0x566b34, 0x566b48, 0x566b51,
                                 0x566d94, 0x566d97, 0x566d99, 0x566da9, 0x566daf, 0x566f55),
                         [("sub", "ecx, dword ptr [eax + 0x745c]"), ("mov", "ecx, 0xf"), ("idiv", "ecx"),
                          ("neg", "edx"), ("mov", "dword ptr [ecx + 0x7474], edx"),
                          ("add", "ecx, dword ptr [edx + 0x7474]"), ("mov", "dword ptr [eax + 0x7648], ecx"),
                          ("mov", "edx, dword ptr [eax + 8]"), ("cmp", "edx, dword ptr [ecx]"), ("jle", "0x566db5"),
                          ("cmp", "edx, dword ptr [ecx + 0x7648]"), ("jl", "0x566f67"), ("call", "0x5175ff")])
        # Pickup for core pose 1, the first empty stack's request for concept 32,
        # the still hold (19) and the two hand cursors.
        self.assertEqual(self.at(0x566b8a, 0x566b94, 0x566f6a, 0x566f8b, 0x566fa5, 0x566fa7, 0x566fb5, 0x566fbb,
                                 0x566fc9, 0x56708a, 0x567094, 0x5670a6),
                         [("push", "1"), ("call", "dword ptr [edx + 0x994]"), ("and", "eax, 1"),
                          ("mov", "byte ptr [eax + 0x7568], 1"), ("push", "-1"), ("push", "0x20"),
                          ("call", "dword ptr [eax + 0x5a0]"), ("push", "1"), ("call", "dword ptr [eax + 0x5a8]"),
                          ("push", "0x13"), ("call", "dword ptr [eax + 0x8e8]"), ("call", "dword ptr [edx + 0x670]")])

    def test_a_visitors_pickup_and_hold_cross_the_left_edge_in_thirty_updates(self):
        # The solo visitor checks the horizon at x 250, starts 250 left of the play area
        # and ends 300 inside it, 100 pixels below the start. Universal ball 17 follows the glide.
        self.assertEqual(self.at(0x56733a, 0x56734d, 0x56736b, 0x56736e, 0x567822, 0x567828, 0x567834,
                                 0x56785f, 0x567868, 0x567871, 0x567877, 0x56787d, 0x567887, 0x567890),
                         [("mov", "dword ptr [ebp - 0x3c], 0xfa"), ("lea", "eax, [ebp - 0x3c]"),
                          ("call", "dword ptr [eax + 0x78]"), ("mov", "dword ptr [ebp - 0x34], eax"),
                          ("mov", "ecx, dword ptr [eax + 0x5c0]"), ("sub", "ecx, 0xfa"), ("sub", "edx, 0x32"),
                          ("add", "ecx, 0x12c"), ("mov", "dword ptr [edx + 0x745c], ecx"), ("add", "eax, 0x64"),
                          ("mov", "dword ptr [ecx + 0x7460], eax"), ("push", "0x11"),
                          ("call", "dword ptr [eax + 0x154]"), ("mov", "dword ptr [ecx + 0x7464], eax")])
        # The state starts turned to -64. GetNearestActionForCorePose(1) supplies
        # the pickup. The empty stack pushes 19 until the scheduled landing.
        self.assertEqual(self.at(0x5678d2, 0x5678df, 0x567905, 0x567a97, 0x567aa0, 0x567ad9, 0x567ae3,
                                 0x567af2, 0x567db7, 0x567dbd, 0x5685e5, 0x5685ef),
                         [("mov", "dword ptr [ecx + 0x7474], 0x1e"), ("mov", "dword ptr [edx + 0x7620], 0xffffffc0"),
                          ("call", "0x4ae3f7"), ("add", "ecx, dword ptr [edx + 0x7474]"),
                          ("mov", "dword ptr [eax + 0x7648], ecx"), ("push", "1"),
                          ("call", "dword ptr [edx + 0x994]"), ("call", "dword ptr [edx + 0x8e8]"),
                          ("cmp", "ecx, dword ptr [eax + 0x7648]"), ("jl", "0x568174"),
                          ("push", "0x13"), ("call", "dword ptr [edx + 0x8e8]")])

    def test_return_checks_the_arrival_point_and_starts_a_timed_pickup_emotion(self):
        # Check a second baby's rectangle, then match toy type 30 (the high chair).
        # When blocked, use the greater of the horizon and 200 above the bottom.
        self.assertEqual(self.at(0x567480, 0x56759e, 0x5675a0, 0x5675a2, 0x5675aa, 0x567751,
                                 0x5677ca, 0x5677d2, 0x5677d8, 0x5677e7, 0x5677ed, 0x56781a),
                         [("call", "dword ptr [edx + 0x38]"), ("push", "0x1e"), ("push", "0"), ("push", "2"),
                          ("call", "0x4087e0"), ("call", "dword ptr [edx + 0x38]"), ("je", "0x56781d"),
                          ("mov", "edx, dword ptr [ecx + 0x5cc]"), ("sub", "edx, 0xc8"),
                          ("cmp", "eax, dword ptr [ebp - 0xb8]"), ("jle", "0x5677fa"), ("mov", "dword ptr [ebp - 0x38], edx")])
        # Both hands. Half the draws give 2–4 seconds and half give 3–10.
        # Emotion 0 about the player has priority 75 and strength 25–75.
        self.assertEqual(self.at(0x56792f, 0x56794b, 0x567964, 0x567973, 0x567975, 0x567987, 0x567989,
                                 0x5679a3, 0x5679a7, 0x5679a9, 0x5679ab, 0x5679b4, 0x5679ee,
                                 0x567a00, 0x567a0c, 0x567a42),
                         [("call", "dword ptr [eax + 0x3c8]"), ("call", "dword ptr [eax + 0x3c8]"),
                          ("cmp", "edx, 0x32"), ("push", "4"), ("push", "2"), ("push", "0xa"), ("push", "3"),
                          ("imul", "ecx, ecx, 0xe"), ("push", "0x4b"), ("push", "0x19"), ("call", "0x4f9165"),
                          ("push", "0x4b"), ("mov", "edx, dword ptr [0x7c71a0]"), ("push", "0"),
                          ("call", "0x5a24f0"), ("call", "dword ptr [eax + 0x10]")])

    def test_coming_home_from_grandma_can_ask_to_be_held_before_the_goal_draw(self):
        # InitBabySprite can enter state 22 after the shell's first frame. Its class is
        # BabyStateGrandmaReturn. The request happens once at the start of the landing.
        self.assertEqual(self.slot(0x6cdbd4, 4), 0x567107)
        self.assertEqual(self.at(0x585eed, 0x585ef4, 0x585f47, 0x585f62, 0x585f6a, 0x5670c8, 0x5670d5,
                                 0x567d9a, 0x567da2, 0x567dc6, 0x567de2, 0x567dec),
                         [("cmp", "dword ptr [ecx + 0x67c], 1"), ("jle", "0x586048"), ("jne", "0x585f62"),
                          ("push", "0x16"), ("call", "0x5885da"), ("push", "0x16"),
                          ("mov", "dword ptr [eax], 0x6cdbd4"), ("mov", "cl, byte ptr [eax + 0x7568]"),
                          ("jne", "0x568174"), ("mov", "byte ptr [edx + 0x7568], 1"),
                          ("push", "0x14"), ("call", "dword ptr [eax + 0x8e8]")])
        # Ask for the player in the current tone, with drama variable 0, before the check of visits.
        self.assertEqual([self.slot(BABY_VTABLE, i) for i in (0x5a0, 0x5a8, 0x608)],
                         [0x434849, 0x43530f, 0x52fbd0])
        self.assertEqual(self.at(0x567e2c, 0x567e2e, 0x567e30, 0x567e32, 0x567e40, 0x567e46, 0x567e54),
                         [("push", "0"), ("push", "0"), ("push", "-1"), ("push", "0x1f"),
                          ("call", "dword ptr [edx + 0x5a0]"), ("push", "0"), ("call", "dword ptr [edx + 0x5a8]")])
        # On visit 1, or a draw below 50 on visits 2–4, set want 31 at strength 50,
        # then add goal 39 at priority 99 directly.
        self.assertEqual(self.at(0x567e6f, 0x567e76, 0x567e8d, 0x567e94, 0x567e9a, 0x567ea0, 0x567ea4, 0x567ead,
                                 0x567eba, 0x567ec0, 0x567ec2, 0x567ecc, 0x567f21, 0x567f23, 0x567f2f, 0x567f65),
                         [("cmp", "dword ptr [edx + 0x9547c], 1"), ("je", "0x567ec0"),
                          ("cmp", "dword ptr [edx + 0x9547c], 5"), ("jge", "0x5680b9"),
                          ("call", "dword ptr [0x6c842c]"), ("sar", "eax, 2"), ("mov", "ecx, 0x64"),
                          ("cmp", "edx, 0x32"), ("je", "0x5680b9"), ("push", "0x32"), ("push", "0x1f"),
                          ("call", "dword ptr [edx + 0x608]"), ("push", "0x63"), ("push", "0x27"),
                          ("call", "0x5a9f57"), ("call", "dword ptr [eax + 0x10]")])

    def test_the_want_filter_can_ask_for_the_player_before_it_draws_goal_39(self):
        # SetWhatICurrentlyWant, a playing record and the two drama variables' period, low and high.
        self.assertEqual(self.slot(BABY_VTABLE, 0x608), 0x52fbd0)
        self.assertEqual(self.slot(BABY_VTABLE, 0xa0c), 0x596163)
        self.assertEqual(self.at(0x453b61, 0x453b7a, 0x453b93, 0x453a80, 0x453a99, 0x453ab2),
                         [("mov", "dword ptr [edx + eax + 0x14], 0x1e"), ("mov", "dword ptr [edx + eax + 0x18], 1"),
                          ("mov", "dword ptr [edx + eax + 0x1c], 1"), ("mov", "dword ptr [edx + eax + 0x14], 0x78"),
                          ("mov", "dword ptr [edx + eax + 0x18], 1"), ("mov", "dword ptr [edx + eax + 0x1c], 2")])
        for address, expected in WANT_FILTER:
            self.assertEqual(self.at(address), [expected], hex(address))

    def test_plan_43_asks_searches_and_sends_the_match_to_another_goal(self):
        # IsThisWhatIWant and GenericFindDesktopConceptMatch. The step table selects
        # 0, 4, 6, 8, 10, 12, 13, 14 and 16, with the common running steps after it.
        self.assertEqual(self.slot(BABY_VTABLE, 0x60c), 0x52fc1a)
        self.assertEqual(self.slot(BABY_VTABLE, 0x9e8), 0x594b40)
        self.assertEqual(list(self.read(0x57ab72, 17)), [0, 9, 9, 9, 1, 9, 2, 9, 3, 9, 4, 9, 5, 6, 7, 9, 8])
        self.assertEqual(struct.unpack("<10I", self.read(0x57ab4a, 40)),
                         (0x579ee5, 0x579f9d, 0x57a07c, 0x57a0d8, 0x57a2ae, 0x57a350, 0x57a553, 0x57a58a,
                          0x57a5b6, 0x57a5e2))
        for address, expected in WANT_PLAN:
            self.assertEqual(self.at(address), [expected], hex(address))

    def test_the_want_clock_and_periodic_hiccups_and_words_continue_in_the_hand(self):
        # SetWhatICurrentlyWant stores the shell frame. HandleBiorhythms uses GetSecondsSinceFrame,
        # including while the held state pauses the planner. Less than ten seconds skips the loss draw.
        self.assertEqual(self.slot(BABY_VTABLE, 0x44c), 0x5d69f0)
        self.assertEqual(self.at(0x52fbf2, 0x52fbf8, 0x52fbfe, 0x55aabc, 0x55aad1, 0x55aad7, 0x55aada),
                         [("mov", "edx, dword ptr [0x7c4858]"), ("mov", "eax, dword ptr [edx + 0x67c]"),
                          ("mov", "dword ptr [ecx + 0x74d4], eax"), ("mov", "edx, dword ptr [ecx + 0x74d4]"),
                          ("call", "dword ptr [edx + 0x44c]"), ("cmp", "eax, 0xa"), ("jl", "0x55ab64")])
        # All branches through the periodic goal calls continue to the hiccup check. Its three
        # failures join at the word check. No held-state test skips these or the final want draw.
        start, end = 0x55aaa3, 0x55ada6
        steps = list(self.decoder.disasm(self.read(start, end - start), start))
        self.assertEqual(steps[-1].address + steps[-1].size, end)
        targets = [0x55ab64, 0x55ab64, 0x55ab15, 0x55ab1e, 0x55ab64, 0x55abb8, 0x55abb8, 0x55abc2, 0x55ac09,
                   0x55ac7e, 0x55ac7e, 0x55ac7e, 0x55ad3a, 0x55ad3a, 0x55acf8, 0x55ad3a, 0x55ad3a, 0x55ada6, 0x55ada6]
        self.assertEqual([s.op_str for s in steps if s.mnemonic.startswith(("j", "ret"))],
                         [hex(target) for target in targets])
        self.assertEqual(self.at(0x55abf3, 0x55ac33, 0x55ac52, 0x55ac6f, 0x55ad3a, 0x55ad48, 0x55ad71, 0x55ada0),
                         [("je", "0x55ac09"), ("je", "0x55ac7e"), ("je", "0x55ac7e"), ("jne", "0x55ac7e"),
                          ("push", "4"), ("call", "0x453851"), ("push", "0x14"), ("call", "dword ptr [edx + 0x604]")])

    def test_biorhythms_can_draw_another_goal_before_the_hiccup_check(self):
        # SearchAndAddGoal(1), then 15 percent (25 if shell byte 0x2b is set) to GenerateNewGoal.
        self.assertEqual(self.at(0x55ab75, 0x55ab91, 0x55aba5, 0x55abaa, 0x55abb8, 0x55abd1, 0x55abd4,
                                 0x55abe6, 0x55abf3, 0x55ac03, 0x55ac16, 0x55ac26), [
            ("push", "1"), ("call", "dword ptr [eax + 0x3c]"), ("mov", "dl, byte ptr [ecx + 0x2b]"),
            ("je", "0x55abb8"), ("mov", "dword ptr [ebp - 0x118], 0"), ("and", "eax, 0xa"), ("add", "eax, 0xf"),
            ("call", "dword ptr [edx + 0x394]"), ("je", "0x55ac09"), ("call", "dword ptr [edx + 0x3d8]"),
            ("push", "1"), ("call", "dword ptr [edx + 0x394]")])
        # GenerateNewGoal skips the search with that byte set. An active goal with its own
        # byte 0x19 clear takes the same context 3 path as an empty manager.
        self.assertEqual(self.at(0x453c4a, 0x453c75, 0x453c77, 0x454138, 0x454140, 0x454162, 0x454179,
                                 0x45418c, 0x4541a8), [
            ("mov", "cl, byte ptr [eax + 0x2b]"), ("je", "0x453c7c"), ("jmp", "0x454221"),
            ("call", "dword ptr [edx + 0x928]"), ("je", "0x45417b"), ("mov", "cl, byte ptr [eax + 0x19]"),
            ("jne", "0x4541ab"), ("push", "3"), ("call", "dword ptr [eax + 0x3c]")])

    def test_a_full_meal_or_room_chance_can_shorten_the_diaper_countdown(self):
        # BabyMatch, a zero-flag GetHostList on the Area. The direct list screens each sprite
        # through Match::ScreenAlpo, BabyMatch::Test and the sprite's slot +0x1c.
        self.assertEqual(self.at(0x55a6c7, 0x55a6e2, 0x55a6ee, 0x55a6f0, 0x55a704, 0x4544ab),
                         [("mov", "dword ptr [ebp - 0x5c], 0x6c8840"), ("mov", "ecx, dword ptr [0x7c7420]"),
                          ("push", "0"), ("push", "0"), ("call", "0x4543f0"), ("call", "0x5e3a9f")])
        self.assertEqual(self.at(0x5e3f8b, 0x5e3f90, 0x5e410a, 0x5e423d, 0x5ebf71, 0x4118cf),
                         [("and", "edx, 8"), ("je", "0x5e40ec"), ("je", "0x5e41ef"),
                          ("call", "dword ptr [edx + 0xc]"), ("call", "dword ptr [eax + 0x14]"),
                          ("call", "dword ptr [edx + 0x1c]")])
        self.assertEqual((self.slot(0x6c8840, 0xc), self.slot(0x6c8840, 0x14)), (0x5ebf18, 0x4118c0))
        # The minima start high. Both must still exceed their limits to draw the five percent.
        self.assertEqual(self.at(0x55a767, 0x55a76e, 0x55a7c8, 0x55a7dc, 0x55a7e2, 0x55a7f0, 0x55a813, 0x55a822),
                         [("mov", "dword ptr [ebp - 0x24], 0x3e8"), ("mov", "dword ptr [ebp - 0x44], 0x2710"),
                          ("mov", "eax, dword ptr [edx + 0x95460]"), ("fdiv", "qword ptr [0x6c8b40]"),
                          ("call", "0x6b4fe4"), ("jle", "0x55a7f8"), ("mov", "eax, dword ptr [edx + 0x95458]"),
                          ("jle", "0x55a82a")])
        self.assertEqual(self.at(0x55a82f, 0x55a833, 0x55a835, 0x55a83c, 0x55a83e, 0x55a84e, 0x55a87c, 0x55a880),
                         [("cmp", "dword ptr [ebp - 0x24], 0xa"), ("jle", "0x55a869"),
                          ("cmp", "dword ptr [ebp - 0x44], 0x690"), ("jle", "0x55a869"), ("push", "5"),
                          ("call", "dword ptr [edx + 0x394]"), ("cmp", "dword ptr [ebp - 0x40], 0x50"),
                          ("jg", "0x55a893")])
        # Fullness above 80 or the chance still needs this baby's countdown, RunUpdate count
        # and own whole minutes since the last dirty diaper. Only the countdown changes.
        self.assertEqual(struct.unpack("<d", self.read(0x6c8b40, 8))[0], 60)
        self.assertEqual(self.at(0x55a8ab, 0x55a8b5, 0x55a8c1, 0x55a8f7, 0x55a90b, 0x55a911, 0x55a91c),
                         [("cmp", "dword ptr [ecx + 0x95458], 0x690"), ("jle", "0x55a952"),
                          ("cmp", "dword ptr [edx + 0x46c8], 0x9d8"), ("mov", "eax, dword ptr [edx + 0x95460]"),
                          ("fdiv", "qword ptr [0x6c8b40]"), ("call", "0x6b4fe4"),
                          ("cmp", "dword ptr [ebp - 0xc0], 0x1e")])
        self.assertEqual(self.at(0x55a937, 0x55a939, 0x55a93b, 0x55a943, 0x55a94c),
                         [("push", "0x78"), ("push", "0xf"), ("call", "0x4f9165"), ("imul", "eax, eax, 0xe"),
                          ("mov", "dword ptr [ecx + 0x95458], eax")])

    def test_the_poop_plan_its_filter_and_the_diaper(self):
        for offset, target in POOP_SLOTS:
            self.assertEqual(self.slot(BABY_VTABLE, offset), target, hex(offset))
        # BabyPlanPoop's steps 0, 4, 5, 6, 8, 9, 12, 13 and 16 through the jump table at 0x57322a.
        self.assertEqual(list(self.read(0x57322a, 17)), [0, 9, 9, 9, 1, 2, 3, 9, 4, 5, 9, 9, 6, 7, 9, 9, 8])
        self.assertEqual(struct.unpack("<10I", self.read(0x573202, 40)),
                         (0x572909, 0x5729c1, 0x572a83, 0x572ab7, 0x572d00, 0x572d3e, 0x572f3c, 0x5730c8, 0x573111,
                          0x573178))
        for address, expected in POOP_CODE:
            self.assertEqual(self.at(address), [expected], hex(address))

    def test_the_poop_plan_requests_a_sound_before_refusing_an_offered_sprite(self):
        # A null offer skips to 360. Otherwise step 4 draws PickFrom4(6, 13, 13, 8), requests the
        # sound with drama variable 1 and calls PlayScript3 with action 347.
        self.assertEqual(self.at(0x5729ce, 0x5729e7, 0x5729e9, 0x5729eb, 0x5729ed, 0x5729ef, 0x5729f1),
                         [("mov", "ecx, dword ptr [eax + 0x5430]"), ("je", "0x572a45"), ("push", "1"),
                          ("push", "8"), ("push", "0xd"), ("push", "0xd"), ("push", "6")])
        self.assertEqual(self.at(0x5729f3, 0x572a04, 0x572a30, 0x572a3d, 0x572a43, 0x572a6b),
                         [("call", "0x4f8fdc"), ("call", "dword ptr [edx + 0x5b8]"), ("push", "0x15b"),
                          ("call", "dword ptr [edx + 0x814]"), ("jmp", "0x572a7e"), ("push", "0x168")])
        self.assertEqual(self.at(0x4f8fe6, 0x4f8fe9), [("sar", "eax, 2"), ("and", "eax, 0x80000003")])
        self.assertEqual(struct.unpack("<4I", self.read(0x4f9023, 16)), (0x4f9008, 0x4f900d, 0x4f9012, 0x4f9017))
        # RunUpdate handles the voice first. RequestBabyVocalization maps sound types to actions 108, 361, 109.
        self.assertEqual(self.at(0x5880d4, 0x5881a7),
                         [("call", "dword ptr [edx + 0x59c]"), ("call", "dword ptr [edx + 0x14]")])
        self.assertEqual(self.slot(BABY_VTABLE, 0x5b8), 0x434d05)
        self.assertEqual([self.slot(0x434ee4, 4 * (kind - 1)) for kind in (6, 13, 8)],
                         [0x434db1, 0x434e4d, 0x434ddf])
        self.assertEqual(self.at(0x434db4, 0x434e50, 0x434de2),
                         [("mov", "dword ptr [eax + 0x7518], 0x6c"), ("mov", "dword ptr [eax + 0x7518], 0x169"),
                          ("mov", "dword ptr [edx + 0x7518], 0x6d")])

    def test_the_diaper_word_is_chosen_once_and_requested_after_42_updates(self):
        # BabyPlanPoop step 12 sets the topic and chooses a varied pronunciation in this baby's memory.
        self.assertEqual(self.at(0x572f75, 0x572f77, 0x572f81, 0x572f8a, 0x572fa0, 0x572fa2,
                                 0x572faa, 0x572fb0, 0x572fb7),
                         [("push", "1"), ("push", "0x21"), ("call", "dword ptr [edx + 0x614]"),
                          ("mov", "dword ptr [eax + 0x78], 0x2a"), ("push", "-1"), ("push", "1"),
                          ("add", "eax, 0x9543c"), ("push", "0x21"), ("call", "0x44e500")])
        # GetWord, Clear and a copy of the word in tone zero. No fallback sound.
        self.assertEqual(self.at(0x572ff1, 0x572ff9, 0x572fff, 0x57300b, 0x573011, 0x573019),
                         [("call", "0x59969a"), ("add", "ecx, 0x7598"), ("call", "0x5993ab"),
                          ("add", "ecx, 0x75a0"), ("call", "0x47500e"), ("mov", "dword ptr [eax + 0x75b8], 0")])
        # Step 13 requests the same token with drama variable 1, then waits rand2(5, 7) seconds.
        self.assertEqual(self.at(0x5730cb, 0x5730ce, 0x5730d4, 0x5730da, 0x5730de, 0x5730e0, 0x5730e5,
                                 0x5730f4, 0x5730fa, 0x5730fc, 0x5730fe, 0x573106, 0x57310c),
                         [("mov", "ecx, dword ptr [eax + 0x78]"), ("sub", "ecx, 1"),
                          ("mov", "dword ptr [edx + 0x78], ecx"), ("cmp", "dword ptr [eax + 0x78], 0"),
                          ("jg", "0x57310f"), ("push", "1"), ("add", "ecx, 0x7598"),
                          ("call", "dword ptr [eax + 0x5a8]"), ("push", "7"), ("push", "5"),
                          ("call", "0x4f9165"), ("imul", "eax, eax, 0xe"), ("mov", "dword ptr [ecx + 0x78], eax")])
        self.assertEqual(self.slot(BABY_VTABLE, 0x5a8), 0x43530f)

    def test_the_poop_s_metascripts_groups_sounds_and_layered_actions(self):
        game = Path(GAME_DIR)
        module = PeFile(game / "Resource/BabyzRez.dll")
        specs = command_table((game / "Babyz.exe").read_bytes())
        master = ScpFile(module.get("SCP", "BABY"), specs)
        sources = [("BABY", master), ("CU", ScpFile(module.get("SCP", "CU"), specs))]
        self.assertEqual(sorted(metascripts(sources, POOP_METASCRIPTS)), sorted(map(str, POOP_METASCRIPTS)))
        # BuildTransition from sitting (24) to state 3 plays action 287.
        self.assertEqual(transition_action(master, 24, 3), POOP_TRANSITION)
        groups, frames, variants, events = poop_groups(sources)
        self.assertEqual({prefix: len(shown) for prefix, _, _, shown in groups},
                         {"poop-sit-": 22, "poop-642-": 24, "poop-64-": 16})
        self.assertEqual((frames, sorted(variants)), ({"645": "poop-sit-", "64": "poop-64-"}, ["642", "662"]))
        # The farts are slots 158-161 and 162-165, and the vocal events the layered actions the scripts start.
        self.assertEqual(events, POOP_EVENTS)
        self.assertEqual({action: len(scripts) for action, scripts in vocal_actions(sources, POOP_LAYERED).items()},
                         {"21": 16, "109": 6, "361": 13})

    def test_the_child_draw_and_its_greeting_choose_a_script_and_sound_list_together(self):
        # CreateBaby calls PickFrom3(1, 2, 3). The result selects CU, SH or CR for this baby.
        self.assertEqual(self.at(0x6100b1, 0x6100b3, 0x6100b5, 0x6100b7),
                         [("push", "3"), ("push", "2"), ("push", "1"), ("call", "0x4f8f9a")])
        self.assertEqual(self.at(0x4f8f9e, 0x4f8fa4, 0x4f8fa8, 0x4f8fad, 0x4f8fc6, 0x4f8fcb, 0x4f8fd0),
                         [("call", "dword ptr [0x6c842c]"), ("sar", "eax, 2"), ("mov", "ecx, 3"), ("idiv", "ecx"),
                          ("mov", "eax, dword ptr [ebp + 8]"), ("mov", "eax, dword ptr [ebp + 0xc]"),
                          ("mov", "eax, dword ptr [ebp + 0x10]")])
        module = PeFile(Path(GAME_DIR) / "Resource/BabyzRez.dll")
        specs = command_table(self.exe.data)
        master = ScpFile(module.get("SCP", "BABY"), specs)
        for child, count, frames, at, slot, clip in (
                ("CU", 10, 11, 1, 118, "CU_DELIGHT01"), ("SH", 8, 14, 2, 118, "SH_DELIGHT00"),
                ("CR", 10, 13, 0, 122, "CR_DELIGHT00")):
            with self.subTest(child=child):
                source = ScpFile(module.get("SCP", child), specs)
                candidate = {"vocalActions": {"23": []}, "layerPoses": {}}
                add_child_voice(candidate, [("BABY", master), (child, source)])
                scripts = candidate["otherVoices"][child + "-23"]
                self.assertEqual(len(scripts), count)
                self.assertEqual(scripts[0], (frames, ((at, (slot,)),)))
                self.assertEqual([len(body) for _, body in candidate["layerPoses"][child + "-23"]],
                                 [length for length, _ in scripts])
                listing = next(r for r in module.resources if (r.kind, r.name) == ("TXT", child + "SND"))
                self.assertEqual(PureWindowsPath(sound_paths(module, listing)[1][slot].strip()).stem.upper(), clip)

    def test_each_spoken_syllable_has_a_clip_in_its_own_voice(self):
        game = Path(GAME_DIR) / "Resource"
        module = PeFile(game / "BabyzRez.dll")
        specs = command_table(self.exe.data)
        master = ScpFile(module.get("SCP", "BABY"), specs)
        libraries = [PeFile(game / (name + ".dll")) for name in SOUND_LIBRARIES]
        for child in ("CU", "SH", "CR"):
            table = child + "SND"
            listing = next(r for r in module.resources if (r.kind, r.name) == ("TXT", table))
            names = [PureWindowsPath(row.strip()).stem.upper() for row in sound_paths(module, listing)[1]]
            known = {r.name.upper() for library in libraries for r in library.resources
                     if r.kind == "WAV" and r.language == listing.language}
            source = ScpFile(module.get("SCP", child), specs)
            actions = vocal_actions([("BABY", master), (child, source)], SPEECH_ACTIONS)
            self.assertEqual(len(actions), len(SPEECH_ACTIONS))
            used = {slot for scripts in actions.values() for _, cues in scripts for _, slots in cues for slot in slots}
            missing = sorted(slot for slot in used if names[slot] not in known)
            self.assertEqual(missing, [1057] if child == "SH" else [715, 985, 1165, 1525, 2048, 2049])
            bank = sound_bank(module, libraries[0], listing.language, table, {"speech": missing}, libraries[1:])
            self.assertEqual(bank["speech"], list(range(len(missing))), child)

    def test_the_vocal_actions_their_recordings_and_the_entry_s_follow_ups(self):
        game = Path(GAME_DIR)
        module = PeFile(game / "Resource/BabyzRez.dll")
        specs = command_table((game / "Babyz.exe").read_bytes())
        child = ScpFile(module.get("SCP", "CU"), specs)
        sources = [("BABY", ScpFile(module.get("SCP", "BABY"), specs)), ("CU", child)]
        # The child's records of the vocal actions replace the master's, and each of their scripts plays one recording.
        vocal = vocal_actions(sources)
        self.assertEqual(list(vocal), [str(action) for action in VOCAL_ACTIONS])
        for action, scripts in vocal.items():
            self.assertEqual(len(scripts), len(child.actions[int(action)].scripts), action)
            for count, sounds in scripts:
                self.assertGreater(count, 0)
                self.assertEqual([len(slots) for _, slots in sounds], [1], action)
        self.assertEqual(sum(map(len, vocal.values())), 377)
        # The crying sounds hold 12, 13 and 10 scripts.
        self.assertEqual([len(vocal[str(action)]) for action in CRY_ACTIONS], [12, 13, 10])
        # No recording name is in two of the five sound libraries, and every vocal recording is in Babyz4Snd.dll.
        libraries = {}
        for library in SOUND_LIBRARIES:
            for resource in PeFile(game / f"Resource/{library}.dll").resources:
                if resource.kind == "WAV":
                    libraries.setdefault(resource.name.upper(), []).append(library)
        self.assertEqual([name for name, found in libraries.items() if len(found) > 1], [])
        listing = next(r for r in module.resources if (r.kind, r.name) == ("TXT", "CUSND"))
        names = [PureWindowsPath(row.strip()).stem.upper() for row in sound_paths(module, listing)[1]]
        found = {libraries.get(names[slot], ("missing",))[0]
                 for scripts in vocal.values() for _, sounds in scripts for _, slots in sounds for slot in slots}
        self.assertEqual(found, {"Babyz4Snd"})
        # Action 66 and the follow-ups of entry actions 1, 2 and 3.
        self.assertEqual(metascripts(sources, (66,)), {"66": [[["playLayeredVocalAction3", 23, 1, 0]],
                                                              [["playLayeredVocalAction3", 24, 1, 0]]]})
        for entry, follow_up in FOLLOW_UPS.items():
            scripts = metascripts(sources, (follow_up,))[str(follow_up)]
            self.assertEqual(scripts[0], [["lookAtUser0"], ["playAction2", entry, ["rand2", 0, 2]],
                                          ["playVocalAction2", 66, 1], ["playAction2", entry, 1]])
            self.assertEqual(len(scripts), 3)
            for script in scripts[1:]:
                self.assertEqual(script[1], ["playLayeredVocalAction3", 25, ["rand2", 0, 1], 0])

    def test_the_follow_ups_other_scripts_and_the_groups_of_their_actions(self):
        game = Path(GAME_DIR)
        module = PeFile(game / "Resource/BabyzRez.dll")
        specs = command_table((game / "Babyz.exe").read_bytes())
        master = ScpFile(module.get("SCP", "BABY"), specs)
        sources = [("BABY", master), ("CU", ScpFile(module.get("SCP", "CU"), specs))]
        for follow_up, (entry, rises, (first, second), last) in FOLLOW_UP_SCRIPTS.items():
            scripts = metascripts(sources, (follow_up,))[str(follow_up)]
            for script, action, rise in zip(scripts[1:], (first, second), rises):
                self.assertEqual(script, [["lookAtUser0"], ["playLayeredVocalAction3", 25, ["rand2", 0, 1], 0],
                                          ["playAction2", entry, ["rand2", *rise]], ["playVocalAction2", 66, 1],
                                          ["playAction2", action, 1], ["playAction2", last, 1]])
            # Every group plays to its end, with the frame count of each, and each transition is the table's.
            groups, variants = follow_up_groups(sources, master, follow_up)
            self.assertEqual({prefix: len(frames) for prefix, *_, frames in groups}, FOLLOW_UP_FRAMES[follow_up])
            self.assertEqual(list(variants), [str(first), str(second)])
            for _, action, start, end, *_ in FOLLOW_UP_GROUPS[follow_up]:
                if action is None:
                    self.assertEqual(transition_action(master, start, end), FOLLOW_UP_TRANSITIONS[(start, end)])
        # From state 24 BuildTransition reaches state 13 through state 3, and from state 13 state 24 the same way.
        self.assertEqual([transition_action(master, 24, 13), transition_action(master, 13, 24)], [None, None])

    def test_the_cry_goal_its_plan_the_search_and_the_tears(self):
        # SearchAndAddGoal, PlayScript3, ResetStack, RequestBabyVocalization(BabySoundType), TearsWellUp and
        # IsThisWhatIAmCryingAbout and LookAtSprite1.
        self.assertEqual(self.slot(GOAL_MANAGER_VTABLE, 0x3c), 0x5ad095)
        for offset, target in ((0x814, 0x52cdf1), (0x98, 0x59129f), (0x5b8, 0x434d05), (0x5f4, 0x52f857),
                               (0x5e8, 0x52fa05), (0x7f4, 0x52c47d)):
            self.assertEqual(self.slot(BABY_VTABLE, offset), target, hex(offset))
        # BabyPlanCry's steps 0, 4, 5, 6 and 8 through the jump table at 0x56a510.
        self.assertEqual(struct.unpack("<9I", self.read(0x56a510, 36)),
                         (0x569f72, 0x56a490, 0x56a490, 0x56a490, 0x56a021, 0x56a0f1, 0x56a378, 0x56a490, 0x56a434))
        for address, expected in CRY_GOAL_CODE:
            self.assertEqual(self.at(address), [expected], hex(address))

    def test_the_cry_s_metascripts_groups_and_sounds(self):
        game = Path(GAME_DIR)
        module = PeFile(game / "Resource/BabyzRez.dll")
        specs = command_table((game / "Babyz.exe").read_bytes())
        master = ScpFile(module.get("SCP", "BABY"), specs)
        sources = [("BABY", master), ("CU", ScpFile(module.get("SCP", "CU"), specs))]
        scripts = metascripts(sources, CRY_METASCRIPTS)
        self.assertEqual(sorted(scripts), sorted(map(str, CRY_METASCRIPTS)))
        # Metascript 358 sits with action 2, or plays actions 691 and 692 between its sittings.
        self.assertEqual(scripts["358"], [
            [["lookForward0"], ["playAction2", 2, ["rand2", 2, 5]]],
            [["lookAtUser0"], ["playAction2", 2, ["rand2", 2, 5]]],
            [["lookForward0"], ["playAction2", 2, ["rand2", 0, 1]], ["playAction2", 12, 1], ["playAction2", 691, 1],
             ["playAction2", 12, 1], ["playAction2", 692, ["rand2", 1, 2]], ["playAction2", 50, 1],
             ["playAction2", 2, ["rand2", 0, 1]]]])
        self.assertEqual([[op for op in script if op[0] == "playAction2"] for script in scripts["347"]],
                         [[["playAction2", 280, 1]],
                          [["playAction2", 12, 1], ["playAction2", 280, 1], ["playAction2", 348, 1]],
                          [["playAction2", 12, 1], ["playAction2", 285, ["rand2", 1, 2]], ["playAction2", 348, 1],
                           ["playAction2", 285, 1]]])
        # BuildTransition from state 71 back to 3 plays action 693.
        self.assertEqual(transition_action(master, 71, 3), 693)
        # Actions 691 and 692 look forward and shut both lids before every sixth frame, 691 not behind its last one and
        # 692 before its last.
        shut = lambda at: [(at, "look"), (at, "aim", 16, 100), (at, "aim", 15, 100)]
        aims = {"691-0": [*shut(0), *shut(6), (12, "look")], "692-0": [*shut(0), *shut(6), *shut(11)]}
        for variants, sobs in (({"390": ["follow-390-0-", "follow-390-1-"]}, {}), ({}, CRY_SOB_FRAMES)):
            groups, frames, cry_variants, events = cry_groups(sources, master, variants)
            self.assertEqual({prefix: len(shown) for prefix, _, _, shown in groups}, {**CRY_FRAMES, **sobs})
            self.assertEqual(frames, {"691": "cry-691-", "692": "cry-692-", "391": "cry-391-", "285": "cry-285-"})
            self.assertEqual(cry_variants["280"], ["cry-280-0-", "cry-280-0-", "cry-280-2-", "cry-280-2-",
                                                   "cry-280-4-"])
            self.assertEqual(cry_variants.get("390"), list(sobs) or None)
            self.assertEqual(events, aims)
        # The sounds the plan asks for with action 347: 108, 118 and 109 hold 12, 20 and 6 scripts, each with one
        # recording.
        vocal = vocal_actions(sources, CRY_REQUESTS)
        self.assertEqual({action: len(scripts) for action, scripts in vocal.items()}, {"108": 12, "118": 20, "109": 6})
        for scripts in vocal.values():
            self.assertTrue(all(len(sounds) == 1 for _, sounds in scripts))


CONTINUING_SLOTS = ((0xf4, 0x4db7c6), (0xf8, 0x4db896), (0xfc, 0x4db9f2), (0x13c, 0x4dae26), (0x410, 0x52fe98),
                    (0x488, 0x5d7043), (0x524, 0x5db168), (0x578, 0x588a4d), (0x5a8, 0x43530f), (0x5e0, 0x4358be),
                    (0x7f0, 0x52c448), (0x814, 0x52cdf1), (0x8dc, 0x5cf0e8), (0x8e8, 0x58baf8), (0x1a0, 0x4d694e),
                    (0x1a4, 0x4d69c8), (0xc4, 0x4d8c29))
CONTINUING_CODE = (
    # BabyPlanBabble: the phoneme modulo 22 for MapPhonemeToScript, the talk wait and the look time cleared, the talk
    # wait counted down, PlayScript3 in step 4, the 5 percent vocalization once the wait is below 1 and its wait of 28,
    # the look more than 2 seconds after the last at 5 percent, at a random point below 10, at the user below 50 and
    # else with an ear cocked, step 6's 5 seconds and 90 percent, and SetupGoToStep(4).
    (0x568976, ("mov", "ecx, 0x16")), (0x5689e1, ("call", "dword ptr [edx + 0x5e0]")),
    (0x5689f3, ("mov", "dword ptr [edx + 0x78], 0")), (0x5689fd, ("mov", "dword ptr [eax + 0x58], 0")),
    (0x568a84, ("mov", "ecx, dword ptr [eax + 0x78]")), (0x568a8d, ("mov", "dword ptr [edx + 0x78], ecx")),
    (0x568b88, ("call", "dword ptr [eax + 0x814]")), (0x568b96, ("cmp", "dword ptr [ecx + 0x78], 0")),
    (0x568baf, ("cmp", "edx, 5")), (0x568be9, ("call", "dword ptr [eax + 0x5a8]")),
    (0x568bf2, ("mov", "dword ptr [ecx + 0x78], 0x1c")), (0x568c05, ("cmp", "ecx, 3")), (0x568c21, ("cmp", "edx, 5")),
    (0x568c47, ("cmp", "edx, 0xa")), (0x568c5e, ("call", "dword ptr [edx + 0xfc]")), (0x568c7c, ("cmp", "edx, 0x32")),
    (0x568c93, ("call", "dword ptr [edx + 0xf4]")), (0x568ca6, ("call", "dword ptr [edx + 0xf8]")),
    (0x568cbe, ("mov", "dword ptr [ecx + 0x58], eax")), (0x568cc9, ("cmp", "dword ptr [ecx + 0x3c], 5")),
    (0x568ce2, ("cmp", "edx, 0x5a")), (0x568d0b, ("call", "dword ptr [eax + 0x68]")),
    # BabyPlanLookAroundAtToys step 8 and BabyPlanMetascript: the flag for step 8, PlayScript3 in step 0 and step 4,
    # each with HandleRewarded and PlanSuccess.
    (0x56f163, ("call", "dword ptr [edx + 0x8dc]")), (0x56f17d, ("call", "dword ptr [edx + 0x54]")),
    (0x56f47f, ("cmp", "dword ptr [edx + 0x30], 1")), (0x56f50e, ("call", "dword ptr [edx + 0x814]")),
    (0x56f556, ("call", "dword ptr [edx + 0x8dc]")), (0x56f570, ("call", "dword ptr [edx + 0x54]")),
    # BabyStateLookAroundAtToys: GetAllToys and PushScript in the entry, the random point or the head on the first toy,
    # the pop, the count above 8 and the 10 percent draw, the index times 3 plus 5, event 21 below priority 76,
    # SetPlanStepStatus(3), and at a repeat PushScript and PopScript.
    (0x53d2ac, ("call", "dword ptr [edx + 0x488]")), (0x53d2fa, ("call", "dword ptr [edx + 0x8e8]")),
    (0x53d37c, ("call", "dword ptr [edx + 0x13c]")), (0x53d38c, ("call", "dword ptr [edx + 0xfc]")),
    (0x53d3bd, ("call", "dword ptr [edx + 0x578]")), (0x53d3e9, ("cmp", "dword ptr [eax + 0x7564], 8")),
    (0x53d409, ("cmp", "edx, 0xa")), (0x53d4f9, ("imul", "ecx, ecx, 3")), (0x53d4fc, ("add", "ecx, 5")),
    (0x53d6e9, ("cmp", "dword ptr [eax + 0x38], 0x4b")), (0x53d70a, ("push", "0x15")),
    (0x53d714, ("call", "dword ptr [eax + 0x410]")), (0x53d71a, ("push", "3")),
    (0x53d730, ("call", "dword ptr [edx + 0x5c]")), (0x53d7a8, ("call", "dword ptr [eax + 0x8e8]")),
    (0x53d7ba, ("call", "dword ptr [eax + 0x578]")),
    # BabyStateMetascript pops and ends the step with status 3 when the script is done.
    (0x539883, ("call", "dword ptr [edx + 0x578]")), (0x539b89, ("push", "3")),
    (0x539b9f, ("call", "dword ptr [edx + 0x5c]")),
    # ScriptSprite::PopScript: a play's count above 0 pushes a list and the plays; the blocks, the chance's draw modulo
    # 100, SkipToEndOfLoop, and endBlock0's count 999 and the end of its runs.
    (0x4dfa86, ("cmp", "dword ptr [ebp - 0x1c], 0")), (0x4dfa8a, ("jle", "0x4dfbf2")),
    (0x4dfad6, ("call", "dword ptr [edx + 0x1a4]")), (0x4dfb99, ("call", "dword ptr [eax + 0xc4]")),
    (0x4ddfcb, ("sub", "eax, 0x40000058")), (0x4de12d, ("mov", "ecx, 0x64")), (0x4de139, ("setl", "al")),
    (0x4de3f0, ("call", "0x4dc26a")), (0x4e04c1, ("cmp", "dword ptr [edx + ecx*4 + 0x3630], 0x3e7")),
    (0x4e0512, ("cmp", "dword ptr [eax + edx*4 + 0x3630], 0")),
    # PushStoredAction takes ScriptRand for script -1, modulo the action's script count. ScriptRand reads a table of
    # 150 draws, filled by InitScriptSprite, from an index LoadScripts draws.
    (0x4d8cbe, ("cmp", "dword ptr [ebp + 0xc], -1")), (0x4d8cc7, ("call", "0x4d2126")),
    (0x4d8d23, ("idiv", "dword ptr [ecx + 4]")), (0x4d0de6, ("cmp", "dword ptr [ebp - 0x10], 0x96")),
    (0x4d0def, ("call", "dword ptr [0x6c842c]")), (0x4d0df5, ("sar", "eax, 2")),
    (0x4d2dbb, ("call", "dword ptr [0x6c842c]")), (0x4d2dc1, ("sar", "eax, 2")),
    (0x4d2dc5, ("mov", "ecx, 0x96")), (0x4d2dca, ("idiv", "ecx")),
    (0x4d2dd2, ("mov", "dword ptr [eax + 0x3458], edx")),
    (0x4d2130, ("cmp", "dword ptr [eax + 0x3458], 0x96")), (0x4d213a, ("jl", "0x4d2149")),
    (0x4d213f, ("mov", "dword ptr [ecx + 0x3458], 0")),
    (0x4d2155, ("mov", "edx, dword ptr [ecx + 0x3b14]")), (0x4d215b, ("mov", "eax, dword ptr [edx + eax*4]")),
    (0x4d2167, ("add", "edx, 1")), (0x4d216d, ("mov", "dword ptr [ecx + 0x3458], edx")),
    # Stack::ResolveRand: the span is high less low plus 1, a negative span draws modulo its negation, and a span below
    # 1 counts as 1.
    (0x4f451c, ("add", "ecx, 1")), (0x4f4522, ("cmp", "dword ptr [ebp - 8], 0")), (0x4f452b, ("neg", "esi")),
    (0x4f4541, ("cmp", "dword ptr [ebp - 8], 1")),
    # LookAtUserEarCock draws rand, rand2(10, 20), rand2(0, 15), rand and rand2(5, 10), and LookAtRandomPoint two
    # draws.
    (0x4db8bf, ("call", "dword ptr [0x6c842c]")), (0x4db8db, ("push", "0x14")), (0x4db900, ("push", "0xf")),
    (0x4db90f, ("call", "dword ptr [0x6c842c]")), (0x4db92b, ("push", "0xa")),
    (0x4dba49, ("call", "dword ptr [0x6c842c]")), (0x4dba9e, ("call", "dword ptr [0x6c842c]")),
)
# The idle goal's metascripts as the preparer reads them (babyz/autonomous-play.md#metascripts).
IDLE_METASCRIPTS = {
    "10": [[["cueCode1", 23], ["playAction2", 11, 1], ["playActionStore2", 9, 1],
            ["playActionRecall2", 9, ["rand2", 1, 2]]]],
    "9": [[["startBlockLoop1", ["rand2", 1, 3]], ["playAction2", 11, 1], ["playAction2", 15, ["rand2", 1, 3]],
           ["startBlockChance1", 30], ["playAction2", 12, 1], ["playAction2", 3, 1], ["cueCode1", 23],
           ["playAction2", 3, 1], ["endBlock0"], ["endBlock0"]]] + [
          [["startBlockLoop1", ["rand2", 1, 3]], ["playAction2", 11, 1], ["playAction2", action, 1], ["endBlock0"],
           ["startBlockChance1", 30], ["playAction2", 12, 1], ["playAction2", action, 1], ["cueCode1", 23],
           ["playAction2", action, 1], ["endBlock0"]] for action in (2, 1, 3)],
    "11": [[["lookAtUser0"], ["setFudgerTarget2", 5, 0]],
           [["lookAtUser0"], ["setFudgerTarget2", 5, ["rand2", -25, 25]]],
           [["lookAtRandomPtEyes0"], ["setFudgerTarget2", 3, ["rand2", -35, 35]],
            ["setFudgerTarget2", 4, ["rand2", -25, 25]]]],
    "12": [[["setFudgerTarget2", 16, 100], ["setFudgerTarget2", 15, 100]]],
}
IDLE_TRANSITIONS = {(3, 2): 357, (2, 3): 7, (3, 4): 8, (4, 3): 6, (2, 4): 5, (4, 2): 4}
# The follow-ups' second and third scripts (babyz/autonomous-play.md#fresh-entry): the entry action, the ranges of its
# rand2 counts, the actions the two scripts play and the action they end with.
FOLLOW_UP_SCRIPTS = {73: (2, [(0, 2), (0, 2)], (46, 390), 2), 696: (1, [(0, 2), (0, 2)], (43, 375), 1),
                     697: (3, [(1, 2), (0, 2)], (46, 390), 2)}
FOLLOW_UP_46_390_FRAMES = {"follow-46-0-": 12, "follow-46-1-": 12, "follow-390-0-": 16, "follow-390-1-": 13,
                           "follow-3-13-": 8, "follow-13-3-": 10}
FOLLOW_UP_FRAMES = {73: FOLLOW_UP_46_390_FRAMES, 697: FOLLOW_UP_46_390_FRAMES,
                    696: {"follow-43-0-": 11, "follow-43-1-": 11, "follow-375-0-": 11, "follow-2-10-": 8,
                          "follow-10-2-": 9, "follow-2-29-": 7, "follow-29-2-": 11}}
FOLLOW_UP_TRANSITIONS = {(3, 13): 45, (13, 3): 47, (2, 10): 38, (10, 2): 44, (2, 29): 369, (29, 2): 370}
ENTRY_CODE = (
    # BabyPlanEmotional plays the follow-up through PlayScript3 in step 4, and step 8 calls HandleRewarded and
    # PlanSuccess. BabyGoalEmotional::Execute gives a goal whose plan succeeded status 5 and adds a follow-on goal only
    # for a token value other than -1.
    (0x56c08e, ("call", "dword ptr [eax + 0x814]")), (0x56c0d3, ("call", "dword ptr [edx + 0x8dc]")),
    (0x56c0ed, ("call", "dword ptr [edx + 0x54]")), (0x545aa1, ("cmp", "dword ptr [ebp - 0x1c0], 3")),
    (0x545cf5, ("mov", "dword ptr [ecx + 0x34], 5")), (0x545d03, ("cmp", "dword ptr [edx + 0x28], -1")),
    # BabyPlanEnterPlayscene goes to step 4 once the baby's left edge lies the inset inside the room, and step 4 calls
    # HandleRewarded and PlanSuccess.
    (0x56c4f6, ("cmp", "dword ptr [eax], edx")), (0x56c514, ("call", "dword ptr [edx + 0x68]")),
    (0x56c55b, ("call", "dword ptr [edx + 0x8dc]")), (0x56c575, ("call", "dword ptr [edx + 0x54]")),
)
# The baby's voice (babyz/autonomous-play.md#the-babys-voice): GetCanIDoVocalScripts, GetLayeredFramesRemaining,
# PushLayeredAction, percentChance, GetFreeToAutoLook, SetFreeToAutoLook, SetFreeToAutoMood, GetFreeToAutoTalk,
# GetABabyVocalization (two), the three RequestBabyVocalization the page uses, DumbDownVocalization,
# GetAGenericBabySound, GetACuriousSound, GetAGiggle, SetCurrentWordIWantToSay and PushLayeredScript.
VOICE_SLOTS = ((0x74, 0x4357b2), (0xa8, 0x4d86ae), (0xd0, 0x4d8927), (0x394, 0x4113d0), (0x510, 0x419a80),
               (0x514, 0x5db136), (0x51c, 0x5db14f), (0x520, 0x419ba0), (0x5a0, 0x434849), (0x5a4, 0x434643),
               (0x5b8, 0x434d05), (0x5bc, 0x434cc7), (0x5c0, 0x434a5d), (0x5cc, 0x43582f), (0x5d0, 0x43584c),
               (0x5d4, 0x435869), (0x614, 0x4357fd), (0x8ec, 0x58bb98))
VOICE_CODE = (
    # GetCanIDoVocalScripts: no layered frame left, or not free to talk. A vocalization token is set when its action or
    # its word is not -1.
    (0x4357c5, ("call", "dword ptr [edx + 0xa8]")), (0x4357cd, ("jle", "0x4357ef")),
    (0x4357d7, ("call", "dword ptr [edx + 0x520]")), (0x5993f4, ("cmp", "dword ptr [eax + 4], -1")),
    (0x5993fd, ("cmp", "dword ptr [ecx + 0xc], -1")),
    # PopScript: playVocalAction2 and playLayeredVocalAction3 test GetCanIDoVocalScripts, the second before
    # PushLayeredAction, and a layer's count goes down at its end and plays the action again while above 0.
    (0x4dfa90, ("cmp", "dword ptr [ebp - 0x54], 0x40000029")), (0x4dfaa7, ("call", "dword ptr [eax + 0x74]")),
    (0x4de82e, ("cmp", "dword ptr [ebp - 0x54], 0x4000002d")), (0x4de845, ("call", "dword ptr [edx + 0x74]")),
    (0x4de86f, ("call", "dword ptr [edx + 0xd0]")), (0x4e4316, ("sub", "ecx, 1")),
    (0x4e4335, ("cmp", "dword ptr [edx + ecx*4 + 0x3428], 0x3e6")), (0x4e43a3, ("call", "dword ptr [edx + 0xd0]")),
    # InitBabySprite: look mode 2, mood and talking on, no word to say, the talk wait rand2(10, 30), the baby's own
    # vocalization from GetABabyVocalization(token, 0, -1, 0, 0), and the waiting vocalizations cleared.
    (0x58512e, ("push", "2")), (0x58513e, ("call", "dword ptr [edx + 0x514]")), (0x585144, ("push", "1")),
    (0x585154, ("call", "dword ptr [edx + 0x51c]")), (0x58515a, ("push", "1")),
    (0x58516a, ("call", "dword ptr [edx + 0x524]")), (0x585487, ("push", "-1")),
    (0x585497, ("call", "dword ptr [edx + 0x614]")), (0x585a9b, ("push", "0x1e")), (0x585a9d, ("push", "0xa")),
    (0x585aad, ("mov", "dword ptr [ecx + 0x74e4], eax")), (0x585ab7, ("push", "-1")),
    (0x585ad6, ("call", "dword ptr [edx + 0x5a0]")), (0x585ae8, ("call", "0x5993ab")),
    # UpdatePlan frees look and talk at a status other than 1; Babble's and Emotional's Execute turn talking off,
    # Emotional's step 4 the look, the idle goal's plan step 0 sets look mode 1 and the reach's step 0 turns it off.
    (0x5adf3a, ("cmp", "dword ptr [eax + 0x34], 1")), (0x5adf40, ("push", "2")),
    (0x5adf50, ("call", "dword ptr [edx + 0x514]")), (0x5adf6c, ("push", "1")),
    (0x5adf7c, ("call", "dword ptr [edx + 0x524]")), (0x568a71, ("push", "0")),
    (0x568a7b, ("call", "dword ptr [edx + 0x524]")), (0x56bf68, ("push", "0")),
    (0x56bf72, ("call", "dword ptr [edx + 0x524]")), (0x56c058, ("push", "0")),
    (0x56c062, ("call", "dword ptr [eax + 0x514]")), (0x56f4cf, ("cmp", "dword ptr [ecx + 0x2c], 0")),
    (0x56f4d5, ("push", "1")), (0x56f4df, ("call", "dword ptr [eax + 0x514]")), (0x5733d1, ("push", "0")),
    (0x5733db, ("call", "dword ptr [edx + 0x514]")),
    # HandleVocalization: a waiting vocalization without a word plays with a count of 1 once no layered frame is left,
    # and the talk wait becomes rand2(20, 50) at 80 percent, else rand2(100, 150). Free to talk, the wait counts down,
    # and when it runs out a wanted word sets a wait of rand2(40, 120). The sprite or 3 percent branch uses
    # rand2(40, 200). Both copy the chosen vocalization to the waiting slot.
    (0x4341b1, ("call", "0x5993e8")), (0x4341cd, ("call", "dword ptr [edx + 0xa8]")),
    (0x434303, ("call", "dword ptr [eax + 0x8ec]")), (0x434345, ("push", "0x50")), (0x43435e, ("push", "0x32")),
    (0x434360, ("push", "0x14")), (0x43436f, ("push", "0x96")), (0x434374, ("push", "0x64")),
    (0x434387, ("mov", "dword ptr [ecx + 0x74e4], edx")), (0x43439a, ("call", "dword ptr [edx + 0x520]")),
    (0x4343b0, ("cmp", "dword ptr [eax + 0x5478], 0")), (0x4343d5, ("cmp", "dword ptr [ecx + 0x74e4], 0")),
    (0x4344a4, ("cmp", "dword ptr [eax + 0x74d8], -1")), (0x43456c, ("push", "3")),
    (0x434576, ("call", "dword ptr [edx + 0x394]")), (0x434595, ("push", "0x64")),
    (0x4345ba, ("call", "dword ptr [edx + 0x5a4]")), (0x4345c0, ("push", "0xc8")), (0x4345c5, ("push", "0x28")),
    (0x434619, ("call", "0x5992e4")),
    # RequestBabyVocalization(int) sets the action only while none waits, and sound type 20 is action 112.
    (0x434cd7, ("call", "0x5993e8")), (0x434ced, ("mov", "dword ptr [eax + 0x7518], ecx")),
    (0x434eb9, ("mov", "dword ptr [ecx + 0x7518], 0x70")),
    # GetAGenericBabySound PickFrom5(25, 25, 25, 24, 22) and GetAGiggle PickFrom4(24, 24, 24, 26), arguments pushed
    # last first.
    (0x435836, ("push", "0x16")), (0x435838, ("push", "0x18")), (0x43583a, ("push", "0x19")),
    (0x435840, ("call", "0x4f9033")), (0x435870, ("push", "0x1a")), (0x435872, ("push", "0x18")),
    (0x435878, ("call", "0x4f8fdc")),
    # ReactToVoiceInterpretation: free to look, a giggle through RequestBabyVocalization(int, 1) for positive feedback
    # and sound type 20 for negative. A goal token allows the reacting goals unless its goal clears the bytes, as
    # Emotional's does.
    (0x59a353, ("call", "dword ptr [edx + 0x510]")), (0x59a3ac, ("call", "dword ptr [edx + 0x5d4]")),
    (0x59a3c1, ("call", "dword ptr [edx + 0x5bc]")), (0x59a3d1, ("push", "0x14")),
    (0x59a3e1, ("call", "dword ptr [edx + 0x5b8]")), (0x5aa28b, ("mov", "byte ptr [edx + 0x15d], 1")),
    (0x5aa295, ("mov", "byte ptr [eax + 0x15e], 1")), (0x545ad7, ("mov", "byte ptr [edx + 0x15e], 0")),
)

HEARD_WORD = (
    # The latest phrase must be more than two updates newer than the last one. A concept
    # above 30 can promote stage 0 at 50 percent. Training needs stage 1 before promotion.
    (0x5753a7, ("push", "0")), (0x5753b2, ("call", "0x599055")), (0x5753cd, ("add", "eax, 2")),
    (0x5753d0, ("cmp", "dword ptr [ebp - 0x18], eax")), (0x5753d3, ("jle", "0x575690")),
    (0x5753df, ("mov", "dword ptr [ecx + 0x7648], edx")), (0x5753fc, ("call", "0x44e3cd")),
    (0x575404, ("cmp", "dword ptr [ebp - 0x2c], 0x1e")), (0x575408, ("jle", "0x575670")),
    (0x57540e, ("push", "1")), (0x575418, ("call", "dword ptr [edx + 0x624]")),
    (0x57541e, ("mov", "dword ptr [ebp - 0x4c], eax")), (0x575421, ("cmp", "dword ptr [ebp - 0x4c], 0")),
    (0x575425, ("jne", "0x57545b")), (0x57543a, ("cmp", "edx, 0x32")), (0x575449, ("push", "1")),
    (0x57544b, ("push", "1")), (0x575455, ("call", "dword ptr [edx + 0x628]")),
    (0x575464, ("call", "0x44eb6f")), (0x57546c, ("cmp", "dword ptr [ebp - 0x4c], 1")),
    (0x575470, ("jl", "0x57548a")), (0x57547e, ("push", "1")), (0x575485, ("call", "0x44df3f")),
    # GetBabyTalkWordForVoiceRecWord takes the first highest-strength dictionary token of
    # the recognized entry. The plan copies the matching word from this baby's memory.
    (0x44ec2c, ("cmp", "eax, dword ptr [ebp + 8]")), (0x44ec57, ("or", "eax, 0xffffffff")),
    (0x44ecc2, ("mov", "ecx, dword ptr [eax + edx + 0x14]")), (0x44eccf, ("jle", "0x44ecdd")),
    (0x44ecfe, ("mov", "eax, dword ptr [eax + edx + 4]")), (0x5754ad, ("add", "ecx, 0x9543c")),
    (0x5754b3, ("call", "0x59969a")), (0x5754bf, ("add", "ecx, 0x75a0")),
    # Tone is PickFrom5(0,0,1,1,4). A multi-syllable word can shorten to one at 30 percent.
    # Reset the deadline to the plan's seconds plus rand2(5, 8).
    (0x5754ca, ("push", "4")), (0x5754cc, ("push", "1")), (0x5754ce, ("push", "1")),
    (0x5754d0, ("push", "0")), (0x5754d2, ("push", "0")), (0x5754d4, ("call", "0x4f9033")),
    (0x5754fd, ("cmp", "dword ptr [ebp - 0x58], 1")), (0x57551a, ("cmp", "edx, 0x1e")),
    (0x5755e5, ("mov", "dword ptr [edx + 4], 1")), (0x5755ec, ("push", "8")), (0x5755ee, ("push", "5")),
    (0x5755f0, ("call", "0x4f9165")), (0x5755fb, ("add", "eax, dword ptr [ecx + 0x3c]")),
    (0x575601, ("mov", "dword ptr [edx + 0x54], eax")),
    # The other branch includes names (1 and 2). Replace the reply at +0x7598 with a generic vocalization.
    (0x575670, ("push", "0")), (0x575672, ("push", "0")), (0x575674, ("push", "-1")), (0x575676, ("push", "0")),
    (0x57567b, ("add", "edx, 0x7598")), (0x575681, ("push", "edx")), (0x57568a, ("call", "dword ptr [edx + 0x5a0]")),
)

REACT_TO_SOUND_PLAN = (
    # Entry stores a sound, the deadline and the nearest core pose, then opens the eyes and blinks.
    (0x5752dc, ("mov", "byte ptr [edx + 0x8c], 1")), (0x5752fc, ("call", "dword ptr [edx + 0x5a0]")),
    (0x575302, ("push", "0xc")), (0x575304, ("push", "5")), (0x575306, ("call", "0x4f9165")),
    (0x575311, ("mov", "dword ptr [ecx + 0x54], eax")), (0x575334, ("call", "dword ptr [edx + 0x994]")),
    (0x57535a, ("call", "dword ptr [edx + 0x118]")), (0x575368, ("call", "dword ptr [edx + 0x4b0]")),
    (0x575371, ("mov", "dword ptr [eax + 0x7648], 0")), (0x57537e, ("mov", "dword ptr [ecx + 0x7638], 0xffffffff")),
    # Automatic speech and looks off. Step 0 turns at 60 either way. Step 4 plays the stored action.
    (0x5756a5, ("push", "0")), (0x5756af, ("call", "dword ptr [edx + 0x524]")), (0x5756b5, ("push", "0")),
    (0x5756bf, ("call", "dword ptr [edx + 0x514]")), (0x5756cb, ("sub", "ecx, 1")),
    (0x57572b, ("cmp", "dword ptr [ebp - 0x98], 0x3c")), (0x575732, ("jge", "0x575764")),
    (0x575734, ("push", "4")), (0x57574e, ("call", "dword ptr [edx + 0x68]")),
    (0x575775, ("mov", "dword ptr [eax + 0x462c], 0xb")), (0x575782, ("mov", "dword ptr [ecx + 0x460c], 0xffffffe2")),
    (0x57578f, ("mov", "dword ptr [edx + 0x4610], 0x1e")), (0x575799, ("mov", "eax, dword ptr [0x7c71a0]")),
    (0x5757a7, ("call", "dword ptr [edx + 0x7ec]")), (0x5757b5, ("call", "dword ptr [edx + 0xf8]")),
    (0x5757e3, ("mov", "ecx, dword ptr [eax + 0xd4]")), (0x5757f2, ("call", "dword ptr [eax + 0x814]")),
    # Step 5 looks during a loud sound or after two seconds at 5 percent. A ready token
    # asks for a vocalization once the wait has expired, then starts a 28-update wait.
    (0x575802, ("mov", "dl, byte ptr [ecx + 0x51de]")), (0x57581d, ("jg", "0x575852")),
    (0x575832, ("cmp", "edx, 5")), (0x57584d, ("cmp", "eax, 2")), (0x57585a, ("call", "dword ptr [edx + 0xf8]")),
    (0x575871, ("mov", "cl, byte ptr [eax + 0x8c]")), (0x57587e, ("cmp", "dword ptr [edx + 0x78], 0")),
    (0x575889, ("add", "eax, 0x7598")), (0x575897, ("call", "dword ptr [edx + 0x5a8]")),
    (0x5758a0, ("mov", "byte ptr [eax + 0x8c], 0")), (0x5758aa, ("mov", "dword ptr [ecx + 0x78], 0x1c")),
    (0x5758dc, ("cmp", "dword ptr [ebp - 0x10], 4")), (0x5758f5, ("cmp", "edx, 1")),
    (0x575917, ("cmp", "edx, 0x32")), (0x575929, ("mov", "byte ptr [ecx + 0x8c], 1")),
    # Step 6 checks seconds against the deadline and repeats step 4 or goes to 8. At cleanup
    # the baby wants to say the last concept, if there was one.
    (0x57595e, ("mov", "edx, dword ptr [eax + 0x3c]")), (0x575961, ("cmp", "edx, dword ptr [ecx + 0x54]")),
    (0x575964, ("jl", "0x5759b3")), (0x57597d, ("call", "dword ptr [edx + 0x110]")),
    (0x575983, ("push", "8")), (0x5759cc, ("cmp", "edx, 0xa")), (0x5759e5, ("call", "0x4f9033")),
    (0x5759f6, ("push", "4")), (0x575a89, ("call", "dword ptr [edx + 0x54]")),
    (0x575bb3, ("cmp", "dword ptr [ecx + 0x7638], -1")), (0x575bd0, ("call", "dword ptr [edx + 0x614]")),
)

SPEECH_ATTEMPT = (
    # Generic sound or an attempt for concept 0 at stage 1. An attempt without a word draws from six sounds.
    (0x43489c, ("cmp", "eax, 1")), (0x43489f, ("jne", "0x4348e9")), (0x4348a1, ("push", "0x32")),
    (0x4348c2, ("call", "dword ptr [edx + 0x5cc]")), (0x4348d5, ("call", "dword ptr [edx + 0x5dc]")),
    (0x4358b2, ("call", "0x4f908f")), (0x4f909d, ("mov", "ecx, 6")),
    # With a word, stage 0 always makes a generic sound, stage 1 usually attempts the first phoneme.
    (0x434a69, ("cmp", "dword ptr [eax + 0xc], -1")), (0x434a6d, ("je", "0x434ba8")),
    (0x434a90, ("je", "0x434aa7")), (0x434a96, ("je", "0x434aca")), (0x434a9c, ("je", "0x434b26")),
    (0x434aaf, ("call", "dword ptr [edx + 0x5cc]")), (0x434aca, ("push", "0x5a")),
    (0x434af2, ("call", "dword ptr [eax + 0x7b0]")), (0x434b05, ("call", "dword ptr [edx + 0x5cc]")),
    (0x434bb0, ("call", "dword ptr [edx + 0x9d8]")), (0x434bbf, ("call", "dword ptr [edx + 0x394]")),
    (0x59b343, ("call", "0x59969a")), (0x59b378, ("mov", "dword ptr [ebp - 0x2c], 0x1f")),
    (0x59b3ba, ("xor", "eax, eax")), (0x59b3cb, ("cmp", "dword ptr [ebp - 0xf4], 0x15")),
    (0x59b3de, ("jmp", "dword ptr [eax*4 + 0x59b9c0]")),
)

REACT_TO_NO_PLAN = (
    # Permanent emotion 1 at strength rand2(1, 40) and priority 75. Every Execute disables automatic speech and looks.
    (0x574ae2, ("push", "1")), (0x574ae4, ("push", "2")), (0x574ae8, ("push", "0x28")), (0x574aea, ("push", "1")),
    (0x574aec, ("call", "0x4f9165")), (0x574af5, ("push", "0x4b")), (0x574b44, ("push", "1")),
    (0x574b92, ("mov", "dword ptr [ecx + 0x50], eax")), (0x574bdc, ("push", "0")),
    (0x574be6, ("call", "dword ptr [edx + 0x524]")), (0x574bec, ("push", "0")),
    (0x574bf6, ("call", "dword ptr [edx + 0x514]")),
    # Step 0 goes straight to 4 below an absolute turn of 60. Only the mode 11 turn to the cursor
    # calls LookAtUserEarCock here. The normal successful step advances to 4 through UpdatePlan.
    (0x574c2e, ("call", "dword ptr [edx + 0x47c]")), (0x574c40, ("neg", "eax")),
    (0x574c53, ("cmp", "dword ptr [ebp - 0x128], 0x3c")), (0x574c5a, ("jge", "0x574c7e")),
    (0x574c5c, ("push", "4")), (0x574c76, ("call", "dword ptr [edx + 0x68]")), (0x574c79, ("jmp", "0x5751a9")),
    (0x574c86, ("call", "dword ptr [edx + 0x858]")), (0x574c8f, ("mov", "dword ptr [eax + 0x462c], 0xb")),
    (0x574c9c, ("mov", "dword ptr [ecx + 0x460c], 0xffffffe2")), (0x574ca9, ("mov", "dword ptr [edx + 0x4610], 0x1e")),
    (0x574cb3, ("mov", "eax, dword ptr [0x7c71a0]")), (0x574cc1, ("call", "dword ptr [edx + 0x7ec]")),
    (0x574ccf, ("call", "dword ptr [edx + 0xf8]")),
    # Step 4 plays the nearest action for core pose 0, looks with the head cocked and asks for sound type 20.
    # Step 6 repeats below five seconds of the plan, then at a 10 percent draw.
    (0x574d00, ("push", "0")), (0x574d0a, ("call", "dword ptr [edx + 0x994]")),
    (0x574d19, ("call", "dword ptr [edx + 0x814]")), (0x574d27, ("call", "dword ptr [edx + 0xf8]")),
    (0x574d2d, ("push", "1")), (0x574d2f, ("push", "0x14")), (0x574d39, ("call", "dword ptr [edx + 0x5b8]")),
    (0x574d47, ("cmp", "dword ptr [eax + 0x3c], 5")), (0x574d4b, ("jl", "0x574d6f")),
    (0x574d60, ("cmp", "edx, 0xa")), (0x574d6f, ("push", "4")), (0x574d89, ("call", "dword ptr [eax + 0x68]")),
    # Steps 1 and 5 can look again and request type 20 or concept 31 in tone 3. With no word for it,
    # GetABabyVocalization picks a generic sound before the tiredness draw.
    (0x574fa7, ("cmp", "eax, 1")), (0x574fc3, ("cmp", "edx, 2")), (0x574fde, ("call", "dword ptr [edx + 0xf8]")),
    (0x574ff7, ("cmp", "edx, 0x3c")), (0x57501d, ("cmp", "edx, 0x4b")), (0x57502a, ("je", "0x575043")),
    (0x57502e, ("push", "0x14")), (0x575038, ("call", "dword ptr [edx + 0x5b8]")),
    (0x575052, ("push", "0")), (0x575054, ("push", "0")), (0x575056, ("push", "3")),
    (0x575058, ("push", "0x1f")), (0x575066, ("call", "dword ptr [edx + 0x5a0]")), (0x57506c, ("push", "1")),
    (0x57507a, ("call", "dword ptr [edx + 0x5a8]")), (0x434977, ("cmp", "dword ptr [ebp - 0x24], -1")),
    (0x434985, ("call", "dword ptr [eax + 0x5cc]")), (0x434bbf, ("call", "dword ptr [edx + 0x394]")),
    # Step 8 deletes the initial emotion as CleanUp does, then adds emotion 1 at strength 1 for rand2(3, 6)
    # seconds, calls HandleRewarded and succeeds. The empty sprites and third argument of 1 skip soothing.
    (0x574db1, ("call", "dword ptr [edx + 0x18]")), (0x57521e, ("call", "dword ptr [edx + 0x18]")),
    (0x574db8, ("push", "6")), (0x574dba, ("push", "3")), (0x574dc4, ("imul", "eax, eax, 0xe")),
    (0x574dc8, ("push", "1")), (0x574dca, ("push", "0x4b")), (0x574e18, ("push", "1")),
    (0x574f4b, ("push", "1")), (0x574f63, ("call", "dword ptr [edx + 0x8dc]")),
    (0x5cf116, ("jne", "0x5cf149")), (0x5cf15f, ("jmp", "0x5cf51d")), (0x574f7d, ("call", "dword ptr [edx + 0x54]")),
)

# A sound without a word and drama variable 1 (babyz/autonomous-play.md#a-heard-word): ScriptSprite's PushScript,
# InitDramaManager, HandleVoiceRecognition, ReactToVoiceInterpretation and IncrementSoothed of BabySprite.
HEARD_SLOTS = ((0xbc, 0x4d9e77), (0x63c, 0x45388f), (0x79c, 0x599b04), (0x7a0, 0x599c76), (0x87c, 0x52f68f))
HEARD_CODE = (
    # InitBabySprite starts the sound byte clear. RunUpdate calls HandleVoiceRecognition,
    # which passes -2 while this update's byte is set and no phrase was handled.
    (0x583bf1, ("mov", "byte ptr [eax + 0x51de], 0")),
    (0x58807a, ("call", "dword ptr [edx + 0x79c]")), (0x599c41, ("mov", "al, byte ptr [edx + 0x51de]")),
    (0x599c62, ("push", "-2")), (0x599c6c, ("call", "dword ptr [edx + 0x7a0]")),
    # ReactToVoiceInterpretation for -2, 0 and 2: percentChance(25) for IncrementSoothed(1), the urgency of drama
    # variable 1, action 111 at 100 and otherwise a curious sound, and free to look RequestBabyVocalization(int, 1).
    # Concept 7 soothes three times.
    (0x59a030, ("push", "0x19")), (0x59a040, ("call", "dword ptr [eax + 0x394]")), (0x59a04f, ("push", "1")),
    (0x59a05f, ("call", "dword ptr [edx + 0x87c]")), (0x59a06c, ("push", "1")), (0x59a07a, ("call", "0x453851")),
    (0x59a082, ("cmp", "dword ptr [ebp - 0x40], 0x64")), (0x59a088, ("mov", "dword ptr [ebp - 0x44], 0x6f")),
    (0x59a09f, ("call", "dword ptr [edx + 0x5d0]")), (0x59a0bc, ("call", "dword ptr [edx + 0x510]")),
    (0x59a0f5, ("push", "1")), (0x59a109, ("call", "dword ptr [edx + 0x5bc]")), (0x59a3f2, ("push", "3")),
    (0x59a402, ("call", "dword ptr [edx + 0x87c]")),
    # GetACuriousSound PickFrom5(22, 22, 22, 22, 25), arguments pushed last first.
    (0x435853, ("push", "0x19")), (0x435855, ("push", "0x16")), (0x43585b, ("push", "0x16")),
    (0x43585d, ("call", "0x4f9033")),
    # The three RequestBabyVocalization and Babble's request with drama variable 1 set the waiting vocalization's
    # drama variable, and HandleVocalization marks it after pushing the vocalization.
    (0x434cf9, ("mov", "dword ptr [edx + 0x753c], eax")), (0x434ed8, ("mov", "dword ptr [eax + 0x753c], ecx")),
    (0x435347, ("mov", "dword ptr [ecx + 0x753c], edx")), (0x568bd5, ("push", "1")),
    (0x568be9, ("call", "dword ptr [eax + 0x5a8]")), (0x43430c, ("cmp", "dword ptr [ecx + 0x753c], -1")),
    (0x434328, ("call", "0x453870")),
    # InitBabySprite calls InitDramaManager, which gives variable 1 a period of 240 and the draw rand2(5, 8).
    (0x58543a, ("call", "dword ptr [edx + 0x63c]")), (0x453954, ("mov", "dword ptr [edx + eax + 0x14], 0xf0")),
    (0x45396d, ("mov", "dword ptr [edx + eax + 0x18], 5")), (0x453986, ("mov", "dword ptr [edx + eax + 0x1c], 8")),
    # SetJustOccured grows the list only at its oldest entry while that is not too old, and otherwise skips its move;
    # the new frame goes first. TooOldToCareAnymore: more than period x 2 x 14 frames ago.
    (0x45360b, ("cmp", "dword ptr [ebp - 4], ecx")), (0x453624, ("call", "0x4537e0")),
    (0x453632, ("jmp", "0x4535e9")), (0x4536f0, ("mov", "dword ptr [edx + eax], ecx")),
    (0x4537fb, ("shl", "eax, 1")), (0x4537fd, ("imul", "eax, eax, 0xe")),
    # GetUrgencyOfOccuring: 100 without an occurrence, else rand2(low, high) less those of the last period x 14 frames
    # as a percent of the draw.
    (0x453792, ("mov", "eax, 0x64")), (0x4537a7, ("call", "0x4f9165")), (0x453761, ("imul", "edx, edx, 0xe")),
    (0x4537cf, ("imul", "eax, eax, 0x64")), (0x4537d3, ("idiv", "dword ptr [ebp - 8]")),
    # PushLayeredAction replaces the layer's count and action and appends the script through PushScript, which first
    # drops the layer's played elements (Stack::Compress).
    (0x4d8955, ("mov", "dword ptr [edx + ecx*4 + 0x3428], eax")),
    (0x4d8965, ("mov", "dword ptr [edx + ecx*4 + 0x3414], eax")), (0x4d8b56, ("call", "dword ptr [eax + 0xbc]")),
    (0x4d9e87, ("call", "0x4f4569")),
)
# The crying (babyz/autonomous-play.md#the-crying-stage): HandleRewarded, HandleDisciplined, LearnByReinforcement,
# SetCryingStage, IncrementSoothed, DecrementSoothed, HandleCrying, ShedTears, TearsWellUp and IsThisSpriteComforting.
CRY_SLOTS = ((0x8dc, 0x5cf0e8), (0x8e0, 0x5cf52d), (0x8e4, 0x5cfd9e), (0x878, 0x52ec68), (0x87c, 0x52f68f),
             (0x880, 0x52f6ce), (0x5e4, 0x52efbe), (0x5f0, 0x52f71e), (0x5f4, 0x52f857), (0x9d0, 0x52fc6e))
CRY_CODE = (
    # ReactToVoiceInterpretation: praise calls HandleRewarded(cursor, empty sprite, false, true), and a no
    # HandleDisciplined(cursor, empty sprite, false). HandleRewarded's third argument false soothes once.
    (0x59a12d, ("push", "1")), (0x59a12f, ("push", "0")), (0x59a138, ("mov", "eax, dword ptr [0x7c71a0]")),
    (0x59a14c, ("call", "dword ptr [edx + 0x8dc]")), (0x59a157, ("push", "0")),
    (0x59a15f, ("mov", "ecx, dword ptr [0x7c71a0]")), (0x59a174, ("call", "dword ptr [eax + 0x8e0]")),
    (0x5cf118, ("push", "1")), (0x5cf128, ("call", "dword ptr [edx + 0x87c]")),
    # HandleDisciplined: DecrementSoothed(3), the count of times told no, percentChance(90) up to the second and
    # percentChance(10) for rand2(3, 5), percentChance(75) for SetCryingStage(0, the cursor's concept or -1), else
    # percentChance(50) for rand2(2, 4) or rand2(3, 10). LearnByReinforcement returns at once.
    (0x5cf58d, ("push", "3")), (0x5cf59d, ("call", "dword ptr [edx + 0x880]")),
    (0x5cf5b8, ("mov", "dword ptr [edx + 0x7448], ecx")), (0x5cf8b4, ("cmp", "dword ptr [ecx + 0x7448], 2")),
    (0x5cf8bd, ("push", "0x5a")), (0x5cf8dc, ("push", "0xa")), (0x5cf903, ("push", "5")), (0x5cf905, ("push", "3")),
    (0x5cf907, ("call", "0x4f9165")), (0x5cfa3b, ("push", "0x4b")), (0x5cfa63, ("cmp", "eax, dword ptr [0x7c8c10]")),
    (0x5cfa73, ("call", "dword ptr [edx + 0x240]")), (0x5cfa8a, ("call", "dword ptr [edx + 0x878]")),
    (0x5cfa92, ("push", "-1")), (0x5cfaa4, ("call", "dword ptr [edx + 0x878]")), (0x5cfaaf, ("push", "0x32")),
    (0x5cface, ("push", "4")), (0x5cfad0, ("push", "2")), (0x5cfae2, ("push", "0xa")), (0x5cfae4, ("push", "3")),
    (0x5cfda8, ("ret", "0x10")),
    # IncrementSoothed keeps the frame, DecrementSoothed floors the count at 0 and clears the frame, and InitBabySprite
    # sets the stage to -1 and clears the counts and frames. The AlpoSprite constructor sets the word concept to -1.
    (0x52f6c2, ("mov", "dword ptr [eax + 0x7450], edx")), (0x52f701, ("mov", "dword ptr [ecx + 0x744c], 0")),
    (0x52f70e, ("mov", "dword ptr [edx + 0x7450], 0")), (0x585645, ("mov", "dword ptr [eax + 0x7448], 0")),
    (0x585655, ("mov", "dword ptr [ecx + 0x744c], 0")), (0x585665, ("mov", "dword ptr [edx + 0x7450], 0")),
    (0x585675, ("mov", "dword ptr [eax + 0x7454], 0")), (0x5854a3, ("mov", "dword ptr [eax + 0x5490], 0xffffffff")),
    (0x63f187, ("mov", "dword ptr [edx + 0x3e08], 0xffffffff")),
    # SetCryingStage starts a cry only without one, with a sound chance of 100 and the soothed count at 0.
    (0x52ed01, ("cmp", "dword ptr [ecx + 0x5490], -1")), (0x52ed4b, ("mov", "dword ptr [ecx + 0x54a4], 0x64")),
    (0x52edcb, ("mov", "dword ptr [eax + 0x744c], 0")),
    # HandleCrying: sub-stage 4 above 9 soothings, the tears' percentChance(2), no layered frame left, the sound
    # chance, 3 seconds since the word, a touch within 2 seconds.
    (0x52efca, ("cmp", "dword ptr [eax + 0x744c], 0xa")), (0x52f031, ("push", "2")),
    (0x52f0cf, ("call", "dword ptr [edx + 0xa8]")), (0x52f10e, ("call", "dword ptr [edx + 0x394]")),
    (0x52f139, ("cmp", "eax, 3")), (0x52f16a, ("cmp", "eax, 2")),
    # Sub-stage 0: action 112 once, then 1 after 4 seconds. Sub-stage 1: chance 10, percentChance(50) for 2 with 105.
    (0x52f1a3, ("push", "0x70")), (0x52f1f6, ("cmp", "eax, dword ptr [ebp - 0x10]")),
    (0x52f230, ("mov", "dword ptr [eax + 0x54a4], 0xa")), (0x52f246, ("push", "0x32")),
    (0x52f27c, ("mov", "dword ptr [eax + 0x54a8], 0x69")),
    # Sub-stage 2: 105 or 107 to 106 at 75, 105 or 107 at 80 after a percentChance(50), else 106 or 112 at 80, chance
    # 25, a soothing in the last 3 seconds to 3, else percentChance(5) for 3 or 1 at 50, from 20 seconds 4 at 5.
    (0x52f2c7, ("push", "0x4b")), (0x52f2e3, ("mov", "dword ptr [eax + 0x54a8], 0x6a")), (0x52f312, ("push", "0x32")),
    (0x52f337, ("push", "0x50")), (0x52f352, ("add", "eax, 0x6b")), (0x52f3aa, ("push", "0x50")),
    (0x52f3c3, ("and", "al, 0xfa")), (0x52f3c5, ("add", "eax, 0x70")),
    (0x52f3e0, ("mov", "dword ptr [ecx + 0x54a4], 0x19")), (0x52f411, ("jg", "0x52f42f")),
    (0x52f416, ("mov", "dword ptr [ecx + 0x5494], 3")), (0x52f42f, ("push", "5")), (0x52f448, ("push", "0x32")),
    (0x52f495, ("cmp", "eax, 0x14")), (0x52f49a, ("push", "5")),
    # Sub-stage 3: percentChance(1), then 2 at 75. Sub-stage 4: chance 15, the end at 30, or at 90 above 9 soothings.
    (0x52f4c5, ("push", "1")), (0x52f4ea, ("push", "0x4b")), (0x52f52d, ("mov", "dword ptr [eax + 0x54a4], 0xf")),
    (0x52f537, ("push", "0x1e")), (0x52f553, ("cmp", "dword ptr [eax + 0x744c], 0xa")), (0x52f55c, ("push", "0x5a")),
    (0x52f581, ("call", "dword ptr [edx + 0x878]")),
    # The word of a concept at percentChance(20), else the sound on the layer, and the eyes' draw.
    (0x52f5be, ("cmp", "dword ptr [edx + 0x54b0], -1")), (0x52f5c7, ("push", "0x14")),
    (0x52f641, ("call", "dword ptr [edx + 0x8ec]")), (0x52f671, ("mov", "byte ptr [ecx + 0x54d0], al")),
    # HandleVocalization cries in place of its vocalizations; Babble's and LookAroundAtToys' filters, the offer test
    # and the held baby's shake and sleep rise test the crying stage.
    (0x43417d, ("cmp", "dword ptr [eax + 0x5490], -1")), (0x43418b, ("mov", "dl, byte ptr [ecx + 0x54b8]")),
    (0x43419d, ("call", "dword ptr [edx + 0x5e4]")), (0x542d92, ("cmp", "dword ptr [ecx + 0x5490], -1")),
    (0x547324, ("cmp", "dword ptr [ecx + 0x5490], -1")), (0x556954, ("cmp", "dword ptr [edx + 0x5490], -1")),
    (0x53a770, ("cmp", "dword ptr [eax + 0x5490], -1")), (0x53ba79, ("cmp", "dword ptr [eax + 0x5490], -1")),
)
# The poop and the diaper (babyz/autonomous-play.md#poop-on-the-pages): SetDiaperStatus, GetDiaperStatus,
# HandleBiorhythms, IsThisWhatIAmCryingAbout and SetCurrentWordIWantToSay.
POOP_SLOTS = ((0x164, 0x590b8b), (0x160, 0x42d720), (0x694, 0x55a218), (0x5e8, 0x52fa05), (0x614, 0x4357fd))
POOP_CODE = (
    # BabyPlanPoop step 0 goes to step 4. Step 4 plays metascript 347 for an offered sprite and otherwise 360 through
    # PlayScript3. Step 5 fails when the diaper's status is 2.
    (0x57293a, ("cmp", "dword ptr [ebp - 0x188], 0x3c")), (0x572943, ("push", "4")),
    (0x5729ce, ("mov", "ecx, dword ptr [eax + 0x5430]")), (0x572a30, ("push", "0x15b")),
    (0x572a6b, ("push", "0x168")), (0x572a78, ("call", "dword ptr [edx + 0x814]")),
    (0x572a8b, ("call", "dword ptr [edx + 0x160]")), (0x572a91, ("cmp", "eax, 2")),
    (0x572aaa, ("call", "dword ptr [edx + 0x58]")),
    # Step 6: percent below 3 to step 16, before 3 seconds or at percent below 50 back to step 4, else
    # SetDiaperStatus(1) and at percent below 75 rand2(3, 8) before step 12.
    (0x572aca, ("cmp", "edx, 3")), (0x572ad9, ("push", "0x10")), (0x572afe, ("cmp", "dword ptr [ecx + 0x3c], 3")),
    (0x572b17, ("cmp", "edx, 0x32")), (0x572b26, ("push", "4")), (0x572b48, ("push", "1")),
    (0x572b52, ("call", "dword ptr [edx + 0x164]")), (0x572b6b, ("cmp", "edx, 0x4b")), (0x572ba0, ("push", "8")),
    (0x572ba2, ("push", "3")), (0x572cd9, ("push", "0xc")),
    # Step 8 plays metascript 661, step 9 draws rand2(3, 8) 30 frames into the step, step 12 plays metascript 362 with
    # the word of concept 33 to say and a talk wait of 42, step 13 a vocalization and rand2(5, 7), and step 16 ends with
    # HandleRewarded and PlanSuccess.
    (0x572d26, ("push", "0x295")), (0x572d4f, ("cmp", "edx, 0x1e")), (0x572f62, ("push", "0x16a")),
    (0x572f77, ("push", "0x21")), (0x572f81, ("call", "dword ptr [edx + 0x614]")),
    (0x572f8a, ("mov", "dword ptr [eax + 0x78], 0x2a")), (0x5730f4, ("call", "dword ptr [eax + 0x5a8]")),
    (0x5730fa, ("push", "7")), (0x5730fc, ("push", "5")), (0x573159, ("call", "dword ptr [eax + 0x8dc]")),
    (0x573173, ("call", "dword ptr [edx + 0x54]")),
    # BabyGoalPoop::Filter: the countdown at 0, no cry, the room's byte, a diaper not 2, the baby 100 inside the room,
    # and priority 99 with weight 500. Its Execute marks byte 0x15c and selects plan 28.
    (0x54bb8d, ("cmp", "dword ptr [eax + 0x95458], 0")), (0x54bba0, ("cmp", "dword ptr [ecx + 0x5490], -1")),
    (0x54bbc9, ("mov", "cl, byte ptr [eax + 0x15f]")), (0x54bbe2, ("call", "dword ptr [eax + 0x160]")),
    (0x54bbe8, ("cmp", "eax, 2")), (0x54bc13, ("add", "edx, 0x64")), (0x54bc38, ("sub", "edx, 0x64")),
    (0x54bc5e, ("sub", "edx, 0x64")), (0x54bf0a, ("mov", "dword ptr [ecx], 0x63")),
    (0x54bf10, ("mov", "dword ptr [ebp - 0x14], 0x1f4")), (0x54bfd4, ("mov", "byte ptr [edx + 0x15c], 1")),
    (0x54bfde, ("mov", "dword ptr [eax + 0x44], 0x1c")),
    # SetDiaperStatus(1) keeps the frame and sets the countdown to rand2(30, 90) x 14 x 60.
    (0x590bb5, ("mov", "byte ptr [eax + 0x9545c], 1")), (0x590bdc, ("mov", "dword ptr [ecx + 0x95460], eax")),
    (0x590bee, ("push", "0x5a")), (0x590bf0, ("push", "0x1e")), (0x590bfa, ("imul", "eax, eax, 0xe")),
    (0x590bfd, ("imul", "eax, eax, 0x3c")), (0x590c03, ("mov", "dword ptr [ecx + 0x95458], eax")),
    (0x590c18, ("mov", "dword ptr [eax + 0x46f0], 1")),
    # LoadBabyBiorhythms: percentChance(20) for rand2(2, 5) minutes, else rand2(2, 30), and the saved diaper flag
    # through SetDiaperStatus.
    (0x58c5dc, ("push", "0x14")), (0x58c5ec, ("call", "dword ptr [edx + 0x394]")), (0x58c60d, ("push", "5")),
    (0x58c60f, ("push", "2")), (0x58c63f, ("push", "0x1e")), (0x58c641, ("push", "2")),
    (0x58c657, ("mov", "dword ptr [edx + 0x95458], eax")), (0x58cbba, ("mov", "cl, byte ptr [eax + 0x9545c]")),
    (0x58cbd5, ("call", "dword ptr [eax + 0x164]")),
    # RunUpdate calls HandleBiorhythms, which counts the poop down to 0, and its block runs every 141 updates unless
    # the active goal's byte 0x19 is set.
    (0x58814c, ("call", "dword ptr [edx + 0x694]")), (0x55a514, ("mov", "dword ptr [edx + 0x95458], 0")),
    (0x55a524, ("cmp", "dword ptr [eax + 0x46e4], 0")), (0x55a585, ("mov", "cl, byte ptr [eax + 0x19]")),
    (0x55a5a8, ("mov", "dword ptr [eax + 0x46e4], 0x8c")),
    # Before state dispatch the block asks for food below 10 or at 5 percent below 30. Skipping
    # a shorter countdown still rejoins the dirty flag test in the hand and in seated states.
    (0x55a5dd, ("call", "dword ptr [edx + 0x84c]")), (0x55a5e6, ("cmp", "dword ptr [ebp - 0x40], 0xa")),
    (0x55a5ea, ("jl", "0x55a611")), (0x55a5ec, ("cmp", "dword ptr [ebp - 0x40], 0x1e")),
    (0x55a5f0, ("jge", "0x55a64e")), (0x55a5f2, ("push", "5")), (0x55a611, ("push", "1")),
    (0x55a621, ("call", "dword ptr [edx + 0x604]")), (0x55a88d, ("je", "0x55a952")),
    (0x55a8cb, ("jle", "0x55a952")), (0x55a923, ("jle", "0x55a952")),
    # A dirty diaper: percentChance(5) for the word of concept 33 when none waits, after 15 minutes percentChance(5) for
    # SetCryingStage(0, 33), else a cry about it ends at percentChance(10). Then the poop goal's filter through
    # GenerateNewGoal.
    (0x55a96c, ("mov", "dl, byte ptr [ecx + 0x9545c]")), (0x55a980, ("cmp", "dword ptr [eax + 0x74d8], -1")),
    (0x55a989, ("push", "5")), (0x55a9aa, ("push", "0x21")), (0x55a9ba, ("call", "dword ptr [edx + 0x614]")),
    (0x55aa0b, ("cmp", "dword ptr [ebp - 0xd0], 0xf")), (0x55aa14, ("push", "5")), (0x55aa33, ("push", "0x21")),
    (0x55aa35, ("push", "0")), (0x55aa45, ("call", "dword ptr [edx + 0x878]")), (0x55aa4d, ("push", "0x21")),
    (0x55aa5d, ("call", "dword ptr [edx + 0x5e8]")), (0x55aa6c, ("push", "0xa")), (0x55aa8b, ("push", "-1")),
    (0x55ab75, ("push", "1")), (0x55ab91, ("call", "dword ptr [eax + 0x3c]")),
    (0x55ac03, ("call", "dword ptr [edx + 0x3d8]")),
    # SetCurrentWordIWantToSay keeps the concept. SetCryingStage forces -1 if AreWeAsleep
    # finds the sleep flag in state 26 or 43.
    (0x43580a, ("mov", "dword ptr [eax + 0x74d8], ecx")),
    (0x52ecd3, ("call", "dword ptr [edx + 0x418]")), (0x52ece0, ("je", "0x52ecf4")),
    (0x52ece5, ("mov", "dword ptr [eax + 0x5490], 0xffffffff")), (0x52ecef, ("jmp", "0x52efae")),
    (0x58e20e, ("cmp", "dword ptr [eax + 0x45b4], 0x1a")), (0x58e21c, ("mov", "dl, byte ptr [ecx + 0x760c]")),
    (0x58e229, ("cmp", "dword ptr [eax + 0x45b4], 0x2b")), (0x58e237, ("mov", "dl, byte ptr [ecx + 0x760c]")),
    # IsThisWhatIAmCryingAbout: a cry whose concept is the argument. PopScript's else block runs when the result its
    # depth keeps is 0 and keeps its own, and LoadScripts sets the results to -1.
    (0x52fa11, ("cmp", "dword ptr [eax + 0x5490], -1")), (0x52fa2f, ("cmp", "eax, dword ptr [ebp + 8]")),
    (0x4de2aa, ("cmp", "dword ptr [eax + edx*4 + 0x3684], 0")),
    (0x4de2cd, ("mov", "dword ptr [ecx + eax*4 + 0x3684], edx")),
    (0x4d2df9, ("mov", "dword ptr [eax + edx*4 + 0x3684], 0xffffffff")),
)
# The commands between the poop's frames, by "<action>-<script>": the farts (sound slots 158-161 and 162-165) and the
# layered actions the scripts start, with their counts.
POOP_EVENTS = {"645-0": [(8, "vocal", 109, 1)],
               "662-0": [(8, "sound", (158, 159, 160, 161)), (14, "vocal", 21, ("rand2", 0, 1))],
               "662-1": [(8, "sound", (162, 163, 164, 165)), (14, "vocal", 21, ("rand2", 0, 1))],
               "642-0": [(7, "sound", (158, 159, 160, 161)), (9, "vocal", 21, 1)],
               "642-1": [(7, "sound", (162, 163, 164, 165)), (9, "vocal", 21, 1)]}
# The cry's goal and plan (babyz/autonomous-play.md#crying-on-the-pages).
CRY_GOAL_CODE = (
    # BabyGoalCry::Filter: the crying stage, AreWeAsleep and the inset of 100, the urgency of drama variable 3, context
    # 3 below 100 with the cried-about test and a percent draw, at 100 a draw against 25, then priority 99 and weight
    # 500.
    (0x543e73, ("cmp", "dword ptr [ecx + 0x5490], -1")), (0x543e84, ("call", "dword ptr [eax + 0x418]")),
    (0x543ea0, ("add", "ecx, 0x5c0")), (0x543eb9, ("add", "edx, 0x64")), (0x543ede, ("sub", "edx, 0x64")),
    (0x543f04, ("sub", "edx, 0x64")), (0x543f1e, ("call", "0x453851")),
    (0x543f26, ("cmp", "dword ptr [ebp - 0x18], 0x64")), (0x543f2c, ("cmp", "dword ptr [ebp + 0xc], 3")),
    (0x543f86, ("call", "dword ptr [edx + 0x5e8]")), (0x543fa4, ("call", "dword ptr [0x6c842c]")),
    (0x543fce, ("call", "dword ptr [0x6c842c]")), (0x543fe1, ("cmp", "edx, 0x19")),
    (0x5442ae, ("mov", "dword ptr [eax], 0x63")), (0x5442b4, ("mov", "dword ptr [ebp - 0x14], 0x1f4")),
    # BabyGoalCry::Execute marks byte 0x15c, deletes every goal after slot 0 and selects plan 6.
    (0x544395, ("mov", "byte ptr [eax + 0x15c], 1")), (0x5443b4, ("call", "dword ptr [edx + 0x34]")),
    (0x5443ba, ("mov", "dword ptr [eax + 0x44], 6")),
    # BabyPlanCry: action 358 at the start, the turn below 60 to step 4, PlayScript3, the sound type
    # PickFrom4(6, 21, 1, 8) with action 347 and no layered frame left, bytes +0x8e and +0x8f for 390 or 391.
    (0x569f4b, ("mov", "dword ptr [eax + 0xd4], 0x166")), (0x569f9d, ("cmp", "dword ptr [ebp - 0x48], 0x3c")),
    (0x569fa3, ("push", "4")), (0x56a04d, ("call", "dword ptr [eax + 0x814]")),
    (0x56a060, ("cmp", "dword ptr [edx + 0xd4], 0x15b")), (0x56a076, ("call", "dword ptr [edx + 0xa8]")),
    (0x56a082, ("push", "8")), (0x56a084, ("push", "1")), (0x56a086, ("push", "0x15")), (0x56a088, ("push", "6")),
    (0x56a08a, ("call", "0x4f8fdc")), (0x56a09b, ("call", "dword ptr [edx + 0x5b8]")),
    (0x56a0a4, ("cmp", "dword ptr [eax + 0xd4], 0x186")), (0x56a0b3, ("cmp", "dword ptr [ecx + 0xd4], 0x187")),
    (0x56a0c2, ("mov", "byte ptr [edx + 0x8e], 1")), (0x56a0cc, ("mov", "byte ptr [eax + 0x8f], 1")),
    (0x56a0d8, ("mov", "byte ptr [ecx + 0x8f], 0")), (0x56a0e2, ("mov", "dword ptr [edx + 0xd4], 0x166")),
    # Step 5: the end of the cry to step 8, sounds 105 and 107, the draw of 390 or 391, every 28 frames action 347 for
    # an offered sprite at a draw below 80 in script state 24 or 3, else 358.
    (0x56a0f4, ("cmp", "dword ptr [eax + 0x5490], -1")), (0x56a109, ("call", "dword ptr [edx + 0x98]")),
    (0x56a10f, ("push", "8")),
    # Through plan second three, look at the sprite in the hand when its concept matches the cry.
    # IsThisWhatIAmCryingAbout rejects a cry without a concept even for a sprite whose concept is -1.
    (0x56a134, ("cmp", "dword ptr [eax + 0x3c], 3")), (0x56a138, ("jg", "0x56a19a")),
    (0x56a13a, ("mov", "ecx, dword ptr [0x7c8574]")), (0x56a147, ("je", "0x56a19a")),
    (0x56a160, ("call", "dword ptr [edx + 0x240]")), (0x56a16f, ("call", "dword ptr [edx + 0x5e8]")),
    (0x56a17c, ("je", "0x56a19a")), (0x56a186, ("push", "0")), (0x56a194, ("call", "dword ptr [eax + 0x7f4]")),
    (0x52fa1d, ("cmp", "dword ptr [ecx + 0x54b0], -1")), (0x52fa24, ("je", "0x52fa3d")),
    (0x52fa2f, ("cmp", "eax, dword ptr [ebp + 8]")), (0x52fa32, ("jne", "0x52fa3d")),
    (0x56a19d, ("cmp", "dword ptr [ecx + 0x54a8], 0x69")),
    (0x56a1a9, ("cmp", "dword ptr [edx + 0x54a8], 0x6b")),
    # The target of 20 belongs to controller 4 (head pitch). A change of sound aims it back at zero.
    (0x56a1b0, ("jne", "0x56a24d")), (0x56a1b6, ("push", "0x14")), (0x56a1b8, ("mov", "eax, 4")),
    (0x56a1bd, ("imul", "eax, eax, 0xb8")), (0x56a1c6, ("lea", "ecx, [ecx + eax + 0x1d0]")),
    (0x56a1cd, ("call", "0x4ae505")), (0x56a1d5, ("mov", "byte ptr [edx + 0x8c], 1")),
    (0x56a1e1, ("mov", "cl, byte ptr [eax + 0x8f]")),
    (0x56a215, ("call", "dword ptr [edx + 0x98]")), (0x56a22e, ("cmp", "edx, 0x32")),
    (0x56a23d, ("add", "eax, 0x187")),
    (0x56a252, ("mov", "al, byte ptr [edx + 0x8c]")), (0x56a25a, ("je", "0x56a282")),
    (0x56a25c, ("push", "0")), (0x56a25e, ("mov", "ecx, 4")), (0x56a263, ("imul", "ecx, ecx, 0xb8")),
    (0x56a26c, ("lea", "ecx, [edx + ecx + 0x1d0]")), (0x56a273, ("call", "0x4ae505")),
    (0x56a27b, ("mov", "byte ptr [eax + 0x8c], 0")),
    (0x56a282, ("mov", "ecx, dword ptr [0x7c4858]")), (0x56a288, ("mov", "eax, dword ptr [ecx + 0x67c]")),
    (0x56a28f, ("mov", "ecx, 0x1c")), (0x56a294, ("idiv", "ecx")),
    (0x56a2a1, ("cmp", "dword ptr [edx + 0xd4], 0x15b")), (0x56a2b4, ("mov", "ecx, dword ptr [eax + 0x5430]")),
    # Test the offered sprite separately, after the draw. A matching concept skips the refusal.
    (0x56a2c7, ("call", "dword ptr [0x6c842c]")), (0x56a2da, ("cmp", "edx, 0x50")),
    (0x56a2e7, ("je", "0x56a366")), (0x56a2f2, ("mov", "eax, dword ptr [edx + 0x5430]")),
    (0x56a303, ("call", "dword ptr [edx + 0x240]")), (0x56a312, ("call", "dword ptr [edx + 0x5e8]")),
    (0x56a31f, ("jne", "0x56a366")), (0x56a324, ("mov", "ecx, dword ptr [eax + 0x36c4]")),
    (0x56a32d, ("cmp", "dword ptr [ebp - 0x2c], 0x18")), (0x56a33f, ("cmp", "dword ptr [ebp - 0x30], 3")),
    (0x56a35a, ("mov", "dword ptr [eax + 0xd4], 0x15b")), (0x56a369, ("mov", "dword ptr [ecx + 0xd4], 0x166")),
    # Step 6: drama variable 3 marked once, step 4 again until 390 or 391 has played, then at a draw below 90 for 347
    # or 20, and step 8's reward.
    (0x56a387, ("push", "3")), (0x56a392, ("call", "0x453870")), (0x56a3a6, ("mov", "al, byte ptr [edx + 0x8e]")),
    (0x56a3ca, ("call", "dword ptr [eax + 0x68]")), (0x56a3db, ("sub", "edx, 0x15b")),
    (0x56a3e5, ("and", "edx, 0xffffffba")), (0x56a3e8, ("add", "edx, 0x5a")),
    (0x56a42a, ("call", "dword ptr [eax + 0x68]")), (0x56a471, ("call", "dword ptr [edx + 0x8dc]")),
    # HandleMiscEnvironment: SearchAndAddGoal(3) every 70 frames while crying, and the tears dry without a cry.
    (0x5572ea, ("cmp", "dword ptr [edx + 0x5490], -1")), (0x5572f3, ("mov", "eax, dword ptr [0x7c4858]")),
    (0x5572f8, ("mov", "eax, dword ptr [eax + 0x67c]")), (0x5572ff, ("mov", "ecx, 0x46")),
    (0x557304, ("idiv", "ecx")),
    (0x55731b, ("push", "3")), (0x557337, ("call", "dword ptr [edx + 0x3c]")),
    (0x557351, ("mov", "dl, byte ptr [ecx + 0x54c5]")), (0x55736b, ("call", "dword ptr [edx + 0x5f4]")),
    # The end of a cry dries tears that aim at 100, and drama variable 3 has a period of 30 and the draw rand2(1, 2).
    (0x52f58a, ("cmp", "dword ptr [eax + 0x54c8], 0x64")), (0x52f59d, ("call", "dword ptr [edx + 0x5f4]")),
    (0x4539ea, ("mov", "dword ptr [edx + eax + 0x14], 0x1e")), (0x453a03, ("mov", "dword ptr [edx + eax + 0x18], 1")),
    (0x453a1c, ("mov", "dword ptr [edx + eax + 0x1c], 2")),
)
# The frame count of each of the cry's groups, and of action 390's where the follow-up does not hold them.
CRY_FRAMES = {"cry-691-": 12, "cry-692-": 15, "cry-391-": 14, "cry-280-0-": 24, "cry-280-2-": 24, "cry-280-4-": 21,
              "cry-285-": 16, "cry-71-3-": 12}
CRY_SOB_FRAMES = {"cry-390-0-": 16, "cry-390-1-": 13}


WANT_FILTER = (
    # Context 0 or 3, no cry and awake. With no want, check urgency 8 and the first 2,520 updates
    # and rand2(5, 10) visits, or a 10 percent chance, before asking for the player at strength 50.
    (0x5509b1, ("cmp", "dword ptr [ebp + 0xc], 0")), (0x5509b7, ("cmp", "dword ptr [ebp + 0xc], 3")),
    (0x5509c7, ("cmp", "dword ptr [ecx + 0x5490], -1")), (0x5509d8, ("call", "dword ptr [eax + 0x418]")),
    (0x5509f1, ("cmp", "dword ptr [ecx + 0x74cc], -1")), (0x5509fe, ("push", "8")), (0x550a09, ("call", "0x453851")),
    (0x550a0e, ("cmp", "eax, 0x64")), (0x550a1c, ("cmp", "dword ptr [edx + 0x46c8], 0x9d8")),
    (0x550a26, ("setl", "al")), (0x550a38, ("push", "0xa")), (0x550a3a, ("push", "5")),
    (0x550a3c, ("call", "0x4f9165")), (0x550a49, ("cmp", "dword ptr [ecx + 0x9547c], eax")),
    (0x550a4f, ("setl", "dl")), (0x550a81, ("cmp", "edx, 0xa")), (0x550a90, ("push", "0x32")),
    (0x550a92, ("push", "0x1f")), (0x550a9c, ("call", "dword ptr [edx + 0x608]")),
    # A want must remain. Check the busy flag, current target, blocks, fullness and music, then
    # the inset and urgency 5. The cutoff is 90 plus -40 for a nonzero context. A lower draw fails.
    (0x550aa5, ("cmp", "dword ptr [eax + 0x74cc], -1")), (0x550ace, ("mov", "cl, byte ptr [eax + 0x15f]")),
    (0x550b13, ("call", "dword ptr [edx + 0x240]")), (0x550b1c, ("cmp", "dword ptr [ecx + 0x74cc], eax")),
    (0x550b2e, ("cmp", "dword ptr [edx + 0x74cc], 0x60")), (0x550b4e, ("cmp", "dword ptr [eax + 4], 0x15")),
    (0x550b69, ("call", "dword ptr [edx + 0x84c]")), (0x550b72, ("cmp", "dword ptr [ebp - 0x2c], 0xa")),
    (0x550b80, ("call", "dword ptr [edx + 0xa0c]")), (0x550ba8, ("cmp", "dword ptr [eax + 4], 0x18")),
    (0x550bcc, ("cmp", "dword ptr [eax + 4], 0xa")), (0x550bf6, ("add", "edx, 0x64")),
    (0x550c1b, ("sub", "edx, 0x64")), (0x550c41, ("sub", "edx, 0x64")), (0x550c50, ("push", "5")),
    (0x550c5b, ("call", "0x453851")), (0x550c63, ("cmp", "dword ptr [ebp - 0x18], 0x64")),
    (0x550c70, ("and", "esi, 0xffffffd8")), (0x550c73, ("add", "esi, 0x5a")), (0x550c89, ("cmp", "edx, esi")),
    (0x550c95, ("je", "0x550c9e")), (0x55105f, ("mov", "dword ptr [ecx], 0x63")),
    (0x551065, ("mov", "dword ptr [ebp - 0x14], 0x64")),
)

WANT_PLAN = (
    # Select plan 43. Start with action 294 or a core pose and a vocalization, mark requests to
    # the player, then turn and play at least twice, requesting the sound and looking at the player.
    (0x551174, ("mov", "byte ptr [eax + 0x15c], 1")), (0x55117e, ("mov", "dword ptr [ecx + 0x44], 0x2b")),
    (0x579b82, ("cmp", "dword ptr [edx + 0x74cc], -1")), (0x579bda, ("cmp", "dword ptr [ebp - 0xfc], 0x32")),
    (0x579bfa, ("cmp", "edx, 0x32")), (0x579c0c, ("cmp", "dword ptr [ecx + 0x74cc], 0x1f")),
    (0x579c22, ("mov", "dword ptr [ebp - 0x100], 0x126")), (0x579c38, ("call", "dword ptr [edx + 0x994]")),
    # GetABabyVocalization takes the wanted concept without variation and puts
    # the token at +0x7598. The 20 percent upset draw sets the byte at +0x8d.
    (0x579c53, ("push", "0")), (0x579c55, ("push", "0")), (0x579c57, ("push", "-1")),
    (0x579c5c, ("mov", "eax, dword ptr [edx + 0x74cc]")), (0x579c66, ("add", "ecx, 0x7598")),
    (0x579c75, ("call", "dword ptr [eax + 0x5a0]")), (0x579c98, ("cmp", "edx, 0x14")),
    (0x579ca1, ("mov", "byte ptr [ecx + 0x8d], al")),
    (0x579cc8, ("call", "0x453870")), (0x579cf8, ("cmp", "edx, 0x4b")), (0x579d12, ("call", "0x4f9165")),
    (0x579f16, ("cmp", "dword ptr [ebp - 0x11c], 0x3c")), (0x579fd5, ("call", "dword ptr [eax + 0x814]")),
    # PickFrom2(1, 4) or PickFrom3(1, 4, 3 - upset) sets the tone. Both
    # step 4 and the search below request a copy of this token with drama 1.
    (0x57a010, ("push", "4")), (0x57a012, ("push", "1")), (0x57a014, ("call", "0x4f8f5f")),
    (0x57a01f, ("mov", "dword ptr [ecx + 0x75b8], eax")), (0x57a02c, ("mov", "al, byte ptr [edx + 0x8d]")),
    (0x57a036, ("add", "eax, 3")), (0x57a03a, ("push", "4")), (0x57a03c, ("push", "1")),
    (0x57a03e, ("call", "0x4f8f9a")), (0x57a049, ("mov", "dword ptr [ecx + 0x75b8], eax")),
    (0x57a04f, ("push", "1")), (0x57a054, ("add", "edx, 0x7598")),
    (0x57a063, ("call", "dword ptr [edx + 0x5a8]")), (0x57a071, ("call", "dword ptr [edx + 0xf4]")),
    (0x57a07f, ("cmp", "dword ptr [eax + 0x54], 2")), (0x57a098, ("cmp", "edx, 0x32")),
    # The wrong offer gets 347. Steps 8 and 10 repeat through the seventh action. A walk
    # projects two offsets, clamps the point and times out after five whole seconds.
    (0x57a1a7, ("call", "dword ptr [edx + 0x60c]")), (0x57a1b9, ("mov", "dword ptr [eax + 0xd4], 0x15b")),
    (0x57a1ea, ("cmp", "edx, 0x14")), (0x57a215, ("mov", "dword ptr [eax + 0xd4], 0x126")),
    (0x57a234, ("cmp", "edx, 0x1e")), (0x57a2b1, ("cmp", "dword ptr [eax + 0x54], 6")),
    (0x57a2ca, ("cmp", "edx, 0x5a")), (0x57a30e, ("cmp", "edx, 0x32")),
    (0x57a35e, ("push", "0x12c")), (0x57a363, ("push", "0xfffffed4")), (0x57a368, ("call", "0x4f9165")),
    (0x57a37d, ("call", "0x4f9165")), (0x57a3cd, ("call", "dword ptr [edx + 0x4c8]")),
    (0x57a3e9, ("add", "ecx, 0x64")), (0x57a437, ("sub", "eax, 0x64")), (0x57a4a6, ("add", "eax, 0x32")),
    (0x57a4f3, ("sub", "ecx, 0x96")), (0x57a548, ("call", "dword ptr [edx + 0x7e8]")),
    (0x57a556, ("cmp", "dword ptr [eax + 0x40], 5")), (0x57a5b6, ("push", "5")),
    (0x57a5c1, ("call", "0x453870")), (0x57a5da, ("call", "dword ptr [edx + 0x58]")),
    # Skip the player. Every tenth shell frame after the initial request, GetAllToys and
    # GetWordConceptIndex supply candidates. Only a closer match replaces the first.
    (0x57a610, ("cmp", "dword ptr [ecx + 0x74cc], -1")), (0x57a638, ("cmp", "dword ptr [ecx + 0x38], 8")),
    (0x57a645, ("cmp", "dword ptr [edx + 0x74cc], 0x1f")), (0x57a64c, ("je", "0x57a86c")),
    (0x57a652, ("mov", "eax, dword ptr [0x7c4858]")), (0x57a657, ("mov", "eax, dword ptr [eax + 0x67c]")),
    (0x57a65e, ("mov", "ecx, 0xa")), (0x57a663, ("idiv", "ecx")), (0x57a665, ("test", "edx, edx")),
    (0x57a67f, ("call", "dword ptr [edx + 0x9e8]")),
    (0x594bcc, ("call", "dword ptr [edx + 0x488]")), (0x594c56, ("call", "dword ptr [edx + 0x240]")),
    (0x594e12, ("call", "0x492cb0")), (0x594e20, ("cmp", "edx, dword ptr [ebp - 0x3c]")),
    (0x594e23, ("jge", "0x594e31")),
    # The closest match skips the redraw when IsSpriteInContainer1 returns false.
    # Play and pickup use the same slot, which exempts a character's possessions.
    (0x594e58, ("call", "dword ptr [edx + 0x460]")), (0x594e65, ("je", "0x594eb6")),
    (0x594ea0, ("call", "dword ptr [edx + 0x460]")), (0x54af1c, ("call", "dword ptr [eax + 0x460]")),
    (0x56fb4f, ("call", "dword ptr [edx + 0x460]")), (0x56fb5c, ("je", "0x56fb77")),
    (0x57a77a, ("push", "5")), (0x57a785, ("call", "0x453870")),
    (0x57a7ed, ("call", "dword ptr [edx + 0x54]")),
    # Missing food and the voice and look waits.
    (0x57a7f8, ("cmp", "dword ptr [eax + 0x74cc], 0x6b")), (0x57a804, ("cmp", "dword ptr [ecx + 0x74cc], 0x74")),
    (0x57a824, ("cmp", "dword ptr [ebp - 0x40], 0xa")), (0x57a82a, ("cmp", "dword ptr [ebp - 0x40], 0x1e")),
    (0x57a843, ("cmp", "edx, 0xa")), (0x57a866, ("call", "dword ptr [edx + 0x878]")),
    (0x57a88c, ("cmp", "edx, 5")), (0x57a8b2, ("cmp", "edx, 0x42")),
    (0x57a8e3, ("call", "0x4f8f5f")), (0x57a8ee, ("mov", "dword ptr [edx + 0x75b8], eax")),
    (0x57a8fb, ("mov", "cl, byte ptr [eax + 0x8d]")), (0x57a905, ("add", "ecx, 3")),
    (0x57a90d, ("call", "0x4f8f9a")), (0x57a918, ("mov", "dword ptr [edx + 0x75b8], eax")),
    (0x57a91e, ("push", "1")), (0x57a923, ("add", "eax, 0x7598")),
    (0x57a931, ("call", "dword ptr [edx + 0x5a8]")),
    (0x57a961, ("mov", "dword ptr [ecx + 0x78], 0x1c")), (0x57a974, ("cmp", "ecx, 2")),
    (0x57a990, ("cmp", "edx, 5")), (0x57a9b6, ("cmp", "edx, 0x19")),
    # Goal 39 clears the queue and posts event 21 before it adds goal 22 for a noisy
    # instrument or goal 23 otherwise at priority 98.
    (0x5511ea, ("call", "dword ptr [eax + 0x34]")), (0x5511f0, ("mov", "dword ptr [ecx + 0x38], 0x64")),
    (0x551203, ("mov", "ecx, dword ptr [0x7c8c10]")), (0x551211, ("push", "0x15")),
    (0x55121b, ("call", "dword ptr [edx + 0x410]")), (0x551239, ("push", "0x22")),
    (0x551249, ("call", "dword ptr [edx + 0x238]")), (0x5512a9, ("push", "0x62")),
    (0x5512ab, ("push", "0x16")), (0x55140f, ("push", "0x62")), (0x551411, ("push", "0x17")),
    (0x55163d, ("mov", "dword ptr [eax + 0x34], 5")),
)


if __name__ == "__main__":
    unittest.main()
