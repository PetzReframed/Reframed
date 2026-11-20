"""Circus host arguments, gift/goal gates and lifetime evidence from the PE."""
import hashlib
import os
from pathlib import Path
import struct
import unittest

import pefile
from capstone import Cs, CS_ARCH_X86, CS_MODE_32


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR')
class CircusHostSource(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        raw=(Path(os.environ['PETZ_GAME_DIR'])/'Resource/Area/Circus.env').read_bytes()
        if hashlib.sha256(raw).hexdigest()!='3e38b03c3bc5c99e71a8027bbc93da3d1759b0eeafd5387427b52cfdcd632768':
            raise AssertionError('Unexpected original Circus module')
        cls.pe=pefile.PE(data=raw)
        cls.md=Cs(CS_ARCH_X86,CS_MODE_32)

    def asm(self,start,size):
        return [(i.address,i.mnemonic,i.op_str) for i in self.md.disasm(self.pe.get_data(start,size),0x10000000+start)]

    def test_complete_host_bodies_and_species_arguments(self):
        for rva,size,digest in [
            (0x4000,861,'c0f89d7824df0de2e3417810bce02cb9ac719f598b47c9c22c345e587518fd9b'),
            (0x43f0,141,'6dc1a8cd548f8a8e01ad02ebca7ccbcaa43c13a08f71376109232706e517da88'),
            (0x4480,140,'787ac7ae2e32a7b4c9f21ec8e44cd8e9c0c22e1a969c6397c2d5b8c73bcddefe'),
        ]:
            self.assertEqual(hashlib.sha256(self.pe.get_data(rva,size)).hexdigest(),digest)
        a=self.asm(0x404b,0x3c)
        self.assertEqual([op for _,mn,op in a if mn=='push'],[
            '1','0x10009ae0','0x10009ac4','0x10009ab4','0x3f1',
            '1','0x10009a9c','0x10009a80','0x10009a70','0x3fa','0x10009a54'])
        for rva,text in [(0x9a54,'\\Art\\Sprites\\Area\\Circus\\'),(0x9a70,'dh-circhost.lnz'),
                         (0x9a80,'BEvent_Dog_Dh_circhost.txt'),(0x9a9c,'Circus DogHostInfo Key'),
                         (0x9ab4,'rb-circhost.lnz'),(0x9ac4,'BEvent_Cat_Rb_circhost.txt'),
                         (0x9ae0,'Circus CatHostInfo Key')]:
            self.assertEqual(self.pe.get_string_at_rva(rva).decode(),text)

    def test_gift_goal_and_repeat_gates_are_nested_and_ordered(self):
        a=self.asm(0x4000,861)
        for instruction in [(0x10004042,'cmp','edx, 0x50'),(0x10004045,'jl','0x10004344'),
                            (0x100040e8,'cmp','edx, 0x1e'),(0x100040eb,'jge','0x10004344'),
                            (0x100040fe,'cmp','edx, 0x14'),(0x10004101,'jge','0x10004182'),
                            (0x1000410a,'and','eax, 1'),(0x10004143,'call','dword ptr [edx + 0x2d8]'),
                            (0x10004165,'call','dword ptr [ebp + 0xe8]'),(0x1000416f,'call','dword ptr [ebp + 0x394]'),
                            (0x1000417a,'call','dword ptr [eax + 0x274]'),(0x1000418f,'call','dword ptr [edx + 0x34]'),
                            (0x1000425d,'push','0x63'),(0x1000425f,'push','0x2a'),
                            (0x10004287,'call','dword ptr [edx + 0x10]')]:
            self.assertIn(instruction,a)
        for i,name in enumerate(['Striped Circus Ball','Red and Yellow Circus Ball']):
            address=struct.unpack('<I',self.pe.get_data(0x9150+4*i,4))[0]
            self.assertEqual(self.pe.get_string_at_rva(address-0x10000000).decode(),f'\\Resource\\Toyz\\{name}.toy')
        self.assertIn((0x10004158,'mov','ebp, dword ptr [edi]'),a)
        # Holding the gift reuses the root captured before the ball callback.
        self.assertNotIn('mov ebp', '\n'.join(f'{mn} {op}' for _,mn,op in self.asm(0x416b,10)))

    def test_saved_host_bytes_and_retirement_do_not_add_extra_save_calls(self):
        saved=self.asm(0x43f0,141)
        self.assertIn((0x100043f0,'sub','esp, 0x204'),saved)
        for address in [0x10004409,0x10004436]:
            self.assertTrue(any(a==address and '0x4b64' in op for a,_,op in saved))
        self.assertIn((0x1000446d,'call','dword ptr [0x10006530]'),saved)
        retiring=self.asm(0x4480,140)
        self.assertIn((0x10004496,'call','dword ptr [eax + 0x3a0]'),retiring)
        self.assertIn((0x1000449c,'mov','ecx, dword ptr [esi + 0xc78]'),retiring)
        self.assertIn((0x100044a6,'call','dword ptr [edx + 0x6c]'),retiring)
        self.assertIn((0x100044dc,'mov','byte ptr [esi + 0xc84], 0'),retiring)
        self.assertNotIn('0xf8', '\n'.join(op for _,_,op in retiring))


if __name__=='__main__':
    unittest.main()
