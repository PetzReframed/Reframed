"""Compare the baby's play at an instrument on the Babyz pages with a supplied Babyz installation
(babyz/autonomous-play.md#playing-music).

Run with `BABYZ_GAME_DIR` set: `python -m unittest tests.babyz.test_installed_play_music`. Each case decodes the
instructions at the addresses that `searchEventGoals`, `PLANS[26]`, `playMusic` and `musicUpdate` in
`web/babyz/entry-playback.mjs` and the section of the documentation cite, or reads the metascripts and the toy modules
they rely on, so a different build fails instead of passing silently. The scripts for the Floor Piano and Drum
also run against rebuilt files.
"""
import os
from pathlib import Path
import struct
import unittest

from server.petz.assets import PeFile
from server.petz.scp import ScpFile, command_table
from tools.babyz.entry_animation import MUSIC_METASCRIPTS, drum_groups, metascripts, piano_groups
from tools.babyz.program import EXECUTABLE, script_source

GAME_DIR = os.environ.get("BABYZ_GAME_DIR")
IMAGE_BASE = 0x400000
BABY_VTABLE = 0x6ce744
GOAL_MANAGER_VTABLE = 0x6c9b30


@unittest.skipUnless(GAME_DIR and (Path(GAME_DIR) / EXECUTABLE).is_file(),
                     "Set BABYZ_GAME_DIR to compare with a Babyz installation.")
