"""Original facts behind the shared DoDefaultPhysics slots (tests/petz/native-alpo-physics-slots.test.mjs).

AlpoSprite::DoDefaultPhysics 4a9ac0..4ac658 makes 49 virtual calls on sprites: +28, +2c, +30, +34,
+18c, +1b4, +1d4, +228, +27c and +2a8 (the receiver and its collision candidates), besides the Area
(+ac, +c0, +d8, +f0) and ledge-reference (+8) calls. Across the 612 AlpoSprite classes every one of
+28, +30, +34, +18c, +1b4, +1d4 GetDropped 420740 (which asks +21c), +21c GetGrabbing 420960 and +228
GetGrabRect 420970 is a single body. Crash report RF-A98A51D5: a thrown Mouse reached DoDefaultPhysics
through MouseSprite::DoPhysics 4cb610 (the only class with its own EXE +2bc) and asked +1d4. MouseSprite
is the only class that can run DoDefaultPhysics whose +2a8 is 519180 (RET 8)."""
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
SLOTS = (0x28, 0x2c, 0x30, 0x34, 0x18c, 0x1b4, 0x1d4, 0x21c, 0x228, 0x27c, 0x2a8, 0x2bc, 0x2c0)
BODIES = {  # [start, end) SHA256
    (0x4a9ac0, 0x4ac658): '9b19ae3b7a90f46badadf8bc78549010655d0bb221c82484fcc4e5d67f029c21',
    (0x420740, 0x420764): '503ca6d80b9e0a70131fce53ab3229ee2a3948b72ad17f58f5b08eddc1af5544',
    (0x420960, 0x42099b): '3c451f7fc2ceb35124c566c5e7e3fc040c9f6e3faf32b4e3075d5a4e840f707f',
    (0x519180, 0x519183): '1d10894625976bca9d8906f3ecf1e766b94e9219ec3bf1c30e02feea5e18e45a',
}


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Original game unavailable')
class NativeAlpoPhysicsSlotsTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        exe = pefile.PE(str(GAME / 'Petz 5.exe'))
        assert sha256(exe.__data__).hexdigest() == '908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab'
        cls.exe = exe
        ordinals = {s.ordinal: exe.OPTIONAL_HEADER.ImageBase + s.address for s in exe.DIRECTORY_ENTRY_EXPORT.symbols}
        cls.classes = {}
        with mock.patch.object(tables, 'SHARED', dict.fromkeys(SLOTS)):
            cls.classes.update({('EXE', n): row for n, row in tables.alpo_tables(GAME / 'Petz 5.exe', 'EXE', ordinals).items()})
            for folder, pattern in (('Area', '*.env'), ('Toyz', '*.toy'), ('Clothes', '*.clo'), ('Catz', '*.cat'), ('Dogz', '*.dog')):
                for path in sorted((GAME / 'Resource' / folder).glob(pattern)):
                    label = f'{folder}/{path.name}'
                    cls.classes.update({(label, n): row for n, row in tables.alpo_tables(path, label, ordinals).items()})

    def test_the_virtual_calls_of_do_default_physics(self):
        for (start, end), digest in BODIES.items():
            self.assertEqual(sha256(self.exe.get_data(start - 0x400000, end - start)).hexdigest(), digest, hex(start))
        disassembler = capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_32)
        code = self.exe.get_data(0x4a9ac0 - 0x400000, 0x4ac658 - 0x4a9ac0)
        calls = Counter(i.op_str.split('+ ')[1].rstrip(']') for i in disassembler.disasm(code, 0x4a9ac0)
                        if i.mnemonic == 'call' and i.op_str.startswith('dword ptr [e') and '+' in i.op_str)
        self.assertEqual(calls, Counter({'0x28': 29, '0x18c': 8, '0xac': 3, '0x30': 2, '0x34': 2, '0x2c': 1, '0x1b4': 1,
                                         '0x1d4': 1, '0x228': 1, '0x27c': 1, '0x2a8': 1, '0xc0': 1, '0xd8': 1, '0xf0': 1, '8': 1}))
        # GetDropped: +21c; 0 when grabbing, else whether +3c48 is set. GetGrabRect: +3bb0 or, when empty, a jump to +28.
        self.assertEqual(self.exe.get_data(0x20740, 0x24).hex(), '568bf18b06ff901c02000085c075118b86483c000085c07407b8010000005ec333c05ec3')
        self.assertEqual(self.exe.get_data(0x20960, 7).hex(), '8b81383c0000c3')  # MOV EAX,[ECX+3c38]; RET
        self.assertEqual(self.exe.get_data(0x20995, 6).hex(), '8b01ff6028c3')  # MOV EAX,[ECX]; JMP [EAX+28]
        # MouseSprite::DoPhysics: only in state 7 (+3d04) with +438 does it run Alpo DoPhysics 4a9400.
        self.assertEqual(self.exe.get_data(0xcb610, 0x21).hex(), '568bf183be043d00000775138b06ff903804000084c074078bcee8d1ddfdff5ec3')

    def test_every_alpo_sprite_class_keeps_the_shared_physics_bodies(self):
        self.assertEqual(len(self.classes), 612)
        count = lambda slot: Counter(row[1][slot] for row in self.classes.values())
        for slot, body in {0x28: 0x420c10, 0x30: 0x420c20, 0x34: 0x48d490, 0x18c: 0x4206c0, 0x1b4: 0x4a7940,
                           0x1d4: 0x420740, 0x21c: 0x420960, 0x228: 0x420970, 0x2c0: 0x4a9ac0}.items():
            self.assertEqual(count(slot), Counter({body: 612}), hex(slot))
        self.assertEqual(count(0x2c), Counter({0x4a8040: 611, 0x4ba8c0: 1}))
        self.assertEqual([n for n, row in self.classes.items() if row[1][0x2c] != 0x4a8040], [('EXE', 'CursorSprite')])
        self.assertEqual(sorted(n for n, row in self.classes.items() if row[1][0x27c] != 0x420b50),
                         [('Toyz/Flowers.toy', 'Sprite_BFly_X1'), ('Toyz/Red Toy Car.toy', 'Sprite_Auto_R1'), ('Toyz/Surprise.toy', 'Sprite_Bubl_B2')])

    def test_the_mouse_is_the_only_physics_class_with_the_ret8_foley(self):
        bodies = Counter(row[1][0x2bc] if isinstance(row[1][0x2bc], int) else 'module' for row in self.classes.values())
        self.assertEqual(bodies, Counter({0x4a9400: 573, 0x405ce0: 36, 'module': 2, 0x4cb610: 1}))
        self.assertEqual([(n, hex(row[0])) for n, row in self.classes.items() if row[1][0x2bc] == 0x4cb610], [(('EXE', 'MouseSprite'), '0x5b7124')])
        # 405ce0 (RET) classes never run DoDefaultPhysics; of the rest, only MouseSprite keeps 519180 at +2a8.
        physics = [n for n, row in self.classes.items() if row[1][0x2bc] != 0x405ce0 and row[1][0x2a8] == 0x519180]
        self.assertEqual(physics, [('EXE', 'MouseSprite')])
        self.assertEqual(self.exe.get_data(0x5ce0, 1).hex(), 'c3')


if __name__ == '__main__':
    unittest.main()
