"""Pin complete concrete vocal mappers and every original table entry."""
import hashlib
import json
import os
from pathlib import Path
import re
import struct
import unittest

@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'original modules required')
class NativeBreedVocalActionsTests(unittest.TestCase):
    def test_all32_complete_bodies_and_original_signed_tables(self):
        from tests.petz.test_native_breed_startup_values import NativeBreedStartupValuesTests
        NativeBreedStartupValuesTests.setUpClass()
        audit = NativeBreedStartupValuesTests()
        source = Path('web/petz/native-breed-vocal-actions.js').read_text()
        rows = [json.loads(line[:-1]) for line in re.findall(r'^\{.*\},$', source, re.M)]
        self.assertEqual(len(rows), 32)
        for module, pe, original in audit.modules():
            with self.subTest(module=module['name']):
                self.assertEqual(hashlib.sha256(original).hexdigest(), module['sha256'])
                row = next(row for row in rows if row['name'] == module['name'])
                self.assertEqual(struct.unpack('<I', pe.get_data(module['vtableRva'] + 0x8d4, 4))[0], 0x10000000 + row['bodyRva'])
                body = pe.get_data(row['bodyRva'], row['bodySize'])
                self.assertEqual(hashlib.sha256(body).hexdigest(), row['bodySha256'])
                table = struct.pack('<I', 0x10000000 + row['tableRva'])
                if module['name'] == 'Sheepdog.dog':
                    self.assertEqual(body, bytes.fromhex('8a81d84b000084c075158b442404c681d84b0000018b0485') + table + bytes.fromhex('c204008b4c24048b048d') + table + bytes.fromhex('c20400'))
                else:
                    self.assertEqual(body, bytes.fromhex('8b4424048b0485') + table + bytes.fromhex('c20400'))
                self.assertEqual(row['actions'], list(struct.unpack('<108i', pe.get_data(row['tableRva'] + 620 * 4, 108 * 4))))
        for table in (0x5b7e28, 0x5b88c0, 0x5b92d8):
            self.assertEqual(struct.unpack('<I', audit.exe.get_data(table - 0x400000 + 0x8d4, 4))[0], 0x594306)
