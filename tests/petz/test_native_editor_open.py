"""Original Editor opening a playscene and the wizard state kept between entries.

Pins the bodies ported in web/petz/native-editor-open.js (1000fc80, 100101a0 with its
catch, 1000d910, Restore's 1000cc1e..1000ccdb with its catch, 1000ca80) and the
Outline StreamIn 100013d0 in native-editor-outline.js against the verified
Editor.env and (when present) the system MSVCIRT.dll.
"""
from pathlib import Path
from hashlib import sha256
import os,struct,unittest
import pefile
from capstone import Cs,CS_ARCH_X86,CS_MODE_32

ROOT=Path(os.environ.get('PETZ_GAME_DIR',''))
BASE=0x10000000

@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR for original evidence')
class EditorOpenEvidence(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  cls.editor=pefile.PE(str(ROOT/'Resource/Area/Editor.env'));cls.exe=pefile.PE(str(ROOT/'Petz 5.exe'));cls.md=Cs(CS_ARCH_X86,CS_MODE_32)
  exports={e.ordinal:(e.name or b'').decode() for e in cls.exe.DIRECTORY_ENTRY_EXPORT.symbols}
  cls.imports={i.address:(i.name.decode() if i.name else exports[i.ordinal]) for d in cls.editor.DIRECTORY_ENTRY_IMPORT for i in d.imports}
 def data(self,a,n):return self.editor.get_data(a-BASE,n)
 def asm(self,a,n):return {i.address:(i.mnemonic,i.op_str) for i in self.md.disasm(self.data(a,n),a)}
 def dword(self,a):return struct.unpack('<I',self.data(a,4))[0]
 def catches(self,handler):
  info=int(next(self.md.disasm(self.data(handler,5),handler)).op_str.split(', ')[1],16)
  _,_,_,count,table=struct.unpack('<5I',self.data(info,20));out=[]
  for t in range(count):
   low,high,_,n,rows=struct.unpack('<iiiiI',self.data(table+20*t,20))
   for c in range(n):
    _,kind,_,fn=struct.unpack('<IIiI',self.data(rows+16*c,16));out.append((low,high,self.data(kind+8,16).split(b'\0')[0],fn))
  return out
 def test_complete_bodies(self):
  for a,n,h in [(0x1000fc80,0xe2,'4307a8d3e2cd856ebe6580ba2be7b7dc7fb4bf66b5405530f31d37d95b9442a0'),(0x100101a0,0x288,'e628412c38fe34c762fc656fd348b50e1be28bcd8a381fc5f4203d36f3981c20'),(0x1000d910,0xb5f,'990fbd0c5c81e5c1e6286da88a11ba775d6bc3c7ba97fcfca62a6c9431fde027'),(0x1000cba0,0x1a2,'c81e46e7ebe5fb8eb41f382f09b55ba30da1707ebb1ea23b3d483fad105ffe32'),(0x1000ca80,0x119,'e86547e520800b953158ce331c243914ae3020dd05f8c076cfd9a63051e3d7ba'),(0x100013d0,0xcd,'367ff386ff234b2ef2bee327b342bd5190aedd1ee047425811547da3d17f01ec'),(0x10018110,0x123,'66a567abe1820cc589370e8d023427e628eae9e9760159f3780fe5d12ae65f0a'),(0x100192a0,0x71,'f2d7f96524a3eb4e75f9815cbe7cd962159282770eb92e2224b31a0cd48f90db'),(0x1000f2f0,8,'3d2eb243435bb54e684e3dd60163b0819f9522d2e2c25bc37c21a7e1cdfd8124')]:
   self.assertEqual(sha256(self.data(a,n)).hexdigest(),h,hex(a))
 def test_imports_and_strings(self):
  for a,name in {0x1001d7ac:'SendDlgItemMessageA',0x1001d0c8:'_stricmp',0x1001d6bc:'??4mystring@@QAEAAV0@PBD@Z',0x1001d1b0:'?PetzNew@@YAPAXI@Z',0x1001d1ac:'?PetzDelete@@YAXPAX@Z',0x1001d030:'??0ifstream@@QAE@PBDHH@Z',0x1001d060:'?read@istream@@QAEAAV1@PADH@Z',0x1001d59c:'?StreamIn@mystring@@QAEXAAVistream@@@Z',0x1001d590:'?StreamIn@XMemory@@QAEXAAVistream@@@Z',0x1001d03c:'??0istrstream@@QAE@PADH@Z',0x1001d04c:'??0ostrstream@@QAE@XZ',0x1001d050:'?str@strstreambuf@@QAEPADXZ',0x1001d054:'??1ostrstream@@UAE@XZ',0x1001d6c0:'?GetInstData@CDataFile@@QBE_NPBDPAXKK_N@Z',0x1001d6d8:'?SetInstData@CDataFile@@QBEXPBDPBXKK@Z',0x1001d710:'?SetInstCString@CDataFile@@QBEXPBD0@Z',0x1001d734:'?GetInstCString@CDataFile@@QBE_NPBDPADI_N@Z',0x1001d09c:'sscanf'}.items():self.assertEqual(self.imports[a],name,hex(a))
  for pointer,text in {0x10024158:b'Playscene Editor State Size\0',0x1002415c:b'Playscene Editor State Data\0',0x10024160:b'Playscene Wiz Page\0',0x10024164:b'Playscene Editor Name\0'}.items():self.assertEqual(self.data(self.dword(pointer),len(text)),text)
  self.assertEqual(self.data(0x10024cac,13),b'done\0\0\0\0more\0');self.assertEqual(self.data(0x10024d80,4),b'%ld\0');self.assertEqual(self.data(0x10024f50,1),b'\0')
  # Both Outline tables: +2e0 StreamIn100013d0; the Editor Area's +9c is1000f2f0 (push0; call backdrop1000f300).
  for table in(0x1001dce0,0x1001d950):self.assertEqual(self.dword(table+0x2e0),0x100013d0)
  self.assertEqual(self.dword(0x100202dc+0x9c),0x1000f2f0);self.assertEqual(list(self.asm(0x1000f2f0,8).values())[:2],[('push','0'),('call','0x1000f300')])
 def test_selection(self):
  a=self.asm(0x1000fc80,0xe2)
  for p,op in {0x1000fc96:('push','0x147'),0x1000fca7:('jne','0x1000fcd4'),0x1000fcc0:('call','0x10014cd0'),0x1000fcc5:('push','0x10024f50'),0x1000fcdd:('push','0x149'),0x1000fcea:('inc','eax'),0x1000fcff:('push','0x148'),0x1000fd30:('push','1'),0x1000fd34:('call','0x100101a0'),0x1000fd47:('call','dword ptr [edx + 0x9c]'),0x1000fd56:('call','0x1000fea0'),0x1000fd5f:('ret','0xc')}.items():self.assertEqual(a[p],op,hex(p))
 def test_open_and_its_catch(self):
  a=self.asm(0x100101a0,0x288)
  for p,op in {0x100101cc:('cmp','byte ptr [eax], 0'),0x100101ee:('push','0x10024d8c'),0x1001020b:('push','0x10024d84'),0x10010226:('push','0xa1'),0x1001023d:('call','0x10014cd0'),0x10010253:('call','0x1000d910'),0x10010260:('cmp','eax, 9'),0x100102ae:('push','0x118b'),0x100102de:('cmp','eax, 1'),0x100102f0:('push','0x10024d80'),0x1001030d:('cmp','eax, 0x2dc6c0'),0x1001032d:('call','dword ptr [edx + 0x300]'),0x10010336:('mov','byte ptr [esi + 0xce4], bl'),0x100103c1:('push','0x1194'),0x100103f8:('push','0x1198')}.items():self.assertEqual(a[p],op,hex(p))
  self.assertEqual(self.catches(0x1001bbf5),[(2,2,b'.?AW4ErrorType@@',0x1001025d)])
 def test_reader_layout(self):
  a=self.asm(0x1000d910,0xb5f)
  for p,op in {0x1000d933:('lea','ecx, [ebx + 0xca0]'),0x1000d93d:('mov','byte ptr [ebx + 0xf44], 0'),0x1000d944:('call','0x1000d830'),0x1000d94f:('lea','eax, [ebx + 0xce4]'),0x1000d963:('lea','ecx, [ebx + 0xd40]'),0x1000d96c:('lea','ecx, [ebx + 0xce8]'),0x1000d974:('lea','edi, [ebx + 0xc84]'),0x1000d9be:('call','0x10018110'),0x1000d9f2:('lea','edi, [ebx + 0xc80]'),0x1000da07:('lea','eax, [ebx + 0xcec]'),0x1000da1d:('call','dword ptr [edx + 0x2e0]'),0x1000da2c:('mov','dword ptr [esp + 0x44], 0xffffffff'),0x1000da98:('cmp','eax, dword ptr [ebx + 0xcf8]'),0x1000dace:('push','0xdf7'),0x1000db75:('cmp','eax, dword ptr [ebx + 0xd04]'),0x1000dce3:('cmp','eax, dword ptr [ebx + 0xd10]'),0x1000ddf2:('cmp','ecx, dword ptr [ebx + 0xd1c]'),0x1000debe:('call','dword ptr [edx + 0x314]'),0x1000decd:('cmp','eax, dword ptr [ebx + 0xd34]'),0x1000df98:('call','dword ptr [edx + 0x318]'),0x1000dfa7:('cmp','eax, dword ptr [ebx + 0xd28]'),0x1000e00e:('lea','edi, [ebx + 0xd44]'),0x1000e014:('mov','dword ptr [esp + 0x18], 4'),0x1000e062:('push','0x10'),0x1000e064:('add','eax, 0xd74'),0x1000e06e:('mov','al, byte ptr [esp + 0x40]'),0x1000e074:('jne','0x1000e44f'),0x1000e092:('lea','ecx, [edx + 0xd9c]'),0x1000e0c9:('mov','esi, 0x10024cb4'),0x1000e0fd:('mov','esi, 0x10024cac'),0x1000e12f:('jne','0x1000e3d9'),0x1000e167:('jne','0x1000e439'),0x1000e407:('push','0xe42'),0x1000e456:('mov','byte ptr [ecx + 0xf44], 1'),0x1000e46c:('ret','8')}.items():self.assertEqual(a[p],op,hex(p))
  # Object constructors per vector; counts are compared after their rows are read.
  self.assertEqual([op for p,(m,op) in sorted(a.items()) if m=='call' and op in('0x10007a80','0x10004980','0x100041f0','0x10003e20','0x10008190','0x10005820')],['0x10007a80','0x10004980','0x100041f0','0x10003e20','0x10008190','0x10005820'])
 def test_outline_stream_in(self):
  a=self.asm(0x100013d0,0xcd)
  for p,op in {0x100013e6:('lea','esi, [ebx + 0x3c64]'),0x10001429:('call','0x100192a0'),0x10001453:('rep stosb','byte ptr es:[edi], al'),0x10001463:('mov','dword ptr [esi + 4], ebp'),0x10001471:('lea','edx, [ebx + 0x3cb4]'),0x10001487:('call','dword ptr [esi + 0x2fc]'),0x10001490:('call','dword ptr [esi + 0x2c]'),0x1000149a:('ret','4')}.items():self.assertEqual(a[p],op,hex(p))
 def test_restore_positive_branch_and_catch(self):
  a=self.asm(0x1000cba0,0x1a2)
  for p,op in {0x1000cc0e:('call','0x10014cd0'),0x1000cc18:('jle','0x1000ccdc'),0x1000cc1f:('call','dword ptr [0x1001d1b0]'),0x1000cc43:('call','ebx'),0x1000cc48:('push','1'),0x1000cc4f:('call','dword ptr [0x1001d03c]'),0x1000cc58:('push','1'),0x1000cc68:('call','0x1000d910'),0x1000cc8d:('call','0x10014cd0'),0x1000ccb3:('call','dword ptr [edx + 0x300]'),0x1000ccba:('call','dword ptr [0x1001d1ac]'),0x1000ccf7:('call','dword ptr [0x1001d734]'),0x1000cd2f:('call','ebx')}.items():self.assertEqual(a[p],op,hex(p))
  self.assertEqual(self.catches(0x1001b9b9),[(1,1,b'.?AW4ErrorType@@',0x1000cc6f)])
 def test_exit_state_save(self):
  a=self.asm(0x1000ca80,0x119)
  for p,op in {0x1000caa8:('cmp','eax, 0x16'),0x1000cab9:('call','dword ptr [0x1001d04c]'),0x1000cac3:('push','1'),0x1000cad0:('call','0x1000cd50'),0x1000cae2:('call','dword ptr [0x1001d050]'),0x1000caf4:('call','dword ptr [eax + 0xc]'),0x1000cb24:('call','esi'),0x1000cb3a:('call','esi'),0x1000cb4e:('call','esi'),0x1000cb64:('call','dword ptr [0x1001d710]'),0x1000cb76:('call','dword ptr [0x1001d054]')}.items():self.assertEqual(a[p],op,hex(p))
  # str() freezes the buffer and freeze(0) (MSVCIRT import1001d0bc) is never called: the copy leaks (bug fix).
  self.assertFalse(any(m=='call' and o=='dword ptr [0x1001d0bc]' for m,o in a.values()))
 @unittest.skipUnless(Path(r'C:\Windows\SysWOW64\msvcirt.dll').is_file(),'x86 MSVCIRT.dll')
 def test_msvcirt_default_strstreambuf_is_dynamic_with_increment_one(self):
  m=pefile.PE(r'C:\Windows\SysWOW64\msvcirt.dll');e={s.name:s.address for s in m.DIRECTORY_ENTRY_EXPORT.symbols if s.name}
  r=e[b'??0strstreambuf@@QAE@XZ'];ops=[(i.mnemonic,i.op_str) for i in self.md.disasm(m.get_data(r,0x30),0)]
  self.assertEqual(ops[8:13],[('xor','eax, eax'),('mov','dword ptr [esi], 0x10001094'),('inc','eax'),('mov','dword ptr [esi + 0x4c], eax'),('mov','dword ptr [esi + 0x50], eax')])
if __name__=='__main__':unittest.main()
