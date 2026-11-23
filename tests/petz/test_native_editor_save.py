"""Original Editor save, scene stream, header and the reached wizard commands.

Pins the bodies ported in web/petz/native-editor-save.js, native-smart-message-box.js
and the WM_COMMAND/page rows added to native-editor-dialog.js against the
verified Editor.env, Petz 5.exe and (when present) the system MSVCIRT.dll.
"""
from pathlib import Path
from hashlib import sha256
import os,struct,unittest
import pefile
from capstone import Cs,CS_ARCH_X86,CS_MODE_32

ROOT=Path(os.environ.get('PETZ_GAME_DIR',''))

def strings(exe,ids):
 out={}
 for t in exe.DIRECTORY_ENTRY_RESOURCE.entries:
  if t.id!=6:continue
  for b in t.directory.entries:
   for l in b.directory.entries:
    data=exe.get_data(l.data.struct.OffsetToData,l.data.struct.Size);o=0
    for i in range(16):
     n=struct.unpack_from('<H',data,o)[0];s=data[o+2:o+2+2*n].decode('utf-16le');o+=2+2*n
     if (b.id-1)*16+i in ids:out[(b.id-1)*16+i]=s
 return out

@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR for original evidence')
class EditorSaveEvidence(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  cls.editor=pefile.PE(str(ROOT/'Resource/Area/Editor.env'));cls.exe=pefile.PE(str(ROOT/'Petz 5.exe'));cls.md=Cs(CS_ARCH_X86,CS_MODE_32)
  exports={e.ordinal:(e.name or b'').decode() for e in cls.exe.DIRECTORY_ENTRY_EXPORT.symbols}
  cls.imports={i.address:(i.name.decode() if i.name else exports[i.ordinal]) for d in cls.editor.DIRECTORY_ENTRY_IMPORT for i in d.imports}
 def asm(self,r,n):return {i.address:(i.mnemonic,i.op_str) for i in self.md.disasm(self.editor.get_data(r,n),0x10000000+r)}
 def test_complete_bodies(self):
  for r,n,h in [(0x10550,0x8a2,'1eff46bafbd3d35fe9946f5adb18a9a8fe1aa8d9841c2a47fe08ae3d1c223fb7'),(0xcd50,0x88b,'d9a78f2ca86f3eb66bfb6b0206e10f9a68d2729a49753cf0d75f89bce112d1a1'),(0xd670,0x1ba,'3de4387930920588dc1622a875cb6ad1c93db8ae42c9f70f286168eb935eeeca'),(0x1380,0x42,'ccda9f8b0926dd75e41b4401d2753fb16bf2cfb311b62575047be5f537bbadf2'),(0x18340,0x3a,'2bb13006340281cc9bd24963ee541aa67420b79d0629a200c7810bb598f8575c'),(0xd5e0,0x5a,'84ed166bfa43335026302006eaa810a0dda7e83bb4cd23df257b7dcb3ba29c1b')]:
   self.assertEqual(sha256(self.editor.get_data(r,n)).hexdigest(),h,hex(r))
  self.assertEqual(sha256(self.exe.get_data(0x1df0,0xf1)).hexdigest(),'e522e42f5b3be5c63c46a84d174012a17c0a4dc60cc5eb9d867a8028c08d3cef')
 def test_save_order_file_modes_and_messages(self):
  a=self.asm(0x10550,0x8a2)
  for p,op in {0x100105ae:('call','dword ptr [0x1001d70c]'),0x100105bb:('push','0x2030'),0x100105c0:('push','0x1f45'),0x100105c5:('push','0x1f44'),0x1001061b:('mov','ecx, dword ptr [esi + 0xfb0]'),0x10010623:('call','dword ptr [0x1001d098]'),0x100106a2:('push','-0x63'),0x100106c1:('push','0x10024d8c'),0x100106d7:('push','0x10024d84'),0x100106f5:('push','0xa1'),0x10010715:('cmp','dword ptr [eax + 0x4c], -1'),0x1001077b:('call','0x1000d830'),0x10010780:('mov','ecx, dword ptr [esi + 0xcd4]'),0x100107ab:('push','0x2004'),0x100107c4:('cmp','eax, 7'),0x100109fd:('push','0xc350'),0x10010a30:('call','dword ptr [0x1001d148]'),0x10010a3d:('call','dword ptr [edx + 8]'),0x10010a4f:('call','0x1000cd50'),0x10010a6f:('push','0x82'),0x10010a92:('cmp','dword ptr [eax + 0x4c], ebx'),0x10010ab5:('push','0x1f4b'),0x10010b36:('call','dword ptr [0x1001d050]'),0x10010b6a:('call','dword ptr [0x1001d064]'),0x10010b76:('call','dword ptr [0x1001d068]'),0x10010b85:('call','dword ptr [0x1001d14c]'),0x10010b98:('call','dword ptr [0x1001d150]'),0x10010bd9:('call','dword ptr [edx + 0x98]'),0x10010be5:('call','0x1001aa6e'),0x10010bf1:('call','dword ptr [0x1001d160]'),0x10010c18:('push','0x204b'),0x10010c57:('push','0x1f4c'),0x10010c67:('mov','byte ptr [esi + 0xce4], 1')}.items():self.assertEqual(a[p],op,hex(p))
  # The serialized buffer is frozen by str() and never unfrozen (bug-fix record).
  self.assertFalse(any(m=='call' and o=='dword ptr [0x1001d0bc]' for m,o in a.values()))
  for addr,name in {0x1001d70c:'?GetDlgItemTextA@mystring@@QAEXPAUHWND__@@H@Z',0x1001d098:'strpbrk',0x1001d148:'?XLock@XMemory@@QAEPAX_N0@Z',0x1001d14c:'?GetArea@Oberon@@QBEPAVArea@@PBD@Z',0x1001d150:'?RemArea@Oberon@@QAEAAVArea@@PBD@Z',0x1001d160:'?BuildGotoMenu@WinMenu@@QAEXXZ',0x1001d19c:'?SmartMessageBox@WarnErr@@SAHPAUHWND__@@HHIZZ',0x1001d050:'?str@strstreambuf@@QAEPADXZ',0x1001d06c:'??0ofstream@@QAE@PBDHH@Z',0x1001d030:'??0ifstream@@QAE@PBDHH@Z',0x1001d5ac:'?StreamOut@mystring@@QBEXAAVostream@@@Z',0x1001d158:'?Find@UserAreaFindFiles@@QAEXXZ',0x1001d0ac:'rand'}.items():self.assertEqual(self.imports[addr],name)
  self.assertEqual(self.editor.get_data(0x24d84,24),b'.env\0\0\0\0\\Resource\\Area\\\0')
  self.assertEqual(self.editor.get_data(0x24cbc,40),b'Playscene Editor (c) 2002 Ubi Soft Inc.\0')
  self.assertEqual(self.editor.get_data(0x24cac,13),b'done\0\0\0\0more\0')
  # Area+98 is the custom-scene factory1000bdc0.
  self.assertEqual(struct.unpack('<I',self.editor.get_data(0x202dc+0x98,4))[0],0x1000bdc0)
  catches=self.asm(0x10cf4,0x80)
  for p,v in {0x10010d09:'eax, 0x3f',0x10010d0e:'eax, 0x40',0x10010d13:'eax, 0x41',0x10010d18:'eax, 6',0x10010d1d:'eax, 0xe'}.items():self.assertEqual(catches[p],('cmp',v))
 def test_overwrite_removes_registry_then_deletes_only_editor_area(self):
  self.assertEqual(sha256(self.exe.get_data(0xcd710,0x227)).hexdigest(),'47071081b6248324215168893f8aed168dff14f44d62a63df38f92bea3fb4064')
  r={i.address:(i.mnemonic,i.op_str) for i in self.md.disasm(self.exe.get_data(0xcd710,0x227),0x4cd710)}
  for at,op in {0x4cd754:('call','0x47b130'),0x4cd800:('cmp','edi, eax'),0x4cd806:('mov','dword ptr [esi + 4], eax'),0x4cd818:('call','dword ptr [edx + 8]'),0x4cd834:('mov','eax, dword ptr [esi + 8]'),0x4cd841:('call','0x463ff0'),0x4cd858:('call','0x4cf1a0'),0x4cd877:('call','0x4cf150'),0x4cd90f:('call','dword ptr [edx + 8]'),0x4cd91d:('call','0x463fe0')}.items():self.assertEqual(r[at],op,hex(at))
  a=self.asm(0x10b8f,0x50)
  for at,op in {0x10010b98:('call','dword ptr [0x1001d150]'),0x10010ba5:('mov','ebx, eax'),0x10010baf:('call','0x10019d5a'),0x10010bb9:('je','0x10010bd2'),0x10010bc2:('push','1'),0x10010bcf:('call','dword ptr [edx + 8]'),0x10010bd9:('call','dword ptr [edx + 0x98]')}.items():self.assertEqual(a[at],op,hex(at))
  self.assertEqual(self.editor.get_data(0x246a0,11),b'.?AVArea@@\0');self.assertEqual(self.editor.get_data(0x246b8,18),b'.?AVArea_Editor@@\0')
 def test_stream_and_header_layout(self):
  a=self.asm(0xcd50,0x88b)
  for p,op in {0x1000cda2:('lea','ecx, [ebx + 0xca0]'),0x1000cda8:('call','0x1000d670'),0x1000cdb3:('lea','edx, [ebx + 0xce4]'),0x1000cdc7:('lea','ecx, [ebx + 0xd40]'),0x1000cdcf:('lea','ecx, [ebx + 0xce8]'),0x1000cdd8:('lea','ebp, [ebx + 0xc84]'),0x1000ce11:('call','0x10018340'),0x1000ce16:('lea','ebp, [ebx + 0xc80]'),0x1000ce2b:('lea','ecx, [ebx + 0xcec]'),0x1000ce41:('call','dword ptr [edx + 0x2dc]'),0x1000cff9:('call','dword ptr [edx + 0x318]'),0x1000d038:('call','dword ptr [eax + 0x31c]'),0x1000d053:('lea','ebp, [eax + 0xd48]'),0x1000d094:('lea','edx, [ebx + 0xd74]'),0x1000d14b:('push','0x10024cb4'),0x1000d52b:('push','0x10024cac')}.items():self.assertEqual(a[p],op,hex(p))
  h=self.asm(0xd670,0x1ba)
  for p,op in {0x1000d6a1:('mov','dword ptr [esp + 0x1c], 0x5000000'),0x1000d6ab:('push','0x10024cbc'),0x1000d6cf:('lea','ecx, [ebp + 4]'),0x1000d6ef:('add','eax, 0x240'),0x1000d7b9:('lea','ecx, [ebp + 8]'),0x1000d7c5:('mov','eax, dword ptr [ebp + 0x34]'),0x1000d7cc:('mov','ebx, dword ptr [0x1001d0ac]'),0x1000d7db:('call','dword ptr [0x1001d01c]')}.items():self.assertEqual(h[p],op,hex(p))
  o=self.asm(0x1380,0x42)
  for p,op in {0x10001392:('lea','edi, [esi + 0x3c68]'),0x1000139f:('mov','ecx, dword ptr [esi + 0x3c64]'),0x100013a5:('shl','eax, 3'),0x100013ae:('add','esi, 0x3cb4'),0x100013b4:('push','1')}.items():self.assertEqual(o[p],op)
  for slot in(0x1001dce0,0x1001d950):self.assertEqual(struct.unpack('<I',self.editor.get_data(slot-0x10000000+0x2dc,4))[0],0x10001380)
 def test_wizard_commands_and_page_rows(self):
  a=self.asm(0x15c30,0x13e0)
  for p,op in {0x10015eb8:('cmp','edi, 0x53fc'),0x10015ec0:('cmp','edi, 0x5411'),0x10015ef0:('push','0x1f54'),0x10015eff:('cmp','eax, 6'),0x10015f07:('call','0x1000ff00'),0x10016010:('mov','byte ptr [0x10024ed4], 1'),0x10016033:('call','dword ptr [0x1001d6d8]'),0x1001604f:('call','0x10010550'),0x10016065:('mov','byte ptr [0x10024ed4], 0'),0x100166d3:('mov','byte ptr [esi + 0xc8c], cl'),0x100166ef:('push','0x36'),0x100166f1:('call','dword ptr [0x1001d114]'),0x10016811:('mov','byte ptr [esi + 0xc8d], al')}.items():self.assertEqual(a[p],op,hex(p))
  self.assertEqual(self.imports[0x1001d114],'?PushEventToAllPetz@@YAXW4EventName@@PAVAlpoSprite@@11@Z');self.assertEqual(self.imports[0x1001d6d8],'?SetInstData@CDataFile@@QBEXPBDPBXKK@Z')
  self.assertEqual(self.editor.get_data(0x24154,4),struct.pack('<I',struct.unpack('<I',self.editor.get_data(0x24154,4))[0]))
  key=struct.unpack('<I',self.editor.get_data(0x24154,4))[0]-0x10000000;self.assertEqual(self.editor.get_data(key,26),b'Playscene Editor Advanced\0')
  table=struct.unpack('<21I',self.editor.get_data(0x11c7c,84));self.assertEqual([table[i] for i in(9,10,19,20)],[0x10011aa7,0x10011acb,0x10011c12,0x10011c5f])
  p=self.asm(0x11aa7,0x1d6)
  for at,op in {0x10011aaf:('cmp','cl, 1'),0x10011ab6:('push','0x4d2'),0x10011abe:('cmp','dword ptr [esi + 0xdd4], 0xb'),0x10011ad9:('push','0x4e6'),0x10011c1f:('push','0x4f5'),0x10011c3e:('add','eax, 0x240'),0x10011c4f:('push','0x4bb'),0x10011c5f:('mov','ecx, dword ptr [esi + 0xdbc]')}.items():self.assertEqual(p[at],op,hex(at))
 def test_original_message_texts(self):
  s=strings(self.exe,{0x1f44,0x1f45,0x1f46,0x1f47,0x1f4c,0x1f4d,0x1f54,0x1f55,0x204b})
  self.assertEqual(s[0x1f44],'You must give your playscene a name before you can save it');self.assertEqual(s[0x1f45],'Name Your Playscene')
  self.assertEqual(s[0x1f46],"The name '%s' is already taken.  Do you want to overwrite this file?");self.assertEqual(s[0x1f47],'Duplicate Name')
  self.assertEqual(s[0x1f4c],"Your playscene '%s' has been saved.  \n\r\n\rTo use your new playscene, select it from the 'Go To' menu on the upper left corner of the supply shelf");self.assertEqual(s[0x1f4d],'Playscene Saved')
  self.assertEqual(s[0x204b],"Editing Playscene:  '%s'");self.assertEqual(s[0x1f55],'Playscene NOT Saved')
 def test_smart_message_box_order(self):
  a={i.address:(i.mnemonic,i.op_str) for i in self.md.disasm(self.exe.get_data(0x1df0,0xf1),0x401df0)}
  calls=[op for _,(m,op) in sorted(a.items()) if m=='call']
  self.assertEqual(calls.count('dword ptr [0x5a7520]'),1);self.assertEqual(a[0x401eda],('add','esp, 0x500'))
 @unittest.skipUnless(Path(r'C:\Windows\SysWOW64\msvcirt.dll').is_file(),'x86 MSVCIRT.dll')
 def test_msvcirt_setbuf_keeps_only_nonzero_size(self):
  m=pefile.PE(r'C:\Windows\SysWOW64\msvcirt.dll');e={s.name:s.address for s in m.DIRECTORY_ENTRY_EXPORT.symbols if s.name}
  r=e[b'?setbuf@strstreambuf@@UAEPAVstreambuf@@PADH@Z'];ops=[(i.mnemonic,i.op_str) for i in self.md.disasm(m.get_data(r,0x13),0)]
  self.assertEqual(ops[3:8],[('mov','eax, dword ptr [ebp + 0xc]'),('test','eax, eax'),('je','0xf'),('mov','dword ptr [ecx + 0x50], eax'),('mov','eax, ecx')])
if __name__=='__main__':unittest.main()
