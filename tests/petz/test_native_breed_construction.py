"""Independent original PE evidence for factory storage, RTTI and import dispatch."""
import json
import os
from pathlib import Path
import struct
import unittest
from tests.petz import test_native_breed_startup_values as breed

@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR for original evidence')
class NativeBreedConstructionTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        breed.NativeBreedStartupValuesTests.setUpClass()
        cls.audit = breed.NativeBreedStartupValuesTests()
        text = Path('web/petz/native-breed-construction-evidence.js').read_text()
        cls.rows = json.loads(text.split('Object.freeze(', 1)[1].split('.map(row', 1)[0])

    def test_all32_factory_constructors_tables_allocations_and_rtti(self):
        self.assertEqual(len(self.rows), 32)
        for row, pe, _ in self.audit.modules():
            expected = next(x for x in self.rows if x['name'] == row['name'])
            with self.subTest(module=row['name']):
                base = pe.OPTIONAL_HEADER.ImageBase
                def u(r): return struct.unpack('<I', pe.get_data(r, 4))[0]
                imports = {x.address: self.audit.exports[x.ordinal][1]
                           for lib in pe.DIRECTORY_ENTRY_IMPORT for x in lib.imports if x.ordinal in self.audit.exports}
                ins = list(self.audit.dis.disasm(pe.get_data(row['getSpriteRva'], 310), base + row['getSpriteRva']))
                ops = [(i.mnemonic, i.op_str) for i in ins]
                self.assertIn(('push', hex(expected['bytes'])), ops)
                for field, value in [(0x130, expected['vb']), (0x3434, expected['updateVb'])]:
                    self.assertIn(('mov', f'dword ptr [esi + {hex(field)}], {hex(base + value)}'), ops)
                calls = [imports[int(i.op_str[11:-1], 16)] for i in ins
                         if i.mnemonic == 'call' and i.op_str.startswith('dword ptr [0x')]
                self.assertEqual(calls, [0x463f60, expected['ctor'], 0x463f60, 0x463560, 0x463f60, 0x463560, 0x4635d0])
                self.assertEqual(struct.unpack('<ii', pe.get_data(expected['vb'], 8)), (-0x130, expected['head'] - 0x130))
                self.assertEqual(struct.unpack('<ii', pe.get_data(expected['updateVb'], 8)), (-4, expected['head'] - 0x3434))
                tables = [(0, 0), (-0x34, 0x3430), (-0x44, 0x364c), (-0x68, 0x3d00), (-0x78, expected['head'])]
                for delta, offset in tables:
                    table = row['vtableRva'] + delta
                    operand = '[esi]' if offset == 0 else '[ecx + esi + 0x130]' if offset == expected['head'] else f'[esi + {hex(offset)}]'
                    self.assertIn(('mov', f'dword ptr {operand}, {hex(base + table)}'), ops)
                    col = u(table - 4) - base
                    signature, displacement, construction, td, hierarchy = struct.unpack('<5I', pe.get_data(col, 20))
                    self.assertEqual((signature, displacement, construction), (0, offset, 0))
                    self.assertEqual(pe.get_string_at_rva(td - base + 8).decode(), expected['type'])
                    count, bases = struct.unpack('<II', pe.get_data(hierarchy - base + 8, 8))
                    names = []
                    for index in range(count):
                        desc = u(bases - base + 4 * index) - base
                        names.append(pe.get_string_at_rva(u(desc) - base + 8))
                    self.assertIn(b'.?AVAlpoSprite@@', names)
                    self.assertIn(b'.?AVHost@@', names)
                    self.assertNotIn(b'.?AVArea@@', names)
                if row['name'] in ('Bunny.cat', 'Pig.dog'):
                    start = 0x4bdc if row['name'] == 'Bunny.cat' else 0x4bf4
                    for offset in range(start, start + 16, 4):
                        self.assertIn(('mov', f'dword ptr [esi + {hex(offset)}], edi'), ops)
                jump = next(i for i in ins if i.mnemonic == 'jmp' and i.op_str.startswith('dword ptr [eax*4 + '))
                jump_rva = int(jump.op_str.split('+ ')[1][:-1], 16) - base
                targets = struct.unpack('<5I', pe.get_data(jump_rva, 20))
                self.assertEqual(pe.get_data(targets[0] - base, 5), b'\x68' + struct.pack('<I', expected['bytes']))
                for target_address in targets[1:]:
                    self.assertEqual(pe.get_data(target_address - base, 2), b'\x6a\x08')
                def target(rva):
                    thunk = pe.get_data(u(rva) - base, 6)
                    self.assertEqual(thunk[:2], b'\xff\x25')
                    return imports[struct.unpack('<I', thunk[2:])[0]]
                self.assertEqual(target(row['vtableRva'] + 4), 0x4a6e30)
                self.assertEqual(target(row['vtableRva'] + 0x90), 0x481340)
                for offset, destination in [(0x68, 0x420c90), (0x1fc, 0x4a7e70), (0x200, 0x4a7ef0), (0xe8, 0x57d6d0), (0x310, 0x57e4c0),
                                            (0x2e4, 0x5201c0), (0x2e0, 0x5523f0), (0x2dc, 0x551fd0), (0x45c, 0x551fc0), (0x100, 0x420d10), (0x3a0, 0x4b6ee0), (0x348, 0x4b57e0), (0x350, 0x4b5910), (0xdc, 0x481a40), (0x3b0, 0x4b7420), (0x68c, 0x4f4270), (0x3b4, 0x4b72c0), (0x3c4, 0x4b7550), (0x2e8, 0x535500), (0x4a0, 0x4d35d0), (0x124, 0x485960)]:
                    self.assertEqual(target(row['vtableRva'] + offset), destination)
                self.assertEqual(target(row['vtableRva'] - 0x68 + 4), 0x4d33c0)
                self.assertEqual(target(row['vtableRva'] - 0x68 + 0x14), 0x48fc20)
                self.assertEqual(target(expected['descriptor'] + 4), 0x4635f0)
                self.assertEqual(target(row['vtableRva'] - 0x34 + 0x18), 0x4c08e0)
                self.assertEqual(target(row['vtableRva'] - 0x34 + 0x1c), 0x519180)
                for slot, address in [(0,0x4d2860),(4,0x4a7500),(8,0x4d2d90)]:
                    self.assertEqual(target(row['vtableRva'] - 0x34 + slot), address)

    def test_executable_initdownload_copy_and_empty_host_slot(self):
        def read(address, size): return self.audit.exe.get_data(address - 0x400000, size)
        self.assertEqual(read(0x4635d0, 18).hex(), '8b5424088b01528b54240852ff5004c20800')
        self.assertEqual(read(0x4635f0, 10).hex(), '8b442408894104c20800')
        self.assertEqual(read(0x4a6e45, 35).hex(), '8d8394360000b90c0100008bf58bf8f3a566c700ffff668b4d005f5e66898b92360000')
        self.assertEqual(read(0x47eb6b, 21).hex(), '8b86803000008b480c8b89840100008b912c320000')
        self.assertEqual(read(0x47eb84, 6).hex(), '3b9050010000')
        self.assertEqual(read(0x519180, 3), bytes.fromhex('c20800'))
        self.assertEqual(read(0x463560, 16).hex(), '8bc1c7001ca35a00c7400400000000c3')

    def test_petznew_uses_calloc_and_preserves_failure_diagnostics(self):
        exe = self.audit.exe
        imports = {x.address: x.name for lib in exe.DIRECTORY_ENTRY_IMPORT for x in lib.imports}
        self.assertEqual(imports[0x5a73fc], b'calloc')
        ins = list(self.audit.dis.disasm(exe.get_data(0x63f60, 128), 0x463f60))
        ops = [(i.mnemonic, i.op_str) for i in ins]
        self.assertIn(('cmp', 'esi, 1'), ops)
        self.assertIn(('push', '1'), ops)
        self.assertIn(('call', 'dword ptr [0x5a73fc]'), ops)
        self.assertIn(('mov', 'dword ptr [0x6696c0], 1'), ops)
        self.assertIn(('call', '0x4098f0'), ops)
        self.assertIn(('call', '0x5942c0'), ops)

    def test_cat_dog_constructors_install_tables_after_real_pet_construction(self):
        for address, tables in [(0x4d3d60, [0x5b88c0, 0x5b888c, 0x5b887c, 0x5b8858, 0x5b8848]),
                                (0x4d3e30, [0x5b92d8, 0x5b92a4, 0x5b9294, 0x5b9270, 0x5b9260])]:
            ins = list(self.audit.dis.disasm(self.audit.exe.get_data(address - 0x400000, 179), address))
            calls = [i.op_str for i in ins if i.mnemonic == 'call']
            self.assertEqual(calls, ['0x4cf750'])
            actual = [int(i.op_str.split(', ')[1], 16) for i in ins
                      if i.mnemonic == 'mov' and i.op_str.startswith(('dword ptr [esi], 0x', 'dword ptr [esi + 0x3430], 0x',
                      'dword ptr [esi + 0x364c], 0x', 'dword ptr [esi + 0x3d00], 0x', 'dword ptr [ecx + esi + 0x130], 0x'))]
            self.assertEqual(actual, tables)

if __name__ == '__main__': unittest.main()

