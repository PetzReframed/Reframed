"""Original P4 Skateboard bodies, tables and explicit named P4-to-P5 ABI evidence."""
import hashlib,os,re,struct,unittest
from pathlib import Path
import pefile
from capstone import Cs,CS_ARCH_X86,CS_MODE_32
from tools.petz.assets.source import game_file
ROOT=Path(__file__).resolve().parents[2]
P3=Path(os.environ.get('PETZ3_GAME_DIR',''))/'Petz 3.exe';P4=Path(os.environ.get('PETZ4_GAME_DIR',''))/'Petz 4.exe';P5=Path(os.environ.get('PETZ_GAME_DIR',''))/'Petz 5.exe'
SHA='f1948be33c213bb1f250add9936f6b4c8c0e75bdd2a9eb19b82f6386248ea176'
BODIES=[(0x1000,23,'c755c4f054e21dfa3a55a48a524efdf5b28c801507fef501c6518766998e8ff9'),(0x1020,23,'bc8a98dc264eca21db9f8ac2d19b80a0ab44688ca58a862bc6eb4cae803d7f3b'),(0x1040,23,'aa4c02a9214841efb50a514a3337303035b5e16744357576def46320561a8ebb'),(0x1060,19,'5485d1dea2d458851d9ebe913c779e68c604789c3b2847bd94e479824850d1ec'),(0x1080,19,'6d149c435c33897c1e2823bf8161de7442f11d8f297b5a7556064564ca8a3873'),(0x10a0,19,'d654cfa4c5e90e7cb174d7e0041ebdb592435166ca3ec4b3c01785af01ebde26'),(0x10c0,19,'912b4d31b80ab549ff2f27c603d57f4cadf99b29e1e6c7d471c2c816a20941db'),(0x10e0,253,'35902dd42c4a135526084bd3f25e83fa096b29ecfc43bc16c623eac2058fb4b7'),(0x11e0,43,'ac138e49c60e2a70f84af3d64c345f312c2d8ebfe632af848d5ad177eda4e4ba'),(0x1210,148,'0246689f3787b9f7304b54ba9c90b6c640ce1eef22121494c19ceba5ac32ea68'),(0x12b0,489,'8a57b61a64a23ce2ae70c0c70ee3d7f3fb58ecab445d0d13d04c1b08d753d7ef'),(0x14a0,32,'e2b0deb4850de0cfadff767d47c33be400472c9f67af9c55fa012c081eb03738'),(0x14c0,511,'c4446fcec63f210afea675d15e6b2dba24f457df2df14ff769c2857a18f65432'),(0x16c0,12,'e342021ec3033cd8af1c28dac4b34d893b09950285cbe3b6ad787d7a482e8ae5'),(0x16d0,87,'67f2f090fb9c576180462df4f027b5151b5f46375ee326faaecf575677b08340'),(0x1730,31,'7a70128b60c9565635a75995b39b489652bf9563553750da663c4bdb1d952697'),(0x1750,12,'dab143409d5120e32af40b3e6290da0d683c693ead1d874f6d86201d6893d047'),(0x1760,87,'bace69f70ca6925bfebe9d65fced9b038fbccd0e5574b3fbf409072ec6d63fbb'),(0x17c0,31,'7a70128b60c9565635a75995b39b489652bf9563553750da663c4bdb1d952697'),(0x17e0,46,'d9384bd62f08578181fa334461697c05d2d63ea2c516924311fd7ee57eb2add0'),(0x1810,87,'921548efc5e77e79b19f7dc4fc743863da835a0ba0b3570f6790f4298f831ed1'),(0x1870,31,'8c0581bcfec7ea863a4fdbc731f6a1a39ed29ed77ae0d42b3f5dcbb930cf79b0'),(0x1890,420,'94b555913e7a76d666d0c1acad0ed48b8049f8f0e51671dcd896cfe50b7520e3'),(0x1a40,147,'8284b6255747d2e749933788063a23c17578675eedde79bccbb2de756e2a10fe'),(0x1ae0,195,'586bf015894bd63053e9247e9ccd567fc959f9f3339bb9e904a48f28bb66cfca'),(0x1bb0,309,'8f04250685506ae1464e790885823fc16d6962dfa5d5b16dda0d12217883d9df'),(0x1cf0,206,'8abae8f772cd93c9ad80cee53a846f36ea02717af4678f91344cd0d18ad0ffc4'),(0x1dc0,208,'ac1578c513bfba5889dbac66d945e7c3024b9a64ec7c2f6c353a1c389517731c'),(0x1eb0,456,'9c2e0e18d56bda0f8d58e19063b1803bdb9729b6448bee88e693b86df57d785c'),(0x2080,1400,'40a768c67bea15a6bf5a2ad6c41971e1fe3cf7d2b27cb349081625d6b05495c2'),(0x2600,222,'0856bdc626230fe4353d0b3fae8a8ce7c36d3ddd204602c48afffa3b167c61eb'),(0x26e0,561,'2022b8664cf3d5617ac134dc9c1aa05b76cd021c03c5618b3880e7e36150eca7'),(0x2940,117,'9c6cf14cf9bd18aab92bb454bf26513a23f70588bd97f291ce0f4b414fadf8ba'),(0x29c0,1516,'35034b374f9d8adf60d5dc075bbe6af0bd9c555cf2be75543bfc8d5067461619'),(0x2fb0,44,'31b8415e0685a9405cff1cc0d21a8f1919c8e0678c6569fe300d6a1e7c05c929'),(0x2fe0,158,'76e8e9892076d6b13b80b62bae2860529e6b6211d8f42a09b2dc381273010b6f'),(0x30a0,32,'f63e1708130a97c740e6b4ada61744f5e2d8203819b0336dc994e0caf28d228d'),(0x30c0,33,'12d6b2e344584b34e9b633ccd9f763ac64f529adf648d054ec56dda170e7f385'),(0x30f0,13,'f841d889746b896c4efc8c8ed914732df69a54235a34ba9d276744e5666a6fb1'),(0x3100,6,'4baff71a76436641f443b6fc286cf087f605cceeadd6344347c42a0e36e4f19f'),(0x3110,27,'6424f8dd44e52e27a05ed0d22870188b016b79a8ddbbc8e588ba90699fd989b0'),(0x3130,1,'ae3f4619b0413d70d3004b9131c3752153074e45725be13b9a148978895e359e'),(0x3140,47,'558a62d3bd2326bacaa1217da4350c0d49b7428bc53103eff579d988bce3245e'),(0x3170,75,'a704f40939c187063bebeb3e2fcb5bca50b2b0a602c61612241d23aed18b3743'),(0x31c0,42,'8ff6d4f51fb1d4346dc8b26a7956f608d30baf35b1a057d9d67f514aabfd91d1'),(0x31f0,31,'50e73531d2f050570cd9e726dfbba5123100c4d7528685eba2dd4169f9beee91'),(0x3210,17,'4210be50542a465e077636554709b37a123ee63ab35e682091aa0b4270354d4c'),(0x3230,117,'9c5ae73f4eb38021927f5946d099ab30545eba0da496c4ae1801c5d93c6bc5c3'),(0x32b0,361,'c2f8311c76170539b09da4aab8331acdde8bf008295139b0e4766307b78bcfab'),(0x3420,31,'d0c5cf39f65976d852f2133bfac291f382bcf66ec48d5808134d15e4baf20ad6'),(0x3440,88,'2e4d844d5c56da9adafcb16933d2015f5d14ab171184041d487ed75f833bbaea'),(0x34a0,40,'e05fe99679e52adbed26a486997a389c82cff1ee10e45e5147f66cd78bd8cf72'),(0x34d0,55,'c12e675e11a3c53f5188939762f1554dfbf615dddfc100a96a14364ef868b2d0'),(0x3510,11,'6da92baeccc3397c0125ce6b97d8b0ce5ee37ed35b1f8068462b9fcdf5940971'),(0x3520,11,'fda00cd29ae90ac7a2134e7cfec1679b5176827db3d6a93619d25123a210aaa4'),(0x3530,8,'499acc898335771468ca73ea215a2a0b04301db00691db4cb05c3b50c92107ae')]
# FuncInfo: magic, maximum state, unwind map; then (toState, funclet) rows.
EH={0x4d28:[(-1,0x3ba0)],0x4d50:[(-1,0x3bd0)],0x4d78:[(-1,0x3bf0),(-1,0x3bfe)],0x4da8:[(-1,0x3c20),(-1,0x3c28),(-1,0x3c30)],0x4de0:[(-1,0x3c50)],0x4e08:[(-1,0x3c70)],0x4e30:[(-1,0x3c90)],0x4e58:[(-1,0x3cb0),(0,0x3cb8),(0,0x3cc1)],0x4e90:[(-1,0x3ce0),(-1,0x3ce9),(1,0x3cf1),(1,0x3cfa),(3,0x3d11),(-1,0x3d3a),(-1,0x3d43),(-1,0x3d29),(-1,0x3d32),(-1,0x3d4b),(-1,0x3d54)],0x4f08:[(-1,0x3d70)]}
OVERRIDES={0:0x11e0,0x19c:0x1a40,0x1a0:0x1ae0,0x1f0:0x1eb0,0x204:0x1bb0,0x2ac:0x1dc0,0x2e4:0x12b0,0x2e8:0x14c0}
# P4 Pet slots used by the Dogbed-identical behavior and the Skateboard state.
PET={0x45c:0x47c,0x460:0x480,0x7d8:0x7e8,0x35c:0x358,0x280:0x27c,0x7e0:0x7f0,0x7e4:0x7f4,0x2f0:0x2ec,0x340:0x33c,0x72c:0x740,0x6a4:0x6b8,0x8a4:0x8a8,0x84:0x84,0x8b4:0x8b8,0x818:0x81c,0x484:0x4a0,0x31c:0x318,0x378:0x374,0x174:0x174,0x21c:0x218,0x164:0x164,0x3b4:0x3b0,0x418:0x414,0x3ac:0x3a8,0x90:0x90,0xe8:0xe8,0xf8:0xf8,0x34:0x34,0x38:0x38,0x18c:0x18c,0x20:0x20,0x28:0x28,0x10:0x10,0x134:0x134}
def norm(text):return re.sub(r'0x1000[0-9a-f]{4}','L',text)
class LegacySkateboardSource(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  cls.path=game_file('Resource/Toyz/Skateboard.toy');cls.pe=pefile.PE(data=cls.path.read_bytes());cls.md=Cs(CS_ARCH_X86,CS_MODE_32)
  cls.dogbed=pefile.PE(data=game_file('Resource/Toyz/Dogbed.toy').read_bytes())
 def need(self,*paths):
  for p in paths:
   if not p.exists():self.skipTest(f'{p} unavailable')
 def rows(self,pe,rva,n,base=0x10000000):return [(i.address,f'{i.mnemonic} {i.op_str}'.strip())for i in self.md.disasm(pe.get_data(rva,n),base+rva)]
 def imports(self,pe=None):
  pe=pe or self.pe;p4=pefile.PE(str(P4),fast_load=True);p4.parse_data_directories(directories=[0]);names={x.ordinal:x.name for x in p4.DIRECTORY_ENTRY_EXPORT.symbols}
  return {x.address:(x.name or names[x.ordinal]).decode()for d in pe.DIRECTORY_ENTRY_IMPORT for x in d.imports}
 def slot_name(self,pe,root,slot,iat):
  v=pe.get_dword_at_rva(root+slot)-0x10000000;b=pe.get_data(v,6)
  return iat[struct.unpack('<I',b[2:])[0]] if b[:2]==b'\xff\x25' else v
 def test_move_reads_all_four_numeric_shell_viewport_edges(self):
  # P4 Move1890 copies the playpen DWORDs before its strict outside test.
  expected={0x190a:'81c2ac020000',0x1912:'8b2f',0x1914:'3bc5',0x1916:'8b5704',0x191d:'8b5708',0x1924:'8b7f0c',0x192b:'7c08',0x192d:'3bca',0x192f:'0f8ed7000000'}
  for r,code in expected.items():self.assertEqual(self.pe.get_data(r,len(bytes.fromhex(code))).hex(),code,hex(r))
 def test_original_identity_complete_bodies_and_unwind_maps(self):
  self.assertEqual(hashlib.sha256(self.path.read_bytes()).hexdigest(),SHA);self.assertEqual(self.pe.FILE_HEADER.TimeDateStamp,0x389878ab)
  self.assertEqual(self.pe.get_dword_at_rva(0x6164),0x44000004)
  for r,n,h in BODIES:
   with self.subTest(rva=hex(r)):
    code=self.pe.get_data(r,n);self.assertEqual(hashlib.sha256(code).hexdigest(),h);last=list(self.md.disasm(code,0x10000000+r))[-1];self.assertIn(last.mnemonic,('ret','jmp'));self.assertEqual(last.address+last.size,0x10000000+r+n)
  for info,rows in EH.items():
   self.assertEqual(struct.unpack('<3I',self.pe.get_data(info,12))[:2],(0x19930520,len(rows)))
   unwind=self.pe.get_dword_at_rva(info+8)-0x10000000
   self.assertEqual([struct.unpack('<iI',self.pe.get_data(unwind+8*i,8))for i in range(len(rows))],[(s,0x10000000+t)for s,t in rows])
  # Frames: state36, foley60, move40, Host update20, properties64, resources0x204.
  for rva,code in [(0x29c0,'83ec24'),(0x1dc4,'83ec3c'),(0x1890,'83ec28'),(0x1cf0,'83ec14'),(0x14d9,'83ec40'),(0x12c5,'81ec04020000')]:self.assertEqual(self.pe.get_data(rva,len(code)//2).hex(),code)
 def test_tables_vbases_factory_and_installed_p4_toy_layout(self):
  self.need(P4);p=self.pe;iat=self.imports();p4=pefile.PE(str(P4))
  for slot,target in OVERRIDES.items():self.assertEqual(p.get_dword_at_rva(0x4508+slot),0x10000000+target)
  self.assertEqual(p.get_dword_at_rva(0x44d4+8),0x10001cf0);self.assertEqual(p.get_data(0x2ffe,5),bytes.fromhex('68a43c0000'))
  self.assertEqual(struct.unpack('<2i',p.get_data(0x4800,8)),(-0x130,0x3c98-0x130));self.assertEqual(struct.unpack('<2i',p.get_data(0x47f8,8)),(-4,0x3c98-0x3434))
  self.assertEqual([p.get_dword_at_rva(0x3080+4*i)for i in range(5)],[0x10002ffe,0x10003023,0x10003023,0x10003023,0x10003044]);self.assertEqual(p.get_data(0x303c,6),bytes.fromhex('c706ac480010'))
  # Every inherited root/Host/member/head slot names the installed P4 ToySprite table entry.
  exports={}
  for x in p4.DIRECTORY_ENTRY_EXPORT.symbols:
   if x.name:exports.setdefault(0x400000+x.address,set()).add(x.name.decode())
  for module,exe,count in [(0x4508,0x58f510,0xbc),(0x44d4,0x58f4dc,12),(0x44c4,0x58f4cc,3),(0x44b4,0x58f4bc,2)]:
   for slot in range(0,count*4,4):
    name=self.slot_name(p,module,slot,iat)
    if isinstance(name,str):self.assertIn(name,exports.get(p4.get_dword_at_rva(exe-0x400000+slot),set()),(hex(module),hex(slot)))
  self.assertEqual(p.get_string_at_rva(0x6174),b'Sprite_Skateboard_X1')
 def test_named_p4_to_p5_toy_slots_and_owner_offsets(self):
  self.need(P4,P5);p4=pefile.PE(str(P4));p5=pefile.PE(str(P5))
  def table(pe,root,n):
   out=[];names={}
   for x in pe.DIRECTORY_ENTRY_EXPORT.symbols:
    if x.name:names.setdefault(0x400000+x.address,set()).add(x.name.decode())
   return [names.get(pe.get_dword_at_rva(root-0x400000+4*i),set())for i in range(n)]
  t4,t5=table(p4,0x58f510,0xbc),table(p5,0x5ab954,0xbb)
  for name in ['?RunClicksGrabbed@ToySprite@@UAEXPBD@Z','?RunClicksDropped@ToySprite@@UAEXPBD0@Z','?RunUpdateGrabbed@AlpoSprite@@UAEXXZ','?UpdateFilmstripAndRect@AlpoSprite@@UAEXXZ','?RemInHostExtraCode@ToySprite@@UAEXAAVHost@@PBD1@Z','?ClipToPlaypen@AlpoSprite@@UAEXXZ','?GetGrabable@AlpoSprite@@UBE_NXZ','?SetGrabable@AlpoSprite@@UAE_N_N@Z','?GetGrabbing@AlpoSprite@@UBEPAV1@XZ','?GetSpeed@AlpoSprite@@UAENXZ','?PlaySoundIndex@AlpoSprite@@UBE?AVDxSHandle@@H_NHHH@Z','?PlayFoleySound@AlpoSprite@@UAEXW4EFoleySound@@W4EFlavor@@@Z','?PlaySurfaceContactSound@AlpoSprite@@UAEXXZ','?SmoothPolarOffset@AlpoSprite@@UAEXNN@Z','?InitToyResources@ToySprite@@UAEXXZ']:
   a=[i for i,x in enumerate(t4)if name in x];b=[i for i,x in enumerate(t5)if name in x];self.assertEqual(len(a),1,name);self.assertEqual(b,[a[0]-1],name)
  for name in ['?GetAdjValue@AlpoSprite@@UBEHW4EAdj@@@Z','?SetAdjValue@AlpoSprite@@UAEHW4EAdj@@H@Z','?GetPhysical@AlpoSprite@@UBE_NXZ','?SetPhysical@AlpoSprite@@UAE_N_N@Z','?SetClipable@AlpoSprite@@UAE_N_N@Z','?GetDrawRect@XSprite@@UBEABU?$XTRect@HJ@@XZ','?GetDrawPoint@XSprite@@UBE?AU?$XTPoint@H@@XZ','?SetDrawPoint@AlpoSprite@@UAE?AU?$XTPoint@H@@U2@@Z']:
   a=[i for i,x in enumerate(t4)if name in x];self.assertEqual([i for i,x in enumerate(t5)if name in x],a,name)
  # P4 0x2e8 and P5 0x2e4 are each the final ToySprite slot (InitToy properties).
  stub=lambda pe,root,slot:pe.get_data(pe.get_dword_at_rva(root-0x400000+slot)-0x400000,3).hex()
  self.assertEqual([stub(p4,0x58f510,0x2e8),stub(p4,0x58f510,0x2ec)],['c20800','c3'+stub(p4,0x58f510,0x2ec)[2:]]);self.assertEqual([stub(p5,0x5ab954,0x2e4),stub(p5,0x5ab954,0x2e8)[:2]],['c20800','c3'])
  ex4={x.name:0x400000+x.address for x in p4.DIRECTORY_ENTRY_EXPORT.symbols if x.name};ex5={x.name:0x400000+x.address for x in p5.DIRECTORY_ENTRY_EXPORT.symbols if x.name}
  def code(pe,a,n):return pe.get_data(a-0x400000,n).hex()
  # ToySprite non-virtual tail: P4 vbase3c70, P5 3c68 (-8); speed/angle 3bd8/3be0 -> 3bd0/3bd8.
  self.assertEqual(code(p4,ex4[b'??0ToySprite@@QAE@XZ']+0x2f,6),'8d86703c0000');self.assertEqual(code(p5,ex5[b'??0ToySprite@@QAE@XZ']+0x2f,6),'8d86683c0000')
  for name,a,b in [(b'?GetSpeed@AlpoSprite@@UAENXZ','dd81d83b0000','dd81d03b0000'),(b'?GetAngle@AlpoSprite@@UAENXZ','dd81e03b0000','dd81d83b0000')]:self.assertEqual((code(p4,ex4[name],6),code(p5,ex5[name],6)),(a,b))
  # Film queue P4 film+14 -> P5 film+114; first-frame word P4 film+1a -> P5 film+112.
  self.assertEqual(code(p4,ex4[b'?Reset@Filmstrip@@QAEX_N@Z'],3),'8b4114');self.assertEqual(code(p5,ex5[b'?Reset@Petz5Filmstrip@@QAEX_N@Z'],6),'8b8114010000')
  self.assertEqual(code(p4,ex4[b'?InitToyResources@ToySprite@@UAEXXZ']+0xce,6),'66c7401a0000');self.assertEqual(code(p5,ex5[b'?InitToyResources@ToySprite@@UAEXXZ']+0xce,9),'66c780120100000000')
  # Both ClipToPlaypen bodies read the CShlGlobals playpen rectangle at +2ac.
  self.assertEqual(code(p4,ex4[b'?ClipToPlaypen@AlpoSprite@@UAEXXZ']+0x6c,6),'8b88ac020000');self.assertEqual(code(p5,ex5[b'?ClipToPlaypen@AlpoSprite@@UAEXXZ']+0x9f,6),'8b88ac020000')
  self.assertEqual(p4.get_dword_at_rva(0x19953c+0x6c),0x4ed210);self.assertEqual(p5.get_dword_at_rva(0x1b590c+0xbc),0x4a5b50)
 def test_move_body_is_p5_sled_move_with_named_offset_translation(self):
  sled=P5.parent/'Resource/Toyz/Sled.toy';self.need(sled);s=pefile.PE(str(sled))
  a=[t for _,t in self.rows(self.pe,0x1890,420)];b=[t for _,t in self.rows(s,0x1830,0x1c0)]
  for x,y in [('fld qword ptr [esi + 0x3bd8]','fld qword ptr [esi + 0x3bd0]'),('call dword ptr [edx + 0x21c]','call dword ptr [edx + 0x218]'),('fstp qword ptr [esi + 0x3be0]','fstp qword ptr [esi + 0x3bd8]'),('call dword ptr [ebx + 0x6c]','call dword ptr [ebx + 0xbc]'),('mov ecx, dword ptr [esi + 0x3c2c]','mov ecx, dword ptr [esi + 0x3c24]'),('mov edi, dword ptr [eax + 0x10]','mov edi, dword ptr [edx + 0x10]')]:self.assertIn(x,a);self.assertIn(y,b)
  self.assertIn('add edx, 0x2ac',a);self.assertIn('add eax, 0x2ac',b)
  self.assertEqual(struct.unpack('<d',self.pe.get_data(0x4480,8))+struct.unpack('<d',self.pe.get_data(0x4488,8)),(2.0,10.0));self.assertEqual(struct.unpack('<2d',self.pe.get_data(0x4870,16)),(0.05,0.95))
  self.assertEqual(struct.unpack('<d',self.pe.get_data(0x4468,8))[0],3.141592653589793);self.assertEqual(self.pe.get_data(0x1000,16).hex(),'a168440010'+'8b0d6c440010'+'a3586800'+'10')
  for r,name in [(0x6764,b'MoveL'),(0x675c,b'MoveR'),(0x677c,b'GrabbedLeft'),(0x676c,b'GrabbedRight'),(0x67b4,b'DroppedLeft'),(0x67a4,b'DroppedRight'),(0x6798,b'RestingLeft'),(0x6788,b'RestingRight')]:self.assertEqual(self.pe.get_string_at_rva(r),name)
 def test_pickup_drop_remove_and_resources_are_p4_toysprite_bases_with_direction_names(self):
  self.need(P4);p4=pefile.PE(str(P4));ex={x.name:0x400000+x.address for x in p4.DIRECTORY_ENTRY_EXPORT.symbols if x.name}
  iat=self.imports();names={a:n.decode()for n,a in ex.items()}
  def calls(pe,r,n,base):
   out=set();regs={}
   for _,t in self.rows(pe,r,n,base):
    m=re.match(r'call (?:dword ptr \[(0x[0-9a-f]+)\]|(0x[0-9a-f]+))$',t);v=re.match(r'call dword ptr \[e[a-z]x \+ (0x[0-9a-f]+)\]$',t);g=re.match(r'mov (e[a-z]+), dword ptr \[(0x1000[0-9a-f]{4})\]$',t);c=re.match(r'call (e[a-z]+)$',t)
    if m:out.add(iat[int(m.group(1),16)]if m.group(1)else names[int(m.group(2),16)])
    elif v:out.add(v.group(1))
    elif g and int(g.group(2),16)in iat:regs[g.group(1)]=iat[int(g.group(2),16)]
    elif c:out.add(regs[c.group(1)])
   return out
  # Same base/film/virtual callees; only the default group literal is selected by dir3c94.
  for r,n,name,size,groups in [(0x1a40,147,b'?RunClicksGrabbed@ToySprite@@UAEXPBD@Z',0x7e,['0x1000677c','0x1000676c']),(0x1ae0,195,b'?RunClicksDropped@ToySprite@@UAEXPBD0@Z',0x78,['0x100067b4','0x100067a4','0x10006798','0x10006788']),(0x1bb0,309,b'?RemInHostExtraCode@ToySprite@@UAEXAAVHost@@PBD1@Z',0xf7,['0x1000677c','0x1000676c','0x10006798','0x10006788'])]:
   mine=calls(self.pe,r,n,0x10000000);theirs=calls(p4,ex[name]-0x400000,size,0x400000)
   if r==0x1ae0:theirs.add('0x20c')  # the base false path follows its first return
   self.assertEqual(mine,theirs,name)
   text=' '.join(t for _,t in self.rows(self.pe,r,n));self.assertIn('byte ptr [esi + 0x3c94]',text)
   for g in groups:self.assertIn(g,text)
  r=self.rows(self.pe,0x12b0,489);text=[t for _,t in r]
  for push in ['push 0x10006660','push 0x10006654','push 0x10006640','push 0x10006628','push 0x10006614','push 0x10006600','push 0x3ea','push 0x12c']:self.assertIn(push,text)
  for rva,s in [(0x6660,b'\\Art\\Sprites\\Toyz\\'),(0x6654,b'%s%s\\%s.flm'),(0x6640,b'%s%s\\%s_Away.flm'),(0x6628,b'\\Art\\NewDownloads\\Toyz\\'),(0x6614,b'%s%s\\Sounds_%s.txt'),(0x6600,b'%s%s\\BEvent_%s.txt')]:self.assertEqual(self.pe.get_string_at_rva(rva),s)
  self.assertEqual(text.count('mov dword ptr [edi], 0x1000482c'),2);self.assertEqual(text.count('mov dword ptr [edi + 8], 0x1000480c'),2)
 def test_behavior_bodies_are_dogbed_bodies_except_adjective_and_tail(self):
  def same(r,n,dr,dn,allowed):
   a=[norm(t)for _,t in self.rows(self.pe,r,n)];b=[norm(t)for _,t in self.rows(self.dogbed,dr,dn)]
   self.assertEqual(len(a),len(b));diff=[(x,y)for x,y in zip(a,b)if x!=y];self.assertEqual(diff,allowed)
  same(0x2080,1400,0x1c40,1400,[('cmp eax, 0x4e','cmp eax, 0x53')])
  same(0x2600,222,0x21c0,222,[('cmp eax, 0x4e','cmp eax, 0x53')])
  same(0x26e0,561,0x22a0,561,[])
  same(0x2940,117,0x2500,117,[])
  same(0x32b0,361,0x2c70,361,[])
  for r,d in [(0x16d0,0x1870),(0x1760,0x1900),(0x1810,0x19b0),(0x1730,0x18d0),(0x17c0,0x1960),(0x1870,0x1a10)]:same(r,87 if r in(0x16d0,0x1760,0x1810)else 31,d,87 if d in(0x1870,0x1900,0x19b0)else 31,[])
  # Patch: same body; per-pet clocks/pet/index move 3c7c/3c8c/3c90 -> 3c78/3c88/3c8c.
  a=[norm(t)for _,t in self.rows(self.pe,0x1eb0,456)];b=[norm(t)for _,t in self.rows(self.dogbed,0x1a70,456)]
  self.assertEqual([(x,y)for x,y in zip(a,b)if x!=y],[('mov eax, dword ptr [edi + esi*4 + 0x3c78]','mov eax, dword ptr [edi + esi*4 + 0x3c7c]'),('mov dword ptr [edi + esi*4 + 0x3c78], edx','mov dword ptr [edi + esi*4 + 0x3c7c], edx'),('mov dword ptr [edi + 0x3c88], ebx','mov dword ptr [edi + 0x3c8c], ebx'),('mov dword ptr [edi + 0x3c8c], esi','mov dword ptr [edi + 0x3c90], esi')])
  self.assertEqual([x-0x100026e0 for x in struct.unpack('<9I',self.pe.get_data(0x2914,36))],[x-0x100022a0 for x in struct.unpack('<9I',self.dogbed.get_data(0x24d4,36))])
  self.assertEqual(self.pe.get_data(0x2683,5),self.dogbed.get_data(0x2243,5))
  # Cast typedescs and module reference vtable used by these bodies.
  self.assertEqual(self.pe.get_data(0x29cd,10).hex(),'6810680010'+'33ed68f067')
  self.assertEqual([self.pe.get_dword_at_rva(0x4884+4*i)for i in range(4)][0::2],[0x10003140,0x100031f0])
 def test_state_rounding_and_every_pet_slot_has_a_named_p5_counterpart(self):
  self.need(P4,P5);p4=pefile.PE(str(P4));p5=pefile.PE(str(P5))
  e4={x.address+0x400000:x.name for x in p4.DIRECTORY_ENTRY_EXPORT.symbols if x.name};e5={x.address+0x400000:x.name for x in p5.DIRECTORY_ENTRY_EXPORT.symbols if x.name}
  for before,after in PET.items():self.assertEqual(e4[p4.get_dword_at_rva(0x19bc00+before)],e5[p5.get_dword_at_rva(0x1b7e28+after)],(hex(before),hex(after)))
  rows=self.rows(self.pe,0x29c0,1516);text=[t for _,t in rows]
  used={int(m.group(1),16)for t in text for m in [re.match(r'call dword ptr \[e[a-z]x \+ (0x[0-9a-f]+)\]',t)]if m}
  self.assertEqual(used-set(PET),{0x5c,0x2a8})  # GoalManager SetPlanStepStatus; toy PlaySoundIndex
  # Distance helper3230 matches Dogbed's inline round-half-away: 0 / 0.5 / _ftol.
  self.assertEqual(struct.unpack('<d',self.pe.get_data(0x4898,8))[0],0.0);self.assertEqual(struct.unpack('<d',self.pe.get_data(0x48b8,8))[0],0.5);self.assertEqual(struct.unpack('<d',self.pe.get_data(0x48a0,8))[0],5.0)
  self.assertIn('call 0x10003230',text);self.assertIn('fsqrt',text);self.assertIn('push 0x55',text);self.assertIn('push 0x54',text);self.assertIn('push 0x53',text)
  # Ride kick: target flags off, speed rand%10+20/+10, pi*.95/.05 angle, sound10.
  self.assertEqual(text.count('call dword ptr [edx + 0x2a8]'),1);self.assertEqual(text.count('push 0xa'),4);self.assertEqual(text.count('fmul qword ptr [0x10004878]'),4)
  # GoalManager Pet+3d54 slot5c; Dogbed and Vacuum use this same installed-P4 placement.
  self.assertEqual(text.count('mov esi, dword ptr [esi + 0x3d54]'),2);self.assertIn('mov ecx, dword ptr [esi + 0x3d54]',text)
 def test_descriptor_keys_names_tables_and_collisions(self):
  p=self.pe;self.assertEqual(p.get_data(0x6144,4),struct.pack('<HH',0x4e9f,0x6202));self.assertEqual(p.get_data(0x6144,4),self.dogbed.get_data(0x6144,4))
  for a,name in [(0x61a8,b'skateboard_rideOnSkateboard'),(0x618c,b'skateboard_runAndSlidePlan')]:self.assertEqual(p.get_data(a,len(name)+1),name+b'\0')
  self.assertEqual(struct.unpack('<2I',p.get_data(0x6148,8)),(0x100061a8,0x1000618c))
  for a,values in [(0x485c,[0x1730,0x2600,0x16d0,0x2080]),(0x4848,[0x17c0,0x26e0,0x1760,0x2940]),(0x4838,[0x1870,0x29c0,0x1810])]:self.assertEqual(list(struct.unpack('<'+'I'*len(values),p.get_data(a,len(values)*4))),[x+0x10000000 for x in values])
  text=[t for _,t in self.rows(p,0x14c0,511)]
  for x in ['push 0x4e','push 0xc','push 0x23','push 0x44454620','mov dword ptr [esi + 0x3c70], eax','mov dword ptr [esi + 0x3c74], eax','lea ecx, [esi + 0x3c78]','mov dword ptr [esi + 0x3c88], 0','mov dword ptr [esi + 0x3c8c], 0']:self.assertIn(x,text)
  # The same goal key is Dogbed's; the state key is also P5 Sled's (goal 4e9d).
  sled=P5.parent/'Resource/Toyz/Sled.toy'
  if sled.exists():self.assertEqual(pefile.PE(str(sled)).get_data(0x7144,4),struct.pack('<HH',0x4e9d,0x6202))
 def test_goal_and_state_key_census_and_p4_p5_tag_key_deduplication(self):
  self.need(P4,P5);root=P5.parent/'Resource'
  if not root.exists():self.skipTest('Original Petz 5 resources unavailable')
  p5=pefile.PE(str(P5),fast_load=True);p5.parse_data_directories(directories=[0]);names={x.ordinal:x.name for x in p5.DIRECTORY_ENTRY_EXPORT.symbols}
  codes={'goal':{},'state':{}};seen=set()
  for f in [*game_file('Resource/Toyz').glob('*.toy'),*sorted([*root.rglob('*.toy'),*root.rglob('*.env')])]:
   data=f.read_bytes();key=hashlib.sha256(data).digest()
   if key in seen:continue
   seen.add(key);pe=pefile.PE(data=data,fast_load=True);pe.parse_data_directories(directories=[1])
   ctors={x.address:('goal'if b'??0Goal@@QAE@F'in nm else'state')for d in getattr(pe,'DIRECTORY_ENTRY_IMPORT',[])for x in d.imports for nm in[x.name or names.get(x.ordinal)or b'']if b'??0Goal@@QAE@FPBD'in nm or b'??0State@@QAE@FK@Z'in nm}
   if not ctors:continue
   base=pe.OPTIONAL_HEADER.ImageBase;text=next(s for s in pe.sections if s.Name.startswith(b'.text'));rows=list(self.md.disasm(text.get_data(),base+text.VirtualAddress))
   for i,ins in enumerate(rows):
    m=re.match(r'call dword ptr \[(0x[0-9a-f]+)\]$',f'{ins.mnemonic} {ins.op_str}')
    if not m or int(m.group(1),16)not in ctors:continue
    j=next(k for k in range(i-1,i-25,-1)if rows[k].mnemonic=='push');arg=rows[j].op_str
    if arg.startswith('0x'):value=int(arg,16)&65535
    else:
     src=next(rows[k].op_str for k in range(j-1,j-25,-1)if rows[k].mnemonic=='mov'and rows[k].op_str.startswith(arg[-2:])and'word ptr'in rows[k].op_str)
     value=struct.unpack('<H',pe.get_data(int(re.search(r'0x[0-9a-f]+',src).group(0),16)-base,2))[0]
    codes[ctors[int(m.group(1),16)]].setdefault(value,set()).add(f.name)
  self.assertEqual(codes['goal'][0x4e9f],{'Dogbed.toy','Skateboard.toy'});self.assertEqual(codes['state'][0x6202],{'Dogbed.toy','Skateboard.toy','Sled.toy'})
  self.assertNotIn(0x7001,codes['goal']);self.assertNotIn(0x7001,codes['state']);self.assertNotIn(0x7000,codes['state'])
  # Both RegisterGoal bodies return the existing index for an equal (+24 tag, +28 word key).
  for path,name in [(P4,b'?RegisterGoal@SBehaviorRegistry@@SA?AW4PetGoalName@@ABVGoal@@PBVXLibraryList@@@Z'),(P5,b'?RegisterGoal@SBehaviorRegistry@@SA?AW4PetGoalName@@ABVGoal@@PBVXLibraryList@@@Z')]:
   pe=pefile.PE(str(path));a=next(x.address for x in pe.DIRECTORY_ENTRY_EXPORT.symbols if x.name==name);body=[f'{i.mnemonic} {i.op_str}'for i in self.md.disasm(pe.get_data(a+0x14,0x2c),0)]
   self.assertIn('mov ebx, dword ptr [ecx + 0x24]',body);self.assertIn('mov bp, word ptr [ecx + 0x28]',body);self.assertIn('cmp bp, word ptr [edx + 0x28]',body)
 def test_candidate_inventory_retains_every_original_resource_and_exact_derived_films(self):
  import json
  from server.petz.assets import PeFile
  from server.petz.legacy_filmstrip import legacy_filmstrip_sprite
  row=json.loads((ROOT/'tests/petz/fixtures/legacy-skateboard-candidate/inventory.json').read_text())[0];p=PeFile(self.path);self.assertEqual(row['sha256'],SHA);self.assertEqual(len(row['resources']),22);self.assertEqual(sum(r['size']for r in row['resources']),2054255)
  self.assertEqual(len([r for r in row['resources']if 'conversion'not in r]),len(p.resources))
  for r in row['resources']:
   data=legacy_filmstrip_sprite(p.get('FLH',r['name']),p.get('FLM',r['name']))if 'conversion'in r else p.data[r['offset']:r['offset']+r['size']]
   self.assertEqual(len(data),r['size']);self.assertEqual(hashlib.sha256(data).hexdigest(),r['sha256'])
 def test_constructor_tail_direction_rand_and_original_resources(self):
  t=[x for _,x in self.rows(self.pe,0x10e0,253)]
  for x in ['lea eax, [esi + 0x3c98]','mov dword ptr [esi + 0x3c90], 0xffffffff','mov byte ptr [esi + 0x3c95], 0','cmp edx, 0x32','mov byte ptr [esi + 0x3c94], dl','mov byte ptr [esi + 0x365c], bl','mov byte ptr [esi + 0x3660], bl']:self.assertIn(x,t)
  from server.petz.assets import PeFile
  from server.petz.legacy_filmstrip import legacy_filmstrip_sprite
  from server.petz.ui_assets import decode_ui_sprite
  pe=PeFile(self.path);self.assertEqual(len(pe.resources),20)
  expected={'SKATEBOARD_X1':{'DroppedLeft':12,'GrabbedLeft':1,'RestingLeft':1,'MoveL':11,'DroppedRight':12,'GrabbedRight':1,'RestingRight':1,'MoveR':11},'SKATEBOARD_X1_AWAY':{'AwayA':5}}
  for name,groups in expected.items():self.assertEqual({k:len(v)for k,v in decode_ui_sprite(legacy_filmstrip_sprite(pe.get('FLH',name),pe.get('FLM',name))).items()},groups)
  sounds=pe.get('TXT','SOUNDS_SKATEBOARD_X1').decode('latin1').split()
  self.assertEqual(sounds[3:],[f'ty_skateboard_drop_{i}.wav'for i in range(1,6)]+[f'ty_skateboard_pickup_{i}.wav'for i in range(1,6)]+['ty_skateboard_roll_1.wav'])
if __name__=='__main__':unittest.main()
