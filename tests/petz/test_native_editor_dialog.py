"""Original Editor modeless wrapper, message routing and reached first-page children.

The hashes cover the complete functions/tables; behavioral defaults currently
cover page zero/one initialization and icon painting without a preview actor.
"""
from pathlib import Path
from hashlib import sha256
import os,struct,unittest
import pefile
from capstone import Cs,CS_ARCH_X86,CS_MODE_32

@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR for original evidence')
class EditorDialogEvidence(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  root=Path(os.environ['PETZ_GAME_DIR']);cls.editor=pefile.PE(str(root/'Resource/Area/Editor.env'));cls.exe=pefile.PE(str(root/'Petz 5.exe'));cls.md=Cs(CS_ARCH_X86,CS_MODE_32)
 def asm(self,r,n):return {i.address:(i.mnemonic,i.op_str) for i in self.md.disasm(self.editor.get_data(r,n),0x10000000+r)}
 def test_complete_original_bodies_and_switch_tables(self):
  for r,n,h in [(0x17010,162,'908d4d404f64d2fe3900245336eeeb81cc9f07c4415ecfcd8de61ba14e6f4724'),(0x11780,1360,'f0153ba549892061e6e929ee85d3fe56126ee52096dd12b178c6fb45794e56e1'),(0x136e0,1488,'f2f21ad80665b41faa0a4d30148889e86feae00976500d4c887b337d8c324c84'),(0x15c30,5088,'c17fcb5296b2470499c0803adf604cae7d6eb8fad7ed4ccfdef4427a68a6aed6')]:self.assertEqual(sha256(self.editor.get_data(r,n)).hexdigest(),h)
 def test_wrapper_typed_catch_reads_global_error_and_application_without_flag11_write(self):
  a=self.asm(0x17010,162)
  for p,op in {0x10017028:('push','ecx'),0x10017029:('mov','eax, dword ptr [0x1001d1b4]'),0x10017038:('push','0x100246b0'),0x1001703d:('push','0x10024698'),0x1001704c:('call','0x10019d5a'),0x10017066:('call','0x10015c30'),0x1001707e:('mov','edx, dword ptr [0x1001d750]'),0x10017084:('mov','ecx, dword ptr [0x1001d720]'),0x1001708c:('mov','eax, dword ptr [edx]'),0x1001708e:('mov','dword ptr [ecx + 0x14], eax'),0x10017091:('call','dword ptr [0x1001d82c]')}.items():self.assertEqual(a[p],op)
  self.assertEqual(self.editor.get_data(0x1bfd0,10).hex(),'b8182b0210e986ddffff')
  self.assertEqual(struct.unpack('<8I',self.editor.get_data(0x22b18,32)),(0x19930520,2,0x10022b38,1,0x10022b48,0,0,0))
  self.assertEqual(struct.unpack('<4I',self.editor.get_data(0x22b38,16)),(0xffffffff,0,0xffffffff,0))
  self.assertEqual(struct.unpack('<5I',self.editor.get_data(0x22b48,20)),(0,0,1,1,0x10022b60))
  self.assertEqual(struct.unpack('<4I',self.editor.get_data(0x22b60,16)),(0,0x10024c90,0,0x1001707e))
  self.assertEqual(self.editor.get_data(0x24c98,17),b'.?AW4ErrorType@@\0')
 def test_first_page_real_filename_owner_live_count_and_incoming_argument_reuse(self):
  a=self.asm(0x11780,1276)
  for p,op in {0x10011780:('push','ecx'),0x10011781:('mov','eax, dword ptr [0x10024ed4]'),0x10011787:('mov','ebx, dword ptr [0x1001d7d4]'),0x10011795:('mov','edi, dword ptr [esp + 0x18]'),0x100117a6:('call','0x10011680'),0x100117b9:('call','dword ptr [edx]'),0x100117bb:('mov','dword ptr [esi + 0xd3c], 0'),0x100117da:('jmp','dword ptr [eax*4 + 0x10011c7c]'),0x10011820:('lea','ecx, [esp + 0x18]'),0x10011828:('call','0x1001aab0'),0x1001183f:('call','dword ptr [0x1001d7ac]'),0x10011849:('mov','eax, dword ptr [esi + 0xdbc]'),0x10011851:('call','dword ptr [0x1001d0c8]'),0x1001186e:('call','dword ptr [0x1001d1ac]'),0x10011877:('mov','dword ptr [esp + 0x18], 0'),0x1001187f:('mov','eax, dword ptr [ebx + 8]'),0x10011892:('push','0x14e')}.items():self.assertEqual(a[p],op)
  table=struct.unpack('<21I',self.editor.get_data(0x11c7c,84));self.assertEqual([i for i,x in enumerate(table) if x==0x10011c72],[2,3,4,12,13,14,15,17]);self.assertEqual(table[0],0x100117e1)
  imports={i.address:i for d in self.editor.DIRECTORY_ENTRY_IMPORT for i in d.imports};exports={e.ordinal:e.address+0x400000 for e in self.exe.DIRECTORY_ENTRY_EXPORT.symbols}
  self.assertEqual(exports[imports[0x1001d154].ordinal],0x66a360);self.assertEqual(exports[imports[0x1001d12c].ordinal],0x4bb460)
 def test_paint_hidden_control_and_exact_automatic_gdi_order(self):
  a=self.asm(0x136e0,1488)
  for p,op in {0x100136e0:('sub','esp, 0xc0'),0x100136eb:('lea','eax, [esp + 0x84]'),0x1001373c:('mov','ebp, dword ptr [0x1001d7a8]'),0x1001374c:('je','0x100138e2'),0x1001375f:('mov','word ptr [ecx + 0x112], ax'),0x1001378d:('call','ebp'),0x100137a2:('call','dword ptr [0x1001d16c]'),0x100137ee:('call','dword ptr [0x1001d730]'),0x10013806:('call','dword ptr [edx + 0x18]'),0x10013826:('call','dword ptr [0x1001d584]'),0x1001383d:('call','ebp'),0x10013840:('call','dword ptr [0x1001d834]'),0x10013852:('call','dword ptr [0x1001d838]'),0x100138b0:('call','dword ptr [0x1001d004]'),0x100138da:('call','dword ptr [0x1001d00c]'),0x100138ea:('je','0x10013c8e'),0x10013c8e:('mov','ecx, dword ptr [esi + 0xf60]'),0x10013c9d:('call','dword ptr [0x1001d7f4]')}.items():self.assertEqual(a[p],op)
 def test_dispatch_ownership_live_subclass_and_first_page_commands(self):
  a=self.asm(0x15c30,4660)
  for p,op in {0x10015c49:('sub','esp, 0x28'),0x10015ce5:('call','edi'),0x10015ce7:('mov','eax, dword ptr [esi + 0xf60]'),0x10015cf9:('call','edi'),0x10015d21:('call','dword ptr [0x1001d7a8]'),0x10015d27:('mov','edx, dword ptr [0x10024eb0]'),0x10015d31:('call','dword ptr [0x1001d7d0]'),0x10015d37:('mov','dword ptr [0x10024eb0], 0'),0x10015d57:('call','0x10011780'),0x10016a19:('mov','dword ptr [esi + 0xf2c], 1'),0x10016a23:('call','0x1000fc80'),0x10016a28:('dec','dword ptr [esi + 0xf2c]'),0x10016a9b:('call','0x10010550'),0x10016aa0:('test','al, al'),0x10016aac:('call','0x1000ff00'),0x10016b9c:('mov','edi, dword ptr [0x1001d784]'),0x10016bb2:('mov','bl, byte ptr [0x10024ed4]'),0x10016de5:('mov','byte ptr [eax + 0x554], 0'),0x10016e43:('mov','dword ptr [esi + 0xf58], 0'),0x10016e61:('ret','0x10')}.items():self.assertEqual(a[p],op)
  self.assertEqual(self.editor.get_data(0x1810,1),b'\xc3')
  for r in (0x24eb0,0x24ec0,0x24ee8):self.assertEqual(self.editor.get_data(r,4),bytes(4))
 def test_page_one_labels_and_complete_previous_function(self):
  a=self.asm(0x118b1,95)
  for p,op in {0x100118b1:('mov','eax, dword ptr [esi + 0xce8]'),0x100118b7:('cmp','byte ptr [eax], 0'),0x100118c3:('call','dword ptr [0x1001d7c4]'),0x100118c9:('mov','ebx, dword ptr [0x1001d7ac]'),0x100118d1:('mov','eax, dword ptr [esi + 0xfbc]'),0x100118ed:('cmp','ebp, 0x24'),0x100118f2:('mov','edx, dword ptr [esi + 0xcec]'),0x10011906:('call','ebx')}.items():self.assertEqual(a[p],op)
  self.assertEqual(sha256(self.editor.get_data(0x11270,119)).hexdigest(),'d890f1a97459943ccdb05d35891c730a610adcb66acab64d7f890b2686bf8ab1')
  b=self.asm(0x11270,119)
  for p,op in {0x10011274:('mov','esi, dword ptr [edi + 0xdd4]'),0x10011283:('mov','al, byte ptr [edi + 0xce4]'),0x100112a0:('call','dword ptr [0x1001d19c]'),0x100112a9:('cmp','eax, 7'),0x100112b5:('mov','eax, dword ptr [edi + 0xdd4]'),0x100112c2:('mov','esi, 4'),0x100112ce:('mov','esi, 0xb'),0x100112dd:('call','0x1000ff00')}.items():self.assertEqual(b[p],op)
  c=self.asm(0x16a33,59)
  for p,op in {0x10016a37:('mov','edi, dword ptr [esi + 0xcec]'),0x10016a4c:('call','dword ptr [0x1001d7ac]'),0x10016a54:('mov','dword ptr [esi + 0xcec], eax'),0x10016a5a:('je','0x10016e4d'),0x10016a64:('call','0x1000f300')}.items():self.assertEqual(c[p],op)
if __name__=='__main__':unittest.main()