class InstalledPlayMusicTests(unittest.TestCase):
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

    def test_table_slots_name_the_routines_of_the_play(self):
        # GetDrawRect, GetDrawPoint, GetAdjValue, AlpoSprite::percentChance, GetSpriteLocation1,
        # GetSpriteHoldingSprite1, GetWhatThisSpriteIsHolding1, IsSpriteInStrongContainer1, GetSpriteRotation1,
        # SetFreeToAutoTalk, PopScript, FilterCryingForIt, GetDevelopmentStageForSkill, SetDevelopmentStageForSkill,
        # HandleMusicalInstrumentTapped, PickNextSoloMusicalScript, HandleJamming, UpdateJamSessionPartners,
        # PickNextJamMusicalScript, ComposeAndStartANewJam, CheckForScrubbingOrTickling, DockToDrum1, LocomoteToSprite1,
        # PlayMusic2,
        # GetBabyBiorhythm2, ResetLocomoteVariables0, EventMusicalInstrument, AmIOKToDoStuff, GotPlayedWith,
        # IFeelOKAbout, HandleRewarded, PushScript and GetMusicalInstrumentNearby of BabySprite, and
        # ScriptSprite::SetHeadTracking.
        for offset, target in ((0x38, 0x42c660), (0x40, 0x42c6e0), (0x238, 0x40f340), (0x394, 0x4113d0),
                               (0x420, 0x5d5961), (0x444, 0x5d6979), (0x448, 0x5d699c), (0x464, 0x5d6646),
                               (0x47c, 0x5d6aa5), (0x524, 0x5db168), (0x578, 0x588a4d), (0x588, 0x551748),
                               (0x624, 0x44a03c), (0x628, 0x44a074), (0x6fc, 0x6068bf), (0x700, 0x60732b),
                               (0x704, 0x607624), (0x708, 0x6076c7), (0x70c, 0x608bcf), (0x710, 0x607b77),
                               (0x714, 0x5cb095),
                               (0x7c4, 0x52bcc7), (0x7ec, 0x52c36c), (0x810, 0x52cc65), (0x84c, 0x52dc30),
                               (0x858, 0x52d84a), (0x8bc, 0x532701), (0x8c8, 0x560933), (0x8cc, 0x560c66),
                               (0x8d0, 0x560a68), (0x8dc, 0x5cf0e8), (0x8e8, 0x58baf8), (0x9a8, 0x593667),
                               (0x13c, 0x4dae26)):
            self.assertEqual(self.slot(BABY_VTABLE, offset), target, hex(offset))
        # PlanSuccess, PlanFailure, SetPlanStepStatus and SetupGoToStep of the goal manager.
        for offset, target in ((0x54, 0x5ac328), (0x58, 0x5ac391), (0x5c, 0x5ac2fb), (0x68, 0x5ae165)):
            self.assertEqual(self.slot(GOAL_MANAGER_VTABLE, offset), target, hex(offset))

    def test_goal_22_s_filter(self):
        # The filter answers contexts 0 and 3. Before FilterCryingForIt it refuses a sprite whose adjective 34 is not
        # above 0 and a baby whose active goal is goal 22. After the comfort check AmIOKToDoStuff must pass, adjective
        # 0 must be neither 4 nor 5, and GetBabyBiorhythm2(0), the energy, must be at least 15.
        self.assertEqual(self.at(0x5492e0, 0x5492e6, 0x54930b, 0x54931b, 0x549323, 0x549343, 0x549364, 0x5493d3,
                                 0x54942d, 0x549460, 0x549491, 0x54949f, 0x5494a5),
                         [("cmp", "dword ptr [ebp + 0xc], 0"), ("cmp", "dword ptr [ebp + 0xc], 3"), ("push", "0x22"),
                          ("call", "dword ptr [edx + 0x238]"), ("jg", "0x54932c"), ("cmp", "dword ptr [eax + 4], 0x16"),
                          ("call", "dword ptr [eax + 0x588]"), ("call", "dword ptr [eax + 0x8c8]"), ("cmp", "eax, 4"),
                          ("cmp", "eax, 5"), ("push", "0"), ("call", "dword ptr [eax + 0x84c]"), ("cmp", "eax, 0xf")])
        # It refuses the empty sprite, at 0x7c8c10, and at development stage 7 in skill 2 looks for another baby whose
        # active goal is goal 22 with the sprite as its interactor, and then at a percent draw below 90 for another
        # instrument nearby. It tests the strong container and IFeelOKAbout, and keeps at [ebp - 0x28] the baby's
        # attitude match for the sprite, Personality::MatchAttitude with a DataValue of 100 and 100. The weight's
        # multiplier starts at 1.0.
        self.assertEqual(self.at(0x5494dd, 0x5494f6, 0x549500, 0x549509, 0x549621, 0x54963c, 0x549671, 0x549684,
                                 0x54969f, 0x5497d6, 0x549807, 0x54991b, 0x54991d, 0x549925, 0x549961, 0x549969,
                                 0x54997a, 0x5492d9),
                         [("cmp", "edx, dword ptr [0x7c8c10]"), ("push", "2"), ("call", "dword ptr [edx + 0x624]"),
                          ("cmp", "dword ptr [ebp - 0x14], 7"), ("cmp", "dword ptr [eax + 4], 0x16"),
                          ("mov", "edx, dword ptr [ecx + 0x540c]"), ("call", "dword ptr [0x6c842c]"),
                          ("cmp", "edx, 0x5a"), ("call", "dword ptr [edx + 0x9a8]"),
                          ("call", "dword ptr [edx + 0x464]"), ("call", "dword ptr [edx + 0x8d0]"), ("push", "0x64"),
                          ("push", "0x64"),
                          ("call", "0x5e1fd1"), ("call", "dword ptr [eax + 0x3f0]"), ("call", "0x5b647e"),
                          ("mov", "dword ptr [ebp - 0x28], ecx"), ("mov", "dword ptr [ebp - 0x1c], 0x3ff00000")])
        # In context 0 the priority is 25 for an event other than 20, 5, 6, 21 and 4, and 75, or 98 with the cursor as
        # the second sprite, for those, and event 17 sets 98. The weight is 200 for a baby that cries for the sprite,
        # and otherwise 500 for event 17 and 100 for any other, plus a third of the match, times the multiplier.
        self.assertEqual(self.at(0x549ca4, 0x549cc8, 0x549cdc, 0x549cee, 0x549cf1, 0x549d05, 0x549d0e, 0x549d21,
                                 0x549d2d, 0x549d34, 0x549d3a, 0x549d93, 0x549db7, 0x549dbd, 0x549dc0),
                         [("cmp", "dword ptr [ebp + 0xc], 0"), ("mov", "dword ptr [ebp - 0x150], 0x19"),
                          ("cmp", "edx, dword ptr [0x7c71a0]"), ("and", "eax, 0x17"), ("add", "eax, 0x4b"),
                          ("cmp", "dword ptr [ebp + 0x10], 0x11"), ("mov", "dword ptr [eax], 0x62"),
                          ("mov", "dword ptr [ebp - 0x18], 0xc8"), ("sub", "edx, 0x11"), ("and", "edx, 0xfffffe70"),
                          ("add", "edx, 0x1f4"), ("mov", "esi, 3"), ("fild", "dword ptr [ebp - 0x15c]"),
                          ("fmul", "qword ptr [ebp - 0x20]"), ("call", "0x6b4fe4")])

    def test_stage_seven_can_choose_another_instrument_from_the_area_before_matching_it(self):
        # Store the peer only for this same interactor. A failed draw, no match or the same instrument
        # leaves the event sprite alone. The sprite used for the attitude match is read back after the swap.
        self.assertEqual(self.at(0x54950d, 0x549644, 0x549654, 0x54965f, 0x54966b, 0x549684, 0x549691,
                                 0x54969f, 0x5496ac, 0x5496b8, 0x5496bb, 0x549727, 0x5498df, 0x5498e2, 0x549969),
                         [("jne", "0x5497bb"), ("cmp", "edx, dword ptr [ebp - 0xe4]"), ("je", "0x549662"),
                          ("mov", "dword ptr [ebp - 0x40], eax"), ("je", "0x54975e"), ("cmp", "edx, 0x5a"),
                          ("je", "0x54975e"), ("call", "dword ptr [edx + 0x9a8]"), ("je", "0x54975e"),
                          ("cmp", "ecx, dword ptr [eax + 0xc]"), ("je", "0x54975e"),
                          ("mov", "dword ptr [edx + 0xc], eax"), ("mov", "eax, dword ptr [ebp + 0x18]"),
                          ("mov", "ecx, dword ptr [eax + 0xc]"), ("call", "0x5b647e")])
        # GetMusicalInstrumentNearby asks the current area for adjective 34 and uses rand2(0, count - 1).
        self.assertEqual(self.at(0x593719, 0x59371b, 0x59371d, 0x593722, 0x593735, 0x59373e, 0x593740, 0x59374e,
                                 0x593756, 0x5937d4, 0x5937dd, 0x5937e1, 0x5937e3, 0x5937ee, 0x593871),
                         [("push", "1"), ("push", "1"), ("push", "0x22"), ("call", "0x4087e0"),
                          ("mov", "ecx, dword ptr [0x7c7420]"), ("push", "0"), ("push", "0"), ("call", "0x506140"),
                          ("mov", "dword ptr [ebp - 0x1c], eax"), ("jle", "0x593871"), ("sub", "edx, 1"),
                          ("push", "0"), ("call", "0x4f9165"), ("lea", "edx, [ecx + eax*4]"),
                          ("mov", "dword ptr [ebp - 0x58], 0")])
        # Zero flags skip the recursive branches of GetHostList and scan the area's own entries.
        # Attaching the Drum reparents it to the baby at +0x3b50 with MoveAlpoToHost.
        self.assertEqual(self.at(0x5061ec, 0x5061fb, 0x5e3c45, 0x5e3c4a, 0x5e3d3f, 0x5e3d44, 0x5e3f8b,
                                 0x5e3f90, 0x5e4105, 0x5e410a, 0x5e4228, 0x5e423d, 0x5d80e7, 0x5d8108),
                         [("mov", "eax, dword ptr [ebp + 0x14]"), ("call", "0x5e3a9f"),
                          ("and", "eax, 2"), ("je", "0x5e3d3c"), ("and", "ecx, 4"), ("je", "0x5e3f88"),
                          ("and", "edx, 8"), ("je", "0x5e40ec"), ("and", "eax, 1"), ("je", "0x5e41ef"),
                          ("mov", "ecx, dword ptr [eax + 0x110]"), ("call", "dword ptr [edx + 0xc]"),
                          ("add", "ecx, 0x3b50"), ("call", "0x5f3c95")])

    def test_goal_22_s_execute_and_byte_0x17(self):
        # Execute sets bytes 0x15c and 0x15f and selects plan 26 at status 0, and turns statuses 3 and 4 into 5. The
        # constructor, which RegisterDefaultGoals calls, sets byte 0x17, which AddGoal reads for a goal whose sprite the
        # baby holds.
        self.assertEqual(self.at(0x549e00, 0x549e0a, 0x549e14, 0x549e20, 0x549249, 0x5a5874),
                         [("mov", "byte ptr [edx + 0x15c], 1"), ("mov", "byte ptr [eax + 0x15f], 1"),
                          ("mov", "dword ptr [ecx + 0x44], 0x1a"), ("mov", "dword ptr [edx + 0x34], 5"),
                          ("mov", "byte ptr [edx + 0x17], 1"), ("call", "0x54921c")])

    def test_plan_26_s_steps(self):
        # The jump table: counters 0, 4, 5, 6, 8, 12 and 16 and the jam's 68, 70, 72 and 74 have code of their own, and
        # every other one up to 74 and any above it goes to the tail.
        self.assertEqual(self.at(0x5716e9, 0x5716f0), [("cmp", "dword ptr [ebp - 0x124], 0x4a"), ("ja", "0x5721ff")])
        cases = {0: 0x57170b, 4: 0x571c8f, 5: 0x571d93, 6: 0x571dfa, 8: 0x571f01, 12: 0x571f68, 16: 0x571f95,
                 68: 0x572000, 70: 0x57206e, 72: 0x572087, 74: 0x57219c}
        targets = [struct.unpack("<I", self.read(0x57228b + 4 * case, 4))[0] for case in self.read(0x5722bb, 75)]
        self.assertEqual(targets, [cases.get(counter, 0x5721ff) for counter in range(75)])
        # Counter 0 goes to step 12 for a baby that holds the instrument or keeps it at field 0x47b8, and to step 68,
        # when another baby plays this same instrument in goal 22.
        self.assertEqual(self.at(0x571723, 0x571740, 0x57175b, 0x571775, 0x5718be, 0x571a02, 0x571a1c),
                         [("call", "dword ptr [edx + 0x448]"), ("mov", "eax, dword ptr [edx + 0x47b8]"),
                          ("push", "0xc"), ("call", "dword ptr [edx + 0x68]"), ("cmp", "dword ptr [eax + 4], 0x16"),
                          ("push", "0x44"), ("call", "dword ptr [edx + 0x68]")])
        # Otherwise it takes the instrument's location, moves it 100 pixels toward the baby's side when it lies less
        # than 75 pixels below the baby's draw point and 100 pixels up, but to at least 20 below the horizon there, puts
        # the location sprite at field 0x53dc there, resets the locomotion variables, watches the instrument and goes
        # to the location sprite in locomotion mode 9.
        self.assertEqual(self.at(0x571aa5, 0x571ad7, 0x571add, 0x571afb, 0x571afe, 0x571aff, 0x571b01, 0x571b21,
                                 0x571b56, 0x571b59, 0x571ba7, 0x571bd6, 0x571be1, 0x571bf1, 0x571bf7, 0x571bff,
                                 0x571c27),
                         [("call", "dword ptr [eax + 0x420]"), ("sub", "edx, 0x4b"), ("jle", "0x571b18"),
                          ("setge", "al"), ("dec", "eax"), ("and", "al, 0x38"), ("add", "eax, 0x64"),
                          ("sub", "edx, 0x64"), ("call", "dword ptr [edx + 0x78]"), ("add", "eax, 0x14"),
                          ("mov", "eax, dword ptr [edx + 0x53dc]"), ("call", "dword ptr [eax + 0x44]"),
                          ("call", "dword ptr [edx + 0x858]"), ("add", "ecx, 0x4684"), ("call", "0x611ef0"),
                          ("mov", "dword ptr [edx + 0x462c], 9"), ("call", "dword ptr [edx + 0x7ec]")])
        # Counter 4 fails the plan for an instrument whose location lies less than 100 pixels below the horizon, and
        # otherwise goes to the instrument in locomotion mode 4 with an angle tolerance of 32 and a reach of two thirds
        # of field 0x46b0. Counter 5 fails it for a baby whose draw point lies below the instrument's.
        self.assertEqual(self.at(0x571cc6, 0x571ccf, 0x571d06, 0x571d09, 0x571d0b, 0x571d21, 0x571d31, 0x571d3a,
                                 0x571d47, 0x571d54, 0x571d5a, 0x571d5d, 0x571d67, 0x571d88, 0x571db7, 0x571dce,
                                 0x571dd4, 0x571dd7, 0x571ded),
                         [("call", "dword ptr [eax + 0x420]"), ("sub", "esi, 0x64"), ("call", "dword ptr [edx + 0x78]"),
                          ("cmp", "esi, eax"), ("jge", "0x571d29"), ("call", "dword ptr [edx + 0x58]"),
                          ("call", "dword ptr [edx + 0x858]"), ("mov", "dword ptr [eax + 0x462c], 4"),
                          ("mov", "dword ptr [ecx + 0x4614], 0x20"), ("mov", "eax, dword ptr [edx + 0x46b0]"),
                          ("shl", "eax, 1"), ("mov", "ecx, 3"), ("mov", "dword ptr [edx + 0x4608], eax"),
                          ("call", "dword ptr [edx + 0x7ec]"), ("call", "dword ptr [edx + 0x40]"),
                          ("call", "dword ptr [edx + 0x40]"), ("cmp", "ecx, dword ptr [eax + 4]"),
                          ("jle", "0x571df5"), ("call", "dword ptr [eax + 0x58]")])
        # Counter 6 goes on to step 8 for the Drum, toy type 25, and otherwise to step 12 for a baby turned at most 32
        # either way the bottom of whose draw rectangle lies at most 10 pixels below the instrument's, and to step 16.
        self.assertEqual(self.at(0x571e12, 0x571e22, 0x571e28, 0x571e2b, 0x571e3d, 0x571e6e, 0x571e75, 0x571e97,
                                 0x571eaa, 0x571ead, 0x571eb0, 0x571eb3, 0x571eb6, 0x571eb8, 0x571ed2, 0x571eda,
                                 0x571ef4),
                         [("push", "2"), ("call", "dword ptr [edx + 0x238]"), ("cmp", "eax, 0x19"),
                          ("je", "0x571efc"), ("call", "dword ptr [edx + 0x47c]"),
                          ("cmp", "dword ptr [ebp - 0x144], 0x20"), ("jg", "0x571eb8"),
                          ("call", "dword ptr [eax + 0x38]"), ("call", "dword ptr [edx + 0x38]"),
                          ("mov", "ecx, dword ptr [esi + 0xc]"), ("sub", "ecx, dword ptr [eax + 0xc]"),
                          ("cmp", "ecx, 0xa"), ("jle", "0x571eda"), ("push", "0x10"),
                          ("call", "dword ptr [edx + 0x68]"), ("push", "0xc"), ("call", "dword ptr [edx + 0x68]")])
        # Counter 8 fails the plan for a drum that something holds and otherwise docks to it, counter 12 plays the
        # instrument with the empty sprite, and counter 16 rewards the baby and succeeds.
        self.assertEqual(self.at(0x571f1c, 0x571f3a, 0x571f5d, 0x571f74, 0x571f8a, 0x571fde, 0x571ff8),
                         [("call", "dword ptr [edx + 0x444]"), ("call", "dword ptr [edx + 0x58]"),
                          ("call", "dword ptr [edx + 0x7c4]"), ("mov", "edx, dword ptr [0x7c8c10]"),
                          ("call", "dword ptr [edx + 0x810]"), ("call", "dword ptr [edx + 0x8dc]"),
                          ("call", "dword ptr [edx + 0x54]")])
        # The tail ends a step that succeeded with status 5 and updates the plan, and fails the plan in phase 3.
        # CleanUp clears field 0x54e8, the jam's.
        self.assertEqual(self.at(0x57221f, 0x572227, 0x572246, 0x57225e, 0x572277, 0x57232f),
                         [("cmp", "ecx, 2"), ("mov", "dword ptr [edx + 0x34], 5"), ("call", "dword ptr [edx + 0x50]"),
                          ("cmp", "ecx, 3"), ("call", "dword ptr [eax + 0x58]"),
                          ("mov", "dword ptr [ecx + 0x54e8], 0")])

    def test_plan_26_approaches_an_occupied_instrument_and_watches_or_plays_along(self):
        # Skip self, a peer outside goal 22 or one with a different interactor. Store the peer at plan +0x24.
        self.assertEqual(self.at(0x57188f, 0x571892, 0x5718be, 0x5718c2, 0x5718dd, 0x5718e5, 0x5718f6,
                                 0x57190e, 0x571a02),
                         [("cmp", "eax, dword ptr [ebp - 0x14]"), ("je", "0x571a81"),
                          ("cmp", "dword ptr [eax + 4], 0x16"), ("jne", "0x571a81"),
                          ("mov", "eax, dword ptr [edx + 0x540c]"), ("cmp", "eax, dword ptr [ebp - 0xa4]"),
                          ("je", "0x571a81"), ("add", "edx, 0x18"), ("push", "0x44")])
        # Approach the instrument itself. PickFrom3(3, 2, 1) keeps one watching pose at plan +0x50.
        self.assertEqual(self.at(0x572000, 0x57200a, 0x572010, 0x57201a, 0x572028, 0x572031, 0x57203e, 0x57204b,
                                 0x572063, 0x57206e, 0x572070, 0x572072, 0x572074, 0x57207f),
                         [("push", "0"), ("call", "dword ptr [edx + 0x524]"), ("push", "1"),
                          ("call", "dword ptr [edx + 0x514]"), ("call", "dword ptr [edx + 0x858]"),
                          ("mov", "dword ptr [eax + 0x4614], 0x40"), ("mov", "dword ptr [ecx + 0x4608], 0xc8"),
                          ("mov", "eax, dword ptr [edx + 0x14]"), ("call", "dword ptr [eax + 0x7ec]"),
                          ("push", "1"), ("push", "2"), ("push", "3"), ("call", "0x4f8f9a"),
                          ("mov", "dword ptr [ecx + 0x50], eax")])
        # Only skill 2 above zero can join in, only stage seven tries a second draw.
        self.assertEqual(self.at(0x572087, 0x572091, 0x57209e, 0x5720b3, 0x5720c0, 0x5720c2, 0x5720c6, 0x5720db,
                                 0x5720e8, 0x5720ed, 0x5720fd, 0x57210c),
                         [("push", "2"), ("call", "dword ptr [eax + 0x624]"), ("jle", "0x572117"),
                          ("cmp", "edx, 0x32"), ("jne", "0x5720ea"), ("cmp", "dword ptr [ebp - 0x28], 7"),
                          ("jne", "0x572117"), ("cmp", "edx, 0x5a"), ("je", "0x572117"),
                          ("mov", "edx, dword ptr [ecx + 0x24]"), ("mov", "ecx, dword ptr [0x7c8c10]"),
                          ("call", "dword ptr [eax + 0x810]")])
        # WaitAndWatchSprite2 watches the toy or its holder. A repeat skips the approach and pose choice.
        self.assertEqual(self.at(0x57212a, 0x572137, 0x572148, 0x57215b, 0x572172, 0x572185, 0x572194,
                                 0x5721af, 0x5721bc, 0x5721be, 0x5721e0),
                         [("cmp", "edx, 0x32"), ("je", "0x572163"), ("mov", "ecx, dword ptr [eax + 0x50]"),
                          ("call", "dword ptr [edx + 0x840]"), ("mov", "eax, dword ptr [edx + 0x50]"),
                          ("call", "dword ptr [eax + 0x444]"), ("call", "dword ptr [edx + 0x840]"),
                          ("cmp", "edx, 0x50"), ("je", "0x5721e0"), ("push", "0x48"), ("push", "0x10")])

    def test_the_empty_instrument_plays_549_without_a_key_hit_or_a_position_check(self):
        # PlayMusic2 saves the second sprite independently. The empty first sprite skips the single strike,
        # the instrument checks and the piano hit. Both practice branches keep the clapping phrase.
        self.assertEqual(self.at(0x52cd22, 0x52cd9b, 0x52cd9e, 0x605651, 0x60565a, 0x6059b6, 0x6059c1, 0x605a2f,
                                 0x605c06, 0x60656c, 0x606579, 0x607527, 0x6075c7),
                         [("add", "ecx, 0x5410"), ("mov", "edx, dword ptr [ebp + 0xc]"),
                          ("mov", "dword ptr [ecx + 0xc], edx"), ("cmp", "eax, dword ptr [0x7c8c10]"),
                          ("mov", "byte ptr [ebp - 0x20], cl"), ("mov", "edx, dword ptr [ebp - 0x20]"),
                          ("jne", "0x605a1f"), ("mov", "dword ptr [eax + 0x5420], 0x225"), ("jne", "0x605d61"),
                          ("mov", "edx, dword ptr [ebp - 0x20]"), ("jmp", "0x606662"),
                          ("mov", "dword ptr [eax + 0x5420], 0x225"), ("mov", "dword ptr [ecx + 0x5420], 0x225")])

    def test_stroking_an_instrumentalist_skips_the_ordinary_tickle_but_clapping_allows_it(self):
        # State 39 sets the guard for types 25 and 37 except during actions 549 and 504.
        # CheckForScrubbingOrTickling(true) checks the upper half. HandleTickling clears
        # the guard and returns before it can detach a held instrument.
        self.assertEqual(self.at(0x60563d, 0x605690, 0x6056a4, 0x6056b0, 0x6056b5, 0x6056bf, 0x6056c4, 0x6056ce,
                                 0x6056d0, 0x6056dc, 0x6056ef, 0x605702, 0x605704, 0x60570e),
                         [("cmp", "eax, 0x19"), ("cmp", "eax, 0x25"), ("jne", "0x6056b2"), ("je", "0x6056dc"),
                          ("cmp", "dword ptr [ecx + 0x5420], 0x225"), ("je", "0x6056dc"),
                          ("cmp", "dword ptr [edx + 0x5420], 0x1f8"), ("je", "0x6056dc"),
                          ("mov", "dword ptr [ebp - 0x178], 1"), ("mov", "dword ptr [ebp - 0x178], 0"),
                          ("mov", "byte ptr [eax + 0x51e0], cl"), ("je", "0x605714"), ("push", "1"),
                          ("call", "dword ptr [edx + 0x714]")])
        self.assertEqual(self.at(0x55b63d, 0x55b645, 0x55b64a, 0x55b651),
                         [("mov", "al, byte ptr [edx + 0x51e0]"), ("je", "0x55b656"),
                          ("mov", "byte ptr [ecx + 0x51e0], 0"), ("jmp", "0x55bb4c")])

    def test_state_39_s_entry(self):
        # PlayMusic2 keeps the rest of the shown action and enters state 39, which first checks for scrubbing or
        # tickling and reads the development stage in skill 2. The entry turns automatic talking off, clears the count
        # of the hand's events for the jam, notes the instrument's draw point, clears the emotion, its countdown and the
        # counts of the updates, and draws byte 0x760c at a percent below 25. At development stage 0 it keeps metascript
        # 536, or 537 for the Drum, at field 0x5420, draws the countdown as rand2(1, 10) and pushes the metascript.
        self.assertEqual(self.at(0x52cddb, 0x52cde1, 0x52cde6, 0x60570e, 0x605714, 0x60571e, 0x605724, 0x605737,
                                 0x605741, 0x60574a, 0x6058d4, 0x6058df, 0x6058e5, 0x6058ee, 0x6058fb, 0x605908,
                                 0x60592c, 0x605936, 0x605949, 0x605952, 0x605958, 0x605977, 0x605983, 0x605996,
                                 0x60599c, 0x60599e, 0x6059a0, 0x6059ab, 0x605a69),
                         [("call", "dword ptr [edx + 0x98]"), ("push", "0x27"), ("call", "0x5885da"),
                          ("call", "dword ptr [edx + 0x714]"), ("push", "2"), ("call", "dword ptr [edx + 0x624]"),
                          ("mov", "dword ptr [ebp - 0x14], eax"), ("push", "0"), ("call", "dword ptr [edx + 0x524]"),
                          ("mov", "dword ptr [eax + 0x7440], 0"), ("call", "dword ptr [edx + 0x40]"),
                          ("mov", "dword ptr [eax + 0x75d4], ecx"), ("mov", "dword ptr [eax + 0x75d8], edx"),
                          ("mov", "dword ptr [ecx + 0x7614], 0xffffffff"),
                          ("mov", "dword ptr [edx + 0x7618], 0xffffffff"), ("mov", "dword ptr [eax + 0x761c], 0"),
                          ("mov", "dword ptr [eax + 0x7564], 0"), ("call", "dword ptr [0x6c842c]"),
                          ("cmp", "edx, 0x19"), ("mov", "byte ptr [ecx + 0x760c], al"),
                          ("cmp", "dword ptr [ebp - 0x14], 0"), ("mov", "dword ptr [ebp - 0x180], 0x218"),
                          ("mov", "dword ptr [ebp - 0x180], 0x219"), ("mov", "dword ptr [ecx + 0x5420], edx"),
                          ("push", "0xa"), ("push", "1"), ("call", "0x4f9165"),
                          ("mov", "dword ptr [ecx + 0x7618], eax"), ("call", "dword ptr [eax + 0x8e8]")])
        # The entry attaches an interactor of toy type 25, the Drum, at universal ball 24.
        self.assertEqual(self.at(0x60563d, 0x605864, 0x605869, 0x605881, 0x60588b, 0x6058a1),
                         [("cmp", "eax, 0x19"), ("je", "0x6058a7"), ("mov", "edx, dword ptr [ecx + 0x540c]"),
                          ("push", "0x18"), ("call", "dword ptr [edx + 0x154]"), ("call", "dword ptr [edx + 0x49c]")])

    def test_the_drum_attaches_without_a_shift_sprite(self):
        # Drum.toy accepts a press on a character's control sprite with no shift sprite
        # (RunClicks, RVA 0x13e0–0x1678, covered by test_installed_toys).
        for offset, target in ((0x49c, 0x5d7cea), (0x4a8, 0x5d8114), (0x170, 0x4d5f6d), (0x174, 0x42d760)):
            self.assertEqual(self.slot(BABY_VTABLE, offset), target)
        # The landing and state 39 both pass false as argument 7 of AttachSprite and attach at ball 24.
        for address, call in ((0x60520c, 0x605238), (0x605875, 0x6058a1)):
            self.assertEqual(self.read(address, 14).hex(), "6a006a006a006aff6a006a006a18")
            self.assertEqual(self.at(call), [("call", "dword ptr [edx + 0x49c]")])
        # AttachSprite turns that byte into -1. SetControlSprite skips both shift modes (0 and 1).
        self.assertEqual(self.read(0x5d80bc, 16).hex(), "8b452025ff000000f7d81bc0f7d84850")
        self.assertEqual(self.at(0x5d80d8), [("call", "dword ptr [eax + 0x170]")])
        self.assertEqual(self.read(0x4d6003, 27).hex(), "8b450c8945d0837dd000740f837dd0010f84ba000000e904020000")
        # GetControlSprite returns +0x39ec. HandleUserTugging also requires the shift sprite at +0x39fc.
        self.assertEqual(self.at(0x42d76c, 0x55b12b, 0x55b16f),
                         [("mov", "ecx, dword ptr [eax + 0x39ec]"), ("call", "dword ptr [edx + 0x174]"),
                          ("mov", "edx, dword ptr [ecx + 0x39fc]")])
        self.assertEqual(self.read(0x55b17b, 14).hex(), "83bd60ffffff007505e94c040000")
        # AttachedToGrabbing, after DetachSprites, sets the holder and the hand position immediately.
        self.assertEqual(self.at(0x642f1e, 0x642f4b),
                         [("call", "dword ptr [edx + 0x290]"), ("call", "dword ptr [eax + 0x4c]")])

    def test_a_babys_piano_strike_replaces_the_key_and_restarts_the_release(self):
        # SetUsed and HitPiano call play_key directly even while the button is down, then set
        # the same timer. The installed Floor Piano module's own code is in test_installed_toys.
        self.assertEqual(self.at(0x633b7f, 0x633b87, 0x633ba9, 0x633bb1),
                         [("call", "0x63439e"), ("mov", "dword ptr [ecx + 0x45a4], 4"),
                          ("call", "0x63439e"), ("mov", "dword ptr [edx + 0x45a4], 4")])
        # PlaySoundIndex and the shared count precede the key and playing flag.
        self.assertEqual(self.at(0x6343c4, 0x6343cd, 0x6343d9, 0x63476c, 0x634775),
                         [("call", "dword ptr [edx + 0x380]"), ("mov", "ecx, dword ptr [eax + 0x45a0]"),
                          ("mov", "dword ptr [edx + 0x45a0], ecx"), ("mov", "dword ptr [ecx + 0x459c], eax"),
                          ("mov", "byte ptr [ecx + 0x4598], 1")])
        # Oberon calls RunClicks (sample the held key) before RunAlways and RunUpdate (release).
        self.assertEqual(self.at(0x5f32b4, 0x5f32cd, 0x5f32e7),
                         [("call", "dword ptr [edx]"), ("call", "dword ptr [edx + 4]"),
                          ("call", "dword ptr [edx + 8]")])

    def test_state_39_s_update(self):
        # Each update counts fields 0x7564 and 0x761c up, looks for partners to jam with, counts the countdown down
        # until it lies below 0 and, in the update that takes it from 0, takes the state's emotion away and gives a baby
        # at development stage 0 or 1 emotion 4 at priority 75 and strength 10 that stays (EmotionToken, VA 0x5a24f0:
        # decay type 2 and 1). It then asks HandleMusicalInstrumentTapped and pops, and a pop that shows a frame ends
        # the update.
        self.assertEqual(self.at(0x605bc7, 0x605bcd, 0x605bdc, 0x605be2, 0x605bf6, 0x605d64, 0x605d6b, 0x605d83,
                                 0x605d91, 0x605db5, 0x605db8, 0x605dbe, 0x605dc8, 0x605dca, 0x605dcc, 0x605dce,
                                 0x605dd0, 0x605e1e, 0x605e2d, 0x605e66, 0x605e6c, 0x606058, 0x60606a, 0x606079),
                         [("mov", "ecx, dword ptr [eax + 0x7564]"), ("add", "ecx, 1"),
                          ("mov", "ecx, dword ptr [eax + 0x761c]"), ("add", "ecx, 1"),
                          ("call", "dword ptr [edx + 0x704]"), ("cmp", "dword ptr [ecx + 0x7618], 0"),
                          ("jl", "0x606050"), ("sub", "edx, 1"), ("jne", "0x606050"),
                          ("call", "dword ptr [edx + 0x18]"), ("cmp", "dword ptr [ebp - 0x14], 0"),
                          ("cmp", "dword ptr [ebp - 0x14], 1"), ("push", "1"), ("push", "2"), ("push", "1"),
                          ("push", "0xa"), ("push", "0x4b"), ("push", "4"), ("call", "0x5a24f0"),
                          ("call", "dword ptr [eax + 0x10]"), ("mov", "dword ptr [ecx + 0x7614], eax"),
                          ("call", "dword ptr [edx + 0x6fc]"), ("call", "dword ptr [edx + 0x578]"),
                          ("jmp", "0x606710")])
        # It ends the step with status 4, and the update, for an instrument that a holder other than the baby holds
        # (GetSpriteHoldingSprite1) or whose draw point is no longer the one the entry noted at fields 0x75d4 and
        # 0x75d8.
        self.assertEqual(self.at(0x605c7e, 0x605c90, 0x605c95, 0x605cab, 0x605cae, 0x605cd1, 0x605cee, 0x605d05,
                                 0x605d18, 0x605d43, 0x605d59, 0x605d5c),
                         [("call", "dword ptr [edx + 0x444]"), ("cmp", "eax, dword ptr [ebp - 0x28]"), ("push", "4"),
                          ("call", "dword ptr [edx + 0x5c]"), ("jmp", "0x606710"), ("add", "eax, 0x75d4"),
                          ("call", "dword ptr [eax + 0x40]"), ("cmp", "eax, dword ptr [edx]"),
                          ("cmp", "eax, dword ptr [edx + 4]"), ("push", "4"), ("call", "dword ptr [eax + 0x5c]"),
                          ("jmp", "0x606710")])
        # The exit frees the baby to talk on its own and lets go of what it holds, DetachSprites(-1, 666).
        self.assertEqual(self.at(0x605a80, 0x605a8a, 0x605b89, 0x605b8e, 0x605b98),
                         [("push", "1"), ("call", "dword ptr [eax + 0x524]"), ("push", "0x29a"), ("push", "-1"),
                          ("call", "dword ptr [eax + 0x4a8]")])
        # Cue 4 turns the head to the instrument and cue 6 sounds it (ScriptSprite::IsCued, VA 0x4d4774,
        # Sprite_Piano::HitPiano, VA 0x633b97). A completed solo script ends the step with status 3 after more than
        # 420 updates at a percent draw below 3. Otherwise PickNextSoloMusicalScript runs and the state pushes and
        # pops the metascript at field 0x5420.
        self.assertEqual(self.at(0x6064b0, 0x6064b5, 0x60651f, 0x606525, 0x60652a, 0x60665d, 0x606675, 0x606683,
                                 0x60668d, 0x60668f, 0x6066a2, 0x6066b1, 0x6066c7, 0x6066ca, 0x6066cf, 0x6066e0,
                                 0x6066e9, 0x6066f8, 0x60670a),
                         [("push", "4"), ("call", "0x4d4774"), ("call", "dword ptr [eax + 0x13c]"), ("push", "6"),
                          ("call", "0x4d4774"), ("call", "0x633b97"), ("and", "ecx, 1"),
                          ("cmp", "dword ptr [edx + 0x7564], 0x1a4"), ("jle", "0x6066cc"),
                          ("call", "dword ptr [0x6c842c]"), ("cmp", "edx, 3"), ("push", "3"),
                          ("call", "dword ptr [edx + 0x5c]"), ("jmp", "0x606710"),
                          ("cmp", "dword ptr [eax + 0x54e8], 0"),
                          ("call", "dword ptr [edx + 0x700]"), ("mov", "ecx, dword ptr [eax + 0x5420]"),
                          ("call", "dword ptr [eax + 0x8e8]"), ("call", "dword ptr [eax + 0x578]")])
        # At development stage 0 in skill 2, PickNextSoloMusicalScript ends the step with status 3 after more than 140
        # updates of field 0x761c at percentChance(10), and otherwise takes metascript 536 or 537 again. HandleJamming
        # looks for partners in every 14th update, and UpdateJamSessionPartners finds them only at development stage 7.
        # HandleMusicalInstrumentTapped reads byte 0x51df, which a press on the played instrument sets, clears field
        # 0x761c and reads byte 0x760c.
        self.assertEqual(self.at(0x607378, 0x607382, 0x60739e, 0x6073ab, 0x6073b5, 0x6073b7, 0x6073c1, 0x6073d0,
                                 0x6073e6, 0x607407, 0x607410, 0x60765b, 0x60775b, 0x606976, 0x60698a, 0x60727c),
                         [("push", "2"), ("call", "dword ptr [eax + 0x624]"), ("cmp", "dword ptr [ebp - 4], 0"),
                          ("cmp", "dword ptr [eax + 0x761c], 0x8c"), ("jle", "0x6073ee"), ("push", "0xa"),
                          ("call", "dword ptr [edx + 0x394]"), ("push", "3"), ("call", "dword ptr [edx + 0x5c]"),
                          ("mov", "dword ptr [ebp - 0x20], 0x218"), ("mov", "dword ptr [ebp - 0x20], 0x219"),
                          ("mov", "ecx, 0xe"), ("cmp", "dword ptr [ebp - 0x10], 7"),
                          ("mov", "cl, byte ptr [eax + 0x51df]"), ("mov", "dword ptr [edx + 0x761c], 0"),
                          ("mov", "al, byte ptr [edx + 0x760c]")])
        # AlpoSprite::percentChance draws (rand() >> 2) % 100 below its argument.
        self.assertEqual(self.at(0x4113d7, 0x4113dd, 0x4113e1, 0x4113ea, 0x4113ed),
                         [("call", "dword ptr [0x6c842c]"), ("sar", "eax, 2"), ("mov", "ecx, 0x64"),
                          ("cmp", "edx, dword ptr [ebp + 8]"), ("setl", "al")])

    def test_jam_partners_are_stage_seven_musicians_and_the_hand_after_two_hits(self):
        # State 39 clears the hit counter. EventMusicalInstrument counts events with the cursor second.
        self.assertEqual(self.at(0x60574a, 0x53270b, 0x532714, 0x53271d, 0x532722, 0x532733, 0x532738, 0x53273e,
                                 0x532744),
                         [("mov", "dword ptr [eax + 0x7440], 0"), ("cmp", "dword ptr [eax + 4], 0xd"),
                          ("cmp", "dword ptr [ecx + 4], 0x11"), ("mov", "eax, dword ptr [edx + 0x24]"),
                          ("cmp", "eax, dword ptr [0x7c71a0]"), ("je", "0x53274a"),
                          ("mov", "eax, dword ptr [edx + 0x7440]"), ("add", "eax, 1"),
                          ("mov", "dword ptr [ecx + 0x7440], eax")])
        # RunUpdate's pointer starts 0x3b50 into the baby. Every 14th shell update removes a hand hit.
        self.assertEqual(self.at(0x587712, 0x587719, 0x58771e, 0x587722, 0x58772a, 0x587730, 0x587739,
                                 0x587745, 0x58774c, 0x587754),
                         [("mov", "eax, dword ptr [ecx + 0x67c]"), ("mov", "ecx, 0xe"), ("idiv", "ecx"),
                          ("jne", "0x58775e"), ("mov", "eax, dword ptr [edx + 0x38f0]"), ("sub", "eax, 1"),
                          ("mov", "dword ptr [ecx + 0x38f0], eax"), ("cmp", "dword ptr [edx + 0x38f0], 0"),
                          ("jge", "0x58775e"), ("mov", "dword ptr [eax + 0x38f0], 0")])
        # The Drum and the Floor Piano forward the playing baby to PushEvent for the baby's own notes.
        self.assertEqual(self.at(0x606558, 0x60655b, 0x606562, 0x6260cb, 0x6260d5, 0x606646, 0x606649, 0x60665d,
                                 0x633b9e, 0x633ba9, 0x6343fa, 0x634404),
                         [("mov", "ecx, dword ptr [ebp - 0x28]"), ("push", "ecx"), ("call", "0x626008"),
                          ("mov", "edx, dword ptr [ebp + 8]"), ("call", "0x5f4c66"),
                          ("mov", "edx, dword ptr [ebp - 0x28]"), ("push", "edx"), ("call", "0x633b97"),
                          ("mov", "eax, dword ptr [ebp + 0xc]"), ("call", "0x63439e"),
                          ("mov", "edx, dword ptr [ebp + 0xc]"), ("call", "0x5f4c66")])
        # A soloist or leader checks every 14 updates. A larger list calls ComposeAndStartANewJam.
        self.assertEqual(self.at(0x60763c, 0x607648, 0x60764f, 0x607654, 0x60765b, 0x607664, 0x607678, 0x60768d,
                                 0x607690, 0x6076bd),
                         [("cmp", "dword ptr [edx + 0x54e8], 0"), ("cmp", "dword ptr [eax + 0x54e8], 1"),
                          ("jne", "0x6076c3"), ("mov", "eax, dword ptr [ecx + 0x7564]"), ("mov", "ecx, 0xe"),
                          ("jne", "0x6076c3"), ("call", "dword ptr [edx + 0x708]"), ("cmp", "edx, dword ptr [ebp - 4]"),
                          ("jle", "0x6076c3"), ("call", "dword ptr [edx + 0x710]")])
        self.assertEqual(self.at(0x60775b, 0x60775f, 0x607828, 0x607847, 0x607850, 0x607854, 0x607863, 0x60786a,
                                 0x60798e, 0x607995, 0x607a02),
                         [("cmp", "dword ptr [ebp - 0x10], 7"), ("jge", "0x607766"), ("push", "2"),
                          ("call", "dword ptr [edx + 0x624]"), ("cmp", "dword ptr [ebp - 0x10], 7"),
                          ("jl", "0x607983"), ("cmp", "dword ptr [edx + 0x45b4], 0x27"), ("jne", "0x607983"),
                          ("cmp", "dword ptr [eax + 0x7440], 2"), ("jl", "0x607af0"),
                          ("mov", "edx, dword ptr [0x7c71a0]")])

    def test_jam_score_patterns_and_their_shared_starting_frame(self):
        # A piano in the group opens three more patterns. Skip a repeat and start the second score sooner.
        self.assertEqual(self.at(0x605850, 0x607de4, 0x607df4, 0x608041, 0x608044, 0x608054, 0x60806f, 0x608080,
                                 0x6080a6, 0x6080b0, 0x6080b6, 0x6080b8, 0x6080ba, 0x6080ca, 0x6080da, 0x6080e0),
                         [("mov", "dword ptr [edx + 0x54f8], 0xffffffff"), ("cmp", "eax, 0x25"),
                          ("mov", "byte ptr [ebp - 0x14], 1"), ("and", "eax, 3"), ("add", "eax, 2"),
                          ("idiv", "dword ptr [ebp - 0x34]"), ("cmp", "eax, dword ptr [ebp - 0x30]"),
                          ("add", "edx, 1"), ("mov", "dword ptr [eax + 0x54f8], 1"),
                          ("cmp", "dword ptr [ebp - 0x30], -1"), ("push", "0x50"), ("push", "0x1e"),
                          ("call", "0x4f9165"), ("mov", "dword ptr [ebp - 0x16c], 2"),
                          ("mov", "edx, dword ptr [ecx + 0x67c]"), ("add", "edx, dword ptr [ebp - 0x16c]")])
        self.assertEqual(struct.unpack("<5I", self.read(0x608bbb, 20)),
                         (0x608115, 0x608115, 0x60834e, 0x60834e, 0x608672))
        # Patterns 0 and 1 alternate turns. Pattern 1 with the hand alone gives each hit 25 frames.
        self.assertEqual(self.at(0x608115, 0x608117, 0x608133, 0x608135, 0x608169, 0x60816b, 0x60817d, 0x60817f,
                                 0x6081b4, 0x60829e, 0x6082d6),
                         [("push", "0xc"), ("push", "0xa"), ("push", "4"), ("push", "1"),
                          ("push", "0x10"), ("push", "5"), ("push", "0x32"), ("push", "0xc"),
                          ("mov", "dword ptr [ebp - 0x48], 0x19"),
                          ("mov", "dword ptr [ecx + eax*4 + 0x54fc], edx"), ("call", "0x4f9033")])
        # Patterns 2 and 3 use separate turn lengths for percussion and keys. The first note of
        # pattern 2 gets two range assignments. The second test also covers the third note.
        self.assertEqual(self.at(0x60834e, 0x608355, 0x608357, 0x608364, 0x608366, 0x608382, 0x608389, 0x60838b,
                                 0x608559, 0x60856a, 0x6085cd, 0x6085d4, 0x6085e6, 0x6085ff, 0x60860e, 0x608621),
                         [("mov", "dword ptr [ebp - 0x60], 0xa"), ("push", "3"), ("push", "1"),
                          ("push", "3"), ("push", "2"), ("mov", "dword ptr [ebp - 0x58], 3"),
                          ("push", "0x10"), ("push", "5"), ("and", "edx, 0x80000001"), ("push", "0x50"),
                          ("mov", "dword ptr [edx + eax*4 + 0x649c], ecx"), ("cmp", "dword ptr [ebp - 0x38], 1"),
                          ("mov", "dword ptr [edx + ecx*4 + 0x649c], 1"), ("and", "eax, 2"),
                          ("mov", "dword ptr [ecx + edx*4 + 0x649c], eax"), ("call", "0x4f9033")])
        # Pattern 4 runs the piano up and down, with percussion at every second to fourth beat.
        self.assertEqual(self.at(0x608672, 0x608674, 0x608681, 0x608683, 0x608690, 0x608692, 0x6087d6, 0x608842,
                                 0x608870, 0x60889f, 0x6088c5, 0x6088f7),
                         [("push", "0xa"), ("push", "8"), ("push", "4"), ("push", "2"), ("push", "0x64"),
                          ("push", "0x19"), ("idiv", "dword ptr [ebp - 0x74]"), ("and", "edx, 0x80000003"),
                          ("mov", "dword ptr [edx + ecx*4 + 0x649c], 0"),
                          ("mov", "dword ptr [edx + ecx*4 + 0x649c], 1"),
                          ("mov", "dword ptr [edx + ecx*4 + 0x649c], 2"), ("add", "eax, dword ptr [ebp - 0x7c]")])

    def test_jam_deadlines_select_strikes_rests_and_the_end_of_a_phrase(self):
        self.assertEqual(self.at(0x608c33, 0x608c55, 0x608c5b, 0x608c62, 0x608c68, 0x608c6a, 0x608c74, 0x608c82,
                                 0x608cae, 0x608ce3, 0x608cff, 0x608d08, 0x608d1b),
                         [("cmp", "dword ptr [eax + edx*4 + 0x54fc], -1"), ("mov", "eax, dword ptr [eax + 0x67c]"),
                          ("cmp", "eax, dword ptr [ecx + edx*4 + 0x54fc]"), ("jne", "0x608eac"),
                          ("push", "5"), ("push", "2"), ("call", "dword ptr [edx + 0x98]"),
                          ("call", "dword ptr [edx + 0xd4]"), ("cmp", "edx, dword ptr [0x7c71a0]"), ("push", "0x32"),
                          ("cmp", "dword ptr [eax + 0x743c], 5"), ("push", "0x223"), ("push", "0x222")])
        self.assertEqual(self.at(0x608dcf, 0x608dd4, 0x608dfc, 0x608e21, 0x608e46, 0x608e55, 0x608ec9, 0x608ee2,
                                 0x608ee5),
                         [("push", "0x212"), ("push", "0x210"), ("mov", "dword ptr [eax + 0x5420], 0x1f8"),
                          ("mov", "dword ptr [ecx + 0x5420], 0x206"), ("mov", "dword ptr [edx + 0x5420], 0x1f9"),
                          ("mov", "dword ptr [eax + 0x5420], 0x205"), ("mov", "dword ptr [eax + 0x5420], 0x20d"),
                          ("and", "ecx, 0xd"), ("add", "ecx, 0x204")])
        # Leaving state 39 ends the other babies' steps. At the end of a score the leader may stop.
        self.assertEqual(self.at(0x6063d0, 0x6063d9, 0x6063ef, 0x606408, 0x606424, 0x606440, 0x60644f, 0x60647f),
                         [("cmp", "dword ptr [eax + 0x45b4], 0x27"), ("push", "3"),
                          ("call", "dword ptr [edx + 0x5c]"), ("call", "dword ptr [edx + 0x70c]"),
                          ("cmp", "dword ptr [ecx + 0x54e8], 1"), ("cmp", "edx, 0x19"), ("push", "3"),
                          ("call", "dword ptr [eax + 0x710]")])

    def test_a_jam_pops_a_due_strike_before_cues_and_skips_the_solo_timeout(self):
        # State 39 saves whether a jam is active. It checks the cues after the jam step, then tests the same
        # byte to skip the entire solo tail, including the 420-update check, the next script and the pop.
        self.assertEqual(self.at(0x6062ce, 0x6062d5, 0x6062d8, 0x6062e6, 0x606408, 0x60641b, 0x6064b0, 0x606525,
                                 0x606662, 0x60666c, 0x606675, 0x606683),
                         [("cmp", "dword ptr [eax + 0x54e8], 0"), ("setg", "cl"),
                          ("mov", "byte ptr [ebp - 0x1c], cl"), ("je", "0x6064b0"),
                          ("call", "dword ptr [edx + 0x70c]"), ("jne", "0x6064b0"), ("push", "4"), ("push", "6"),
                          ("mov", "eax, dword ptr [ebp - 0x1c]"), ("jne", "0x606710"), ("and", "ecx, 1"),
                          ("cmp", "dword ptr [edx + 0x7564], 0x1a4")])
        # PickNextJamMusicalScript keeps the completion bit. A due strike pushes, advances and pops only if
        # the last action finished. A rest just pushes and returns. With no beats left a follower that finished
        # its action pushes GetNearestActionForCorePose(0).
        self.assertEqual(self.at(0x608c21, 0x608c24, 0x608c62, 0x608e71, 0x608e86, 0x608e8c, 0x608e96, 0x608ea4,
                                 0x608eac, 0x608eb7, 0x608f06, 0x608f0c),
                         [("and", "eax, 1"), ("mov", "byte ptr [ebp - 8], al"), ("jne", "0x608eac"),
                          ("call", "dword ptr [edx + 0x8e8]"), ("mov", "dword ptr [edx + 0x743c], ecx"),
                          ("mov", "eax, dword ptr [ebp - 8]"), ("je", "0x608eaa"),
                          ("call", "dword ptr [eax + 0x578]"), ("mov", "ecx, dword ptr [ebp - 8]"),
                          ("je", "0x608f0c"), ("call", "dword ptr [eax + 0x8e8]"), ("mov", "al, 1")])
        self.assertEqual(self.at(0x60642b, 0x606485, 0x60648a, 0x60648f, 0x606491, 0x60649b, 0x6064aa),
                         [("jne", "0x606487"), ("jmp", "0x6064b0"), ("and", "ecx, 1"), ("je", "0x6064b0"),
                          ("push", "0"), ("call", "dword ptr [eax + 0x994]"), ("call", "dword ptr [edx + 0x8e8]")])

    def test_the_drum_docks_and_attaches_at_universal_ball_24_and_beats_on_the_strike_frames(self):
        self.assertEqual(self.at(0x6067c0, 0x6067ea, 0x60680f, 0x606819, 0x60684e,
                                 0x60685b, 0x60687b, 0x6068a0, 0x605881, 0x60588b, 0x6058a1),
                         [("call", "dword ptr [edx + 0x40]"), ("call", "dword ptr [edx + 0x424]"),
                          ("push", "0x18"), ("call", "dword ptr [edx + 0x154]"), ("push", "0x21b"),
                          ("call", "dword ptr [edx + 0x8e8]"), ("call", "dword ptr [eax + 0x578]"),
                          ("push", "3"), ("push", "0x18"), ("call", "dword ptr [edx + 0x154]"),
                          ("call", "dword ptr [edx + 0x49c]")])
        self.assertEqual(int.from_bytes(self.read(0x794694 + 24 * 4, 4), "little"), 122)
        # InitBabySprite sets controller 0x34 to 100. UpdateFudgers subtracts
        # 0x33 to select group one, then calls MorphAddedBallz for that group.
        self.assertEqual(self.at(0x5837d0, 0x5837d2, 0x5837d7, 0x5837e3, 0x5837ea,
                                 0x4e6f16, 0x4e6f35, 0x4e6f56, 0x4e6f9e, 0x4e7023),
                         [("push", "0x64"), ("mov", "eax, 0x34"), ("imul", "eax, eax, 0xb8"),
                          ("lea", "ecx, [ecx + eax + 0x1d0]"), ("call", "0x4ae3f7"),
                          ("mov", "dword ptr [ebp - 4], 0x34"), ("sub", "ecx, 0x33"),
                          ("mov", "eax, dword ptr [edx + ecx*4 + 0xb9c]"),
                          ("lea", "ecx, [eax + edx + 0x1d0]"), ("call", "0x48488c")])
        self.assertEqual(self.at(0x6059d5, 0x6059da, 0x6059df, 0x605a48, 0x606562, 0x6074ce, 0x6074d3, 0x607507),
                         [("push", "0x212"), ("push", "0x210"), ("call", "0x4f8f5f"),
                          ("add", "ecx, 0x221"), ("call", "0x626008"), ("push", "0x212"),
                          ("push", "0x210"), ("add", "eax, 0x219")])

    def test_the_saved_music_stage_selects_the_key_range_and_solo_actions(self):
        self.assertEqual(self.at(0x6059c3, 0x6059ef, 0x605a48, 0x6065c0, 0x6065df, 0x6065e1, 0x6065e3,
                                 0x6065e5, 0x60664a, 0x60664c, 0x60664e, 0x633bb1, 0x633f1e, 0x633f30),
                         [("cmp", "dword ptr [ebp - 0x14], 1"), ("mov", "dword ptr [ebp - 0x184], 0x1f9"),
                          ("add", "ecx, 0x221"), ("cmp", "dword ptr [ecx + 0x5420], 0x1f9"),
                          ("push", "5"), ("push", "4"), ("push", "3"), ("call", "0x4f8f9a"),
                          ("push", "7"), ("push", "1"), ("call", "0x4f9165"),
                          ("mov", "dword ptr [edx + 0x45a4], 4"), ("cmp", "dword ptr [eax + 0xa54], 1"),
                          ("call", "0x63430c")])
        self.assertEqual(self.at(0x605ed9, 0x605edb, 0x605f86, 0x605f88, 0x605f90, 0x607533, 0x60754f,
                                 0x60755b, 0x607574, 0x607577, 0x6075e0),
                         [("push", "0x64"), ("push", "0x14"), ("push", "8"), ("push", "5"),
                          ("call", "0x4f9033"), ("push", "0x32"), ("mov", "dword ptr [eax + 0x5420], 0x1f9"),
                          ("push", "0x50"), ("and", "eax, 0xc"), ("add", "eax, 0x218"), ("add", "edx, 0x221")])

    def test_hits_on_the_current_instrument_restart_one_timer_and_can_advance_a_beginner(self):
        self.assertEqual(self.at(0x5308c6, 0x5308cc, 0x5308e9, 0x5308f8, 0x530906, 0x606058, 0x606976,
                                 0x60698a, 0x606994, 0x606e8f, 0x606e95, 0x606eb4, 0x606eb6, 0x606ec6,
                                 0x606ee1, 0x606ef7, 0x606f0d, 0x606f23, 0x606f45, 0x606fc7, 0x606fcd, 0x606fec),
                         [("cmp", "dword ptr [ebp - 0x2c], 0xd"), ("cmp", "dword ptr [ebp - 0x2c], 0x11"),
                          ("mov", "edx, dword ptr [ecx + 0x540c]"), ("cmp", "eax, dword ptr [ebp - 0x210]"),
                          ("mov", "byte ptr [ecx + 0x51df], 1"), ("call", "dword ptr [edx + 0x6fc]"),
                          ("mov", "cl, byte ptr [eax + 0x51df]"), ("mov", "dword ptr [edx + 0x761c], 0"),
                          ("cmp", "dword ptr [ebp - 0x10], 1"), ("cmp", "dword ptr [ebp - 0x14], 1"),
                          ("push", "0x14"), ("push", "1"), ("push", "2"), ("call", "dword ptr [edx + 0x628]"),
                          ("cmp", "dword ptr [eax + 0x5420], 0x210"), ("cmp", "dword ptr [ecx + 0x5420], 0x212"),
                          ("cmp", "dword ptr [edx + 0x5420], 0x1f9"), ("cmp", "dword ptr [eax + 0x5420], 0x1f8"),
                          ("call", "dword ptr [edx + 0x98]"), ("call", "dword ptr [edx + 0x8e8]"),
                          ("push", "0x14"), ("push", "4")])
        self.assertEqual(self.at(0x606a0f, 0x606bf7, 0x606e73, 0x607286, 0x6072c4, 0x6072e5, 0x6072fb),
                         [("push", value) for value in ("0x12", "5", "4", "5", "0x4b", "0xe", "0x50")])
        # BabySoundType 18, 5 and 14 select actions directly. Type 4 draws a curious sound.
        self.assertEqual([self.slot(0x434ee4, (kind - 1) * 4) for kind in (18, 5, 14, 4)],
                         [0x434e98, 0x434d9f, 0x434e5c, 0x434d83])
        self.assertEqual(self.at(0x434e9b, 0x434da2, 0x434e5f, 0x434d8b),
                         [("mov", "dword ptr [edx + 0x7518], 0x6f"), ("mov", "dword ptr [edx + 0x7518], 0x17"),
                          ("mov", "dword ptr [ecx + 0x7518], 0x17b"), ("call", "dword ptr [edx + 0x5d0]")])
        self.assertEqual(self.slot(BABY_VTABLE, 0x5d0), 0x43584c)
        self.assertEqual(self.at(0x435853, 0x435855, 0x435857, 0x435859, 0x43585b, 0x43585d),
                         [("push", "0x19")] + [("push", "0x16")] * 4 + [("call", "0x4f9033")])

    def test_practice_checks_grasp_after_picking_the_phrase_and_skips_the_roll_on_exit(self):
        self.assertEqual(self.at(0x607378, 0x607382, 0x60738b, 0x607395, 0x6073e9, 0x607423, 0x607429,
                                 0x607442, 0x607444, 0x60744e, 0x6074a4, 0x607585, 0x60758b,
                                 0x6075a4, 0x6075b0, 0x6075ef, 0x6075f5, 0x60760e, 0x60761a),
                         [("push", "2"), ("call", "dword ptr [eax + 0x624]"), ("push", "3"),
                          ("call", "dword ptr [edx + 0x624]"), ("jmp", "0x607620"),
                          ("cmp", "dword ptr [ebp - 8], 1"), ("push", "0x19"), ("push", "1"), ("push", "2"),
                          ("call", "dword ptr [edx + 0x628]"), ("jmp", "0x607620"),
                          ("cmp", "dword ptr [ebp - 8], 1"), ("push", "0xa"), ("push", "4"),
                          ("call", "dword ptr [edx + 0x628]"), ("cmp", "dword ptr [ebp - 8], 7"), ("push", "0x1e"),
                          ("push", "7"), ("call", "dword ptr [edx + 0x628]")])

    def test_only_the_floor_piano_and_the_drum_are_noisy(self):
        # Of the installed toy modules only the Floor Piano and the Drum call SetAdjValue (slot +0x23c) with adjective
        # 34, NiceNoisy, as the last argument they push, so they are the only toys goal 22 answers.
        import capstone
        import pefile
        decoder = capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_32)
        decoder.skipdata = True
        found = set()
        for path in sorted((Path(GAME_DIR) / "Resource/Toyz").glob("*.toy")):
            module = pefile.PE(str(path), fast_load=True)
            base = module.OPTIONAL_HEADER.ImageBase
            for section in module.sections:
                if not section.Characteristics & 0x20000000:
                    continue
                code = list(decoder.disasm(section.get_data(), base + section.VirtualAddress))
                for index, instruction in enumerate(code):
                    if instruction.mnemonic == "call" and instruction.op_str.endswith("+ 0x23c]"):
                        pushes = [ins.op_str for ins in code[max(0, index - 8):index] if ins.mnemonic == "push"]
                        if pushes and pushes[-1] == "0x22":
                            found.add(path.name)
        self.assertEqual(found, {"Drum.toy", "Floor Piano.toy"})


