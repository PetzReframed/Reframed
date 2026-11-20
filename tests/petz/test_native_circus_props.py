"""Original Circus LocalCircusProp complete bodies, imports and ownership."""
import hashlib
import os
from pathlib import Path
import struct
import unittest

import pefile
from capstone import Cs, CS_ARCH_X86, CS_MODE_32

BASE = 0x10000000
GAME = Path(os.environ.get('PETZ_GAME_DIR', r'D:\Others\Petz 5'))
BODIES = {
    0x2170: (213, '769cfa54926fbe1cc7ea2b275aa37efdff441116f0653b48e3c07eb614b3b947'),
    0x2250: (5, '0f0d08009759d20417f735a3838cc26c59c4dcc4b8edf12c9e0275abeb03b6e3'),
    0x2260: (43, 'b7834bdf47dce12fa4678adf8b7d101c4ba90c2274a1019c4cea4cb89e8bcf74'),
    0x2290: (6, 'fb471f51186a018a74a79c18db9d72c22a3e39e7af4d9320ba209a99a407b92e'),
    0x22a0: (29, '831476c2097cf4e99ed69400f2248c7de9176608b9e0969fcdf65506aa06637d'),
    0x22c0: (277, 'b995f7a51d845997f8ca8f90e9819c3589ea76b19a2eff731ca9c4b38be09180'),
    0x23e0: (32, '66a30f5534a19bb4af8c12765a1b430bfc72a410ff9802b4a846e5f2612d74bc'),
    0x57c0: (30, 'd978d90300be045bca9adb9953ab26545e6e2d772269f126b6e09a4927257f51'),
    0x57f0: (11, 'def3f59a80c62c8ebe639e7bbf37ee9d09ec9ead6a52af9a076ce15c56abf819'),
    0x2990: (241, '5046d9598fd8463667901406a7340040691b5ec45ba92d97d3e156e7e8bc8371'),
    0x2a90: (5, '0f0d08009759d20417f735a3838cc26c59c4dcc4b8edf12c9e0275abeb03b6e3'),
    0x2aa0: (43, 'f7437a0f7dfc1a2008165be71b59ccb37f09d33e769d0eecff5b973259bd2ac6'),
    0x2ad0: (6, 'fb471f51186a018a74a79c18db9d72c22a3e39e7af4d9320ba209a99a407b92e'),
    0x2ae0: (319, '4e7a93511a10ebe2b0e9a27c5e1f0603c8232cf762975d3704d932a469d82689'),
    0x2c20: (99, 'f4b3b128a73d7f8376405adb59fa5f78359a54f31344a82f9f2f1fe458ada4d3'),
    0x2c90: (322, 'b16b7f7ac2658135ff1c59c382f3a84f8277714c418d99b1c3129bbe3e6ab446'),
    0x5860: (30, '7d31605f909cd72809e358dd1d6dc1d0b09688f5e4bf56f55cdc6d4a14a81ada'),
    0x5890: (11, '7a3e11b955d7ba4976ea5a4a277ab51b0caf817d63ce0e1b74bb39c5900921d5'),
}


