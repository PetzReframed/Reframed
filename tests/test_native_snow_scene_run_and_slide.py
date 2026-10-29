"""Complete Snow Scene RunAndSlide bodies and retained original arithmetic."""
import hashlib
import os
from pathlib import Path
import struct
import unittest
import pefile
from capstone import Cs,CS_ARCH_X86,CS_MODE_32
BODIES={
 0x49f0:(653,'c54f11272a6eca71275e0cb91d629c6904b4ae9f7d8e9dcd1d0a96617c6b4ebb'),
 0x4c80:(133,'1b0d8387377f889f48141a94a659ed533d5d49464dec74502da5ece83c364e1f'),
 0x4d50:(647,'f2b366dd20e04aa6aaa0f818311044510f5ea60eda28eccd5804912c90c782c3'),
 0x5000:(226,'02b58ebb776061a1b45d1c7291f5d62fee03af02e3fb33d05844ef23fd3d3339'),
 0x50f0:(226,'8128f7238f40260d0ebbb1e949b4ade0c9bd3d508332273041778f11078be227'),
 0x5220:(905,'98d1a712a94e6c5534314b22f411536c1b7fe606266b192dd7404ce7d3449daa')}
class SnowRunAndSlideSource(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  path=Path(os.environ.get('PETZ_GAME_DIR',r'D:\Others\Petz 5'))/'Resource/Area/Snow Scene.env'
  if not path.is_file():raise unittest.SkipTest('Original Snow Scene.env required')
  cls.pe=pefile.PE(str(path));cls.md=Cs(CS_ARCH_X86,CS_MODE_32)
 def asm(self,a,b):return[f'{i.mnemonic} {i.op_str}' for i in self.md.disasm(self.pe.get_data(a,b-a),0x10000000+a)]
 def test_complete_bodies_tables_and_exact_plan_jump_mapping(self):
  for a,(n,d)in BODIES.items():
   with self.subTest(address=hex(a)):self.assertEqual(hashlib.sha256(self.pe.get_data(a,n)).hexdigest(),d)
  for rva,values in[(0x88fc,[0x3500,0x4c80,0x34a0,0x49f0]),(0x88e4,[0x3590,0x4d50,0x3530,0x5000,0x50f0]),(0x88d4,[0x3640,0x5220,0x35e0])]:self.assertEqual(struct.unpack('<'+'I'*len(values),self.pe.get_data(rva,4*len(values))),tuple(0x10000000+x for x in values))
  self.assertEqual(self.pe.get_data(0x4ff0,15).hex(),'000505050105050502050505030504')
  self.assertEqual(struct.unpack('<6I',self.pe.get_data(0x4fd8,24)),tuple(0x10000000+x for x in[0x4dcf,0x4ec6,0x4f33,0x4f98,0x4fa7,0x4e6c]))
 def test_filter_scratch_aliases_capture_comparator_after_first_personality_and_signed_average(self):
  a=self.asm(0x49f0,0x4c7d);self.assertIn('sub esp, 0x40',a);self.assertEqual(a.count('call esi'),3)
  self.assertLess(a.index('call dword ptr [eax + 0x2ec]'),a.index('mov ebp, dword ptr [0x10007594]'));self.assertEqual(a.count('call ebp'),2)
  self.assertEqual(self.asm(0x4c5d,0x4c64),['mov eax, esi','cdq ','sub eax, edx','sar eax, 1'])
  self.assertEqual(struct.unpack('<8I',self.pe.get_data(0xa300,32)),(0x19930520,4,0x1000a320,0,0,0,0,0));self.assertEqual(self.pe.get_data(0xa320,32).hex(),'ffffffff406d0010ffffffff496d0010ffffffff516d0010ffffffff5a6d0010')
 def test_plan_captures_root_before_rng_and_uses_signed_phase_remainder(self):
  a=self.asm(0x4d50,0x4fd7);self.assertIn('sub esp, 0x10',a)
  self.assertLess(a.index('mov ebx, dword ptr [esi]'),a.index('call dword ptr [0x10007014]'));self.assertIn('call dword ptr [ebx + 0x6e0]',a)
  self.assertIn('and eax, 0x80000003',a);self.assertIn('cmp eax, 2',a);self.assertIn('cmp eax, 3',a)
  self.assertIn('cmp eax, 6',a);self.assertIn('mov ebx, 0x62',a)
 def test_both_species_helpers_load_state_from_captured_utility_after_action_call(self):
  for start,slot in[(0x5000,0x8c4),(0x50f0,0x8c0)]:
   a=self.asm(start,start+226);self.assertLess(a.index(f'call dword ptr [edx + {hex(slot)}]'),a.index('mov ecx, dword ptr [edi + 0x3c64]'));self.assertIn('call dword ptr [0x10007580]',a)
 def test_state_native_argument_output_captured_cue_and_unconverted_integer_trigonometry(self):
  a=self.asm(0x5220,0x55a9);self.assertIn('sub esp, 0x28',a);self.assertIn('lea ecx, [esp + 0x40]',a);self.assertIn('test byte ptr [esp + 0x40], 1',a)
  self.assertLess(a.index('call ebx'),a.index('mov ebp, dword ptr [0x1000757c]'));self.assertEqual(a.count('call ebx'),3)
  self.assertEqual(self.asm(0x552c,0x553e),['fild dword ptr [esi + 0x4b94]','fild dword ptr [esi + 0x4b90]','fld st(1)','fcos ','fmul st(1)'])
  self.assertIn('fsin ',a);self.assertIn('dec dword ptr [esi + 0x4b90]',a)
  self.assertEqual(struct.unpack('<8I',self.pe.get_data(0xa340,32)),(0x19930520,1,0x1000a360,0,0,0,0,0));self.assertEqual(self.pe.get_data(0xa360,8).hex(),'ffffffff706d0010')
if __name__=='__main__':unittest.main()
