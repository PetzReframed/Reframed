"""Complete original Circus WagonShelves bodies, geometry and native dependencies."""
import hashlib
import os
from pathlib import Path
import struct
import unittest
import pefile
from capstone import Cs, CS_ARCH_X86, CS_MODE_32

BODIES = {
    0x1110:(341,'65d0585b02149842184d3e46af97c7ac4e221ac92b38091d67d640f4e9dcec22'),
    0x12b0:(180,'396852c26b296a0dfaa9bc188598e9547902ba0be6393d8436b43ebc055c3bf1'),
    0x1370:(807,'05a9749c26cb9708314428ee6463b0992c41fb6e0fd31aa5b5a5bfda7c18e7d4'),
    0x16a0:(180,'87922adaf5133598323e472f4db08a7fa72181cd87050a96854aac83ee51680d'),
    0x1760:(31,'29db9e8f511d0bc791630d12c90f32bdb7934f652c77059075a9c5ac892a09fc'),
    0x1780:(358,'b9fcbccfcc92e8fe89aed344a8b00c2a05d3a17db86f6260eec51dba53da09cb'),
    0x18f0:(1340,'67ab00ee5328616f9a3e6e1e728167460fb16cea601151d1ec481fc3f3586f3a'),
    0x1e30:(351,'d24aeb739c7470b488d8d34d24f459bc7929ac991f4d87f47c541249a0742ad8'),
    0x1f90:(93,'6939d87e2dccd6ffbad87c11d6ac6ffddb5b351ff81584189fdbbb04c7c9f69a'),
    0x1ff0:(80,'dc5a41c4efe32a6149413f6d3a867b7cd50eb0dfb29454be71b142c054984c8c'),
    0x2040:(290,'46029b151f50001b70040d622abb881809a642aba28379b68d13210efcf4787a'),
}

