"""Original Sled actor bodies, exact dispatch and exception ownership."""
import hashlib
import os
from pathlib import Path
import struct
import unittest
import pefile
from capstone import Cs,CS_ARCH_X86,CS_MODE_32

BODIES = {
 0x1110:(229,'1545c09844e706b1925830bc75ab28ec10b34a021981f4b9e5b292e0ce6ef2e3'),
 0x1200:(43,'e7d17bb4a81b00004153626cb53deea2d816425063770c9d30943ec79b94ef0e'),
 0x1230:(148,'bcd28b428f7624c72a99729db9eb1617d37121182998ab31d7a08b01526c25b9'),
 0x12d0:(511,'7ea2465296b0b781c279fe488b3870329110a184c0d8d6ea88cee6d336250f14'),
 0x16a0:(100,'7ff075388a6b2650beb921d91277857d6f496c8ea0a812531c79951b7caa1e49'),
 0x1710:(207,'857608f6da42157c1edf5762642380363b3eeb12307de4d2b2055ef58184f2f9'),
 0x17e0:(30,'d798875f24a384b174bd76d9bb0fbc134a16184c6cf4e75f95868736e9823340'),
 0x1800:(39,'c7b3bf6c6f9d9a4bcc49db7e00c9bb1826532eaaa948679782b51c010894be04'),
 0x1830:(419,'ab871e349cff242038e5e029b5fe884d87ce242bba8342d9c9acc1599564fb8b'),
 0x19e0:(25,'89c474f47e004ab7e54e9d5820f04405e1c59b7e69610fe220dd47c56dc08a9e'),
 0x1a00:(273,'0cb74846c40cbbd42b8cad9ba7b89bd918fa28f3a2d3f0296ca99f4caaaa5472'),
 0x1b20:(28,'d48a478fcf71c676f9473daf99186ec0fabadde509bd9794aa7e86394a4aecfd'),
 0x1b40:(456,'6f8c74b8773863d81ae9cdccdc532ce56abe3261f08482e505d7276a26735b35'),
 0x3170:(158,'0c0103bfa9c0574eb678af208a01bf0f40237ad82c2503046278d638e6970fef'),
 0x34e0:(27,'4847dca36ccf3f09694e9ddf88cf731f52b0e501436963a791341be7e508ca05'),
 0x37c0:(361,'91d787d46b59992adab99ed6ed58bab64529dbb9080639711b7fbbd5ba9511ce'),
}
class SledActorSource(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  cls.path=Path(os.environ.get('PETZ_GAME_DIR',r'D:\Others\Petz 5'))/'Resource/Toyz/Sled.toy'
  if not cls.path.is_file():raise unittest.SkipTest('Original Sled.toy required')
  cls.pe=pefile.PE(str(cls.path));cls.md=Cs(CS_ARCH_X86,CS_MODE_32)
 def asm(self,rva,n):return [f'{i.mnemonic} {i.op_str}' for i in self.md.disasm(self.pe.get_data(rva,n),0x10000000+rva)]
 def test_complete_original_actor_bodies_and_tables(self):
  self.assertEqual(hashlib.sha256(self.path.read_bytes()).hexdigest(),'25e0fa04e8bb2d7c8b6f1a2fb8ad2cbe9ce5567482da9241dea2e79983932335')
  for rva,(n,digest) in BODIES.items():
   with self.subTest(rva=hex(rva)):self.assertEqual(hashlib.sha256(self.pe.get_data(rva,n)).hexdigest(),digest)
  for table,slot,target in [(0x5540,0,0x1200),(0x5540,0x198,0x19e0),(0x5540,0x1ec,0x1b40),(0x5540,0x2a8,0x1b20),(0x5540,0x2e4,0x12d0),(0x550c,8,0x1a00)]:
   self.assertEqual(struct.unpack('<I',self.pe.get_data(table+slot,4))[0],0x10000000+target)
  self.assertEqual(struct.unpack('<ii',self.pe.get_data(0x5834,8)),(-0x130,0x3b70))
  ctor=self.asm(0x1110,229)
  for instruction in ['mov byte ptr [esi + 0x365c], bl','mov byte ptr [esi + 0x365d], bl','mov byte ptr [esi + 0x365e], bl','mov byte ptr [esi + 0x3660], bl','mov dword ptr [esi + 0x3c98], 0xffffffff','mov byte ptr [esi + 0x3c9c], 1','mov byte ptr [esi + 0x3c9d], bl']:
   self.assertIn(instruction,ctor)
  factory=self.asm(0x3170,158);self.assertIn('push 0x3cac',factory);self.assertIn('mov dword ptr [esi], 0x100058bc',factory)
 def test_motion_sound_constants_and_captured_imports(self):
  for rva,value in [(0x54a0,3.141592653589793),(0x5880,0.05),(0x5888,0.95)]:self.assertEqual(struct.unpack('<d',self.pe.get_data(rva,8))[0],value)
  start=self.asm(0x1710,207);self.assertEqual(start.count('call edi'),3)
  move=self.asm(0x1830,419)
  for instruction in ['call dword ptr [edx + 0x28]','call dword ptr [ebx + 0xbc]','call dword ptr [eax + 0x38]','mov byte ptr [esi + 0x3c9d], 1']:
   self.assertIn(instruction,move)
 def test_downloaded_script_gate_clock_capture_and_late_library(self):
  body=self.asm(0x1b40,456)
  for instruction in ['cmp esi, 8','cmp dword ptr [ebx + 0x338c], ebp','call dword ptr [edx + 0x134]','mov al, byte ptr [ebx + 0x3e0c]','mov ebp, dword ptr [0x1000542c]','add eax, 0xb4','mov edx, dword ptr [edi + 4]','call dword ptr [0x100053c8]']:
   self.assertIn(instruction,body)
  self.assertEqual(body.count('call ebp'),2)
  self.assertLess(body.index('mov dword ptr [edi + esi*4 + 0x3c70], edx'),body.index('mov edx, dword ptr [edi + 4]'))
 def test_original_case_permission_and_art_identity(self):
  resources={(str(t.name if t.name is not None else t.id),str(n.name if n.name is not None else n.id)):self.pe.get_data(lang.data.struct.OffsetToData,lang.data.struct.Size) for t in self.pe.DIRECTORY_ENTRY_RESOURCE.entries for n in t.directory.entries for lang in n.directory.entries}
  info=resources['10','1003'];self.assertEqual(len(info),76);self.assertEqual(info[4:36].split(b'\0')[0],b'Sprite_Sled_X1');self.assertEqual(info[36:68].split(b'\0')[0],b'Sled');self.assertEqual(struct.unpack('<II',info[68:76]),(10085,1))
  self.assertIn(('SPR','SLED_X1'),resources);self.assertIn(('SPR','SLED_X1_AWAY'),resources)
 def test_inherited_flag_and_motion_imports(self):
  exe=pefile.PE(str(self.path.parents[2]/'Petz 5.exe'))
  exports={e.ordinal:exe.OPTIONAL_HEADER.ImageBase+e.address for e in exe.DIRECTORY_ENTRY_EXPORT.symbols}
  imports={i.address:exports.get(i.ordinal) for d in self.pe.DIRECTORY_ENTRY_IMPORT for i in d.imports}
  for slot,target in [(0x164,0x420630),(0x170,0x420660),(0x174,0x420670),(0x218,0x420950),(0x2c8,0x4ac660)]:
   thunk=self.pe.get_dword_at_rva(0x5540+slot)-0x10000000
   self.assertEqual(self.pe.get_data(thunk,2),b'\xff\x25')
   self.assertEqual(imports[self.pe.get_dword_at_rva(thunk+2)],target)
  for address,field in [(0x420630,0x3665),(0x420670,0x3669),(0x420950,0x3667)]:
   body=[f'{i.mnemonic} {i.op_str}' for i in self.md.disasm(exe.get_data(address-0x400000,13),address)]
   self.assertEqual(body,['mov al, byte ptr [esp + 4]',f'mov byte ptr [ecx + {hex(field)}], al','ret 4'])
 def test_exact_query_patch_eh_and_normal_inline_free_asymmetry(self):
  for handler,info,count,table,rows in [(0x436a,0x5db8,3,0x5dd8,[(-1,0x10004350),(0,0x10004358),(0,0x10004361)]),(0x44c8,0x5ef8,1,0x5f18,[(-1,0x100044c0)])]:
   self.assertEqual(struct.unpack('<I',self.pe.get_data(handler+1,4))[0],0x10000000+info)
   self.assertEqual(struct.unpack('<III',self.pe.get_data(info,12)),(0x19930520,count,0x10000000+table))
   self.assertEqual(list(struct.iter_unpack('<iI',self.pe.get_data(table,count*8))),rows)
  self.assertEqual(self.asm(0x4350,8),['lea ecx, [ebp - 0x28]','jmp 0x100034e0'])
  self.assertEqual(self.asm(0x44c0,8),['lea ecx, [ebp - 0x18]','jmp 0x100034e0'])
  self.assertIn('mov dword ptr [esi], 0',self.asm(0x34e0,27))
  normal=self.asm(0x1cab,0x48);self.assertIn('mov dword ptr [esp + 0x34], 0xffffffff',normal);self.assertNotIn('mov dword ptr [esp + 0x10], 0',normal)
  query=self.asm(0x37c0,361);self.assertIn('mov edi, dword ptr [0x1000539c]',query);self.assertEqual(query.count('call edi'),2)
if __name__=='__main__':unittest.main()
