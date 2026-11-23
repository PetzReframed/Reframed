"""Original facts behind the Kitchen cabinet's child routing (native-kitchen-cabinet.js child).

Sprite_Cabn's MoveAlpoInside 4dfc00, GetHostList predicate (ToyzMatch +20, Match +68), FixRects
4e0140, Draw 4e05b0 and GetDropTest 4dfa90 call these virtual slots of a stored or dropped toy:
+18c, +1a8, +68, +20, +28, +34, +144, +210, +1cc, +2cc, +2d4, +1f0 and, for stacking, the Host +14
of a toy. Over every AlpoSprite class of Petz 5.exe and the Resource modules (the RTTI method of
test_native_nested_container_fixrects.py) the shared slots have one body and the class slots the
bodies listed here, which nativeKitchenCabinetChildBody and child() route
(tests/petz/native-kitchen-cabinet-children.test.mjs). Crash report RF-1367A169: a Surprise present or
a Paint Can (the only classes with a +3674 key) dropped into an open cabinet asked its own +1a8,
which the cabinet did not route."""
from hashlib import sha256
import os
from pathlib import Path
import re
import struct
import unittest
import pefile
from capstone import Cs, CS_ARCH_X86, CS_MODE_32
from test_native_startup_area_host_rtti import host_classes

GAME = Path(os.environ.get('PETZ_GAME_DIR', ''))
SLOTS = (0x150, 0x18c, 0x1a8, 0x68, 0x20, 0x28, 0x34, 0x144, 0x210, 0x1cc, 0x1f0, 0x2cc, 0x2d0, 0x2d4)
SHARED = {0x150: 0x4205e0, 0x18c: 0x4206c0, 0x68: 0x420c90, 0x28: 0x420c10, 0x34: 0x48d490, 0x144: 0x4205b0, 0x210: 0x4a8620, 0x1f0: 0x4a9950}
# Class slots: (module, class) -> body other than the inherited one; a module body is 'rva0x..'.
OWN = {
    0x1a8: {('EXE', 'Sprite_Bask'): 0x4cfdb0, ('EXE', 'Sprite_SBox'): 0x4cfdb0, ('EXE', 'Sprite_TBox'): 0x4cfdb0, ('EXE', 'Sprite_PCan'): 0x49e300,
            ('EXE', 'Sprite_Pres'): 0x4a0bd0, ('EXE', 'Sprite_Hole'): 0x49b9b0, ('Toyz/Xmas Light Box.toy', 'Sprite_XBox'): 'rva0x2340',
            ('Toyz/Xmas Light Box.toy', 'Sprite_Xmas_O2'): 'rva0x2340', ('Toyz/Xmas Ornament Box.toy', 'Sprite_XBox2'): 'rva0x1e10',
            ('Toyz/Xmas Ornament Box.toy', 'Sprite_Xmas_O1'): 'rva0x1e10', ('Toyz/Coal Bag.toy', 'Sprite_BagC_X1'): 'rva0x1c10',
            ('Toyz/Marble Vase.toy', 'Sprite_Vase_M1'): 'rva0x1200'},
    0x1cc: {('EXE', 'Sprite_Bask'): 0x493560, ('EXE', 'Sprite_Pres'): 0x4a10e0, ('EXE', 'Sprite_Hole'): 0x49bfc0,
            ('Toyz/Marble Vase.toy', 'Sprite_Vase_M1'): 'rva0x1630', ('Toyz/Xmas Tree.toy', 'Sprite_Xmas_T1'): 'rva0x2ce0'},
    0x2cc: {('EXE', 'Sprite_PCan'): 0x49eee0, ('EXE', 'Sprite_Pres'): 0x4a1980, ('Toyz/Bacon Treat Box.toy', 'Sprite_Trea_B2'): 'rva0x14a0',
            ('Toyz/Bacon Treat Box.toy', 'Sprite_TBox_B2'): 'rva0x1a70', ('Toyz/Catnip Plant.toy', 'Sprite_Bowl_N1'): 'rva0x1370',
            ('Toyz/Enchanted Box.toy', 'Sprite_EBox_A1'): 'rva0x1860', ('Toyz/Flowers.toy', 'Sprite_Bowl_F1'): 'rva0x2cf0',
            ('Toyz/Haunted Box.toy', 'Sprite_HBox_A1'): 'rva0x1d60', ('Toyz/Scarecrow Ragdoll.toy', 'Sprite_Chew_R1'): 'rva0x1530',
            ('Toyz/Unicorn.toy', 'Sprite_Chew_U1'): 'rva0x1580'},
    0x2d4: {('EXE', 'Sprite_Pict'): 0x4a0080},
}
INHERITED = {0x1a8: 0x4b2670, 0x1cc: 0x4098f0, 0x2cc: 0x4ebbe0, 0x2d0: 0x4ebc20, 0x2d4: 0x4ebd50}
NON_TOY = {0x20: 0x4b2670, 0x2cc: 0x420bb0, 0x2d0: 0x420bb0, 0x2d4: 0x4ad580}  # AlpoSprite classes that are not ToySprites
# Host +14 of every class whose +1a8 can answer true (the cabinet's stacking targets).
HOST14 = {'Sprite_Bask': 0x493530, 'Sprite_SBox': 0x4a29b0, 'Sprite_TBox': 0x4a4c90, 'Sprite_PCan': 0x49e950, 'Sprite_Pres': 0x4a1050,
          'Sprite_Hole': 0x49bdd0, ('Toyz/Xmas Light Box.toy', 'Sprite_XBox'): 'rva0x2520', ('Toyz/Xmas Ornament Box.toy', 'Sprite_XBox2'): 'rva0x1ff0',
          ('Toyz/Coal Bag.toy', 'Sprite_BagC_X1'): 'rva0x1e00', ('Toyz/Marble Vase.toy', 'Sprite_Vase_M1'): 'rva0x1550'}


