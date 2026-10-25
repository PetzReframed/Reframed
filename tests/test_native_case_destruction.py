import os,unittest,struct
from pathlib import Path
from hashlib import sha256
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original EXE required')
class CaseDestructionEvidence(unittest.TestCase):
 def test_complete_bodies_and_unwind_map(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  for a,n,digest in [(0x4e0f10,0x27,'e8564d1f0602206fc51ede7d55044851f21d69eb29d93efbfd6d9cc78df08060'),(0x4e0f40,0x17,'b5786830ebebc339c127cbdf14739b5d119cd1f11329bcae180463310514cf1e'),(0x4e0f60,0x219,'a836cf7f7aa4fdc20473a12a32136f38752d5148a714db0bddb811b4e9790d49'),(0x5dfac8,32,'d07148ac784dae8f331c9febca38d6c83e3047eae25bd85719763dfc589aa240'),(0x5dfae8,96,'6e1d08ec215b6d1fde2eccff2ef679ba25bd56aaf50520be2e7daf0b113ffbb2')]:self.assertEqual(sha256(p.get_data(a-0x400000,n)).hexdigest(),digest)
  self.assertEqual(struct.unpack('<I',p.get_data(0x5ba5c8-0x400000,4))[0],0x4e0f10)
  self.assertEqual([struct.unpack('<iI',p.get_data(0x5dfae8-0x400000+i*8,8))[0] for i in range(12)],list(range(-1,9))+[7,6])
 def test_option_keys_and_native_center_capture(self):
  from capstone import Cs,CS_ARCH_X86,CS_MODE_32
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  for a,text in [(0x64a874,b'Case Size'),(0x64a880,b'Case Spot'),(0x5ba560,b'Case SkinName')]:self.assertEqual(p.get_data(a-0x400000,len(text)+1),text+b'\0')
  instructions={i.address:(i.mnemonic,i.op_str) for i in Cs(CS_ARCH_X86,CS_MODE_32).disasm(p.get_data(0xe0faf,0x87),0x4e0faf)}
  self.assertEqual(instructions[0x4e0fdd],('sar','ecx, 1'));self.assertEqual(instructions[0x4e0fdf],('sar','eax, 1'))
  for a in [0x4e0ffc,0x4e1014,0x4e1031]:self.assertEqual(instructions[a],('call','0x477ab0'))

 def test_thumbnail_owner_refresh_deletes_elements_but_original_final_destructor_does_not(self):
  from capstone import Cs,CS_ARCH_X86,CS_MODE_32
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));d=Cs(CS_ARCH_X86,CS_MODE_32)
  for a,n,h in [(0x42c660,0x31,'d8383026480eb17ede73b726ac9c6e72c85ceec2c60a06bfed07a242e7388a1d'),(0x4e4f06,0x32,'a4468e0a61bddc008d12c8f0d0dd28eff29ee6b58217ae70f024bdb7e3255e79'),(0x4e1103,0x1e,'6645eedb4ea869fbd3440ab577952d01ac1865fb6e3aaa6a86a3fdc68cbacf33')]:self.assertEqual(sha256(p.get_data(a-0x400000,n)).hexdigest(),h)
  code={i.address:(i.mnemonic,i.op_str) for i in d.disasm(p.get_data(0xe4f06,0x32),0x4e4f06)}
  self.assertEqual(code[0x4e4f06],('mov','edx, dword ptr [edi + 0x3dd8]'));self.assertEqual(code[0x4e4f0c],('mov','eax, dword ptr [edi + 0x3dd4]'));self.assertEqual(code[0x4e4f1c],('call','0x42c660'))
  deletion={i.address:(i.mnemonic,i.op_str) for i in d.disasm(p.get_data(0x2c660,0x31),0x42c660)}
  self.assertEqual(deletion[0x42c67c],('push','1'));self.assertEqual(deletion[0x42c67e],('call','dword ptr [edx]'));self.assertEqual(deletion[0x42c680],('mov','dword ptr [esi], 0'))
  final=list(d.disasm(p.get_data(0xe0f60,0x219),0x4e0f60))
  self.assertFalse(any(i.mnemonic=='call' and i.op_str=='0x42c660' for i in final))
  self.assertEqual([(i.mnemonic,i.op_str) for i in final if i.address==0x4e1113],[('call','0x463fe0')])
