import hashlib
import json
import os
from pathlib import Path
import re
import struct
import unittest

import pefile


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'original modules required')
class BounceDockEvidence(unittest.TestCase):
    def test_complete_bodies_and_descriptor(self):
        exe = pefile.PE(str(Path(os.environ['PETZ_GAME_DIR']) / 'Petz 5.exe'))
        for address, size, digest in [
            (0x4fbb20, 1421, '08d8aa714a1f75574ee2e743662c3f8797b2122a1845ba0c5d680834b8711818'),
            (0x4fd460, 195, '7871a22ff8496482ae9e04d715edfe35cfd4d0a7b001420a31ecbfdd8bfe09f1'),
            (0x57e0f0, 350, '37f46aa315813d707ec40023c2bb2836c4267f4a57d0285b85fa47e0c2a837ee'),
        ]:
            self.assertEqual(hashlib.sha256(exe.get_data(address - 0x400000, size)).hexdigest(), digest)
        self.assertEqual(struct.unpack('<I', exe.get_data(0x1bdf50, 4))[0], 0x4fbb20)
        self.assertEqual(struct.unpack('<2d', exe.get_data(0x1a9570, 16)), (0.5, 0.0))
        self.assertEqual(struct.unpack('<I', exe.get_data(0x5ba5c8 + 0x18c - 0x400000, 4))[0], 0x4206c0)

    def test_canonical_pet_and_all32_target_prediction_bindings(self):
        root = Path(os.environ['PETZ_GAME_DIR'])
        exe = pefile.PE(str(root / 'Petz 5.exe'))
        exports = {x.ordinal: x.address + 0x400000 for x in exe.DIRECTORY_ENTRY_EXPORT.symbols}
        slots = [(0x4cc, 0x4fd460), (0x8f8, 0x57e0f0), (0x488, 0x4cfe30)]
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
