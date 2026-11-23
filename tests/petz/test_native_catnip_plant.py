"""Original Catnip Plant module, bowl inheritance and exact resource evidence."""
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


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR for original evidence')
class CatnipSource(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pe = pefile.PE(data=game_file('Resource/Toyz/Catnip Plant.toy').read_bytes())
        cls.exe = pefile.PE(str(Path(os.environ['PETZ_GAME_DIR']) / 'Petz 5.exe'))
        cls.md = Cs(CS_ARCH_X86, CS_MODE_32)

    def asm(self, rva, size):
        return [f'{i.mnemonic} {i.op_str}' for i in self.md.disasm(self.pe.get_data(rva, size), 0x10000000 + rva)]

    def test_original_module_and_complete_behavior_bodies(self):
        self.assertEqual(hashlib.sha256(self.pe.__data__).hexdigest(), '7d12c5cace0f6556ce5770e81b40b6e4ad8a1208626b713b45217cdd834ee369')
        self.assertEqual(hashlib.sha256(self.exe.__data__).hexdigest(), '908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab')
        self.assertEqual(hashlib.sha256(self.pe.get_data(0x1000, 3667)).hexdigest(), 'ad436074e36401be844f391ccbc967e16b0c40a106dd780952622fe855ad8ffc')
        for rva, size, digest in [
            (0x1110, 269, '43545c8fe0d132b8af1dede45d897e2d328b05b1e7a73539013e5d184041fb56'),
            (0x1220, 181, '9786106ace9e704ceeaf80bc1bf1bea62ca565e7e365e9ea9e9c6a9af02d5268'),
            (0x12e0, 130, '33ec839bc6f6aca172759a00b93c5a1880fe3db2cc9c3f98238bf58d3805840c'),
            (0x1370, 62, '4ef7becfcec6e82f31b7d77766595e0bf8ca919df022c8e130a6e9aa9f4c2d01'),
            (0x13b0, 142, 'daa6501bdb4760f63c7baf70fd6bdcd7ed569513fad3f56771ff3868f47b2989'),
            (0x1470, 261, '0b0754506d79055d7a9b8f5e98118505625a155bc3e0211713a2c8a440c584fc'),
        ]:
            self.assertEqual(hashlib.sha256(self.pe.get_data(rva, size)).hexdigest(), digest)

    def test_every_original_root_and_host_slot(self):
        imports = {e.address: e.ordinal for d in self.pe.DIRECTORY_ENTRY_IMPORT for e in d.imports}
        exports = {e.ordinal: e.address + 0x400000 for e in self.exe.DIRECTORY_ENTRY_EXPORT.symbols}
        overrides = {0: 0x15b0, 0x200: 0x13b0, 0x258: 0x12e0, 0x2a8: 0x1220, 0x2cc: 0x1370, 0x2e4: 0x1110}
        for table, original, size in [(0x24b4, 0x5ac7a8, 0x2fc), (0x2480, 0x5ac774, 0x30)]:
            for slot in range(0, size, 4):
                address = struct.unpack('<I', self.pe.get_data(table + slot, 4))[0]
                if table == 0x24b4 and slot in overrides:
                    self.assertEqual(address, 0x10000000 + overrides[slot])
                else:
                    thunk = self.pe.get_data(address - 0x10000000, 6)
                    self.assertEqual(thunk[:2], b'\xff\x25')
                    target = exports[imports[struct.unpack('<I', thunk[2:])[0]]]
                    self.assertEqual(target, struct.unpack('<I', self.exe.get_data(original + slot - 0x400000, 4))[0], hex(slot))

    def test_factory_scope_and_bowl_ctor_scope(self):
        code = self.asm(0x1470, 261)
        self.assertEqual(code[0], 'push ecx')
        for expected in ['push 0x3c94', 'lea eax, [esi + 0x3c88]', 'call dword ptr [0x10002370]', 'mov dword ptr [esi], 0x100024b4']:
            self.assertIn(expected, code)
        base = [f'{i.mnemonic} {i.op_str}' for i in self.md.disasm(self.exe.get_data(0x947f0, 0x120), 0x4947f0)]
        self.assertIn('sub esp, 8', base)
        self.assertIn('call 0x4eb7d0', base)
        self.assertIn('mov dword ptr [esi + 0x3c80], 3', base)
        self.assertIn('mov byte ptr [esi + 0x3c84], bl', base)

    def test_regrowth_traits_and_native_virtual_foley(self):
        code = self.asm(0x1110, 269)
        self.assertEqual(code.count('call edi'), 6)
        self.assertIn('mov dword ptr [esi + 0x3c68], 5', code)
        self.assertIn('mov byte ptr [esi + 0x3c74], 1', code)
        self.assertIn('mov dword ptr [esi + 0x3c80], 0xa', code)
        self.assertGreater(code.index('mov dword ptr [esi + 0x3c68], 5'), code.index('pop ebx'))
        used = [f'{i.mnemonic} {i.op_str}' for i in self.md.disasm(self.exe.get_data(0x94c80, 0x5f), 0x494c80)]
        self.assertIn('call dword ptr [edx + 0x2a8]', used)
        foley = self.asm(0x1220, 181)
        for expected in ['sub esp, 0x30', 'lea eax, [esp + 0x1c]', 'lea ecx, [esp + 0x30]', 'test ah, 0x41']:
            self.assertIn(expected, foley)
        self.assertEqual(struct.unpack('<d', self.pe.get_data(0x2448, 8))[0], 10)

    def test_geometry_and_case_removal_exact_frames(self):
        geometry = self.asm(0x12e0, 130)
        self.assertIn('sub esp, 0x18', geometry)
        self.assertIn('cmp eax, 0x40', geometry)
        self.assertIn('mov eax, 0xffffff80', geometry)
        self.assertIn('sar eax, 2', geometry)
        removed = self.asm(0x13b0, 142)
        self.assertIn('sub esp, 0x14', removed)
        self.assertLess(removed.index('call dword ptr [0x10002038]'), removed.index('call dword ptr [0x10002034]'))
        self.assertLess(removed.index('mov dword ptr [ecx + 4], edx'), removed.index('call dword ptr [eax + 0x2a4]'))

    def test_candidate_retains_all_original_resources_and_id(self):
        rows = json.loads((ROOT / 'tests/petz/fixtures/catnip-plant-candidate/inventory.json').read_text())
        self.assertEqual(len(rows), 1)
        row = rows[0]
        self.assertEqual(row['size'], len(self.pe.__data__))
        self.assertEqual(row['sha256'], hashlib.sha256(self.pe.__data__).hexdigest())
        self.assertEqual(len(row['resources']), 10)
        self.assertEqual(sum(r['size'] for r in row['resources']), 390356)
        actual = {(str(t.name if t.name is not None else t.id), str(n.name if n.name is not None else n.id), str(lang.id)): lang.data.struct for t in self.pe.DIRECTORY_ENTRY_RESOURCE.entries for n in t.directory.entries for lang in n.directory.entries}
        self.assertEqual(set(actual), {(r['type'], r['name'], r['language']) for r in row['resources']})
        for resource in row['resources']:
            entry = actual[resource['type'], resource['name'], resource['language']]
            self.assertEqual((resource['offset'], resource['size'], resource['sha256']), (self.pe.get_offset_from_rva(entry.OffsetToData), entry.Size, hashlib.sha256(self.pe.get_data(entry.OffsetToData, entry.Size)).hexdigest()))
        self.assertEqual(struct.unpack('<II', self.pe.get_data(actual['10', '1003', '1033'].OffsetToData + 68, 8)), (10017, 3))


if __name__ == '__main__':
    unittest.main()
