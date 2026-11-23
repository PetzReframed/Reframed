"""Complete original Editor page/title bodies and reached CString resource constructor."""
from pathlib import Path
from hashlib import sha256
import os,struct,unittest
import pefile
from capstone import Cs,CS_ARCH_X86,CS_MODE_32
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR for original evidence')
class EditorPageEvidence(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  root=Path(os.environ['PETZ_GAME_DIR']);cls.editor=pefile.PE(str(root/'Resource/Area/Editor.env'));cls.exe=pefile.PE(str(root/'Petz 5.exe'));cls.md=Cs(CS_ARCH_X86,CS_MODE_32)
 def asm(self,p,r,n,base):return {i.address:(i.mnemonic,i.op_str) for i in self.md.disasm(p.get_data(r,n),base+r)}
 def test_complete_bodies(self):
  for p,r,n,h in [(self.editor,0xff00,641,'6b751cb11fc2bfc09de82e1b366104bb1389a2f1eaa1ac136e64156bfee75460'),(self.editor,0xfea0,92,'610c57d71de638e1d02591fa92edf40a365a9f2169dcea948ef72acc52741667'),(self.exe,0x90f90,271,'8b6a2ddf921718c8ce73948c4fb6975184970ac670fa60977249b52efefecaed')]:self.assertEqual(sha256(p.get_data(r,n)).hexdigest(),h)
 def test_page_captures_positioning_and_publication_order(self):
  a=self.asm(self.editor,0xff00,641,0x10000000)
  for p,op in {0x1000ff00:('sub','esp, 0x30'),0x1000ff36:('mov','edi, dword ptr [0x1001d70c]'),0x1000ff5c:('call','edi'),0x1000ff88:('cmp','eax, 0x16'),0x1000fffb:('mov','ebp, dword ptr [0x1001d4d8]'),0x10010002:('push','0x10017010'),0x10010015:('mov','ax, word ptr [esi + 0xdd4]'),0x10010021:('and','eax, 0xffff'),0x10010030:('call','dword ptr [0x1001d7bc]'),0x1001003b:('call','0x1000fea0'),0x100100d5:('call','ebp'),0x100100ec:('call','ebp'),0x10010104:('call','dword ptr [0x1001d7b8]'),0x1001010d:('call','dword ptr [0x1001d7b4]'),0x10010160:('call','dword ptr [0x1001d7a0]'),0x10010172:('mov','dword ptr [esi + 0xf60], edi')}.items():self.assertEqual(a[p],op)
 def test_title_and_resource_constructor_ownership(self):
  a=self.asm(self.editor,0xfea0,92,0x10000000)
  self.assertEqual(a[0x1000fec7],('push','0x204b'))
  self.assertEqual(a[0x1000fecd],('call','dword ptr [0x1001d164]'))
  self.assertEqual(a[0x1000fee0],('call','dword ptr [0x1001d7b0]'));self.assertEqual(a[0x1000feef],('call','dword ptr [0x1001d1ac]'))
  b=self.asm(self.exe,0x90f90,271,0x400000)
  for p,op in {0x490f90:('sub','esp, 0x600'),0x490fa8:('mov','dword ptr [ebx], 0'),0x490fc5:('call','dword ptr [0x5a7524]'),0x490fcd:('jle','0x491021'),0x490fdd:('call','0x463ff0'),0x491034:('call','dword ptr [0x5a7348]'),0x49104b:('call','0x463ff0'),0x491082:('call','0x463fe0'),0x491091:('mov','dword ptr [ebx], ebp')}.items():self.assertEqual(b[p],op)
 def test_original_title_format_resource(self):
  t=next(e for e in self.exe.DIRECTORY_ENTRY_RESOURCE.entries if e.id==6);entry=next(e for e in t.directory.entries if e.id==(0x204b>>4)+1);d=entry.directory.entries[0].data.struct;b=self.exe.get_data(d.OffsetToData,d.Size);o=0
  for i in range((0x204b&15)+1):
   n=struct.unpack_from('<H',b,o)[0];o+=2;s=b[o:o+n*2].decode('utf-16-le');o+=n*2
  self.assertEqual(s,"Editing Playscene:  '%s'")
if __name__=='__main__':unittest.main()
