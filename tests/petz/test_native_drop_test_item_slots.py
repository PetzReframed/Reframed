"""Original facts behind the drop-test bytes (tests/petz/native-drop-test-item-slots.test.mjs).

A dropped sprite asks each scene candidate's +1a4 GetDropTest. 558 of the 612 AlpoSprite classes keep
AlpoSprite::GetDropTest 4a7890 (the target's +34 point and the dropped sprite's +28); the rest are the
classes below and 14 module classes. Besides +28, +34 and +18c, the drop tests ask the dropped sprite
for one AlpoSprite byte getter each: +140 GetBaskable (Sprite_Bask), +144 GetCaseable (the Case, the
Kitchen cabinet, the Salon closet), +14c (Sprite_Hole), +150 (Sprite_PCan), +154 (Sprite_Pres), +158
GetSBoxable (Sprite_SBox), +15c GetTBoxable (Sprite_TBox and the Coal Bag module), +178 (the Salon
closet). Every one is a single body in all 612 classes. Soak-2: a Sled dropped on the Coal Bag asked
+15c and had no route."""
from collections import Counter
from hashlib import sha256
import os
from pathlib import Path
import unittest
from unittest import mock
import capstone
import pefile
import test_native_alpo_sprite_tables as tables

GAME = Path(os.environ.get('PETZ_GAME_DIR', ''))
GETTERS = {0x140: (0x4205a0, 0x365c), 0x144: (0x4205b0, 0x365d), 0x14c: (0x4205d0, 0x365e), 0x150: (0x4205e0, 0x365f),
           0x154: (0x4205f0, 0x3660), 0x158: (0x420600, 0x3661), 0x15c: (0x420610, 0x3662), 0x178: (0x420680, 0x366a)}
# EXE drop tests: [start, end) and the vtable offsets of their indirect calls.
DROP_TESTS = {
    0x4a7890: (0x4a7936, {'0x28': 2, '0x34': 1}),  # AlpoSprite
    0x493450: (0x49352c, {'0x1a8': 1, '0x34': 1, '0x140': 1}),  # Sprite_Bask
    0x49bcf0: (0x49bdcc, {'0x1a8': 1, '0x34': 1, '0x14c': 1}),  # Sprite_Hole
    0x49e870: (0x49e94c, {'0x1a8': 1, '0x34': 1, '0x150': 1}),  # Sprite_PCan
    0x4a0460: (0x4a0523, {'0x28': 2, '0x274': 1}),  # Sprite_Pill
    0x4a0f70: (0x4a104c, {'0x1a8': 1, '0x34': 1, '0x154': 1}),  # Sprite_Pres
    0x4a28d0: (0x4a29ac, {'0x1a8': 1, '0x34': 1, '0x158': 1}),  # Sprite_SBox
    0x4a4bb0: (0x4a4c8c, {'0x1a8': 1, '0x34': 1, '0x15c': 1}),  # Sprite_TBox
    0x4dfa90: (0x4dfbf2, {'0x210': 1, '0x28': 2, '0x34': 2, '0x144': 1}),  # Sprite_Cabn
    0x4e20f0: (0x4e2245, {'0x210': 1, '0x28': 2, '0x34': 2, '0x144': 1}),  # Sprite_Case
    0x4e6420: (0x4e650e, {'0x178': 1, '0x34': 1, '0x144': 1, '0x210': 1}),  # Sprite_CClo
}


def indirect(code, address):
    disassembler = capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_32)
    return Counter(i.op_str.split('+ ')[1].rstrip(']') for i in disassembler.disasm(code, address)
                   if i.mnemonic == 'call' and i.op_str.startswith('dword ptr [e') and '+' in i.op_str)


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Original game unavailable')
class NativeDropTestItemSlotsTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        exe = pefile.PE(str(GAME / 'Petz 5.exe'))
        assert sha256(exe.__data__).hexdigest() == '908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab'
        cls.exe = exe
        ordinals = {s.ordinal: exe.OPTIONAL_HEADER.ImageBase + s.address for s in exe.DIRECTORY_ENTRY_EXPORT.symbols}
        cls.classes = {}
        with mock.patch.object(tables, 'SHARED', dict.fromkeys([0x1a4, *GETTERS])):
            cls.classes.update({('EXE', n): row for n, row in tables.alpo_tables(GAME / 'Petz 5.exe', 'EXE', ordinals).items()})
            for folder, pattern in (('Area', '*.env'), ('Toyz', '*.toy'), ('Clothes', '*.clo'), ('Catz', '*.cat'), ('Dogz', '*.dog')):
                for path in sorted((GAME / 'Resource' / folder).glob(pattern)):
                    label = f'{folder}/{path.name}'
                    cls.classes.update({(label, n): row for n, row in tables.alpo_tables(path, label, ordinals).items()})

    def test_every_class_keeps_the_drop_test_bytes(self):
        self.assertEqual(len(self.classes), 612)
        for slot, (body, offset) in GETTERS.items():
            self.assertEqual(Counter(row[1][slot] for row in self.classes.values()), Counter({body: 612}), hex(slot))
            # MOV AL,[ECX+offset]; RET
            self.assertEqual(self.exe.get_data(body - 0x400000, 7), b'\x8a\x81' + offset.to_bytes(4, 'little') + b'\xc3', hex(slot))

    def test_the_drop_test_bodies(self):
        bodies = Counter(row[1][0x1a4] if isinstance(row[1][0x1a4], int) else 'module' for row in self.classes.values())
        self.assertEqual(bodies, Counter({0x4a7890: 558, 'module': 14, 0x4a4bb0: 12, 0x4a0460: 7, 0x4a28d0: 7, 0x493450: 3, 0x49e870: 2,
                                          0x4a0f70: 2, 0x4dfa90: 2, 0x4e6420: 2, 0x49bcf0: 1, 0x4e20f0: 1, 0x4a5b50: 1}))
        for start, (end, calls) in DROP_TESTS.items():
            self.assertEqual(indirect(self.exe.get_data(start - 0x400000, end - start), start), Counter(calls), hex(start))

    def test_the_coal_bag_asks_the_dropped_sprite_tboxable(self):
        bag = pefile.PE(str(GAME / 'Resource/Toyz/Coal Bag.toy'), fast_load=True)
        base = bag.OPTIONAL_HEADER.ImageBase
        self.assertEqual(bag.get_dword_at_rva(0x48f0 + 0x1a4), 0x10001d20)  # Sprite_BagC_X1 GetDropTest
        self.assertEqual(indirect(bag.get_data(0x10001d20 - base, 0x10001dbe - 0x10001d20), 0x10001d20), Counter({'0x34': 1, '0x15c': 1, '0x1a8': 1}))
        sled = pefile.PE(str(GAME / 'Resource/Toyz/Sled.toy'), fast_load=True)
        thunk = sled.get_dword_at_rva(0x5540 + 0x15c) - sled.OPTIONAL_HEADER.ImageBase
        self.assertEqual(sled.get_data(thunk, 2), b'\xff\x25')  # the Sled imports +15c from the exe


if __name__ == '__main__':
    unittest.main()