class CircusWagonSource(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.game=Path(os.environ.get('PETZ_GAME_DIR',r'D:\Others\Petz 5'))
        cls.path=cls.game/'Resource/Area/Circus.env'
        if not cls.path.exists(): raise unittest.SkipTest('Original Circus.env required')
        cls.pe=pefile.PE(str(cls.path));cls.exe=pefile.PE(str(cls.game/'Petz 5.exe'))
        cls.md=Cs(CS_ARCH_X86,CS_MODE_32)

    def asm(self,rva):
        return [f'{x.mnemonic} {x.op_str}' for x in self.md.disasm(self.pe.get_data(rva,BODIES[rva][0]),0x10000000+rva)]

    def test_complete_bodies_and_primary_secondary_tables(self):
        self.assertEqual(hashlib.sha256(self.path.read_bytes()).hexdigest(),'3e38b03c3bc5c99e71a8027bbc93da3d1759b0eeafd5387427b52cfdcd632768')
        for start,(size,digest) in BODIES.items():
            with self.subTest(start=hex(start)):
                b=self.pe.get_data(start,size);self.assertEqual(hashlib.sha256(b).hexdigest(),digest)
                self.assertEqual(list(self.md.disasm(b,0x10000000+start))[-1].mnemonic,'ret')
        for table,slots in [(0x6650,{0:0x1280,0x74:0x2040,0x188:0x1270,0x1a4:0x1780,0x1ac:0x1e30,0x2d8:0x1370}),(0x661c,{8:0x1760,0x14:0x18f0,0x1c:0x1f90,0x28:0x1ff0})]:
            for slot,target in slots.items(): self.assertEqual(struct.unpack('<I',self.pe.get_data(table+slot,4))[0],0x10000000+target)
        self.assertEqual(self.pe.get_data(0x1270,5),bytes.fromhex('66b8d100c3'))
        self.assertEqual(struct.unpack('<ii',self.pe.get_data(0x6934,8)),(-0x130,0x3b70))

    def test_grid_ownership_fixed_cells_jitter_and_native_load(self):
        ctor=self.asm(0x1110)
        for offset in [0x3665,0x3667,0x3668,0x3669,0x366a]:
            self.assertTrue(any(f'[esi + {hex(offset)}]' in line and line.startswith('mov byte ptr') for line in ctor))
        init=self.asm(0x1370)
        for item in ['sub esp, 0x440','push 5','call dword ptr [edi + 0x1f4]','mov dword ptr [esi + 0x3b6c], 0xffff3cb0','sar eax, 2','idiv ecx']:
            self.assertIn(item,init)
        self.assertTrue(any('0xfffffffb' in x for x in init))
        self.assertTrue(any('call dword ptr' in x and '+ 0xc]' in x for x in init))
        d=self.asm(0x12b0)
        a=next(i for i,x in enumerate(d) if '[esi + 0x3c90]' in x)
        b=next(i for i,x in enumerate(d) if '[esi + 0x3c84]' in x)
        self.assertLess(a,b)

    def test_stacking_uses_live_virtuals_and_both_matching_keys_before_nearest_empty(self):
        a=self.asm(0x18f0)
        for slot in ['0x34','0x18c','0x1a8','0x14','0x240','0x1f0','0x2cc','0x1cc']:
            self.assertTrue(any(x.startswith('call dword ptr') and f'+ {slot}]' in x for x in a),slot)
        for line in ['sub esp, 0x3c','mov eax, dword ptr [ebx + 0x3670]','mov edi, dword ptr [ebx + 0x3674]','mov dword ptr [esp + 0x28], 0x40df4000','push 0x1e']:
            self.assertIn(line,a)
        self.assertLess(a.index('mov edi, dword ptr [ebx + 0x3674]'),a.index('cmp eax, edi'))
        self.assertEqual(a.count('fsqrt '),2)
        self.assertIn('call 0x10004910',a)

    def test_spurt_stores_signed_speed_angle_before_captured_default_physics(self):
        b=self.exe.get_data(0xa9950,33)
        a=[f'{x.mnemonic} {x.op_str}' for x in self.md.disasm(b,0x4a9950)]
        self.assertEqual(a,['fild dword ptr [esp + 4]','mov eax, dword ptr [ecx]','push 1','fstp qword ptr [ecx + 0x3bd0]','fild dword ptr [esp + 0xc]','fstp qword ptr [ecx + 0x3bd8]','call dword ptr [eax + 0x2c0]','ret 8'])

    def test_first_fill_fixed_cells_and_addextra_normalization(self):
        a=self.asm(0x1f90)
        self.assertEqual(sum(x.startswith('call dword ptr') for x in a),5)
        for line in ['push 2','push 5','push 6','push 3','push 4']:
            self.assertIn(line,a)
        a=self.asm(0x1ff0)
        for slot in ['0x1c4','0x1c8','0x18c','0x190']:
            self.assertTrue(any(x.startswith('call dword ptr') and f'+ {slot}]' in x for x in a))

    def test_destructor_scratch_captured_free_and_branch_specific_vector_unwind(self):
        a=self.asm(0x12b0)
        self.assertIn('push ecx',a)
        self.assertIn('mov dword ptr [esp + 8], esi',a)
        self.assertIn('mov edi, dword ptr [0x10006348]',a)
        self.assertEqual(a.count('call edi'),2)
        for table,target in [(0x7ca0,0x7cc0),(0x7cd0,0x7cf0)]:
            self.assertEqual(struct.unpack('<III',self.pe.get_data(table,12)),(0x19930520,2,0x10000000+target))
        self.assertEqual(struct.unpack('<iIiI',self.pe.get_data(0x7cc0,16)),(-1,0x10005710,0,0x10005719))
        self.assertEqual(struct.unpack('<iIiI',self.pe.get_data(0x7cf0,16)),(-1,0x10005740,0,0x10005748))
        a=self.asm(0x18f0)
        self.assertIn('call 0x10004c10',a)
        for start,size,digest in [(0x46a0,27,'6f1f48b968a669e9fe49706f07ba14946bffc6772890460c84f7be274e27cd50'),(0x4c10,29,'e2f32b9dcbecbf44e89627b810d6dcc4fa463bf12c906857cd788c934bf44ff2')]:
            raw=self.pe.get_data(start,size)
            self.assertEqual(hashlib.sha256(raw).hexdigest(),digest)
            instructions=[f'{x.mnemonic} {x.op_str}' for x in self.md.disasm(raw,0x10000000+start)]
            self.assertIn('mov dword ptr [esi], 0',instructions)

if __name__=='__main__': unittest.main()
