"""Complete Snow Scene RunAndSlide bodies and retained original arithmetic."""
import hashlib
import os
from pathlib import Path
import struct
import unittest
import pefile
from server.petz.assets import AssetStore
from server.petz.scp import ScriptLibrary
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
 def test_original_generic460_alias_reaches_direct_helper_without_manager_remapping(self):
  root=Path(os.environ.get('PETZ_GAME_DIR',r'D:\Others\Petz 5'));data=(root/'Petz 5.exe').read_bytes()
  self.assertEqual(hashlib.sha256(data).hexdigest(),'908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab')
  exe=pefile.PE(data=data);read=lambda va,n:exe.get_data(va-0x400000,n)
  # Goal+68 aliases embedded Plan(+40)+28. Initialization precedes Goal execution;
  # the manager and registry dispatch forward that same Plan pointer unchanged.
  self.assertIn('mov dword ptr [eax + 0x68], 0x1cc',self.asm(0x4c80,0x4d05))
  self.assertIn('mov eax, dword ptr [edi + 0x28]',self.asm(0x4d50,0x4fd7))
  for address,expected in {
   0x51b5d5:'8b50408d4840ff5204',0x51b630:'ff92f4020000',
   0x51b680:'83c040508bceff5250',0x51cc82:'8b4f10568b11ff92f8020000',
   0x56dd42:'8b7c240c8bf18b4f048b06518bceff9058040000505756e802e4f9ff',
   0x50c17d:'8b4424088b11508b44240850ff5204',
  }.items():self.assertEqual(read(address,len(bytes.fromhex(expected))).hex(),expected)
  self.assertEqual(struct.unpack('<I',read(0x5b7e28+0x2f8,4))[0],0x56dd40)
  self.assertEqual(struct.unpack('<3I',read(0x5b7e28+0x8bc,12)),(0x57d460,0x57d4c0,0x57d530))
  for address,species in [(0x57d4c0,0),(0x57d530,1)]:
   asm=[f'{i.mnemonic} {i.op_str}' for i in self.md.disasm(read(address,100),address)]
   self.assertIn('call dword ptr [edx + 0xac]',asm)
   self.assertFalse(any('0x8bc' in line or '0x8b8' in line for line in asm))
  self.assertEqual(struct.unpack('<I',read(0x6527fc+460*4,4))[0],1672)
  self.assertEqual(struct.unpack('<I',read(0x65335c+460*4,4))[0],1621)
 def test_original_raw460_lacks_slide_cue_but_mapped_species_actions_reference_it(self):
  root=Path(os.environ.get('PETZ_GAME_DIR',r'D:\Others\Petz 5'));library=ScriptLibrary(AssetStore(root))
  sources={}
  for relative,resource,digest in [
   ('Catz 5 Rez.dll','CAT','8a130c7d8ee5c0ec530d7a27d89312dbec31adbc1803f39a4d9f846648871869'),
   ('Dogz 5 Rez.dll','DOG','136393beff0c63cd8b30a82fe8708a4823e5a9409b62e6ce264520ff55cd0332'),
   ('Dogz/Scottie.dog','SC','40ecba5a03be6592c7f96a7a5a044ce3e8d87efdb69c58f662bd26fecaa8262b')]:
   path=root/'Resource'/relative;self.assertEqual(hashlib.sha256(path.read_bytes()).hexdigest(),digest);sources[resource]=library.read(path,resource)
  def instructions(resource,action):
   scp=sources[resource]
   return [i for offset in scp.actions[action].scripts for i in scp.scripts[offset].instructions]
  def calls(rows):return [(i.command,i.arguments) for i in rows if i.command.startswith('playAction') or i.command.startswith('playLayeredAction')]
  for resource in ['DOG','SC']:
   rows=instructions(resource,460)
   self.assertFalse(any(i.command=='cueCode1' and i.arguments==(27,) for i in rows))
   self.assertEqual(calls(rows),[],'raw dog action has no child hiding a slide cue')
  self.assertEqual(len(sources['SC'].actions[460].scripts),3)
  cat=instructions('CAT',460)
  self.assertEqual(calls(cat),[('playLayeredAction3',(1018,1,0))])
  self.assertFalse(any(i.command=='cueCode1' and i.arguments==(27,) for i in cat))
  self.assertEqual(len(sources['CAT'].actions[1018].scripts),8)
  child=instructions('CAT',1018);self.assertEqual(calls(child),[])
  self.assertFalse(any(i.command=='cueCode1' and i.arguments==(27,) for i in child))
  # Real referenced variants, not a claim that every random variant must slide.
  for resource,root_action,child_action in [('CAT',1672,1674),('DOG',1621,1622)]:
   self.assertIn(('playAction2',(child_action,1)),calls(instructions(resource,root_action)))
   self.assertTrue(any(i.command=='cueCode1' and i.arguments==(27,) for i in instructions(resource,child_action)))
 def test_state_native_argument_output_captured_cue_and_unconverted_integer_trigonometry(self):
  a=self.asm(0x5220,0x55a9);self.assertIn('sub esp, 0x28',a);self.assertIn('lea ecx, [esp + 0x40]',a);self.assertIn('test byte ptr [esp + 0x40], 1',a)
  self.assertLess(a.index('call ebx'),a.index('mov ebp, dword ptr [0x1000757c]'));self.assertEqual(a.count('call ebx'),3)
  self.assertEqual(self.asm(0x552c,0x553e),['fild dword ptr [esi + 0x4b94]','fild dword ptr [esi + 0x4b90]','fld st(1)','fcos ','fmul st(1)'])
  self.assertIn('fsin ',a);self.assertIn('dec dword ptr [esi + 0x4b90]',a)
  self.assertEqual(struct.unpack('<8I',self.pe.get_data(0xa340,32)),(0x19930520,1,0x1000a360,0,0,0,0,0));self.assertEqual(self.pe.get_data(0xa360,8).hex(),'ffffffff706d0010')
if __name__=='__main__':unittest.main()
