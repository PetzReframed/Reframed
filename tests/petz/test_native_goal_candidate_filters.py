import hashlib
import json
import os
import re
import struct
import unittest
from pathlib import Path

import pefile


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR')
class GoalCandidateFiltersEvidence(unittest.TestCase):
    def test_full_social_descriptor_body_both_slots_and_reference_cast_types(self):
        image = pefile.PE(str(Path(os.environ['PETZ_GAME_DIR']) / 'Petz 5.exe'))
        read = lambda address, size: image.get_data(address - 0x400000, size)
        self.assertEqual(hashlib.sha256(read(0x536640, 265)).hexdigest(),
                         'db07c097bc8e9f34d6320c7a7e4d8353c62abeba83276564fcfb6f43560c3777')
        for table in (0x5be420, 0x5be2cc):
            self.assertEqual(struct.unpack('<I', read(table + 12, 4))[0], 0x536640)
        for address, name in ((0x649518, b'.?AVCharacterSprite@@\0'),
                              (0x6477a8, b'.?AVPetSprite@@\0')):
            self.assertEqual(read(address, len(name)), name)

    def test_all_social_wrapper_bodies_and_descriptor_slots(self):
        image = pefile.PE(str(Path(os.environ['PETZ_GAME_DIR']) / 'Petz 5.exe'))
        rows = [
            (0x536640, 265, 'db07c097bc8e9f34d6320c7a7e4d8353c62abeba83276564fcfb6f43560c3777', [0x5be420, 0x5be2cc]),
            (0x537040, 272, '9cb8361326619ac8d43d1885642ca3fc75ef875b4c80f920a2a9fa6ac6842fee', [0x5be3f8, 0x5be5ec]),
            (0x537950, 265, 'e8c52f4b207cec2666ade4aa34254866f6f5a4e3b26e3331f43e453c4cd99877', [0x5be3d0]),
            (0x5386b0, 331, '6033e9b665d05208241d86ee9f676c291fc3b3acbf6efdd642739327c9e41034', [0x5be36c]),
            (0x53e480, 264, '6c1eee337c3ea15448a11c888146ad8d1d58e297f38e27f37a8465babf33e3dd', [0x5be1f0]),
            (0x53f0a0, 296, '73dd8d0cdcf5487cd46eb5792d68916a99ae4f4485f63c99ca3962258920dfdd', [0x5be498]),
            (0x540e10, 261, '1754075c29cd843ef8bc3e618d2a02681759f1773e9a2cc874baa1f5a7be7623', [0x5be54c]),
            (0x542120, 268, '68267f7dbfca087fea4cb3737562df96c931e45b35c751edf8d05448204b8a8f', [0x5be5b0, 0x5be600]),
            (0x543020, 389, '9b41a00a1d2946fbafebc393b4920c87cc2f5356dc7a4783e1c554729054758d', [0x5be63c]),
            (0x544a10, 294, '49ba757741010125d892e98e5bef6939d5fc25faf0f8b9f9101777c6be31494c', [0x5be6dc]),
            (0x549010, 268, 'eae819d876245e1e63ba429253c73ca4e0fe23feb7af2c748fe51682da003044', [0x5be344, 0x5be308, 0x5be81c, 0x5be8d0]),
            (0x549c00, 257, '7cc475eb630e0df2c3671ee075ec2fdc252c9eb99851a76e77b33cb30c929d7f', [0x5be2b8, 0x5be844]),
            (0x54a4a0, 264, '3c749142ac03e837e76f7849104f380dd772bbc5d64cc864921e1540c8f65353', [0x5be86c]),
            (0x54b9a0, 268, 'f530c9ff9118298fea62a4686c40b02a14e99e316454294e25bca7a302e77f56', [0x5be4e8, 0x5be8a8]),
            (0x551400, 287, '0c38fc65d2385e714f1bb1f37e9ad30e2fe9623195b7cc1b3ccee30c512909f6', [0x5bea24]),
        ]
        source = (Path(__file__).parents[2] / 'web/petz/native-goal-candidate-filters.js').read_text()
        implemented = {int(body, 16): [int(table, 16) for table in tables.split(',')]
                       for body, tables in re.findall(r'\[(0x[0-9a-f]+),\{tables:\[([^]]+)\]', source)}
        self.assertEqual(implemented, {body: tables for body, _, _, tables in rows})
        for body, size, digest, tables in rows:
            self.assertEqual(hashlib.sha256(image.get_data(body - 0x400000, size)).hexdigest(), digest)
            for table in tables:
                self.assertEqual(struct.unpack('<I', image.get_data(table - 0x400000 + 12, 4))[0], body)

    def test_all32_module_species_and_infant_slots(self):
        root = Path(os.environ['PETZ_GAME_DIR'])
        image = pefile.PE(str(root / 'Petz 5.exe'))
        exports = {entry.ordinal: entry.address + 0x400000 for entry in image.DIRECTORY_ENTRY_EXPORT.symbols}
        source = (Path(__file__).parents[2] / 'web/petz/native-breed-startup-values.js').read_text()
        rows = [json.loads(row) for row in re.findall(r'\{"name"[^\n]+\}', source)]
        self.assertEqual(len(rows), 32)
        for row in rows:
            module = pefile.PE(str(root / 'Resource' / ('Catz' if row['name'].endswith('.cat') else 'Dogz') / row['name']))
            imports = {entry.address: entry for dll in module.DIRECTORY_ENTRY_IMPORT for entry in dll.imports}
            for slot in (0x14, 0x18, 0x930):
                target = struct.unpack('<I', module.get_data(row['vtableRva'] + slot, 4))[0] - 0x10000000
                code = module.get_data(target, 6)
                if slot != 0x930 and row['kind'] in ('bunny', 'pig') and code[:2] != b'\xff\x25':
                    self.assertEqual(code[:3], b'\x32\xc0\xc3')
                    continue
                self.assertEqual(code[:2], b'\xff\x25')
                imported = imports[struct.unpack('<I', code[2:])[0]]
                expected = 0x4cfe90 if slot == 0x930 else (0x4fa790 if row['kind'] not in ('bunny', 'pig') and row['name'].endswith('.cat') == (slot == 0x14) else 0x4b9230)
                self.assertEqual(exports[imported.ordinal], expected, (row['name'], slot))
        self.assertEqual(image.get_data(0xcfe90, 7), b'\x8a\x81\x14\x3e\0\0\xc3')
        self.assertEqual(image.get_data(0xfa790, 3), b'\xb0\x01\xc3')
        self.assertEqual(image.get_data(0xb9230, 3), b'\x32\xc0\xc3')

    def test_every_original_goal_descriptor_has_exactly_one_filter_route(self):
        root = Path(__file__).parents[2]
        registry = (root / 'web/petz/native-behavior-registry-data.js').read_text()
        rows = json.JSONDecoder().raw_decode(registry[registry.index('{'):])[0]['goal']
        source = (root / 'web/petz/native-goal-candidate-filters.js').read_text()
        dispatch = source[source.index(' function invoke('):]
        direct = [int(value, 16) for value in re.findall(r'\baddress===(0x[0-9a-f]+)', dispatch)]
        for group in re.findall(r'\[([^]]+)\]\.includes\((?:table\?\.)?address\)', dispatch):
            direct.extend(int(value, 16) for value in group.split(','))
        social = [int(value, 16) for group in re.findall(r'tables:\[([^]]+)\]', source) for value in group.split(',')]
        enumeration = (root / 'web/petz/native-goal-manager-candidates.js').read_text()
        zero = [int(value, 16) for value in re.search(r'zeroFilters=new Set\(\[([^]]+)\]', enumeration).group(1).split(',')]
        expected = [row['vtable'] for row in rows]
        self.assertEqual(len(expected), 107)
        self.assertCountEqual(direct + social + zero, expected)
