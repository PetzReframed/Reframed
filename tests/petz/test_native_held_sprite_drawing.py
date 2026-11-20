"""Original facts behind drawing a sprite a pet holds in a ball (tests/petz/native-ballz-held-toy-drawing.test.mjs).



The Ballz loop (459140) calls +70 on every object retained in a ball. +70 of every AlpoSprite class in

Petz 5.exe and the Resource modules is XSprite::DrawStacked 48d230, which calls

this->+74(this+140, this+140, port, flags); so the port routes a held sprite's +70 through the same +74

dispatch the world frame draws it with. The holdable classes (ToySprite, PetSprite and MouseSprite) keep

the +74 bodies pinned here. Carrying (Pet ShiftSprite 47f4a0) and tugging a toy out of a pet's mouth

(51e910) the hand dragging it (+1a0, AlpoSprite 4a7780) and dropping it on the Case (+144, +210) reach +10, +28, +34, +3c, +44, +48, +10c, +1a0, +220 and +224, the same bodies in every class (IsPet +10

is 4cfdb0 for the pets), and +40, which a few modules own (OWN_HOLD). Owner report RF-7B753E9C."""

from collections import Counter

from hashlib import sha256

import os

from pathlib import Path

import struct

import unittest

import pefile

from capstone import Cs, CS_ARCH_X86, CS_MODE_32

from test_native_startup_area_host_rtti import host_classes



GAME = Path(os.environ.get('PETZ_GAME_DIR', ''))

SLOTS = (0xc, 0x10, 0x28, 0x34, 0x3c, 0x40, 0x44, 0x48, 0x6c, 0x70, 0x74, 0x10c, 0x144, 0x1a0, 0x210, 0x220, 0x224)



# +74 of the holdable classes: body -> class count (EXE address, or a module's own 'rva0x..').

HELD_DRAW_BODIES = {

    0x4ac7e0: 287,  # AlpoSprite::Draw (balls, chews, treats, pillows, Sprite_Clot_Flat garments, ...)

    0x4cbdc0: 100,  # Mouse/Milk/Bone/Sprite_Clot_More: ScriptSprite::Draw 481bb0 without the Pet gate

    0x4d3400: 35,   # PetSprite::Draw (PetSprite, CatSprite, DogSprite and the 32 breeds)

    0x494f60: 10, 0x49ff60: 7, 0x493ac0: 3, 0x496660: 3, 0x499cf0: 2, 0x4a19d0: 2, 0x49c1e0: 1,

}

OWN_HELD_DRAW = {

    'Toyz/Bird Feeder.toy': 'rva0x20a0', 'Toyz/Cat Night Light.toy': 'rva0x1b20', 'Toyz/Circus Cannon.toy': 'rva0x1c50',

    'Toyz/Cuckoo Clock.toy': 'rva0x1600', 'Toyz/Enchanted Box.toy': 'rva0x2370', 'Toyz/Goldfish Bowl.toy': 'rva0x2c30',

    'Toyz/Haunted Box.toy': 'rva0x28d0', 'Toyz/Marble Vase.toy': 'rva0x1b40', 'Toyz/Music Box.toy': 'rva0x2440',

    'Toyz/Paw Night Light.toy': 'rva0x1b30', 'Toyz/Treasure Chest.toy': 'rva0x1b10', 'Toyz/Yarn Ball.toy': 'rva0x1790',

}



# +40 SetHoldPoint: AlpoSprite 4a82b0 except these modules' own bodies.

OWN_HOLD = {

    ('Toyz/Bacon Treat Box.toy', 'Sprite_Trea_B2'): 'rva0x1d90', ('Toyz/Bacon Treat Box.toy', 'Sprite_TBox_B2'): 'rva0x1e30',

    ('Toyz/Bird Feeder.toy', 'Sprite_Cloc_B1'): 'rva0x1890', ('Toyz/Cat Night Light.toy', 'Sprite_Cloc_C2'): 'rva0x11f0',

    ('Toyz/Paw Night Light.toy', 'Sprite_Cloc_P1'): 'rva0x11f0', ('Toyz/Enchanted Box.toy', 'Sprite_EBox_A1'): 'rva0x12a0',

    ('Toyz/Nest Bed.toy', 'Sprite_Bask_N1'): 'rva0x1560', ('Toyz/Scarecrow Ragdoll.toy', 'Sprite_Chew_R1'): 'rva0x1880',

    ('Toyz/Unicorn.toy', 'Sprite_Chew_U1'): 'rva0x18c0', ('Toyz/Spider Snacks Box.toy', 'Sprite_Trea_S1'): 'rva0x1ae0',

    ('Toyz/Spider Snacks Box.toy', 'Sprite_TBox_S1'): 'rva0x1b80', ('Toyz/Sponge.toy', 'Sprite_Spon_S1'): 'rva0x1420',

    ('Toyz/Towel.toy', 'Sprite_Towl_T1'): 'rva0x1650',

}





