"""Compare the traced locomotion of the baby with a supplied Babyz installation (babyz/autonomous-play.md#locomotion).

Run with `BABYZ_GAME_DIR` set: `python -m unittest tests.babyz.test_installed_locomotion`. The pages do not move the
baby yet. Each case decodes the instructions at the addresses that the locomotion section of the documentation cites,
so a different build fails instead of passing silently.
"""
import os
from pathlib import Path
import struct
import unittest

from server.petz.assets import PeFile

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

    def test_the_closet_detour(self):
        # A baby overlapping the closet whose bottom lies more than 10 below the baby's aims beside its target.
        self.assertEqual(self.at(0x561e9e), [("cmp", "edx, 0xa")])
        # Sprite_Case::create_case_type_instance keeps the closet that the detour avoids.
        self.assertEqual(self.at(0x680eb3), [("mov", "dword ptr [0x7c905c], eax")])
        self.assertEqual(self.at(0x5621f2, 0x5621f8, 0x562256, 0x56225c),
                         [("fld", "qword ptr [0x6ce220]"), ("fdiv", "qword ptr [0x6caf10]"),
                          ("fld", "qword ptr [0x6ce220]"), ("fdiv", "qword ptr [0x6ce240]")])
        self.assertEqual((self.double(0x6ce220), self.double(0x6caf10), self.double(0x6ce240)),
                         (3.141592653589793, 2.0, 4.0))
        self.assertEqual(self.at(0x5623ec, 0x562448), [("mov", "dword ptr [ebp - 0x1f4], 0xc8"),
                                                       ("mov", "dword ptr [ebp - 0x1f8], 0x64")])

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
        self.assertEqual(self.at(0x5630ac, 0x5630ee, 0x563104, 0x56317f),
                         [("mov", "edx, dword ptr [ecx + 0x39fc]"), ("push", "4"), ("call", "dword ptr [edx + 0x5c]"),
                          ("mov", "dword ptr [ecx + 0x4668], 0x180")])
        # A crawler: 72 beyond 200 in mode other than 9 without the tired draw, otherwise 15 at 99 percent and 71.
        self.assertEqual(self.at(0x56319e, 0x5631ad, 0x5631c6, 0x5631e5, 0x5631f4, 0x5631f6),
                         [("cmp", "dword ptr [ebp - 0x154], 0xc8"), ("cmp", "dword ptr [eax + 0x462c], 9"),
                          ("mov", "dword ptr [ebp - 0x378], 0x48"), ("cmp", "edx, 0x63"), ("and", "al, 0xc8"),
                          ("add", "eax, 0x47")])
        # A baby that cannot crawl plays 432.
        self.assertEqual(self.at(0x56320d), [("mov", "dword ptr [ebp - 0x37c], 0x1b0")])

    def test_turning_in_place(self):
        # A turn of more than 30 at a distance between field 0x46b0 and twice it, or mode 11, enters state 45.
        self.assertEqual(self.at(0x5632d7, 0x563305, 0x56331b, 0x563330, 0x563347, 0x56335c),
                         [("cmp", "dword ptr [eax + 0x462c], 0xb"), ("cmp", "dword ptr [ebp - 0x380], 0x1e"),
                          ("cmp", "ecx, dword ptr [eax + 0x46b0]"), ("shl", "eax, 1"),
                          ("mov", "dword ptr [ecx + 0x7618], edx"), ("push", "0x2d")])
        # State 45 plays action 363 or 364 by the turn's sign, or 584 with a control sprite, and returns to state 33.
        self.assertEqual(self.at(0x5636c6, 0x5636c9, 0x56370d, 0x5637b2),
                         [("setle", "al"), ("add", "eax, 0x16b"), ("add", "edx, 0x248"), ("push", "0x21")])
        # The rotation fudger at field 0x1d0, named "rotation".
        self.assertEqual(self.at(0x4d0f52, 0x4d0f62, 0x4d0f69),
                         [("push", "0x786f38"), ("lea", "ecx, [ecx + eax + 0x1d0]"), ("call", "0x4ae3e2")])
        self.assertEqual(self.read(0x786f38, 9), b"rotation\x00")
        # XBallz::MoveFrameRect moves the rectangle by the change in the frame's projected top-left.
        self.assertEqual(self.at(0x485102), [("push", "ebp")])


if __name__ == "__main__":
    unittest.main()
