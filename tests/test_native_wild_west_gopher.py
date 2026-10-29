"""Complete original Sprite_MrGopherHost and inherited AreaHost evidence."""
import hashlib
import os
from pathlib import Path
import struct
import unittest
import pefile
from capstone import Cs, CS_ARCH_X86, CS_MODE_32

BODIES = {
    0x4320: (285, '0405b981e708264d750648bae69441f3994495cfc31de4d7edb4d78995c2d3dc'),
    0x4440: (13, '8a964d1d7ff7ce1a3c60997027339b1b12723566ff413f0bb34cb92f56441d3a'),
    0x4450: (15, '52dee84cb25eda40f74c1a8dda2df932e4cb2094dc06a92a55b8cdcb6c2c6910'),
    0x4460: (25, '2c8ba0e4dc54ad00ada190f8bfbf42546e128cb8c3fb5cda626d06b36a5ce5da'),
    0x4480: (61, '2fe23bcaae731435b5af94ca248f449b4f3c0bc4a31e259dcc364a34b73b84ff'),
    0x44c0: (81, 'e32037d0eea08cb5448f16b3f5fd23f0b4ce57d23a81edeb86a5392298a1327d'),
    0x4520: (528, 'bb02d468e1bcaab8e23e0529dbc58022fce3b2f79d0fd88b0b1b7d863c94910d'),
    0x4730: (20, 'f76fa5b9daae3c43244573425b805b00393a4dcac60a7a7ae80488e8afbef282'),
    0x4750: (503, '1ae5e8856436c312fb6f7952eb150d62704db3a3f5fa80f5468236fdc395e3a7'),
    0x4950: (53, 'c4a386e4dbab09fb4a55eb52dff91f1c1fe9b2df9d5b86b57da71e5397d5d9ca'),
}

class WildWestGopherSource(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        game = Path(os.environ.get('PETZ_GAME_DIR', r'D:\Others\Petz 5'))
        cls.path = game/'Resource/Area/Wild West.env'
        if not cls.path.is_file():
            raise unittest.SkipTest('Original Wild West.env required')
        cls.pe = pefile.PE(str(cls.path))
        cls.exe = pefile.PE(str(game/'Petz 5.exe'))
        cls.exports = {x.ordinal:x for x in cls.exe.DIRECTORY_ENTRY_EXPORT.symbols}
        cls.imports = {x.address:x for d in cls.pe.DIRECTORY_ENTRY_IMPORT for x in d.imports}
        cls.md = Cs(CS_ARCH_X86, CS_MODE_32)

    def asm(self, rva):
        return [f'{i.mnemonic} {i.op_str}' for i in self.md.disasm(self.pe.get_data(rva,BODIES[rva][0]),0x10000000+rva)]

    def test_complete_bodies_and_module_identity(self):
        self.assertEqual(hashlib.sha256(self.path.read_bytes()).hexdigest(),'8b32f3148700a9857a1351760fe33fa1d34d44b1f9f3ec67a3bfc225bac2018c')
        for rva,(size,digest) in BODIES.items():
            with self.subTest(rva=hex(rva)):
                raw=self.pe.get_data(rva,size)
                self.assertEqual(hashlib.sha256(raw).hexdigest(),digest)
                self.assertEqual(list(self.md.disasm(raw,0x10000000+rva))[-1].mnemonic,'ret')

    def test_canonical_tables_moved_head_and_original_base(self):
        for slot,target in [(0,0x4480),(0x74,0x4950),(0x188,0x4450),(0x2d8,0x4460),(0x2dc,0x4520),(0x2e0,0x4440)]:
            self.assertEqual(struct.unpack('<I',self.pe.get_data(0xb170+slot,4))[0],0x10000000+target)
        self.assertEqual(struct.unpack('<III',self.pe.get_data(0xb13c,12)),(0x10004730,0x100075de,0x10004750))
        self.assertEqual(struct.unpack('<iiii',self.pe.get_data(0xb454,16)),(-4,0x834,-0x130,0x3b38))
        symbol=self.exports[self.imports[0x1000944c].ordinal]
        self.assertEqual(symbol.address+0x400000,0x4204e0)
        ctor=self.asm(0x4320)
        self.assertIn('add edx, 0x3c68',ctor)
        self.assertIn('mov byte ptr [edx + 0x3c60], 1',ctor)
        self.assertFalse(any('0x3c64' in x for x in ctor))

    def test_exact_artwork_and_update_gates(self):
        for rva,text in [(0xdad4,b'\\Art\\Sprites\\MiniGames\\PrarieDogHost.spr'),(0xdb00,b'MrGopherHost'),(0xdb10,b'PDArriveanim'),(0xdb20,b'PDIdle00anim'),(0xdb30,b'%s'),(0xdb34,b'PDIdle01anim')]:
            self.assertEqual(self.pe.get_string_at_rva(rva),text)
        body=self.asm(0x4750)
        self.assertEqual(body.count('call dword ptr [eax + 0x2b8]'),1)
        self.assertEqual(body.count('call dword ptr [edx + 0x2b8]'),1)
        self.assertLess(body.index('push 0x32'),body.index('call dword ptr [0x10009368]'))
        self.assertLess(body.index('call dword ptr [0x10009368]'),body.index('push 5'))
        self.assertIn('sub esp, 0x11c',body)
        self.assertIn('setle cl',body)
        init=self.asm(0x4520)
        self.assertLess(init.index('call dword ptr [edx + 0x1f4]'),init.index('call dword ptr [edx + 8]'))
        self.assertLess(init.index('call dword ptr [0x1000938c]'),init.index('mov dword ptr [ecx + 0x3b6c], 0xffff3cb0'))

    def test_exception_maps_only_own_head_and_unpublished_film(self):
        for info,cleanup in [(0xc440,0x8030),(0xc468,0x8060)]:
            fields=struct.unpack('<IIII',self.pe.get_data(info,16))
            self.assertEqual(fields[1],1)
            self.assertEqual(struct.unpack('<iI',self.pe.get_data(fields[2]-0x10000000,8)),(-1,0x10000000+cleanup))
        cleanup=list(self.md.disasm(self.pe.get_data(0x8060,14),0x10008060))
        self.assertEqual([f'{i.mnemonic} {i.op_str}' for i in cleanup],['mov eax, dword ptr [ebp - 0x458]','push eax','call 0x10006ef0','pop ecx','ret '])