def alpo_slots(path, label, exe_ordinals):

    """{class: (bases, AlpoSprite table, {slot: target})}: an EXE address (module import thunks resolved) or 'rva0x..'."""

    pe = pefile.PE(str(path), fast_load=True)

    base, image = pe.OPTIONAL_HEADER.ImageBase, pe.get_memory_mapped_image()

    thunks = {}

    if label != 'EXE':

        pe.parse_data_directories(directories=[pefile.DIRECTORY_ENTRY['IMAGE_DIRECTORY_ENTRY_IMPORT']])

        for entry in getattr(pe, 'DIRECTORY_ENTRY_IMPORT', []):

            for imported in entry.imports:

                if imported.name is None and imported.ordinal in exe_ordinals:

                    thunks[imported.address] = exe_ordinals[imported.ordinal]

    out = {}

    for name, (bases, _mdisp, _pdisp, tables, displacements) in host_classes(path).items():

        if 'XSprite' not in bases:

            continue

        assert 'AlpoSprite' in bases, (label, name)  # every XSprite class is an AlpoSprite

        table = [va for va, offset in tables if offset == displacements['AlpoSprite']]

        assert len(table) == 1, (label, name)

        targets = {}

        for slot in SLOTS:

            target = struct.unpack_from('<I', image, table[0] - base + slot)[0]

            if label == 'EXE':

                targets[slot] = target

            elif image[target - base:target - base + 2] == b'\xff\x25':

                targets[slot] = thunks[struct.unpack_from('<I', image, target - base + 2)[0]]

            else:

                targets[slot] = f'rva0x{target - base:x}'

        out[name] = (bases, table[0] if label == 'EXE' else table[0] - base, targets)

    return out





@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Original game unavailable')

