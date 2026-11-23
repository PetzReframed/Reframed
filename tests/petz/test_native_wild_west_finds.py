"""Read-only evidence for the four direct ToySprite Wild West finds.

The other two themed toys are deliberately not aliases: the table audit pins
their custom initialization/update slots for separate implementations.
"""
import hashlib
import os
from pathlib import Path
import struct
import unittest

import pefile
from capstone import Cs, CS_ARCH_X86, CS_MODE_32

GAME = Path(os.environ.get('PETZ_GAME_DIR', ''))
BASE = 0x10000000
MD = Cs(CS_ARCH_X86, CS_MODE_32)
ROWS = {
    'Longhorn Skull': ('22d3b79dfad09e11c7c34cc562d4d38d639ec60944e5620653a3f92096134f36', 'Long', 57, 0x1350, 0x13a0, 'd29fe256a6468c3d5c0b45841cdd17cac25f212660f372bdfc5e987fe461185d'),
    'Arrowhead': ('af5b6cfe562707dcd2e2b3cf809d58b7be3d6abed2d122d75465ac9be611823c', 'Arrw', 56, 0x1370, 0x13c0, 'bbf2e953ca9da38379fdd56eca827c81654a25cfa7cdf5272a86cf61553b9ca7'),
    'Fossil': ('11abec24fd48d9a566e548174ea90456af538dde9670153328dbd6791e390119', 'Foss', 55, 0x1350, 0x13a0, '5e39d507b948adc82b0dd35c3feb8062ad060926a1dbfacc25bf1d6b57259b89'),
    'Rattlesnake Tail': ('26413e26f5d75572a17e349d10ab5d1095768e2d6cb825931e86ec9154b920f0', 'Rtle', 58, 0x1370, 0x1410, 'e0f9ca87f86eb21908b14ecd596075d13704c47b682bbc4842ebafaaeb688f3c'),
}


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR for original evidence')
class WildWestFindEvidence(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        raw = (GAME / 'Petz 5.exe').read_bytes()
        assert hashlib.sha256(raw).hexdigest() == '908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab'
        cls.exe = pefile.PE(data=raw)
        cls.exports = {e.ordinal: e.address + 0x400000 for e in cls.exe.DIRECTORY_ENTRY_EXPORT.symbols}

    def module(self, name):
        raw = (GAME / 'Resource/Toyz' / (name + '.toy')).read_bytes()
        if name in ROWS:
            self.assertEqual(hashlib.sha256(raw).hexdigest(), ROWS[name][0])
        pe = pefile.PE(data=raw)
        imports = {i.address: self.exports.get(i.ordinal) for m in pe.DIRECTORY_ENTRY_IMPORT for i in m.imports if i.ordinal}
        return pe, imports

    def asm(self, pe, rva, size):
        return [f'{i.mnemonic} {i.op_str}' for i in MD.disasm(pe.get_data(rva, size), BASE + rva)]

    def slot(self, pe, imports, table, offset):
        target = struct.unpack('<I', pe.get_data(table + offset, 4))[0]
        code = pe.get_data(target - BASE, 6)
        return imports[struct.unpack('<I', code[2:])[0]] if code[:2] == b'\xff\x25' else target

    def test_complete_root_and_host_tables_inherit_toy_not_shell(self):
        for name, (_, _, _, foley, _, _) in ROWS.items():
            with self.subTest(name=name):
                pe, imports = self.module(name)
                own = {0: BASE + 0x11e0, 0x2a8: BASE + foley, 0x2e4: BASE + 0x12b0}
                for offset in range(0, 0x2ec, 4):
                    expected = own.get(offset, struct.unpack('<I', self.exe.get_data(0x1ab954 + offset, 4))[0])
                    self.assertEqual(self.slot(pe, imports, 0x2490, offset), expected, hex(offset))
                for offset in range(0, 0x30, 4):
                    expected = struct.unpack('<I', self.exe.get_data(0x1ab920 + offset, 4))[0]
                    self.assertEqual(self.slot(pe, imports, 0x245c, offset), expected, hex(offset))
                self.assertEqual(imports[0x1000234c], 0x4eb7d0)

    def test_constructor_factory_and_download_prefixes(self):
        for name, (_, prefix, _, _, factory, _) in ROWS.items():
            pe, imports = self.module(name)
            ctor = self.asm(pe, 0x1110, 194)
            self.assertEqual(ctor[-1], 'ret 4')
            for line in ['mov dword ptr [esi], 0x10002490', 'mov dword ptr [esi + 0x3430], 0x1000245c', 'mov dword ptr [esi + 0x364c], 0x1000244c', 'mov dword ptr [ecx + esi + 0x130], 0x1000243c']:
                self.assertIn(line, ctor)
            flag_writes = [line for line in ctor if line.startswith('mov byte ptr [esi +')]
            self.assertEqual(flag_writes, ['mov byte ptr [esi + 0x3667], 1', 'mov byte ptr [esi + 0x365d], 1'])
            code = self.asm(pe, factory, 0x113)
            for line in ['cmp eax, 4', 'push 0x3c74', 'lea eax, [esi + 0x3c68]', 'push 8', 'mov dword ptr [esi], 0x10002790', 'call dword ptr [0x1000237c]']:
                self.assertIn(line, code)
            self.assertEqual(imports[0x1000237c], 0x4635d0)
            names = []
            for index in range(5):
                pointer = struct.unpack('<I', pe.get_data(0x3030 + index * 4, 4))[0]
                names.append(pe.get_data(pointer - BASE, 32).split(b'\0')[0])
            self.assertEqual(names, [f'Sprite_{prefix}_X1'.encode()] + [b'XDownload'] * 4)

    def test_complete_properties_body_values_rng_and_capture_order(self):
        for name, (_, _, kind, _, _, digest) in ROWS.items():
            pe, _ = self.module(name)
            small = name in ['Arrowhead', 'Rattlesnake Tail']
            raw = pe.get_data(0x12b0, 185 if small else 155)
            self.assertEqual(hashlib.sha256(raw).hexdigest(), digest)
            code = self.asm(pe, 0x12b0, len(raw))
            self.assertEqual(code[-1], 'ret 8')
            text = ' '.join(code)
            self.assertIn(f'push {hex(kind)} push 2', text)
            self.assertIn('push 0 push 6', text)
            self.assertIn('push 0xf push 7', text)
            self.assertEqual(code.count('call edi'), 4 if small else 2)
            for i, line in enumerate(code):
                if line == 'call edi':
                    self.assertEqual(code[i - 1], 'mov ebx, dword ptr [esi]')
                    self.assertEqual(code[i + 1], 'sar eax, 2')
            self.assertEqual(code.count('push 0x64'), 0 if small else 2)

    def test_rattle_foley_full_body_and_other_find_passthroughs(self):
        pe, _ = self.module('Rattlesnake Tail')
        raw = pe.get_data(0x1370, 106)
        self.assertEqual(hashlib.sha256(raw).hexdigest(), 'b9b1dc40e74c9906393b1849442d5006908a2ca837bbfc70f3f94fc8d9302b52')
        code = self.asm(pe, 0x1370, len(raw))
        for line in ['sub esp, 0x14', 'call dword ptr [edx + 0x2ac]', 'mov edi, dword ptr [esi]', 'mov ecx, 7', 'call dword ptr [edi + 0x2a4]']:
            self.assertIn(line, code)
        self.assertLess(code.index('call dword ptr [edx + 0x2ac]'), code.index('mov edi, dword ptr [esi]'))
        for name in ['Longhorn Skull', 'Arrowhead', 'Fossil']:
            pe, imports = self.module(name)
            code = self.asm(pe, ROWS[name][3], 0x13)
            self.assertEqual(code, ['mov eax, dword ptr [esp + 8]', 'mov edx, dword ptr [esp + 4]', 'push eax', 'push edx', 'call dword ptr [0x10002370]', 'ret 8'])
            self.assertEqual(imports[0x10002370], 0x4a8ce0)

    def test_destructor_frame_away_film_and_base_cleanup(self):
        for name in ROWS:
            pe, imports = self.module(name)
            code = self.asm(pe, 0x1210, 148)
            self.assertIn('push ecx', code)  # Four-byte automatic actor slot.
            self.assertIn('mov dword ptr [esp + 4], esi', code)
            self.assertIn('call dword ptr [eax]', code)
            self.assertIn('mov dword ptr [esi + 0x3c60], 0', code)
            self.assertLess(code.index('mov dword ptr [esp + 0x10], 0xffffffff'), code.index('call dword ptr [0x1000235c]'))
            self.assertEqual(imports[0x1000235c], 0x4a6bf0)
            self.assertEqual(code[-1], 'ret ')

    def test_held_finds_use_exact_stacked_drawing_and_alpo_frame_body(self):
        for name in ROWS:
            pe,imports=self.module(name)
            self.assertEqual(self.slot(pe,imports,0x2490,0x70),0x48d230)
            self.assertEqual(self.slot(pe,imports,0x2490,0x74),0x4ac7e0)
            self.assertEqual(self.slot(pe,imports,0x2490,0x10),0x4b2670)
            self.assertEqual(self.slot(pe,imports,0x2490,0x224),0x4a88b0)
            for slot,body in [(0x10c,0x47f510),(0x28,0x420c10),(0x3c,0x4a8180),(0x40,0x4a82b0),(0x44,0x420840),(0x48,0x4207b0)]:
                self.assertEqual(self.slot(pe,imports,0x2490,slot),body)
        code=[(i.address,i.mnemonic,i.op_str) for i in MD.disasm(self.exe.get_data(0x8d230,28),0x48d230)]
        self.assertIn((0x48d245,'call','dword ptr [edx + 0x74]'),code)
        self.assertEqual(code[-1][1:],('ret','8'))

    def test_tortoise_and_tumbleweed_have_distinct_custom_updates(self):
        for name, digest, root, own, update in [
            ('Desert Tortoise', 'f591b4f364b479cc772f50944e544df02862b57f5088dfd40c266ac27b9688de', 0x3500, {0:0x1280,0x198:0x1e70,0x19c:0x1e50,0x264:0x1270,0x2e0:0x1510,0x2e4:0x1460}, 0x1b10),
            ('Tumbleweedz', '684625eb16019b5a2a588a9c74b188099ce2b3ae296d81f2e431fcd3ce913066', 0x34d0, {0:0x11f0,0x2a8:0x1840,0x2e0:0x13a0,0x2e4:0x12c0}, 0x1650),
        ]:
            pe, imports = self.module(name)
            self.assertEqual(hashlib.sha256((GAME/'Resource/Toyz'/(name+'.toy')).read_bytes()).hexdigest(), digest)
            for offset in range(0, 0x2ec, 4):
                expected = BASE + own[offset] if offset in own else struct.unpack('<I', self.exe.get_data(0x1ab954 + offset, 4))[0]
                self.assertEqual(self.slot(pe, imports, root, offset), expected, (name, hex(offset)))
            self.assertEqual(self.slot(pe, imports, root-0x34, 8), BASE + update)


if __name__ == '__main__':
    unittest.main()
