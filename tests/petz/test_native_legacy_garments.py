"""The nine imported earlier-game garments behind web/petz/native-garment-factory.js
(NATIVE_LEGACY_GARMENT_MODULES).

Their modules cannot load in the original Petz 5: six import Petz 4.exe by ordinal (Elf Hat, Pants
and Sweater; Winter Earmuffs, Pants and Sweater) and three import Petz 3.exe by name (Bunny Sweater
and the Desert and Jungle Camouflage Sweaters). Each ordinal or name is resolved only against its
own game's export table. Pins, per module: its exact bytes, the import table, GetSprite's allocation
and class constructor, the module tables it stores (the descriptor's), the GetFilmstrip name table,
its own slots against its game's class table (Petz 4: the deleting destructor, GetHoldMagic +208 at
300,300 and InitToyExtraCode +2e8; Petz 3: the destructor and InitToyExtraCode +2dc), the
InitToyExtraCode rows (the Petz 5 rows with the descriptor's adjectives 6 and 7), the LoadInfo record
(ID outside the stock range, bit 2 of +314 so the closet lists it), the manifest's recorded original
ID, and the resources the closet and InitClot need. Then the class bodies the Petz 5 owner runs in
their place: the Petz 4 and Petz 3 InitClot, InitToy, RunClicksDropped and GetHoldMagic equal the
Petz 5 ones under the explicit field and slot translation below."""
import hashlib, json, os, re, struct, unittest
from pathlib import Path
import pefile
from capstone import Cs, CS_ARCH_X86, CS_MODE_32
from tools.petz.assets.source import game_file

ROOT = os.path.join(os.path.dirname(__file__), '..', '..')
GAME = os.environ.get('PETZ_GAME_DIR', '')
PETZ4 = os.path.join(os.environ.get('PETZ4_GAME_DIR', ''), 'Petz 4.exe')
PETZ3 = os.path.join(os.environ.get('PETZ3_GAME_DIR', ''), 'Petz 3.exe')
ORIGINALS = all(os.environ.get(name) for name in ('PETZ_GAME_DIR', 'PETZ4_GAME_DIR', 'PETZ3_GAME_DIR'))
FACTORY = open(os.path.join(ROOT, 'web', 'petz', 'native-garment-factory.js'), encoding='utf-8').read()
START = FACTORY.index('export const NATIVE_LEGACY_GARMENT_MODULES=Object.freeze(') + len('export const NATIVE_LEGACY_GARMENT_MODULES=Object.freeze(')
LEGACY = json.loads(FACTORY[START:FACTORY.index('.map(r=>Object.freeze(', START)])
STOCK_START = FACTORY.index('export const NATIVE_GARMENT_MODULES=Object.freeze(') + len('export const NATIVE_GARMENT_MODULES=Object.freeze(')
STOCK = json.loads(FACTORY[STOCK_START:FACTORY.index('.map(r=>Object.freeze(', STOCK_START)])
SPRITE = open(os.path.join(ROOT, 'web', 'petz', 'native-garment-sprite.js'), encoding='utf-8').read()
CLOTHES = game_file('Resource/Clothes')  # the game's files, made from the asset tree
MOD, EXE = 0x10000000, 0x400000
md = Cs(CS_ARCH_X86, CS_MODE_32)
# Each game's class: constructor, root table and its length, its SetAdjValue slot and the module slots
# that translate to Petz 5's (+0 the deleting destructor, +2e4 InitToyExtraCode, +204 GetHoldMagic).
CLASSES = {'Petz 4.exe': {'flat': (0x4928b0, 0x591508, 0x2ec, 0x3c9c), 'more': (0x492c80, 0x591870, 0x338, 0x3cdc), 'adj': 0x190, 'own': {0: 0, 0x208: 0x204, 0x2e8: 0x2e4}},
           'Petz 3.exe': {'flat': (0x4efc60, 0x59139c, 0x2e4, (0x3b84, 0x3c84)), 'adj': 0x18c, 'own': {0: 0, 0x2dc: 0x2e4}}}


