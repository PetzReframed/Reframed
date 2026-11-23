"""Byte evidence for the EXE Sprite_Bask and Nest Bed.toy, Arabia's themed basket.

Nest Bed GetSprite (10001440) allocates 0x3c84 bytes and runs the EXE
Sprite_Bask constructor (4931e0) before installing its own tables; the module
overrides +0, +40, +2a8, +2e0 and +2e4 only."""
import hashlib, os, struct, unittest
import pefile
from capstone import Cs, CS_ARCH_X86, CS_MODE_32

GAME = os.environ.get('PETZ_GAME_DIR')
if not GAME:  # the module reads the original program as it is imported
    raise unittest.SkipTest('Set PETZ_GAME_DIR for original evidence')
BASE = 0x10000000
MD = Cs(CS_ARCH_X86, CS_MODE_32)
EXE = pefile.PE(os.path.join(GAME, 'Petz 5.exe'))
EXPORTS = {e.ordinal: e.address + 0x400000 for e in EXE.DIRECTORY_ENTRY_EXPORT.symbols}
NEST = pefile.PE(os.path.join(GAME, 'Resource', 'Toyz', 'Nest Bed.toy'))
IMPORTS = {i.address: EXPORTS.get(i.ordinal) for m in NEST.DIRECTORY_ENTRY_IMPORT for i in m.imports if i.ordinal}


def exe_word(address):
    return struct.unpack('<I', EXE.get_data(address - 0x400000, 4))[0]


def exe_asm(address, length):
    return [f'{i.mnemonic} {i.op_str}' for i in MD.disasm(EXE.get_data(address - 0x400000, length), address)]


def asm(rva, length):
    return [f'{i.mnemonic} {i.op_str}' for i in MD.disasm(NEST.get_data(rva, length), BASE + rva)]


def slot(table, offset):
    target = struct.unpack('<I', NEST.get_data(table + offset, 4))[0]
    code = NEST.get_data(target - BASE, 6)
    return IMPORTS[struct.unpack('<I', code[2:])[0]] if code[:2] == b'\xff\x25' else target