@unittest.skipUnless(GAME_DIR, "Set BABYZ_GAME_DIR to rebuilt Babyz files or an installation.")
class RebuiltPlayMusicTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        game = Path(GAME_DIR)
        module = PeFile(game / "Resource/BabyzRez.dll")
        specs = command_table(script_source(game))
        cls.master = ScpFile(module.get("SCP", "BABY"), specs)
        cls.sources = [("BABY", cls.master), ("CU", ScpFile(module.get("SCP", "CU"), specs))]

    def test_metascript_536_sits_without_the_cue_that_sounds_the_instrument(self):
        # Metascript 536 looks at the instrument with cue 4 and plays action 3, and 537, the Drum's, action 2. Neither
        # carries cue 6, and neither action carries a cue: they are single sequences of frames, action 3 in state 4.
        self.assertIn(536, MUSIC_METASCRIPTS)
        scripts = metascripts(self.sources, (536, 537))
        for name, action in (("536", 3), ("537", 2)):
            script, = scripts[name]
            self.assertEqual(script[0], ["cueCode1", 4])
            self.assertEqual({op[1] for op in script if op[0] == "playAction2"}, {action})
            self.assertEqual({op[1] for op in script if op[0] == "cueCode1"}, {4})
        for action in (2, 3):
            self.assertEqual({tuple(ins.command for ins in self.master.scripts[offset].instructions)
                              for offset in self.master.actions[action].scripts}, {("startPos", "sequence2", "endPos")})
        self.assertEqual((self.master.actions[3].start_state, self.master.actions[3].end_state), (4, 4))

    def test_the_partner_uses_the_clapping_and_resting_actions_in_state_52(self):
        self.assertEqual(metascripts(self.sources, (549,))["549"], [
            [["startBlockLoop1", ["rand2", 1, 2]], ["playAction2", 547, 1], ["playAction2", 546, 1],
             ["playAction2", 504, ["rand2", 1, 4]], ["playAction2", 525, ["rand2", 0, 1]], ["endBlock0"],
             ["cueCode1", 23], ["playAction2", 546, 1], ["playAction2", 525, ["rand2", 0, 2]]]])
        for number in (504, 525):
            action = self.master.actions[number]
            self.assertEqual((action.start_state, action.end_state), (52, 52))

    def test_the_drum_strike_and_alignment_frames(self):
        groups, scripts, names, align = drum_groups(self.sources, self.master)
        self.assertEqual(set(scripts), {"537", "540", "544", "546", "547"})
        self.assertEqual(set(names), {"528", "529", "530"})
        self.assertEqual([(a, b, len(frames)) for _, a, b, frames in groups],
                         [(55, 55, 10), (55, 55, 14), (55, 55, 10), (4, 3, 26)])
        self.assertEqual([f for *_, frames in groups for f, mask, *_ in frames if mask & 64], [5839, 5849])
        self.assertEqual(groups[-1][-1][align][0], 1576)

    def test_the_floor_piano_solo_actions_and_cues(self):
        groups, scripts, names, commands = piano_groups(self.sources, self.master)
        self.assertEqual({key: len(value) for key, value in scripts.items()},
                         {"545": 1, "546": 7, "547": 3, "548": 1})
        self.assertEqual([group[1:3] for group in groups[:2]], [(4, 53), (53, 4)])
        self.assertEqual(set(names), {"505", "516", "517", "518"})
        self.assertEqual([f for *_, frames in groups for f, mask, *_ in frames if mask & 64], [1040, 1049, 1058])
        self.assertEqual(commands, {f"{n}-0": [(1, "cue24", 50)] for n in (505, 517, 518)})


if __name__ == "__main__":
    unittest.main()
