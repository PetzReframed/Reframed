"""Original Editor reset, clear and partial saved-state branch evidence; never executes DLL."""
from pathlib import Path
from hashlib import sha256
import os,struct,unittest
import pefile
from capstone import Cs,CS_ARCH_X86,CS_MODE_32
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR for original evidence')
class EditorAreaStateEvidence(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  cls.pe=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Resource/Area/Editor.env'))
  cls.md=Cs(CS_ARCH_X86,CS_MODE_32)
 def asm(self,rva,n):return {i.address:(i.mnemonic,i.op_str) for i in self.md.disasm(self.pe.get_data(rva,n),0x10000000+rva)}
 def test_complete_body_hashes(self):
  for a,n,d in [(0xcba0,418,'c81e46e7ebe5fb8eb41f382f09b55ba30da1707ebb1ea23b3d483fad105ffe32'),(0x14cd0,555,'8a16d014261b6a9b69284aaac8c7745cca444925d832862fe4fe254b1170fc2b'),(0x14f00,484,'27e998a89a18c51c583afb938be37b60ea61419a2cb3757b2a3cf0fece50baa5'),(0x18110,291,'66a567abe1820cc589370e8d023427e628eae9e9760159f3780fe5d12ae65f0a'),(0x185f0,49,'d8383026480eb17ede73b726ac9c6e72c85ceec2c60a06bfed07a242e7388a1d'),(0x19010,48,'027eebea3dfef9c57bd7b60962b04b829467b81c3a459e4a3eed864a445a58ca')]:self.assertEqual(sha256(self.pe.get_data(a,n)).hexdigest(),d)
 def test_restore_capture_size_gate_and_unimplemented_stream(self):
  a=self.asm(0xcba0,418)
  for p,op in {0x1000cbb8:('sub','esp, 0x16c'),0x1000cbe3:('mov','ebx, dword ptr [0x1001d6c0]'),0x1000cc0a:('call','ebx'),0x1000cc0e:('call','0x10014cd0'),0x1000cc18:('jle','0x1000ccdc'),0x1000cc68:('call','0x1000d910'),0x1000cc8d:('call','0x10014cd0'),0x1000cc9e:('mov','ebx, dword ptr [0x1001d6c0]'),0x1000ccf7:('call','dword ptr [0x1001d734]'),0x1000cd2f:('call','ebx')}.items():self.assertEqual(a[p],op)
 def test_reset_ownership_live_reads_and_captured_virtual_pair(self):
  a=self.asm(0x14cd0,1044)
  for p,op in {0x10014d23:('mov','ebp, dword ptr [0x1001d6bc]'),0x10014d34:('call','ebp'),0x10014db7:('call','ebp'),0x10014e57:('call','dword ptr [eax]'),0x10014ebb:('call','0x100185f0'),0x10014ec0:('mov','ecx, dword ptr [edi + 4]'),0x10014ed9:('cmp','dword ptr [ecx + 0x18], ebx'),0x10014ee0:('call','dword ptr [eax + 8]'),0x10014f77:('mov','edi, dword ptr [esi]'),0x10014f80:('call','dword ptr [edi + 0x2fc]'),0x10014f89:('call','dword ptr [edi + 0x2c]'),0x10014f8c:('mov','edx, dword ptr [esi]'),0x10014f90:('call','dword ptr [edx + 0x300]')}.items():self.assertEqual(a[p],op)
  b=self.asm(0x18110,291);self.assertEqual(b[0x100181f9],('mov','ebx, dword ptr [0x1001d1ac]'));self.assertEqual(b[0x1001820b],('call','ebx'))
 def test_native_relocated_keys_and_reset_constants(self):
  for p,a,s in [(0x24158,0x24394,b'Playscene Editor State Size\0'),(0x2415c,0x24378,b'Playscene Editor State Data\0'),(0x24160,0x24364,b'Playscene Wiz Page\0')]:
   self.assertEqual(struct.unpack('<I',self.pe.get_data(p,4))[0],0x10000000+a);self.assertEqual(self.pe.get_data(a,len(s)),s)
  self.assertEqual(struct.unpack('<4i',self.pe.get_data(0x1d8c8,16)),(15,42,62,85))
if __name__=='__main__':unittest.main()