def class_slots(path, label, exe_ordinals):
    """{class: (bases, {slot: target}, host+14 target)}, module import thunks resolved to EXE addresses."""
    pe = pefile.PE(str(path), fast_load=True)
    base, image = pe.OPTIONAL_HEADER.ImageBase, pe.get_memory_mapped_image()
    thunks = {}
    if label != 'EXE':
        pe.parse_data_directories(directories=[pefile.DIRECTORY_ENTRY['IMAGE_DIRECTORY_ENTRY_IMPORT']])
        for entry in getattr(pe, 'DIRECTORY_ENTRY_IMPORT', []):
            for imported in entry.imports:
                if imported.name is None and imported.ordinal in exe_ordinals:
                    thunks[imported.address] = exe_ordinals[imported.ordinal]

    def resolve(target):
        if label == 'EXE':
            return target
        if image[target - base:target - base + 2] == b'\xff\x25':
            return thunks[struct.unpack_from('<I', image, target - base + 2)[0]]
        return f'rva0x{target - base:x}'
    out = {}
    for name, (bases, _m, _p, tables, displacements) in host_classes(path).items():
        if 'AlpoSprite' not in bases:
            continue
        table = [va for va, offset in tables if offset == displacements['AlpoSprite']]
        host = [va for va, offset in tables if offset == displacements['Host']]
        assert len(table) == 1, (label, name)
        slots = {s: resolve(struct.unpack_from('<I', image, table[0] - base + s)[0]) for s in SLOTS}
        out[name] = (bases, slots, resolve(struct.unpack_from('<I', image, host[0] - base + 0x14)[0]) if len(host) == 1 else None)
    return out


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Original game unavailable')
class NativeKitchenCabinetChildrenTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        exe = pefile.PE(str(GAME / 'Petz 5.exe'))
        assert sha256(exe.__data__).hexdigest() == '908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab'
        cls.exe = exe
        ordinals = {s.ordinal: exe.OPTIONAL_HEADER.ImageBase + s.address for s in exe.DIRECTORY_ENTRY_EXPORT.symbols}
        cls.classes = {('EXE', n): r for n, r in class_slots(GAME / 'Petz 5.exe', 'EXE', ordinals).items()}
        cls.files = {'EXE': GAME / 'Petz 5.exe'}
        for folder, pattern in (('Area', '*.env'), ('Toyz', '*.toy'), ('Clothes', '*.clo'), ('Catz', '*.cat'), ('Dogz', '*.dog')):
            for path in sorted((GAME / 'Resource' / folder).glob(pattern)):
                label = f'{folder}/{path.name}'
                cls.files[label] = path
                cls.classes.update({(label, n): r for n, r in class_slots(path, label, ordinals).items()})

    def code(self, label, address, size):
        pe = pefile.PE(str(self.files[label]), fast_load=True)
        base = pe.OPTIONAL_HEADER.ImageBase
        if isinstance(address, str):
            address = base + int(address[5:], 16)
        data = pe.get_memory_mapped_image()[address - base:address - base + size]
        return pe, base, data, [(i.mnemonic, i.op_str) for i in Cs(CS_ARCH_X86, CS_MODE_32).disasm(data, address)]

    def test_shared_slots_have_one_body_in_every_alpo_sprite_class(self):
        self.assertEqual(len(self.classes), 612)
        for slot, body in SHARED.items():
            self.assertEqual({r[1][slot] for r in self.classes.values()}, {body}, hex(slot))
        read = lambda a, n: self.exe.get_data(a - 0x400000, n)
        self.assertEqual(read(0x4206c0, 14), bytes.fromhex('8b442404' '8b8481c43a0000' 'c20400'))  # +18c: [ecx+arg*4+3ac4]
        self.assertEqual(read(0x420c90, 7), bytes.fromhex('8a81c8010000c3'))  # +68: mov al,[ecx+1c8]; ret
        self.assertEqual(read(0x4205b0, 7), bytes.fromhex('8a815d360000c3'))  # +144: mov al,[ecx+365d]; ret
        self.assertEqual(read(0x4205e0, 7), bytes.fromhex('8a815f360000c3'))  # +150 (a Paint Can's GetDropTest asks it): mov al,[ecx+365f]; ret
        self.assertEqual(read(0x420c10, 7), bytes.fromhex('8d8140010000c3'))  # +28: lea eax,[ecx+140]; ret

    def test_is_toy_is_true_exactly_for_the_toy_sprite_classes(self):
        for key, (bases, slots, _) in self.classes.items():
            self.assertEqual(slots[0x20], 0x4cfdb0 if 'ToySprite' in bases else 0x4b2670, key)
        self.assertEqual(sum('ToySprite' in b for b, _, _ in self.classes.values()), 426)
        read = lambda a, n: self.exe.get_data(a - 0x400000, n)
        self.assertEqual(read(0x4cfdb0, 3), b'\xb0\x01\xc3')  # mov al,1; ret
        self.assertEqual(read(0x4b2670, 3), b'\x32\xc0\xc3')  # xor al,al; ret
        self.assertEqual(read(0x4098f0, 1), b'\xc3')

    def test_class_slots_are_the_inherited_body_or_a_listed_own_body(self):
        for slot in (0x1a8, 0x1cc, 0x2cc, 0x2d0, 0x2d4):
            own = {}
            for key, (bases, slots, _) in self.classes.items():
                inherited = INHERITED[slot] if 'ToySprite' in bases or slot in (0x1a8, 0x1cc) else NON_TOY[slot]
                if slots[slot] != inherited:
                    own[key] = slots[slot]
            # Module classes deriving from an EXE class with its own body keep that body.
            listed = OWN.get(slot, {})
            extra = {k: v for k, v in own.items() if k not in listed}
            self.assertTrue(all(v in {b for b in listed.values() if isinstance(b, int)} for v in extra.values()), (hex(slot), extra))
            self.assertEqual({k: own[k] for k in listed}, listed, hex(slot))
        # The four non-toy AlpoSprite classes' +2cc and +2d4 are bare returns.
        read = lambda a, n: self.exe.get_data(a - 0x400000, n)
        self.assertEqual(read(0x420bb0, 3), b'\xc2\x0c\x00')
        self.assertEqual(read(0x4ad580, 3), b'\xc2\x04\x00')

    def test_own_more_room_bodies_of_the_module_boxes_answer_true(self):
        for (label, _), body in OWN[0x1a8].items():
            if isinstance(body, str):
                self.assertEqual(self.code(label, body, 3)[2], b'\xb0\x01\xc3', label)
        read = lambda a, n: self.exe.get_data(a - 0x400000, n)
        # Sprite_PCan 49e300: the can's Host count is zero; Sprite_Pres 4a0bd0: Host type 3 (open).
        self.assertEqual(self.code('EXE', 0x49e300, 0x14)[3][:6], [('push', '0'), ('add', 'ecx, 0x3430'), ('call', '0x49e320'), ('neg', 'eax'), ('sbb', 'eax, eax'), ('inc', 'eax')])
        self.assertEqual(self.code('EXE', 0x4a0bd0, 0x10)[3][:5], [('mov', 'edx, dword ptr [ecx + 0x353c]'), ('xor', 'eax, eax'), ('cmp', 'edx, 3'), ('sete', 'al'), ('ret', '')])

    def test_module_away_copies_are_toy_sprite_4ebbe0(self):
        exe = self.code('EXE', 0x4ebbe0, 0x32)[3]
        self.assertEqual(exe[9], ('push', '0x646538'))
        self.assertEqual(self.exe.get_data(0x246538, 6), b'AwayA\0')
        self.assertEqual(exe[10], ('call', '0x435010'))
        ordinals = {s.ordinal: self.exe.OPTIONAL_HEADER.ImageBase + s.address for s in self.exe.DIRECTORY_ENTRY_EXPORT.symbols}
        for label, rva in (('Toyz/Bacon Treat Box.toy', 'rva0x14a0'), ('Toyz/Bacon Treat Box.toy', 'rva0x1a70'),
                           ('Toyz/Scarecrow Ragdoll.toy', 'rva0x1530'), ('Toyz/Unicorn.toy', 'rva0x1580')):
            pe, base, data, code = self.code(label, rva, 0x33)
            self.assertEqual(len(code), len(exe), (label, rva))
            for i, (mine, theirs) in enumerate(zip(code, exe)):
                if i in (9, 10):
                    continue
                self.assertEqual(mine, theirs, (label, rva, i))
            image = pe.get_memory_mapped_image()
            string = int(code[9][1], 16) - base
            self.assertEqual(image[string:string + 6], b'AwayA\0', (label, rva))
            thunk = int(re.search(r'0x[0-9a-f]+', code[10][1]).group(0), 16)
            pe.parse_data_directories(directories=[pefile.DIRECTORY_ENTRY['IMAGE_DIRECTORY_ENTRY_IMPORT']])
            imported = {i.address: ordinals.get(i.ordinal) for e in pe.DIRECTORY_ENTRY_IMPORT for i in e.imports if i.name is None}
            self.assertEqual(imported[thunk], 0x435010, (label, rva))

    def test_stacking_host_bodies(self):
        for key, (bases, slots, host) in self.classes.items():
            if slots[0x1a8] == 0x4b2670:
                continue
            name = key[1]
            expected = next(HOST14.get((key[0], b), HOST14.get(b)) for b in bases if (key[0], b) in HOST14 or b in HOST14)
            self.assertEqual(host, expected, key)

    def test_only_four_classes_set_a_stacking_key(self):
        md = Cs(CS_ARCH_X86, CS_MODE_32)
        found = []
        for label, path in self.files.items():
            pe = pefile.PE(str(path), fast_load=True)
            base, image = pe.OPTIONAL_HEADER.ImageBase, pe.get_memory_mapped_image()
            for offset in (0x3670, 0x3674):
                for m in re.finditer(re.escape(struct.pack('<I', offset)), image):
                    for back in (2, 3):
                        ins = list(md.disasm(image[m.start() - back:m.start() + 12], base + m.start() - back, 1))
                        if ins and ins[0].mnemonic == 'mov' and ins[0].op_str.startswith('dword ptr [') and hex(offset) + ']' in ins[0].op_str:
                            found.append((label, ins[0].address, ins[0].op_str))
                            break
        self.assertEqual(found, [('EXE', 0x49d472, 'dword ptr [esi + 0x3670], 0x14'), ('EXE', 0x4a0a09, 'dword ptr [esi + 0x3670], 0x18'),
                                 ('EXE', 0x4a69a2, 'dword ptr [esi + 0x3670], eax'), ('EXE', 0x49e2b0, 'dword ptr [esi + 0x3674], 0x13'),
                                 ('EXE', 0x4a0b93, 'dword ptr [esi + 0x3674], 0x19'), ('EXE', 0x4a69a8, 'dword ptr [esi + 0x3674], eax')])

    def test_move_alpo_inside_asks_these_slots(self):
        code = self.code('EXE', 0x4dfc00, 0x400)[3]
        calls = [op for m, op in code if m == 'call' and op.startswith('dword ptr [e')]
        self.assertEqual([re.search(r'\+ (0x[0-9a-f]+)\]', c).group(1) for c in calls[:7]], ['0x34', '0x18c', '0x1a8', '0x14', '0x1a8', '0x18c', '0x14'])

    def test_wagon_shelves_and_case_ask_the_same_class_slots_through_the_vtables(self):
        """The Circus Wagon shelves (MoveAlpoInside 100018f0, FixRects 10001e30 and Draw) and the
        Case FixRects 4e26c0 make the cabinet's class-slot calls as vtable calls, so each class's own
        body answers there too (native-circus-wagon-shelves.js and native-case-geometry.js route them
        through the cabinet's classSlot and stackInside)."""
        def slots(label, address, size):
            code = self.code(label, address, size)[3]
            return [re.search(r'\+ (0x[0-9a-f]+)\]', op).group(1) if '+' in op else op for m, op in code if m == 'call' and op.startswith('dword ptr [e')]
        circus = 'Area/Circus.env'
        self.assertEqual(slots(circus, 0x100018f0, 1340), ['0x34', '0x18c', '0x1a8', '0x14', '0x1a8', '0x18c', '0x14', '0x2cc', '0x1cc', '0x240', '0x1f0'])
        self.assertEqual(slots(circus, 0x10001e30, 351), ['0x238', '0x23c', 'dword ptr [eax]', '0x2cc'])
        # Every class-slot call in the class's code (10001110..10002161): MoveAlpoInside's two +1a8, its
        # +2cc and +1cc, FixRects' +2cc and Draw's +2d4 (10002122), each `call dword ptr [reg + slot]`.
        code = self.code(circus, 0x10001110, 0x1051)[3]
        self.assertEqual([re.search(r'\+ (0x[0-9a-f]+)\]', op).group(1) for m, op in code if m == 'call' and re.search(r'\+ 0x(1a8|1cc|2cc|2d4)\]', op)], ['0x1a8', '0x1a8', '0x2cc', '0x1cc', '0x2cc', '0x2d4'])
        self.assertEqual(slots('EXE', 0x4e26c0, 1226)[:7], ['0x238', '0x23c', '0x28', '0x2c', '0x1ac', 'dword ptr [eax]', '0x2cc'])


if __name__ == '__main__':
    unittest.main()
