"""The bundled clothing modules behind web/native-garment-factory.js.

Pins each module's identity against the garment inventory, its four exports, the GetFilmstrip
name table (selector 0 the Sprite_Clot name, 1..4 "XDownload"), the GetSprite allocation and the
EXE class constructor it calls (Sprite_Clot_Flat 496bb0, 0x3c94 bytes; Sprite_Clot_More 496fa0,
0x3cd4 bytes), the LoadInfo record (RCDATA 1003) ID in the clothing range, and the _Away
thumbnail each closet row shows."""
import hashlib, os, re, struct, unittest
import pefile
from capstone import Cs, CS_ARCH_X86, CS_MODE_32
from petz.import_assets import load_project_assets
from petz.native_garment_inventory import INVENTORY

BASE = 0x10000000
GAME = os.environ.get('PETZ_GAME_DIR', r'D:\Others\Petz 5')
FACTORY = open(os.path.join(os.path.dirname(__file__), '..', 'web', 'native-garment-factory.js'), encoding='utf-8').read()
ROWS = re.findall(r"\{container:\"([^\"]+)\",kind:'(flat|more)',prefixes:\[([^\]]+)\]\}", FACTORY)


class GarmentModuleEvidence(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.assets = load_project_assets()
        exe = pefile.PE(os.path.join(GAME, 'Petz 5.exe'))
        cls.ordinals = {e.ordinal: e.address + 0x400000 for e in exe.DIRECTORY_ENTRY_EXPORT.symbols}
        cls.md = Cs(CS_ARCH_X86, CS_MODE_32)

    def test_rows_match_inventory(self):
        self.assertEqual([r[0] for r in ROWS], [m['container'] for m in INVENTORY])
        self.assertEqual(len(ROWS), 14)

    def test_modules(self):
        for (container, kind, prefixes), row in zip(ROWS, INVENTORY):
            raw = (self.assets.resource_root / container).read_bytes()
            self.assertEqual(hashlib.sha256(raw).hexdigest(), row['sha256'], container)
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
            names = {(r['type'], r['name']) for r in row['resources']}
            # Jones Hat ArabHost carries no strip at all (its catalog row lacks bit 2 of +314, so the closet skips it).
            away = ('SPR', prefixes.split(',')[0].strip('"')[7:].upper() + '_AWAY')
            self.assertEqual(away in names, container != 'Clothes/Jones Hat ArabHost.clo', container)
            self.assertIn(('CLZ', prefixes.split(',')[0].strip('"')[7:].upper()), names, container)
            record = next(r for r in row['resources'] if r['type'] == '10' and r['name'] == '1003')
            ident = struct.unpack('<h', raw[record['offset'] + 0x44:record['offset'] + 0x46])[0]
            self.assertGreaterEqual(ident, 15000, container)


if __name__ == '__main__':
    unittest.main()
