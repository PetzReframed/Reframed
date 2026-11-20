"""Original Genome phenotype lookup4765e0, palette distance, and initialized tables."""
from hashlib import sha256
import os
from pathlib import Path
import re
import struct
import unittest
from capstone import Cs, CS_ARCH_X86, CS_MODE_32
import pefile

@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR for original evidence')
class NativeGenomePhenotypesEvidence(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        raw=(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe').read_bytes()
        assert sha256(raw).hexdigest()=='908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab'
        cls.pe=pefile.PE(data=raw)
    @classmethod
    def tearDownClass(cls): cls.pe.close()
    def read(self,address,size): return self.pe.get_data(address-0x400000,size)
    def at(self,first,last):
        return {i.address:(i.mnemonic,i.op_str) for i in Cs(CS_ARCH_X86,CS_MODE_32).disasm(self.read(first,last-first),first)}
    def test_complete_bodies_and_original_palette_candidates(self):
        for first,last,digest in [
            (0x4765e0,0x476887,'d74d3080d76dcf11ea217ca23c288e41697fe71c6b711936a3673fad0a055e76'),
            (0x4775f0,0x477696,'e0ec5bf2ebf9650811bb34a8f95de71367a668424cbce75f4bdc8618dc94318d'),
            (0x4764e0,0x47658f,'a2ef0dd4faaac170ad0d07cef1075c841f2528ebbc3ac60603c89c233ed06bb5'),
        ]: self.assertEqual(sha256(self.read(first,last-first)).hexdigest(),digest)
        source=(Path(__file__).parents[2]/'web/petz/native-genome-phenotypes.js').read_text()
        arrays=re.findall(r'Object.freeze\(\[([\d,]+)\]\)',source)
        self.assertEqual(len(arrays),2)
        for address,count,values in zip([0x5aa528,0x5aa69c],[93,18],arrays):
            self.assertEqual(tuple(map(int,values.split(','))),struct.unpack('<'+'i'*count,self.read(address,count*4)))
        self.assertEqual(self.read(0x4768a4,13),bytes([0,1,2,2,2,2,2,3,3,6,6,4,5]))
    def test_fallback_allocation_draw_reload_and_native_unwind(self):
        at=self.at(0x4765e0,0x476887)
        for address,instruction in {
            0x4766f7:('push','0x14'),0x476709:('call','0x463ff0'),
            0x476719:('mov','eax, dword ptr [ebp + 0x3214]'),
            0x476740:('cmp','dword ptr [esp + 0x34], 0x12'),
            0x476747:('call','dword ptr [0x5a73a8]'),0x47674d:('sar','eax, 2'),
            0x476767:('mov','edi, dword ptr [ecx]'),0x476785:('call','0x406510'),
            0x47678f:('mov','eax, dword ptr [ebp + 0x3214]'),
            0x4767a1:('mov','edx, dword ptr [eax]'),
            0x4767a3:('mov','eax, dword ptr [edx + ecx*4 + 0xdfd4]'),
        }.items(): self.assertEqual(at[address],instruction)
        self.assertEqual(struct.unpack('<Ii',self.read(0x5da410,8)),(0xffffffff,0x5969d0))
        self.assertEqual(self.at(0x5969d0,0x5969d8)[0x5969d3],('jmp','0x482160'))
        self.assertEqual(self.at(0x482160,0x48217a)[0x48216a],('call','0x463fe0'))
    def test_inverse_global_is_constructed_not_bss_zero_and_signed_half(self):
        binding=self.at(0x4764d0,0x4764da)
        self.assertEqual(binding[0x4764d0],('mov','ecx, 0x665818'))
        self.assertEqual(binding[0x4764d5],('jmp','0x4764e0'))
        self.assertEqual(self.at(0x4892d9,0x4892e0)[0x4892d9],
                         ('mov','eax, dword ptr [eax*4 + 0x665840]'))
        self.assertEqual(0x665818 + 0x28,0x665840)
        at=self.at(0x4764e0,0x47658f)
        self.assertEqual(at[0x476504],('mov','ecx, 0xe'))
        self.assertEqual(at[0x47650b],('rep stosd','dword ptr es:[edi], eax'))
        self.assertEqual(at[0x47656f],('mov','dword ptr [edx + esi*4 + 0x28], eax'))
        at=self.at(0x47684d,0x476872)
        self.assertEqual(at[0x47685d],('add','eax, edx'))
        self.assertEqual(at[0x47685f],('cdq',''))
        self.assertEqual(at[0x476860],('sub','eax, edx'))
        self.assertEqual(at[0x476864],('sar','ebx, 1'))
