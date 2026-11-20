"""Original separate Area engine dispatch and Wild West launch identity."""
import hashlib,os,struct,unittest
from pathlib import Path
import pefile
from capstone import Cs,CS_ARCH_X86,CS_MODE_32
class MiniGameAreaDispatchSource(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  root=Path(os.environ.get('PETZ_GAME_DIR',r'D:\Others\Petz 5'))
  if not (root/'Petz 5.exe').is_file():raise unittest.SkipTest('Original game required')
  cls.exe=pefile.PE(str(root/'Petz 5.exe'));cls.area=pefile.PE(str(root/'Resource/Area/Wild West.env'));cls.md=Cs(CS_ARCH_X86,CS_MODE_32)
 def test_complete_area_update_and_exact_separate_game_gate(self):
  body=self.exe.get_data(0xaddf0,0x3b5)
  self.assertEqual(hashlib.sha256(body).hexdigest(),'ea78fb304f3fecc5a072521e073636c704b7965af749154e8b8e456812d9e498')
  gate=self.exe.get_data(0xade40,42)
  self.assertEqual(hashlib.sha256(gate).hexdigest(),'fd737797d8e3f579c3d8c3175bb81f1648a98a9c6b930f465ca7d8e921733aa2')
  lines=[f'{i.mnemonic} {i.op_str}' for i in self.md.disasm(gate,0x4ade40)]
  self.assertEqual(lines,['mov eax, dword ptr [ebx + 0x9d4]','test eax, eax','je 0x4ade6a','mov cl, byte ptr [ebx + 0x9d8]','test cl, cl','je 0x4ade6a','mov ecx, dword ptr [eax + 4]','test ecx, ecx','je 0x4ade6a','mov dl, byte ptr [eax + 0x14]','test dl, dl','je 0x4ade6a','mov eax, dword ptr [ecx]','call dword ptr [eax + 0x324]'])
  all_lines=[f'{i.mnemonic} {i.op_str}' for i in self.md.disasm(body,0x4addf0)]
  self.assertLess(all_lines.index('call 0x4c0c20'),all_lines.index('call dword ptr [eax + 0x324]'))
  # The tips Banner (4b3c80) in the current scene with Show On-screen Tips (Shell +3f1) off: Oberon::GetArea(&s_Crib),
  # then MoveAlpoToHost(banner, crib, -1). The single -1 at 4ae129 is that last argument; GetArea 4ced30 takes one.
  at={i.address:f'{i.mnemonic} {i.op_str}' for i in self.md.disasm(body,0x4addf0)}
  self.assertEqual([at[a] for a in (0x4ae113,0x4ae11a,0x4ae122,0x4ae124,0x4ae129,0x4ae12b,0x4ae130,0x4ae135,0x4ae137,0x4ae13c,0x4ae13d,0x4ae143)],['jne 0x4ae148','mov cl, byte ptr [eax + 0x3f1]','jne 0x4ae148','call 0x4b3c80','push -1','push 0x646f44','mov ecx, 0x66a810','mov esi, eax','call 0x4ced30','push eax','push esi','call 0x4cdf00'])
  self.assertEqual(self.exe.get_data(0x646f44-0x400000,5),b'Crib\0')
  self.assertEqual(struct.unpack('<I',self.exe.get_data(0x1c809c+8,4))[0],0x4a7670)
  self.assertEqual(struct.unpack('<I',self.exe.get_data(0x1c80d0+0x324,4))[0],0x5911a0)
  for table in [0x5c8838,0x5c80d0]:
   for offset,target in [(0xc,0x4b2670),(0x10,0x4b2670),(0x1c,0x4b2670),(0x68,0x420c90),(0x240,0x4b2670),(0x1fc,0x4a7e70),(0x200,0x4a7ef0)]:
    self.assertEqual(struct.unpack('<I',self.exe.get_data(table-0x400000+offset,4))[0],target)
 def test_wild_west_uses_original_click_gate_and_type_five(self):
  imported={item.address:item for dll in self.area.DIRECTORY_ENTRY_IMPORT for item in dll.imports}
  exported={s.ordinal:s.address+0x400000 for s in self.exe.DIRECTORY_ENTRY_EXPORT.symbols}
  ptr=struct.unpack('<I',self.area.get_data(0xb494+0x120,4))[0]
  # The PE's jump thunk resolves the imported original Area method.
  thunk=list(self.md.disasm(self.area.get_data(ptr-0x10000000,6),ptr))[0]
  self.assertEqual(thunk.mnemonic,'jmp')
  address=int(thunk.op_str.split('[')[1].split(']')[0],16)
  self.assertEqual(exported[imported[address].ordinal],0x4adb70)
  ctor=[f'{i.mnemonic} {i.op_str}' for i in self.md.disasm(self.area.get_data(0x4990,408),0x10004990)]
  self.assertIn('mov byte ptr [eax + 0x9d8], 1',ctor);self.assertIn('mov dword ptr [ecx + 0xae0], 5',ctor)
  clicks=[f'{i.mnemonic} {i.op_str}' for i in self.md.disasm(self.area.get_data(0x6b70,546),0x10006b70)]
  for text in ['call dword ptr [edx + 0x28]','call dword ptr [edx + 0x120]']:
   self.assertIn(text,clicks)
 def test_complete_launch_body_automatic_vector_and_two_exception_states(self):
  for address,size,digest in [(0x4adb70,628,'4f48ef588a974d47e016011c06cb383e20ae313a79183bd007a29d9765b35f6c'),(0x5dcd38,28,'7390d0991c7bf4038180d42ada987226237a9324ba8cee2fc9f19ac90b1dd73b'),(0x5dcd58,16,'6e9e104ddf57fbc46d6979367cac314a17d3d659e896bef683b41a52b0674c63'),(0x598ed0,8,'7f6d6635381ba59713dfab4518f481bed0e3e3df06d4bfac6fe27ad78ee857f5'),(0x598ed8,8,'1c0557a5936ecf8573bc28aaeb35730790cff9b3d926f13b65e97468072c8a9d')]:
   self.assertEqual(hashlib.sha256(self.exe.get_data(address-0x400000,size)).hexdigest(),digest,hex(address))
  self.assertEqual(struct.unpack('<4I',self.exe.get_data(0x1dcd58,16)),(0xffffffff,0x598ed0,0,0x598ed8))
  lines=[f'{i.mnemonic} {i.op_str}' for i in self.md.disasm(self.exe.get_data(0xadb70,628),0x4adb70)]
  self.assertIn('sub esp, 0x20',lines)
  self.assertLess(lines.index('call 0x463ff0'),lines.index('mov ecx, dword ptr [esi + 0x9d4]'))
  self.assertLess(lines.index('call 0x4058d0'),lines.index('call 0x593400'))
  self.assertIn('call 0x463fe0',lines[lines.index('call 0x593400')+1:])
  for line in ['call dword ptr [edx + 0x21c]','cmp byte ptr [eax + 0x2da], bl','cmp byte ptr [eax + 0x2db], bl','mov edx, dword ptr [esi + 0xae0]','mov ecx, dword ptr [esi + 0x9d4]']:self.assertIn(line,lines)
if __name__=='__main__':unittest.main()
