"""Compare the baby's facial layers with the stock animation scripts and frames.

Set BABYZ_GAME_DIR to rebuilt files or an installation. With Babyz.exe present the installation checks
also decode the instructions documented under "The layers" in docs/babyz/live-drawing.md.
"""
import base64
import json
import os
from pathlib import Path
import re
import struct
import unittest

from server.petz.assets import PeFile, lnz_sections
from server.petz.scp import ScpFile, command_table
from server.petz.textures import indexed_bitmap
from tools.babyz.baby_model import layer_frames
from tools.babyz.entry_animation import (BLINK_ACTIONS, CRY_REQUESTS, FACE_LAYERS, HOLD_VOCAL, POOP_LAYERED,
                                         TABLE_CRY_VOCAL, TICKLE_GIGGLES, VOCAL_ACTIONS, face_poses, layered_poses)
from tools.babyz.kitchen_preview import KITCHEN_MODULE
from tools.babyz.pose_preview import entry_pose_view
from tools.babyz.program import script_source

GAME_DIR = os.environ.get("BABYZ_GAME_DIR")
IMAGE_BASE = 0x400000
BABY_VTABLE = 0x6ce744
# The scripts BabySprite::GetBabyLayerScript gives each layer type, as (intro, loop, outro). Types 11 and 17 hold one
# script.
LAYER_SCRIPTS = {0: (297, 299, 298), 1: (320, 321, 322), 2: (244, 245, 246), 3: (323, 324, 325), 4: (300, 301, 302),
                 5: (303, 304, 305), 6: (326, 327, 328), 7: (311, 313, 312), 8: (314, 315, 316), 9: (237, 296, 307),
                 10: (308, 309, 310), 11: (264, 264, 264), 12: (317, 318, 319), 13: (306, 238, 239),
                 14: (329, 330, 331), 15: (241, 242, 243), 16: (332, 333, 334), 17: (345, 345, 345),
                 18: (338, 339, 340)}
# The frames the scripts of each layer type show: the frame all of them are measured from, then the first frame of the
# intro, the one frame the loop shows six times and the last frame of the outro. The intro runs to the loop's frame and
# the outro from it. The one script of types 11 and 17 shows its frame six times.
LAYER_RUNS = {0: (615, 615, 621, 625), 1: (615, 615, 618, 615), 2: (626, 626, 629, 626), 3: (626, 626, 631, 636),
              4: (637, 637, 642, 637), 5: (604, 604, 610, 614), 6: (659, 659, 664, 669), 7: (4906, 4766, 4770, 4766),
              8: (4906, 4827, 4833, 4839), 9: (4906, 4779, 4785, 4791), 10: (4906, 4840, 4846, 4852),
              11: (4906, 4792, 4792, 4792), 12: (4906, 4866, 4872, 4878), 13: (4906, 4792, 4798, 4792),
              14: (4906, 4805, 4811, 4815), 15: (4906, 4753, 4757, 4753), 16: (4906, 4818, 4823, 4826),
              17: (4906, 4792, 4792, 4792), 18: (4906, 4659, 4664, 4659)}


def run(first, last):
    """The frames from `first` through `last`, in either direction."""
    step = 1 if last >= first else -1
    return tuple(range(first, last + step, step))


FACE_SCRIPTS = {script: (reference, frames) for kind, (reference, first, held, last) in LAYER_RUNS.items()
                for script, frames in zip(LAYER_SCRIPTS[kind], ((held,) * 6,) * 3 if first == held == last
                                          else (run(first, held), (held,) * 6, run(held, last)))}
# The scripts that hold the master's actions for a baby: the master's and one child's.
CHILDREN = ("CU", "CR", "SH")


def moves(text):
    """The moves a packed layer frame holds, by ball."""
    return {ball: tuple(move) for ball, *move in struct.iter_unpack("<B3b", base64.b64decode(text))}


