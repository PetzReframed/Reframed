import os
from pathlib import Path
from hashlib import sha256
import struct
import unittest
import pefile
from capstone import Cs,CS_ARCH_X86,CS_MODE_32


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'requires original executable and toy modules')
class NativeFlyingBugEvidence(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.root=Path(os.environ['PETZ_GAME_DIR'])
        cls.exe=pefile.PE(str(cls.root/'Petz 5.exe'))
        cls.exports={e.ordinal:e.address+0x400000 for e in cls.exe.DIRECTORY_ENTRY_EXPORT.symbols}
        cls.md=Cs(CS_ARCH_X86,CS_MODE_32)

    def asm(self,a,n):
        return {i.address:(i.mnemonic,i.op_str) for i in self.md.disasm(self.exe.get_data(a-0x400000,n),a)}

    def test_complete_exe_bodies_and_inherited_root_slots(self):
        for a,n,digest in [
            (0x49a240,265,'2dc80db2807bdeb6bcc32b138b480a55089c7f29671ce5e82a2af87b7e40b4a6'),
            (0x49a350,41,'38000cfbc7ff1651c987952541ac167d22dd711513d8de8a7c66878e3e696839'),
            (0x49a380,186,'6eed902ddcfa40252ea5256e4d47b21a24802166a1448f17314e145e29d4d8fd'),
            (0x49a440,338,'f5064deee14d0086f0723a6443e01de9491a81ac3a6d37909a9261742f49a00a'),
            (0x49a5a0,593,'b3279ceecdb63aed5143f6e6ddbbed5134fe6bf7d2e788cbb55e23375dbc3241'),
            (0x49a820,956,'87157cb1e17cc07dfbe02e4dab5afafa8ef4ab1a9e351f419e754b53598a8cb6'),
            (0x49ac10,303,'8df79d54d4242ac5591591d78b94f4f372b5cb50c087fe69fd824f507671f250'),
            (0x49ad40,380,'56740391da295d7459b626c0138a60c54afd29bad5516409590d6930fc2515be'),
            (0x49aec0,10,'205a21fab00ffcab8ba721624f7cb45d4da95889743a92a9bcadf89627ba6158')]:
            self.assertEqual(sha256(self.exe.get_data(a-0x400000,n)).hexdigest(),digest)
        base=struct.unpack('<188I',self.exe.get_data(0x1ab954,752))
        bug=struct.unpack('<188I',self.exe.get_data(0x1af280,752))
        self.assertEqual({i*4:b for i,(a,b) in enumerate(zip(base,bug)) if a!=b},{0:0x49a350,0x274:0x49aec0,0x2e0:0x49a440,0x2ec:0x594306})
        self.assertEqual(struct.unpack('<I',self.exe.get_data(0x1af24c+8,4))[0],0x49ad40)
        ctor=self.asm(0x49a240,265)
        self.assertFalse(any('0x3c85' in op for _,op in ctor.values()))

    def test_four_module_slots_construction_and_mosquito_only_sound(self):
        expected=struct.unpack('<188I',self.exe.get_data(0x1af280,752))
        property_bytes=None
        for name in ['Mosquito','Beetle','Blue Butterfly','Red Butterfly']:
            p=pefile.PE(str(self.root/'Resource'/'Toyz'/f'{name}.toy'))
            imports={e.address:e for d in p.DIRECTORY_ENTRY_IMPORT for e in d.imports}
            def target(address):
                code=p.get_data(address-0x10000000,6)
                if code[:2]!=b'\xff\x25':return address
                return self.exports[imports[struct.unpack('<I',code[2:])[0]].ordinal]
            table=struct.unpack('<188I',p.get_data(0x248c,752))
            for i,address in enumerate(table):
                if i*4 not in [0,0x2e4,0x2ec]:self.assertEqual(target(address),expected[i],(name,hex(i*4)))
            self.assertEqual(table[0x2e4//4],0x10001110)
            current=p.get_data(0x1110,0x5a)
            if property_bytes is None:property_bytes=current
            self.assertEqual(current,property_bytes)
            ctor=list(self.md.disasm(p.get_data(0x11e0 if name=='Mosquito' else 0x11a0,0x107),0x100011e0 if name=='Mosquito' else 0x100011a0))
            for op in ['0x3c94','dword ptr [esi + 0x130], 0x10002784','dword ptr [esi + 0x3434], 0x1000277c','eax, [esi + 0x3c88]']:
                self.assertTrue(any(i.op_str==op for i in ctor),(name,op))
            sound=table[0x2ec//4]
            if name=='Mosquito':
                self.assertEqual(sound,0x10001170)
                asm=self.md.disasm(p.get_data(0x1170,0x38),sound)
                self.assertIn(('call','dword ptr [edi + 0x2a4]'),[(i.mnemonic,i.op_str) for i in asm])
            else:self.assertEqual(p.get_data(sound-0x10000000,3),b'\xc2\x04\x00')

    def test_live_import_and_captured_random_call_boundaries(self):
        move=self.asm(0x49a5a0,593)
        self.assertEqual(move[0x49a5a8],('mov','ebx, dword ptr [0x5a73a8]'))
        self.assertTrue(all(op=='ebx' for m,op in move.values() if m=='call' and not op.startswith('dword ptr')))
        host=self.asm(0x49ad40,380)
        self.assertEqual(host[0x49ae14],('call','dword ptr [edx + 0x2ec]'))
        self.assertEqual(host[0x49ae1a],('mov','edi, dword ptr [0x5a73a8]'))
        self.assertEqual([a for a,(m,op) in host.items() if m=='call' and op=='edi'],[0x49ae20,0x49ae36,0x49ae50])
        self.assertEqual(host[0x49aea8],('call','0x49a5a0'))
        self.assertEqual(self.asm(0x49a820,956)[0x49a828],('call','dword ptr [0x5a73a8]'))
        boundary=self.asm(0x49ac10,303)
        self.assertEqual(boundary[0x49aca6],('call','dword ptr [0x5a73a8]'))
        self.assertEqual(boundary[0x49acb7],('cmp','edx, 3'))
        self.assertEqual(boundary[0x49ac94],('jl','0x49ad1f'))
        self.assertEqual(boundary[0x49aca4],('jg','0x49ad1f'))
        self.assertEqual(self.exe.get_data(0x245ecc,5),b'Land\0')
