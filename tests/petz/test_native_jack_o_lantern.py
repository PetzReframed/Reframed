"""Original Jack O'Lantern complete native bodies and behavioral contracts."""
import hashlib,os,struct,unittest
from pathlib import Path
import pefile
from capstone import Cs,CS_ARCH_X86,CS_MODE_32
from server.petz.assets import PeFile
from tools.petz.assets.source import game_file
BODIES={4368: (231, '762a2ff56ad820628cfec48b22af59f081ae9dc769a95fa30391b8554ca27856'), 4608: (43, '33169a684c50c6cd2725c5fd402256092cb851bbc79400511b801973d188360e'), 4656: (148, '06bc88324e38ec47a9d8f43163c1fc24a8b2eaaf45a06bf02d5c852f67c8b9c1'), 4816: (358, 'b241b6a5aab3c0652b178f0e189e5e0dce4c518d6879cd509b57a60261d7a45b'), 5184: (683, '0bd72576a9f9c54282da80c05cc4269c07182520c37de62c65edd2c60cc403e5'), 5872: (403, '8accf63a7d970065d0dd141bf9cba82448d0da48addb240da9aecec74e3b6989'), 6288: (2174, 'f3274fbb70d0bce1ff2175b2e305845c4965b67148a3cd3f05df7354fbd45ed2'), 8592: (144, '26fcc5523bf27a49e43f6a6039a71e09e5c418a82d590e458191e08159bdf634'), 8736: (44, '8989446913a61b9accb28eae038bce66f0ef96e108aa5349b1648f84cff3b423'), 8784: (158, 'b836a51cad4bd090f3a39cc2809ab5d15de416a48fd0fd01037c1896aee143bd'), 9248: (106, '81b942557608d967bb499f6d4353359a1166897a34b58846969d4b802a718aec'), 9616: (361, 'f10401c656293253c1f8dbe01abd0f85cfa38b0231624727597b465c0604f827')}
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR for original evidence')
class JackOLanternSource(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  cls.path=game_file('Resource/Toyz')/"Jack O'Lantern.toy";cls.p=pefile.PE(data=cls.path.read_bytes());cls.exe=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));cls.md=Cs(CS_ARCH_X86,CS_MODE_32)
 def code(self,r):return {i.address:f'{i.mnemonic} {i.op_str}'.strip() for i in self.md.disasm(self.p.get_data(r,BODIES[r][0]),r)}
 def test_original_complete_bodies(self):
  self.assertEqual(hashlib.sha256(self.path.read_bytes()).hexdigest(),'59b817249e88868fc71fa7cb98e0a26475933cb9527090ccfd250018a4bc5235')
  self.assertEqual(hashlib.sha256(self.exe.__data__).hexdigest(),'908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab')
  self.assertEqual(hashlib.sha256(self.p.get_data(0x1000,8786)).hexdigest(),'a4063bd56b4375d3c9fd48b4ac13165110e1091ed314643847a48ae05df856eb')
  for r,(n,digest)in BODIES.items():
   with self.subTest(rva=hex(r)):
    raw=self.p.get_data(r,n);self.assertEqual(hashlib.sha256(raw).hexdigest(),digest);code=list(self.md.disasm(raw,r));self.assertEqual(code[-1].mnemonic,'ret');self.assertEqual(code[-1].address+code[-1].size,r+n)
 def test_exact_virtual_inheritance_and_factory(self):
  imports={x.address:x for d in self.p.DIRECTORY_ENTRY_IMPORT for x in d.imports};exports={x.ordinal:x.address+0x400000 for x in self.exe.DIRECTORY_ENTRY_EXPORT.symbols}
  self.assertEqual(exports[imports[0x10004374].ordinal],0x66a810)
  for table,base,length,overrides in [(0x44f0,0x5ab954,0x2f0,{0:0x1200,0x2a8:0x16f0,0x2e4:0x12d0,0x2ec:0x1890}),(0x44bc,0x5ab920,0x30,{8:0x1440})]:
   for slot in range(0,length,4):
    with self.subTest(table=hex(table),slot=hex(slot)):
     target=self.p.get_dword_at_rva(table+slot)
     if slot in overrides:self.assertEqual(target,0x10000000+overrides[slot]);continue
     thunk=self.p.get_data(target-0x10000000,6);self.assertEqual(thunk[:2],b'\xff\x25');self.assertEqual(exports[imports[struct.unpack('<I',thunk[2:])[0]].ordinal],self.exe.get_dword_at_rva(base+slot-0x400000))
  self.assertEqual(struct.unpack('<2i',self.p.get_data(0x47e8,8)),(-0x130,0x3c70-0x130));self.assertEqual(struct.unpack('<2i',self.p.get_data(0x47e0,8)),(-4,0x3c70-0x3434))
  self.assertEqual(struct.unpack('<5I',self.p.get_data(0x22f0,20)),tuple(0x10000000+x for x in[0x226e,0x2293,0x2293,0x2293,0x22b4]));self.assertEqual(self.code(0x2250)[0x226e],'push 0x3c7c')
 def test_host_order_delayed_sounds_and_pet_proximity(self):
  c=self.code(0x1440)
  for r,s in {0x1455:'sub esp, 0x38',0x1462:'call dword ptr [0x10004390]',0x1482:'jg 0x14b1',0x1490:'call dword ptr [edx + 0x21c]',0x14cb:'add ecx, 0x14',0x1539:'add ecx, 0x28',0x15a8:'mov ecx, 0x258',0x14f2:'mov ebx, dword ptr [edi]',0x14ff:'call ebp',0x151b:'call dword ptr [ebx + 0x2a4]',0x160b:'mov ecx, dword ptr [0x10004374]',0x1617:'mov eax, dword ptr [ecx + 0x10]',0x1680:'call dword ptr [edx + 0x314]',0x1686:'cmp eax, 0xc8',0x168b:'jge 0x169b',0x1695:'call dword ptr [eax + 0x2a8]',0x16be:'mov dword ptr [esp + 0x18], ebp',0x16d2:'call dword ptr [edx + 0x1f8]'}.items():self.assertEqual(c[r],s)
  self.assertEqual(self.p.get_data(0x6570,9),b'RestingA\0');self.assertEqual(self.p.get_data(0x657c,9),b'GrabbedA\0')
 def test_foley_cooldown_scare_and_callback_capture(self):
  c=self.code(0x16f0)
  for r,s in {0x16f0:'sub esp, 0x3c',0x1735:'add ecx, 0x64',0x173a:'jle 0x17f9',0x1762:'mov dword ptr [esi + 0x3c68], eax',0x1770:'mov byte ptr [esi + 0x3c6c], al',0x1778:'mov edi, dword ptr [esi]',0x1782:'call dword ptr [0x10004010]',0x1797:'add eax, 0xa',0x17f3:'call dword ptr [eax + 0x2ec]',0x1802:'call dword ptr [0x10004398]',0x185e:'mov byte ptr [esi + 0x3c6c], 0',0x1865:'call dword ptr [eax + 0x2ec]'}.items():self.assertEqual(c[r],s)
 def test_pet_reaction_exact_gates_goal_switch_and_parameters(self):
  c=self.code(0x1890)
  for r,s in {0x18a5:'sub esp, 0x6c8',0x18eb:'mov ecx, dword ptr [0x10004374]',0x18f7:'mov eax, dword ptr [ecx + 0x10]',0x1979:'call dword ptr [edx + 0x10]',0x198b:'cmp byte ptr [edi + 0x3e0c], bl',0x199d:'cmp byte ptr [eax + 0x20], 1',0x19aa:'cmp dword ptr [ecx + 0x38], 0x63',0x19b8:'call dword ptr [edx + 0x47c]',0x19c6:'cmp word ptr [edi + 0x4900], -1',0x19db:'call dword ptr [eax + 0x414]',0x19e1:'cmp eax, 0x4b',0x19e8:'mov ebp, dword ptr [esi]',0x19f1:'call dword ptr [edx + 0x410]',0x19fa:'call dword ptr [ebp + 0x2b8]',0x1d37:'call dword ptr [0x100043a8]',0x1fbb:'call dword ptr [edx + 0x3a0]',0x202b:'add eax, 0x63',0x2036:'push 6',0x2051:'call dword ptr [edx + 0x14]'}.items():self.assertEqual(c[r],s)
  cases={i+9:self.p.get_data(0x2128+i,1)[0]for i in range(97)if self.p.get_data(0x2128+i,1)[0]!=5};self.assertEqual(cases,{9:0,28:1,47:2,92:3,105:4})
  self.assertEqual(struct.unpack('<6I',self.p.get_data(0x2110,24)),tuple(0x10000000+x for x in[0x1ce4,0x1b46,0x1c16,0x1e91,0x1a78,0x20c3]))
  self.assertEqual(c[0x1ea1],'add edx, 0x1fe');self.assertEqual(c[0x1e9e],'and edx, 0xffffffdb');self.assertEqual(c[0x1b49],'push 0x96');self.assertEqual(c[0x1b47],'push 1')
 def test_exception_unwind_and_actual_artwork(self):
  for info,count,actions in[(0x4b10,1,[0x3000]),(0x4b38,1,[0x3030]),(0x4b60,3,[0x3050,0x3058,0x3061]),(0x4b98,34,None)]:
   magic,n,table=struct.unpack('<3I',self.p.get_data(info,12));self.assertEqual((magic,n),(0x19930520,count));rows=[struct.unpack('<iI',self.p.get_data(table-0x10000000+i*8,8))for i in range(count)];self.assertEqual(rows[0][0],-1)
   if actions:self.assertEqual([a for _,a in rows],[0x10000000+a for a in actions])
   else:self.assertEqual([parent for parent,_ in rows],[-1,0,0,0,0,0,5,0,0,0,9,0,0,0,13,0,0,0,0,0,0,0,21,0,0,0,25,26,27,0,0,0,0,0])
  sprite=PeFile(self.path).get('SPR','JACK_X1');count=struct.unpack_from('<I',sprite)[0];base=4+count*4;groups=[]
  for i in range(count):
   at=base+struct.unpack_from('<I',sprite,4+i*4)[0];n=sprite[at];groups.append((sprite[at+1:at+1+n].decode(),struct.unpack_from('<I',sprite,at+n+6)[0]))
  self.assertEqual(groups,[('GrabbedA',15),('DroppedA',7),('RestingA',15),('RestingB',15)])
if __name__=='__main__':unittest.main()