class CircusPropsSource(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.path = GAME / 'Resource/Area/Circus.env'
        if not cls.path.is_file():
            raise unittest.SkipTest('Original Circus.env required')
        cls.pe = pefile.PE(str(cls.path))
        cls.exe = pefile.PE(str(GAME / 'Petz 5.exe'))
        cls.exports = {s.ordinal: s for s in cls.exe.DIRECTORY_ENTRY_EXPORT.symbols}
        cls.imports = {s.address: s for d in cls.pe.DIRECTORY_ENTRY_IMPORT for s in d.imports}
        cls.md = Cs(CS_ARCH_X86, CS_MODE_32)

    def asm(self, rva, size):
        return [f'{i.mnemonic} {i.op_str}' for i in self.md.disasm(self.pe.get_data(rva, size), BASE+rva)]

    def test_complete_bodies_and_verified_module(self):
        self.assertEqual(hashlib.sha256(self.path.read_bytes()).hexdigest(),
                         '3e38b03c3bc5c99e71a8027bbc93da3d1759b0eeafd5387427b52cfdcd632768')
        for rva, (size, digest) in BODIES.items():
            with self.subTest(rva=hex(rva)):
                raw = self.pe.get_data(rva, size)
                self.assertEqual(hashlib.sha256(raw).hexdigest(), digest)
                self.assertIn(list(self.md.disasm(raw, BASE+rva))[-1].mnemonic, ['ret', 'jmp'])

    def test_tables_layout_imports_and_primary_film_destructor(self):
        for slot, function in [(0, 0x2260), (0x188, 0x2250), (0x74, 0x5434),
                               (0x1ac, 0x5428), (0x1f8, 0x50b0)]:
            self.assertEqual(struct.unpack('<I', self.pe.get_data(0x6994+slot, 4))[0], BASE+function)
        self.assertEqual(struct.unpack('<I', self.pe.get_data(0x6960+8, 4))[0], BASE+0x22a0)
        self.assertEqual(struct.unpack('<iiii', self.pe.get_data(0x6c6c, 16)), (-4, 0x82c, -0x130, 0x3b30))
        for iat, address, name in [(0x6398, 0x4ad580, b'?FixRects@AlpoSprite@@UAEX_N@Z'),
                                  (0x6348, 0x463fe0, b'?PetzDelete@@YAXPAX@Z')]:
            symbol = self.exports[self.imports[BASE+iat].ordinal]
            self.assertEqual(symbol.name, name)
            self.assertEqual(symbol.address+self.exe.OPTIONAL_HEADER.ImageBase, address)
        self.assertEqual(self.exe.get_data(0xad580, 3), bytes.fromhex('c20400'))
        self.assertEqual(self.asm(0x2290, 6), ['jmp dword ptr [0x10006330]'])
        deleting = self.asm(0x2260, 43)
        self.assertLess(deleting.index('call 0x10002290'), deleting.index('lea ecx, [esi + 0x3c60]'))

    def test_initializer_live_reloads_single_frame_capture_and_unwind(self):
        body = self.asm(0x22c0, 277)
        self.assertIn('sub esp, 8', body)
        find = body.index('call dword ptr [0x100063c8]')
        self.assertEqual(body[find+1:find+4], ['mov ecx, dword ptr [esi + 0x3c24]', 'push eax', 'call dword ptr [0x100063c4]'])
        capture = body.index('mov edx, dword ptr [esi]')
        self.assertEqual(body[capture+1:capture+3], ['mov ecx, dword ptr [eax + 4]', 'mov eax, dword ptr [eax]'])
        self.assertLess(body.index('call dword ptr [0x10006354]'), body.index('mov dword ptr [esi + 0x3b6c], ecx'))
        self.assertEqual(struct.unpack('<II', self.pe.get_data(0x7d90, 8)), (0xffffffff, BASE+0x57c0))
        self.assertEqual(struct.unpack('<II', self.pe.get_data(0x7db8, 8)), (0xffffffff, BASE+0x57f0))
        self.assertEqual(self.asm(0x57f0, 11), ['mov eax, dword ptr [ebp + 8]', 'push eax', 'call 0x10004660', 'pop ecx', 'ret '])
        update = self.asm(0x22a0, 29)
        self.assertEqual(update[2:5], ['call dword ptr [0x10006360]', 'mov eax, dword ptr [esi - 0x3430]', 'lea ecx, [esi - 0x3430]'])

    def test_artpart_moved_head_click_slots_and_exception_owners(self):
        for slot, function in [(0, 0x2aa0), (0x188, 0x2a90)]:
            self.assertEqual(struct.unpack('<I', self.pe.get_data(0x7054+slot, 4))[0], BASE+function)
        for slot, function in [(0, 0x2ae0), (8, 0x2c20)]:
            self.assertEqual(struct.unpack('<I', self.pe.get_data(0x7020+slot, 4))[0], BASE+function)
        self.assertEqual(struct.unpack('<iiii', self.pe.get_data(0x732c, 16)), (-4, 0x83c, -0x130, 0x3b40))
        self.assertEqual(struct.unpack('<II', self.pe.get_data(0x7e38, 8)), (0xffffffff, BASE+0x5860))
        self.assertEqual(struct.unpack('<II', self.pe.get_data(0x7e60, 8)), (0xffffffff, BASE+0x5890))
        for iat, address, name in [(0x63e4, 0x66a098, b'?s_UserStop@AlpoSprite@@2V?$XTSmartPtr@PAVAlpoSprite@@@@A'),
                                  (0x63e8, 0x66a088, b'?s_UserGrab@AlpoSprite@@2V?$XTSmartPtr@PAVAlpoSprite@@@@A')]:
            symbol = self.exports[self.imports[BASE+iat].ordinal]
            self.assertEqual(symbol.name, name)
            self.assertEqual(symbol.address+self.exe.OPTIONAL_HEADER.ImageBase, address)

    def test_artpart_click_capture_and_delayed_sound_order(self):
        clicks = self.asm(0x2ae0, 319)
        self.assertNotIn('call dword ptr [0x10006360]', clicks)
        self.assertEqual(clicks.count('call ebx'), 4)
        self.assertLess(clicks.index('mov ebx, dword ptr [0x10006364]'), clicks.index('call dword ptr [eax + 0x28]'))
        self.assertLess(clicks.index('mov dword ptr [ecx + 0xc], edi'), clicks.index('call dword ptr [0x100063e0]'))
        update = self.asm(0x2c20, 99)
        self.assertIn('sub esp, 0x14', update)
        self.assertLess(update.index('mov ebx, dword ptr [edi]'), update.index('call dword ptr [0x10006008]'))
        self.assertLess(update.index('call dword ptr [0x10006008]'), update.index('idiv dword ptr [esi + 0x838]'))
        init = self.asm(0x2c90, 322)
        self.assertLess(init.index('mov dword ptr [esi + 0x3c68], ecx'), init.index('call dword ptr [edx + 8]'))
        self.assertLess(init.index('call dword ptr [0x10006354]'), init.index('call dword ptr [0x100063ec]'))


if __name__ == '__main__':
    unittest.main()