class SpriteBaskEvidence(unittest.TestCase):
    def test_nest_bed_construction(self):
        self.assertEqual(hashlib.sha256(NEST.__data__).hexdigest(), '9379a5cd016294efdd16cf2ecf2893bb0196c3c980f500bd493c1a53a3fa4261')
        text = asm(0x1467, 0x82)
        for line in ['push 0x3c84', 'mov dword ptr [esi + 0x130], 0x100027f8', 'mov dword ptr [esi + 0x3434], 0x100027f0', 'mov dword ptr [esi], 0x100024fc',
                     'mov dword ptr [esi + 0x3430], 0x100024c8', 'mov dword ptr [esi + 0x364c], 0x100024b8', 'mov dword ptr [ecx + esi + 0x130], 0x100024a8']:
            self.assertIn(line, text)
        self.assertEqual(IMPORTS[0x10002394], 0x4931e0)
        self.assertEqual(struct.unpack('<2i', NEST.get_data(0x27f8, 8)), (-0x130, 0x3b48))  # head at +3c78
        ctor = exe_asm(0x4931e0, 0xca)
        for line in ['call 0x4eb7d0', 'mov dword ptr [esi], 0x5abcd0', 'mov dword ptr [esi + 0x3430], 0x5abc9c', 'mov byte ptr [esi + 0x365d], 1',
                     'mov dword ptr [esi + 0x3c68], edi', 'mov dword ptr [esi + 0x3c6c], edi', 'mov dword ptr [esi + 0x3c70], edi', 'mov dword ptr [esi + 0x3c74], edi']:
            self.assertIn(line, ctor)

    def test_module_and_class_slots(self):
        own = {0x40: BASE + 0x1560, 0x2a8: BASE + 0x1360, 0x2e0: BASE + 0x1110, 0x2e4: BASE + 0x12e0}
        for offset in range(4, 0x2f4, 4):
            expected = own.get(offset, exe_word(0x5abcd0 + offset))
            self.assertEqual(slot(0x24fc, offset), expected, hex(offset))
        self.assertEqual(slot(0x24fc, 0), BASE + 0x1600)
        bask = {0x74: 0x493ac0, 0x1a4: 0x493450, 0x1a8: 0x4cfdb0, 0x1ac: 0x493730, 0x1cc: 0x493560, 0x200: 0x4a07b0, 0x240: 0x4cfdb0,
                0x244: 0x4cfdb0, 0x248: 0x4932c0, 0x24c: 0x4932f0, 0x2e8: 0x4933e0, 0x2ec: 0x4932b0, 0x2f0: 0x4939c0}
        for offset, body in bask.items():
            self.assertEqual(exe_word(0x5abcd0 + offset), body, hex(offset))
        host = {8: 0x493400, 0x14: 0x493530, 0x28: 0x4936d0, 0x2c: 0x493700}
        for offset, body in host.items():
            self.assertEqual(exe_word(0x5abc9c + offset), body)
            self.assertEqual(slot(0x24c8, offset), body)
        # Every class reached as a child keeps GetBaskable 4205a0 (+365c), SetDrawRect and SetGrabRect.
        for table in (0x5ab954, 0x5b7e28, 0x5abcd0):
            self.assertEqual([exe_word(table + s) for s in (0x140, 0x2c, 0x22c)], [0x4205a0, 0x4a8040, 0x4209a0])
        self.assertEqual(EXE.get_data(0x4205a0 - 0x400000, 7), bytes.fromhex('8a815c360000c3'))

    def test_nest_bed_bodies(self):
        props = ' '.join(asm(0x12e0, 0x7d))
        for pair in ('push 2 push 2', 'push 9 push 6', 'push 0xc push 7', 'push 0x64 push 8', 'push 0x28 push 9', 'push 0x1e push 0xa', 'push 0x14 push 0x13', 'push 0x14 push 0x1a'):
            self.assertIn(pair, props)
        centre = asm(0x1560, 0x7e)
        for line in ['mov ebx, dword ptr [ecx + 0x140]', 'sar esi, 1', 'call dword ptr [eax + 0x4c]', 'ret 0xc']:
            self.assertIn(line, centre)
        foley = asm(0x1360, 0xa3)
        for line in ['call dword ptr [edx + 0x2ac]', 'mov ecx, 3', 'and eax, 0x80000001', 'add eax, 3', 'call dword ptr [edi + 0x2a4]']:
            self.assertIn(line, foley)
        self.assertEqual(IMPORTS[0x10002064], 0x4a8ce0)  # AlpoSprite::PlayFoleySound
        resources = asm(0x1110, 0x1ac)
        self.assertIn('mov dword ptr [edi], 0x10002490', resources)
        self.assertIn('mov dword ptr [edi + 8], 0x1000246c', resources)
        self.assertEqual([NEST.get_data(a, 24).split(b'\0')[0] for a in (0x411c, 0x40fc, 0x40e8, 0x40d4, 0x40c0)],
                         [b'Bask_N1', b'%s%s\\%s.spr', b'%s%s\\%s_Away.spr', b'%s%s\\Sounds_%s.txt', b'%s%s\\BEvent_%s.txt'])
        # The White Pillow uses the same module filmstrip tables.
        pillow = pefile.PE(os.path.join(GAME, 'Resource', 'Toyz', 'White Pillow.toy'))
        self.assertIn('mov dword ptr [edi], 0x10002490', [f'{i.mnemonic} {i.op_str}' for i in MD.disasm(pillow.get_data(0x1110, 0x200), BASE + 0x1110)])

    def test_basket_child_region_forwarding_requires_complete_34_byte_region(self):
        fix=exe_asm(0x493730,0x290)
        self.assertIn('add ecx, 0x160',fix)
        self.assertIn('call dword ptr [edx + 0x44]',fix)
        forward=exe_asm(0x420840,0x150)
        self.assertIn('mov ecx, dword ptr [esi + 0x2c]',forward)
        self.assertIn('mov eax, dword ptr [esi + 0x30]',forward)

    def test_exe_bodies(self):
        self.assertIn('add ecx, 0x32', exe_asm(0x4932c0, 0x2c))
        self.assertIn('add ecx, 0x23', exe_asm(0x4932f0, 0x2c))
        self.assertEqual(exe_asm(0x4932b0, 6), ['mov eax, 2', 'ret '])
        self.assertEqual(exe_asm(0x4933e0, 0x12)[:3], ['push 0', 'push 0', 'push 3'])
        drop = exe_asm(0x493450, 0xdc)
        for line in ['call dword ptr [edx + 0x140]', 'call dword ptr [eax + 0x1a8]', 'mov eax, 2', 'mov eax, 1', 'push 0x643c98']:
            self.assertIn(line, drop)
        fix = exe_asm(0x493730, 0x290)
        for line in ['call dword ptr [edx + 0x238]', 'call dword ptr [eax + 0x23c]', 'add eax, 0x37', 'add eax, 0x28', 'call dword ptr [eax + 0x2f0]',
                     'call dword ptr [ebp + 0x48]', 'call dword ptr [edx + 0x44]', 'mov dword ptr [esi + 0x3bbc], eax', 'call 0x439320']:
            self.assertIn(line, fix)
        rects = exe_asm(0x4939c0, 0xfd)
        for line in ['lea ebp, [eax + 0x14]', 'lea ebp, [eax - 0x14]', 'lea eax, [ecx - 0x14]', 'lea eax, [ecx + 0xa]', 'call dword ptr [edx + 0x2c]', 'call dword ptr [edx + 0x22c]']:
            self.assertIn(line, rects)
        update = exe_asm(0x493400, 0x4e)
        self.assertIn('mov eax, dword ptr [esi + 0x808]', update)
        self.assertIn('push 0x64524c', update)
        self.assertEqual(EXE.get_data(0x64524c - 0x400000, 9), b'GrabbedA\0')
        self.assertEqual(EXE.get_data(0x645258 - 0x400000, 9), b'TakeOutA\0')
        draw = exe_asm(0x493ac0, 0x1cf)
        for line in ['call 0x4ac7e0', 'call 0x4c0c90', 'call dword ptr [eax + 0x70]', 'push 0x645258', 'call 0x4354d0', 'call 0x435b30', 'push 0xfd', 'call 0x435540']:
            self.assertIn(line, draw)
        extra = exe_asm(0x4936d0, 0x23)
        self.assertIn('mov edx, dword ptr [eax + 0x138]', extra)
        self.assertIn('add esi, edx', extra)
        self.assertIn('sub esi, edx', exe_asm(0x493700, 0x23))
        inside = exe_asm(0x493530, 0x2f)
        self.assertIn('call dword ptr [eax + 0x2f0]', inside)
        self.assertIn('call 0x4c1c60', inside)


if __name__ == '__main__':
    unittest.main()
