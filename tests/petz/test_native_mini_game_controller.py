"""Complete original controller bodies, switch/EH ownership and class identities."""
import hashlib
import os
from pathlib import Path
import struct
import unittest
import pefile
from capstone import Cs, CS_ARCH_X86, CS_MODE_32

class MiniGameControllerSource(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  path=Path(os.environ.get('PETZ_GAME_DIR',r'D:\Others\Petz 5'))/'Petz 5.exe'
  if not path.is_file():raise unittest.SkipTest('Original Petz 5.exe required')
  cls.assert_hash=hashlib.sha256(path.read_bytes()).hexdigest()
  cls.pe=pefile.PE(str(path));cls.md=Cs(CS_ARCH_X86,CS_MODE_32)
 def body(self,va,n):return self.pe.get_data(va-0x400000,n)
 def u32(self,va):return struct.unpack('<I',self.body(va,4))[0]
 def asm(self,va,n):return [f'{i.mnemonic} {i.op_str}' for i in self.md.disasm(self.body(va,n),va)]
 def test_complete_controller_bodies(self):
  self.assertEqual(self.assert_hash,'908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab')
  for va,n,digest in [(0x5933b0,30,'c4e2ac20479c5884bb28e74ba6e74a133b972200807bc58164d91308bd7490b2'),(0x5933d0,38,'2c896bfa56d3f519c2b4ffc72562002754e318046eaf56cddc73ea3fd2ce14f2'),(0x593400,328,'129e4c360038894de607cefe64c6aa2da0d966e8b6a0e23cc47bcd40efd0a4b5'),(0x593570,42,'05423f32a2eb4ab3cd335e0c0a84233500d6819f55720d87a23b08c22bbae070')]:
   self.assertEqual(hashlib.sha256(self.body(va,n)).hexdigest(),digest,hex(va))
 def test_constructor_and_stop_capture_order(self):
  ctor=self.asm(0x5933b0,30)
  for line in ['mov dword ptr [eax], ecx','mov byte ptr [eax + 0x14], cl','mov dword ptr [eax + 4], ecx','mov dword ptr [eax + 8], ecx','mov dword ptr [eax + 0xc], edx','mov dword ptr [eax + 0x10], edx']:self.assertIn(line,ctor)
  stop=self.asm(0x593570,42);self.assertLess(stop.index('mov eax, dword ptr [esi + 4]'),stop.index('mov byte ptr [esi + 0x14], 0'))
  self.assertEqual(stop.count('mov dword ptr [esi + 4], 0'),2)
  destroy=self.asm(0x5933d0,38);self.assertNotIn('mov byte ptr [esi + 0x14], 0',destroy)
  self.assertEqual(destroy.count('mov dword ptr [esi + 4], 0'),2);self.assertIn('push 1',destroy);self.assertIn('call dword ptr [eax]',destroy)
 def test_five_switch_allocations_and_exact_classes(self):
  self.assertEqual(struct.unpack('<7I',self.body(0x593548,28)),(0x593434,0x59352b,0x593467,0x59349a,0x5934c6,0x59352b,0x5934f2))
  rows=[(1,0x593434,0x42ac,0x58fae0,0x5c7d20,b'.?AVMG_ObstacleCourse@@'),(3,0x593467,0x42ec,0x58d820,0x5c75c0,b'.?AVMG_MrBonez@@'),(4,0x59349a,0x42d4,0x592470,0x5c8480,b'.?AVMG_ScarabCrunchy@@'),(5,0x5934c6,0x4534,0x5909a0,0x5c80d0,b'.?AVMG_PrarieDog@@'),(7,0x5934f2,0x42e4,0x58e940,0x5c7970,b'.?AVMG_MrKnight@@')]
  for kind,start,size,constructor,table,name in rows:
   arm=self.asm(start,0x59351e-start)
   self.assertEqual(arm[0],f'push {hex(size)}');self.assertIn('call 0x463ff0',arm);self.assertIn(f'call {hex(constructor)}',arm)
   col=self.u32(table-4);descriptor=self.u32(col+12);self.assertEqual(self.pe.get_string_at_rva(descriptor+8-0x400000),name)
  code=self.asm(0x593400,328)
  self.assertLess(code.index('mov dword ptr [esi + 8], eax'),code.index('mov byte ptr [esi + 0x14], 1'))
  self.assertEqual(code[-8:],['mov ecx, dword ptr [esi + 4]','mov edx, dword ptr [ecx]','call dword ptr [edx + 0x318]','mov ecx, dword ptr [esp + 4]','pop esi','mov dword ptr fs:[0], ecx','add esp, 0xc','ret 4'])
 def test_five_constructor_exception_states_free_reused_argument_only(self):
  self.assertEqual(self.body(0x5a63e7,5),bytes.fromhex('b850b15e00'))
  self.assertEqual(struct.unpack('<7I',self.body(0x5eb150,28)),(0x19930520,5,0x5eb170,0,0,0,0))
  self.assertEqual(struct.unpack('<10i',self.body(0x5eb170,40)),(-1,0x5a63b0,-1,0x5a63bb,-1,0x5a63c6,-1,0x5a63d1,-1,0x5a63dc))
  for handler in [0x5a63b0,0x5a63bb,0x5a63c6,0x5a63d1,0x5a63dc]:self.assertEqual(self.asm(handler,11),['mov eax, dword ptr [ebp + 4]','push eax','call 0x463fe0','pop ecx','ret '])
  code=self.asm(0x593400,328)
  self.assertFalse(any(x.startswith('sub esp') for x in code),'allocation owner reuses the caller argument, not an invented local frame')
  self.assertEqual(code.count('mov dword ptr [esp + 0x14], eax'),5)
  self.assertLess(code.index('mov dword ptr [esp + 0xc], 0xffffffff'),code.index('mov dword ptr [esi + 4], eax'))

if __name__=='__main__':unittest.main()
