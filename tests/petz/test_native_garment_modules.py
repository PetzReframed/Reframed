"""The clothing modules behind web/petz/native-garment-factory.js.

Pins every original module (all 187 files of \Resource\Clothes) by its exact bytes: its four exports, the GetFilmstrip
name table (selector 0 the Sprite_Clot name, 1..4 "XDownload"), the GetSprite allocation and the
EXE class constructor it calls (Sprite_Clot_Flat 496bb0, 0x3c94 bytes; Sprite_Clot_More 496fa0,
0x3cd4 bytes), GetDLLVersion, the LoadInfo record (RCDATA 1003) ID in the clothing range, and
the _Away thumbnail each closet row shows: present exactly when the record's +314 has bit 2, the
closet's filter (LoadClotData 4e6670), so the closet offers 180 of them. The bundle's inventory is
a subset of these rows."""
import hashlib, json, os, re, struct, unittest
import pefile
from capstone import Cs, CS_ARCH_X86, CS_MODE_32
from server.petz.import_assets import load_project_assets
from server.petz.native_garment_inventory import INVENTORY

BASE = 0x10000000
GAME = os.environ.get('PETZ_GAME_DIR', '')
FACTORY = open(os.path.join(os.path.dirname(__file__), '..', '..', 'web', 'petz', 'native-garment-factory.js'), encoding='utf-8').read()
DESCRIPTORS = json.loads(FACTORY[FACTORY.index('NATIVE_GARMENT_MODULES=Object.freeze(') + 37:FACTORY.index('.map(r=>Object.freeze(')])
ROWS = [(d['container'], d['kind'], ','.join(f'"{p}"' for p in [d['name']] + ['XDownload'] * 4)) for d in DESCRIPTORS]
# The seven modules without a strip or thumbnail: host garments the closet does not offer.
UNLISTED = ['Clothes/Cowboy Boots WestHost.clo', 'Clothes/Epaulets Left SouthHost.clo', 'Clothes/Epaulets Right SouthHost.clo', 'Clothes/Jones Hat ArabHost.clo',
            'Clothes/Sherrif Star WestHost.clo', 'Clothes/Sox Dark CircHost.clo', 'Clothes/Sweater Pink SnowHost.clo']


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR for original evidence')
class GarmentModuleEvidence(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.assets = load_project_assets()
        exe = pefile.PE(os.path.join(GAME, 'Petz 5.exe'))
        cls.ordinals = {e.ordinal: e.address + 0x400000 for e in exe.DIRECTORY_ENTRY_EXPORT.symbols}
        cls.md = Cs(CS_ARCH_X86, CS_MODE_32)

    def test_rows_cover_every_installed_module_and_the_inventory(self):
        self.assertEqual([r[0] for r in ROWS], ['Clothes/' + n for n in sorted(os.listdir(os.path.join(GAME, 'Resource', 'Clothes')))])
        self.assertEqual(len(ROWS), 187)
        # The published inventory also carries the nine imported earlier-game garments.
        start = FACTORY.index('NATIVE_LEGACY_GARMENT_MODULES=Object.freeze(') + len('NATIVE_LEGACY_GARMENT_MODULES=Object.freeze(')
        legacy = json.loads(FACTORY[start:FACTORY.index('.map(r=>Object.freeze(', start)])
        rows = {d['container']: d['sha256'] for d in DESCRIPTORS + legacy}
        self.assertEqual([m['container'] for m in INVENTORY], [d['container'] for d in DESCRIPTORS + legacy])
        for m in INVENTORY: self.assertEqual(rows.get(m['container']), m['sha256'], m['container'])

    def test_modules(self):
        resources = lambda pe: [(str(t.name) if t.name else str(t.id), str(n.name) if n.name else str(n.id), pe.get_offset_from_rva(n.directory.entries[0].data.struct.OffsetToData))
                                for t in pe.DIRECTORY_ENTRY_RESOURCE.entries for n in t.directory.entries]
        listed = []
        for (container, kind, prefixes), d in zip(ROWS, DESCRIPTORS):
            raw = open(os.path.join(GAME, 'Resource', *container.split('/')), 'rb').read()
            self.assertEqual(hashlib.sha256(raw).hexdigest(), d['sha256'], container)
            pe = pefile.PE(data=raw)
            exports = {e.name.decode(): e.address for e in pe.DIRECTORY_ENTRY_EXPORT.symbols}
            self.assertEqual(sorted(exports), ['GetDLLVersion', 'GetFilmstrip', 'GetLoadInfo', 'GetSprite'], container)
            word = lambda va: struct.unpack('<I', pe.get_data(va - BASE, 4))[0]
            text = lambda va: pe.get_data(va - BASE, 64).split(b'\0')[0].decode()
            film = [i.op_str for i in self.md.disasm(pe.get_data(exports['GetFilmstrip'], 0x40), BASE + exports['GetFilmstrip'])]
            table = next(int(t, 16) for op in film for t in re.findall(r'\+ (0x1000[0-9a-f]{4})\]', op))
            self.assertEqual(table - BASE, 0x3030 if kind == 'flat' else 0x4030, container)
            self.assertEqual([text(word(table + 4 * k)) for k in range(5)], [p.strip('"') for p in prefixes.split(',')], container)
            imports = {i.address: self.ordinals.get(i.ordinal) for m in pe.DIRECTORY_ENTRY_IMPORT for i in m.imports if i.ordinal}
            sprite = list(self.md.disasm(pe.get_data(exports['GetSprite'], 0xa0), BASE + exports['GetSprite']))
            self.assertIn(f"push {'0x3c94' if kind == 'flat' else '0x3cd4'}", [f'{i.mnemonic} {i.op_str}' for i in sprite], container)
            calls = [imports.get(int(m.group(1), 16)) for i in sprite if i.mnemonic == 'call' for m in [re.search(r'\[(0x[0-9a-f]+)\]', i.op_str)] if m]
            self.assertIn(0x496bb0 if kind == 'flat' else 0x496fa0, calls, container)
            version = [f'{i.mnemonic} {i.op_str}' for i in self.md.disasm(pe.get_data(exports['GetDLLVersion'], 6), BASE + exports['GetDLLVersion'])]
            m = re.match(r'mov eax, dword ptr \[(0x[0-9a-f]+)\]$', version[0])
            self.assertTrue(m and version[1].strip() == 'ret', container)
            self.assertEqual(word(int(m.group(1), 16)), 0x44000004, container)
            rows = resources(pe)
            names = {(t, n) for t, n, _ in rows}
            # The closet lists a row with bit 2 of +314 (the record's +48) and an ID of 15000 or more;
            # exactly those modules carry the _Away thumbnail and the strip.
            away = ('SPR', prefixes.split(',')[0].strip('"')[7:].upper() + '_AWAY')
            self.assertIn(('CLZ', prefixes.split(',')[0].strip('"')[7:].upper()), names, container)
            offset = next(o for t, n, o in rows if t == '10' and n == '1003')
            ident, flags = struct.unpack('<hxxi', raw[offset + 0x44:offset + 0x4c])
            self.assertGreaterEqual(ident, 15000, container)
            self.assertEqual(away in names, bool(flags & 2), container)
            if flags & 2: listed.append(container)
        self.assertEqual(sorted(set(r[0] for r in ROWS) - set(listed)), UNLISTED)
        self.assertEqual(len(listed), 180)


if __name__ == '__main__':
    unittest.main()
