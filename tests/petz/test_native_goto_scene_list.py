import os, unittest
from pathlib import Path
from hashlib import sha256
import pefile
from capstone import Cs,CS_ARCH_X86,CS_MODE_32
from tests.petz.native_dialog_geometry import _parse

@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original EXE required')
class GotoSceneListEvidence(unittest.TestCase):
 @classmethod
 def setUpClass(cls):cls.pe=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));cls.md=Cs(CS_ARCH_X86,CS_MODE_32)
 def ins(self,a,n):return {i.address:(i.mnemonic,i.op_str) for i in self.md.disasm(self.pe.get_data(a-0x400000,n),a)}
 def test_complete_original_wrapper_and_procedure(self):
  for a,n,digest in [(0x410f00,127,'96bf68b1d7da9183a2e18abd375bae14b74ac61bfad74c7eb431658f511e0a1e'),(0x410410,2791,'3404ede98ce2be2f52607163275979025bdf9c34eb416b31fcb42a7cba295b44'),(0x406c9b,230,'c89bd0f46aec97691e47ad98d1c9ccedfa2f343aeef115c1b53b925dbb79ed7d'),(0x407aa0,220,'de50d9b4cb44ee47adbb22f216f1aeed149f745d4196c9732a4a8122ba3b1df7')]:self.assertEqual(sha256(self.pe.get_data(a-0x400000,n)).hexdigest(),digest)
  w=self.ins(0x410f00,127)
  for a,op in {0x410f05:('mov','ecx, dword ptr [eax + 0x550]'),0x410f0d:('jne','0x410f7e'),0x410f43:('push','0x410410'),0x410f54:('push','0xd7'),0x410f65:('call','dword ptr [0x5a75b4]'),0x410f7b:('dec','ecx')}.items():self.assertEqual(w[a],op)
 def test_original_filters_and_selection(self):
  b=self.ins(0x410410,2791)
  for a,op in {0x410ade:('cmp','eax, 0x2cea'),0x410ae9:('cmp','eax, 0x2ede'),0x410af4:('cmp','eax, 0x36ae'),0x410b24:('call','0x4bb460'),0x410b9d:('call','0x463fe0'),0x410c48:('call','dword ptr [edx + 0xc8]'),0x410c8c:('test','al, 0x20'),0x410c90:('test','al, 0x40'),0x410dbb:('call','0x47b130'),0x410e0d:('test','byte ptr [ebx + 0x314], 0x60'),0x410e23:('call','dword ptr [0x5a7170]'),0x410e5e:('call','0x47b0a0'),0x4109d2:('cmp','eax, -1'),0x4109f4:('cmp','eax, -1'),0x410a4f:('call','0x4ced30'),0x410a6c:('call','0x4ceb10')}.items():
   if a==0x410e23:self.assertEqual(b[a][0],'call')
   else:self.assertEqual(b[a],op,hex(a))
  self.assertEqual(b[0x41090e],('mov','edi, dword ptr [esi + 8]'));self.assertEqual(b[0x410911],('mov','dword ptr [esi + 8], 0x2af8'));self.assertEqual(b[0x410924],('mov','dword ptr [esi + 8], edi'))
  self.assertEqual(b[0x410958],('sub','ecx, 2'))
 def test_original_resource215_is_unsorted_variable_owner_draw(self):
  entry=next(e for k in self.pe.DIRECTORY_ENTRY_RESOURCE.entries if k.id==5 for e in k.directory.entries if e.id==215).directory.entries[0].data.struct
  raw=self.pe.get_data(entry.OffsetToData,entry.Size);self.assertEqual((entry.OffsetToData,entry.Size),(8410800,212));self.assertEqual(sha256(raw).hexdigest(),'02c2c00d613fb5d53204dad88f5044ef9244d810eadb5e962f7dbc62961a84ec')
  d=_parse(raw);self.assertEqual(d['size'],(199,222));self.assertEqual([(c['id'],c['class']) for c in d['controls']],[(1,128),(2,128),(1256,131)])
  box=d['controls'][2];self.assertEqual(box['style'],0x50a00061);self.assertEqual(box['rect'],(5,8,187,181));self.assertTrue(box['style']&0x20);self.assertFalse(box['style']&0x112)


 def test_shared_scene_label_scratch_has_exact_static_extent(self):
  raw=self.pe.get_data(0x25887c,0x100)
  self.assertEqual(len(raw),0x100);self.assertEqual(raw,bytes(0x100))
  body=self.pe.get_data(0x10410,2791)
  self.assertEqual(body.count((0x65887c).to_bytes(4,'little')),6)
  # The next original global is the independent certificate-font handle.
  self.assertIn((0x65897c).to_bytes(4,'little'),self.pe.get_data(0xa480,0x2d0))

 def test_original_owner_draw_leaks_fresh_icon_and_helper_does_not_consume_it(self):
  # The browser deliberately repairs this omission immediately after407aa0 returns.
  draw=self.ins(0x41046c,0x410862-0x41046c)
  for a,op in {0x4104a6:('call','0x4ce6c0'),0x4104ab:('mov','edi, eax'),0x41052b:('push','edi'),0x410538:('call','0x407aa0'),0x410568:('mov','edi, dword ptr [0x5a74a0]'),0x4106a3:('mov','edi, dword ptr [0x5a74a0]'),0x41064c:('mov','edi, dword ptr [0x5a70bc]'),0x410653:('call','edi'),0x410688:('call','dword ptr [0x5a7068]'),0x41068f:('call','edi')}.items():self.assertEqual(draw[a],op)
  # Its sole DeleteObject import is used for selected-row pens, after SelectObject.
  self.assertEqual([a for a,(_,op) in draw.items() if '0x5a70bc' in op],[0x41064c])
  helper=self.ins(0x407aa0,220)
  self.assertFalse(any('0x5a70bc' in op for _,op in helper.values()))
  self.assertEqual(helper[0x407b67],('call','ebp'));self.assertEqual(helper[0x407b6a],('call','dword ptr [0x5a70b4]'))
  imports={i.address:i.name for e in self.pe.DIRECTORY_ENTRY_IMPORT for i in e.imports}
  self.assertEqual(imports[0x5a70bc],b'DeleteObject');self.assertEqual(imports[0x5a70b4],b'DeleteDC');self.assertEqual(imports[0x5a7060],b'CreateDIBitmap')
  self.assertEqual(self.ins(0x4ce6c0,0x190)[0x4ce840],('call','dword ptr [eax + 0x38]'))
  self.assertEqual(self.ins(0x4b0900,0xa5)[0x4b0984],('call','0x460110'))
  self.assertEqual(self.ins(0x460110,0xc3)[0x4601a8],('call','dword ptr [0x5a7060]'))
