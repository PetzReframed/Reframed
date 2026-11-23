"""Original Blue/Green Carpet bodies, native floating interface and resources."""
import hashlib
import json
import os
from pathlib import Path
import struct
import unittest

import pefile
from capstone import Cs, CS_ARCH_X86, CS_MODE_32
from tools.petz.assets.source import game_file

ROOT = Path(__file__).resolve().parents[2]
SHAS = {'Blue Carpet': 'ecb07b4bbadd306e7abd3aee67d991023d43b312bd9be238d326fc3a710efd68',
        'Green Carpet': '954d30214c63d546fca58dc3b83cf6aef1412e107a613e7254648f6fc896dbf4'}


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR for original evidence')
class CarpetSource(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pe = {name: pefile.PE(data=(game_file('Resource/Toyz') / (name + '.toy')).read_bytes()) for name in SHAS}
        cls.exe = pefile.PE(str(Path(os.environ['PETZ_GAME_DIR']) / 'Petz 5.exe'))
        cls.md = Cs(CS_ARCH_X86, CS_MODE_32)

    def asm(self, address, size):
        return [f'{i.mnemonic} {i.op_str}' for i in self.md.disasm(self.exe.get_data(address - 0x400000, size), address)]

    def test_complete_original_code_is_identical_for_both_colors(self):
        self.assertEqual(hashlib.sha256(self.exe.__data__).hexdigest(), '908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab')
        self.assertEqual(hashlib.sha256(self.exe.get_data(0x98340, 0xa30)).hexdigest(), '700007c3746933c30990e25f81fc67aecf0cf789b4743f4450940403e15595e0')
        for name, pe in self.pe.items():
            self.assertEqual(hashlib.sha256(pe.__data__).hexdigest(), SHAS[name])
            text = next(s for s in pe.sections if s.Name.startswith(b'.text'))
            self.assertEqual(text.Misc_VirtualSize, 2838)
            self.assertEqual(hashlib.sha256(pe.get_data(0x1000, 2838)).hexdigest(), '0f7d66a429223acaf1e64b03e8597ec6c0d30c933d93831d837118c1338854d8')
            # Both originals assign adjective6=5, including the green artwork.
            self.assertEqual(pe.get_data(0x1138, 4), bytes.fromhex('6a056a06'))

    def test_every_root_and_host_slot_and_secondary_float_interface(self):
        exports = {e.ordinal: e.address + 0x400000 for e in self.exe.DIRECTORY_ENTRY_EXPORT.symbols}
        for pe in self.pe.values():
            imports = {i.address: exports.get(i.ordinal) for d in pe.DIRECTORY_ENTRY_IMPORT for i in d.imports}
            def slot(table, offset):
                target = pe.get_dword_at_rva(table + offset)
                code = pe.get_data(target - 0x10000000, 6)
                return imports[struct.unpack('<I', code[2:])[0]] if code[:2] == b'\xff\x25' else target
            for offset in range(0, 0x2ec, 4):
                expected = {0x204: 0x10001310, 0x2e4: 0x10001110}.get(offset, self.exe.get_dword_at_rva(0x1ae428 + offset))
                if offset == 0:
                    self.assertEqual(slot(0x2494, offset), 0x10001350)
                else:
                    self.assertEqual(slot(0x2494, offset), expected, hex(offset))
            for offset in range(4, 0x30, 4):
                self.assertEqual(slot(0x2460, offset), self.exe.get_dword_at_rva(0x1ae3f4 + offset), hex(offset))
            self.assertEqual(slot(0x2448, 0), 0x498bf0)
            self.assertEqual(pe.get_data(0x1310, 20), self.exe.get_data(0x98450, 20))
            self.assertEqual(struct.unpack('<ii', pe.get_data(0x2788, 8)), (-0x130, 0x3b48))
            self.assertIn(bytes.fromhex('68843c0000'), pe.get_data(0x11e0, 256))

    def test_saved_rolled_value_is_four_bytes_and_uses_original_gates(self):
        code = self.asm(0x4984a0, 0x1a9)
        for instruction in ['sub esp, 0x104', 'test ah, 2', 'cmp edx, 5', 'setne cl', 'inc ecx', 'push 3', 'push 4', 'call 0x477ab0', 'call 0x477fd0']:
            self.assertIn(instruction, code)
        self.assertEqual(self.exe.get_data(0x1ae3b8, 15), b"%s %d's rolled\0")
        load = self.asm(0x498650, 0x86)
        self.assertIn('cmp dword ptr [edi], 2', load)
        self.assertIn('sub esp, 0x100', load)
        self.assertIn('mov dword ptr [esi + 0x3b6c], 0xffff3cb0', load)

    def test_unroll_checks_upper_corners_and_collects_toys_before_callbacks(self):
        code = self.asm(0x498950, 0x1cb)
        self.assertEqual(code.count('call dword ptr [edx + 0xb4]'), 2)
        self.assertEqual(code.count('cmp eax, 0xd'), 2)
        self.assertEqual(code.count('cmp eax, 0xe'), 2)
        self.assertIn('lea eax, [edi + ebx - 1]', code)
        self.assertIn('sub esp, 0x58', code)
        overlaps = self.asm(0x4987f0, 0x156)
        self.assertIn('sub esp, 0x28', overlaps)
        self.assertLess(overlaps.index('call 0x48ad00'), overlaps.index('call dword ptr [eax + 0x274]'))

    def test_float_is_secondary_interface_and_blocks_on_any_overlap(self):
        code = self.asm(0x498bf0, 0x180)
        for instruction in ['sub esp, 0x2c', 'cmp dword ptr [edi + 4], 1', 'lea ecx, [edi - 0x3c68]', 'call 0x41b990', 'mov dword ptr [edi + 4], 4']:
            self.assertIn(instruction, code)
        self.assertNotIn('call dword ptr [eax + 0x20]', code)
        self.assertEqual(code.count('call dword ptr [eax + 0x28]'), 2)
        for address, name in [(0x645cf4, b'Roll'), (0x645cfc, b'Unroll'), (0x645d04, b'Float')]:
            self.assertEqual(self.exe.get_data(address - 0x400000, 12).split(b'\0')[0], name)

    def test_candidates_preserve_every_original_resource_and_native_id(self):
        rows = json.loads((ROOT / 'tests/petz/fixtures/carpet-candidates/inventory.json').read_text())
        for index, row in enumerate(rows):
            name = row['container'][5:-4]
            pe = self.pe[name]
            actual = {(str(t.name if t.name is not None else t.id), str(n.name if n.name is not None else n.id), str(lang.id)): lang.data.struct for t in pe.DIRECTORY_ENTRY_RESOURCE.entries for n in t.directory.entries for lang in n.directory.entries}
            self.assertEqual(row['sha256'], SHAS[name])
            self.assertEqual(row['size'], len(pe.__data__))
            self.assertEqual(len(row['resources']), 7)
            self.assertEqual(sum(r['size'] for r in row['resources']), [733914, 734520][index])
            for r in row['resources']:
                d = actual[r['type'], r['name'], r['language']]
                self.assertEqual((r['offset'], r['size'], r['sha256']), (pe.get_offset_from_rva(d.OffsetToData), d.Size, hashlib.sha256(pe.get_data(d.OffsetToData, d.Size)).hexdigest()))
            d = actual['10', '1003', '1033']
            self.assertEqual(struct.unpack('<II', pe.get_data(d.OffsetToData + 68, 8)), (10146 + index, 3))


if __name__ == '__main__':
    unittest.main()
