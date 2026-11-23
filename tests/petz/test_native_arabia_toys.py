"""Byte evidence for Arabia's recovered themed toys (Arabia.env InitTempAlpo 10001aa0).

Blue Tasselled Pillow.toy uses the Blue Pillow's Sprite_Pill tables, except its
root +200 (100013e0) forwards straight to ToySprite::RemInHostExtraCode 4ebe10,
its banner file sits in the Pill_R2 folder and adjective 6 is 2.
Snake Basket.toy is a ToySprite with a module-only CSnakeBasket interface at
+3c68 and its own InitToy (+2e4), SetUsed (+274) and Host RunUpdate (+8)."""
import hashlib, os, struct, unittest
import pefile
from capstone import Cs, CS_ARCH_X86, CS_MODE_32

GAME = os.environ.get('PETZ_GAME_DIR', '')
BASE = 0x10000000
MD = Cs(CS_ARCH_X86, CS_MODE_32)


def module(name):
    return pefile.PE(os.path.join(GAME, 'Resource', 'Toyz', name + '.toy'))


def asm(pe, rva, length):
    return [f'{i.mnemonic} {i.op_str}' for i in MD.disasm(pe.get_data(rva, length), BASE + rva)]


def imports(pe):
    exe = pefile.PE(os.path.join(GAME, 'Petz 5.exe'), fast_load=False)
    exports = {e.ordinal: e.address + 0x400000 for e in exe.DIRECTORY_ENTRY_EXPORT.symbols}
    return {i.address: exports.get(i.ordinal) for m in pe.DIRECTORY_ENTRY_IMPORT for i in m.imports if i.ordinal}


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR for original evidence')
class ArabiaToyEvidence(unittest.TestCase):
    def test_tasselled_pillow(self):
        pe = module('Blue Tasselled Pillow')
        self.assertEqual(hashlib.sha256(pe.__data__).hexdigest(), '3924ef822ef623498458eaaedef052b286cb47bd36d2891cf85c723cbe7dc313')
        word = lambda rva: struct.unpack('<I', pe.get_data(rva, 4))[0]
        text = asm(pe, 0x1430, 0xd0)
        for line in ['push 0x3c74', 'mov dword ptr [esi + 0x130], 0x100027f0', 'mov dword ptr [esi + 0x3434], 0x100027e8',
                     'mov dword ptr [esi], 0x100024fc', 'mov dword ptr [esi + 0x3430], 0x100024c8', 'mov dword ptr [esi + 0x364c], 0x100024b8']:
            self.assertIn(line, text)
        self.assertEqual(imports(pe)[0x10002398], 0x4a0260)  # Sprite_Pill::Sprite_Pill
        self.assertEqual(word(0x24fc + 0x200), BASE + 0x13e0)
        self.assertIn('call dword ptr [0x1000206c]', asm(pe, 0x13e0, 0x18))
        self.assertEqual(imports(pe)[0x1000206c], 0x4ebe10)  # ToySprite::RemInHostExtraCode
        self.assertEqual(pe.get_data(0x40c0, 48).split(b'\0')[0], b'\\Art\\Sprites\\Toyz\\Pill_R2\\BEvent_Pill_S1.txt')
        self.assertEqual(pe.get_data(word(0x4030) - BASE, 16).split(b'\0')[0], b'Sprite_Pill_S1')
        init = asm(pe, 0x12d0, 0x110)
        self.assertIn('push 2', init)
        self.assertNotIn('push 5', init)

    def test_snake_basket(self):
        pe = module('Snake Basket')
        word = lambda rva: struct.unpack('<I', pe.get_data(rva, 4))[0]
        imp = imports(pe)
        ctor = asm(pe, 0x1110, 0x100)
        for line in ['mov dword ptr [esi + 0x130], 0x100027ac', 'mov dword ptr [esi + 0x3434], 0x100027a4', 'mov dword ptr [esi + 0x3c68], 0x1000279c',
                     'mov dword ptr [esi + 0x3c6c], 0xffffffff', 'mov dword ptr [esi], 0x100024ac', 'mov dword ptr [esi + 0x3430], 0x10002478',
                     'mov dword ptr [esi + 0x364c], 0x10002468', 'mov dword ptr [esi + 0x3c68], 0x1000245c', 'mov dword ptr [ecx + esi + 0x130], 0x1000244c',
                     'mov dword ptr [esi + 0x366c], 5']:
            self.assertIn(line, ctor)
        self.assertEqual(imp[0x1000234c], 0x4eb7d0)  # ToySprite::ToySprite
        self.assertIn('push 0x3c7c', asm(pe, 0x1500, 0x40))
        self.assertEqual(struct.unpack('<2i', pe.get_data(0x27ac, 8)), (-0x130, 0x3b40))
        # Root +274 SetUsed, +2e4 InitToy; Host +8 RunUpdate.
        self.assertEqual(word(0x24ac + 0x274), BASE + 0x1490)
        self.assertEqual(word(0x24ac + 0x2e4), BASE + 0x1300)
        self.assertEqual(word(0x2478 + 8), BASE + 0x13e0)
        used = asm(pe, 0x1490, 0x33)
        self.assertIn('and eax, 0x80000001', used)
        self.assertEqual([pe.get_data(a, 8).split(b'\0')[0] for a in (0x41c8, 0x41c0)], [b'RustleA', b'RustleB'])
        props = ' '.join(asm(pe, 0x1300, 0x7b))
        for value in ('push 9', 'push 6', 'push 0xc', 'push 7', 'push 0x64', 'push 8', 'mov ecx, 0xb', 'add edx, 0x32', 'mov ecx, 5', 'push 0xa'):
            self.assertIn(value, props)
        update = asm(pe, 0x13e0, 0xa2)
        for line in ['mov byte ptr [esi + 0x237], 0', 'mov byte ptr [esi + 0x237], 1', 'push 9', 'mov dword ptr [esi + 0x83c], 0xffffffff']:
            self.assertIn(line, update)
        self.assertEqual(pe.get_data(0x41b8, 8).split(b'\0')[0], b'PopOut')
        self.assertEqual(imp[0x10002370], 0x4cefd0)  # PushEventToAllPetz
        # CSnakeBasket +4 (10001380) arms the countdown; nothing references it but its tables.
        code = b''.join(s.get_data() for s in pe.sections if s.Name.startswith(b'.text'))
        self.assertEqual(code.count(struct.pack('<I', BASE + 0x1380)), 0)
        self.assertEqual(word(0x245c + 4), BASE + 0x1380)


if __name__ == '__main__':
    unittest.main()