def ops(pe, va, n, base):
    return [f'{i.mnemonic} {i.op_str}'.strip() for i in md.disasm(pe.get_data(va - base, n), va)]


@unittest.skipUnless(ORIGINALS, 'Set PETZ_GAME_DIR, PETZ4_GAME_DIR and PETZ3_GAME_DIR for original evidence')
class LegacyGarmentEvidence(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.p4, cls.p3, cls.p5 = pefile.PE(PETZ4), pefile.PE(PETZ3), pefile.PE(os.path.join(GAME, 'Petz 5.exe'))
        cls.ordinals = {e.ordinal: e.address + EXE for e in cls.p4.DIRECTORY_ENTRY_EXPORT.symbols}
        cls.names = {e.name.decode(): e.address + EXE for e in cls.p3.DIRECTORY_ENTRY_EXPORT.symbols if e.name}

    def test_rows_are_the_nine_imports(self):
        self.assertEqual([r['container'] for r in LEGACY], ['Clothes/' + n for n in ['Bunny Sweater.clo', 'Desert Camouflage Sweater.clo', 'Elf Hat.clo', 'Elf Pants.clo', 'Elf Sweater.clo',
                                                                                  'Jungle Camouflage Sweater.clo', 'Winter Earmuffs.clo', 'Winter Pants.clo', 'Winter Sweater.clo']])
        self.assertEqual(sorted({p.name for p in CLOTHES.iterdir()} - set(os.listdir(os.path.join(GAME, 'Resource', 'Clothes')))), [r['container'][8:] for r in LEGACY])
        self.assertFalse({r['container'] for r in LEGACY} & {r['container'] for r in STOCK})

    def test_modules(self):
        manifest = json.loads(game_file('manifest.json').read_bytes())
        rows = manifest.get('files', manifest)
        stock_ids = set()
        for d in STOCK:
            pe = pefile.PE(os.path.join(GAME, 'Resource', *d['container'].split('/')))
            stock_ids.add(self.record(pe)[0])
        for d in LEGACY:
            raw = (CLOTHES / d['container'][8:]).read_bytes()
            self.assertEqual(hashlib.sha256(raw).hexdigest(), d['sha256'], d['container'])
            pe = pefile.PE(data=raw)
            game = d['legacy']; c = CLASSES[game]
            exe = [m for m in pe.DIRECTORY_ENTRY_IMPORT if m.dll not in (b'MSVCRT.dll', b'KERNEL32.dll')]
            self.assertEqual([pe.get_string_at_rva(m.struct.Name).decode() for m in exe], [game], d['container'])
            if game == 'Petz 4.exe':
                self.assertTrue(all(i.ordinal and not i.name for i in exe[0].imports), d['container'])
                imports = {i.address: self.ordinals[i.ordinal] for i in exe[0].imports}
            else:
                self.assertTrue(all(i.name and i.name.decode() in self.names for i in exe[0].imports), d['container'])
                imports = {i.address: self.names[i.name.decode()] for i in exe[0].imports}
            exports = {e.name.decode(): e.address + MOD for e in pe.DIRECTORY_ENTRY_EXPORT.symbols}
            self.assertEqual(sorted(exports), ['GetDLLVersion', 'GetFilmstrip', 'GetLoadInfo', 'GetSprite'])
            sprite = ops(pe, exports['GetSprite'], 0x180, MOD)
            ctor, root, length, size = c[d['kind']]
            sizes = size if isinstance(size, tuple) else (size,)
            self.assertTrue(any(f'push {hex(s)}' in sprite for s in sizes), d['container'])
            calls = [imports.get(int(m.group(1), 16)) for o in sprite for m in [re.match(r'call dword ptr \[(0x[0-9a-f]+)\]$', o)] if m]
            self.assertIn(ctor, calls, d['container'])
            t = {k: v + MOD for k, v in d['tables'].items()}
            for name in ('clot', 'download', 'host', 'root', 'member', 'head', 'vb', 'hostVb'):
                self.assertTrue(any(o.startswith('mov dword ptr [') and o.endswith(', ' + hex(t[name])) for o in sprite), (d['container'], name))
            film = ops(pe, exports['GetFilmstrip'], 0x40, MOD)
            table = next(int(x, 16) for o in film for x in re.findall(r'\+ (0x1000[0-9a-f]{4})\]', o))
            word = lambda va: pe.get_dword_at_rva(va - MOD)
            self.assertEqual([pe.get_data(word(table + 4 * k) - MOD, 64).split(b'\0')[0].decode() for k in range(5)], [d['name']] + ['XDownload'] * 4)
            # Own slots against the game's class table.
            exe_pe = self.p4 if game == 'Petz 4.exe' else self.p3
            def resolve(v):
                if v in imports: return imports[v]
                f = next(md.disasm(pe.get_data(v - MOD, 8), v), None) if MOD + 0x1000 <= v < MOD + 0x2000 else None
                m = f and re.match(r'dword ptr \[(0x[0-9a-f]+)\]$', f.op_str)
                return imports.get(int(m.group(1), 16)) if f and f.mnemonic == 'jmp' and m else ('module', v - MOD)
            own = {k * 4: resolve(word(t['root'] + 4 * k)) for k in range(length // 4)}
            own = {k: v for k, v in own.items() if v != exe_pe.get_dword_at_rva(root - EXE + k)}
            self.assertEqual(sorted(own), sorted(c['own']), d['container'])
            self.assertEqual(own[sorted(c['own'])[-1]], ('module', 0x10e0), d['container'])
            if 0x208 in own:
                self.assertEqual(ops(pe, MOD + own[0x208][1], 0x18, MOD)[:6], ['mov eax, dword ptr [esp + 4]', 'mov ecx, 0x12c', 'mov edx, ecx', 'mov dword ptr [eax], ecx', 'mov dword ptr [eax + 4], edx', 'ret 4'])
                self.assertEqual(d['hold'], [300, 300])
            else: self.assertNotIn('hold', d)
            self.assertEqual(self.extra(pe, c['adj']), self.rows(d), d['container'])
            ident, flags = self.record(pe)
            self.assertGreaterEqual(ident, 15000); self.assertTrue(flags & 2, d['container']); self.assertNotIn(ident, stock_ids, d['container'])
            entry = rows['Resource/' + d['container']]
            self.assertEqual(entry['compatibility']['originalNumericId'], ident); self.assertEqual(entry['compatibility']['numericConflicts'], [])
            names = {(r.struct.Name, ) for r in []}
            stem = d['name'][7:].upper()
            kinds = {(str(t.name), str(n.name)) for t in pe.DIRECTORY_ENTRY_RESOURCE.entries if t.name for n in t.directory.entries if n.name}
            self.assertIn(('CLZ', stem), kinds); self.assertIn(('FLH', stem + '_AWAY'), kinds); self.assertIn(('FLM', stem + '_AWAY'), kinds)
            self.assertEqual(('FLH', stem) in kinds, d['kind'] == 'flat', d['container'])

    def record(self, pe):
        for t in pe.DIRECTORY_ENTRY_RESOURCE.entries:
            if (t.name and str(t.name)) or t.id != 10: continue
            for n in t.directory.entries:
                if n.id == 1003:
                    e = n.directory.entries[0].data.struct
                    ident, flags = struct.unpack('<hxxi', pe.get_data(e.OffsetToData + 0x44, 8))
                    return ident, flags

    def extra(self, pe, adj):
        reg, stack, rows = {}, [], []
        rand = next(a for a, n in [(i.address, i.name) for m in pe.DIRECTORY_ENTRY_IMPORT for i in m.imports] if n == b'rand')
        for i in md.disasm(pe.get_data(0x10e0, 0x200), MOD + 0x10e0):
            m, o = i.mnemonic, i.op_str
            if m == 'ret': break
            if m == 'mov' and o == f'edi, dword ptr [{hex(rand)}]': continue
            if m == 'push': stack.append(int(o, 0) if re.match(r'^-?(0x[0-9a-f]+|\d+)$', o) else reg.get(o))
            elif m == 'mov' and re.match(r'^e[a-d]x, (0x[0-9a-f]+|\d+)$', o): reg[o[:3]] = int(o.split(', ')[1], 0)
            elif m == 'idiv': reg['edx'] = ('mod', reg[o])
            elif m == 'add' and o.startswith('edx, '): reg['edx'] = ('rand', reg['edx'][1], int(o.split(', ')[1], 0))
            elif m == 'call' and o.endswith(f'+ {hex(adj)}]'):
                value, index = stack[-2], stack[-1]; del stack[-2:]
                rows.append([index, value[2], value[1]] if isinstance(value, tuple) else [index, value, 0])
        return rows

    def rows(self, d):
        base = re.search(r'const extraRows=\(six,seven\)=>(\[.*?\]\]);', SPRITE).group(1).replace('six', str(d['six'])).replace('seven', str(d['seven']))
        return [list(map(int, r)) for r in re.findall(r'\[(-?\d+),(-?\d+),(-?\d+)\]', base)]

    def normalized(self, pe, va, translate=()):
        out = []
        for i in md.disasm(pe.get_data(va - EXE, 0x400), va):
            o = re.sub(r'0x[0-9a-f]{5,}', 'A', i.op_str)
            for a, b in translate: o = o.replace(a, b)
            out.append(f'{i.mnemonic} {o}')
            if i.mnemonic == 'ret' and len(out) > 3: break
        return out

    def test_class_bodies_translate_to_petz5(self):
        """With addresses masked, each legacy body equals Petz 5's once its fields and slots are moved:
        Petz 4 ToySprite fields +8 past +3c60 and its table +4 past +194; Petz 3's own layout."""
        p4 = [('0x389a', '0x3896'), ('0x3cdc', '0x3cd4'), ('+ 0x31c]', '+ 0x318]'), ('+ 0x3ca4]', '+ 0x3c9c]')]
        same = lambda legacy, va, p5va, tr: self.assertEqual(self.normalized(legacy, va, tr), self.normalized(self.p5, p5va))
        same(self.p4, 0x492650, 0x4968d0, [])  # InitClot
        same(self.p4, 0x492b40, 0x496e40, p4)  # Sprite_Clot_Flat::InitToy
        same(self.p4, 0x492ea0, 0x4971c0, p4)  # Sprite_Clot_More::InitToy
        same(self.p4, 0x4929c0, 0x496cc0, [])  # GetHoldMagic 128,112
        same(self.p4, 0x493050, 0x497350, [])  # GetFreeBallToAttachTo
        p3 = [('+ 0x18c]', '+ 0x190]'), ('+ 0x3070]', '+ 0x3080]'), ('0x3886', '0x3896'), ('0x3bc4', '0x3cd4'), ('+ 0x310]', '+ 0x318]'), ('+ 0x3b8c]', '+ 0x3c9c]')]
        same(self.p3, self.names['?InitToy@Sprite_Clot_Flat@@UAEX_NPAVHost@@@Z'], 0x496e40, p3)
        same(self.p3, self.names['?InitToy@Sprite_Clot_More@@UAEX_NPAVHost@@@Z'], 0x4971c0, p3)
        same(self.p3, self.names['?GetHoldMagic@Sprite_Clot_Flat@@UBE?AU?$XTPoint@H@@XZ'], 0x496cc0, [])
        # RunClicksDropped: the same calls (+34 centre, DropOnPet, the pet's event 15, foley 1, +6c(1),
        # else the release) at each game's slots: event +77c (Petz 4) / +748 (Petz 3) for +790, foley +2ac / +2a0 for +2a8.
        # Up to the worn branch's return: Petz 5 gets the cursor through a call (4ba5a0) where
        # Petz 4 reads its global.
        calls = lambda pe, va: [o for o in self.normalized(pe, va) if (o.startswith('call') and o != 'call A') or o.startswith('push 0xf') or o == 'push 1']
        direct = lambda pe, va: self.normalized(pe, va).count('call A')
        self.assertEqual((direct(self.p4, 0x492bf0), direct(self.p5, 0x496ef0)), (0, 1))
        p5 = calls(self.p5, 0x496ef0)
        self.assertEqual([o.replace('0x77c', '0x790').replace('0x2ac', '0x2a8').replace('edx', 'R').replace('eax', 'R').replace('ebx', 'R') for o in calls(self.p4, 0x492bf0)],
                         [o.replace('edx', 'R').replace('eax', 'R').replace('ebx', 'R') for o in p5])

    def test_downloaded_textures(self):
        """The Elf and Winter garments name loose \\Resource\\Downloaded_Textures bitmaps; all five are imported."""
        named = set()
        for d in LEGACY:
            pe = pefile.PE(data=(CLOTHES / d['container'][8:]).read_bytes())
            for t in pe.DIRECTORY_ENTRY_RESOURCE.entries:
                if t.name and str(t.name) == 'CLZ':
                    e = t.directory.entries[0].directory.entries[0].data.struct
                    named |= {m.lower() for m in re.findall(r'\\resource\\downloaded_textures\\([a-z0-9_]+\.bmp)', pe.get_data(e.OffsetToData, e.Size).decode('latin1'), re.I)}
        files = {p.name.lower() for p in game_file('Resource/Downloaded_Textures').iterdir()}
        # The pack's fifth bitmap, CottongreyDark.bmp, is named by none of the nine.
        self.assertEqual(sorted(files - named), ['cottongreydark.bmp'])
        self.assertEqual(len(named), 4)

    def test_set_used_slot(self):
        # A held garment's event 8 calls Petz 5 +274: every stock module imports AlpoSprite::SetUsed
        # (export 6290, 4a88f0), the Petz 4 modules ordinal 6290 at their +278 and the Petz 3 modules
        # ?SetUsed@AlpoSprite at their +270 (web/petz/native-pet-state-action.js routes all of them there).
        def imported(path, rva, slot):
            pe = pefile.PE(data=path.read_bytes()); base = pe.OPTIONAL_HEADER.ImageBase
            va = struct.unpack('<I', pe.get_data(rva + slot, 4))[0]; code = pe.get_data(va - base, 6)
            self.assertEqual(code[:2], b'\xff\x25', path)
            iat = struct.unpack('<I', code[2:6])[0]
            return next((i.ordinal, i.name.decode() if i.name else None) for d in pe.DIRECTORY_ENTRY_IMPORT for i in d.imports if i.address == iat)
        exports = {e.ordinal: e.address + EXE for e in pefile.PE(os.path.join(GAME, 'Petz 5.exe')).DIRECTORY_ENTRY_EXPORT.symbols}
        self.assertEqual(exports[6290], 0x4a88f0)
        for row in STOCK:
            root = row.get('tables', {}).get('root', {'flat': 0x2478, 'more': 0x24a8}[row['kind']])
            self.assertEqual(imported(Path(GAME, 'Resource', *row['container'].split('/')), root, 0x274), (6290, None), row['container'])
        for row in LEGACY:
            got = imported(game_file('Resource') / row['container'], row['tables']['root'], 0x278 if row['legacy'] == 'Petz 4.exe' else 0x270)
            self.assertEqual(got, (6290, None) if row['legacy'] == 'Petz 4.exe' else (None, '?SetUsed@AlpoSprite@@UAEXPAV1@@Z'), row['container'])


if __name__ == '__main__':
    unittest.main()
