"""Compare the documented Babyz script queue, landing, planner hand-off and goal draw rules with an installed Babyz.exe.

Run with `BABYZ_GAME_DIR` set: `python -m unittest tests.babyz.check_installed_action_scheduler`.
Each case decodes the instructions at addresses named in `docs/babyz/autonomous-play.md` and
`docs/babyz/poses-and-saves.md`, so a different build fails instead of passing silently.
"""
import os
from pathlib import Path
import struct
import unittest

from server.petz.assets import PeFile
from server.petz.scp import Expression, ScpFile, command_table

GAME_DIR = os.environ.get("BABYZ_GAME_DIR")
IMAGE_BASE = 0x400000
BABY_VTABLE = 0x6ce744
GOAL_MANAGER_VTABLE = 0x6c9b30
NEW_STATE = "0x5885da"
GOAL_VTABLES = 0x6cde5c
# The filters of the 41 registered goals in registry order, as the goal table of babyz/autonomous-play.md lists them.
GOAL_FILTERS = (0x542d00, 0x543297, 0x543337, 0x54374f, 0x5437ef, 0x543dee, 0x544412, 0x5444bc, 0x545a3c, 0x54603a,
                0x5460c6, 0x54615e, 0x5461f4, 0x546294, 0x546b43, 0x547017, 0x5470b7, 0x547292, 0x547830, 0x5478b9,
                0x547c52, 0x54818b, 0x549254, 0x549e65, 0x54bafc, 0x54c02f, 0x54c0bb, 0x54c61d, 0x54cafc, 0x54cbad,
                0x54cc43, 0x54cd0d, 0x54cdad, 0x54d7ab, 0x54d85f, 0x54e373, 0x54f01d, 0x54f499, 0x550168, 0x55092f,
                0x55169d)
ZERO_FILTERS = (1, 2, 3, 6, 8, 9, 10, 11, 12, 15, 16, 18, 19, 25, 26, 28, 29, 30, 31, 33, 36, 40)


