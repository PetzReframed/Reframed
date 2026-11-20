import hashlib
import json
import os
import re
import struct
import unittest
from pathlib import Path

import pefile


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR for original evidence')
class NativeSpriteHolderQueryTests(unittest.TestCase):
    def test_full_query_getters_and_original_dispatch(self):
        root = Path(os.environ['PETZ_GAME_DIR'])
        image = pefile.PE(str(root / 'Petz 5.exe'))
        read = lambda address, size: image.get_data(address - 0x400000, size)
        for address, size, digest in (
            (0x4aca60, 364, '5b7757e8e8267164f5c2689971ad66b77c46095b3b42f8eb4d8a4a987e2a2e4f'),
            (0x4b5f20, 23, 'ef9e0ce8f7bb994b7ab344a6902818001630430bef5f7c545751b8ac034103ed'),
            (0x4b5f40, 94, '3c269aa2e01e631f0b291a94e9e717605a74a9c7f24ecf5b7f52e544065240a2'),
            (0x420960, 7, 'ccc9b9e13959f102fbdb05334998bec6492b80c7b4d386a395350a6303c6ab3b'),
            (0x420d10, 7, '6f8992d7023b21a7dd37c10d62707f90950ebdfcc4333b58d5b060dae00f97fd'),
        ):
            self.assertEqual(hashlib.sha256(read(address, size)).hexdigest(), digest)
        slots = [(0x21c, 0x420960), (0x100, 0x420d10), (0x33c, 0x4b5f20), (0x340, 0x4b5f40), (0x214, 0x420940), (0x260, 0x4b2670), (0x264, 0x4b2670)]
        for table in (0x5b7e28, 0x5b88c0, 0x5b92d8, 0x5b5510, 0x5b7648, 0x5bbe20, 0x5b64c8):
            for slot, target in slots:
                if slot in (0x33c, 0x340) and table in (0x5b5510, 0x5bbe20, 0x5b64c8):
                    continue
                self.assertEqual(struct.unpack('<I', read(table + slot, 4))[0], target)
        exports = {entry.ordinal: entry.address + 0x400000 for entry in image.DIRECTORY_ENTRY_EXPORT.symbols}
        source = (Path(__file__).parents[2] / 'web/petz/native-breed-startup-values.js').read_text()
        breeds = [json.loads(row) for row in re.findall(r'\{"name"[^\n]+\}', source)]
        self.assertEqual(len(breeds), 32)
        modules = [(root / 'Resource' / ('Catz' if b['name'].endswith('.cat') else 'Dogz') / b['name'], b['vtableRva']) for b in breeds]
        modules += [(root / 'Resource/Toyz' / f'{name}.toy', table) for name, table in
                    [('Milk Bottle', 0x24dc), ('Bone', 0x24cc), ('Yarn Ball', 0x34a0), ('Rubber Star Ball', 0x249c)]]
        for path, table in modules:
            module = pefile.PE(str(path))
            imports = {entry.address: entry.ordinal for dll in module.DIRECTORY_ENTRY_IMPORT for entry in dll.imports}
            for slot, target in slots:
                if path.suffix == '.toy' and slot in (0x33c, 0x340):
                    continue
                pointer = struct.unpack('<I', module.get_data(table + slot, 4))[0]
                code = module.get_data(pointer - 0x10000000, 6)
                self.assertEqual(code[:2], b'\xff\x25')
                self.assertEqual(exports[imports[struct.unpack('<I', code[2:])[0]]], target)

    def test_base_and_derived_lair_holder_getter(self):
        from tests.petz.test_native_breed_startup_values import NativeBreedStartupValuesTests as T
        T.setUpClass()
        self.assertEqual(struct.unpack('<I',T.exe.get_data(0x5b0ac0+0x21c-0x400000,4))[0],0x420960)
        for name,table in [('Family Room.env',0x7544),('Editor.env',0x1eaac)]:
            p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Resource'/'Area'/name))
            imports={x.address:x.ordinal for d in p.DIRECTORY_ENTRY_IMPORT for x in d.imports}
            address=struct.unpack('<I',p.get_data(table+0x21c,4))[0];code=p.get_data(address-0x10000000,6)
            self.assertEqual(code[:2],bytes.fromhex('ff25'))
            self.assertEqual(T.exports[imports[struct.unpack('<I',code[2:])[0]]][1],0x420960)
