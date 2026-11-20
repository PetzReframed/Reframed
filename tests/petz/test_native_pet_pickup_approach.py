import hashlib
import json
import os
from pathlib import Path
import re
import struct
import unittest

import pefile


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'original modules required')
class PickupApproachEvidence(unittest.TestCase):
    def test_complete_bodies_and_rounding_constants(self):
        exe = pefile.PE(str(Path(os.environ['PETZ_GAME_DIR']) / 'Petz 5.exe'))
        for address, size, digest in [
            (0x5294a0, 862, '3e65a7d7cd2b38ed58cfb60754e745b15e7b8d70876358def911871bb5ee0b2e'),
            (0x581690, 86, '38231e1886af2ecc17b8f352900de2efcd80568c0f3b8f6b95ed6db2f96241bc'),
            (0x4b77c0, 54, '32338583718dd0f866010a46ec32e2632dead97e81b1fc2473cd610af4214e76'),
            (0x47c970, 35, 'b2ac46d52706657d9e69decccd49ae3c0ccd7585b56f8348584ccc96b5ada1fa'),
            (0x47c9a0, 50, '8fb5608f1b2152455c50496155aecc74a5b6d4f18e37419988f778579673c792'),
        ]:
            self.assertEqual(hashlib.sha256(exe.get_data(address - 0x400000, size)).hexdigest(), digest)
        self.assertEqual(struct.unpack('<2d', exe.get_data(0x1a9570, 16)), (0.5, 0.0))

    def test_canonical_pet_and_all32_breed_bindings(self):
        root = Path(os.environ['PETZ_GAME_DIR'])
        exe = pefile.PE(str(root / 'Petz 5.exe'))
        exports = {x.ordinal: x.address + 0x400000 for x in exe.DIRECTORY_ENTRY_EXPORT.symbols}
        slots = [(0x55c, 0x5294a0), (0x97c, 0x581690), (0x3dc, 0x4b77c0)]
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
