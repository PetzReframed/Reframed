"""Original Editor RunUpdate, direct vector helpers, timer/RNG and imported base."""
from pathlib import Path
from hashlib import sha256
import os,struct,unittest
import pefile
from capstone import Cs,CS_ARCH_X86,CS_MODE_32

@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR for original evidence')
class EditorUpdateEvidence(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  root=Path(os.environ['PETZ_GAME_DIR']);cls.editor=pefile.PE(str(root/'Resource/Area/Editor.env'));cls.exe=pefile.PE(str(root/'Petz 5.exe'));cls.md=Cs(CS_ARCH_X86,CS_MODE_32)
 def asm(self,r,n):return {i.address:(i.mnemonic,i.op_str) for i in self.md.disasm(self.editor.get_data(r,n),0x10000000+r)}
 def test_complete_original_update_and_vector_helper_bodies(self):
  for r,n,h in [(0xc030,1194,'e1dbf803be906560a19d4578f432af03f4a5db03dbca1956078bd73170a285fe'),(0xc4dc,48,'bb8643300239cde4b848cdc430510e7e50d7c5b01fe4ecada417f3a3402b39c7'),(0x18fb0,3,'1d10894625976bca9d8906f3ecf1e766b94e9219ec3bf1c30e02feea5e18e45a'),(0x18fc0,40,'e05fe99679e52adbed26a486997a389c82cff1ee10e45e5147f66cd78bd8cf72'),(0x18ff0,31,'55fe11a87acff5cfe89e34c06805f430aa5bf3aa74e9fbf5b62b2c3b243608d8')]:self.assertEqual(sha256(self.editor.get_data(r,n)).hexdigest(),h)
  self.assertEqual(struct.unpack('<I',self.editor.get_data(0x202dc+8,4))[0],0x1000c030)
 def test_exact_twelve_byte_frame_captured_shell_and_inherited_update(self):
  a=self.asm(0xc030,1194)
  for p,op in {0x1000c030:('sub','esp, 0xc'),0x1000c034:('mov','ebx, dword ptr [0x1001d4d8]'),0x1000c03f:('mov','dword ptr [esp + 0x18], edi'),0x1000c047:('mov','byte ptr [eax + 1], 0'),0x1000c04b:('call','dword ptr [0x1001d6f4]'),0x1000c051:('call','ebx'),0x1000c053:('call','ebx'),0x1000c057:('add','esi, 0x2f8'),0x1000c05d:('mov','dword ptr [esp + 0x10], esi'),0x1000c1b8:('mov','ebx, dword ptr [0x1001d4d8]'),0x1000c4d6:('add','esp, 0xc'),0x1000c4d9:('ret','')}.items():self.assertEqual(a[p],op)
  imports={i.address:i for d in self.editor.DIRECTORY_ENTRY_IMPORT for i in d.imports};exports={e.ordinal:e.address+0x400000 for e in self.exe.DIRECTORY_ENTRY_EXPORT.symbols}
  for address,target in [(0x1001d6f4,0x4addf0),(0x1001d4d8,0x4783f0),(0x1001d4fc,0x66a088),(0x1001d4ec,0x66a098),(0x1001d5c8,0x4a6de0)]:self.assertEqual(exports[imports[address].ordinal],target)
  self.assertEqual(imports[0x1001d01c].name,b'GetTickCount');self.assertEqual(imports[0x1001d0ac].name,b'rand')
 def test_click_release_and_live_object_virtual_order(self):
  a=self.asm(0xc030,1194)
  for p,op in {0x1000c0ad:('call','0x10019d5a'),0x1000c0df:('call','dword ptr [eax + 0x2e8]'),0x1000c0e5:('test','al, al'),0x1000c0ed:('mov','eax, dword ptr [edi + 0xd30]'),0x1000c0fc:('mov','ebx, dword ptr [esi + 4]'),0x1000c103:('call','dword ptr [0x1001d0ac]'),0x1000c10a:('idiv','ebx'),0x1000c10c:('mov','ecx, dword ptr [esi]'),0x1000c118:('call','0x1000ec30'),0x1000c11d:('mov','eax, dword ptr [edi + 0xd30]'),0x1000c156:('call','dword ptr [0x1001d5c8]'),0x1000c18a:('call','dword ptr [edx + 0x2e0]'),0x1000c190:('mov','eax, dword ptr [esi]'),0x1000c19b:('call','dword ptr [eax + 0x2c]'),0x1000c1a0:('call','0x10009e70'),0x1000c1a5:('mov','edx, dword ptr [edi + 0xd30]'),0x1000c1ae:('mov','dword ptr [edi + 0xf78], eax'),0x1000c201:('mov','ebp, 1'),0x1000c206:('cmp','ecx, ebp'),0x1000c281:('mov','dword ptr [edi + 0xf78], 0'),0x1000c2a2:('call','dword ptr [edx + 0x314]')}.items():self.assertEqual(a[p],op)
  self.assertEqual(self.editor.get_data(0x24b10,24).rstrip(b'\0'),b'.?AVSprite_Interaction@@')
  self.assertEqual(sha256(self.exe.get_data(0xa6de0,17)).hexdigest(),'4c2941708495491f9738111769cfe47767dcd63726bf3e428d5f6c7a20ee147c')
 def test_vector_order_delete_reallocation_and_original_shifted_row_skip(self):
  a=self.asm(0xc030,1194)
  for p,op in {0x1000c330:('mov','al, byte ptr [ecx + 0x3cac]'),0x1000c346:('call','dword ptr [edx]'),0x1000c348:('mov','eax, dword ptr [esi + 4]'),0x1000c35a:('mov','dword ptr [esi + 4], edx'),0x1000c363:('call','0x10018fb0'),0x1000c36c:('mov','dword ptr [esp + 0x10], eax'),0x1000c37b:('call','dword ptr [0x1001d1b0]'),0x1000c381:('mov','ecx, dword ptr [esi + 4]'),0x1000c38c:('mov','dword ptr [esi], edi'),0x1000c38e:('mov','dword ptr [esi + 4], ecx'),0x1000c392:('rep stosd','dword ptr es:[edi], eax'),0x1000c39e:('call','0x10018fc0'),0x1000c3b9:('call','0x10018fc0'),0x1000c3ca:('call','0x10018ff0'),0x1000c3d6:('inc','ebx'),0x1000c3e4:('cmp','ecx, 0x15')}.items():self.assertEqual(a[p],op)
  targets=struct.unpack('<8I',self.editor.get_data(0xc4dc,32));selectors=self.editor.get_data(0xc4fc,16);mapping={mode:targets[selectors[mode-2]] for mode in range(2,18)}
  self.assertEqual({k:v for k,v in mapping.items() if v!=0x1000c3e3},{3:0x1000c2f1,12:0x1000c2e9,13:0x1000c2e1,14:0x1000c301,15:0x1000c309,17:0x1000c2f9})
  self.assertEqual(self.asm(0x18fb0,3)[0x10018fb0],('ret','8'))
 def test_timer_wrap_strict_gate_raw_rand_and_four_live_sound_vectors(self):
  a=self.asm(0xc030,1194)
  for p,op in {0x1000c3f1:('call','dword ptr [0x1001d01c]'),0x1000c3ff:('sub','ecx, edx'),0x1000c401:('cmp','eax, edx'),0x1000c405:('mov','dword ptr [edi + 0xf30], 0'),0x1000c40f:('cmp','ecx, 0x3e8'),0x1000c415:('jbe','0x1000c4d2'),0x1000c41b:('mov','eax, 0x10624dd3'),0x1000c426:('mul','ecx'),0x1000c428:('shr','edx, 6'),0x1000c44d:('mov','dword ptr [edi + 0xf30], ecx'),0x1000c45f:('imul','ecx, dword ptr [ebp]'),0x1000c463:('imul','ecx'),0x1000c482:('call','dword ptr [0x1001d0ac]'),0x1000c489:('idiv','esi'),0x1000c494:('call','dword ptr [0x1001d4d8]'),0x1000c4a4:('mov','esi, dword ptr [ebx]'),0x1000c4a6:('call','dword ptr [0x1001d0ac]'),0x1000c4ad:('idiv','esi'),0x1000c4af:('mov','ecx, dword ptr [ebx - 4]'),0x1000c4bc:('call','0x1000ec30'),0x1000c4c8:('add','ebx, 0xc')}.items():self.assertEqual(a[p],op)
if __name__=='__main__':unittest.main()
