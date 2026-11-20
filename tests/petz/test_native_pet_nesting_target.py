import hashlib
import json
import os
import re
import struct
import unittest
from pathlib import Path

import pefile


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR for original evidence')
class NativePetNestingTargetTests(unittest.TestCase):
    def test_full_selector_and_original_dispatch(self):
        root = Path(os.environ['PETZ_GAME_DIR'])
        image = pefile.PE(str(root / 'Petz 5.exe'))
        read = lambda address, size: image.get_data(address - 0x400000, size)
        self.assertEqual(hashlib.sha256(read(0x57d8b0, 102)).hexdigest(),
                         'caa04de413c17234330520dcb6df6100756725975021f8a35facd91e294bbfad')
        for table in (0x5b7e28, 0x5b88c0, 0x5b92d8):
            self.assertEqual(struct.unpack('<I', read(table + 0x8e0, 4))[0], 0x57d8b0)
        exports = {entry.ordinal: entry.address + 0x400000
                   for entry in image.DIRECTORY_ENTRY_EXPORT.symbols}
        source = (Path(__file__).parents[2] / 'web/petz/native-breed-startup-values.js').read_text()
        rows = [json.loads(row) for row in re.findall(r'\{"name"[^\n]+\}', source)]
        self.assertEqual(len(rows), 32)
        for row in rows:
            module = pefile.PE(str(root / 'Resource' /
                                  ('Catz' if row['name'].endswith('.cat') else 'Dogz') / row['name']))
            imports = {entry.address: entry for dll in module.DIRECTORY_ENTRY_IMPORT for entry in dll.imports}
            thunk = struct.unpack('<I', module.get_data(row['vtableRva'] + 0x8e0, 4))[0] - 0x10000000
            code = module.get_data(thunk, 6)
            self.assertEqual(code[:2], b'\xff\x25')
            imported = imports[struct.unpack('<I', code[2:])[0]]
            self.assertEqual(exports[imported.ordinal], 0x57d8b0)