class NativeHeldSpriteDrawingTests(unittest.TestCase):

    @classmethod

    def setUpClass(cls):

        exe = pefile.PE(str(GAME / 'Petz 5.exe'))

        assert sha256(exe.__data__).hexdigest() == '908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab'

        cls.exe = exe

        ordinals = {s.ordinal: exe.OPTIONAL_HEADER.ImageBase + s.address for s in exe.DIRECTORY_ENTRY_EXPORT.symbols}

        cls.classes = {('EXE', n): row for n, row in alpo_slots(GAME / 'Petz 5.exe', 'EXE', ordinals).items()}

        for folder, pattern in (('Area', '*.env'), ('Toyz', '*.toy'), ('Clothes', '*.clo'), ('Catz', '*.cat'), ('Dogz', '*.dog')):

            for path in sorted((GAME / 'Resource' / folder).glob(pattern)):

                label = f'{folder}/{path.name}'

                cls.classes.update({(label, n): row for n, row in alpo_slots(path, label, ordinals).items()})

        cls.held = {key: row for key, row in cls.classes.items()

                    if 'ToySprite' in row[0] or 'PetSprite' in row[0] or key == ('EXE', 'MouseSprite')}



    def code(self, address, n):

        return [(i.mnemonic, i.op_str) for i in Cs(CS_ARCH_X86, CS_MODE_32).disasm(self.exe.get_data(address - 0x400000, n), address)]



    def test_draw_stacked_draws_through_plus_74_with_the_live_rect_as_clip_and_bounds(self):

        self.assertEqual(self.code(0x48d230, 0x1c), [

            ('mov', 'edx, dword ptr [ecx]'), ('push', 'esi'), ('mov', 'esi, dword ptr [esp + 0xc]'), ('lea', 'eax, [ecx + 0x140]'),

            ('push', 'esi'), ('mov', 'esi, dword ptr [esp + 0xc]'), ('push', 'esi'), ('push', 'eax'), ('push', 'eax'),

            ('call', 'dword ptr [edx + 0x74]'), ('pop', 'esi'), ('ret', '8')])



    def test_every_sprite_class_holds_draw_stacked_at_plus_70(self):

        self.assertEqual(len(self.classes), 612)

        self.assertEqual(Counter(row[2][0x70] for row in self.classes.values()), Counter({0x48d230: 612}))



    def test_holdable_classes_keep_the_pinned_plus_74_bodies(self):

        self.assertEqual(len(self.held), 462)

        draws = Counter(row[2][0x74] for row in self.held.values())

        own = {module: row[2][0x74] for (module, _), row in self.held.items() if isinstance(row[2][0x74], str)}

        self.assertEqual(own, OWN_HELD_DRAW)

        self.assertEqual({k: v for k, v in draws.items() if not isinstance(k, str)}, HELD_DRAW_BODIES)

        for name, body in (('MouseSprite', 0x4cbdc0), ('PetSprite', 0x4d3400), ('CursorSprite', 0x4baf80), ('Sprite_Clot_More', 0x4cbdc0), ('Sprite_Clot_Flat', 0x4ac7e0)):

            self.assertEqual(self.classes[('EXE', name)][2][0x74], body, name)

        self.assertEqual(self.classes[('Toyz/Haunted Box.toy', 'Sprite_HBox_A1')][1], 0x696c)

        self.assertEqual(self.classes[('Toyz/Enchanted Box.toy', 'Sprite_EBox_A1')][1], 0x65a8)



    def test_a_carried_child_forwards_plus_10c_through_its_plus_40(self):

        self.assertEqual(Counter(row[2][0x10c] for row in self.held.values()), Counter({0x47f510: 462}))

        self.assertEqual(self.code(0x47f510, 0x17), [

            ('mov', 'edx, dword ptr [esp + 8]'), ('mov', 'eax, dword ptr [ecx]'), ('push', 'edx'), ('mov', 'edx, dword ptr [esp + 8]'),

            ('push', 'edx'), ('lea', 'edx, [esp + 0xc]'), ('push', 'edx'), ('call', 'dword ptr [eax + 0x40]'), ('ret', '8')])

        self.assertEqual(self.classes[('Toyz/Enchanted Box.toy', 'Sprite_EBox_A1')][2][0x40], 'rva0x12a0')

        self.assertEqual(self.classes[('Toyz/Haunted Box.toy', 'Sprite_HBox_A1')][2][0x40], 0x4a82b0)

        for module in ('Enchanted Box', 'Cat Night Light', 'Paw Night Light'):  # the night lights' +40 is the same body

            box = pefile.PE(str(GAME / f'Resource/Toyz/{module}.toy'), fast_load=True)

            self.assertEqual(sha256(box.get_data(0x12a0 if module == 'Enchanted Box' else 0x11f0, 150)).hexdigest(), '140e71de5f18fe9b7d55356fff72fa2e27b0e07e88ecf84982e71e964e7594db')



    def test_carrying_and_tugging_reach_the_same_bodies_in_every_class(self):

        for slot, body in ((0x28, 0x420c10), (0x34, 0x48d490), (0x1a0, 0x4a7780), (0x144, 0x4205b0), (0x210, 0x4a8620), (0x3c, 0x4a8180), (0x44, 0x420840), (0x48, 0x4207b0), (0x220, 0x4a86e0), (0x224, 0x4a88b0)):

            self.assertEqual(Counter(row[2][slot] for row in self.classes.values()), Counter({body: 612}), hex(slot))

        pets = {key for key, row in self.classes.items() if 'PetSprite' in row[0]}
        # +0c GetIsChrz (a pickup plan asks its target): 4cfdb0 for the pets, the Mouse and CharacterSprite.
        self.assertEqual({key for key, row in self.classes.items() if row[2][0xc] != 0x4b2670}, pets | {('EXE', 'MouseSprite'), ('EXE', 'CharacterSprite')})
        self.assertEqual({row[2][0xc] for row in self.classes.values()}, {0x4b2670, 0x4cfdb0})

        self.assertEqual(len(pets), 35)

        self.assertEqual({key: row[2][0x10] for key, row in self.classes.items() if row[2][0x10] != 0x4b2670}, {key: 0x4cfdb0 for key in pets})

        self.assertEqual({key: row[2][0x40] for key, row in self.held.items() if row[2][0x40] != 0x4a82b0}, OWN_HOLD)

        self.assertEqual(self.code(0x4b2670, 3), [('xor', 'al, al'), ('ret', '')])

        self.assertEqual(self.code(0x4cfdb0, 3), [('mov', 'al, 1'), ('ret', '')])

        self.assertEqual(self.code(0x4a88b0, 0x3e)[4:11], [('push', '0'), ('mov', 'edi, dword ptr [esi]'), ('call', '0x4ba5a0'), ('push', 'eax'),

            ('mov', 'ecx, esi'), ('call', 'dword ptr [edi + 0x220]'), ('mov', 'edi, dword ptr [esi]')])



    def test_a_switched_toy_is_deleted_through_its_own_plus_6c(self):
        # PlanSwitchSprite (56c210) phase 48 (0x30): the sprite the pet holds (+330c, read at 56c459) is asked +18c(4) and,
        # unless that is 100, deleted through its own +6c(1) (56c51d..56c538) once the Stick or Bone is made. +6c is
        # AlpoSprite 4a85e0 in every class but the pets (4d3cd0) and Sprite_Spra/Sprite_Danc (499cc0: the +3c68 child's +6c,
        # then 4a85e0). Owner report RF-FECCA378 (tests/petz/native-ballz-held-toy-drawing.test.mjs).
        self.assertEqual(Counter(row[2][0x6c] for row in self.classes.values()), Counter({0x4a85e0: 570, 0x4d3cd0: 35, 0x499cc0: 7}))
        pets = {key for key, row in self.classes.items() if 'PetSprite' in row[0]}
        self.assertEqual({key for key, row in self.classes.items() if row[2][0x6c] == 0x4d3cd0}, pets)
        self.assertEqual({key[1] if key[0] == 'EXE' else key[1].rsplit('_', 1)[0] for key, row in self.classes.items() if row[2][0x6c] == 0x499cc0}, {'Sprite_Spra', 'Sprite_Danc'})
        self.assertEqual(self.code(0x56c457, 8), [('mov', 'edx, dword ptr [esi]'), ('mov', 'ebx, dword ptr [esi + 0x330c]')])
        self.assertEqual(self.code(0x56c51d, 0x1e), [('test', 'ebx, ebx'), ('je', '0x56c53b'), ('mov', 'edx, dword ptr [ebx]'), ('push', '4'),
            ('mov', 'ecx, ebx'), ('call', 'dword ptr [edx + 0x18c]'), ('cmp', 'eax, 0x64'), ('je', '0x56c53b'), ('mov', 'eax, dword ptr [ebx]'),
            ('push', '1'), ('mov', 'ecx, ebx'), ('call', 'dword ptr [eax + 0x6c]')])
        self.assertEqual(self.code(0x499cc8, 0x18), [('mov', 'ecx, dword ptr [esi + 0x3c68]'), ('test', 'ecx, ecx'), ('je', '0x499cd8'),
            ('mov', 'eax, dword ptr [ecx]'), ('push', 'edi'), ('call', 'dword ptr [eax + 0x6c]'), ('push', 'edi'), ('mov', 'ecx, esi'), ('call', '0x4a85e0')])
        self.assertEqual([i for i in self.code(0x4a85e0, 0x40) if i[0] in ('call', 'ret') or i[1].startswith('byte ptr [esi + 0x1c8]')],
            [('call', '0x4ced30'), ('call', '0x4cdf00'), ('mov', 'byte ptr [esi + 0x1c8], bl'), ('ret', '4')])
    def test_the_enchanted_box_grab_and_drop_bodies(self):

        # +198 10002090: +2a4(local, 2, 0, 100, 0, 0), then RunClicksGrabbed("GrabbedA"); +19c 100020d0:

        # RunClicksDropped(open ? SpinA : DropA, open ? SpinA : RestA), then +38 at the +34 point 5 lower.

        box = pefile.PE(str(GAME / 'Resource/Toyz/Enchanted Box.toy'), fast_load=True)

        for rva, n, digest in ((0x2090, 0x33, '33c94f1334354842b2153a57bcd07ecbd7f9e507df5e6dc4efe122a87cef0198'), (0x20d0, 0x5e, '6a29b07acf3d417162305e603ef1f2ea4056c3632b2280dd3467eea75c476e0d')):

            self.assertEqual(sha256(box.get_data(rva, n)).hexdigest(), digest, hex(rva))

        self.assertEqual([box.get_data(rva, 9).split(b'\0')[0] for rva in (0x87bc, 0x87b4, 0x8784, 0x87c8)], [b'GrabbedA', b'SpinA', b'RestA', b'DropA'])





if __name__ == '__main__':

    unittest.main()

