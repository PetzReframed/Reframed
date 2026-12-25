"""Compare the baby's eyelids with the stock appearances, scripts and live frames.

Set BABYZ_GAME_DIR to the rebuilt files or an installation. With Babyz.exe present the installation checks
also decode the instructions documented under "The eyelids" in docs/babyz/live-drawing.md.
"""
import json
import os
from pathlib import Path
import struct
import subprocess
import unittest

from server.petz.assets import PeFile, lnz_sections
from server.petz.scp import ScpFile, command_table
from tests.babyz.test_doll_drawing import NODE, ROOT
from tools.babyz.baby_appearance import baby_eyelashes
from tools.babyz.entry_animation import BLINK_ACTIONS, layered_action
from tools.babyz.baby_model import house_form
from tools.babyz.program import script_source

GAME_DIR = os.environ.get("BABYZ_GAME_DIR")
IMAGE_BASE = 0x400000
BABY_VTABLE = 0x6ce744
SET_AIM_TARGET = 0x4ae505
# Each eye routine's slot and address, and what it aims the closures and the slants at: a closure of a number, or of
# (base, end), base + trunc((end - base) * level / 100), and a slant, or None where the routine leaves it.
ROUTINES = {"reset": (0x10c, 0x4dad43, 20, 0), "normal": (0x110, 0x4dbc50, (32, 60), 15),
            "closed": (0x114, 0x4dbd2a, 100, None), "wide": (0x118, 0x4dbd6f, 20, 26),
            "sad": (0x11c, 0x4dbdec, (44, 60), 46), "mean": (0x120, 0x4dbe92, (30, 60), -40),
            "pleased": (0x124, 0x4dbf38, (50, 60), 20)}
# Where the baby's states call them.
CALLS = {"reset": (0x560f3c, 0x5ce307, 0x5ce3d0, 0x5ced7d),
         "normal": (0x40476b, 0x40478a, 0x53a927, 0x53bc2e, 0x53bd0c, 0x564d0b, 0x588b0c, 0x58b651, 0x59eb23,
                    0x59f60a, 0x5c845f, 0x5c84fc, 0x5cce79, 0x5cd31b, 0x5cde3e),
         "closed": (0x404737, 0x52f0a0, 0x53c8f0, 0x564ccc, 0x58b632, 0x5a0b15, 0x5c84bd),
         "wide": (0x404759, 0x4db9e8, 0x5cde63), "sad": (0x4046f3, 0x52f0bf, 0x56bf62, 0x5cde82),
         "mean": (0x404715, 0x56bf3a), "pleased": (0x5cd33a,)}
# Draws every frame of a converted form with its irises left out, and answers the eyes whose shown pixels closed lids
# leave open, at any slant a lid can have, and the number of eyes looked at.
COVER = """
import {readFileSync} from "node:fs";
const {drawBabyFrame, liveFrameAttributes} = await import(process.argv[1]);
const {drawnEyes} = await import(process.argv[2]);
const form = {...JSON.parse(readFileSync(0, "utf8")), origin: [0, 0]}, open = [];
let eyes = 0;
for (const number of Object.keys(form.frames)) {
  for (const turn of [0, 64, -20]) {
    const basis = liveFrameAttributes(form, number, {}, turn)["data-eye-basis"].split(" ");
    const [up, across] = basis.map(row => row.split(",").map(Number));
    const picture = drawBabyFrame(form, number, null, turn), [left, top] = picture.bounds;
    for (const eye of picture.irises) {
      eyes++;
      for (const slant of [0, 15, 46, -40]) {
        const lids = {leftClosure: 100, rightClosure: 100, leftSlant: slant, rightSlant: slant};
        const {upper} = drawnEyes({half: eye.half, left: eye.eye === 35, up, across, turn, iris: [0, 0]}, lids).lids;
        const covered = new Set(upper.flatMap(([x, y, width]) =>
          Array.from({length: width}, (_, step) => `${x + step + eye.eyeX},${y + eye.eyeY}`)));
        const shown = eye.clip.reduce((count, seen, at) => count + (seen &&
          !covered.has(`${left + at % picture.width},${top + Math.floor(at / picture.width)}`) ? 1 : 0), 0);
        if (shown) open.push([number, turn, eye.eye, slant, shown]);
      }
    }
  }
}
console.log(JSON.stringify({eyes, open}));
"""


@unittest.skipUnless(GAME_DIR and (Path(GAME_DIR) / "Babyz.exe").is_file(),
                     "Set BABYZ_GAME_DIR to the Babyz installation to compare the eyelids with Babyz.exe.")
class InstalledEyelidTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        import capstone
        cls.exe = PeFile(Path(GAME_DIR) / "Babyz.exe")
        cls.decoder = capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_32)

    def read(self, address, size):
        offset = self.exe.rva_offset(address - IMAGE_BASE, size)
        return self.exe.data[offset:offset + size]

    def same(self, rows):
        """Each (address, mnemonic, operands) row decodes as written."""
        found = [next(self.decoder.disasm(self.read(row[0], 15), row[0])) for row in rows]
        self.assertEqual([(item.address, item.mnemonic, item.op_str) for item in found], rows)

    def aims(self, address):
        """The targets an eye routine gives the fudgers, by fudger type: the number it pushes, or the closure it keeps
        in its local and how far its level takes that."""
        code = self.decoder.disasm(self.read(address, 0x120), address)
        targets, base, end, pushed, fudger, moved = {}, None, None, None, None, None
        for item in code:
            if item.mnemonic == "ret":
                return targets
            if item.mnemonic == "mov" and item.op_str.startswith("dword ptr [ebp - 4], 0x"):
                base = int(item.op_str.split(", ")[1], 16)
            elif item.mnemonic == "mov" and item.op_str.split(", ")[1].startswith("0x"):
                moved = int(item.op_str.split(", ")[1], 16)
            elif (item.mnemonic, item.op_str) == ("sub", "eax, dword ptr [ebp - 4]"):
                end = moved
            elif item.mnemonic == "imul" and item.op_str.endswith(", 0xb8"):
                fudger = moved
            elif item.mnemonic == "push":
                pushed = item.op_str
            elif item.mnemonic == "call" and item.op_str == hex(SET_AIM_TARGET):
                targets[fudger] = (base, end) if pushed.startswith("e") else int(pushed, 0)
        self.fail(f"{address:#x} has no end")

    def test_each_expression_aims_the_lids_of_both_eyes(self):
        for name, (slot, address, closure, slant) in ROUTINES.items():
            with self.subTest(name):
                self.assertEqual(struct.unpack("<I", self.read(BABY_VTABLE + slot, 4))[0], address)
                # Types 15 and 16 are the closures and 17 and 18 the slants.
                self.assertEqual(self.aims(address),
                                 {15: closure, 16: closure} | ({} if slant is None else {17: slant, 18: slant}))

    def test_the_states_call_the_expressions_through_their_slots(self):
        for name, addresses in CALLS.items():
            for address in addresses:
                with self.subTest(name, address=hex(address)):
                    self.same([(address, "call", f"dword ptr [edx + {ROUTINES[name][0]:#x}]")])

    def test_all_three_entry_actions_request_sad_lids_once(self):
        self.same([
            # The third value after the sprite arguments is zero for goal 8.
            (0x5862a2, "push", "0"),
            (0x5862f6, "push", "8"),
            (0x586302, "call", "0x5a9f57"),
            (0x5a9f7c, "mov", "eax, dword ptr [ebp + 0x38]"),
            (0x5a9f7f, "push", "eax"),
            (0x5a9fc5, "call", "0x5a8d60"),
            (0x5a8e7d, "mov", "ecx, dword ptr [ebp + 0x34]"),
            (0x5a8e80, "mov", "dword ptr [eax + 0x30], ecx"),
            # Goal 8 passes it to plan 10 which tests it only at status 0.
            (0x545cc9, "mov", "eax, dword ptr [edx + 0x30]"),
            (0x545ccc, "mov", "dword ptr [ecx + 0x70], eax"),
            (0x56bf0a, "cmp", "dword ptr [eax + 0x34], 0"),
            (0x56bf0e, "jne", "0x56bf68"),
            (0x56bf45, "cmp", "dword ptr [eax + 0x30], 0"),
            (0x56bf49, "jne", "0x56bf68"),
            (0x56bf62, "call", "dword ptr [edx + 0x11c]"),
        ])

    def test_locomotion_reopens_only_two_fully_closed_eyes_when_awake(self):
        self.assertEqual(struct.unpack("<I", self.read(BABY_VTABLE + 0x418, 4))[0], 0x58e202)
        self.same([
            (0x560eff, "je", "0x5615ec"),
            (0x560f0d, "call", "dword ptr [eax + 0x418]"),
            (0x560f1a, "jne", "0x560f42"),
            (0x560f1f, "cmp", "dword ptr [ecx + 0x3914], 0x64"),
            (0x560f26, "jne", "0x560f42"),
            (0x560f2b, "cmp", "dword ptr [edx + 0x3910], 0x64"),
            (0x560f32, "jne", "0x560f42"),
            (0x560f3c, "call", "dword ptr [edx + 0x10c]"),
        ])

    def test_an_eye_gets_its_lids_from_its_closure_its_slant_and_the_turn(self):
        self.same([
            # The closure of the second ball of [Eyes] and of the first, from 0 through 100, and 1 for 0.
            (0x48e467, "mov", "eax, dword ptr [edx + 0x98]"), (0x48e478, "mov", "edx, dword ptr [ecx + 0x94]"),
            (0x48e52c, "mov", "dword ptr [ebp - 0x144], 0x64"), (0x48e536, "mov", "dword ptr [ebp - 0x148], 0"),
            (0x48e916, "cmp", "dword ptr [ebp - 0x44], 0"), (0x48e91c, "mov", "dword ptr [ebp - 0x44], 1"),
            # The up and the across row, and the two limits of the eyes' inclination, counted four times.
            (0x48e8d4, "call", "0x48e2a7"), (0x48e911, "call", "0x48e2a7"), (0x48ea34, "shl", "ecx, 2"),
            (0x48ea52, "cmp", "dword ptr [ebp - 0xf0], 0x40"), (0x48eb02, "cmp", "dword ptr [ebp - 0xf0], 0xc0"),
            # The slant, turned round for the first eye, and the largest that leans with the head.
            (0x48ed24, "mov", "ecx, dword ptr [eax + 0x84]"), (0x48ed35, "mov", "eax, dword ptr [edx + 0x88]"),
            (0x48ed3b, "neg", "eax"), (0x48ed87, "cmp", "eax, 9"), (0x48ed8a, "jg", "0x48ef77"),
            (0x48ef34, "fild", "dword ptr [ebp - 0x2d8]"), (0x48ef3a, "fdiv", "dword ptr [0x6caf08]"),
            (0x48ef40, "fdiv", "dword ptr [0x6caf04]"), (0x48ef55, "fadd", "dword ptr [ebp - 0x100]"),
            # The lower lid: the color of key ball 0, its angle and half the height, at least 2.
            (0x48f42d, "mov", "ecx, 0x80"), (0x48f43a, "mov", "dword ptr [ebp - 0x158], 0x6e"),
            (0x48f491, "mov", "edx, 0xffffff80"), (0x48f49e, "mov", "dword ptr [ebp - 0x160], 0xffffff92"),
            (0x48f4fb, "mov", "eax, dword ptr [edx + eax + 0xa88]"),
            (0x48f51a, "mov", "ecx, dword ptr [edx + eax*4 + 0x1d860]"),
            (0x48f55e, "mov", "dword ptr [ebp - 0x168], 2"), (0x48f5ae, "call", "0x4a5b8b"),
            # The upper lid's color, [256 Eyelid Color].
            (0x48f5bf, "mov", "edx, dword ptr [ecx + 0x42a0]"), (0x48f5ea, "call", "0x4a5b8b"),
            # The side's: the turn of the body and of the head, its limits, its two parts and its angle.
            (0x48f805, "mov", "eax, dword ptr [edx + 0x40]"), (0x48f811, "mov", "edx, dword ptr [ecx + 0x54]"),
            (0x48f865, "mov", "dword ptr [ebp - 0xcc], 0x28"), (0x48f86f, "mov", "dword ptr [ebp - 0xe0], 0x78"),
            (0x48f879, "mov", "dword ptr [ebp - 0xd8], 0x32"), (0x48f883, "mov", "dword ptr [ebp - 0xc0], 8"),
            (0x48f97a, "mov", "eax, 0x40"), (0x48f99f, "mov", "ecx, dword ptr [ebp - 0xc8]"),
            (0x48f9a5, "cmp", "ecx, dword ptr [ebp - 0xd8]"), (0x48f9ab, "jle", "0x48fa14"),
            (0x48f9ea, "mov", "edx, 0x40"), (0x48fa39, "and", "edx, 0xffffff80"), (0x48fa3c, "add", "edx, 0x40"),
            (0x48fa49, "call", "0x4a5b8b")])
        self.assertEqual(struct.unpack("<3f", self.read(0x6caf00, 12)), (1, 5000, 128))

    def test_a_blink_shuts_both_lids_and_opens_them_as_the_second_eyes_was(self):
        self.same([
            # Shut: the closure of the second eye is kept, both go to 100, and two or three updates are counted.
            (0x5d87ba, "cmp", "dword ptr [eax + 0x459c], 0"), (0x5d8952, "mov", "edx, dword ptr [ecx + 0x3914]"),
            (0x5d8958, "mov", "dword ptr [eax + 0x45a4], edx"), (0x5d8961, "mov", "dword ptr [eax + 0x3914], 0x64"),
            (0x5d896e, "mov", "dword ptr [ecx + 0x3910], 0x64"), (0x5d897e, "sar", "eax, 2"),
            (0x5d8981, "and", "eax, 0x80000001"), (0x5d898d, "add", "eax, 2"),
            (0x5d8993, "mov", "dword ptr [edx + 0x459c], eax"),
            # Opened: both as the kept one, and 30 to 129 updates are counted.
            (0x5d87e6, "mov", "dword ptr [eax + 0x3914], edx"), (0x5d87f8, "mov", "dword ptr [eax + 0x3910], edx"),
            (0x5d8804, "sar", "eax, 2"), (0x5d8808, "mov", "ecx, 0x64"), (0x5d880f, "add", "edx, 0x1e"),
            (0x5d8815, "mov", "dword ptr [eax + 0x459c], edx")])
        # The states' scripts step the fudgers, by slot 0x198 of the baby's vtable.
        self.same([(0x4e4dfc, "call", "dword ptr [edx + 0x198]")])
        self.assertEqual(struct.unpack("<I", self.read(BABY_VTABLE + 0x198, 4))[0], 0x4e5b6b)

    def test_a_blink_asks_for_a_yawn_a_burp_or_a_hiccup(self):
        self.same([
            # Opened, with the hiccups, byte 0x46dc: type 9, then twice the count at percentChance(50), and the hiccups
            # end at percentChance(5) or asleep.
            (0x5d884e, "mov", "cl, byte ptr [eax + 0x46dc]"), (0x5d885a, "push", "9"),
            (0x5d8864, "call", "dword ptr [eax + 0x5b8]"), (0x5d886a, "push", "0x32"), (0x5d888c, "shl", "ecx, 1"),
            (0x5d8897, "push", "5"), (0x5d88b8, "call", "dword ptr [edx + 0x418]"),
            (0x5d88ca, "mov", "byte ptr [eax + 0x46dc], 0"),
            # Without them, type 2 for brain value 1, the fullness, of 98 or more at percentChance(10), awake.
            (0x5d88df, "mov", "eax, 1"), (0x5d88fd, "call", "dword ptr [edx + 0xc]"), (0x5d8900, "cmp", "eax, 0x62"),
            (0x5d8903, "jl", "0x5d8947"), (0x5d8905, "push", "0xa"), (0x5d8926, "call", "dword ptr [edx + 0x418]"),
            (0x5d8937, "push", "2"), (0x5d8941, "call", "dword ptr [edx + 0x5b8]"),
            # Shut: awake, a percentChance of brain value 3, then type 3 and rand2(10, 30) at percentChance(80), and
            # type 15 and rand2(2, 4) x 14 otherwise.
            (0x5d89d3, "mov", "ecx, 3"), (0x5d89f1, "call", "dword ptr [edx + 0xc]"),
            (0x5d89ff, "call", "dword ptr [edx + 0x418]"), (0x5d8a15, "push", "eax"),
            (0x5d8a1e, "call", "dword ptr [edx + 0x394]"), (0x5d8a65, "push", "0x50"), (0x5d8a7c, "je", "0x5d8aa7"),
            (0x5d8a80, "push", "3"), (0x5d8a90, "push", "0x1e"), (0x5d8a92, "push", "0xa"),
            (0x5d8a94, "call", "0x4f9165"), (0x5d8aa9, "push", "0xf"), (0x5d8ab9, "push", "4"), (0x5d8abb, "push", "2"),
            (0x5d8ac5, "imul", "eax, eax, 0xe"), (0x5d8acb, "mov", "dword ptr [ecx + 0x459c], eax"),
            # The block of HandleBiorhythms gives the hiccups at percentChance(1) and percentChance(30), awake.
            (0x55ac16, "push", "1"), (0x55ac35, "push", "0x1e"), (0x55ac62, "call", "dword ptr [edx + 0x418]"),
            (0x55ac77, "mov", "byte ptr [eax + 0x46dc], 1"),
            # RequestBabyVocalization gives types 2, 3, 9 and 15 actions 350, 481, 353 and 482.
            (0x434d62, "mov", "dword ptr [ecx + 0x7518], 0x15e"), (0x434d74, "mov", "dword ptr [edx + 0x7518], 0x1e1"),
            (0x434df4, "mov", "dword ptr [eax + 0x7518], 0x161"),
            (0x434e6e, "mov", "dword ptr [edx + 0x7518], 0x1e2")])
        # The baby's slots for the request, AreWeAsleep and percentChance, and the request's cases of the four types.
        for slot, address in ((0x5b8, 0x434d05), (0x418, 0x58e202), (0x394, 0x4113d0)):
            self.assertEqual(struct.unpack("<I", self.read(BABY_VTABLE + slot, 4))[0], address)
        self.assertEqual([struct.unpack("<I", self.read(0x434ee4 + 4 * (kind - 1), 4))[0] for kind in (2, 3, 9, 15)],
                         [0x434d5f, 0x434d71, 0x434df1, 0x434e6b])

    def test_the_lashes_follow_the_upper_lid_and_come_after_their_brows(self):
        self.same([
            # DrawEyeball keeps the upper lid's angle and height with the eye's square, in the block of the second ball
            # of [Eyes] or in the first one's.
            (0x48e50f, "mov", "edx, dword ptr [ecx + 0xac4]"), (0x48e529, "mov", "byte ptr [ebp - 0x4c], cl"),
            (0x48f606, "add", "edx, 0xd950"), (0x48f6a1, "mov", "dword ptr [eax + 0x34], ecx"),
            (0x48f6ad, "mov", "dword ptr [edx + 0x38], eax"), (0x48f6c7, "add", "eax, 0xd910"),
            (0x48f761, "mov", "dword ptr [ecx + 0x34], edx"), (0x48f76d, "mov", "dword ptr [eax + 0x38], ecx"),
            # It fills the upper lid from the block it then keeps, and reads the angle back after the fill, which
            # XFillCircleEx turns round to 128 - a in the block for a lid.
            (0x48f5e0, "mov", "dword ptr [ebp - 0xc], edx"), (0x48f5e3, "lea", "eax, [ebp - 0x40]"),
            (0x48f5ea, "call", "0x4a5b8b"), (0x48f69e, "mov", "ecx, dword ptr [ebp - 0xc]"),
            (0x4a5ef4, "mov", "ecx, 0x80"), (0x4a5ef9, "sub", "ecx, dword ptr [eax + 0x34]"),
            (0x4a5efd, "call", "0x4f8c16"), (0x4a5f08, "mov", "dword ptr [edx + 0x34], eax"),
            # DisplayBallzFrame counts each marked ball it passes. It draws a side's lashes after the lines drawn after
            # the ball at which the count is complete, and a side not drawn by then after the last ball.
            (0x48d1a2, "mov", "al, byte ptr [edx + 0x8c]"), (0x48d1d5, "mov", "dl, byte ptr [ecx + 0x311]"),
            (0x48dcc1, "call", "0x48bbe4"), (0x48dcfc, "mov", "eax, dword ptr [ecx + 0x598]"),
            (0x48dd02, "cmp", "eax, dword ptr [edx + 0x5a0]"), (0x48dd3e, "add", "ecx, 0xd950"),
            (0x48dd4d, "call", "0x48fa56"), (0x48dd6f, "mov", "byte ptr [ecx + 0x5a8], 1"),
            (0x48ddab, "mov", "edx, dword ptr [eax + 0x59c]"), (0x48ddb1, "cmp", "edx, dword ptr [ecx + 0x5a4]"),
            (0x48ddec, "add", "eax, 0xd910"), (0x48ddfa, "call", "0x48fa56"),
            (0x48de1d, "mov", "byte ptr [eax + 0x5a9], 1"), (0x48de6e, "call", "0x48fa56"),
            (0x48dedc, "call", "0x48fa56"),
            # DrawEyelashes: nothing without a color, the place of the lashes, the middle a pixel to the left, a half
            # rounded toward zero, the reach from the lid's height and its sine and cosine, the turns that show each
            # side, the steps of the spread, the angles of the line and of a lash, the cosine of the spread, the share
            # of the lid's height and its limits, and the line.
            (0x48fa72, "cmp", "dword ptr [ecx + 0x22a88], 0"), (0x48fac3, "mov", "ecx, 0xc8"),
            (0x48fb0b, "test", "ah, 0x41"), (0x48fb93, "sub", "edx, 1"),
            (0x48fc6d, "sub", "eax, dword ptr [ecx + 0x38]"), (0x48fc70, "add", "eax, 3"),
            (0x48fc79, "imul", "eax, dword ptr [ecx*4 + 0x7c4e90]"),
            (0x48fcac, "imul", "eax, dword ptr [ecx*4 + 0x7c5294]"),
            (0x48fcd7, "mov", "eax, dword ptr [edx + 0x40]"), (0x48fce0, "mov", "edx, dword ptr [ecx + 0x54]"),
            (0x48fd22, "cmp", "dword ptr [ebp - 0x10], -0x2d"), (0x48fd28, "cmp", "dword ptr [ebp - 0x10], 0x3c"),
            (0x48fd3b, "cmp", "dword ptr [ebp - 0x10], -0x3c"), (0x48fd41, "cmp", "dword ptr [ebp - 0x10], 0x2d"),
            (0x48fd7f, "idiv", "esi"), (0x48fdfb, "add", "ecx, 0x40"), (0x48ffe3, "lea", "ecx, [edx + eax + 0x40]"),
            (0x490050, "imul", "ecx, dword ptr [eax*4 + 0x7c5394]"), (0x49007c, "sub", "eax, 0x7f"),
            (0x4900e1, "imul", "eax, eax, 0xc8"), (0x4900fa, "sub", "ecx, 0x1c"), (0x490100, "mov", "edx, 0x64"),
            (0x49010b, "cmp", "dword ptr [ebp - 0x64], -0x64"), (0x490118, "cmp", "dword ptr [ebp - 0x64], 0x64"),
            (0x49012e, "fdiv", "qword ptr [0x6c9df0]"), (0x4902bd, "call", "0x4a5f7e")])
        # The divisor of the middle, the tables' unit, the percent, the half that rounds and zero.
        self.assertEqual([struct.unpack("<d", self.read(address, 8))[0]
                          for address in (0x6caf10, 0x6c8a50, 0x6c9df0, 0x6cae98, 0x6c8bc8)], [2, 256, 100, 0.5, 0])


