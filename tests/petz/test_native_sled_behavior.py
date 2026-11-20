"""Complete original Sled riding behavior, dispatch tables and unwind evidence."""
import hashlib
import os
from pathlib import Path
import struct
import unittest
import pefile
from capstone import Cs, CS_ARCH_X86, CS_MODE_32

BODIES={
 0x1d60:(2253,'0400bfbd1b370a5ea06308890807bdec0654aff9ba6757bd2bd61cbec4d8250e'),
 0x2630:(222,'8bb35fc687eb12fba08b2f0b0d6efeccf9bd439b4958b24b4811a8323e570200'),
 0x2750:(547,'ba2e1c56ca0a869a1e2b28e3976112ed3baa2d070d899434d27077ff1770a45d'),
 0x29a0:(117,'c824af53e8d94fc28745f7e03a06784fc36ce012c95a69680611da64ce7e5d50'),
 0x2a60:(1750,'efd8e7a1244578ffc47d82d92b0c1cec40fd53bd5f94aab5a14b2750c6ccb5d1')}
class SledBehaviorSource(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  path=Path(os.environ.get('PETZ_GAME_DIR',r'D:\Others\Petz 5'))/'Resource/Toyz/Sled.toy'
  if not path.is_file():raise unittest.SkipTest('Original Sled.toy required')
  cls.pe=pefile.PE(str(path));cls.md=Cs(CS_ARCH_X86,CS_MODE_32)
 def asm(self,start,end):return[f'{i.mnemonic} {i.op_str}' for i in self.md.disasm(self.pe.get_data(start,end-start),0x10000000+start)]
 def test_full_bodies_canonical_tables_and_plan_switch(self):
  for rva,(size,digest)in BODIES.items():
   with self.subTest(rva=hex(rva)):self.assertEqual(hashlib.sha256(self.pe.get_data(rva,size)).hexdigest(),digest)
  for rva,values in[(0x5840,[0x1680,0x2a60,0x1620]),(0x5850,[0x15d0,0x2750,0x1570,0x29a0]),(0x5864,[0x1540,0x2630,0x14e0,0x1d60])]:self.assertEqual(struct.unpack('<'+'I'*len(values),self.pe.get_data(rva,len(values)*4)),tuple(0x10000000+n for n in values))
  self.assertEqual(struct.unpack('<9I',self.pe.get_data(0x2974,36)),tuple(0x10000000+n for n in[0x27a4,0x27d7,0x27d7,0x27d7,0x283a,0x27d7,0x27d7,0x28aa,0x28eb]))
 def test_filter_frame_actual_ground_query_and_live_candidate_slot_reload(self):
  a=self.asm(0x1d60,0x262d);self.assertIn('sub esp, 0x9c',a);self.assertEqual(self.pe.get_data(0x76b4,5),b'Snow\0')
  self.assertEqual(self.asm(0x1f87,0x1f9c),['mov eax, dword ptr [0x100053b0]','push ebp','lea ecx, [esp + 0x44]','push ebp','mov eax, dword ptr [eax + 0x10]','lea edx, [esp + 0x3c]','push ecx','push edx','push eax'])
  self.assertEqual(self.asm(0x2003,0x200d),['call dword ptr [eax + 0x34]','mov ecx, dword ptr [ebp]','mov esi, eax','mov eax, dword ptr [ecx]'])
  self.assertIn('call dword ptr [0x1000539c]',a);self.assertIn('call 0x100037c0',a)
 def test_filter_complete_29_state_unwind_table_and_helpers(self):
  self.assertEqual(struct.unpack('<8I',self.pe.get_data(0x5df0,32)),(0x19930520,29,0x10005e10,0,0,0,0,0))
  self.assertEqual(hashlib.sha256(self.pe.get_data(0x5e10,29*8)).hexdigest(),'665070756d93ac6ff1b30bea62fb8c92373cd6079184ca1bc84d535c2c96e529')
  self.assertEqual(hashlib.sha256(self.pe.get_data(0x4380,0x139)).hexdigest(),'b31b7f4896e8463448c8e0800cfe1cc918633830352c7e536871d1d14fe9f6cf')
  self.assertEqual(self.asm(0x44af,0x44b9),['mov eax, 0x10005df0','jmp 0x10003a9c'])
 def test_state_captures_rng_once_but_reloads_cue_and_preserves_geometry_root(self):
  a=self.asm(0x2a60,0x3136);self.assertIn('sub esp, 0x34',a);self.assertEqual(a.count('mov ebp, dword ptr [0x10005008]'),1);self.assertEqual(a.count('call dword ptr [0x10005404]'),2)
  self.assertLess(a.index('mov ebp, dword ptr [0x10005008]'),a.index('call dword ptr [edx + 0x81c]'))
  self.assertEqual(self.asm(0x2f69,0x2f83),['mov edi, dword ptr [esi]','push 0x14','mov ecx, esi','call dword ptr [edi + 0xe8]','lea edx, [esp + 0x18]','push eax','push edx','mov ecx, esi','call dword ptr [edi + 0xf8]'])
  self.assertIn('lea ecx, [esp + 0x48]',a);self.assertIn('test byte ptr [esp + 0x48], 1',a)
 def test_original_thresholds_and_plan_state_load_order(self):
  for rva,value in[(0x5878,33),(0x5880,.05),(0x5888,.95),(0x58a8,0),(0x58b0,5),(0x58c8,.5)]:self.assertEqual(struct.unpack('<d',self.pe.get_data(rva,8))[0],value)
  a=self.asm(0x29a0,0x2a15);self.assertLess(a.index('call dword ptr [eax + 0x84]'),a.index('mov eax, dword ptr [esi + 0x3c6c]'))
  p=self.asm(0x2750,0x2973);self.assertIn('and eax, 0x80000003',p);self.assertIn('cmp eax, 2',p);self.assertIn('cmp eax, 3',p)
if __name__=='__main__':unittest.main()
