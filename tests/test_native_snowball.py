"""Original Snowballz actor: complete bodies, tables, constants and unwind metadata."""
import hashlib
import os
from pathlib import Path
import struct
import unittest
import pefile
from capstone import Cs, CS_ARCH_X86, CS_MODE_32

BODIES = {
 0x1110:(223,'4d0ad668ed5b6d44cdecf2f6639d9837bc3d834f06454dcd4ffe4939e15f473c'),
 0x11f0:(43,'0f67e4badb4a33c596bb25ee4bc3898a19268cbff1f710ae7eef0cf87d13365b'),
 0x1220:(148,'eae5a263e541024b3d1ad669a0af98ad414b99b2c62e69d35bb1b080a9d6823c'),
 0x12c0:(441,'600644fdca1cd862b72439a75c032a50c6bb1c9176c885019a3a75e983671450'),
 0x1510:(211,'cdd46dfd69b44bfe879a3d4d8ac8f419e2f912672ee2d8fb54dec44bb622d35f'),
 0x1610:(167,'cec173e9e99588186f024bfbe581e96bfe1ae4a3a2493c00d8b9ea1bd78e0f4e'),
 0x16c0:(350,'7714f0fbb8c5066bff9da72289ccd7a1b005fcdb7c474e4b9acdf7dc303ee658'),
 0x1820:(30,'d30096a1be3ef00a8b97a3e6966ba48b061cc3c298b65c2133dad6e495167e7c'),
 0x1840:(92,'06f2331e68845dbe9314fe0ab9ab270865a680b5274e6a726e2995b900251e29'),
 0x19c0:(757,'d2daf032b81340834462b7005c35367d3ac1a3e87715c23947dc63c85ae0801a'),
 0x1d70:(1010,'4f32b3a9204e34c605ef3c85f304d5cdd0d26e7fd49141dff9286f86244d423c'),
 0x2170:(50,'b38cabe3a518b55d4d34a804df79265bdddf7cf8d368a233e07f153e70fcaf49'),
 0x2720:(158,'d9d6ddac03f0cf2c298066ab992a9ac8ec3a0516a604dededf5f1fd6e135d915'),
 0x2a20:(29,'88e68e1736d6e9a55cb781d037ebac278e34e0fa0d69c07a231f655b780d17ea'),
}
class SnowballSource(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  cls.path=Path(os.environ.get('PETZ_GAME_DIR',r'D:\Others\Petz 5'))/'Resource/Toyz/Snowballz.toy'
  if not cls.path.is_file(): raise unittest.SkipTest('Original Snowballz.toy required')
  cls.pe=pefile.PE(str(cls.path));cls.md=Cs(CS_ARCH_X86,CS_MODE_32)
 def asm(self,rva,size): return [f'{i.mnemonic} {i.op_str}' for i in self.md.disasm(self.pe.get_data(rva,size),0x10000000+rva)]
 def test_complete_actor_bodies_and_canonical_tables(self):
  self.assertEqual(hashlib.sha256(self.path.read_bytes()).hexdigest(),'863621e0c685e8fb0d4e3a6f0f1a430aa2791dcf9d1a75b01b8826695b4f0063')
  for rva,(size,digest) in BODIES.items():
   with self.subTest(rva=hex(rva)): self.assertEqual(hashlib.sha256(self.pe.get_data(rva,size)).hexdigest(),digest)
  for table,slot,target in [(0x4520,0,0x11f0),(0x4520,0x198,0x1820),(0x4520,0x19c,0x1840),(0x4520,0x1ec,0x23b0),(0x4520,0x200,0x2170),(0x4520,0x2a8,0x1610),(0x4520,0x2e0,0x1510),(0x4520,0x2e4,0x12c0),(0x4520,0x2ec,0x21b0),(0x44ec,0,0x16c0),(0x44ec,8,0x1d70)]:
   self.assertEqual(struct.unpack('<I',self.pe.get_data(table+slot,4))[0],0x10000000+target)
  self.assertEqual(struct.unpack('<ii',self.pe.get_data(0x4818,8)),(-0x130,0x3b70))
  ctor=self.asm(0x1110,223)
  for instruction in ['mov byte ptr [esi + 0x3c94], 1','mov byte ptr [esi + 0x366a], bl','mov byte ptr [esi + 0x365c], bl','mov byte ptr [esi + 0x365d], bl','mov dword ptr [esi + 0x3c9c], ebx']:
   self.assertIn(instruction,ctor)
  factory=self.asm(0x2720,158);self.assertIn('push 0x3cac',factory);self.assertIn('mov dword ptr [esi], 0x100048bc',factory)
 def test_inherited_growth_chance_dispatch_and_complete_exe_body(self):
  self.assertEqual(struct.unpack('<I',self.pe.get_data(0x4520+0x2b8,4))[0],0x10002f82)
  self.assertEqual(self.pe.get_data(0x2f82,6),bytes.fromhex('ff2594400010'))
  imported=next(i for d in self.pe.DIRECTORY_ENTRY_IMPORT for i in d.imports if i.address==0x10004094)
  self.assertEqual(imported.ordinal,6830)
  exe=pefile.PE(str(self.path.parents[2]/'Petz 5.exe'))
  symbol=next(e for e in exe.DIRECTORY_ENTRY_EXPORT.symbols if e.ordinal==6830)
  self.assertEqual((symbol.name,symbol.address),(b'?percentChance@AlpoSprite@@UBE_NH@Z',0x20b90))
  self.assertEqual(exe.get_data(0x20b90,31),bytes.fromhex('ff15a8735a00c1f80299b964000000f7f98b4c240433c03bd10f9cc0c20400'))
 def test_exact_growth_collision_groups_and_constants(self):
  for rva,value in [(0x4868,20),(0x4870,1),(0x4878,0.707),(0x4880,0),(0x4888,3),(0x44b8,256)]: self.assertEqual(struct.unpack('<d',self.pe.get_data(rva,8))[0],value)
  for rva,name in [(0x6690,'GrowingA'),(0x66d4,'GrowingB'),(0x66e0,'GrabbedA'),(0x66c8,'GrabbedB'),(0x66f4,'ThrowA'),(0x66ec,'ThrowB'),(0x6714,'DroppedA'),(0x66fc,'DroppedB'),(0x6720,'RestingA'),(0x6708,'RestingB'),(0x6738,'SplatRightA'),(0x672c,'SplatRightB'),(0x6750,'SplatLeftA'),(0x6744,'SplatLeftB')]:
   self.assertEqual(self.pe.get_data(rva,len(name)+1),name.encode()+b'\0')
  click=self.asm(0x16c0,350);self.assertIn('cmp dword ptr [edi + 0x86c], 0x14',click)
  collision=self.asm(0x19c0,757)
  for x in ['push 8','call 0x10002a40','cmp ax, 0xc9','cmp eax, 0x46','cmp eax, 0x28','call dword ptr [eax + 0x27c]','call dword ptr [edx + 0x284]','fcomp qword ptr [0x100044b8]','test ah, 0x41','call 0x10002a20']:
   self.assertIn(x,collision)
  self.assertLess(collision.index('call dword ptr [eax + 0x27c]'),collision.index('call dword ptr [edx + 0x284]'))
 def test_update_captures_push_group_before_base_and_reacts_after_splat(self):
  body=self.asm(0x1d70,1010)
  self.assertIn('mov ebx, dword ptr [0x100043ac]',body)
  self.assertIn('call dword ptr [edx + 0x2ec]',body)
  self.assertIn('mov dword ptr [esi + 0x3c98], 5',body)
  self.assertLess(body.index('mov dword ptr [esi + 0x3c98], 5'),body.index('call dword ptr [edx + 0x2ec]'))
  self.assertIn('call dword ptr [edx + 0x6c]',body)
 def test_constructor_resource_collision_eh_and_asymmetric_vector_cleanup(self):
  for handler,info,count,table,rows in [(0x34fe,0x4cb0,1,0x4cd0,[(-1,0x100034e0)]),(0x357b,0x4d50,1,0x4d70,[(-1,0x10003570)]),(0x35a1,0x4d78,2,0x4d98,[(-1,0x10003590),(0,0x10003598)])]:
   self.assertEqual(struct.unpack('<I',self.pe.get_data(handler+1,4))[0],0x10000000+info)
   self.assertEqual(struct.unpack('<III',self.pe.get_data(info,12)),(0x19930520,count,0x10000000+table))
   self.assertEqual(list(struct.iter_unpack('<iI',self.pe.get_data(table,count*8))),rows)
  self.assertIn('mov dword ptr [esi], 0',self.asm(0x2a20,29))
  normal=self.asm(0x1c84,0x31);self.assertIn('mov dword ptr [esp + 0x58], 0xffffffff',normal)
  self.assertNotIn('mov dword ptr [esp + 0x34], 0',normal)
if __name__=='__main__': unittest.main()