class FaceLayerInputs(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.module = PeFile(Path(GAME_DIR) / "Resource/BabyzRez.dll")
        cls.commands = command_table(script_source(Path(GAME_DIR)))

    def sources(self, child):
        master = ScpFile(self.module.get("SCP", "BABY"), self.commands)
        return [("BABY", master), (child, ScpFile(self.module.get("SCP", child), self.commands))]


@unittest.skipUnless(GAME_DIR and (Path(GAME_DIR) / "Babyz.exe").is_file(),
                     "Set BABYZ_GAME_DIR to the Babyz installation to compare the baby's layers with Babyz.exe.")
class InstalledFaceLayerTests(FaceLayerInputs):
    @classmethod
    def setUpClass(cls):
        import capstone
        super().setUpClass()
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

    def same(self, rows):
        """Each (address, mnemonic, operands) row decodes as written."""
        self.assertEqual(self.at(*(row[0] for row in rows)), [row[1:] for row in rows])

    def slot(self, table, offset):
        return struct.unpack("<I", self.read(table + offset, 4))[0]

    def words(self, address, count):
        return list(struct.unpack(f"<{count}I", self.read(address, 4 * count)))

    def returned(self, address):
        """What the case at `address` leaves in EAX: a value it moves there, 0 by XOR or -1 by OR."""
        (mnemonic, operands), = self.at(address)
        if (mnemonic, operands) == ("xor", "eax, eax"):
            return 0
        if (mnemonic, operands) == ("or", "eax, 0xffffffff"):
            return -1
        self.assertEqual((mnemonic, operands[:5]), ("mov", "eax, "), hex(address))
        return int(operands[5:], 0)

    def switch(self, index_bytes, jump_table, cases):
        """What a switch over the scripts 237 to 345 returns for each, through its index bytes and jump table."""
        jumps = self.words(jump_table, cases)
        return [self.returned(jumps[index]) for index in self.read(index_bytes, 109)]

    def layer_scripts(self, address):
        """What the case of GetBabyLayerScript at `address` returns, as (intro, loop, outro): one script for every
        part, or the intro for part 0, the outro for part 2 and the loop for any other."""
        rows = []
        for instruction in self.decoder.disasm(self.read(address, 0x30), address):
            rows.append((instruction.address, instruction.mnemonic, instruction.op_str))
            if rows[0][1] == "mov" or len(rows) == 9:
                break
        if rows[0][1] == "mov":
            script = int(rows[0][2].removeprefix("eax, "), 0)
            return script, script, script
        self.assertEqual([row[1] for row in rows], ["cmp", "jne", "mov", "jmp", "cmp", "jne", "mov", "jmp", "mov"])
        self.assertEqual((rows[0][2], rows[4][2]), ("dword ptr [ebp + 0xc], 0", "dword ptr [ebp + 0xc], 2"))
        self.assertEqual((rows[1][2], rows[5][2]), (hex(rows[4][0]), hex(rows[8][0])))
        intro, outro, loop = (int(rows[at][2].removeprefix("eax, "), 0) for at in (2, 6, 8))
        return intro, loop, outro

    def code(self):
        """The section that holds BabySprite::SetAnimLayer, as (the address of its first byte, its bytes)."""
        start, size, offset = next(section for section in self.exe.sections
                                   if 0 <= 0x404692 - IMAGE_BASE - section[0] < section[1])
        return IMAGE_BASE + start, self.exe.data[offset:offset + size]

    def imported(self, thunk):
        """The name of the import that the jump at `thunk` leads to."""
        (mnemonic, operands), = self.at(thunk)
        self.assertEqual((mnemonic, operands[:11]), ("jmp", "dword ptr ["), hex(thunk))
        entry = self.words(int(operands[11:-1], 0), 1)[0]
        return self.read(IMAGE_BASE + entry + 2, 16).split(b"\0")[0].decode("ascii")

    def test_the_mouth_and_the_brows_each_keep_a_token_on_a_layered_slot_of_their_own(self):
        # InitBabySprite sets the sprite up in mode 0, the fifth argument, which gives it five layered slots.
        self.same([(0x582845, "push", "0"), (0x582847, "push", "0x768c"), (0x582869, "call", "0x4d0a59"),
                   (0x4d0c0e, "mov", "edx, dword ptr [ebp + 0x18]"), (0x4d0c14, "cmp", "dword ptr [ebp - 0x40], 0"),
                   (0x4d0c18, "je", "0x4d0c91"), (0x4d0cae, "mov", "dword ptr [ecx + 0x33ec], 5"),
                   (0x4d0ce7, "ret", "0x14")])
        # BabyLayerToken::Init(slot, script): the slot at +4, the script asked for at +8 and the script that plays
        # at +0xc.
        self.same([(0x404674, "mov", "ecx, dword ptr [ebp + 8]"), (0x404677, "mov", "dword ptr [eax + 4], ecx"),
                   (0x40467d, "mov", "eax, dword ptr [ebp + 0xc]"), (0x404680, "mov", "dword ptr [edx + 8], eax"),
                   (0x404686, "mov", "edx, dword ptr [ebp + 0xc]"), (0x404689, "mov", "dword ptr [ecx + 0xc], edx"),
                   (0x40468f, "ret", "8")])
        # InitBabySprite appends three tokens of 16 bytes to the list at 0x74c0: Init(0, -1), which plays nothing, the
        # mouth's Init(1, GetBabyLayerScript(11, 1)) and the brows' Init(2, GetBabyLayerScript(2, 1)).
        self.same([(0x585236, "push", "-1"), (0x585238, "push", "0"), (0x58523d, "call", "0x40466a"),
                   (0x585248, "add", "eax, 0x74c0"), (0x58528c, "shl", "ecx, 4"), (0x5852c9, "call", "0x4045ea"),
                   (0x5852ce, "push", "1"), (0x5852d0, "push", "0xb"), (0x5852e0, "call", "dword ptr [edx + 0x590]"),
                   (0x5852e6, "push", "eax"), (0x5852e7, "push", "1"), (0x5852ec, "call", "0x40466a"),
                   (0x5852f7, "add", "eax, 0x74c0"), (0x585378, "call", "0x4045ea"),
                   (0x58537d, "push", "1"), (0x58537f, "push", "2"), (0x58538f, "call", "dword ptr [edx + 0x590]"),
                   (0x585395, "push", "eax"), (0x585396, "push", "2"), (0x58539b, "call", "0x40466a"),
                   (0x5853a6, "add", "eax, 0x74c0"), (0x585427, "call", "0x4045ea")])
        self.assertEqual({name: (token["slot"], token["rest"]) for name, token in FACE_LAYERS.items()},
                         {"mouth": (1, 11), "brows": (2, 2)})

    def test_a_layer_type_asks_its_token_for_the_loop_of_the_type(self):
        self.assertEqual(self.slot(BABY_VTABLE, 0x58c), 0x404692)
        self.same([
            # BabySprite::SetAnimLayer: a type up to 24 takes its case through the index bytes at 0x4047e8.
            (0x40469b, "mov", "dword ptr [ebp - 4], 0xffffffff"), (0x4046a8, "cmp", "dword ptr [ebp - 0x10], 0x18"),
            (0x4046ac, "ja", "0x404792"), (0x4046b7, "mov", "cl, byte ptr [edx + 0x4047e8]"),
            (0x4046bd, "jmp", "dword ptr [ecx*4 + 0x4047c8]"),
            # Two cases name token 1 or token 2 ...
            (0x4046c4, "mov", "dword ptr [ebp - 4], 1"), (0x4046cb, "jmp", "0x404794"),
            (0x4046d0, "mov", "dword ptr [ebp - 4], 2"), (0x4046d7, "jmp", "0x404794"),
            # ... whose script asked for becomes GetBabyLayerScript(type, 1), the loop of the type.
            (0x404797, "shl", "eax, 4"), (0x40479d, "mov", "edx, dword ptr [ecx + 0x74c0]"),
            (0x4047a8, "push", "1"), (0x4047aa, "mov", "eax, dword ptr [ebp + 8]"),
            (0x4047b6, "call", "dword ptr [edx + 0x590]"), (0x4047bf, "mov", "dword ptr [ecx + 8], eax"),
            (0x4047c5, "ret", "4")])
        cases = self.words(0x4047c8, 8)
        tokens = [{0x4046c4: 1, 0x4046d0: 2}.get(cases[index]) for index in self.read(0x4047e8, 25)]
        # Types 0 to 6 are the brows', on token 2, and types 7 to 18 the mouth's, on token 1. InitBabySprite gives
        # each token the slot of its own number.
        self.assertEqual(tokens, [2] * 7 + [1] * 12 + [None] * 6)
        for name, token in FACE_LAYERS.items():
            with self.subTest(name):
                self.assertEqual({tokens[kind] for kind in token["types"]}, {token["slot"]})
        # Types 19 to 24 set the eyelids and no token: EyesNormal, EyesClosed, EyesWideOpen, EyesSad and EyesMean with
        # the tired level, and EyesNormal with 100.
        self.assertEqual([cases[index] for index in self.read(0x4047e8 + 19, 6)],
                         [0x404773, 0x404720, 0x404742, 0x4046dc, 0x4046fe, 0x404761])
        self.same([(0x40477b, "call", "dword ptr [edx + 0x9d8]"), (0x40478a, "call", "dword ptr [edx + 0x110]"),
                   (0x404728, "call", "dword ptr [edx + 0x9d8]"), (0x404737, "call", "dword ptr [edx + 0x114]"),
                   (0x40474a, "call", "dword ptr [edx + 0x9d8]"), (0x404759, "call", "dword ptr [edx + 0x118]"),
                   (0x4046e4, "call", "dword ptr [edx + 0x9d8]"), (0x4046f3, "call", "dword ptr [edx + 0x11c]"),
                   (0x404706, "call", "dword ptr [edx + 0x9d8]"), (0x404715, "call", "dword ptr [edx + 0x120]"),
                   (0x404761, "push", "0x64"), (0x40476b, "call", "dword ptr [edx + 0x110]")])
        for offset, target in ((0x110, 0x4dbc50), (0x114, 0x4dbd2a), (0x118, 0x4dbd6f), (0x11c, 0x4dbdec),
                               (0x120, 0x4dbe92), (0x9d8, 0x59872f)):
            self.assertEqual(self.slot(BABY_VTABLE, offset), target, hex(offset))

    def test_each_layer_type_has_an_intro_a_loop_and_an_outro(self):
        self.assertEqual([self.slot(BABY_VTABLE, offset) for offset in (0x590, 0x594, 0x598)],
                         [0x404801, 0x404b33, 0x404c00])
        # BabySprite::GetBabyLayerScript(type, part): a type above 18 gives -1.
        self.same([(0x404810, "cmp", "dword ptr [ebp - 8], 0x12"), (0x404814, "ja", "0x404ade"),
                   (0x40481d, "jmp", "dword ptr [ecx*4 + 0x404ae7]"), (0x404ade, "or", "eax, 0xffffffff"),
                   (0x404ae4, "ret", "8")])
        scripts = {kind: self.layer_scripts(case) for kind, case in enumerate(self.words(0x404ae7, 19))}
        self.assertEqual(scripts, LAYER_SCRIPTS)
        for name, token in FACE_LAYERS.items():
            with self.subTest(name):
                self.assertEqual({kind: scripts[kind] for kind in token["types"]}, token["types"])
        # GetBabyLayerPartForScript gives 0 for an intro, 1 for a loop and 2 for an outro, by the script less 237, and
        # 1 for any other script. The script of a type of one script is a loop.
        self.same([(0x404b45, "sub", "ecx, 0xed"), (0x404b4e, "cmp", "dword ptr [ebp - 8], 0x6c"),
                   (0x404b52, "ja", "0x404b78"), (0x404b59, "mov", "dl, byte ptr [eax + 0x404b93]"),
                   (0x404b5f, "jmp", "dword ptr [edx*4 + 0x404b83]"), (0x404b78, "mov", "eax, 1")])
        # GetBabyLayerTypeForScript gives the type that holds the script, and -1 for any other script.
        self.same([(0x404c12, "sub", "ecx, 0xed"), (0x404c1b, "cmp", "dword ptr [ebp - 8], 0x6c"),
                   (0x404c1f, "ja", "0x404cb9"), (0x404c2a, "mov", "dl, byte ptr [eax + 0x404d12]"),
                   (0x404c30, "jmp", "dword ptr [edx*4 + 0x404cc2]"), (0x404cb9, "or", "eax, 0xffffffff")])
        parts, kinds = [1] * 109, [-1] * 109
        for kind, (intro, loop, outro) in LAYER_SCRIPTS.items():
            for part, script in enumerate((intro, loop, outro)):
                kinds[script - 237] = kind
                parts[script - 237] = 1 if intro == loop else part
        self.assertEqual(self.switch(0x404b93, 0x404b83, 4), parts)
        self.assertEqual(self.switch(0x404d12, 0x404cc2, 20), kinds)

    def test_a_token_whose_slot_has_no_frame_left_gets_its_next_script(self):
        for offset, target in ((0x6a4, 0x404d7f), (0xa8, 0x4d86ae), (0xcc, 0x4d88a3), (0x8ec, 0x58bb98)):
            self.assertEqual(self.slot(BABY_VTABLE, offset), target, hex(offset))
        self.same([
            # BabySprite::PerformAnimLayering: each token with a script asked for and a script that plays, once
            # GetLayeredFramesRemaining(its slot) is 0.
            (0x404d9e, "mov", "edx, dword ptr [ecx + 0x74c4]"), (0x404dc2, "cmp", "dword ptr [eax + ecx + 8], -1"),
            (0x404ddc, "cmp", "dword ptr [eax + ecx + 0xc], -1"), (0x404df6, "mov", "ecx, dword ptr [eax + ecx + 4]"),
            (0x404e03, "call", "dword ptr [eax + 0xa8]"), (0x404e0b, "jne", "0x40502a"),
            # The script that plays is kept while it is the one asked for.
            (0x404e2f, "mov", "eax, dword ptr [eax + ecx + 0xc]"), (0x404e33, "cmp", "eax, dword ptr [esi + edx + 8]"),
            (0x404e37, "je", "0x404ff2"),
            # Otherwise: the part of the script that plays, its type and the type of the script asked for.
            (0x404e4c, "mov", "ecx, dword ptr [eax + ecx + 0xc]"), (0x404e59, "call", "dword ptr [eax + 0x594]"),
            (0x404e5f, "mov", "dword ptr [ebp - 8], eax"), (0x404e71, "mov", "ecx, dword ptr [eax + ecx + 0xc]"),
            (0x404e7e, "call", "dword ptr [eax + 0x598]"), (0x404e84, "mov", "dword ptr [ebp - 0x10], eax"),
            (0x404e96, "mov", "ecx, dword ptr [eax + ecx + 8]"), (0x404ea3, "call", "dword ptr [eax + 0x598]"),
            (0x404ea9, "mov", "dword ptr [ebp - 0xc], eax"),
            # For script 264 or 345, the types of one script, a loop counts as an outro and an intro as a loop.
            (0x404ebb, "cmp", "dword ptr [eax + ecx + 0xc], 0x108"),
            (0x404ed4, "cmp", "dword ptr [eax + ecx + 0xc], 0x159"), (0x404f01, "cmp", "dword ptr [ebp - 8], 1"),
            (0x404f07, "mov", "dword ptr [ebp - 8], 2"), (0x404f10, "cmp", "dword ptr [ebp - 8], 0"),
            (0x404f16, "mov", "dword ptr [ebp - 8], 1"),
            (0x404f23, "cmp", "dword ptr [ebp - 0x30], 0"), (0x404f27, "je", "0x404fc0"),
            (0x404f2d, "cmp", "dword ptr [ebp - 0x30], 1"), (0x404f31, "je", "0x404f3e"),
            (0x404f33, "cmp", "dword ptr [ebp - 0x30], 2"), (0x404f37, "je", "0x404f90"),
            # A loop: ResetLayeredAction(slot), then the outro of the loop's own type.
            (0x404f5a, "call", "dword ptr [eax + 0xcc]"), (0x404f74, "push", "2"),
            (0x404f76, "mov", "ecx, dword ptr [ebp - 0x10]"), (0x404f82, "call", "dword ptr [eax + 0x590]"),
            (0x404f8b, "mov", "dword ptr [ecx + 0xc], eax"),
            # An outro: the intro of the type asked for.
            (0x404fa4, "push", "0"), (0x404fa6, "mov", "edx, dword ptr [ebp - 0xc]"),
            (0x404fb2, "call", "dword ptr [edx + 0x590]"), (0x404fbb, "mov", "dword ptr [ecx + 0xc], eax"),
            # An intro: the loop of the type asked for.
            (0x404fd4, "push", "1"), (0x404fd6, "mov", "edx, dword ptr [ebp - 0xc]"),
            (0x404fe2, "call", "dword ptr [edx + 0x590]"), (0x404feb, "mov", "dword ptr [ecx + 0xc], eax"),
            # Then PushLayeredScript(the script that plays, 1, the token's slot).
            (0x405001, "mov", "edx, dword ptr [ecx + edx + 4]"), (0x405005, "push", "edx"), (0x405006, "push", "1"),
            (0x405017, "mov", "eax, dword ptr [edx + eax + 0xc]"), (0x40501b, "push", "eax"),
            (0x405024, "call", "dword ptr [edx + 0x8ec]")])

    def test_the_tokens_step_after_the_expression_and_before_the_voice_and_the_state(self):
        for offset, target in ((0x6a0, 0x557a41), (0x4b8, 0x5d87ae), (0x864, 0x52deef), (0x59c, 0x434098),
                               (0x868, 0x52e3b5), (0x874, 0x52e652)):
            self.assertEqual(self.slot(BABY_VTABLE, offset), target, hex(offset))
        self.same([
            # BabySprite::RunUpdate calls HandleAnimLayering, then HandleVocalization and, last, the state's update.
            (0x5880b6, "call", "dword ptr [edx + 0x6a0]"), (0x5880d4, "call", "dword ptr [edx + 0x59c]"),
            (0x5881cd, "add", "ecx, 0xa60"), (0x5881df, "call", "dword ptr [edx + 0x10]"),
            # HandleAnimLayering: HandleBlinkingHiccupingBurping, HandleFacialExpressions, PerformAnimLayering.
            (0x557a50, "call", "dword ptr [edx + 0x4b8]"), (0x557a5e, "call", "dword ptr [edx + 0x864]"),
            (0x557a6c, "call", "dword ptr [edx + 0x6a4]"),
            # InSpecialFacialExpression: token 1 asks for the loop of type 18 or for that of type 17.
            (0x52e3c0, "mov", "esi, 1"), (0x52e3c5, "shl", "esi, 4"),
            (0x52e3cb, "mov", "edi, dword ptr [eax + 0x74c0]"), (0x52e3d1, "push", "1"), (0x52e3d3, "push", "0x12"),
            (0x52e3dd, "call", "dword ptr [edx + 0x590]"), (0x52e3e3, "cmp", "dword ptr [edi + esi + 8], eax"),
            (0x52e3e7, "je", "0x52e41b"), (0x52e3fa, "push", "1"), (0x52e3fc, "push", "0x11"),
            (0x52e406, "call", "dword ptr [edx + 0x590]"), (0x52e40c, "cmp", "dword ptr [edi + esi + 8], eax"),
            (0x52e410, "je", "0x52e41b"), (0x52e412, "mov", "dword ptr [ebp - 8], 0"),
            (0x52e41b, "mov", "dword ptr [ebp - 8], 1"),
            # HandleFacialExpressions changes nothing for the expression it keeps at 0x547c, and nothing in a special
            # expression. Otherwise it keeps the new one and asks for the three layers that
            # GetLayersForFacialExpression gives it.
            (0x52dff5, "add", "ecx, 0x547c"), (0x52dffb, "call", "0x52de95"), (0x52e007, "jne", "0x52e253"),
            (0x52e01b, "call", "dword ptr [eax + 0x868]"), (0x52e028, "je", "0x52e187"), (0x52e182, "jmp", "0x52e3a7"),
            (0x52e191, "add", "ecx, 0x547c"), (0x52e197, "call", "0x52de6f"),
            (0x52e1ea, "call", "dword ptr [edx + 0x874]"), (0x52e1f6, "mov", "ecx, dword ptr [eax + 0x5484]"),
            (0x52e20b, "call", "dword ptr [eax + 0x58c]"), (0x52e217, "mov", "edx, dword ptr [ecx + 0x5488]"),
            (0x52e22c, "call", "dword ptr [edx + 0x58c]"), (0x52e238, "mov", "ecx, dword ptr [eax + 0x548c]"),
            (0x52e24d, "call", "dword ptr [eax + 0x58c]"),
            # The kept expression's two words: compared at 0x52de95, copied at 0x52de6f and cleared to -1 and 0 at
            # 0x52ded1.
            (0x52dea6, "cmp", "edx, dword ptr [ecx]"), (0x52deb3, "cmp", "edx, dword ptr [ecx + 4]"),
            (0x52de7e, "mov", "dword ptr [eax], edx"), (0x52de89, "mov", "dword ptr [eax + 4], edx"),
            (0x52dedb, "mov", "dword ptr [eax], 0xffffffff"), (0x52dee4, "mov", "dword ptr [ecx + 4], 0")])

    def test_feeding_asks_for_the_open_mouth_the_bite_and_the_rest_mouth(self):
        # Every call through slot +0x58c in the code section: HandleVocalization, HandleFacialExpressions (three), the
        # hand-fed state, PossiblyOpenMouthForFood (three), PossiblyChompDownOnFood, DoSpoonFoodInMouth and
        # PossiblyVomitOrThrowFood.
        start, code = self.code()
        self.assertEqual(sorted(start + found.start()
                                for found in re.finditer(rb"\xff[\x90-\x93\x96\x97]\x8c\x05\x00\x00", code)),
                         [0x434141, 0x52e20b, 0x52e22c, 0x52e24d, 0x59ead8, 0x59fa44, 0x59fa68, 0x59fa8c, 0x5a01a1,
                          0x5a0cc6, 0x5a0eb8])
        for offset, target in ((0x640, 0x59f906), (0x648, 0x59ff67), (0x64c, 0x5a0b59)):
            self.assertEqual(self.slot(BABY_VTABLE, offset), target, hex(offset))
        self.same([
            # PossiblyOpenMouthForFood: no chew left, the mouth's byte clear and the food closer than 100.
            (0x59f922, "cmp", "dword ptr [ecx + 0x7540], 0"), (0x59f929, "jg", "0x59faaa"),
            (0x59f934, "mov", "al, byte ptr [edx + 0x760c]"), (0x59f93c, "jne", "0x59faaa"),
            (0x59f942, "cmp", "dword ptr [ebp + 0x10], 0x64"), (0x59f946, "jge", "0x59faaa"),
            # It asks for type 18, then for 3, or 1 with byte 0x760e set, then for 19, or 23 with that byte set,
            # clears the kept expression and sets the mouth's byte.
            (0x59fa3a, "push", "0x12"), (0x59fa44, "call", "dword ptr [edx + 0x58c]"),
            (0x59fa4f, "mov", "cl, byte ptr [eax + 0x760e]"), (0x59fa55, "neg", "ecx"), (0x59fa57, "sbb", "ecx, ecx"),
            (0x59fa59, "and", "ecx, 0xfffffffe"), (0x59fa5c, "add", "ecx, 3"),
            (0x59fa68, "call", "dword ptr [eax + 0x58c]"), (0x59fa73, "mov", "dl, byte ptr [ecx + 0x760e]"),
            (0x59fa7d, "and", "edx, 4"), (0x59fa80, "add", "edx, 0x13"), (0x59fa8c, "call", "dword ptr [edx + 0x58c]"),
            (0x59fa95, "add", "ecx, 0x547c"), (0x59fa9b, "call", "0x52ded1"),
            (0x59faa3, "mov", "byte ptr [eax + 0x760c], 1"),
            # PossiblyChompDownOnFood bites with the mouth's byte set and the food closer than 10, whatever the mouth's
            # slot shows: the chews, rand2(3, 7) + 1, then type 17 and the kept expression cleared.
            (0x5a000c, "mov", "cl, byte ptr [eax + 0x760c]"), (0x5a0014, "je", "0x5a0b49"),
            (0x5a001a, "cmp", "dword ptr [ebp + 0x10], 0xa"), (0x5a001e, "jge", "0x5a0b49"),
            (0x5a017f, "push", "7"), (0x5a0181, "push", "3"), (0x5a0183, "call", "0x4f9165"),
            (0x5a018b, "add", "eax, 1"), (0x5a0191, "mov", "dword ptr [ecx + 0x7540], eax"),
            (0x5a0197, "push", "0x11"), (0x5a01a1, "call", "dword ptr [eax + 0x58c]"),
            (0x5a01aa, "add", "ecx, 0x547c"), (0x5a01b0, "call", "0x52ded1"),
            # DoSpoonFoodInMouth: with the mouth's byte set, a spoon more than 200 away asks for type 11 and clears
            # the byte.
            (0x5a0c69, "mov", "dl, byte ptr [ecx + 0x760c]"), (0x5a0c71, "je", "0x5a0ce4"),
            (0x5a0c73, "cmp", "dword ptr [ebp + 0xc], 0xc8"), (0x5a0c7a, "jg", "0x5a0cbc"),
            (0x5a0cbc, "push", "0xb"), (0x5a0cc6, "call", "dword ptr [edx + 0x58c]"),
            (0x5a0ccf, "add", "ecx, 0x547c"), (0x5a0cd5, "call", "0x52ded1"),
            (0x5a0cdd, "mov", "byte ptr [eax + 0x760c], 0"),
            # The hand-fed state asks for type 11 where it ends while token 1 asks for the loop of type 18.
            (0x59eaa5, "mov", "esi, 1"), (0x59eaaa, "shl", "esi, 4"),
            (0x59eab0, "mov", "edi, dword ptr [edx + 0x74c0]"), (0x59eab6, "push", "1"), (0x59eab8, "push", "0x12"),
            (0x59eac2, "call", "dword ptr [edx + 0x590]"), (0x59eac8, "cmp", "dword ptr [edi + esi + 8], eax"),
            (0x59eacc, "jne", "0x59eaec"), (0x59eace, "push", "0xb"), (0x59ead8, "call", "dword ptr [edx + 0x58c]"),
            (0x59eae1, "add", "ecx, 0x547c"), (0x59eae7, "call", "0x52ded1"),
            # HandleVocalization pushes action 341 for a chew and asks for nothing. For the last chew it pushes action
            # 342 and asks for type 11.
            (0x4340fe, "cmp", "dword ptr [eax + 0x7540], 0"), (0x434105, "jle", "0x434120"),
            (0x43410b, "push", "0x155"), (0x434118, "call", "dword ptr [edx + 0x8ec]"), (0x43411e, "jmp", "0x434175"),
            (0x434124, "push", "0x156"), (0x434131, "call", "dword ptr [edx + 0x8ec]"), (0x434137, "push", "0xb"),
            (0x434141, "call", "dword ptr [edx + 0x58c]"),
            # PossiblyVomitOrThrowFood clears the chews and asks for type 11.
            (0x5a0ea4, "mov", "dword ptr [ecx + 0x7540], 0"), (0x5a0eae, "push", "0xb"),
            (0x5a0eb8, "call", "dword ptr [eax + 0x58c]")])

    def test_the_chews_the_swallow_and_the_voice_play_on_slot_0(self):
        self.same([
            # HandleVocalization chews while GetLayeredFramesRemaining(0) is 0: PushLayeredScript(341, 1, 0), and for
            # the last chew PushLayeredScript(342, 1, 0).
            (0x4340b1, "push", "0"), (0x4340bb, "call", "dword ptr [edx + 0xa8]"), (0x4340c3, "jg", "0x434175"),
            (0x434107, "push", "0"), (0x434109, "push", "1"), (0x43410b, "push", "0x155"),
            (0x434120, "push", "0"), (0x434122, "push", "1"), (0x434124, "push", "0x156"),
            # It says the vocalization that waits at 0x7514 on the same test, once on slot 0: the action that
            # MapPhonemeToScript gives for a word, or else the action at 0x7518.
            (0x4341ab, "add", "ecx, 0x7514"), (0x4341c3, "push", "0"), (0x4341cd, "call", "dword ptr [edx + 0xa8]"),
            (0x4341d5, "jg", "0x43438d"), (0x434212, "call", "dword ptr [edx + 0x5e0]"),
            (0x43421b, "push", "0"), (0x43421d, "push", "1"), (0x434222, "push", "eax"),
            (0x43422b, "call", "dword ptr [edx + 0x8ec]"),
            (0x4342ed, "push", "0"), (0x4342ef, "push", "1"), (0x4342f4, "mov", "ecx, dword ptr [eax + 0x7518]"),
            (0x4342fa, "push", "ecx"), (0x434303, "call", "dword ptr [eax + 0x8ec]"),
            # A script's playLayeredAction3 or playLayeredVocalAction3 reads its action, its count and its slot, and
            # calls PushLayeredAction(action, -1, count, slot, -1).
            (0x4de6fd, "mov", "dword ptr [ebp - 0x30], eax"), (0x4de794, "mov", "dword ptr [ebp - 0xc], ecx"),
            (0x4de82b, "mov", "dword ptr [ebp - 0x10], edx"), (0x4de82e, "cmp", "dword ptr [ebp - 0x54], 0x4000002d"),
            (0x4de851, "push", "-1"), (0x4de853, "mov", "eax, dword ptr [ebp - 0x10]"), (0x4de856, "push", "eax"),
            (0x4de857, "mov", "ecx, dword ptr [ebp - 0xc]"), (0x4de85a, "push", "ecx"), (0x4de85b, "push", "-1"),
            (0x4de85d, "mov", "edx, dword ptr [ebp - 0x30]"), (0x4de860, "push", "edx"),
            (0x4de86f, "call", "dword ptr [edx + 0xd0]")])
        names = {spec.opcode: (spec.name, spec.argument_count) for spec in self.commands}
        self.assertEqual([names[opcode] for opcode in (0x4000002c, 0x4000002d)],
                         [("playLayeredAction3", 3), ("playLayeredVocalAction3", 3)])
        # Of the 83 such commands in the master's scripts, 77 name slot 0. The other six lie in the scripts of actions
        # 32 and 292 and put scripts of the mouth on slot 1 and the brows' rest loop on slot 2. None of the layered
        # actions the pages play is among those six.
        master = ScpFile(self.module.get("SCP", "BABY"), self.commands)
        layered = [(offset, op.arguments[0], op.arguments[2]) for offset, script in master.scripts.items()
                   for op in script.instructions if op.command in ("playLayeredAction3", "playLayeredVocalAction3")]
        self.assertEqual(len(layered), 83)
        elsewhere = [row for row in layered if row[2] != 0]
        self.assertEqual(sorted(row[1:] for row in elsewhere),
                         [(238, 1), (241, 1), (241, 1), (242, 1), (242, 1), (245, 2)])
        self.assertEqual({action for action, held in master.actions.items()
                          if {row[0] for row in elsewhere} & set(held.scripts)}, {32, 292})
        self.assertFalse({238, 241, 242, 245} & {*VOCAL_ACTIONS, *POOP_LAYERED, *CRY_REQUESTS, *HOLD_VOCAL,
                                                 *TABLE_CRY_VOCAL, *TICKLE_GIGGLES, *BLINK_ACTIONS})
        # The children's scripts hold no such command.
        for child in CHILDREN:
            with self.subTest(child):
                source = self.sources(child)[1][1]
                self.assertFalse([op for script in source.scripts.values() for op in script.instructions
                                  if op.command in ("playLayeredAction3", "playLayeredVocalAction3")])

    def test_each_routine_that_pushes_a_layered_script_names_its_slot(self):
        # Every call through slot +0x8ec, PushLayeredScript, in the code section: PerformAnimLayering,
        # HandleVocalization (four), HandleCrying (two), the state that reaches out for a sprite the cursor holds,
        # PossiblyChompDownOnFood (two), PossiblyVomitOrThrowFood, the state that eats a sprite, the high chair's
        # state and the tickle's (three).
        start, code = self.code()
        self.assertEqual(sorted(start + found.start()
                                for found in re.finditer(rb"\xff[\x90-\x93\x96\x97]\xec\x08\x00\x00", code)),
                         [0x405024, 0x434118, 0x434131, 0x43422b, 0x434303, 0x52f1ad, 0x52f641, 0x55e732, 0x5a01ef,
                          0x5a031e, 0x5a10c3, 0x5a1e8d, 0x5c642a, 0x5cd59e, 0x5cd5c1, 0x5cd5e6])
        self.same([
            # HandleCrying: PushLayeredScript(112, 1, 0) and PushLayeredScript(the cry's sound, 1, 0).
            (0x52f19f, "push", "0"), (0x52f1a1, "push", "1"), (0x52f1a3, "push", "0x70"),
            (0x52f1ad, "call", "dword ptr [edx + 0x8ec]"),
            (0x52f631, "push", "0"), (0x52f633, "push", "1"), (0x52f635, "mov", "edx, dword ptr [ebp - 0xc]"),
            (0x52f638, "push", "edx"), (0x52f641, "call", "dword ptr [edx + 0x8ec]"),
            # The tickle's giggles: action 26, or one that PickFrom3 or PickFrom4 draws, each on slot 0.
            (0x5cd590, "push", "0"), (0x5cd592, "push", "1"), (0x5cd594, "push", "0x1a"),
            (0x5cd59e, "call", "dword ptr [edx + 0x8ec]"),
            (0x5cd5a6, "push", "0"), (0x5cd5a8, "push", "1"), (0x5cd5b0, "call", "0x4f8f9a"), (0x5cd5b8, "push", "eax"),
            (0x5cd5c1, "call", "dword ptr [edx + 0x8ec]"),
            (0x5cd5c9, "push", "0"), (0x5cd5cb, "push", "1"), (0x5cd5d5, "call", "0x4f8fdc"), (0x5cd5dd, "push", "eax"),
            (0x5cd5e6, "call", "dword ptr [edx + 0x8ec]"),
            # PossiblyVomitOrThrowFood: PushLayeredScript(351, 1, 0).
            (0x5a10b2, "push", "0"), (0x5a10b4, "push", "1"), (0x5a10b6, "push", "0x15f"),
            (0x5a10c3, "call", "dword ptr [edx + 0x8ec]"),
            # The bites play on slot 4: action 343 from a spoon and action 344 from the hand in
            # PossiblyChompDownOnFood, and action 344 in the state that eats a sprite and in the high chair's state.
            (0x5a01de, "push", "4"), (0x5a01e0, "push", "1"), (0x5a01e2, "push", "0x157"),
            (0x5a01ef, "call", "dword ptr [edx + 0x8ec]"),
            (0x5a030d, "push", "4"), (0x5a030f, "push", "1"), (0x5a0311, "push", "0x158"),
            (0x5a031e, "call", "dword ptr [edx + 0x8ec]"),
            (0x5a1e7c, "push", "4"), (0x5a1e7e, "push", "1"), (0x5a1e80, "push", "0x158"),
            (0x5a1e8d, "call", "dword ptr [edx + 0x8ec]"),
            (0x5c6419, "push", "4"), (0x5c641b, "push", "1"), (0x5c641d, "push", "0x158"),
            (0x5c642a, "call", "dword ptr [edx + 0x8ec]"),
            # State 40 starts the hand flex at 25 percent only with slot 3 free.
            (0x55e6eb, "push", "3"), (0x55e6f5, "call", "dword ptr [edx + 0xa8]"),
            (0x55e6fb, "test", "eax, eax"), (0x55e6fd, "jne", "0x55e738"),
            (0x55e6ff, "call", "dword ptr [0x6c842c]"), (0x55e705, "sar", "eax, 2"),
            (0x55e709, "mov", "ecx, 0x64"), (0x55e70e, "idiv", "ecx"),
            (0x55e712, "cmp", "edx, 0x19"), (0x55e715, "setl", "al"), (0x55e71f, "je", "0x55e738"),
            (0x55e721, "push", "3"), (0x55e723, "push", "1"), (0x55e725, "push", "0x115"),
            (0x55e732, "call", "dword ptr [edx + 0x8ec]"),
            # ResetCharacter clears this slot after the voice, mouth and brows.
            (0x58e391, "push", "3"), (0x58e39b, "call", "dword ptr [edx + 0xcc]")])

    def test_a_pushed_layer_script_is_measured_from_its_first_frame_unless_it_names_another(self):
        names = {spec.opcode: (spec.name, spec.argument_count) for spec in self.commands}
        self.assertEqual([names[opcode] for opcode in (0x40000032, 0x40000036, 0x40000041, 0x40000066)],
                         [("rand2", 2), ("sequence2", 2), ("setLayeredBaseFrame2", 2), ("endPos", 0)])
        # The argument counts that the routines below skip by lie 14 bytes before each command's name.
        for spec in self.commands:
            if spec.opcode in (0x40000035, 0x40000041, 0x40000060):
                counted = 0x785340 + 0x30 * (spec.opcode - 0x40000000)
                self.assertEqual(self.exe.rva_offset(counted - IMAGE_BASE, 4), spec.file_offset - 14, spec.name)
                self.assertEqual(self.words(counted, 1), [spec.argument_count], spec.name)
        for offset, target in ((0x8ec, 0x58bb98), (0xd0, 0x4d8927), (0xa4, 0x4da140), (0xbc, 0x4d9e77)):
            self.assertEqual(self.slot(BABY_VTABLE, offset), target, hex(offset))
        self.same([
            # PushLayeredScript(action, count, slot) is PushLayeredAction(action, -1, count, slot, -1).
            (0x58bb9f, "push", "-1"), (0x58bba1, "mov", "eax, dword ptr [ebp + 0x10]"),
            (0x58bba5, "mov", "ecx, dword ptr [ebp + 0xc]"), (0x58bba9, "push", "-1"),
            (0x58bbab, "mov", "edx, dword ptr [ebp + 8]"), (0x58bbb7, "call", "dword ptr [edx + 0xd0]"),
            # PushLayeredAction keeps the count and the action for the slot, and script -1 takes ScriptRand modulo
            # the action's scripts.
            (0x4d8941, "cmp", "dword ptr [ebp + 0x10], 0"), (0x4d8955, "mov", "dword ptr [edx + ecx*4 + 0x3428], eax"),
            (0x4d8965, "mov", "dword ptr [edx + ecx*4 + 0x3414], eax"), (0x4d89e4, "cmp", "dword ptr [ebp + 0xc], -1"),
            (0x4d89ed, "call", "0x4d2126"), (0x4d8a49, "idiv", "dword ptr [ecx + 4]"),
            # With the slot's stack as the one pushed to, it pushes setLayeredBaseFrame2(base, slot) and then the
            # script on that stack.
            (0x4d8aee, "mov", "eax, dword ptr [ecx + eax*4 + 0x3b3c]"), (0x4d8af5, "mov", "dword ptr [edx + 0x3b38], eax"),
            (0x4d8afb, "push", "0x40000066"), (0x4d8b00, "mov", "ecx, dword ptr [ebp + 0x14]"),
            (0x4d8b04, "mov", "edx, dword ptr [ebp + 0x18]"), (0x4d8b08, "push", "0x40000041"),
            (0x4d8b16, "call", "dword ptr [ecx + 0xa4]"), (0x4d8b3d, "mov", "eax, dword ptr [edx + ecx*4 + 0x3b3c]"),
            (0x4d8b56, "call", "dword ptr [eax + 0xbc]"),
            # PushScriptElements takes the words up to endPos and pushes them on that stack.
            (0x4da1d2, "cmp", "ecx, 0x40000066"), (0x4da1e8, "mov", "ecx, dword ptr [eax + 0x3b38]"),
            (0x4da205, "call", "dword ptr [edx + 0xbc]"),
            # A slot without a reference frame gets frame 0 for one, which makes the slot play.
            (0x4d8b62, "cmp", "dword ptr [edx + ecx*4 + 0x3400], 0"), (0x4d8b6a, "jge", "0x4d8b7d"),
            (0x4d8b72, "mov", "dword ptr [ecx + eax*4 + 0x3400], 0"), (0x4d8b80, "ret", "0x14"),
            # PushScript writes a sequence2 as its frames, upward or downward.
            (0x4d9ea6, "sub", "ecx, 0x40000036"), (0x4d9ef5, "cmp", "eax, dword ptr [ebp - 8]"),
            (0x4d9ef8, "jg", "0x4d9f44"), (0x4d9f05, "add", "edx, 1"), (0x4d9f28, "mov", "dword ptr [ecx + edx*4], eax"),
            (0x4d9f4f, "sub", "edx, 1")])
        self.same([
            # ScriptSprite::PopScript: each of the sprite's layered slots with a reference frame of 0 or more.
            (0x4e4294, "cmp", "edx, dword ptr [ecx + 0x33ec]"), (0x4e429a, "jge", "0x4e4dab"),
            (0x4e42a9, "cmp", "dword ptr [ecx + eax*4 + 0x3400], 0"), (0x4e42b1, "jl", "0x4e4da6"),
            # A stack at its end: the slot's count drops, and at 0 the slot shows nothing and has no reference frame.
            (0x4e42d9, "mov", "ecx, dword ptr [edx + 0x90]"), (0x4e42e1, "cmp", "ecx, dword ptr [eax + 0x98]"),
            (0x4e42f2, "je", "0x4e4410"), (0x4e4316, "sub", "ecx, 1"), (0x4e4327, "cmp", "dword ptr [eax], 0"),
            (0x4e432a, "jle", "0x4e43ab"), (0x4e43b4, "mov", "dword ptr [ecx + eax*4 + 0x3968], 0xffffffff"),
            (0x4e43c8, "mov", "dword ptr [eax + edx*4 + 0x3954], 0xffffffff"),
            (0x4e43dc, "mov", "dword ptr [edx + ecx*4 + 0x3400], 0xffffffff"),
            (0x4e43f0, "mov", "dword ptr [ecx + eax*4 + 0x3414], 0xffffffff"),
            # A word below 0x40000000 is a frame. The slot shows its reference frame and that frame, and the loop goes
            # on to the next slot.
            (0x4e44ab, "cmp", "dword ptr [ebp - 0x30], 0x40000000"), (0x4e44b2, "jl", "0x4e4c24"),
            (0x4e4c36, "mov", "edx, dword ptr [esi + edx*4 + 0x3400]"),
            (0x4e4c3d, "mov", "dword ptr [ecx + eax*4 + 0x3954], edx"), (0x4e4c4d, "mov", "edx, dword ptr [ebp - 0x30]"),
            (0x4e4c50, "mov", "dword ptr [ecx + eax*4 + 0x3968], edx"), (0x4e4c57, "jmp", "0x4e4da6"),
            # A command takes its case, and the slot's next word is read in the same update.
            (0x4e44c7, "sub", "eax, 0x40000009"), (0x4e44d2, "cmp", "dword ptr [ebp - 0x870], 0x57"),
            (0x4e44e7, "mov", "cl, byte ptr [edx + 0x4e5392]"), (0x4e44ed, "jmp", "dword ptr [ecx*4 + 0x4e537a]"),
            (0x4e4c22, "jmp", "0x4e4c5c"), (0x4e4c96, "je", "0x4e4da1"), (0x4e4da1, "jmp", "0x4e4410")])
        # setLayeredBaseFrame2 takes the case at 0x4e477b.
        cases, jumps = self.read(0x4e5392, 0x58), self.words(0x4e537a, 6)
        self.assertEqual(jumps[cases[0x41 - 9]], 0x4e477b)
        self.same([
            # Its slot -1 is the slot of the script that holds it. Its base -1 is the next frame the named slot's
            # stack holds, each command on the way skipped with its arguments, or 0 when the stack holds no frame.
            (0x4e48b1, "cmp", "dword ptr [ebp - 0xc], -1"), (0x4e48b5, "jne", "0x4e48bd"),
            (0x4e48b7, "mov", "eax, dword ptr [ebp - 0x1c]"), (0x4e48bd, "cmp", "dword ptr [ebp - 0x30], -1"),
            (0x4e48c1, "jne", "0x4e4afb"), (0x4e493c, "mov", "ecx, dword ptr [edx + 0x90]"),
            (0x4e4942, "sub", "ecx, dword ptr [eax + 0x98]"), (0x4e4a43, "cmp", "dword ptr [ebp - 0x30], 0x40000000"),
            (0x4e4a4a, "jge", "0x4e4a4e"), (0x4e4a4c, "jmp", "0x4e4a9b"), (0x4e4a62, "imul", "ecx, ecx, 0x30"),
            (0x4e4a65, "mov", "edx, dword ptr [ecx + 0x785340]"), (0x4e4a7c, "call", "0x4f442c"),
            (0x4e4acd, "mov", "dword ptr [eax + 0x98], edx"), (0x4e4aee, "cmp", "dword ptr [ebp - 0x50], 0"),
            (0x4e4af2, "jne", "0x4e4afb"), (0x4e4af4, "mov", "dword ptr [ebp - 0x30], 0"),
            (0x4e4b04, "mov", "edx, dword ptr [ebp - 0x30]"), (0x4e4b07, "mov", "dword ptr [ecx + eax*4 + 0x3400], edx"),
            (0x4e4b0e, "jmp", "0x4e4c22")])
        self.same([
            # GetLayeredFramesRemaining(slot): 0 for a stack at its end, otherwise the frame words left on it, with
            # each command's arguments skipped and the stack's place restored.
            (0x4d86c4, "mov", "edx, dword ptr [ecx + eax*4 + 0x3b3c]"), (0x4d86d4, "mov", "edx, dword ptr [eax + 0x90]"),
            (0x4d86dc, "cmp", "edx, dword ptr [ecx + 0x98]"), (0x4d86e2, "setle", "al"),
            (0x4d87a4, "cmp", "dword ptr [ebp - 0xc], 0x40000000"), (0x4d87ab, "jge", "0x4d87b8"),
            (0x4d87b0, "add", "ecx, 1"), (0x4d87c7, "imul", "eax, eax, 0x30"),
            (0x4d87ca, "mov", "ecx, dword ptr [eax + 0x785340]"), (0x4d87de, "call", "0x4f442c"),
            (0x4d883a, "mov", "eax, dword ptr [edx + eax*4 + 0x5c]"), (0x4d883e, "mov", "dword ptr [ecx + 0x98], eax"),
            (0x4d8859, "mov", "eax, dword ptr [ebp - 4]"), (0x4d885f, "ret", "4"),
            # ResetLayeredAction(slot) empties the slot's stack and leaves the slot without a reference frame, a
            # count or a rotation byte.
            (0x4d88c0, "mov", "dword ptr [eax + 0x98], 0"), (0x4d88cd, "mov", "dword ptr [ecx + 0x90], 0"),
            (0x4d88dd, "mov", "dword ptr [eax + edx*4 + 0x3400], 0xffffffff"),
            (0x4d88fb, "mov", "dword ptr [edx + ecx*4 + 0x3954], eax"),
            (0x4d8908, "mov", "dword ptr [edx + ecx*4 + 0x3428], 0"), (0x4d8919, "mov", "byte ptr [eax + 0x3450], 0")])

    def test_no_script_of_the_baby_suspends_the_turn_of_a_layers_moves(self):
        names = {spec.opcode: (spec.name, spec.argument_count) for spec in self.commands}
        self.assertEqual((names[0x40000060], names[0x40000035]),
                         (("suspendLayerRotation1", 1), ("resumeLayerRotation1", 1)))
        # On a layered slot's stack both commands take the case at 0x4e4b13.
        cases, jumps = self.read(0x4e5392, 0x58), self.words(0x4e537a, 6)
        self.assertEqual([jumps[cases[opcode - 9]] for opcode in (0x35, 0x60)], [0x4e4b13] * 2)
        self.assertEqual([index + 9 for index, case in enumerate(cases) if case == 1], [0x35, 0x60])
        self.same([
            # Their argument is a slot, -1 for the script's own, whose byte at 0x3450 the first sets and the second
            # clears.
            (0x4e4baa, "cmp", "dword ptr [ebp - 0xc], -1"), (0x4e4bb0, "mov", "ecx, dword ptr [ebp - 0x1c]"),
            (0x4e4bb6, "cmp", "dword ptr [ebp - 0x30], 0x40000060"), (0x4e4bbd, "sete", "dl"),
            (0x4e4bc9, "mov", "byte ptr [eax + 0x3450], dl"),
            # After the slots, PopScript copies each slot's byte to the ball state, which lies at 0x387c of the
            # sprite, from its offset 0x100 on.
            (0x4e4dc6, "cmp", "edx, dword ptr [ecx + 0x33ec]"), (0x4e4de0, "mov", "dl, byte ptr [ecx + 0x3450]"),
            (0x4e4de6, "mov", "byte ptr [eax + 0x397c], dl"),
            # GetCartesianCoordinates hands the byte to GenerateDiffFrame, which then adds the move without the turn.
            (0x4877ca, "mov", "cl, byte ptr [eax + 0x100]"), (0x4865db, "mov", "edx, dword ptr [ebp + 0x14]"),
            (0x4865e6, "jne", "0x486636")])
        # Every store of a constant to a slot's byte in the code section: the two cases of the action's own script
        # set it, for one slot and for all, and the others clear it.
        start, code = self.code()
        stores = {start + found.start(): found[1][0]
                  for found in re.finditer(rb"\xc6[\x80-\x83\x85-\x87]\x50\x34\x00\x00(.)", code, re.DOTALL)}
        self.assertEqual(stores, {0x4e3638: 1, 0x4e366d: 1, 0x4cfb46: 0, 0x4d5445: 0, 0x4d8919: 0, 0x4e3721: 0,
                                  0x4e3756: 0, 0x4e4404: 0})
        # Neither command stands in a script of the baby's master or of a child.
        master = ScpFile(self.module.get("SCP", "BABY"), self.commands)
        for name, source in (("BABY", master), *(self.sources(child)[1] for child in CHILDREN)):
            with self.subTest(name):
                held = {op.command for script in source.scripts.values() for op in script.instructions}
                self.assertFalse(held & {"suspendLayerRotation1", "resumeLayerRotation1"})
                self.assertIn("setLayeredBaseFrame2" if name == "BABY" else "startPos", held)

    def test_each_layered_slot_adds_the_turned_move_of_its_frame_to_the_frame_below(self):
        self.same([
            # XBallz::GetCartesianCoordinates reads the ball state's frame, then takes the five slots in order: one
            # whose reference frame at state offset 0xd8 and frame at 0xec are 0 or more, differ and are both in the
            # frame data.
            (0x4876ec, "call", "0x481cf2"), (0x4876f1, "mov", "dword ptr [ebp - 0x48], eax"),
            (0x487706, "cmp", "dword ptr [ebp - 8], 5"), (0x48770a, "jge", "0x487804"),
            (0x487716, "cmp", "dword ptr [eax + edx*4 + 0xd8], 0"), (0x48771e, "jl", "0x4877ff"),
            (0x48772a, "cmp", "dword ptr [edx + ecx*4 + 0xec], 0"), (0x487732, "jl", "0x4877ff"),
            (0x487744, "mov", "eax, dword ptr [ecx + eax*4 + 0xd8]"),
            (0x48774b, "cmp", "eax, dword ptr [esi + edx*4 + 0xec]"), (0x487752, "je", "0x4877ff"),
            (0x48777a, "call", "0x481c3f"), (0x4877b0, "call", "0x481c3f"),
            # GenerateDiffFrame(the frame so far, the reference frame, the frame, the slot's byte) gives the frame the
            # next slot adds to.
            (0x4877d7, "mov", "ecx, dword ptr [eax + edx*4 + 0xec]"), (0x4877e5, "mov", "ecx, dword ptr [eax + edx*4 + 0xd8]"),
            (0x4877ed, "mov", "edx, dword ptr [ebp - 0x48]"), (0x4877f7, "call", "0x485e48"),
            (0x4877fc, "mov", "dword ptr [ebp - 0x48], eax"), (0x4877ff, "jmp", "0x4876fd")])
        self.same([
            # GenerateDiffFrame reads the reference frame and the frame as GetRawFramePtr gives them ...
            (0x485e8b, "mov", "edx, dword ptr [ebp + 0xc]"), (0x485e95, "call", "0x481cf2"),
            (0x485e9a, "mov", "dword ptr [ebp - 0x1e60], eax"), (0x485ea0, "mov", "eax, dword ptr [ebp + 0x10]"),
            (0x485eaa, "call", "0x481cf2"), (0x485eaf, "mov", "dword ptr [ebp - 0x1444], eax"),
            # ... and copies the frame below to the model's scratch frame, unless it is that frame, without its size
            # changes. So the frame it returns keeps the frame angles of the frame below.
            (0x485ebb, "mov", "edx, dword ptr [ecx + 0x993c]"), (0x485ec1, "cmp", "edx, dword ptr [ebp + 8]"),
            (0x485ec4, "je", "0x485f4c"), (0x485ed9, "mov", "ecx, 6"), (0x485efb, "imul", "eax, eax, 0xa"),
            (0x485f16, "call", "0x6b4fea"), (0x485f45, "mov", "word ptr [ecx + edx + 0xe], 0"),
            # For each ball, the move from the reference frame to the frame along X, Y and Z.
            (0x4864fd, "mov", "edx, dword ptr [ecx + 0x150]"), (0x486512, "jge", "0x4866a3"),
            (0x48651b, "imul", "ecx, ecx, 0xa"), (0x48651e, "mov", "edx, dword ptr [ebp - 0x1e60]"),
            (0x486524, "lea", "eax, [edx + ecx + 0xe]"), (0x486534, "mov", "edx, dword ptr [ebp - 0x1444]"),
            (0x48653a, "lea", "eax, [edx + ecx + 0xe]"), (0x486556, "sub", "edx, ecx"), (0x486572, "sub", "eax, edx"),
            (0x48658e, "sub", "ecx, eax"),
            # A ball that does not move is left as it is.
            (0x486596, "cmp", "dword ptr [ebp - 0x1e6c], 0"), (0x48659f, "cmp", "dword ptr [ebp - 0x1e68], 0"),
            (0x4865a8, "cmp", "dword ptr [ebp - 0x1e64], 0"), (0x4865d5, "jne", "0x48669e"),
            # sRotatePoint(move, byte 7, byte 8, byte 6, 0) turns the move by the frame angles of the ball's own
            # record in the scratch frame ...
            (0x4865ee, "mov", "ecx, dword ptr [eax + 0x993c]"), (0x4865fa, "lea", "eax, [ecx + edx + 0xe]"),
            (0x486604, "push", "0"), (0x48660c, "movsx", "edx, byte ptr [ecx + 6]"),
            (0x486617, "movsx", "ecx, byte ptr [eax + 8]"), (0x486622, "movsx", "eax, byte ptr [edx + 7]"),
            (0x486627, "lea", "ecx, [ebp - 0x1e6c]"), (0x48662e, "call", "0x486c26"),
            # ... and the move is added to the ball's place in the scratch frame, in 16-bit words.
            (0x48663c, "mov", "eax, dword ptr [edx + 0x993c]"), (0x48665b, "add", "ecx, dword ptr [ebp - 0x1e6c]"),
            (0x486667, "mov", "word ptr [edx], cx"), (0x486674, "add", "ecx, dword ptr [ebp - 0x1e68]"),
            (0x486680, "mov", "word ptr [edx + 2], cx"), (0x48668e, "add", "ecx, dword ptr [ebp - 0x1e64]"),
            (0x48669a, "mov", "word ptr [edx + 4], cx"),
            # Both frames are released and the scratch frame is returned.
            (0x486bfe, "call", "0x48245b"), (0x486c0d, "call", "0x48245b"),
            (0x486c18, "mov", "eax, dword ptr [edx + 0x993c]"), (0x486c23, "ret", "0x10")])
        self.same([
            # sRotatePoint turns X and Z by its second argument, then X and Y by its third and Y and Z by its fourth,
            # as tools/babyz/pose_tears.py offset_position does with the bytes 7, 8 and 6 of a ball's record.
            (0x486c2a, "cmp", "dword ptr [ebp + 0xc], 0"), (0x486c3d, "imul", "edx, dword ptr [ecx + 8]"),
            (0x486c4e, "imul", "eax, dword ptr [ecx]"), (0x486c82, "mov", "dword ptr [edx], eax"),
            (0x486c8a, "mov", "dword ptr [eax + 8], ecx"), (0x486c8d, "cmp", "dword ptr [ebp + 0x10], 0"),
            (0x486ca0, "imul", "ecx, dword ptr [eax + 4]"), (0x486cb1, "imul", "edx, dword ptr [eax]"),
            (0x486ce5, "mov", "dword ptr [ecx], edx"), (0x486ced, "mov", "dword ptr [edx + 4], eax"),
            (0x486cf0, "cmp", "dword ptr [ebp + 0x14], 0"), (0x486d03, "imul", "eax, dword ptr [edx + 8]"),
            (0x486d14, "imul", "ecx, dword ptr [edx + 4]"), (0x486d4a, "mov", "dword ptr [eax + 4], ecx"),
            (0x486d53, "mov", "dword ptr [ecx + 8], edx"), (0x486d56, "cmp", "dword ptr [ebp + 0x18], 0"),
            # GetRawFramePtr gives a frame after ModifyRawBallzData's moves and projections.
            (0x4823ec, "call", "0x47fe60"), (0x482424, "add", "edx, dword ptr [ecx + eax*4 + 0xd70]"),
            (0x482458, "ret", "4")])
        # GenerateDiffFrame's copy of the frame below is a memcpy.
        self.assertEqual(self.imported(0x6b4fea), "memcpy")

    def test_an_added_ball_follows_its_base_ball_in_the_frame_the_slots_give(self):
        self.same([
            # After the slots, a ball state whose field 0xb4 is not 0 has its frame blended with another through
            # GenerateBlendFrame.
            (0x487804, "mov", "eax, dword ptr [ebp + 8]"), (0x487807, "cmp", "dword ptr [eax + 0xb4], 0"),
            (0x48780e, "je", "0x487826"), (0x48781e, "call", "0x485b83"),
            (0x487823, "mov", "dword ptr [ebp - 0x48], eax"),
            # GetCartesianCoordinates copies the base balls' records, ten bytes each, from the frame the slots give to
            # the records of the result it works on, at 0x67c ...
            (0x4878a9, "mov", "edx, dword ptr [ebp - 0x34]"), (0x4878ac, "add", "edx, 0x67c"),
            (0x48791d, "mov", "eax, dword ptr [ebp - 0x48]"), (0x487920, "add", "eax, 0xe"),
            (0x48792f, "mov", "edx, dword ptr [ecx]"), (0x48795c, "mov", "ecx, dword ptr [edx]"),
            (0x48795e, "mov", "dword ptr [eax], ecx"), (0x487960, "mov", "ecx, dword ptr [edx + 4]"),
            (0x487963, "mov", "dword ptr [eax + 4], ecx"), (0x487966, "mov", "dx, word ptr [edx + 8]"),
            (0x48796a, "mov", "word ptr [eax + 8], dx"), (0x487974, "add", "eax, 0xa"), (0x487983, "add", "ecx, 0xa"),
            # ... and gives each added ball of an active group the record its base ball has there, moved by the added
            # ball's offset turned by that record's frame angles: sRotatePoint(offset, byte 7, byte 8, byte 6, 0).
            (0x4879bf, "cmp", "eax, dword ptr [edx + 0x12d4]"), (0x4879ec, "mov", "edx, dword ptr [ecx + 0x67c]"),
            (0x487a00, "cmp", "dword ptr [ecx + eax*4 + 0xbe0], 0"), (0x487a08, "jg", "0x487a29"),
            (0x487a35, "lea", "ecx, [eax + edx + 0x9940]"), (0x487a51, "mov", "edx, dword ptr [ecx + edx + 0x27674]"),
            (0x487a5e, "imul", "eax, eax, 0xa"), (0x487a64, "mov", "edx, dword ptr [ecx + 0x67c]"),
            (0x487a6f, "mov", "ecx, dword ptr [edx]"), (0x487a71, "mov", "dword ptr [eax], ecx"),
            (0x487a79, "mov", "dx, word ptr [edx + 8]"), (0x487a7d, "mov", "word ptr [eax + 8], dx"),
            (0x487acc, "push", "0"), (0x487ad4, "movsx", "ecx, byte ptr [eax + 6]"),
            (0x487adf, "movsx", "eax, byte ptr [edx + 8]"), (0x487aea, "movsx", "edx, byte ptr [ecx + 7]"),
            (0x487af3, "call", "0x486c26"), (0x487b07, "call", "0x492e90"),
            # The turned offset is added to the record's three words.
            (0x492e96, "movsx", "ecx, word ptr [eax]"), (0x492e9c, "add", "ecx, dword ptr [edx]"),
            (0x492ea1, "mov", "word ptr [eax], cx"), (0x492eae, "add", "edx, dword ptr [eax + 4]"),
            (0x492eb4, "mov", "word ptr [ecx + 2], dx"), (0x492ec2, "add", "eax, dword ptr [ecx + 8]"),
            (0x492ec8, "mov", "word ptr [edx + 4], ax")])

    def test_a_new_turn_works_the_frame_before_out_with_its_own_layers(self):
        self.same([
            # XBallz::MoveFrameRect(rectangle, the new ball state, the one before) leaves at once when the first 0x108
            # bytes of the two states are the same. They hold the frame, the turn and each slot's reference frame,
            # frame and rotation byte.
            (0x48510b, "mov", "eax, dword ptr [ebp + 0xc]"), (0x48510e, "add", "eax, 0x108"),
            (0x485113, "sub", "eax, dword ptr [ebp + 0xc]"), (0x485117, "mov", "ecx, dword ptr [ebp + 0x10]"),
            (0x48511b, "mov", "edx, dword ptr [ebp + 0xc]"), (0x48511f, "call", "0x6b4ff0"),
            (0x485127, "neg", "eax"), (0x485129, "sbb", "eax, eax"), (0x48512b, "inc", "eax"),
            (0x485133, "je", "0x48513a"), (0x485135, "jmp", "0x48528e"),
            # A new state with a glue ball goes to MoveFrameRectBall. Otherwise the new state is worked out ...
            (0x48513d, "cmp", "dword ptr [eax + 0xc4], 0"), (0x485144, "jl", "0x485169"),
            (0x48515f, "call", "0x485294"), (0x485169, "mov", "eax, dword ptr [ebp + 0xc]"),
            (0x485170, "call", "0x487475"),
            # ... and the state before is worked out again after it takes the new state's 16 bytes at 0x40, the turn,
            # the roll and the after-tilt, with byte 0x50 set to keep that tilt. Its frame and its slots stay its own.
            (0x485192, "mov", "ecx, dword ptr [ebp + 0xc]"), (0x485195, "add", "ecx, 0x40"),
            (0x485198, "mov", "edx, dword ptr [ebp + 0x10]"), (0x48519b, "add", "edx, 0x40"),
            (0x48519e, "mov", "eax, dword ptr [ecx]"), (0x4851a0, "mov", "dword ptr [edx], eax"),
            (0x4851ae, "mov", "ecx, dword ptr [ecx + 0xc]"), (0x4851b1, "mov", "dword ptr [edx + 0xc], ecx"),
            (0x4851b7, "mov", "byte ptr [edx + 0x50], 1"), (0x4851bb, "mov", "eax, dword ptr [ebp + 0x10]"),
            (0x4851c2, "call", "0x487475"),
            # The rectangle moves by the difference of the two top-lefts.
            (0x4851cd, "mov", "eax, dword ptr [ecx + 0x12c]"), (0x4851d3, "sub", "eax, dword ptr [edx + 0x12c]"),
            (0x4851e2, "mov", "eax, dword ptr [ecx + 0x128]"), (0x4851e8, "sub", "eax, dword ptr [edx + 0x128]"),
            (0x4851f6, "add", "edx, dword ptr [ebp - 0x14]"), (0x485204, "add", "edx, dword ptr [ebp - 0x18]"),
            # The state before gets its own 16 bytes back.
            (0x48517b, "mov", "edx, dword ptr [ecx]"), (0x48517d, "mov", "dword ptr [ebp - 0x10], edx"),
            (0x48526d, "add", "ecx, 0x40"), (0x485270, "mov", "edx, dword ptr [ebp - 0x10]"),
            (0x485273, "mov", "dword ptr [ecx], edx"), (0x48528a, "mov", "byte ptr [ecx + 0x50], 0"),
            (0x485291, "ret", "0xc")])
        self.assertEqual(self.imported(0x6b4ff0), "memcmp")

    def test_a_layer_frames_size_changes_add_to_those_of_the_frame_below(self):
        self.same([
            # GenerateDiffFrame: a table of sizes by ball, less the reference frame's size changes, plus the frame's
            # and plus those of the frame below ...
            (0x48605f, "movsx", "eax, word ptr [edx]"), (0x486072, "movsx", "eax, word ptr [edx + 2]"),
            (0x48607e, "sub", "edx, eax"), (0x4860c6, "movsx", "edx, word ptr [ecx + 2]"),
            (0x4860d2, "add", "ecx, edx"), (0x4864c1, "movsx", "ecx, word ptr [eax + 2]"),
            (0x4864cd, "add", "eax, ecx"),
            # ... but for a ball of body area 16, which takes the larger of its size so far and the change below,
            # no less than 0.
            (0x4863b5, "cmp", "dword ptr [eax + ecx*4 + 0x74], 0x10"), (0x4863d0, "je", "0x4864ab"),
            (0x4863f9, "jle", "0x486409"), (0x48646c, "jle", "0x48647c"),
            (0x4864a2, "mov", "dword ptr [ebp + eax*4 - 0x1e5c], edx"),
            # The sizes that are not 0 become the size changes of the scratch frame.
            (0x486b8a, "cmp", "dword ptr [ebp + ecx*4 - 0x1e5c], 0"), (0x486b9b, "mov", "word ptr [edx], ax"),
            (0x486bac, "mov", "word ptr [ecx + 2], ax"), (0x486bef, "mov", "word ptr [eax + ecx + 0xe], dx"),
            # The jaw's and the tongue's code runs only for a model whose byte 0xabe is set.
            (0x4860f3, "mov", "al, byte ptr [edx + 0xabe]"), (0x48610d, "je", "0x486383"),
            (0x4866af, "mov", "dl, byte ptr [ecx + 0xabe]"), (0x4866c8, "je", "0x486b23"),
            # ParseKeyBalls sets byte 0xabc for a model with key balls 4 and 5, and byte 0xabe for one that has key
            # ball 3 too.
            (0x4f0b84, "mov", "edx, 4"), (0x4f0b91, "cmp", "dword ptr [eax + edx + 0xa88], 0"),
            (0x4f0b99, "setge", "cl"), (0x4f0ba0, "mov", "edx, 5"), (0x4f0bd2, "mov", "byte ptr [edx + 0xabc], al"),
            (0x4f0c24, "mov", "al, byte ptr [edx + 0xabc]"), (0x4f0c2c, "je", "0x4f0c53"), (0x4f0c2e, "mov", "ecx, 3"),
            (0x4f0c3b, "cmp", "dword ptr [edx + ecx + 0xa88], 0"), (0x4f0c60, "mov", "byte ptr [ecx + 0xabe], dl"),
            # InitBodyAreaDefaults gives the 120 balls of species 3 their body areas from the table at 0x6cc8cc.
            (0x4f0a13, "mov", "ecx, dword ptr [eax + 0x18]"), (0x4f0a25, "cmp", "dword ptr [ebp - 0xc], 3"),
            (0x4f0a29, "je", "0x4f0a90"), (0x4f0aa2, "cmp", "dword ptr [ebp - 4], 0x78"),
            (0x4f0ab1, "mov", "ecx, dword ptr [ecx*8 + 0x6cc8cc]"), (0x4f0ab8, "mov", "dword ptr [eax + edx*4 + 0x74], ecx")])
        # BABYMASTER is of species 3 and names no jaw and no tongue, and none of the table's areas is 16.
        master = lnz_sections(self.module.get("LNZ", "BABYMASTER"))
        self.assertEqual(master["species"][0].split()[0], "3")
        self.assertEqual([row.split()[0] for row in master["key balls"][3:6]], ["-1"] * 3)
        self.assertNotIn(16, struct.unpack("<240i", self.read(0x6cc8cc, 960))[::2])


@unittest.skipUnless(GAME_DIR, "Set BABYZ_GAME_DIR to rebuilt Babyz files or an installation.")
class RebuiltFaceLayerTests(FaceLayerInputs):
    def test_the_kitchens_live_pose_view_carries_the_layers(self):
        # The Kitchen page's pose view, with the high chair's groups.
        game = Path(GAME_DIR)
        colors = indexed_bitmap(PeFile(game / KITCHEN_MODULE).get("BMP", "KITCHEN"))[3]
        view = entry_pose_view(game, colors, 0, 0, 0, room_pose=True, interactive=True, chair=True, live=True)
        form = json.loads(re.search(r'<script type="application/json" id="baby-live">(.*?)</script>', view, re.S)[1])
        # The mouth's and the brows' types and each script's frames, as JSON names them.
        self.assertEqual(form["face"], {
            "mouth": {"rest": 11, "types": {str(kind): list(LAYER_SCRIPTS[kind]) for kind in range(7, 19)}},
            "brows": {"rest": 2, "types": {str(kind): list(LAYER_SCRIPTS[kind]) for kind in range(7)}},
            "scripts": {str(script): f"{reference}:{','.join(map(str, frames))}"
                        for script, (reference, frames) in FACE_SCRIPTS.items()}})
        # Each layered group of the view has its scripts' frames, as many for each script as the group counts.
        counted = {name: [int(count) for count in frames.split(",")]
                   for name, frames in re.findall(r'<g id="layered-([^"]+)" data-frames="([^"]*)"', view)}
        self.assertEqual(set(counted), {"bite", "chew", "swallow", "hand-bite", "22", "24", "25", "108", "109", "110",
                                        "112", "113", "118", "277", "351"})
        scripts = form["layerScripts"]
        self.assertEqual({name: [len(text.split(":")[1].split(",")) if text.split(":")[1] else 0 for text in group]
                          for name, group in scripts.items()}, counted)
        self.assertEqual(scripts["bite"], ["0:", "0:"])
        self.assertEqual(scripts["swallow"], [f"{first}:{','.join(map(str, range(first, first + 13)))}"
                                              for first in (4672, 4685)])
        # The frames those scripts show that move a ball have their moves, and no other frame has.
        shown = {f"{reference}:{frame}"
                 for text in (*form["face"]["scripts"].values(), *(text for group in scripts.values() for text in group))
                 for reference, frames in [text.split(":")] for frame in frames.split(",") if frame}
        self.assertLessEqual(set(form["layers"]), shown)
        # Voice 110 adds 22 distinct moves. The spit scripts share their six moves with the other actions.
        self.assertEqual(counted["110"], [10, 15, 20, 8, 12, 17])
        self.assertEqual(scripts["351"], ["4698:4698,4702,4703,4704,4705,4706,4707"] * 2)
        self.assertIn("3171:4930", form["layers"])
        # The tray handoff adds 19 moving frames. The first and last frames are at rest.
        self.assertEqual(scripts["277"], ["4615:" + ",".join(map(str, range(4615, 4636)))])
        self.assertEqual({pair for pair in form["layers"] if pair.startswith("4615:")},
                         {f"4615:{frame}" for frame in range(4616, 4635)})
        self.assertEqual(len(form["layers"]), 341)
        self.assertLessEqual({"4906:4792", "4906:4664", "626:629", "626:631", "4636:4637", "4672:4673"},
                             set(form["layers"]))
        self.assertFalse({"626:626", "626:636", "4636:4636", "4636:4647"} & set(form["layers"]))
        self.assertEqual(moves(form["layers"]["4906:4664"])[113], (-1, -3, 1))
        # The hand, landing and mouth points move with their parents, as do the tufts and tears.
        # The stock landing point follows ball 4 even when its group is hidden.
        self.assertEqual(form["attached"]["122"], [4, 0, 30, -60])
        self.assertFalse(form["balls"][122]["shown"])
        self.assertEqual({ball: parent for ball, (parent, *_) in form["attached"].items()},
                         {"120": 119, "121": 119, "122": 4, "123": 113, "130": 83, "131": 83,
                          "132": 35, "133": 35, "134": 35, "135": 36, "136": 36, "137": 36})

    def test_the_installed_scripts_of_the_face_and_of_the_layered_actions_are_followed(self):
        for child in CHILDREN:
            with self.subTest(child):
                sources = self.sources(child)
                face = face_poses(sources)
                self.assertEqual(layered_poses(sources, ["277"]), {"277": [(4615, tuple(range(4615, 4636)))]})
                self.assertEqual(face["scripts"], FACE_SCRIPTS)
                self.assertEqual({name: (face[name]["rest"], face[name]["types"]) for name in FACE_LAYERS},
                                 {name: (token["rest"], token["types"]) for name, token in FACE_LAYERS.items()})
                # The two bites' scripts hold sounds and no frame. Each chew and each swallow is measured from its
                # first frame.
                eating = layered_poses(sources, ["bite", "chew", "swallow", "hand-bite"])
                self.assertEqual((eating["bite"], eating["hand-bite"]), ([(0, ())] * 2, [(0, ())]))
                self.assertEqual([(reference, frames[0], frames[-1], len(frames))
                                  for reference, frames in eating["chew"]],
                                 [(4636, 4636, 4647, 12)] * 2 + [(4648, 4648, 4658, 11)] * 4
                                 + [(4636, 4636, 4647, 8)] * 3)
                self.assertEqual([(reference, frames[0], frames[-1], len(frames))
                                  for reference, frames in eating["swallow"]],
                                 [(4672, 4672, 4684, 13), (4685, 4685, 4697, 13)])
                # Every vocal action the pages play is followed, and none of its scripts names a frame to be measured
                # from.
                names = [str(action) for action in dict.fromkeys((
                    *VOCAL_ACTIONS, *POOP_LAYERED, *CRY_REQUESTS, *HOLD_VOCAL, *TABLE_CRY_VOCAL, *TICKLE_GIGGLES,
                    *BLINK_ACTIONS))]
                voices = layered_poses(sources, names)
                self.assertEqual(list(voices), names)
                self.assertTrue(all(frames and reference == frames[0]
                                    for scripts in voices.values() for reference, frames in scripts))

    def test_the_reach_flexes_only_the_right_hand(self):
        layers = layer_frames(self.module, [(4615, frame) for frame in range(4615, 4636)])
        self.assertEqual(set(layers), {f"4615:{frame}" for frame in range(4616, 4635)})
        self.assertEqual({ball for packed in layers.values() for ball in moves(packed)},
                         {48, 50, 52, 54, 56, 58, 89, 91, 93, 99, 101})
        self.assertEqual(moves(layers["4615:4623"])[54], (11, 10, 9))

    def test_the_installed_layer_frames_convert_to_their_moves(self):
        layers = {pair: moves(text) for pair, text in layer_frames(self.module, [
            (4906, 4792), (4906, 4659), (4906, 4664), (626, 629), (626, 631), (626, 636), (4636, 4647),
            (4648, 4658), (4672, 4684), (4685, 4697)]).items()}
        # The last frame of the brows' second outro, of each chew and of each swallow lies where its reference frame
        # does.
        self.assertEqual(set(layers), {"4906:4792", "4906:4659", "4906:4664", "626:629", "626:631"})
        # The rest mouth moves 48 balls from the mouth's reference frame, as the first frame of the open mouth's
        # intro does. Ball 113 carries the mouth's point.
        rest, opened = layers["4906:4792"], layers["4906:4664"]
        self.assertEqual((len(rest), layers["4906:4659"]), (48, rest))
        self.assertEqual({ball: rest[ball] for ball in (*range(73, 79), *range(110, 116))},
                         {73: (2, -1, -3), 74: (2, -3, -3), 75: (2, -5, 1), 76: (0, -5, 1), 77: (-2, -2, -2),
                          78: (-2, 2, -2), 110: (2, 4, -5), 111: (3, 3, 1), 112: (1, 2, 4), 113: (-1, 2, 4),
                          114: (-3, 3, 1), 115: (-3, 5, -5)})
        # The open mouth moves 46. From the rest mouth to it ball 75 goes down by 14 and ball 113 up by 5.
        self.assertEqual(len(opened), 46)
        self.assertEqual({ball: opened[ball] for ball in (*range(73, 79), *range(110, 116))},
                         {73: (2, 6, -3), 74: (2, 6, -2), 75: (0, 9, 3), 76: (-2, 8, 3), 77: (-1, 6, 0), 78: (1, 7, 1),
                          110: (2, 6, -8), 111: (3, 2, -2), 112: (1, -3, 1), 113: (-1, -3, 1), 114: (-2, 3, -2),
                          115: (-2, 7, -8)})
        # The brows' frames move balls 37 to 46 and no other.
        self.assertEqual(layers["626:629"],
                         {37: (2, -7, 2), 38: (-3, -8, 2), 39: (3, -6, 2), 40: (-4, -6, 2), 41: (2, -3, 1),
                          42: (-4, -4, 1), 43: (0, 1, 1), 44: (-3, -2, 1), 45: (-2, 2, 0), 46: (1, 1, 0)})
        self.assertEqual(layers["626:631"],
                         {37: (6, -12, 3), 38: (-7, -14, 3), 39: (6, -8, 4), 40: (-8, -11, 3), 41: (6, -6, 2),
                          42: (-8, -8, 2), 43: (3, -1, 2), 44: (-6, -3, 1), 46: (0, -1, 0)})


if __name__ == "__main__":
    unittest.main()
