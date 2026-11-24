import os
from pathlib import Path
import struct
import unittest

import capstone
import pefile


# Plan 24 phase 4 orders the pet just behind its bowl (+3b7c = bowl,
# +3b8c = 1). The order is cleared only by Pet +2e0 (5523f0), which
# GoalManager +54 (51bb50) and +58 (51bb80) call when the goal ends. A failed
# dock reaches phase 7, which jumps back to phase 0 through GoalManager +68
# without +2e0, and the re-approach does not write +3b8c either. The original
# therefore keeps the behind-the-bowl order while the pet walks up again, and
# Alpo::DoPhysics shoves the bowl. Phase 4 also sets the order before the dock
# walk, while the pet may still stand in front of the bowl. This pins that
# original defect; the port applies the order once docked (phase 8) and clears
# its own order on re-approach (petz/pets/bugs/original/plan-24-sorts-the-pet-behind-the-bowl.md, tests/petz/native-plan-batch-h.test.mjs).
# With no order at all, the scene sort still keeps a pet that walks across its
# bowl in the place it had while they overlap; the port marks the walking pet.
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'original executable required')
class EatDrinkFromBowlRedockOrderEvidence(unittest.TestCase):
    def setUp(self):
        self.exe = pefile.PE(str(Path(os.environ['PETZ_GAME_DIR']) / 'Petz 5.exe'))
        self.disassembler = capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_32)

    def read(self, address, size):
        return self.exe.get_data(address - 0x400000, size)

    def code(self, address, size):
        return [(i.address, i.mnemonic, i.op_str) for i in self.disassembler.disasm(self.read(address, size), address)]

    def test_goal_end_is_the_order_reset(self):
        for table in [0x5b7e28, 0x5b88c0, 0x5b92d8]:
            self.assertEqual(struct.unpack('<I', self.read(table + 0x2e0, 4))[0], 0x5523f0)
        reset = self.code(0x5523f0, 0x43)
        self.assertIn((0x55242d, 'mov', 'dword ptr [ecx + 0x3b8c], esi'), reset)
        self.assertIn((0x552424, 'or', 'esi, 0xffffffff'), reset)
        for slot, body in [(0x54, 0x51bb50), (0x58, 0x51bb80), (0x5c, 0x51bb30), (0x68, 0x51cd50)]:
            self.assertEqual(struct.unpack('<I', self.read(0x5bf1ec + slot, 4))[0], body)
        self.assertIn((0x51bb58, 'call', 'dword ptr [eax + 0x2e0]'), self.code(0x51bb50, 0x21))
        self.assertIn((0x51bb88, 'call', 'dword ptr [eax + 0x2e0]'), self.code(0x51bb80, 0x21))
        for body, size in [(0x51bb30, 0x12), (0x51cd50, 139)]:
            self.assertFalse([i for i in self.code(body, size) if i[2].endswith('+ 0x2e0]')])

    def test_original_order_release_marks_the_sprite_for_resorting(self):
        # SetHolder (4a86e0) releases an order by setting the one-shot re-sort
        # byte +3b78, clearing +3b7c and storing -1 in +3b8c; the scene sort
        # (4c1ce0) clears +3b78 again. The port's Plan 24 clears follow it.
        release = self.code(0x4a87c6, 0x3b)
        self.assertEqual(release[0], (0x4a87c6, 'mov', 'byte ptr [esi + 0x3b78], 1'))
        self.assertIn((0x4a87f0, 'mov', 'dword ptr [eax + 0xc], 0'), release)
        self.assertIn((0x4a87f7, 'mov', 'dword ptr [esi + 0x3b8c], 0xffffffff'), release)
        self.assertEqual(self.code(0x4c1f0d, 7), [(0x4c1f0d, 'mov', 'byte ptr [eax + 0x3b78], 0')])

    def test_failed_dock_rejumps_without_clearing_the_order(self):
        handlers = struct.unpack('<15I', self.read(0x559340, 60))
        phases = self.read(0x55937c, 73)
        self.assertEqual(handlers[phases[7]], 0x5590a2)
        self.assertEqual(handlers[phases[0]], 0x558dfc)
        self.assertEqual(self.code(0x5590a2, 0x13), [
            (0x5590a2, 'mov', 'byte ptr [edi + 0x6c], 1'),
            (0x5590a6, 'mov', 'esi, dword ptr [esi + 0x3d50]'),
            (0x5590ac, 'push', 'ebx'),
            (0x5590ad, 'push', 'edi'),
            (0x5590ae, 'mov', 'eax, dword ptr [esi]'),
            (0x5590b0, 'mov', 'ecx, esi'),
            (0x5590b2, 'call', 'dword ptr [eax + 0x68]'),
        ])
        phase0 = self.code(0x558dfc, 0x71)
        self.assertEqual([i[2] for i in phase0 if i[1] == 'call' and i[2].startswith('dword ptr [e')],
                         ['dword ptr [edx + 0x36c]', 'dword ptr [eax + 0x3a0]', 'dword ptr [edx + 0x740]', 'dword ptr [edx + 0x6b8]'])
        self.assertEqual(handlers[phases[4]], 0x558ee9)
        phase4 = self.code(0x558ee9, 0x1a0)
        self.assertIn((0x558f59, 'cmp', 'eax, 6'), phase4)
        self.assertIn((0x559035, 'mov', 'dword ptr [esi + 0x3b8c], eax'), phase4)
        dock = [i[0] for i in phase4 if i[1] == 'call' and i[2].endswith('+ 0x654]')]
        self.assertEqual(len(dock), 1)
        self.assertGreater(dock[0], 0x559035)
        for table in [0x5b7e28, 0x5b88c0, 0x5b92d8]:
            for slot, body in [(0x740, 0x4f5a70), (0x744, 0x4f5ba0), (0x6b8, 0x4f4990), (0x654, 0x4f3cb0)]:
                self.assertEqual(struct.unpack('<I', self.read(table + slot, 4))[0], body)
        for body, size in [(0x4f5a70, 295), (0x4f5ba0, 151), (0x4f4990, 109), (0x4f3cb0, 378), (0x558dfc, 0x71)]:
            self.assertFalse([i for i in self.code(body, size) if '+ 0x3b8c]' in i[2]], hex(body))

    def test_sort_keeps_an_overlapping_pair_unless_one_is_marked(self):
        # Host::FixZOrder (4c1ce0) compares two neighbours by depth only when the
        # sort is forced, when either has the re-sort byte +3b78, or when their
        # rectangles do not overlap (4c1d82..4c1dd3); an overlapping pair keeps its
        # order. Neither Plan 24 nor the walk it starts ever sets +3b78, so a pet
        # crossing its bowl from behind stays drawn behind it. The port marks the
        # pet on every update of phase 1 (petz/pets/bugs/original/plan-24-sorts-the-pet-behind-the-bowl.md).
        rule = [(m, o) for _, m, o in self.code(0x4c1d82, 0x53)]
        self.assertEqual(rule[:9], [('mov', 'al, byte ptr [esp + 0x4c]'), ('test', 'al, al'), ('jne', '0x4c1dd5'),
                                    ('mov', 'al, byte ptr [esi + 0x3b78]'), ('test', 'al, al'), ('jne', '0x4c1dd5'),
                                    ('mov', 'al, byte ptr [edi + 0x3b78]'), ('test', 'al, al'), ('jne', '0x4c1dd5')])
        self.assertEqual([o for m, o in rule if m.startswith('j')][3:], ['0x4c1dd5', '0x4c1dd5', '0x4c1dd5', '0x4c1e34'])
        self.assertEqual(rule[-1], ('jg', '0x4c1e34'))
        self.assertEqual(self.code(0x4c1dd5, 6), [(0x4c1dd5, 'mov', 'eax, dword ptr [esi + 0x3b6c]')])
        for body, size in [(0x558da0, 0x59f), (0x4f5a70, 295), (0x4f4990, 109), (0x4f5ba0, 151), (0x4f3cb0, 378)]:
            self.assertFalse([i for i in self.code(body, size) if '+ 0x3b78]' in i[2]], hex(body))


if __name__ == '__main__':
    unittest.main()
