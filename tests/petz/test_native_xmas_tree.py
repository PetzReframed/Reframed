"""Original Xmas Tree ownership, decoration ABI and persistence contracts."""
import hashlib
import os
from pathlib import Path
import struct
import unittest

import pefile
from capstone import Cs, CS_ARCH_X86, CS_MODE_32


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR for original evidence')
class XmasTreeSource(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        game = Path(os.environ['PETZ_GAME_DIR'])
        raw = (game / 'Resource/Toyz/Xmas Tree.toy').read_bytes()
        assert hashlib.sha256(raw).hexdigest() == '778fe3fc7c5eb6200ee9d965906d5a945f09dc501a51bb04a018c5d6df7f1151'
        cls.pe = pefile.PE(data=raw)
        cls.exe = pefile.PE(str(game / 'Petz 5.exe'))
        assert hashlib.sha256(cls.exe.__data__).hexdigest() == '908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab'
        exports = {e.ordinal: e.address + 0x400000 for e in cls.exe.DIRECTORY_ENTRY_EXPORT.symbols}
        cls.imports = {i.address: exports.get(i.ordinal) for m in cls.pe.DIRECTORY_ENTRY_IMPORT for i in m.imports}
        cls.md = Cs(CS_ARCH_X86, CS_MODE_32)

    def asm(self, rva, size):
        return [f'{i.mnemonic} {i.op_str}' for i in self.md.disasm(self.pe.get_data(rva, size), 0x10000000 + rva)]

    def test_full_original_code_and_native_table_slots(self):
        # Includes every helper and EH thunk, not only the publicly named methods.
        self.assertEqual(hashlib.sha256(self.pe.get_data(0x1000, 12146)).hexdigest(),
                         '28ff5eed68fcfea17b359a612d89f59b478be7cafdf1ae05c1e4fd8204d84014')
        own = {0: 0x1220, 0x198: 0x2620, 0x19c: 0x27b0, 0x1a4: 0x23e0,
               0x1ac: 0x28f0, 0x1cc: 0x2ce0, 0x2a8: 0x2d70, 0x2e4: 0x18a0,
               0x2ec: 0x15a0, 0x2f0: 0x1970, 0x2f4: 0x2310, 0x2f8: 0x2040,
               0x2fc: 0x1e20, 0x300: 0x1f50, 0x304: 0x1c10}
        for offset, target in own.items():
            self.assertEqual(struct.unpack('<I', self.pe.get_data(0x4560 + offset, 4))[0], 0x10000000 + target)
        self.assertEqual(struct.unpack('<2i', self.pe.get_data(0x4870, 8)), (-0x130, 0x3d78 - 0x130))
        self.assertIn('push 0x3d84', self.asm(0x2e30, 158))

    def test_constructor_and_destructor_unwind_own_vector_before_toy_base(self):
        ctor = self.asm(0x1110, 272)
        for instruction in ['mov dword ptr [esi + 0x3c68], ebx', 'mov dword ptr [esi + 0x3c6c], ebx',
                            'mov dword ptr [esi + 0x3c70], ebx', 'mov byte ptr [esi + 0x366a], 1']:
            self.assertIn(instruction, ctor)
        self.assertEqual(struct.unpack('<4I', self.pe.get_data(0x4ae0, 16)),
                         (0xffffffff, 0x10003e80, 0, 0x10003e9e))
        self.assertEqual(struct.unpack('<8I', self.pe.get_data(0x4b10, 32)),
                         (0xffffffff, 0x10003ec0, 0, 0x10003ecc, 1, 0x10003edd, 0xffffffff, 0x10003ee8))
        self.assertIn('sub esp, 0x520', self.asm(0x1250, 810))
        self.assertEqual(self.imports[0x10004340], 0x492df0)
        self.assertEqual(self.imports[0x1000435c], 0x4a6bf0)

    def test_inherited_routing_and_current_area_are_actual_original_addresses(self):
        def target(table, slot):
            pointer = struct.unpack('<I', self.pe.get_data(table + slot, 4))[0]
            thunk = self.pe.get_data(pointer - 0x10000000, 6)
            self.assertEqual(thunk[:2], b'\xff\x25')
            return self.imports[struct.unpack('<I', thunk[2:])[0]]
        for slot, address in {0x3c:0x4a8180,0x40:0x4a82b0,0x70:0x48d230,
                              0x74:0x4ac7e0,0x1a0:0x4a7780,0x1bc:0x4a7bb0,
                              0x1fc:0x4ebdb0,0x200:0x4ebe10,0x2e0:0x4eb900}.items():
            self.assertEqual(target(0x4560,slot),address)
        for slot, address in {0:0x4a7070,4:0x4a7500,8:0x58bd00,0xc:0x4c15d0,
                              0x10:0x4c18d0,0x14:0x4c1c60,0x28:0x4a7e00,0x2c:0x4a7e00}.items():
            self.assertEqual(target(0x452c,slot),address)
        self.assertEqual(self.imports[0x10004398],0x66a810)
        self.assertIn('mov edi, dword ptr [eax + 0x10]',self.asm(0x2620,400))
        self.assertIn('mov edi, dword ptr [eax + 0x10]',self.asm(0x27b0,320))
        u=lambda rva:struct.unpack('<I',self.pe.get_data(rva,4))[0]
        col=u(0x452c-4)-0x10000000
        self.assertEqual(u(col+4),0x3430)
        hierarchy=u(col+16)-0x10000000
        array=u(hierarchy+12)-0x10000000
        names=[]
        for i in range(u(hierarchy+8)):
            descriptor=u(array+4*i)-0x10000000
            name=u(descriptor)-0x10000000
            names.append(self.pe.get_data(name+8,100).split(b'\0')[0])
        self.assertIn(b'.?AVHost@@',names)
        self.assertIn(b'.?AVAlpoSprite@@',names)
        self.assertNotIn(b'.?AVArea@@',names)

    def test_ordinary_retirement_skips_decoration_writes_but_retires_children(self):
        # Both the shutdown flag and a positive decoration count gate all five
        # option writes; Cabinet retirement follows the ordinary child path.
        self.assertEqual(self.asm(0x13d1, 0x15), [
            'call ebp', 'cmp byte ptr [eax + 0x2d], bl',
            'je 0x10001485', 'cmp dword ptr [esp + 0x14], ebx',
            'jle 0x10001485',
        ])
        writer = self.asm(0x13e6, 0x9f)
        self.assertEqual(writer.count('call edi'), 5)
        self.assertEqual(self.imports[0x10004370], 0x477ab0)
        ordinary = self.asm(0x1485, 0x2a)
        self.assertEqual(ordinary[:3], [
            'call ebp', 'cmp byte ptr [eax + 0x2d], bl', 'jne 0x100014bd',
        ])
        self.assertEqual(ordinary[-3:], [
            'mov eax, dword ptr [ecx]', 'push 1', 'call dword ptr [eax + 0x6c]',
        ])

    def test_serialized_state_is_257_bytes_and_rows_are_24_bytes(self):
        save = self.asm(0x1250, 810)
        load = self.asm(0x15a0, 763)
        self.assertIn('push 0x101', save)
        self.assertIn('lea edx, [esi + 0x3c75]', save)
        self.assertIn('lea ecx, [eax + eax*2]', save)
        self.assertIn('shl ecx, 3', save)
        self.assertIn('sub esp, 0x538', load)
        self.assertIn('mov dword ptr [esp + 0x18], 0xffffffff', load)
        for address, text in [(0x4468, b"Tree %d's OrnamentListSizeKey"), (0x4488, b"Tree %d's TreeInfoKey"),
                              (0x44a0, b"Tree %d's OrnamentInfoKey"), (0x44bc, b'Tree IDCurrent Key'),
                              (0x44d0, b'Tree IDTotal Key')]:
            self.assertEqual(self.pe.get_data(address, 256).split(b'\0')[0], text)

    def test_restore_requires_both_real_secondary_decoration_factories(self):
        code = self.asm(0x1c10, 518)
        self.assertEqual(code.count('call dword ptr [0x100043ac]'), 2)
        self.assertEqual(self.imports[0x100043ac], 0x463600)
        self.assertIn('call dword ptr [edx + 0x2f4]', code)
        self.assertIn('call dword ptr [eax + 0x2b8]', code)
        self.assertIn('mov byte ptr [ebp + 0x3c6c], bl', code)
        for address, name in [(0x657c, 'Xmas Ornament Box'), (0x65a4, 'Xmas Light Box')]:
            self.assertEqual(self.pe.get_data(address, 256).split(b'\0')[0],
                             ('\\Resource\\Toyz\\' + name + '.toy').encode())

    def test_capture_order_and_non_modulo_trait_are_original(self):
        properties = self.asm(0x18a0, 204)
        self.assertEqual(properties.count('mov ebx, dword ptr [esi]'), 4)
        self.assertEqual(properties.count('call edi'), 4)
        self.assertIn('sub eax, 3', properties)
        self.assertIn('and eax, 5', properties)
        self.assertIn('call dword ptr [edx + 0x2ec]', properties)
        sound = self.asm(0x2d70, 129)
        self.assertLess(sound.index('call dword ptr [0x10004034]'), sound.index('mov ebx, dword ptr [esi]'))
        self.assertLess(sound.index('mov ebx, dword ptr [esi]'), sound.index('call dword ptr [0x100043b8]'))
        self.assertEqual(sound.count('call dword ptr [0x100043bc]'), 2)

    def test_move_tail_and_remove_loop_preserve_original_live_row_reads(self):
        move = self.asm(0x1e20, 294)
        self.assertEqual(move[-1], 'jmp 0x10001e8a')  # Found-actor tail follows the first RET.
        self.assertEqual(move.count('mov eax, dword ptr [edi + 0x3c68]'), 6)
        remove = self.asm(0x1f50, 234)
        self.assertIn('mov dword ptr [edi + eax + 0xc], 0', remove)
        self.assertIn('dec edx', remove)
        self.assertIn('inc ebx', remove)  # No special recheck after shifting a removed row.
        put_away = self.asm(0x2ce0, 136)
        self.assertIn('mov byte ptr [esi + 0x3c75], 1', put_away)
        self.assertIn('mov byte ptr [esi + 0x3c74], 1', put_away)
        self.assertEqual(self.pe.get_data(0x65d0, 5), b'null\0')


if __name__ == '__main__':
    unittest.main()
