import os
import struct
import unittest
from pathlib import Path

import pefile
from capstone import Cs, CS_ARCH_X86, CS_MODE_32

# Root tables of the constructed starter, ball, chew, disc, doll, Plush and 3D toy modules.
STAR = ['Rubber Star Ball', 'Tennis Ball', 'Jingle Ball', 'Soccer Ball', 'Rubber Duo Ball',
        'Red And Yellow Circus Ball', 'Striped Circus Ball', 'Hair Ball']
MODULES = ([(name, 0x249c, 'star') for name in STAR] +
           [('Yarn Ball', 0x34a0, 'yarn'), ('Beach Ball', 0x34a0, 'beach')] +
           [(name, 0x249c, 'chew') for name in ['Chewy Sneaker', 'Leprechaun', 'Wool Chew Doll']] +
           [(name, 0x24ac, 'toss') for name in ['Green Flying Disk', 'Yellow Flying Disk']] +
           [(name, 0x350c, 'ragdoll') for name in ['Scarecrow Ragdoll', 'Unicorn']] +
           [('Catz Plush', 0x5568, 'plush'), ('Dogz Plush', 0x4548, 'plush'), ('Parrot Plush', 0x4548, 'plush')] +
           [('Bone', 0x24cc, 'bone'), ('Fish Bone', 0x24cc, 'bone'), ('Stick', 0x24e4, 'stick'),
            ('Driftwood', 0x24e4, 'stick'), ('Tug Toy', 0x24dc, 'tug'), ('Milk Bottle', 0x24dc, 'milk'),
            ('Auto-Rolling Ball', 0x4530, 'autoroll')])
# Slots the pet-side routers send to one shared EXE body for every module above:
# chase filter +240; pickup state +c/+38/+18c; pickup and script attachments
# +10/+1c/+20/+26c/+270/+214/+fc/+104/+220/+280/+288; shift sprite +28/+3c/+10c/+44/+48;
# held-toy drawing +70 (DrawStacked); scene removal +1a0.
SHARED = {0x240: 0x4b2670, 0xc: 0x4b2670, 0x38: 0x4a80a0, 0x18c: 0x4206c0, 0x10: 0x4b2670,
          0x1c: 0x4b2670, 0x20: 0x4cfdb0, 0x26c: 0x420b10, 0x270: 0x420b30, 0x214: 0x420940,
          0xfc: 0x47f200, 0x104: 0x47f3a0, 0x220: 0x4a86e0, 0x280: 0x420b60, 0x288: 0x420b80,
          0x28: 0x420c10, 0x3c: 0x4a8180, 0x10c: 0x47f510, 0x44: 0x420840, 0x48: 0x4207b0,
          0x70: 0x48d230, 0x1a0: 0x4a7780}
USED = {'star': 0x4a88f0, 'yarn': 0x4a88f0, 'beach': 0x4a88f0, 'toss': 0x4a88f0, 'bone': 0x4a88f0,
        'stick': 0x4a88f0, 'tug': 0x4a88f0, 'milk': 0x4a88f0, 'autoroll': 0x4a88f0,
        'chew': 0x495aa0, 'ragdoll': 0x495aa0}
