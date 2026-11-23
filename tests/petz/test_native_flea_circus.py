"""Original Flea Circus complete bodies, inheritance, RNG gates and artwork."""
import hashlib,os,struct,unittest
from pathlib import Path
import pefile
from capstone import Cs,CS_ARCH_X86,CS_MODE_32
from server.petz.assets import PeFile
from tools.petz.assets.source import game_file
BODIES={0x1110:(231,'76f637bbdf878f2199811112a9cf34286afe2f5eb73211d469b568f63bb69501'),0x1200:(43,'18c29f2be81ee4c177f0c8346026b79a2e006fe4a35ef9b33bdd2b6ae278661e'),0x1230:(148,'4d4ff3665d4b42aceebf5940d1184d2e4776dacca55a78c75792cd80de7012d8'),0x12d0:(137,'d9d7ac2dde2e13d6d9976ce2675c98c59176d9967e694a9c81d0d1a40cf529d6'),0x1360:(403,'7a18540f255333c132699268169d285fd18af5caace8b5c978090ee86c2caea8'),0x1530:(158,'c779bde11be7c922dfc34c7658cf8ce89bdfd4d9d0b6acc07f274d6395adee48')}
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR for original evidence')
class FleaCircusSource(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  cls.path=game_file('Resource/Toyz/Flea Circus.toy');cls.p=pefile.PE(data=cls.path.read_bytes());cls.exe=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));cls.md=Cs(CS_ARCH_X86,CS_MODE_32)
 def code(self,r):return {i.address:f'{i.mnemonic} {i.op_str}'.strip() for i in self.md.disasm(self.p.get_data(r,BODIES[r][0]),r)}
 def test_original_complete_bodies_and_instruction_boundaries(self):
  self.assertEqual(hashlib.sha256(self.path.read_bytes()).hexdigest(),'9b6cdd5b5286f6b8b0a0c3b36ad17a14d4bfaf4e71887a3437dcbd71890af549')
  self.assertEqual(hashlib.sha256(self.exe.__data__).hexdigest(),'908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab')
  self.assertEqual(hashlib.sha256(self.p.get_data(0x1000,3587)).hexdigest(),'df9a8067d6f64efa68e505f8639d305eb1e8a1ba0f9ed0cb255b277690aa2900')
  for r,(n,digest)in BODIES.items():
   with self.subTest(rva=hex(r)):
    b=self.p.get_data(r,n);self.assertEqual(hashlib.sha256(b).hexdigest(),digest);rows=list(self.md.disasm(b,r));self.assertEqual(rows[-1].mnemonic,'ret');self.assertEqual(rows[-1].address+rows[-1].size,r+n)
 def test_every_root_and_host_virtual_inherits_exact_toy_body_except_three_overrides(self):
  imports={x.address:x for d in self.p.DIRECTORY_ENTRY_IMPORT for x in d.imports};exports={x.ordinal:x.address+0x400000 for x in self.exe.DIRECTORY_ENTRY_EXPORT.symbols}
  for table,base,length,overrides in [(0x24a0,0x5ab954,0x2ec,{0:0x1200,0x2e4:0x12d0}),(0x246c,0x5ab920,0x30,{8:0x1360})]:
   for slot in range(0,length,4):
    with self.subTest(table=hex(table),slot=hex(slot)):
     target=self.p.get_dword_at_rva(table+slot)
     if slot in overrides:self.assertEqual(target,0x10000000+overrides[slot]);continue
     thunk=self.p.get_data(target-0x10000000,6);self.assertEqual(thunk[:2],b'\xff\x25');self.assertEqual(exports[imports[struct.unpack('<I',thunk[2:])[0]].ordinal],self.exe.get_dword_at_rva(base+slot-0x400000))
  self.assertEqual(struct.unpack('<2i',self.p.get_data(0x2794,8)),(-0x130,0x3c68-0x130));self.assertEqual(struct.unpack('<2i',self.p.get_data(0x278c,8)),(-4,0x3c68-0x3434))
 def test_clock_rng_captures_exact_properties_and_frame_layout(self):
  code=self.code(0x1360)
  for address,expected in {0x1360:'sub esp, 0x114',0x136c:'call dword ptr [0x10002378]',0x1372:'mov edi, dword ptr [ebp + 0x7f4]',0x1386:'lea edx, [esp + 0x24]',0x1419:'mov byte ptr [ebp + 0x237], al',0x145d:'call dword ptr [0x10002374]',0x1463:'mov eax, dword ptr [eax + 0x368]',0x1469:'mov ecx, 0x14',0x1475:'mov edi, dword ptr [0x10002010]',0x1481:'mov ecx, 0x64',0x1488:'cmp edx, 1',0x148d:'mov ebx, dword ptr [ebp - 0x3430]',0x149d:'push ecx',0x14a0:'call edi',0x14a6:'mov ecx, 3',0x14b5:'call dword ptr [ebx + 0x2a4]',0x14bb:'mov ecx, dword ptr [ebp + 0x7f4]',0x14c1:'mov esi, dword ptr [0x10002370]'}.items():self.assertEqual(code[address],expected)
  self.assertEqual([code[r]for r in [0x14c7,0x14d4,0x14e1]],['push 0x10003198','push 0x10003198','push 0x100031b0'])
  props=self.code(0x12d0);self.assertEqual(props[0x1313],'mov edi, dword ptr [0x10002010]');self.assertEqual(props[0x1319],'mov ebx, dword ptr [esi]');self.assertEqual(props[0x1336],'mov ebx, dword ptr [esi]');self.assertEqual(props[0x1356],'ret 8')
  for op in ['push 0x3b','push 4','push 7','push 0x64','add edx, 0x28','add edx, 0x1c']:self.assertIn(op,props.values())
 def test_constructor_and_destructor_eh_cleanup_and_actual_film_groups(self):
  for info,table,action in [(0x29d8,0x29f8,0x1dc0),(0x2a00,0x2a20,0x1df0)]:
   self.assertEqual(struct.unpack('<3I',self.p.get_data(info,12)),(0x19930520,1,0x10000000+table));self.assertEqual(struct.unpack('<iI',self.p.get_data(table,8)),(-1,0x10000000+action))
  self.assertEqual(self.p.get_data(0x1df0,9),bytes.fromhex('8b4df0ff255c230010'))
  ctor=self.code(0x1110);self.assertEqual(ctor[0x1125],'sub esp, 8');self.assertEqual(ctor[0x1183],'mov eax, dword ptr [esi + 0x130]');self.assertEqual(ctor[0x11de],'mov dword ptr [esi + 0x366c], 5')
  dtor=self.code(0x1230);self.assertEqual(dtor[0x1245],'push ecx');self.assertEqual(dtor[0x1298],'call dword ptr [eax]');self.assertEqual(dtor[0x129a],'mov dword ptr [esi + 0x3c60], 0');self.assertEqual(dtor[0x12ae],'call dword ptr [0x1000235c]')
  p=PeFile(self.path);sprite=p.get('SPR','FLEA_X1');count=struct.unpack_from('<I',sprite)[0];base=4+count*4;groups=[]
  for i in range(count):
   at=base+struct.unpack_from('<I',sprite,4+i*4)[0];n=sprite[at];groups.append((sprite[at+1:at+1+n].decode(),struct.unpack_from('<I',sprite,at+n+6)[0]))
  self.assertEqual(groups,[('GrabbedA',1),('RestingA',1),('DroppedA',21),('AnimatingA',41)])
  for r,s in [(0x3198,b'AnimatingA\0'),(0x31a4,b'GrabbedA\0'),(0x31b0,b'RestingA\0')]:self.assertEqual(self.p.get_data(r,len(s)),s)
if __name__=='__main__':unittest.main()
