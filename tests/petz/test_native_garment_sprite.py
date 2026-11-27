"""Byte evidence for the garment sprites (web/petz/native-garment-sprite.js) and the Salon's
dressing and undressing (web/petz/native-clothing-slots.js, the pet input phase 4d2860).

Pins the Sprite_Clot_Flat constructor (496bb0), its EXE tables against ToySprite's, each
bundled Flat module's GetSprite stores and table overrides, InitToy 496e40, InitClot 4968d0,
DropOnPet 496960, RunClicksDropped 496ef0, GetHoldMagic 496cc0 and the modules' own
100013d0, every module's InitToyExtraCode (10001110) rows, PutOnNearestEmptySlot 42a1c0 (its
switch, HitTestDistance's rounding constants), RemoveItemFromPet 42a650's flat branch and
ClothingInfo +18 (427e40, 428b20), and the undress sequence of 4d2a38..4d2aef."""
import os, re, struct, unittest
import pefile
from capstone import Cs, CS_ARCH_X86, CS_MODE_32

GAME = os.environ.get('PETZ_GAME_DIR', '')
WEB = os.path.join(os.path.dirname(__file__), '..', '..', 'web', 'petz')
SPRITE = open(os.path.join(WEB, 'native-garment-sprite.js'), encoding='utf-8').read()
FACTORY = open(os.path.join(WEB, 'native-garment-factory.js'), encoding='utf-8').read()
import json
DESCRIPTORS = {r['container']: r for r in json.loads(FACTORY[FACTORY.index('NATIVE_GARMENT_MODULES=Object.freeze(') + 37:FACTORY.index('.map(r=>Object.freeze(')])}
ROWS = [(c, r['kind']) for c, r in DESCRIPTORS.items()]
EXE_BASE, MOD_BASE = 0x400000, 0x10000000


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR for original evidence')
class GarmentSpriteEvidence(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.exe = pefile.PE(os.path.join(GAME, 'Petz 5.exe'))
        cls.ordinals = {e.ordinal: e.address + EXE_BASE for e in cls.exe.DIRECTORY_ENTRY_EXPORT.symbols}
        cls.md = Cs(CS_ARCH_X86, CS_MODE_32)

    def dword(self, va): return self.exe.get_dword_at_rva(va - EXE_BASE)

    def code(self, va, size):
        return [f'{i.mnemonic} {i.op_str}'.strip() for i in self.md.disasm(self.exe.get_data(va - EXE_BASE, size), va)]

    def module(self, container):
        pe = pefile.PE(os.path.join(GAME, 'Resource', *container.split('/')))
        imports = {i.address: self.ordinals.get(i.ordinal) for m in pe.DIRECTORY_ENTRY_IMPORT for i in m.imports if i.ordinal}
        return pe, imports

    def resolve(self, pe, imports, value):
        """A module table word: an EXE body (through its import thunk) or ('module', rva)."""
        if value in imports: return imports[value]
        first = next(self.md.disasm(pe.get_data(value - MOD_BASE, 8), value), None)
        m = first and re.match(r'dword ptr \[(0x[0-9a-f]+)\]$', first.op_str)
        if first and first.mnemonic == 'jmp' and m and int(m.group(1), 16) in imports: return imports[int(m.group(1), 16)]
        return ('module', value - MOD_BASE)

    def test_flat_constructor(self):
        ops = self.code(0x496bb0, 0x102)
        for op in ['mov dword ptr [esi + 0x150], 0x5adc4c', 'mov dword ptr [esi + 0x3454], 0x5adc44', 'lea eax, [esi + 0x3c88]', 'mov dword ptr [eax], 0x5a76d0',
                   'mov dword ptr [esi + 8], eax', 'mov dword ptr [esi + 0x14], eax', 'call 0x463ff0', 'mov dword ptr [esi], 0x5ad8e4', 'call 0x4eb7d0', 'mov dword ptr [esi], 0x5adc38',
                   'mov dword ptr [edi], 0x5ad948', 'mov dword ptr [esi + 0x3450], 0x5ad914', 'mov dword ptr [ecx + esi + 0x150], 0x5ad8f4', 'mov dword ptr [esi + 0x366c], 0x5ad904',
                   'mov byte ptr [esi + 0x367d], bl', 'mov byte ptr [esi + 0x3688], bl', 'mov byte ptr [esi + 0x368a], bl']:
            self.assertIn(op, ops)
        self.assertIn('lea edi, [esi + 0x20]', ops)

    def test_flat_tables_differ_from_toysprite_only_in_its_own_slots(self):
        def diff(a, b, n): return {k * 4: self.dword(a + 4 * k) for k in range(n) if self.dword(a + 4 * k) != self.dword(b + 4 * k)}
        root = diff(0x5ad948, 0x5ab954, 0x2ec // 4)
        self.assertEqual(root, {0: 0x4973a0, 0x24: 0x4cfdb0, 0x19c: 0x496ef0, 0x204: 0x496cc0, 0x2a8: 0x496f80, 0x2d8: 0x496e40})
        self.assertEqual(diff(0x5ad914, 0x5ab920, 0x30 // 4), {})
        self.assertEqual([self.dword(0x5adc38 + 4 * k) for k in range(3)], [0x496ce0, 0x4968d0, 0x496960])
        self.assertEqual(self.code(0x4973a0, 8)[:2], ['sub ecx, 0x20', 'jmp 0x496ce0'])
        self.assertEqual(self.code(0x496cc0, 0x16)[:3], ['mov eax, dword ptr [esp + 4]', 'mov ecx, 0x80', 'mov edx, 0x70'])
        self.assertEqual(self.code(0x496f80, 0x12)[-2:], ['call 0x4a8ce0', 'ret 8'])

    def test_modules(self):
        names = {'GetSprite'}
        flats = [c for c, k in ROWS if k == 'flat']
        self.assertEqual(len(flats), 102)
        for container in flats:
            pe, imports = self.module(container)
            exports = {e.name.decode(): e.address + MOD_BASE for e in pe.DIRECTORY_ENTRY_EXPORT.symbols}
            ops = [f'{i.mnemonic} {i.op_str}' for i in self.md.disasm(pe.get_data(exports['GetSprite'] - MOD_BASE, 0x114), exports['GetSprite'])]
            for op in ['push 0x3c94', 'mov dword ptr [esi + 0x150], 0x100027b0', 'mov dword ptr [esi + 0x3454], 0x100027a8', 'lea eax, [esi + 0x3c88]',
                       'mov dword ptr [esi], 0x1000279c', 'mov dword ptr [esi + 0x3450], 0x10002768', 'mov dword ptr [eax], 0x10002478',
                       'mov dword ptr [esi + 0x366c], 0x10002468', 'mov dword ptr [edx + esi + 0x150], 0x10002458', 'mov esi, eax', 'push 0']:
                self.assertIn(op, ops, container)
            calls = [imports.get(int(m.group(1), 16)) for op in ops for m in [re.match(r'call dword ptr \[(0x[0-9a-f]+)\]$', op)] if m]
            self.assertEqual([c for c in calls if c in (0x496bb0, 0x4635d0)], [0x496bb0, 0x4635d0], container)
            word = lambda va: pe.get_dword_at_rva(va - MOD_BASE)
            own = {k * 4: self.resolve(pe, imports, word(0x10002478 + 4 * k)) for k in range(0x2e8 // 4)}
            own = {k: v for k, v in own.items() if v != self.dword(0x5ad948 + k)}
            hold = 'hold' in DESCRIPTORS[container]
            self.assertEqual(sorted(own), [0, 0x204, 0x2e4] if hold else [0, 0x2e4], container)
            self.assertEqual(own[0x2e4], ('module', 0x1110), container)
            if hold:
                body = [f'{i.mnemonic} {i.op_str}' for i in self.md.disasm(pe.get_data(own[0x204][1], 0x10), MOD_BASE + own[0x204][1])]
                self.assertEqual(body[:5], ['mov eax, dword ptr [esp + 4]', 'mov ecx, 0x32', 'mov edx, ecx', 'mov dword ptr [eax], ecx', 'mov dword ptr [eax + 4], edx'])
                self.assertEqual(DESCRIPTORS[container]['hold'], [50, 50], container)
            for name, table, exe in [('host', 0x10002768, 0x5ad914), ('member', 0x10002468, 0x5ad904)]:
                diffs = [k * 4 for k in range(3 if name == 'member' else 0x30 // 4) if self.resolve(pe, imports, word(table + 4 * k)) != self.dword(exe + 4 * k)]
                self.assertEqual(diffs, [] if name == 'host' else [0], (container, name))
            self.assertEqual(self.extra(pe, imports), self.rows(container), container)

    def extra(self, pe, imports):
        """InitToyExtraCode 10001110 as [index, base, divisor] rows (rand>>2 % divisor + base)."""
        reg, stack, rows = {}, [], []
        rand = next(a for a, n in [(i.address, i.name) for m in pe.DIRECTORY_ENTRY_IMPORT for i in m.imports] if n == b'rand')
        for i in self.md.disasm(pe.get_data(0x1110, 0x200), MOD_BASE + 0x1110):
            m, o = i.mnemonic, i.op_str
            if m == 'ret': break
            if m == 'mov' and o == f'edi, dword ptr [{hex(rand)}]': continue
            if m == 'push': stack.append(int(o, 0) if re.match(r'^-?(0x[0-9a-f]+|\d+)$', o) else reg.get(o))
            elif m == 'mov' and re.match(r'^e[a-d]x, (0x[0-9a-f]+|\d+)$', o): reg[o[:3]] = int(o.split(', ')[1], 0)
            elif m == 'idiv': reg['edx'] = ('mod', reg[o])
            elif m == 'add' and o.startswith('edx, '): reg['edx'] = ('rand', reg['edx'][1], int(o.split(', ')[1], 0))
            elif m == 'call' and o.endswith('+ 0x190]'):
                value, index = stack[-2], stack[-1]; del stack[-2:]
                rows.append([index, value[2], value[1]] if isinstance(value, tuple) else [index, value, 0])
        return rows

    def rows(self, container):
        d = DESCRIPTORS[container]
        base = re.search(r'const extraRows=\(six,seven\)=>(\[.*?\]\]);', SPRITE).group(1).replace('six', str(d['six'])).replace('seven', str(d['seven']))
        return [list(map(int, r)) for r in re.findall(r'\[(-?\d+),(-?\d+),(-?\d+)\]', base)]

    def test_init_toy_and_init_clot(self):
        ops = self.code(0x496e40, 0xa5)
        for op in ['call 0x4eb890', 'push 1', 'push 0', 'push 0xf', 'push 0x15', 'call dword ptr [eax + 0x190]', 'mov eax, 0x663324',
                   'push 0x3ea', 'call dword ptr [0x5a7524]', 'lea ecx, [esi - 0x20]', 'add esi, 0x3896', 'call dword ptr [eax + 4]', 'ret 8']:
            self.assertIn(op, ops)
        ops = self.code(0x4968d0, 0x8c)
        for op in ['push 0x6459f0', 'push 0x640b2c', 'push 0x6459e4', 'push 2', 'push 1', 'lea eax, [esi + 8]', 'add esi, 0x14', 'call 0x426070', 'ret 0xc']:
            self.assertIn(op, ops)
        text = lambda va: self.exe.get_data(va - EXE_BASE, 32).split(b'\0')[0]
        self.assertEqual([text(0x6459e4), text(0x6459f0), text(0x640b2c), text(0x6459f8)], [b'%s%s\\%s%s', b'.clz', b'\\Art\\Sprites\\Toyz\\', b'Salon'])

    def test_drop_on_pet_and_release(self):
        ops = self.code(0x496960, 0x24f)
        for op in ['push 0x6459f8', 'call 0x4ced30', 'cmp dword ptr [0x66a820], eax', 'call 0x41b990', 'call dword ptr [edx + 0x28]', 'call 0x4e0950',
                   'call dword ptr [edx + 0x1b4]', 'cmp dword ptr [eax + 0x142c], 2', 'call 0x42a1c0', 'push 0xf3', 'call dword ptr [eax + 0x474]']:
            self.assertTrue(any(o.startswith(op) or o == op for o in ops), op)
        self.assertIn('mov dword ptr [ecx + 4], esi', ops)
        ops = self.code(0x496ef0, 0x84)
        for op in ['call dword ptr [eax + 0x34]', 'call dword ptr [ebx + 8]', 'call 0x4ba5a0', 'push 0xf', 'call dword ptr [ebx + 0x790]',
                   'push -1', 'call dword ptr [edx + 0x2a8]', 'call dword ptr [eax + 0x6c]', 'call 0x4ebb50']:
            self.assertIn(op, ops)

    def test_put_on_nearest_empty_slot(self):
        ops = self.code(0x42a1c0, 0x46b)
        for op in ['mov dword ptr [esp + 0x20], 0x7fffffff', 'cmp eax, 0x11', 'cmp eax, 2', 'cmp eax, 5', 'cmp eax, 6', 'call dword ptr [eax + 0x14]',
                   'call dword ptr [edx + 0x18]', 'call 0x457fd0', 'cmp edi, 0x29', 'cmp edi, 0x2a', 'cmp edi, 0x24', 'cmp edi, 0xc',
                   'call 0x47e790', 'call 0x455140', 'call 0x429330', 'call 0x454570', 'call dword ptr [eax + 0x2c]', 'lea eax, [ebp + 0x31b8]', 'lea edi, [ebx + 0x3084]']:
            self.assertIn(op, ops)
        index = self.exe.get_data(0x42a63c - EXE_BASE, 16)
        targets = [self.dword(0x42a62c + 4 * i) for i in range(4)]
        self.assertEqual({t + 2: targets[b] for t, b in enumerate(index) if targets[b] != 0x42a4ef}, {2: 0x42a45a, 5: 0x42a4ea, 6: 0x42a4ea, 0x11: 0x42a450})
        self.assertEqual([struct.unpack('<d', self.exe.get_data(a - EXE_BASE, 8))[0] for a in (0x5a9570, 0x5a9578)], [0.5, 0.0])
        self.assertEqual(self.code(0x427e40, 0x16)[:5], ['mov eax, dword ptr [ecx + 0xe4]', 'test eax, eax', 'jle 0x427e53', 'mov eax, dword ptr [ecx + 0xe0]', 'mov eax, dword ptr [eax]'])
        self.assertIn('mov eax, dword ptr [ecx + 0x100]', self.code(0x428b20, 0x1b))
        self.assertEqual([self.dword(0x5a89ac + 0x18), self.dword(0x5a898c + 0x18)], [0x427e40, 0x428b20])

    def test_remove_item_from_pet_and_undress_branch(self):
        ops = self.code(0x42a650, 0x3f5)
        for op in ['call 0x429610', 'mov eax, dword ptr [ebp + 0xc]', 'mov ecx, dword ptr [eax + 0x184]', 'mov eax, dword ptr [ecx + edx*4 + 0x74]', 'cmp eax, 0x13', 'cmp eax, 0x14',
                   'mov ecx, dword ptr [ecx + 0x3218]', 'cmp byte ptr [ecx + edx + 0x18], 0', 'call 0x426e20', 'mov ecx, 0x31', 'call 0x42d9d0', 'call 0x42a120']:
            self.assertTrue(any(o.startswith(op) for o in ops), op)
        ops = self.code(0x4d2a38, 0xbc)
        sequence = [o for o in ops if o.startswith('call') or o in ('push 0xf3', 'push 0x10', 'push 2')]
        self.assertEqual(sequence, ['call 0x46d910', 'call 0x42a650', 'push 0xf3', 'call dword ptr [edx + 0x474]', 'call 0x46d950', 'push 2', 'call 0x463600',
                                    'call 0x59430c', 'call 0x4ba5a0', 'push 0x10', 'call dword ptr [ebx + 0x790]', 'call dword ptr [eax + 0x2d8]',
                                    'call 0x4ba5a0', 'call dword ptr [ebx + 0x220]', 'call dword ptr [edx + 0x2a8]', 'call 0x4cdec0'])


    def test_more_constructor_and_tables(self):
        """Sprite_Clot_More 496fa0: the Clot vectors, ToySprite3D 4ebf50 on +0x20, then the More tables;
        the root differs from ToySprite3D's only in its own slots and ends at +334."""
        ops = self.code(0x496fa0, 0x102)
        for op in ['mov dword ptr [esi + 0x150], 0x5adff8', 'mov dword ptr [esi + 0x3454], 0x5adff0', 'lea eax, [esi + 0x3cc8]', 'mov dword ptr [eax], 0x5a76d0',
                   'mov dword ptr [esi + 8], eax', 'mov dword ptr [esi + 0x14], eax', 'mov dword ptr [esi], 0x5ad8e4', 'lea edi, [esi + 0x20]', 'call 0x4ebf50',
                   'mov dword ptr [esi], 0x5adfe4', 'mov dword ptr [edi], 0x5adcac', 'mov dword ptr [esi + 0x3450], 0x5adc78', 'mov dword ptr [esi + 0x366c], 0x5adc68',
                   'mov dword ptr [ecx + esi + 0x150], 0x5adc58', 'mov byte ptr [esi + 0x367d], bl', 'mov byte ptr [esi + 0x3688], bl', 'mov byte ptr [esi + 0x368a], bl']:
            self.assertIn(op, ops)
        def diff(a, b, n): return {k * 4: self.dword(a + 4 * k) for k in range(n) if self.dword(a + 4 * k) != self.dword(b + 4 * k)}
        self.assertEqual(diff(0x5adcac, 0x5bc1c8, 0x334 // 4), {0: 0x497370, 0x24: 0x4cfdb0, 0x19c: 0x4972c0, 0x2a8: 0x496f80, 0x2b0: 0x497350, 0x2d8: 0x4971c0})
        self.assertEqual(diff(0x5adc78, 0x5bc194, 0x30 // 4), {})
        self.assertEqual([self.dword(0x5adfe4 + 4 * k) for k in range(3)], [0x4970b0, 0x4968d0, 0x496960])
        self.assertEqual(self.code(0x497370, 8)[:2], ['sub ecx, 0x20', 'jmp 0x4970b0'])
        self.assertEqual(self.code(0x497350, 0x18)[:5], ['mov eax, dword ptr [esp + 0xc]', 'mov ecx, dword ptr [esp + 0x10]', 'mov dword ptr [eax], 0', 'mov dword ptr [ecx], 0', 'ret 0x10'])
        # ToySprite3D 4ebf50: ToySprite 4eb7d0's body inlined (AlpoSprite 4a6700, its tables, +3c60), then
        # its own tables and tail; and the bodies the More class inherits.
        ops = self.code(0x4ebf50, 0x160)
        for op in ['call 0x4a6700', 'mov dword ptr [esi], 0x5ab954', 'mov dword ptr [esi + 0x3c60], ebx', 'mov dword ptr [esi], 0x5bc1c8', 'or eax, 0xffffffff',
                   'mov dword ptr [esi + 0x3c68], eax', 'mov dword ptr [esi + 0x3c6c], eax', 'mov byte ptr [esi + 0x3c70], bl', 'mov dword ptr [esi + 0x3c74], 0x3e8', 'mov dword ptr [esi + 0x3c78], 0xc',
                   'mov dword ptr [esi + 0x3c90], 0x40', 'mov dword ptr [esi + 0x3c8c], 0xffffffc0', 'mov dword ptr [esi + 0x3ca4], 1']:
            self.assertIn(op, ops)
        self.assertEqual([self.dword(0x5bc1c8 + o) for o in (0x2e0, 0x318, 0x328, 0x32c, 0x330, 0x31c)], [0x4ec1c0, 0x4ec320, 0x4a5b50, 0x4a5b50, 0x494680, 0x494610])

    def test_more_init_toy_and_release(self):
        """InitToy 4971c0: ToySprite::InitToy, adjectives 0 and 0x15, string 0x3ea, InitClot, +318("Clothes",
        0x3cd4, 0), then AddTo 429330 of the +8 vector's first ClothingInfo with no Ballz and PutOnAll
        428b80 on +3080. RunClicksDropped 4972c0 is Flat's with ToySprite3D's 4ec7a0 as the fallback."""
        ops = self.code(0x4971c0, 0xf5)
        sequence = [o for o in ops if o.startswith('call') or o.startswith('push 0x') or o in ('push 0', 'push 1')]
        self.assertEqual(sequence, ['call 0x4eb890', 'push 1', 'push 0', 'call dword ptr [eax + 0x190]', 'push 0xf', 'push 0x15', 'call dword ptr [edx + 0x190]',
                                    'call dword ptr [eax + 4]', 'push 0x100', 'push 0x3ea', 'call dword ptr [0x5a7524]', 'call dword ptr [eax + 4]',
                                    'push 0', 'push 0x3cd4', 'push 0x645a40', 'call dword ptr [eax + 0x318]', 'push 0', 'call 0x429330', 'push 0', 'call 0x428b80'])
        for op in ['mov eax, dword ptr [esi - 0x14]', 'mov ecx, dword ptr [esi - 0x18]', 'mov eax, dword ptr [esi + 0x3c9c]', 'mov ecx, dword ptr [eax + 0x3218]', 'mov ecx, dword ptr [esi + 0x3080]']:
            self.assertIn(op, ops)
        self.assertEqual(self.exe.get_data(0x645a40 - EXE_BASE, 8), b'Clothes\0')
        drop, flat = self.code(0x4972c0, 0x84), self.code(0x496ef0, 0x84)
        calls = lambda ops: [o for o in ops if o.startswith('call') or o.startswith('push')]
        self.assertEqual(calls(drop), [o.replace('0x4ebb50', '0x4ec7a0') for o in calls(flat)])
        self.assertIn('call 0x4ec7a0', drop)

    def test_more_modules(self):
        """Each More module's GetSprite stores its own tables (0x3cd4 bytes, the More constructor,
        XDownload::InitDownload; the Wedding Veil's sit 0x10 lower) and overrides only +0 and +2e4;
        five also a resting rotation: X +31c (Pink Bow 24, Wedding Veil -16) and Y +320 (Black Cap
        and White Fedora 32, Blue Baseball Cap -32, Wedding Veil -16), each with its initial +328 or
        +32c answering it. The deleting destructor runs ~ToySprite3D on +0x20 and ~Clot, then
        ~XSmartObject on +3cc8; selectors 1..4 build the XDownload (247c, the Veil's 246c)."""
        mores = [c for c, k in ROWS if k == 'more']
        self.assertEqual(len(mores), 85)
        self.assertEqual({c: DESCRIPTORS[c]['rest'] for c in mores if 'rest' in DESCRIPTORS[c]},
                         {'Clothes/Black Cap.clo': {'y': 32}, 'Clothes/Blue Baseball Cap.clo': {'y': -32}, 'Clothes/Pink Bow.clo': {'x': 24},
                          'Clothes/Wedding Veil.clo': {'x': -16, 'y': -16}, 'Clothes/White Fedora.clo': {'y': 32}})
        self.assertEqual([c for c in DESCRIPTORS if 'tables' in DESCRIPTORS[c]], ['Clothes/Wedding Veil.clo'])
        for container in mores:
            d = DESCRIPTORS[container]
            t = {k: v + MOD_BASE for k, v in d.get('tables', {'clot': 0x2814, 'download': 0x247c, 'host': 0x27e0, 'root': 0x24a8, 'member': 0x2498, 'head': 0x2488, 'vb': 0x2828, 'hostVb': 0x2820}).items()}
            pe, imports = self.module(container)
            exports = {e.name.decode(): e.address + MOD_BASE for e in pe.DIRECTORY_ENTRY_EXPORT.symbols}
            ops = [f'{i.mnemonic} {i.op_str}' for i in self.md.disasm(pe.get_data(exports['GetSprite'] - MOD_BASE, 0x150), exports['GetSprite'])]
            for op in ['push 0x3cd4', f"mov dword ptr [esi + 0x150], {hex(t['vb'])}", f"mov dword ptr [esi + 0x3454], {hex(t['hostVb'])}", 'lea eax, [esi + 0x3cc8]',
                       f"mov dword ptr [esi], {hex(t['clot'])}", f"mov dword ptr [esi + 0x3450], {hex(t['host'])}", f"mov dword ptr [eax], {hex(t['root'])}",
                       f"mov dword ptr [esi + 0x366c], {hex(t['member'])}", f"mov dword ptr [edx + esi + 0x150], {hex(t['head'])}", f"mov dword ptr [esi], {hex(t['download'])}"]:
                self.assertIn(op, ops, container)
            calls = [imports.get(int(m.group(1), 16)) for op in ops for m in [re.match(r'call dword ptr \[(0x[0-9a-f]+)\]$', op)] if m]
            self.assertEqual([c for c in calls if c in (0x496fa0, 0x4635d0)], [0x496fa0, 0x4635d0], container)
            word = lambda va: pe.get_dword_at_rva(va - MOD_BASE)
            own = {k * 4: self.resolve(pe, imports, word(t['root'] + 4 * k)) for k in range(0x334 // 4)}
            own = {k: v for k, v in own.items() if v != self.dword(0x5adcac + k)}
            rest = d.get('rest', {})
            self.assertEqual(sorted(own), sorted([0, 0x2e4] + ([0x31c, 0x328] if 'x' in rest else []) + ([0x320, 0x32c] if 'y' in rest else [])), container)
            self.assertEqual(own[0x2e4], ('module', 0x1110), container)
            body = lambda rva, n: [f'{i.mnemonic} {i.op_str}'.strip() for i in self.md.disasm(pe.get_data(rva, n), MOD_BASE + rva)]
            for axis, slot, initial in (('x', 0x31c, 0x328), ('y', 0x320, 0x32c)):
                if axis not in rest: continue
                self.assertEqual(body(own[slot][1], 6), [f'mov eax, {hex(rest[axis] & 0xffffffff)}', 'ret'], container)
                self.assertEqual(body(own[initial][1], 0xb), ['mov eax, dword ptr [ecx]', f'call dword ptr [eax + {hex(slot)}]', 'ret 4'], container)
            for name, table, exe, n in [('host', t['host'], 0x5adc78, 0x30), ('member', t['member'], 0x5adc68, 0xc), ('clot', t['clot'], 0x5adfe4, 0xc)]:
                diffs = [k * 4 for k in range(n // 4) if self.resolve(pe, imports, word(table + 4 * k)) != self.dword(exe + 4 * k)]
                self.assertEqual(diffs, [] if name == 'host' else [0], (container, name))
            # The deleting destructor (Clot +0): its body runs ~ToySprite3D on +0x20 and ~Clot, then
            # ~XSmartObject on +3cc8 and PetzDelete.
            dtor = body(self.resolve(pe, imports, word(t['clot']))[1], 0x30)
            inner = int(next(o for o in dtor if o.startswith('call 0x')).split()[1], 16)
            parts = body(inner - MOD_BASE, 0x50)
            imported = lambda ops: [imports.get(int(m.group(1), 16)) for op in ops for m in [re.match(r'call dword ptr \[(0x[0-9a-f]+)\]$', op)] if m]
            self.assertIn('lea ecx, [esi + 0x20]', parts, container)
            self.assertEqual(imported(parts), [0x4ec0e0, 0x4967e0], container)
            self.assertIn('lea ecx, [esi + 0x3cc8]', dtor, container)
            self.assertEqual(self.extra(pe, imports), self.rows(container), container)

    def test_clothes_model(self):
        """The \\PtzFiles\\Clothes model (Petz 5 Rez.dll LNZ CLOTHES): one ball of colour 244."""
        from server.petz.native_garment_inventory import REZ_INVENTORY
        pe = pefile.PE(os.path.join(GAME, 'Resource', 'Petz 5 Rez.dll'))
        rows = {(r['type'], r['name']): r for r in REZ_INVENTORY[0]['resources']}
        self.assertEqual(sorted(rows), [('BDT', 'CLOTHES0'), ('BHD', 'CLOTHES'), ('LNZ', 'CLOTHES'), ('SCP', 'CLOTHES')])
        lnz = pe.get_data(rows[('LNZ', 'CLOTHES')]['offset'], rows[('LNZ', 'CLOTHES')]['size']).decode('ascii')
        self.assertIn('[Num Ballz]\r\n1\r\n', lnz)
        self.assertIn('244     244     -1', lnz)

    def test_remove_item_added_branch(self):
        """RemoveItemFromPet 42a80a: from the last added row, the one whose balls (+104 from +10c,
        past the bound LnZ's +8) hold the ball; textures cleared or cut back (45b3a0, 42b0b0), +14 and
        +4, 0x31 DWORDs of spec, 42ddb0, ClothesAddBallzChanged, the glue-ball delta (42ae80, 42c510), +2c."""
        ops = self.code(0x42a80a, 0x240)
        for op in ['mov ebp, dword ptr [esi + 0x10]', 'lea ecx, [ecx + eax*8 + 0x10c]', 'mov eax, dword ptr [ecx - 0x44]', 'sub eax, dword ptr [esi + 8]',
                   'mov esi, dword ptr [ecx - 8]', 'sub ecx, 0x128', 'cmp edx, dword ptr [eax + 0x8d0]', 'call 0x42b0b0', 'call 0x45b3a0',
                   'call dword ptr [edx + 0x14]', 'call dword ptr [eax + 4]', 'mov ecx, 0x31', 'call 0x42ddb0', 'call 0x454570', 'call 0x42ae80',
                   'call 0x42c510', 'call dword ptr [edx + 0x2c]', 'call 0x47e790', 'call 0x455140']:
            self.assertIn(op, ops)
        self.assertEqual(self.code(0x42ae80, 0x20)[:6], ['mov eax, dword ptr [esp + 8]', 'mov edx, dword ptr [ecx]', 'mov ecx, dword ptr [ecx + 4]', 'push esi', 'mov esi, dword ptr [eax]', 'sub edx, esi'])
        self.assertIn('je 0x42a80a', self.code(0x42a650, 0x1c0))
        with open(os.path.join(WEB, 'native-clothing-slots.js'), encoding='utf-8') as f: self.assertNotIn('which is not built', f.read())

    def test_event_clothed(self):
        """PetSprite::EventClothed (pet +7ac, 501210): event 15 adds goal 0x12 (GoalClothed) and
        event 16 goal 0x39, both at 0x63 through GoalManager +10 (GoalToken 51a460)."""
        self.assertEqual(self.dword(0x5b7e28 + 0x7ac), 0x501210)
        ops = self.code(0x501210, 0x244)
        self.assertEqual(ops[10:14], ['mov eax, dword ptr [esi + 4]', 'sub eax, 0xf', 'je 0x50132c', 'dec eax'])
        branch = ops.index('dec eax') + 2
        undressed, dressed = ops[branch:ops.index('push 0x39') + 1], ops[ops.index('push -1', ops.index('jmp 0x50143b')):]
        self.assertEqual(undressed[:3], ['push -1', 'push 1', 'push 0x17f'])
        self.assertEqual(undressed[-2:], ['push 0x63', 'push 0x39'])
        self.assertEqual(dressed[:3], ['push -1', 'push -1', 'push -1'])
        self.assertIn('push 0x12', dressed)
        self.assertEqual(ops.count('call 0x51a460'), 2)
        self.assertEqual(ops.count('call dword ptr [edx + 0x10]'), 2)

if __name__ == '__main__':
    unittest.main()
