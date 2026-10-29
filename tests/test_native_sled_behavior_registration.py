"""Original Sled descriptor identity, complete bodies and native unwind tables."""
import hashlib
import os
from pathlib import Path
import struct
import unittest
import pefile
from capstone import Cs, CS_ARCH_X86, CS_MODE_32

BODIES = {
 0x12d0:(511,'7ea2465296b0b781c279fe488b3870329110a184c0d8d6ea88cee6d336250f14'),
 0x14d0:(12,'4f9be159c47f747e2f64a66132b3fc8b08d036895379db7a87f225b7b0772b7f'),
 0x14e0:(87,'df7a4bb2af028a3ee0c36ea6cb3c0c5d6869f2eb1727d8b4a6a3bd724437ae1c'),
 0x1540:(31,'80d7c7a5e85bf2c2f8ab59870c220b1841ce2ee52ffd9e172db62eeeb0fc3510'),
 0x1560:(12,'6b14cd070ce1d371238865ec57522688031b7a29ce93d9634a948634496efacd'),
 0x1570:(87,'6f573501bcd1531dbb0ffad46433193d66189238b4d038c4081837f3bbfb9a85'),
 0x15d0:(31,'80d7c7a5e85bf2c2f8ab59870c220b1841ce2ee52ffd9e172db62eeeb0fc3510'),
 0x15f0:(46,'4f470c3a179aaf04bccc94c519bbafdc0f9b9cb20900ce03f57397251cb9162c'),
 0x1620:(87,'64ff2e89e9d7f85fe7433da825abb45e56c9f857036ddc56e6c8aa6f66df5a2c'),
 0x1680:(31,'f0f288fbb4fb8f2ded1de3cf68b4bb492840847e6c84f6f148bc944d6343d85b'),
 0x1d10:(46,'940491c867a0823ef0bdeae6e2d97d70c61d22156775b1925b33e8067e2d118f'),
 0x2710:(32,'9992db43b4dd27debf562514a7716548f1320a3fee1f67ade4cd320970a65640'),
 0x2a20:(31,'15024dddd5413382ad226805d94a2003ba274bbd5ae08deedfa38de399b53493'),
}
class SledBehaviorSource(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  cls.path=Path(os.environ.get('PETZ_GAME_DIR',r'D:\Others\Petz 5'))/'Resource/Toyz/Sled.toy'
  if not cls.path.is_file():raise unittest.SkipTest('Original Sled.toy required')
  cls.pe=pefile.PE(str(cls.path));cls.md=Cs(CS_ARCH_X86,CS_MODE_32)
 def asm(self,rva,n):return [f'{i.mnemonic} {i.op_str}' for i in self.md.disasm(self.pe.get_data(rva,n),0x10000000+rva)]
 def test_complete_bodies_and_module_identity(self):
  self.assertEqual(hashlib.sha256(self.path.read_bytes()).hexdigest(),'25e0fa04e8bb2d7c8b6f1a2fb8ad2cbe9ce5567482da9241dea2e79983932335')
  for rva,(n,digest) in BODIES.items():
   with self.subTest(rva=hex(rva)):self.assertEqual(hashlib.sha256(self.pe.get_data(rva,n)).hexdigest(),digest)
 def test_tables_codes_names_and_registration_result_ownership(self):
  for table,expected in [(0x5864,(0x1540,0x2630,0x14e0,0x1d60)),(0x5850,(0x15d0,0x2750,0x1570)),(0x5840,(0x1680,0x2a60,0x1620))]:
   self.assertEqual(struct.unpack('<'+'I'*len(expected),self.pe.get_data(table,len(expected)*4)),tuple(0x10000000+x for x in expected))
  self.assertEqual(struct.unpack('<HHII',self.pe.get_data(0x7144,12)),(0x4e9d,0x6202,0x1000719c,0x10007184))
  self.assertEqual(self.pe.get_string_at_rva(0x719c),b'sled_rideOnSled');self.assertEqual(self.pe.get_string_at_rva(0x7184),b'sled_runAndSlidePlan')
  a=self.asm(0x138b,0x14cf-0x138b);self.assertEqual(a.count('mov edi, dword ptr [esi + 4]'),3)
  self.assertLess(a.index('call dword ptr [0x10005390]'),a.index('call dword ptr [0x10005384]'))
  self.assertLess(a.index('call dword ptr [0x10005384]'),a.index('call dword ptr [0x10005378]'))
  self.assertIn('mov dword ptr [esi + 0x3c68], eax',a);self.assertIn('mov dword ptr [esi + 0x3c6c], eax',a)
  self.assertIn('mov byte ptr [esp + 0x38], 1',a)
 def test_exact_clone_unwind_and_registration_cleanup_stages(self):
  for handler,info,table,cleanup in [(0x42fb,0x5d40,0x5d60,0x42f0),(0x431b,0x5d68,0x5d88,0x4310),(0x433b,0x5d90,0x5db0,0x4330)]:
   self.assertEqual(self.asm(handler,10),[f'mov eax, {hex(0x10000000+info)}','jmp 0x10003a9c'])
   self.assertEqual(struct.unpack('<III',self.pe.get_data(info,12)),(0x19930520,1,0x10000000+table))
   self.assertEqual(struct.unpack('<iI',self.pe.get_data(table,8)),(-1,0x10000000+cleanup))
   self.assertEqual(self.asm(cleanup,11),['mov eax, dword ptr [ebp - 0x10]','push eax','call 0x10003290','pop ecx','ret '])
  self.assertEqual(struct.unpack('<III',self.pe.get_data(0x5d08,12)),(0x19930520,3,0x10005d28))
  self.assertEqual(self.pe.get_data(0x5d28,24).hex(),'ffffffffc0420010ffffffffc8420010ffffffffd0420010')
  for cleanup,offset,dtor in [(0x42c0,0x38,0x14d0),(0x42c8,0x38,0x1560),(0x42d0,0x4c,0x15f0)]:
   self.assertEqual(self.asm(cleanup,8),[f'lea ecx, [ebp - {hex(offset)}]',f'jmp {hex(0x10000000+dtor)}'])
if __name__=='__main__':unittest.main()