FREE_BALL = {'bone': 0x4946b0, 'milk': 0x49d270, 'stick': 0x4a3e60, 'tug': 0x4a5bd0}


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR')
class ToySharedBodiesEvidence(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.root = Path(os.environ['PETZ_GAME_DIR'])
        cls.exe = pefile.PE(str(cls.root / 'Petz 5.exe'))
        cls.exports = {item.ordinal: 0x400000 + item.address for item in cls.exe.DIRECTORY_ENTRY_EXPORT.symbols}
        cls.modules = {}

    def slot(self, name, table, slot):
        module = self.modules.get(name) or pefile.PE(str(self.root / 'Resource/Toyz' / f'{name}.toy'))
        self.modules[name] = module
        imports = {item.address: item.ordinal for entry in module.DIRECTORY_ENTRY_IMPORT for item in entry.imports}
        pointer, = struct.unpack('<I', module.get_data(table + slot, 4))
        thunk = module.get_data(pointer - 0x10000000, 6)
        if thunk[:2] != bytes.fromhex('ff25'):
            return ('module', pointer - 0x10000000)
        return self.exports[imports[struct.unpack('<I', thunk[2:])[0]]]

    def test_router_slots_share_one_exe_body_in_every_module(self):
        for name, table, _kind in MODULES:
            for slot, body in SHARED.items():
                with self.subTest(module=name, slot=hex(slot)):
                    self.assertEqual(self.slot(name, table, slot), body)
        for name, table in [('Cheese', 0x3860), ('Cheese', 0x350c), ('Wool Scratching Post', 0x249c),
                            ('Cuckoo Clock', 0x24a0)]:
            with self.subTest(module=name, table=hex(table)):
                self.assertEqual(self.slot(name, table, 0x1a0), 0x4a7780)

    def test_used_and_free_ball_bodies_by_class(self):
        for name, table, kind in MODULES:
            with self.subTest(module=name):
                if kind in USED:
                    self.assertEqual(self.slot(name, table, 0x274), USED[kind])
                expected = FREE_BALL.get(kind, ('module', 0x1ac0) if kind == 'autoroll' else 0x4cfdc0)
                self.assertEqual(self.slot(name, table, 0x2b0), expected)
        names = {0x495aa0: 'Sprite_Chew::SetUsed', 0x4a88f0: 'AlpoSprite::SetUsed'}
        self.assertEqual(set(USED.values()), set(names))

    def test_state1_event_calls_and_each_modules_sound_body(self):
        # State1 (504250..) events 8 and 9 call the held target's +2a8 (2,-1)/(8,-1) and +274 (pet).
        self.assertEqual(self.exe.get_data(0x5045c7 - 0x400000, 18).hex(), '8b8e1c4b00006aff6a028b01ff90a8020000')
        self.assertEqual(self.exe.get_data(0x50460a - 0x400000, 18).hex(), '8b8e1c4b00006aff6a088b11ff92a8020000')
        self.assertEqual(self.exe.get_data(0x5045ee - 0x400000, 15).hex(), '8b8e1c4b0000568b01ff9074020000')
        # Fish Bone, Yarn Ball and the Auto-Rolling Ball publish PlayFoleySound 4a8ce0; both Circus balls'
        # 10001260 only forward their two arguments to it; the others have their own body.
        base = {'Fish Bone', 'Yarn Ball', 'Auto-Rolling Ball'}
        forward = {'Red And Yellow Circus Ball', 'Striped Circus Ball'}
        for name, table, _kind in MODULES:
            with self.subTest(module=name):
                body = self.slot(name, table, 0x2a8)
                self.assertEqual(body == 0x4a8ce0, name in base)
                if name in forward:
                    self.assertEqual(body, ('module', 0x1260))
                    module = self.modules[name]
                    self.assertEqual(module.get_data(0x1260, 10).hex(), '8b4424088b5424045052')
                    imports = {item.address: item.ordinal for entry in module.DIRECTORY_ENTRY_IMPORT for item in entry.imports}
                    self.assertEqual(module.get_data(0x126a, 2).hex(), 'ff15')
                    self.assertEqual(self.exports[imports[struct.unpack('<I', module.get_data(0x126c, 4))[0]]], 0x4a8ce0)
                elif name not in base:
                    self.assertEqual(body[0], 'module')

    def test_carried_3d_toys_align_to_the_pet(self):
        # PetSprite::RunUpdate: a carried sprite with adjectives 0 = 6 and 5 = 100 gets +2f0 (pet, enabled,
        # on mouth ball 3, +153c byte); every ToySprite3D module publishes AlignToPet 4ecc30 there.
        self.assertEqual(self.exe.get_data(0x4d3269 - 0x400000, 11).hex(), '5150568bcdff92f0020000')
        for name, table, kind in MODULES:
            if kind in ('bone', 'milk', 'stick', 'tug', 'autoroll'):
                with self.subTest(module=name):
                    self.assertEqual(self.slot(name, table, 0x2f0), 0x4ecc30)

    def test_occupied_target_asks_each_goal_rows_second_target_if_it_is_a_pet(self):
        # Pet+7e4 (57e440): a goal row's second target (+24) answers +10 (IsThisAPet); a toy says 4b2670.
        self.assertEqual(self.exe.get_data(0x57e45c - 0x400000, 3).hex(), '8b4824')
        self.assertEqual(self.exe.get_data(0x57e485 - 0x400000, 5).hex(), '8b11ff5210')

    def test_free_ball_bodies_write_their_two_outputs(self):
        # Each body: attach kind 1 compares the ball with one constant; outputs [esp+c]/[esp+10]; RET 10.
        expected = {0x4946b0: (4, [(2, 0x40), (4, -0x40), (3, 0)]), 0x49d270: (2, [(1, 0x40), (2, -0x40), (0, 0)]),
                    0x4a3e60: (6, [(0, 0x40), (6, -0x40), (3, 0)]), 0x4a5bd0: (0, [(4, 0x80), (0, 0), (3, 0x40)])}
        disassembler = Cs(CS_ARCH_X86, CS_MODE_32)
        for address, (ball, outputs) in expected.items():
            code = list(disassembler.disasm(self.exe.get_data(address - 0x400000, 0x54), address))
            self.assertEqual((code[0].mnemonic, code[0].op_str), ('cmp', 'dword ptr [esp + 4], 1'))
            compare = [i for i in code[:4] if i.op_str.startswith('dword ptr [esp + 8]') or i.mnemonic == 'test']
            self.assertTrue(compare)
            if ball:
                self.assertEqual(compare[0].op_str, f'dword ptr [esp + 8], {ball}')
            stores = [struct.unpack('<i', struct.pack('<I', int(i.op_str.split(', ')[1], 16)))[0]
                      for i in code if i.mnemonic == 'mov' and i.op_str.startswith('dword ptr [e')
                      and not i.op_str.startswith('dword ptr [esp')]
            self.assertEqual([tuple(stores[i:i + 2]) for i in range(0, 6, 2)], outputs)
            self.assertEqual(sum(1 for i in code[:20] if i.mnemonic == 'ret' and i.op_str == '0x10'), 3)


if __name__ == '__main__':
    unittest.main()