@unittest.skipUnless(GAME_DIR, "Set BABYZ_GAME_DIR to the Babyz installation to compare these rules with Babyz.exe.")
class InstalledActionSchedulerTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        import capstone
        cls.exe = PeFile(Path(GAME_DIR) / "Babyz.exe")
        cls.decoder = capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_32)
        module = PeFile(Path(GAME_DIR) / "Resource/BabyzRez.dll")
        specs = command_table(cls.exe.data)
        cls.scp = ScpFile(module.get("SCP", "BABY"), specs)
        cls.children = {name: ScpFile(module.get("SCP", name), specs) for name in ("CU", "SH", "CR")}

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

    def test_virtual_slots_resolve_to_the_named_routines(self):
        # PopScript, ResumeAfterHeld, DoWeNeedToAutoDrop, PlayScript3 and PushScript of BabySprite.
        for offset, target in ((0x578, 0x588a4d), (0x66c, 0x53dfd9), (0x680, 0x53efe8), (0x814, 0x52cdf1),
                               (0x8e8, 0x58baf8)):
            self.assertEqual(self.slot(BABY_VTABLE, offset), target, hex(offset))
        # AddGoal, UpdateGoals, DeleteGoal, SetGoalProcessing and SetPlanStepStatus of GoalManager.
        for offset, target in ((0x10, 0x5ab607), (0x14, 0x5ab1f2), (0x24, 0x5ac299), (0x2c, 0x5acb05),
                               (0x5c, 0x5ac2fb)):
            self.assertEqual(self.slot(GOAL_MANAGER_VTABLE, offset), target, hex(offset))

    def test_queue_appends_and_reports_completion_when_empty(self):
        # The end of the queue is compared with the read position; an empty queue sets bit 0.
        self.assertEqual(self.at(0x4e39b5, 0x4e39bd, 0x4e39c3, 0x4e39e1, 0x4e39ea),
                         [("mov", "edx, dword ptr [eax + 0x90]"), ("cmp", "edx, dword ptr [ecx + 0x98]"),
                          ("setle", "al"), ("mov", "dword ptr [ecx + 0x36c0], eax"), ("or", "ecx, 1")])
        # BabySprite::PopScript arms its once-per-update guard only while the queue still has work.
        self.assertEqual(self.at(0x588b17, 0x588b2e), [("and", "ecx, 1"), ("mov", "dword ptr [edx + 0x46c4], ecx")])

    def test_variant_uses_the_script_random_table(self):
        self.assertEqual(self.at(0x4d0de6, 0x4d0def, 0x4d0df5),
                         [("cmp", "dword ptr [ebp - 0x10], 0x96"), ("call", "dword ptr [0x6c842c]"), ("sar", "eax, 2")])
        self.assertEqual(self.at(0x4d2130, 0x4d213f),
                         [("cmp", "dword ptr [eax + 0x3458], 0x96"), ("mov", "dword ptr [ecx + 0x3458], 0")])
        self.assertEqual(self.at(0x4d8cbe, 0x4d8cc7, 0x4d8d23),
                         [("cmp", "dword ptr [ebp + 0xc], -1"), ("call", "0x4d2126"), ("idiv", "dword ptr [ecx + 4]")])

    def test_transitions_use_the_first_flagged_action_for_each_state_pair(self):
        self.assertEqual(self.at(0x4d3fd8, 0x4d3fdb, 0x4d4048, 0x4d415a, 0x4d4164),
                         [("cmp", "eax, dword ptr [ebp - 0x24]"), ("je", "0x4d427c"), ("movsx", "eax, word ptr [edx + 0x14]"),
                          ("cmp", "dword ptr [ebp - 0x5c], 0"), ("push", "0x787620")])
        self.assertEqual(self.at(0x4d81c3, 0x4d81d5, 0x4d81ea, 0x4d8211, 0x4d8239, 0x4d827e),
                         [("cmp", "ecx, dword ptr [eax + 0x36c0]"), ("mov", "al, byte ptr [edx + 0x36ad]"),
                          ("cmp", "edx, dword ptr [ecx + 0x36b6]"), ("cmp", "ecx, dword ptr [eax + 0x36b2]"),
                          ("mov", "dword ptr [edx + 0x36c0], ecx"), ("call", "0x4d6a86")])
        table = {}
        for action in sorted(self.scp.actions.values(), key=lambda action: action.id):
            if action.start_state != action.end_state and action.metadata[2]:
                table.setdefault((action.start_state, action.end_state), action.id)
        self.assertEqual({pair: table.get(pair) for pair in ((3, 24), (3, 2), (3, 4), (3, 6), (6, 3))},
                         {(3, 24): 286, (3, 2): 357, (3, 4): 8, (3, 6): None, (6, 3): 20})

    def test_held_state_entry_turns_goal_processing_off(self):
        self.assertEqual(self.at(0x539ccb, 0x539cd9, 0x539ce1),
                         [("push", "0"), ("mov", "eax, dword ptr [edx + 0x45fc]"), ("call", "dword ptr [edx + 0x2c]")])

    def test_auto_drop_appends_the_fall_action_without_resetting_the_queue(self):
        self.assertEqual(self.at(0x53bf44, 0x53bf51), [("call", "dword ptr [edx + 0x680]"), ("je", "0x53bf92")])
        # Action 19, or 638 when the held sleep level is 100, is pushed after what is queued.
        self.assertEqual(self.at(0x53bf63, 0x53bf69, 0x53bf8a, 0x53bf90),
                         [("and", "ecx, 0xfffffd95"), ("add", "ecx, 0x27e"), ("call", "dword ptr [eax + 0x8e8]"),
                          ("jmp", "0x53bfdc")])
        # Without an auto drop the queue is reset and the next transition suppressed.
        self.assertEqual(self.at(0x53bf92, 0x53bf94, 0x53bf9e, 0x53bfac),
                         [("push", "5"), ("push", "2"), ("call", "dword ptr [edx + 0x98]"), ("call", "dword ptr [edx + 0xd4]")])

    def test_completed_landing_enters_gimme_space_or_resumes_a_sleeping_baby(self):
        self.assertEqual(self.at(0x53caf6, 0x53cb00, 0x53cb07),
                         [("and", "ecx, 1"), ("cmp", "dword ptr [edx + 0x7470], 0"), ("jl", "0x53cb43")])
        # During a descent an empty queue gets the fall action again and pops it in the same update.
        self.assertEqual(self.at(0x53cb1b, 0x53cb2d), [("call", "dword ptr [eax + 0x8e8]"), ("call", "dword ptr [eax + 0x578]")])
        self.assertEqual(self.at(0x53cb46, 0x53cb50, 0x53cb59, 0x53cb63, 0x53cb6b, 0x53cb70),
                         [("mov", "byte ptr [ecx + 0x4404], 1"), ("cmp", "dword ptr [edx + 0x4730], 0x64"), ("push", "1"),
                          ("call", "dword ptr [edx + 0x66c]"), ("push", "0x13"), ("call", NEW_STATE)])

    def test_gimme_space_resumes_the_planner_once(self):
        self.assertEqual(self.at(0x53cd29, 0x53cdbd, 0x53d03b, 0x53d0a7, 0x53d0be),
                         [("mov", "al, byte ptr [edx + 0x20]"), ("mov", "byte ptr [eax + 0x7568], 0"),
                          ("call", "dword ptr [edx + 0x514]"), ("call", "dword ptr [edx + 0x578]"), ("and", "eax, 1")])
        self.assertEqual(self.at(0x53d1c5, 0x53d1d2, 0x53d1e5),
                         [("mov", "cl, byte ptr [eax + 0x7568]"), ("mov", "byte ptr [edx + 0x7568], 1"),
                          ("call", "dword ptr [edx + 0x66c]")])
        self.assertEqual(self.at(0x53dff7, 0x53dffe, 0x53e014, 0x53e019, 0x53e02f),
                         [("mov", "al, byte ptr [edx + 0x20]"), ("push", "1"), ("call", "dword ptr [edx + 0x2c]"),
                          ("push", "3"), ("call", "dword ptr [edx + 0x5c]")])

    def test_completed_landing_clears_even_a_close_character_before_resuming(self):
        # The proximity scan can set the smart pointer at +0x47bc. Empty queue bit 0
        # detaches it and clears the pointer's sprite (+0xc) before the resume gate.
        self.assertEqual(self.slot(BABY_VTABLE, 0x664), 0x53d930)
        self.assertEqual(self.at(0x53ced9, 0x53cefb, 0x53d0be, 0x53d0c3, 0x53d0d6, 0x53d0f4, 0x53d101),
                         [("call", "dword ptr [eax + 0x664]"), ("add", "ecx, 0x47bc"), ("and", "eax, 1"),
                          ("je", "0x53d198"), ("mov", "edx, dword ptr [ecx + 0x47c8]"),
                          ("mov", "dword ptr [ebp - 0x94], 0"), ("add", "ecx, 0x47bc")])
        self.assertEqual(self.at(0x53d14c, 0x53d152, 0x53d1a5, 0x53d1b3, 0x53d1be),
                         [("mov", "edx, dword ptr [ebp - 0x94]"), ("mov", "dword ptr [ecx + 0xc], edx"),
                          ("mov", "ecx, dword ptr [eax + 0x47c8]"), ("sete", "dl"), ("je", "0x53d1eb")])

    def test_resumed_processing_deletes_goals_marked_when_they_started(self):
        self.assertEqual(self.at(0x5acb47, 0x5acb52, 0x5acb54, 0x5acb5e, 0x5acb69),
                         [("mov", "dl, byte ptr [eax + ecx + 0x15c]"), ("push", "1"), ("push", "0"),
                          ("call", "dword ptr [edx + 0x24]"), ("call", "dword ptr [edx + 0x14]")])
        self.assertEqual(self.at(0x5acb7c, 0x5acb85, 0x5acb8f),
                         [("cmp", "dword ptr [edx + eax + 4], -1"), ("push", "2"), ("call", "dword ptr [edx + 0x5c]")])
        # BabyGoalEmotional (plan 10) and BabyGoalIdle (plan 21 with action 10) mark themselves at the start.
        self.assertEqual(self.at(0x545ac3, 0x545aeb), [("mov", "byte ptr [eax + 0x15c], 1"), ("mov", "dword ptr [ecx + 0x44], 0xa")])
        self.assertEqual(self.at(0x546fa5, 0x546faf, 0x546fb9),
                         [("mov", "byte ptr [edx + 0x15c], 1"), ("mov", "dword ptr [eax + 0x44], 0x15"),
                          ("mov", "dword ptr [ecx + 0x68], 0xa")])

    def test_new_goal_is_drawn_by_filter_weight(self):
        self.assertEqual(self.at(0x4540aa, 0x4540c6, 0x45418c, 0x4541a8),
                         [("push", "2"), ("call", "dword ptr [eax + 0x3c]"), ("push", "3"), ("call", "dword ptr [eax + 0x3c]")])
        self.assertEqual(self.at(0x5ad716, 0x5ad741),
                         [("mov", "dword ptr [ebp - 0x60], 0x32"), ("fmul", "qword ptr [ebp - 0x5c]")])
        self.assertEqual(struct.unpack("<2d", self.read(0x6caee8, 8) + self.read(0x6caef8, 8)), (1.0, 50.0))
        self.assertEqual(self.at(0x5adb98, 0x5adb9a), [("push", "0"), ("call", "0x4f9165")])
        self.assertEqual(self.at(0x546edb, 0x546ee1), [("mov", "dword ptr [ecx], 0x4b"), ("mov", "dword ptr [ebp - 0x14], 0x32")])

    def test_filter_goal_reorders_ordinary_goals_but_defers_an_unheld_investigation(self):
        # AddGoal checks for the same goal ID and primary sprite before and after calling
        # BabySprite::FilterGoal with the address of the local priority and both sprites.
        self.assertEqual(self.slot(BABY_VTABLE, 0x3e4), 0x5606ba)
        self.assertEqual(self.at(0x5ab6c2, 0x5ab6ca, 0x5ab6eb, 0x5ab717, 0x5ab71a, 0x5ab71c),
                         [("cmp", "eax, dword ptr [edx + 4]"), ("mov", "edx, dword ptr [ecx + 0x14]"),
                          ("cmp", "eax, dword ptr [ebp - 0x304]"), ("cmp", "ecx, dword ptr [eax + 0x38]"),
                          ("jl", "0x5ab721"), ("jmp", "0x5ac289")])
        self.assertEqual(self.at(0x5ab72c, 0x5ab732, 0x5ab73e, 0x5ab755, 0x5ab75c, 0x5ab774),
                         [("mov", "dword ptr [ebp - 0x18], eax"), ("mov", "edx, dword ptr [ecx + 0x24]"),
                          ("mov", "ecx, dword ptr [eax + 0x14]"), ("lea", "ecx, [ebp - 0x18]"),
                          ("mov", "eax, dword ptr [edx + 4]"), ("call", "dword ptr [edx + 0x3e4]")])
        self.assertEqual(self.at(0x5ab7af, 0x5ab7b7, 0x5ab7d8, 0x5ab801, 0x5ab804, 0x5ab81f, 0x5aba8e, 0x5aba91),
                         [("cmp", "eax, dword ptr [edx + 4]"), ("mov", "edx, dword ptr [ecx + 0x14]"),
                          ("cmp", "eax, dword ptr [ebp - 0x310]"), ("cmp", "edx, dword ptr [ebp - 0x18]"),
                          ("jl", "0x5ab80b"), ("call", "dword ptr [edx + 0x24]"),
                          ("mov", "ecx, dword ptr [ebp - 0x18]"), ("mov", "dword ptr [edx + eax + 0x38], ecx")])
        # Only a new priority 75 enters the filter. Its first scan counts a repeat with
        # both sprites matching at a lower priority. Its second scans for equal priorities.
        self.assertEqual(self.at(0x5606d8, 0x5606dc, 0x560735, 0x560764, 0x56078d, 0x5607a7, 0x5607c3, 0x5607d2),
                         [("cmp", "dword ptr [ebp - 0x14], 0x4b"), ("jne", "0x56092d"),
                          ("cmp", "eax, dword ptr [ebp + 0x10]"), ("cmp", "eax, dword ptr [ebp + 0x14]"),
                          ("cmp", "eax, dword ptr [ebp - 4]"), ("cmp", "dword ptr [ecx + eax + 0x38], 0x4b"),
                          ("lea", "eax, [edx + ecx + 0x160]"), ("add", "edx, 1")])
        self.assertEqual(self.at(0x5607eb, 0x5607f9, 0x560814, 0x560833, 0x560837, 0x56083a),
                         [("mov", "eax, dword ptr [0x7c71a0]"), ("call", "dword ptr [edx + 0x448]"),
                          ("cmp", "dword ptr [ebp - 8], 0xa"), ("mov", "edx, dword ptr [ecx + eax + 0x38]"),
                          ("cmp", "edx, dword ptr [ebp - 0x14]"), ("jne", "0x560928")])
        # An investigation (16) waits at 50 unless it concerns the cursor's toy or the
        # empty sprite and cursor pair while the queued goal concerns a different toy.
        self.assertEqual(self.at(0x56084b, 0x56084f, 0x560858, 0x56085b, 0x560860, 0x56086b, 0x56088e, 0x56089c),
                         [("cmp", "dword ptr [ebp - 4], 0x10"), ("sete", "cl"),
                          ("cmp", "edx, dword ptr [ebp + 0x10]"), ("je", "0x5608ab"),
                          ("cmp", "eax, dword ptr [0x7c8c10]"), ("cmp", "ecx, dword ptr [0x7c71a0]"),
                          ("cmp", "eax, dword ptr [ebp - 0x1c]"), ("jne", "0x5608ab")])
        # Otherwise the existing 75 drops to 60, and every later 60 drops to 50.
        self.assertEqual(self.at(0x5608a9, 0x5608c0, 0x5608cb, 0x5608f7, 0x560913, 0x56091f, 0x560922),
                         [("jne", "0x56091f"), ("mov", "dword ptr [eax + edx + 0x38], 0x3c"),
                          ("add", "ecx, 1"), ("cmp", "dword ptr [eax + edx + 0x38], 0x3c"),
                          ("mov", "dword ptr [ecx + eax + 0x38], 0x32"), ("mov", "edx, dword ptr [ebp + 0xc]"),
                          ("mov", "dword ptr [edx], 0x32")])

    def test_planner_slots_resolve_to_the_named_routines(self):
        # SearchAndAddGoal, SearchGoals, NewAddGoalFromToDoList, NewResetToDoList, UpdatePlan and SetupGoToStep.
        for offset, target in ((0x3c, 0x5ad095), (0x40, 0x5ad3a8), (0x48, 0x5adb12), (0x4c, 0x41e420), (0x50, 0x5adee4),
                               (0x68, 0x5ae165)):
            self.assertEqual(self.slot(GOAL_MANAGER_VTABLE, offset), target, hex(offset))
        # GenerateNewGoal, DispatchGoals, DispatchPlans, AreWeAsleep, GetSpriteRotation1, GetAllToys, InitDevelopment,
        # GetDevelopmentStageForSkill, LookAroundAtToys1, SetCryingStage, GetNearestActionForCorePose, FindPlayToy,
        # FindBlockToy, SetWhatICurrentlyWant, AmIOKToDoStuff, GetBabyBiorhythm2, GetDiaperStatus and percentChance.
        for offset, target in ((0x3d8, 0x453c16), (0x3f8, 0x555551), (0x3fc, 0x57de11), (0x418, 0x58e202),
                               (0x47c, 0x5d6aa5), (0x488, 0x5d7043), (0x620, 0x449ff8), (0x624, 0x44a03c),
                               (0x7f0, 0x52c448), (0x878, 0x52ec68), (0x994, 0x5942ad), (0x9f0, 0x5952d4),
                               (0x9f4, 0x5955c3), (0x608, 0x52fbd0), (0x8c8, 0x560933), (0x84c, 0x52dc30),
                               (0x160, 0x42d720), (0x394, 0x4113d0)):
            self.assertEqual(self.slot(BABY_VTABLE, offset), target, hex(offset))

    def goal_constructors(self):
        calls = [ins.op_str for ins in self.decoder.disasm(self.read(0x5a516a, 3347), 0x5a516a) if ins.mnemonic == "call"]
        constructors = [int(calls[i - 1], 16) for i, target in enumerate(calls) if target == "0x5a481a"]
        self.assertEqual(len(constructors), len(GOAL_FILTERS))
        return constructors

    def test_default_goals_register_in_order_with_their_ids_vtables_and_filters(self):
        constructors = self.goal_constructors()
        for index, constructor in enumerate(constructors):
            code = [(ins.mnemonic, ins.op_str) for ins in self.decoder.disasm(self.read(constructor, 0x60), constructor)]
            vtable = GOAL_VTABLES + 0x14 * index
            self.assertIn(("push", hex(20001 + index)), code, index)
            self.assertIn(("mov", f"dword ptr [ecx], {hex(vtable)}"), code, index)
            self.assertEqual(self.slot(vtable, 0xc), GOAL_FILTERS[index], index)
        for index in ZERO_FILTERS:
            start = GOAL_FILTERS[index]
            self.assertEqual(self.at(start + 7, start + 0xc), [("xor", "eax, eax"), ("ret", "0x24")], index)

    def test_pause_flags_of_registered_goals(self):
        # MaybeAddPauseGoal reads the registered Goal, separate from the running GoalToken.
        # The base permits a pause after the goal (+0x18). Only these constructors opt out.
        def flags(address):
            fields = {}
            for ins in self.decoder.disasm(self.read(address, 0x120), address):
                if ins.mnemonic == "ret":
                    break
                if ins.mnemonic == "mov" and ins.op_str.startswith("byte ptr ["):
                    target, value = ins.op_str.split(", ")
                    for offset in (0x15, 0x17, 0x18, 0x19):
                        if target.endswith(f" + {offset:#x}]"):
                            fields[offset] = value
            return fields

        self.assertEqual(flags(0x5aa69f), {0x15: "0", 0x17: "0", 0x18: "1", 0x19: "0"})
        skip = (0, 6, 8, 9, 14, 17, 18, 19, 20, 24, 25, 29, 35, 36, 39)
        for index, constructor in enumerate(self.goal_constructors()):
            expected = {0x18: "0"} if index in skip else {}
            if index in (6, 21, 22, 23):
                expected[0x17] = "1"
            self.assertEqual(flags(constructor), expected, index)

    def test_maybe_add_pause_goal_with_a_held_toy(self):
        # The held path precedes the empty-queue test. Without a control sprite, detach immediately.
        self.assertEqual(self.at(0x5555e6, 0x5555f2, 0x5555f9, 0x5555fb, 0x555600, 0x555610, 0x555618),
                         [("mov", "ecx, dword ptr [eax + 0x39fc]"), ("cmp", "dword ptr [ebp - 0x5dc], 0"),
                          ("jne", "0x55561d"), ("push", "0x29a"), ("push", "-1"),
                          ("call", "dword ptr [eax + 0x4a8]"), ("jmp", "0x5561e6")])
        # A goal with byte +0x17 keeps its target only when that target is the toy the baby holds.
        self.assertEqual(self.at(0x555637, 0x555640, 0x555644, 0x55569e, 0x5556b5),
                         [("call", "dword ptr [edx + 0xc]"), ("cmp", "dword ptr [eax + 4], -1"), ("je", "0x555711"),
                          ("mov", "al, byte ptr [edx + 0x17]"), ("je", "0x555711")])
        self.assertEqual(self.at(0x5556d9, 0x5556f7, 0x5556fd, 0x555703, 0x555705, 0x555711),
                         [("mov", "ecx, dword ptr [eax + 0x14]"), ("call", "dword ptr [edx + 0x448]"),
                          ("cmp", "eax, dword ptr [ebp - 0x5f0]"), ("jne", "0x555711"),
                          ("mov", "dword ptr [ebp - 0x660], 1"), ("mov", "dword ptr [ebp - 0x660], 0")])
        # Priority 100, a matching target, DropSprite and ThrowSpriteAtSprite skip the draw.
        self.assertEqual(self.at(0x555727, 0x55572b, 0x55573c, 0x555745, 0x555749, 0x555752, 0x555756),
                         [("cmp", "dword ptr [ecx + 0x38], 0x64"), ("jge", "0x5559b4"), ("jne", "0x5559b4"),
                          ("cmp", "dword ptr [eax + 4], 6"), ("je", "0x5559b4"),
                          ("cmp", "dword ptr [ecx + 4], 0x25"), ("je", "0x5559b4")])
        # Below 25% add the drop. Otherwise pass the held toy to the throw. Both have priority 99.
        self.assertEqual(self.at(0x55575c, 0x55576c, 0x555779, 0x5557d2, 0x5557d4, 0x555822),
                         [("push", "0x19"), ("call", "dword ptr [eax + 0x394]"), ("je", "0x55588d"),
                          ("push", "0x63"), ("push", "6"), ("call", "dword ptr [eax + 0x10]")])
        self.assertEqual(self.at(0x5558d7, 0x5558f4, 0x5558f6, 0x555944),
                         [("call", "dword ptr [edx + 0x448]"), ("push", "0x63"), ("push", "0x25"),
                          ("call", "dword ptr [eax + 0x10]")])

    def test_maybe_add_pause_goal_with_empty_hands(self):
        # GetActiveGoal must find a successor. Check its +0x19 and the previous goal's +0x18.
        self.assertEqual(self.slot(BABY_VTABLE, 0x3dc), 0x555599)
        self.assertEqual(self.at(0x5555d2, 0x5555da, 0x555a3f, 0x555a47, 0x555a6d, 0x555a84, 0x555a97, 0x555aae),
                         [("call", "dword ptr [edx + 0x448]"), ("je", "0x5559bb"),
                          ("call", "dword ptr [eax + 0x928]"), ("je", "0x5561e4"),
                          ("mov", "cl, byte ptr [eax + 0x19]"), ("jne", "0x5561e4"),
                          ("mov", "cl, byte ptr [eax + 0x18]"), ("je", "0x5561e4")])
        # Skip a matching non-null target, the cursor and anything held by the cursor.
        self.assertEqual(self.at(0x555ab4, 0x555ab8, 0x555abd, 0x555ac0, 0x555ad8, 0x555ae5),
                         [("cmp", "dword ptr [ebp + 0xc], 0"), ("je", "0x555ac6"),
                          ("cmp", "eax, dword ptr [ebp - 0x10]"), ("je", "0x5561e4"),
                          ("call", "dword ptr [eax + 0x438]"), ("jne", "0x5561e4")])
        self.assertEqual(self.slot(BABY_VTABLE, 0x438), 0x5d60c9)
        self.assertEqual(self.at(0x5d60e0, 0x5d60e6, 0x5d60ec, 0x5d60f1),
                         [("call", "dword ptr [edx + 0x28c]"), ("cmp", "eax, dword ptr [0x7c71a0]"),
                          ("je", "0x5d60f9"), ("cmp", "eax, dword ptr [0x7c71a0]")])
        # Either cursor reference or a distance below twice field 0x46b0 activates the extra 90% veto.
        self.assertEqual(self.at(0x555b22, 0x555b27, 0x555b38, 0x555b3d, 0x555b42, 0x555b53),
                         [("mov", "eax, dword ptr [edx + 0x14]"), ("cmp", "eax, dword ptr [0x7c71a0]"),
                          ("jne", "0x555b91"), ("mov", "eax, dword ptr [edx + 0x24]"),
                          ("cmp", "eax, dword ptr [0x7c71a0]"), ("jne", "0x555b91")])
        self.assertEqual(self.at(0x555b0b, 0x555b59, 0x555b6d, 0x555b79, 0x555b7f, 0x555b81, 0x555b83),
                         [("mov", "eax, dword ptr [0x7c8574]"), ("je", "0x555b85"),
                          ("call", "dword ptr [edx + 0x41c]"), ("mov", "edx, dword ptr [ecx + 0x46b0]"),
                          ("shl", "edx, 1"), ("cmp", "eax, edx"), ("jl", "0x555b91")])
        self.assertEqual(self.at(0x555ba7, 0x555bab, 0x555c10, 0x555c26, 0x555c37, 0x555c39, 0x555c49, 0x555c56),
                         [("cmp", "dword ptr [ecx + 0x38], 0x62"), ("jge", "0x5561e4"),
                          ("mov", "dl, byte ptr [ecx + 0x15]"), ("jne", "0x5561e4"),
                          ("je", "0x555c5c"), ("push", "0x5a"),
                          ("call", "dword ptr [eax + 0x394]"), ("jne", "0x5561e4")])
        # A 20% draw adds LookAroundAtToys at 75. The other branch adds Pause at 99.
        self.assertEqual(self.at(0x555c5c, 0x555c6c, 0x555c79),
                         [("push", "0x14"), ("call", "dword ptr [edx + 0x394]"), ("je", "0x555e47")])
        for start, priority, goal in ((0x555cd1, 75, 17), (0x555e99, 99, 19)):
            self.assertEqual(self.at(start, start + 2, start + 0x11, start + 0x50),
                             [("push", hex(priority)), ("push", hex(goal)), ("call", "0x5a9f57"),
                              ("call", "dword ptr [eax + 0x10]")])

    def test_pause_plays_a_metascript_and_can_repeat_once_at_low_energy(self):
        # BabyGoalPause::Execute keeps the current action and selects plan 21. Only a baby
        # with diaper status 1 makes the 90% draw for action 695. The other path plays action 48.
        self.assertEqual(self.slot(GOAL_VTABLES + 19 * 0x14, 4), 0x5478c8)
        self.assertEqual(self.at(0x54792e, 0x547935, 0x547937, 0x547941, 0x54794a, 0x547959, 0x54795f, 0x547962),
                         [("mov", "byte ptr [eax + 0x15c], 1"), ("push", "5"), ("push", "0"),
                          ("call", "dword ptr [edx + 0x98]"), ("mov", "dword ptr [eax + 0x44], 0x15"),
                          ("call", "dword ptr [edx + 0x160]"), ("cmp", "eax, 1"), ("jne", "0x547b4e")])
        self.assertEqual(self.at(0x54797b, 0x54797e, 0x547988, 0x547991, 0x547b51, 0x547b5b, 0x547b65),
                         [("cmp", "edx, 0x5a"), ("setl", "al"), ("je", "0x547b4e"),
                          ("mov", "dword ptr [ecx + 0x68], 0x2b7"), ("mov", "dword ptr [eax + 0x68], 0x30"),
                          ("mov", "dword ptr [ecx + 0x6c], 1"), ("mov", "dword ptr [edx + 0x70], 0")])
        # Plan +0x30 selects the starting step and +0x2c skips the idle goal's look change.
        self.assertEqual(self.at(0x56f47f, 0x56f4cf, 0x56f4d3, 0x56f502, 0x56f50e),
                         [("cmp", "dword ptr [edx + 0x30], 1"), ("cmp", "dword ptr [ecx + 0x2c], 0"),
                          ("jne", "0x56f4e5"), ("mov", "edx, dword ptr [ecx + 0x28]"),
                          ("call", "dword ptr [edx + 0x814]")])
        # Success may start again at energy below 25 and a draw below 75. Failure ends the goal.
        self.assertEqual(self.at(0x547b71, 0x547b7f, 0x547b8b, 0x547b92, 0x547b94, 0x547b98,
                                 0x547bad, 0x547bb0, 0x547bba),
                         [("push", "0"), ("call", "dword ptr [edx + 0x84c]"),
                          ("cmp", "dword ptr [eax + 0x158], 0"), ("jne", "0x547bf4"),
                          ("cmp", "dword ptr [ebp - 0x14], 0x19"), ("jge", "0x547bf4"),
                          ("cmp", "edx, 0x4b"), ("setl", "al"), ("je", "0x547bf4")])
        self.assertEqual(self.at(0x547bbf, 0x547bc5, 0x547bcb, 0x547bd4, 0x547bef, 0x547bf7, 0x547c03),
                         [("mov", "edx, dword ptr [ecx + 0x158]"), ("add", "edx, 1"),
                          ("mov", "dword ptr [eax + 0x158], edx"), ("mov", "dword ptr [ecx + 0x34], 0"),
                          ("call", "dword ptr [eax + 0x14]"), ("mov", "dword ptr [ecx + 0x34], 5"),
                          ("mov", "dword ptr [edx + 0x34], 5")])

    def test_pause_cue_25_can_ask_for_the_player_after_a_script_pop(self):
        # All three pauses can insert this cue before the eyelid action and the next sit.
        sources = [source for source in (self.scp, *self.children.values()) if 48 in source.actions]
        self.assertTrue(sources)
        for source in sources:
            self.assertEqual(len(source.actions[48].scripts), 3)
            for offset in source.actions[48].scripts:
                ops = [(op.command, op.arguments) for op in source.scripts[offset].instructions]
                cue = ops.index(("cueCode1", (25,)))
                self.assertEqual(ops[cue - 2:cue + 3],
                                 [("startBlockChance1", (30,)), ("startBlockChance1", (50,)), ("cueCode1", (25,)),
                                  ("endBlock0", ()), ("playAction2", (12, 1))])
        # BabySprite::PopScript asks for the urgency of drama variable 0, then tests percentChance.
        self.assertEqual(self.at(0x588a75, 0x588a7f, 0x588a84, 0x588a90, 0x588a92, 0x588a97, 0x588a9d,
                                 0x588aab, 0x588ab8),
                         [("call", "0x4dd52c"), ("push", "0x19"), ("call", "0x4d4774"), ("je", "0x588ace"),
                          ("push", "0"), ("add", "ecx, 0x75c8"), ("call", "0x453851"),
                          ("call", "dword ptr [eax + 0x394]"), ("je", "0x588ace")])
        self.assertEqual(self.at(0x588aba, 0x588abc, 0x588abe, 0x588ac8),
                         [("push", "0"), ("push", "-1"), ("push", "0x1f"), ("call", "dword ptr [edx + 0x5ac]")])
        self.assertEqual(self.slot(BABY_VTABLE, 0x5ac), 0x4351e4)

    def test_filters_answer_only_their_search_contexts(self):
        for address, context in ((0x542d82, 3), (0x54386e, 0), (0x543f2c, 3), (0x544548, 0), (0x546316, 3),
                                 (0x546ba5, 3), (0x547314, 3), (0x547cd1, 0), (0x548217, 0), (0x54821d, 3),
                                 (0x5492e0, 0), (0x5492e6, 3), (0x549ef1, 0), (0x549ef7, 3), (0x54c69c, 0),
                                 (0x54ce39, 0), (0x54ce3f, 1), (0x54d8eb, 0), (0x54e3ff, 0), (0x54f500, 2),
                                 (0x5501ea, 3), (0x5509b1, 0), (0x5509b7, 3)):
            self.assertEqual(self.at(address), [("cmp", f"dword ptr [ebp + 0xc], {context}")], hex(address))
        # HandleEvents searches context 0 and HandleBiorhythms context 1.
        self.assertEqual(self.at(0x531046, 0x531062, 0x55ab75, 0x55ab91),
                         [("push", "0"), ("call", "dword ptr [eax + 0x3c]"), ("push", "1"), ("call", "dword ptr [eax + 0x3c]")])

    def test_babble_and_look_around_need_the_inset_and_weigh_200_at_priority_75(self):
        # The draw rectangle's left, right and bottom edges against the shell's, each 100 pixels in.
        inset = [("add", "edx, 0x64"), ("cmp", "dword ptr [eax], edx"), ("jl", None),
                 ("sub", "edx, 0x64"), ("cmp", "dword ptr [eax + 8], edx"), ("jg", None),
                 ("sub", "edx, 0x64"), ("cmp", "dword ptr [eax + 0xc], edx"), ("jle", None)]
        for crying, asleep, shell, edges, priority, weight in (
                (0x542d92, 0x542da3, 0x542dbf, (0x542dd8, 0x542ddb, 0x542ddd, 0x542dfd, 0x542e00, 0x542e03,
                                                0x542e23, 0x542e26, 0x542e29), 0x543179, 0x54317f),
                (0x547324, 0x547335, 0x547351, (0x54736a, 0x54736d, 0x54736f, 0x54738f, 0x547392, 0x547395,
                                                0x5473b5, 0x5473b8, 0x5473bb), 0x54770b, 0x547711)):
            self.assertEqual(self.at(crying, asleep, shell),
                             [("cmp", "dword ptr [ecx + 0x5490], -1"), ("call", "dword ptr [eax + 0x418]"),
                              ("add", "ecx, 0x5c0")])
            self.assertEqual([(name, None if name.startswith("j") else operands) for name, operands in self.at(*edges)], inset)
            self.assertEqual(self.at(priority, weight), [("mov", "dword ptr [ecx], 0x4b"), ("mov", "dword ptr [ebp - 0x14], 0xc8")])
        # BabyGoalIdle starts with a factor of 1.0 and multiplies the summed weight by it.
        self.assertEqual(self.at(0x546b9e, 0x546f5c, 0x546f62),
                         [("mov", "dword ptr [ebp - 0x18], 0x3ff00000"), ("fild", "dword ptr [ebp - 0x8c]"),
                          ("fmul", "qword ptr [ebp - 0x1c]")])

    def test_other_context_three_filters_read_development_care_poop_wants_and_toys(self):
        # BabyGoalHoardSprites: development stage 7 in skill 3, energy 25, then 50 at priority 75.
        self.assertEqual(self.at(0x546326, 0x546411, 0x54641a, 0x546435, 0x54643b, 0x5467a0, 0x5467a6),
                         [("cmp", "dword ptr [ecx + 0x5490], -1"), ("call", "dword ptr [edx + 0x624]"),
                          ("cmp", "dword ptr [ebp - 0x20], 7"), ("call", "dword ptr [edx + 0x84c]"), ("cmp", "eax, 0x19"),
                          ("mov", "dword ptr [ecx], 0x4b"), ("mov", "dword ptr [ebp - 0x14], 0x32")])
        # BabyGoalTryToStandAndWalk: development stage 4 in skill 0 and a 50 percent draw, then 200 at priority 99.
        self.assertEqual(self.at(0x550301, 0x5503c9, 0x5503d2, 0x5503eb, 0x5507e8, 0x5507ee),
                         [("cmp", "dword ptr [eax + 0x5490], -1"), ("call", "dword ptr [edx + 0x624]"),
                          ("cmp", "dword ptr [ebp - 0x14], 4"), ("cmp", "edx, 0x32"), ("mov", "dword ptr [eax], 0x63"),
                          ("mov", "dword ptr [ebp - 0x18], 0xc8")])
        # BabyGoalCry needs a crying stage and weighs 500 at priority 99.
        self.assertEqual(self.at(0x543e73, 0x5442ae, 0x5442b4),
                         [("cmp", "dword ptr [ecx + 0x5490], -1"), ("mov", "dword ptr [eax], 0x63"),
                          ("mov", "dword ptr [ebp - 0x14], 0x1f4")])
        # BabyGoalPoop: the poop countdown, crying stage, active goal byte 0x15f and diaper status, then 500 at 99.
        self.assertEqual(self.at(0x54bb8d, 0x54bba0, 0x54bbc9, 0x54bbe2, 0x54bf0a, 0x54bf10),
                         [("cmp", "dword ptr [eax + 0x95458], 0"), ("cmp", "dword ptr [ecx + 0x5490], -1"),
                          ("mov", "cl, byte ptr [eax + 0x15f]"), ("call", "dword ptr [eax + 0x160]"),
                          ("mov", "dword ptr [ecx], 0x63"), ("mov", "dword ptr [ebp - 0x14], 0x1f4")])
        # BabyGoalWantAndSeekSprite may set a want of concept 31 at 50, then weighs 100 at priority 99 for a want.
        self.assertEqual(self.at(0x5509f1, 0x550a90, 0x550a92, 0x550a9c, 0x550aa5, 0x55105f, 0x551065),
                         [("cmp", "dword ptr [ecx + 0x74cc], -1"), ("push", "0x32"), ("push", "0x1f"),
                          ("call", "dword ptr [edx + 0x608]"), ("cmp", "dword ptr [eax + 0x74cc], -1"),
                          ("mov", "dword ptr [ecx], 0x63"), ("mov", "dword ptr [ebp - 0x14], 0x64")])
        # PlayWithSprite starts plan 38, 23, 27 or 41, WantAndSeekSprite plan 43 and Poop plan 28.
        self.assertEqual(self.at(0x54b0b9, 0x54b0c5, 0x54b129, 0x54b187, 0x55117e, 0x54bfde),
                         [("mov", "dword ptr [ecx + 0x44], 0x26"), ("mov", "dword ptr [edx + 0x44], 0x17"),
                          ("mov", "dword ptr [eax + 0x44], 0x1b"), ("mov", "dword ptr [eax + 0x44], 0x29"),
                          ("mov", "dword ptr [ecx + 0x44], 0x2b"), ("mov", "dword ptr [eax + 0x44], 0x1c")])
        # PlayBlocks and PlayWithSprite search the room, and PlayMusic refuses the empty sprite.
        self.assertEqual(self.at(0x548427, 0x54a2a5, 0x5494dd),
                         [("call", "dword ptr [edx + 0x9f4]"), ("call", "dword ptr [edx + 0x9f0]"),
                          ("cmp", "edx, dword ptr [0x7c8c10]")])
        # FindBlockToy matches adjective 2 equal to 6. FindPlayToy draws 50 percent, then matches adjective 0
        # equal to 6, or adjectives 15, 16, 18 and 31 at most 0.
        self.assertEqual(self.at(0x595633, 0x59563d, 0x595647),
                         [("mov", "dword ptr [ebp - 0xac], 6"), ("mov", "dword ptr [ebp - 0xa8], 0"),
                          ("mov", "dword ptr [ebp - 0xa4], 2")])
        self.assertEqual(self.at(0x595352, 0x595362, 0x595371, 0x595378, 0x59537f, 0x5953c4, 0x5953cb, 0x595412,
                                 0x59545f, 0x5954c4),
                         [("push", "0x32"), ("call", "dword ptr [edx + 0x394]"), ("mov", "dword ptr [ebp - 0x58], 6"),
                          ("mov", "dword ptr [ebp - 0x54], 0"), ("mov", "dword ptr [ebp - 0x50], 0"),
                          ("mov", "dword ptr [ebp - 0x68], 2"), ("mov", "dword ptr [ebp - 0x64], 0xf"),
                          ("mov", "dword ptr [ebp - 0x78], 0x10"), ("mov", "dword ptr [ebp - 0x8c], 0x12"),
                          ("mov", "dword ptr [ebp - 0x9c], 0x1f")])

    def test_fresh_baby_inputs_of_the_filters(self):
        # AreWeAsleep tests states 26 and 43 with byte 0x760c. InitBabySprite clears field 0x5214 and the crying stage.
        self.assertEqual(self.at(0x58e20e, 0x58e21c, 0x58e229),
                         [("cmp", "dword ptr [eax + 0x45b4], 0x1a"), ("mov", "dl, byte ptr [ecx + 0x760c]"),
                          ("cmp", "dword ptr [eax + 0x45b4], 0x2b")])
        self.assertEqual(self.at(0x583e2c, 0x5854a3),
                         [("mov", "dword ptr [edx + 0x5214], 0"), ("mov", "dword ptr [eax + 0x5490], 0xffffffff")])
        # InitNewBabySprite calls InitDevelopment, slot +0x620.
        self.assertEqual(self.at(0x58f52c), [("call", "dword ptr [edx + 0x620]")])
        # Each load sets the poop countdown to rand2(2, 5) or rand2(2, 30) times 14 times 60.
        self.assertEqual(self.at(0x58c5dc, 0x58c5ec, 0x58c60d, 0x58c60f, 0x58c619, 0x58c61c, 0x58c625, 0x58c63f, 0x58c641),
                         [("push", "0x14"), ("call", "dword ptr [edx + 0x394]"), ("push", "5"), ("push", "2"),
                          ("imul", "eax, eax, 0xe"), ("imul", "eax, eax, 0x3c"),
                          ("mov", "dword ptr [edx + 0x95458], eax"), ("push", "0x1e"), ("push", "2")])
        # HandleBiorhythms counts it down to 0, and SetDiaperStatus(1) restarts it from rand2(30, 90).
        self.assertEqual(self.at(0x55a4d2, 0x55a4e6, 0x55a4f7, 0x55a514),
                         [("add", "ecx, 0x95458"), ("sub", "eax, 1"), ("cmp", "dword ptr [edx], 0"),
                          ("mov", "dword ptr [edx + 0x95458], 0")])
        self.assertEqual(self.at(0x590bee, 0x590bf0, 0x590c03),
                         [("push", "0x5a"), ("push", "0x1e"), ("mov", "dword ptr [ecx + 0x95458], eax")])
        # The AlpoSprite constructor sets all 39 adjectives to -1.
        self.assertEqual(self.at(0x63f1b2, 0x63f1c1),
                         [("cmp", "dword ptr [ebp - 0x10], 0x27"), ("mov", "dword ptr [eax + edx*4 + 0x4348], 0xffffffff")])

    def test_generate_new_goal_searches_the_registry_and_draws_by_weight(self):
        self.assertEqual(self.at(0x453c4a, 0x453c82, 0x453c89, 0x454138, 0x454162),
                         [("mov", "cl, byte ptr [eax + 0x2b]"), ("cmp", "dword ptr [eax + 0x5214], 0"), ("jle", "0x453c90"),
                          ("call", "dword ptr [edx + 0x928]"), ("mov", "cl, byte ptr [eax + 0x19]")])
        # SwitchToNewEnvironment holds the search back with a positive field 0x5214.
        self.assertEqual(self.at(0x58e934), [("mov", "dword ptr [ecx + 0x5214], eax")])
        self.assertEqual(self.at(0x5ad124, 0x5ad15f, 0x5ad36d, 0x5ad388, 0x5ad38b, 0x5ad395),
                         [("call", "dword ptr [edx + 0x1c]"), ("mov", "cl, byte ptr [eax + 0x19]"),
                          ("call", "dword ptr [edx + 0x4c]"), ("call", "dword ptr [edx + 0x40]"), ("push", "0"),
                          ("call", "dword ptr [edx + 0x48]")])
        self.assertEqual(self.at(0x5ad3fe, 0x5ad4a1, 0x5ad5e2, 0x5ad5f1),
                         [("mov", "eax, dword ptr [0x7c6b6c]"), ("mov", "edx, dword ptr [0x7c6b68]"),
                          ("call", "dword ptr [eax + 0xc]"), ("cmp", "dword ptr [ebp - 0x30], 0")])
        self.assertEqual(self.at(0x5adb80, 0x5adb89, 0x5adb8d),
                         [("add", "edx, dword ptr [eax + ecx + 0x34]"), ("cmp", "dword ptr [ebp - 0x18], 0"), ("jg", "0x5adb94")])
        # A goal is taken when the remaining draw is not above its nonzero weight, otherwise its weight is subtracted.
        self.assertEqual(self.at(0x5adbe5, 0x5adbe8, 0x5adbea, 0x5adbee, 0x5adbfb),
                         [("cmp", "ecx, dword ptr [ebp - 0x1c]"), ("jg", "0x5adbf8"), ("cmp", "dword ptr [ebp - 0x1c], 0"),
                          ("je", "0x5adbf8"), ("sub", "eax, dword ptr [ebp - 0x1c]")])
        # rand2 adds (rand() >> 2) modulo the inclusive range to its lower bound.
        self.assertEqual(self.at(0x4f9184, 0x4f9187, 0x4f918d, 0x4f9191, 0x4f9193),
                         [("add", "esi, 1"), ("call", "dword ptr [0x6c842c]"), ("sar", "eax, 2"), ("idiv", "esi"),
                          ("add", "edx, dword ptr [ebp + 8]")])

    def test_the_drawn_goal_pushes_its_first_action_in_the_same_update(self):
        # UpdateGoals generates a goal, dispatches it and updates its plan. UpdatePlan dispatches the plan, and
        # SetupGoToStep updates it again.
        self.assertEqual(self.at(0x5ab230, 0x5ab4b9, 0x5ab59c, 0x5ae05b, 0x5ae1d8),
                         [("call", "dword ptr [eax + 0x3d8]"), ("call", "dword ptr [edx + 0x3f8]"),
                          ("call", "dword ptr [edx + 0x50]"), ("call", "dword ptr [edx + 0x3fc]"),
                          ("call", "dword ptr [edx + 0x50]")])
        # BabyGoalBabble selects plan 0 and BabyGoalLookAroundAtToys plan 19, and both end when processing resumes.
        self.assertEqual(self.at(0x543243, 0x54324d, 0x5477d5, 0x5477df),
                         [("mov", "byte ptr [edx + 0x15c], 1"), ("mov", "dword ptr [eax + 0x44], 0"),
                          ("mov", "byte ptr [edx + 0x15c], 1"), ("mov", "dword ptr [eax + 0x44], 0x13")])
        # Plan 0 asks for the core pose 0 action, tests the turn against 60 and plays the action at step 4.
        self.assertEqual(self.at(0x568944, 0x56894e, 0x568957, 0x568ab9, 0x568ad8, 0x568adc, 0x568ade, 0x568af8,
                                 0x568b79, 0x568b88),
                         [("push", "0"), ("call", "dword ptr [eax + 0x994]"), ("mov", "dword ptr [ecx + 0xd4], eax"),
                          ("call", "dword ptr [edx + 0x47c]"), ("cmp", "dword ptr [ebp - 0x6c], 0x3c"), ("jge", "0x568b00"),
                          ("push", "4"), ("call", "dword ptr [edx + 0x68]"), ("mov", "ecx, dword ptr [eax + 0xd4]"),
                          ("call", "dword ptr [eax + 0x814]")])
        # It maps one of 22 phonemes to a vocalization.
        self.assertEqual(self.at(0x568976, 0x5689e1, 0x5689ea),
                         [("mov", "ecx, 0x16"), ("call", "dword ptr [edx + 0x5e0]"), ("mov", "dword ptr [ecx + 0x759c], eax")])
        # Plan 19 tests the same turn and calls LookAroundAtToys1(2) at step 4.
        self.assertEqual(self.at(0x56f074, 0x56f093, 0x56f097, 0x56f099, 0x56f0b3, 0x56f114, 0x56f11e),
                         [("call", "dword ptr [eax + 0x47c]"), ("cmp", "dword ptr [ebp - 0x20], 0x3c"), ("jge", "0x56f0bb"),
                          ("push", "4"), ("call", "dword ptr [edx + 0x68]"), ("push", "2"), ("call", "dword ptr [edx + 0x7f0]")])
        # LookAroundAtToys1 stores the action, resets the queue and enters state 28.
        self.assertEqual(self.at(0x52c455, 0x52c45b, 0x52c45d, 0x52c467, 0x52c46d, 0x52c472),
                         [("mov", "dword ptr [eax + 0x5420], ecx"), ("push", "5"), ("push", "0"),
                          ("call", "dword ptr [eax + 0x98]"), ("push", "0x1c"), ("call", NEW_STATE)])
        # State 28 lists the toys and pushes the stored action on entry, then pops unless it is exiting.
        self.assertEqual(self.at(0x53d207, 0x53d2ac, 0x53d2df, 0x53d2fa, 0x53d392, 0x53d39c, 0x53d3bd),
                         [("push", "0x1c"), ("call", "dword ptr [edx + 0x488]"), ("cmp", "dword ptr [ecx + 0x5420], -1"),
                          ("call", "dword ptr [edx + 0x8e8]"), ("mov", "eax, dword ptr [ebp + 0x10]"), ("je", "0x53d3a3"),
                          ("call", "dword ptr [edx + 0x578]")])
        # State 31, which PlayScript3 enters after clearing the stored action, pops on entry in the same way.
        self.assertEqual(self.at(0x539694, 0x53971e, 0x53973f, 0x539749, 0x539883, 0x52ce0f),
                         [("push", "0x1f"), ("cmp", "dword ptr [ecx + 0x5420], -1"), ("mov", "eax, dword ptr [ebp + 0x10]"),
                          ("je", "0x539869"), ("call", "dword ptr [edx + 0x578]"),
                          ("mov", "dword ptr [eax + 0x5420], 0xffffffff")])
        # BaseNewState runs exit and entry even when it is called during another entry.
        self.assertEqual(self.at(0x4f7ecb, 0x4f7ed0, 0x4f7f03, 0x4f7f10, 0x4f7f6e),
                         [("mov", "al, byte ptr [edx + 0x40]"), ("je", "0x4f7f7d"), ("call", "dword ptr [edx + 4]"),
                          ("mov", "byte ptr [ecx + 0x40], 1"), ("call", "dword ptr [edx + 4]")])
        # Pushing an action with a real end state clears the transition suppression flag.
        self.assertEqual(self.at(0x4d8e63, 0x4d8e6e),
                         [("cmp", "eax, dword ptr [edx + 0x36b6]"), ("mov", "byte ptr [ecx + 0x36ad], 0")])

    def test_core_pose_actions_from_the_landing_and_sitting_states(self):
        self.assertEqual(self.at(0x5942bf), [("mov", "edx, dword ptr [ecx + 0x36c4]")])
        # States 3, 6 and 24 select jump-table case 13, which gives action 17 for pose 1 and action 2 for pose 0.
        self.assertEqual([self.read(0x59450a + state - 2, 1)[0] for state in (3, 6, 24)], [13, 13, 13])
        self.assertEqual(struct.unpack("<I", self.read(0x5944d2 + 4 * 13, 4))[0], 0x5944ad)
        self.assertEqual(self.at(0x5944ad, 0x5944b3, 0x5944ba, 0x5944c0),
                         [("cmp", "dword ptr [ebp + 8], 1"), ("mov", "eax, 0x11"), ("cmp", "dword ptr [ebp + 8], 0"),
                          ("mov", "eax, 2")])

    def test_baby_script_declares_the_planner_actions(self):
        actions = self.scp.actions

        def code(source, action, script=0):
            return [(op.command, op.arguments) for op in source.scripts[source.actions[action].scripts[script]].instructions]
        rise, sit, idle = actions[286], actions[2], actions[10]
        self.assertEqual((rise.start_state, rise.end_state, rise.metadata[2]), (3, 24, 1))
        self.assertEqual(code(self.scp, 286), [("startPos", ()), ("sequence2", (5485, 5489)), ("endPos", ())])
        self.assertEqual((sit.start_state, sit.end_state, len(sit.scripts)), (24, 24, 4))
        self.assertEqual([code(self.scp, 2, script)[1] for script in range(4)],
                         [("sequence2", (5691, 5709))] * 3 + [("sequence2", (5672, 5690))])
        self.assertEqual((idle.start_state, idle.end_state), (0, 0))
        self.assertEqual(code(self.scp, 10),
                         [("startPos", ()), ("cueCode1", (23,)), ("playAction2", (11, 1)), ("playActionStore2", (9, 1)),
                          ("playActionRecall2", (9, Expression("rand2", (1, 2)))), ("endPos", ())])
        for name, child in self.children.items():
            self.assertNotIn(2, child.actions, name)
            self.assertNotIn(286, child.actions, name)
            self.assertEqual([code(child, 9, script) for script in range(4)],
                             [code(self.scp, 9, script) for script in range(4)], name)

    def test_entry_goal_plays_an_index_specific_follow_up_after_the_entry_action(self):
        self.assertEqual(self.at(0x585b2b), [("mov", "byte ptr [edx + 0x20], 1")])
        for start, action, follow_up in ((0x58606c, 1, 0x2b8), (0x586121, 3, 0x2b9), (0x586182, 2, 0x49)):
            self.assertEqual(self.at(start, start + 7),
                             [("mov", f"dword ptr [ebp - 0x58], {action}"),
                              ("mov", f"dword ptr [ebp - 0x54], {hex(follow_up)}")])
        self.assertEqual(self.at(0x58628a, 0x58629c, 0x5862a6, 0x5862f4, 0x5862f6, 0x586302, 0x58633e),
                         [("mov", "eax, dword ptr [ebp - 0x58]"), ("call", "dword ptr [edx + 0x8e8]"),
                          ("mov", "eax, dword ptr [ebp - 0x54]"), ("push", "0x63"), ("push", "8"), ("call", "0x5a9f57"),
                          ("call", "dword ptr [eax + 0x10]")])
        # BabyPlanEmotional moves to step 4 for a small turn, and step 4 calls PlayScript3.
        self.assertEqual(self.at(0x56bfcb, 0x56bfd1, 0x56bfeb, 0x56c08e),
                         [("cmp", "dword ptr [ebp - 0x2c], 0x3c"), ("push", "4"), ("call", "dword ptr [edx + 0x68]"),
                          ("call", "dword ptr [eax + 0x814]")])
        # PlayScript3 keeps the current action, appends the new one and enters BabyStateMetascript.
        self.assertEqual(self.at(0x52cdfa, 0x52cdfc, 0x52ce06, 0x52cf86, 0x52cf8c, 0x52cf91),
                         [("push", "5"), ("push", "0"), ("call", "dword ptr [edx + 0x98]"), ("call", "dword ptr [eax + 0x8e8]"),
                          ("push", "0x1f"), ("call", NEW_STATE)])
        self.assertEqual(self.at(0x4d4aad, 0x4d4ab6),
                         [("cmp", "dword ptr [ebp - 0x1c], 0x40000001"), ("cmp", "dword ptr [ebp - 0x1c], 0x40000016")])

    def test_release_tests_furniture_before_the_ordinary_dropped_state(self):
        # Chair, table or couch, special sprite, block tower, book and pillow tests of BabySprite.
        for offset, target in ((0x4e0, 0x5d9911), (0x96c, 0x592a56), (0x9a0, 0x592eb9), (0x9ac, 0x58ccd6),
                               (0x9a4, 0x5932b9), (0x4f0, 0x5da17c)):
            self.assertEqual(self.slot(BABY_VTABLE, offset), target, hex(offset))
        self.assertEqual(self.at(0x53a97e, 0x53aae8, 0x53abfd, 0x53ac1c, 0x53ada0, 0x53add1, 0x53af46, 0x53b0c3, 0x53b23e),
                         [("call", f"dword ptr [{register} + {hex(offset)}]") for register, offset in
                          (("edx", 0x4e0), ("eax", 0x96c), ("edx", 0x9a0), ("edx", 0x9a0), ("edx", 0x9ac),
                           ("edx", 0x62c), ("edx", 0x9a4), ("edx", 0x9a0), ("edx", 0x4f0))])
        self.assertEqual(self.at(0x53abf3, 0x53ac12, 0x53b0b9), [("push", "0x19"), ("push", "0x25"), ("push", "8")])
        for address, state in ((0x53aaca, "0xc"), (0x53aba1, "0xe"), (0x53ad3d, "0xb"), (0x53aeec, "8"),
                               (0x53b067, "9"), (0x53b1e4, "0xa"), (0x53b350, "0xd"), (0x53b3a1, "7")):
            self.assertEqual(self.at(address), [("push", state)], hex(address))
            self.assertEqual(self.at(address + 5), [("call", NEW_STATE)], hex(address))

    def test_landing_beside_a_tower_uses_the_first_nearby_host_and_the_turned_side(self):
        # GetSpriteLocation1 of the baby in the room and the block's own draw point both use slot +0x40.
        for table in (BABY_VTABLE, 0x6d2734):
            self.assertEqual(self.slot(table, 0x40), 0x42c6e0)
        self.assertEqual(self.at(0x58cd1d, 0x5d5a4e, 0x58cdcc, 0x58cecf, 0x58ced3, 0x58cefd),
                         [("call", "dword ptr [eax + 0x420]"), ("call", "dword ptr [edx + 0x40]"), ("push", "6"),
                          ("cmp", "dword ptr [ebp - 0x2c], 0"), ("jne", "0x58d004"), ("call", "dword ptr [eax + 0x40]")])
        # The first block with members and the baby in [x-200, x+200) by [y-200, y+10) ends the search.
        self.assertEqual(self.at(0x58cf0e, 0x58cf19, 0x58cf25, 0x58cf31, 0x58cf4a, 0x58cf52, 0x58cf5a, 0x58cf62,
                                 0x58cfca, 0x58cfed),
                         [("sub", "eax, 0xc8"), ("add", "ecx, 0xc8"), ("sub", "edx, 0xc8"), ("add", "eax, 0xa"),
                          ("jl", "0x58cf70"), ("jge", "0x58cf70"), ("jl", "0x58cf70"), ("jge", "0x58cf70"),
                          ("call", "0x5e4978"), ("setg", "al")])
        # GetSidemostBlockBase appends the host after its members. Compare only blocks on its physics floor
        # and replace the first match only on a strictly smaller (left) or larger (right) draw x.
        self.assertEqual(self.at(0x61e532, 0x61e558, 0x61e622, 0x61e62c, 0x61e631, 0x61e634, 0x61e6d2, 0x61e73d),
                         [("call", "0x5e3a9f"), ("call", "0x5e28f0"), ("call", "0x555010"), ("call", "0x61ae89"),
                          ("cmp", "dword ptr [esi + 0xc], eax"), ("jne", "0x61e642"), ("jl", "0x61e73f"),
                          ("jle", "0x61e745")])
        # More than 200 from the wall, less than 100 from the baby. Opposite turn signs bypass the tie draw.
        self.assertEqual(self.at(0x58d031, 0x58d03a, 0x58d03f, 0x58d0f5, 0x58d0fa),
                         [("call", "dword ptr [edx + 0x47c]"), ("push", "1"), ("call", "0x61e25f"),
                          ("push", "0"), ("call", "0x61e25f")])
        for start, distance, sign, end in ((0x58d07d, "0x1f0", "jge", "0x58d0e2"), (0x58d12c, "0x1f8", "jle", "0x58d191")):
            self.assertEqual(self.at(start, start + 6, start + 0x4a, start + 0x51, start + 0x53, start + 0x57),
                             [("cmp", "edx, 0xc8"), ("jle", end), ("cmp", f"dword ptr [ebp - {distance}], 0x64"),
                              ("jge", end), ("cmp", "dword ptr [ebp - 0x68], 0"), (sign, end)])
        self.assertEqual(self.at(0x58d1cc, 0x58d1d9, 0x58d1db, 0x58d1eb),
                         [("je", "0x58d1f8"), ("je", "0x58d1f8"), ("push", "0x32"), ("call", "dword ptr [eax + 0x394]")])

    def test_held_release_to_a_tower_turns_during_action_538_then_starts_goal_21(self):
        self.assertEqual(self.at(0x53ad8f, 0x53adbc, 0x53adc3, 0x53aee6, 0x53aeec, 0x53aef1),
                         [("push", "1"), ("cmp", "dword ptr [eax + 0x4730], 0x64"), ("jge", "0x53af3e"),
                          ("mov", "byte ptr [ecx + 0x760c], dl"), ("push", "8"), ("call", NEW_STATE)])
        # The side flag gives -60 or +60. At cue 0 the block target shifts by (4, -19) for ball 24.
        self.assertEqual(self.at(0x5bf02a, 0x5bf037, 0x5bf04e, 0x5bf058, 0x5bf05b, 0x5bf2d2, 0x5bf2d7),
                         [("push", "0x21a"), ("call", "dword ptr [edx + 0x8e8]"), ("mov", "dl, byte ptr [ecx + 0x760c]"),
                          ("and", "edx, 0xffffff88"), ("add", "edx, 0x3c"), ("push", "0"), ("call", "0x4d4774")])
        self.assertEqual(self.at(0x5bf352, 0x5bf367, 0x5bf3c3, 0x5bf3c6, 0x5bf438, 0x5bf551, 0x5bf553, 0x5bf562, 0x5bf59b),
                         [("add", "edx, 4"), ("sub", "edx, 0x13"), ("and", "ecx, 8"), ("add", "ecx, 0x10"),
                          ("mov", "dword ptr [eax + 0x7474], 0x19"), ("push", "0x63"), ("push", "0x15"),
                          ("call", "0x5a9f57"), ("call", "dword ptr [eax + 0x10]")])

    def test_block_bucket_landing_is_the_fallback_and_aligns_the_belly(self):
        # No tower host or neither side in reach. Only a release tests type 7, in room order.
        self.assertEqual(self.at(0x58d008, 0x58d1bc, 0x58d270, 0x58d39a, 0x58d39e, 0x58d3e1, 0x58d4cb),
                         [("je", "0x58d265"), ("je", "0x58d265"), ("jne", "0x58d2e4"), ("push", "7"),
                          ("push", "2"), ("call", "0x506140"), ("call", "dword ptr [eax + 0x40]")])
        # Return the first bucket in [x-100, x+100) by [y-200, y-50).
        self.assertEqual(self.at(0x58d4dc, 0x58d4e8, 0x58d4f1, 0x58d500, 0x58d51c, 0x58d524, 0x58d52f, 0x58d537,
                                 0x58d62e),
                         [("sub", "eax, 0x64"), ("add", "ecx, 0x64"), ("sub", "edx, 0xc8"), ("sub", "eax, 0x32"),
                          ("jl", "0x58d545"), ("jge", "0x58d545"), ("jl", "0x58d545"), ("jge", "0x58d545"),
                          ("jmp", "0x58d731")])
        # State 8 turns to +60 for a positive turn, -60 otherwise. Cue 0 aims universal ball 16 at y-70.
        self.assertEqual(self.at(0x5bef8a, 0x5bf047, 0x5bf075, 0x5bf07f, 0x5bf083, 0x5bf086),
                         [("cmp", "eax, 6"), ("je", "0x5bf069"), ("call", "dword ptr [eax + 0x47c]"),
                          ("setle", "cl"), ("and", "ecx, 0x78"), ("add", "ecx, -0x3c")])
        self.assertEqual(self.at(0x5bf316, 0x5bf338, 0x5bf3aa, 0x5bf3c6, 0x5bf3d2),
                         [("call", "dword ptr [eax + 0x40]"), ("je", "0x5bf3a1"), ("sub", "edx, 0x46"),
                          ("add", "ecx, 0x10"), ("call", "dword ptr [eax + 0x154]")])
        self.assertEqual(self.slot(0x794694, 16 * 4), 4)

    def test_block_bucket_landing_takes_goal_21_directly_to_step_8(self):
        # Bucket as primary and empty secondary. Type 7 enters phase 2 of goal 21 without an approach.
        self.assertEqual(self.at(0x5bf4f3, 0x5bf650, 0x5bf678, 0x5bf697, 0x5bf699, 0x5bf6a8, 0x5490a8, 0x5490b0),
                         [("je", "0x5bf63f"), ("mov", "edx, dword ptr [0x7c8c10]"), ("add", "ecx, 0x47ac"),
                          ("push", "0x63"), ("push", "0x15"), ("call", "0x5a9f57"), ("cmp", "eax, 7"),
                          ("mov", "dword ptr [ecx + 0x3c], 2")])
        # Plan 25 keeps the bucket and its point separately, clears primary and calls PlayBlocks2 at step 8.
        self.assertEqual(self.at(0x5705cf, 0x5705d2, 0x5705e2, 0x570617, 0x570622, 0x570628, 0x57062e, 0x57063d,
                                 0x5706eb, 0x570731, 0x57074b, 0x57101e),
                         [("cmp", "eax, 7"), ("jne", "0x570753"), ("add", "ecx, 0x765c"),
                          ("call", "dword ptr [edx + 0x40]"), ("mov", "dword ptr [eax + 0x75ec], ecx"),
                          ("mov", "dword ptr [eax + 0x75f0], edx"), ("mov", "ecx, dword ptr [0x7c8c10]"),
                          ("add", "edx, 8"), ("mov", "dword ptr [edx + 0xc], eax"), ("push", "8"),
                          ("call", "dword ptr [edx + 0x68]"), ("call", "dword ptr [eax + 0x808]")])

    def test_block_bucket_reach_depends_on_the_top_and_the_bucket_distance(self):
        # With or without a base, forget a bucket more than 20 pixels from its recorded point.
        for addresses in ((0x5c0033, 0x5c003b, 0x5c003e, 0x5c005c), (0x5c023f, 0x5c0247, 0x5c024a, 0x5c0268)):
            self.assertEqual(self.at(*addresses), [("call", "dword ptr [eax + 0x428]"), ("cmp", "eax, 0x14"),
                                                   ("setg", "cl"), ("add", "edx, 0x765c")])
        # No base, no reachable top or reachable top. The same fumble test precedes 627 or 643 by turn sign.
        self.assertEqual(self.at(0x5bfdfe, 0x5bfe08, 0x5c0537, 0x5c0544, 0x5c0554),
                         [("call", "dword ptr [edx + 0x47c]"), ("setg", "cl"), ("call", "dword ptr [edx + 0x6f0]"),
                          ("jne", "0x5c0602"), ("je", "0x5c0594")])
        for addresses in ((0x5c0146, 0x5c0161, 0x5c0164), (0x5c05bd, 0x5c05e2, 0x5c05e5),
                          (0x5c08ff, 0x5c091a, 0x5c091d)):
            self.assertEqual(self.at(*addresses), [("call", "dword ptr [edx + 0x630]"), ("and", "eax, 0x10"),
                                                   ("add", "eax, 0x273")])
        # A reachable top gets the pickup and knock choices first. A remaining bucket gets a 75 percent
        # chance, then a miss or a fumble goes to 619 without testing the ordinary end-of-play chance.
        self.assertEqual(self.at(0x5c06e3, 0x5c0739, 0x5c087f, 0x5c0881, 0x5c08ab, 0x5c08bd, 0x5c08d2, 0x5c08ef,
                                 0x5c090c, 0x5c0957, 0x5c0992),
                         [("push", "0x14"), ("mov", "dword ptr [eax], 0x228"), ("je", "0x5c08ab"), ("push", "0x19"),
                          ("mov", "dword ptr [ebp - 0xc], 0x26c"), ("mov", "eax, dword ptr [edx + 0x7668]"),
                          ("push", "0x4b"), ("je", "0x5c092e"), ("jne", "0x5c092e"), ("je", "0x5c0992"),
                          ("mov", "dword ptr [ebp - 0xc], 0x26b")])

    def test_block_bucket_pickup_creates_and_attaches_a_block_at_cue_2(self):
        for action, first, reach, last in ((627, 3756, 3766, 3774), (643, 3691, 3700, 3716)):
            entry = self.scp.actions[action]
            self.assertEqual((entry.start_state, entry.end_state, len(entry.scripts)), (2, 9, 1))
            script = self.scp.scripts[entry.scripts[0]]
            self.assertEqual([(op.command, op.arguments) for op in script.instructions],
                             [("startPos", ()), ("sequence2", (first, reach - 1)), ("cueCode1", (24,)),
                              ("frame", (reach,)), ("cueCode1", (2,)), ("sequence2", (reach + 1, last)), ("endPos", ())])
        # State 35 creates a fresh block, moves it to the room and attaches it at universal ball 23.
        self.assertEqual(self.at(0x5bdfc5, 0x5bdfd6, 0x5bdfdb, 0x5be358, 0x5be35d, 0x5be37f, 0x5be38e),
                         [("add", "edx, 0x273"), ("push", "0x23"), ("call", NEW_STATE), ("push", "2"),
                          ("call", "0x4d4774"), ("add", "ecx, 0x273"), ("jne", "0x5be43b")])
        block = b"\\Resource\\Toyz\\Block.toy\0"
        self.assertEqual(self.read(0x797ab0, len(block)), block)
        self.assertEqual(self.at(0x5be3b8, 0x5be3bf, 0x5be3f1, 0x5be402, 0x5be413, 0x5be41d, 0x5be430, 0x5be436),
                         [("push", "0x797ab0"), ("call", "0x49fda2"), ("call", "dword ptr [edx + 0x3c8]"),
                          ("call", "0x5f3a73"), ("push", "0x17"), ("call", "dword ptr [edx + 0x154]"),
                          ("call", "dword ptr [edx + 0x49c]"), ("jmp", "0x5be5b5")])
        self.assertEqual(self.slot(0x794694, 23 * 4), 121)
        # An empty hand on return to state 38 fails the step.
        self.assertEqual(self.at(0x5be5bf, 0x5be5c4, 0x5bdf22, 0x5bdf2a, 0x5bdf2c, 0x5bdf42),
                         [("push", "0x26"), ("call", NEW_STATE), ("call", "dword ptr [edx + 0x448]"),
                          ("jne", "0x5bdf4a"), ("push", "4"), ("call", "dword ptr [edx + 0x5c]")])

    def test_baby_script_declares_the_landing_fall_and_follow_up_actions(self):
        self.assertEqual((self.scp.start_state, self.scp.header_words[0]), (1, 0))
        actions = self.scp.actions
        self.assertEqual((actions[20].start_state, actions[20].end_state), (6, 3))
        self.assertEqual((actions[19].start_state, actions[19].end_state), (6, 6))
        for follow_up, entry in ((73, 2), (696, 1), (697, 3)):
            action = actions[follow_up]
            self.assertEqual((action.start_state, action.end_state, len(action.scripts)), (0, 0, 3))
            script = self.scp.scripts[action.scripts[0]]
            self.assertEqual([(op.command, op.arguments) for op in script.instructions],
                             [("startPos", ()), ("lookAtUser0", ()),
                              ("playAction2", (entry, Expression("rand2", (0, 2)))),
                              ("playVocalAction2", (66, 1)), ("playAction2", (entry, 1)), ("endPos", ())])


if __name__ == "__main__":
    unittest.main()
