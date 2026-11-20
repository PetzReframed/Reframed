import hashlib
import json
import os
from pathlib import Path
import re
import struct
import unittest

import pefile


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'original modules required')
class TerritoryEvidence(unittest.TestCase):
    def test_complete_bodies_constants_and_zero_initialized_static_span(self):
        exe = pefile.PE(str(Path(os.environ['PETZ_GAME_DIR']) / 'Petz 5.exe'))
        for address, size, digest in [
            (0x4b7ce0, 383, '8233c44ce903ddb6396ad42a9dd2d54134024f8dae4e1de6033012f0df467891'),
            (0x4b7e60, 154, '5991d9db4821e09e86b66fad53472cac850bbbb953c4a0067428c3ed50351341'),
            (0x4b5030, 22, '2fb2fb3e7ada86901e3a2c04c74159e932915461b39d93050842b877fb9e1cde'),
        ]:
            self.assertEqual(hashlib.sha256(exe.get_data(address - 0x400000, size)).hexdigest(), digest)
        self.assertEqual(struct.unpack('<2d', exe.get_data(0x1a9570, 16)), (0.5, 0.0))
        section = next(s for s in exe.sections if s.VirtualAddress <= 0x26a250 < s.VirtualAddress + s.Misc_VirtualSize)
        self.assertGreaterEqual(0x26a250, section.VirtualAddress + section.SizeOfRawData)
        self.assertLessEqual(0x26a280, section.VirtualAddress + section.Misc_VirtualSize)

    def test_canonical_pet_and_all32_breed_bindings(self):
        root = Path(os.environ['PETZ_GAME_DIR'])
        exe = pefile.PE(str(root / 'Petz 5.exe'))
        exports = {x.ordinal: x.address + 0x400000 for x in exe.DIRECTORY_ENTRY_EXPORT.symbols}
        slots = [(0x3e8, 0x4b7ce0), (0x3ec, 0x4b7e60)]
        for table in [0x5b7e28, 0x5b88c0, 0x5b92d8]:
            for slot, target in slots:
                self.assertEqual(struct.unpack('<I', exe.get_data(table + slot - 0x400000, 4))[0], target)
        catalog = (Path(__file__).parents[2] / 'web/petz/native-breed-startup-values.js').read_text()
        rows = [json.loads(x) for x in re.findall(r'\{"name"[^\n]+\}', catalog)]
        self.assertEqual(len(rows), 32)
        for row in rows:
            module = pefile.PE(str(root / 'Resource' / ('Catz' if row['name'].endswith('.cat') else 'Dogz') / row['name']))
            imports = {x.address: x.ordinal for d in module.DIRECTORY_ENTRY_IMPORT for x in d.imports}
            for slot, target in slots:
                pointer = struct.unpack('<I', module.get_data(row['vtableRva'] + slot, 4))[0]
                code = module.get_data(pointer - 0x10000000, 6)
                self.assertEqual(code[:2], b'\xff\x25')
                self.assertEqual(exports[imports[struct.unpack('<I', code[2:])[0]]], target)