@unittest.skipUnless(GAME_DIR, "Set BABYZ_GAME_DIR to rebuilt Babyz files or an installation.")
class RebuiltEyelidTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.game = Path(GAME_DIR)
        cls.module = PeFile(cls.game / "Resource/BabyzRez.dll")

    def test_each_layered_blink_action_has_one_recording_per_script(self):
        sources = [("BABY", ScpFile(self.module.get("SCP", "BABY"), command_table(script_source(self.game))))]
        for action in BLINK_ACTIONS:
            scripts = layered_action(action, sources)
            self.assertTrue(scripts and all(len(sounds) == 1 for _, sounds in scripts), action)

    def test_the_stock_appearance_colors_its_lids_and_only_the_girls_have_lashes(self):
        master = lnz_sections(self.module.get("LNZ", "BABYMASTER"))
        self.assertEqual([row.split(",")[0].split()[0] for row in master["key balls"][:1]], ["63"])
        self.assertEqual(master["eyes"][0].replace(",", " ").split()[:2], ["36", "35"])
        self.assertEqual(lnz_sections(self.module.get("LNZ", "CU"))["256 eyelid color"][0].split()[0], "48")
        lashes = {resource.name for resource in self.module.resources
                  if resource.kind == "LNZ" and b"\n[Eyelash Info]" in self.module.get("LNZ", resource.name)}
        self.assertEqual(lashes, {"AG", "AGX", "BG", "BGX", "BRG", "BRGX", "WG", "WGX"})
        # Each girl's lashes convert, so a saved girl's page draws them (babyz/live-drawing.md#the-lashes).
        for name in sorted(lashes):
            with self.subTest(name):
                read = baby_eyelashes(lnz_sections(self.module.get("LNZ", name)), ["#000000"] * 256)
                self.assertTrue(read and all(read["brows"]))

    @unittest.skipUnless(NODE, "Node.js draws the baby's live frames with web/babyz/live-models.mjs")
    def test_closed_lids_cover_both_eyes_of_every_live_frame(self):
        form = house_form(self.game)
        modules = [(ROOT / "web/babyz" / name).as_uri() for name in ("live-models.mjs", "eyes.mjs")]
        done = subprocess.run([NODE, "--input-type=module", "-e", COVER, *modules], input=json.dumps(form), cwd=ROOT,
                              capture_output=True, text=True, check=True, timeout=900)
        answer = json.loads(done.stdout)
        self.assertGreater(answer["eyes"], len(form["frames"]))
        self.assertEqual(answer["open"], [])


if __name__ == "__main__":
    unittest.main()
