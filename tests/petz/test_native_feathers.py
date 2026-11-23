"""Original EXE Sprite_Fthr and Purple/Red/Blue Feather module evidence.

All reads are data-only. Tests pin constructor writes, complete behavior bodies,
module/Host slots and property draw order used by the browser implementation.
"""
import hashlib, os
import struct
import unittest
from pathlib import Path
import pefile
from capstone import Cs, CS_ARCH_X86, CS_MODE_32
from server.petz.import_assets import load_project_assets
from server.petz.native_toy_inventory import INVENTORY


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR for original evidence')
class FeatherEvidence(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.assets = load_project_assets()
        cls.exe = pefile.PE(str(Path(os.environ['PETZ_GAME_DIR']) / 'Petz 5.exe'))
        cls.exports = {e.ordinal: e.address + 0x400000 for e in cls.exe.DIRECTORY_ENTRY_EXPORT.symbols}
        cls.md = Cs(CS_ARCH_X86, CS_MODE_32)

    def asm(self, pe, va, size, base=0x400000):
        return [f'{i.mnemonic} {i.op_str}' for i in self.md.disasm(pe.get_data(va-base, size), va)]

    def test_class_constructor_and_behavior(self):
        for va, size, digest in [(0x49b4b0, 0xd6, 'e7588677da81c17a8aee8f20f0d8999e706b82b79451cc746c79702c4ef49df1'),
                                 (0x49b680, 0x109, '910286b011446e39162dd352ebcafad84221e07a51b286ddfc2454dfc7353fe6'),
                                 (0x49b790, 0x35, 'f8a065f14d1317e5a774b1f17d6ef56145e105ecc4c5128bea9b5972123a4a64')]:
            self.assertEqual(hashlib.sha256(self.exe.get_data(va-0x400000,size)).hexdigest(),digest)
        ctor = self.asm(self.exe, 0x49b4b0, 0xd6)
        for line in ['call 0x4eb7d0', 'lea eax, [esi + 0x3c68]', 'mov dword ptr [esi], 0x5afcc8',
                     'mov dword ptr [esi + 0x3430], 0x5afc94', 'mov dword ptr [esi + 0x364c], 0x5afc84',
                     'mov dword ptr [ecx + esi + 0x130], 0x5afc74']:
            self.assertIn(line, ctor)
        for offset in [0x3669, 0x365d, 0x365c, 0x365e, 0x3660, 0x366a, 0x3667]:
            self.assertIn(f'mov byte ptr [esi + {offset:#x}], bl', ctor)
        self.assertFalse(any('0x366c' in line for line in ctor))
        used = self.asm(self.exe, 0x49b790, 0x35)
        self.assertEqual(used, ['push esi', 'mov esi, ecx', 'push 0x14', 'mov eax, dword ptr [esi]',
            'call dword ptr [eax + 0x2b8]', 'test al, al', 'je 0x49b7c1', 'mov ecx, dword ptr [esi + 0x3c24]',
            'push 0x645fb4', 'call 0x4351a0', 'mov ecx, dword ptr [esi + 0x3c24]', 'push 0x6453f4',
            'call 0x4351a0', 'pop esi', 'ret 4'])
        update = self.asm(self.exe, 0x49b680, 0x109)
        for line in ['call 0x4a7670', 'mov edi, dword ptr [ebp + 0x7f4]', 'add edi, 0x10',
                     'mov esi, 0x645fb4', 'setne al', 'mov byte ptr [ebp + 0x237], al',
                     'mov esi, 0x6453f4', 'sar eax, 2', 'mov ecx, 0x3e8', 'cmp edx, 2', 'jge 0x49b76c',
                     'push 0x645fb4', 'push 0x6453f4', 'call dword ptr [edx + 0x1f8]']:
            self.assertIn(line, update)
        self.assertEqual(self.exe.get_data(0x245fb4, 6), b'Blown\0')
        self.assertEqual(self.exe.get_data(0x2453f4, 9), b'RestingA\0')

    def test_all_module_tables_properties_and_resource_identity(self):
        for color, adjective in [('Purple', 1), ('Red', 2), ('Blue', 5)]:
            container = f'Toyz/{color} Feather.toy'
            source = self.assets.pe(self.assets.resource_root / container)
            pin = next(row for row in INVENTORY if row['container'] == container)
            self.assertEqual(hashlib.sha256(source.data).hexdigest(), pin['sha256'])
            # Case Host 4e2560 requires bit 2, absent from all original feathers.
            self.assertEqual(struct.unpack('<I',source.get('10','1003')[0x48:0x4c])[0],1)
            pe = pefile.PE(data=source.data)
            imports = {i.address: self.exports.get(i.ordinal) for m in pe.DIRECTORY_ENTRY_IMPORT for i in m.imports if i.ordinal}
            def word(rva): return struct.unpack('<I', pe.get_data(rva, 4))[0]
            def resolve(rva):
                address = word(rva)
                body = pe.get_data(address-0x10000000, 6)
                return imports[struct.unpack('<I', body[2:])[0]] if body[:2] == b'\xff\x25' else address
            for slot, target in {0:0x10001320, 4:0x4a6e30, 0x19c:0x4ebb50, 0x274:0x49b790,
                                  0x2a8:0x4a8ce0, 0x2b8:0x420b90, 0x2e0:0x4eb900, 0x2e4:0x10001110}.items():
                self.assertEqual(resolve(0x248c+slot), target, (color, hex(slot)))
            # Every other root slot is the imported EXE class body, including pet-held
            # attachment/drawing and Options Cleanup; no unexamined module overrides.
            for slot in range(4, 0x2ec, 4):
                if slot == 0x2e4:
                    continue
                target = struct.unpack('<I', self.exe.get_data(0x5afcc8-0x400000+slot,4))[0]
                self.assertEqual(resolve(0x248c+slot),target,(color,hex(slot)))
            self.assertEqual(resolve(0x2458+8), 0x49b680)
            self.assertEqual(struct.unpack('<2i', pe.get_data(0x2780,8)), (-0x130,0x3b38))
            self.assertEqual(struct.unpack('<2i', pe.get_data(0x2778,8)), (-4,0x834))
            ctor = self.asm(pe,0x100011e0,0x104,0x10000000)
            for line in ['push 0x3c74','lea eax, [esi + 0x3c68]','mov dword ptr [esi], 0x1000248c',
                         'mov dword ptr [esi + 0x3430], 0x10002458','mov dword ptr [esi + 0x364c], 0x10002448',
                         'mov dword ptr [ecx + esi + 0x130], 0x10002438']:
                self.assertIn(line,ctor)
            init = self.asm(pe,0x10001110,0x9c,0x10000000)
            self.assertEqual([l for l in init if l.startswith('push ') and l not in ('push esi','push ebx','push edi','push edx')],
                             ['push 0x4b','push 2',f'push {adjective}','push 6','push 0xa','push 7','push 8','push 9','push 0xa'])
            self.assertEqual([l for l in init if l.startswith('add edx,')],['add edx, 0xa','add edx, 0x1e','add edx, 0x5a'])
            self.assertEqual(init.count('sar eax, 2'),3)
            self.assertEqual(init.count('mov ecx, 0xb'),2)
            self.assertIn('mov ecx, 5',init)


if __name__ == '__main__':
    unittest.main()

