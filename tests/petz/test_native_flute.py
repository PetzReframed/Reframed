"""Complete original Flute.toy bodies, tables, RTTI, resources and the Snake Basket call it makes."""
import hashlib,json,os,re,struct,unittest
from pathlib import Path
import pefile
from capstone import Cs,CS_ARCH_X86,CS_MODE_32
BASE=0x10000000
BODIES=[
 (0x10e0,42,'432cef6e6e896601d640d904aceea20a89b8f6cae3c7d02815479cbf21d9bd63'), #vector constructor iterator
 (0x1110,238,'981b8398d9f55a0068e9d2089297b7ca5aaf96bf45fa82cca1480929cbaffcb3'), #Sprite_Flte_X1 constructor
 (0x1200,43,'ac2ab5f0c08bb8c258d083cca3c6baa9c4fa3a28980102d297cfc4577890ffc9'), #scalar deleting destructor
 (0x1230,148,'dfd4e9d01d5636e985a426f89f32feb6c0622e349c5a3b872e55d0940f7f7f0b'), #destructor
 (0x12d0,155,'62060d29494b5f91da793a19dbec7bc14de2702bfddc681e1189b9ccfaf43595'), #InitToyExtraCode +2e4
 (0x1370,509,'9829da52266cc114d521dec9123d7338c73a723757dca80666330af484e9c06d'), #RunClicksGrabbed +198
 (0x1570,797,'1560b0f93e2e5c3a4a31898b919c30277963fd781a77406a48ede08e26a42b8a'), #LookForNearbySnakeBasket
 (0x1890,90,'fad41e35a0865c83737cb426e9d2b35964a9899e82d412e9dee7b12b5c605824'), #Host RunUpdate +8
 (0x18f0,44,'507d08ee8fe6e23b8558ec58e5bded62cae2b26bf51800d9fad0e1af9d2dcf29'), #GetLoadInfo
 (0x1920,158,'fd9f2401bef25fb8ab8ed410b06444f7e970721bd675dff262a22908ebf8cefe'), #GetSprite
 (0x19e0,32,'67871e74743db5e8d74c52923592e95255069b84ea5a5d436e113e1e3b981931'), #XDownload deleting destructor
 (0x1a00,33,'6cf2e5be35bae1ce2cf032177335ac214a6059999bcbceb1c856e622aff30f4d'), #GetFilmstrip
 (0x1a30,15,'1ea9c3bb3c5dd1bf333796e8373007948cee294719dc12455c39342dba309514'), #operator new
 (0x1a40,13,'06b525886308fe103479786fef7beb2ed52ee6ac615f01b7689e3a42447ad29f'), #operator delete
 (0x1a50,6,'7184484e9ea70e252611eaadfb2a5859c18a7c45ab3cda5c8154a011d41c1c4c'), #GetDLLVersion
 (0x1a60,27,'8a27b4f9d5a2e923acdd934a77aa179311ab4fb979eb4b58c3de0750e901dfa2'), #pfvector destructor
 (0x1a80,361,'e51a37862925cb550c67eee2216b5c30601913d657f3bd72506b16929352c364'), #RealGetAlpoList
 (0x1bf0,31,'196b2f8d36db4dac5e1b27c6ccb12a3961cfc51c3fec01aaf460dd164f26bde7'), #pfvector_base::_deallocate
 (0x1c10,88,'9c9f53fd0edd0e3f03a884d12604bfcd75766eb0c3c8d0eec57e323b9a3f3404'), #pfvector::SetSize
 (0x1c70,17,'4210be50542a465e077636554709b37a123ee63ab35e682091aa0b4270354d4c'), #pfvector_base::_construct
 (0x1c90,40,'e05fe99679e52adbed26a486997a389c82cff1ee10e45e5147f66cd78bd8cf72'), #pfvector_base::_copy
 (0x1cc0,55,'c12e675e11a3c53f5188939762f1554dfbf615dddfc100a96a14364ef868b2d0'), #pfvector::GrowSize
 (0x1d00,11,'f537452e8f61f2f71388422c0bb6ecc83383c64e7a83898867b990aae652814a'), #member adjustor -364c
 (0x1d10,11,'dd0dd5708b808344d68f68c924ba2bbe1b53abc483c4b1c585087dc83c127c79'), #head adjustor -3c68
]
RESOURCES=[
 ('SPR','FLTE_X1',25568,69899,'871fb945ddf15f295c0a9b04b593532312c61495a5b3c1c255523656b769ca78'),
 ('SPR','FLTE_X1_AWAY',95472,1426,'3286182d7a6351284893896b2e30d20d0542ec485d82fd6f97e0f0550f9b47bc'),
 ('TXT','BEVENT_FLTE_X1',25520,42,'1d16b27853625e461842036160585f54067928979fd27c163d313f3511ecf171'),
 ('TXT','SOUNDS_FLTE_X1',96904,102,'d8c1afb0d44e45d0f8e6f88a58aafdb21e1b4075d140ce4c770019f5cf0de50e'),
 ('WAV','FLUTE01',97008,77622,'6a4219dc7b26526890976c0b18d835fe7e0c892ae9e02ad16284326cd65ed494'),
 ('WAV','FLUTE02',174632,130990,'5dc335ab9476eb55aab2a86caf76f7961bf299b1b6b681d2d699c9be959d0c9c'),
 ('WAV','FLUTE03',305624,115952,'e4f8b30136928e6d531874432c78d20895c0dbffa4035fee18e333b1587791ea'),
 ('WAV','FLUTE04',421576,133060,'cbb09c40d2eceb5631e02ef486c498cf8d44cb61da2e86ace0fec4cff7f5bb61'),
 ('6','1',554640,78,'f5057d477795bd2c9ef582ad3489a8c43241353b1af4f897bf5a50447650fd9e'),
 ('6','63',554720,66,'ff6697d481a111424face265d98d0a23a363f572c1dd31f58964493f083b73bb'),
 ('10','1003',25440,76,'239934857d0a942c361ac547f6e033c2b05bf2cc7fee557f21f5437ab2e97aca'),
]
TOY_TABLES=(0x5ab954,0x5ab920,0x5ab910,0x5ab900) #ToySprite root, Host, BannerAble, XSmartObject
PET_ROOT=0x5b7e28
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR for original evidence')
class FluteSource(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  cls.game=Path(os.environ['PETZ_GAME_DIR']);raw=(cls.game/'Resource/Toyz/Flute.toy').read_bytes()
  assert hashlib.sha256(raw).hexdigest()=='68d8f28419f12009a7b9651e50021fa179a8cc510e66a27e4ceb1d38acb5c2ea'
  exe=(cls.game/'Petz 5.exe').read_bytes();assert hashlib.sha256(exe).hexdigest()=='908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab'
  snake=(cls.game/'Resource/Toyz/Snake Basket.toy').read_bytes();assert hashlib.sha256(snake).hexdigest()=='93aa77b45f7bea01ac20a42d4023cda276bc4d9b7159ec12341cbd5484956b0e'
  cls.raw=raw;cls.pe=pefile.PE(data=raw);cls.exe=pefile.PE(data=exe);cls.snake=pefile.PE(data=snake);cls.md=Cs(CS_ARCH_X86,CS_MODE_32)
  cls.exports={e.ordinal:e.address+0x400000 for e in cls.exe.DIRECTORY_ENTRY_EXPORT.symbols}
  cls.imports={i.address:cls.exports.get(i.ordinal) if i.ordinal else i.name.decode() for m in cls.pe.DIRECTORY_ENTRY_IMPORT for i in m.imports}
 def word(self,rva,pe=None):return struct.unpack('<I',(pe or self.pe).get_data(rva,4))[0]
 def eword(self,va):return struct.unpack('<I',self.exe.get_data(va-0x400000,4))[0]
 def text(self,rva,pe=None):return (pe or self.pe).get_data(rva,128).split(b'\0')[0]
 def asm(self,a,n,pe=None,base=BASE):return[f'{i.mnemonic} {i.op_str}'.strip() for i in self.md.disasm((pe or self.pe).get_data(a,n),base+a)]
 def eexe(self,va,n):return[f'{i.mnemonic} {i.op_str}'.strip() for i in self.md.disasm(self.exe.get_data(va-0x400000,n),va)]
 def resolve(self,target):
  code=self.pe.get_data(target-BASE,6)
  return self.imports[struct.unpack('<I',code[2:])[0]] if code[:2]==b'\xff\x25' else target
 def test_complete_bodies(self):
  for address,size,digest in BODIES:
   with self.subTest(address=hex(address)):
    self.assertEqual(hashlib.sha256(self.pe.get_data(address,size)).hexdigest(),digest)
    ins=list(self.md.disasm(self.pe.get_data(address,size),BASE+address));self.assertEqual(sum(i.size for i in ins),size)
    self.assertIn(ins[-1].mnemonic,('ret','jmp'))
  self.assertEqual({e.name.decode():e.address for e in self.pe.DIRECTORY_ENTRY_EXPORT.symbols},{'GetDLLVersion':0x1a50,'GetFilmstrip':0x1a00,'GetLoadInfo':0x18f0,'GetSprite':0x1920})
  self.assertEqual(self.word(0x5158),0x44000004)
 def test_rtti_hierarchy_and_virtual_bases(self):
  names=['Sprite_Flte_X1','ToySprite','AlpoSprite','ScriptSprite','XSprite','XSound','XDownload','XSmartObject','XDLink','Host','XSmartObject','XDLink','BannerAble']
  for table,offset in [(0x34c0,0),(0x348c,0x3430),(0x347c,0x364c),(0x346c,0x3c68)]:
   col=self.word(table-4)-BASE;sig,off,cd,td,chd=struct.unpack('<5I',self.pe.get_data(col,20))
   self.assertEqual((off,self.text(td-BASE+8)),(offset,b'.?AVSprite_Flte_X1@@'))
   _,count,array=struct.unpack('<3I',self.pe.get_data(chd-BASE+4,12));rows=[struct.unpack('<6I',self.pe.get_data(self.word(array-BASE+4*i)-BASE,24))for i in range(count)]
   self.assertEqual([self.text(r[0]-BASE+8).decode()[4:-2]for r in rows],names)
   self.assertEqual([(r[2],r[3],r[4])for r in rows if r[2]or r[3]!=0xffffffff],[(0,0x130,4)]*2+[(0x3430,0xffffffff,0)]+[(0,0x130,4)]*2+[(0x364c,0xffffffff,0)])
  self.assertEqual(struct.unpack('<2i',self.pe.get_data(0x37b4,8)),(-0x130,0x3b38));self.assertEqual(struct.unpack('<2i',self.pe.get_data(0x37ac,8)),(-4,0x834)) #both reach the XSmartObject head at 3c68
  self.assertNotIn(b'.?AVCSnakeBasket@@',b''.join(self.text(self.word(self.word(chd-BASE+12)-BASE+4*i)-BASE)for i in range(count)))
 def test_every_table_slot(self):
  own={(0x34c0,0):0x1200,(0x34c0,0x198):0x1370,(0x34c0,0x2e4):0x12d0,(0x348c,8):0x1890,(0x347c,0):0x1d00,(0x346c,8):0x1d10}
  for table,count,exe in [(0x34c0,0x2ec,TOY_TABLES[0]),(0x348c,0x30,TOY_TABLES[1]),(0x347c,0xc,TOY_TABLES[2]),(0x346c,0xc,TOY_TABLES[3])]:
   self.assertEqual(self.word(table+count),{0x34c0:0xfffffffc,0x348c:0x10003970,0x347c:0x10003808,0x346c:0x100037f0}[table]) #each table ends at the next record
   for offset in range(0,count,4):
    target=self.resolve(self.word(table+offset));expected=BASE+own[(table,offset)]if(table,offset)in own else self.eword(exe+offset)
    self.assertEqual(target,expected,(hex(table),hex(offset)))
  self.assertEqual(self.asm(0x1d00,11),['sub ecx, 0x364c','jmp 0x10001200']);self.assertEqual(self.asm(0x1d10,11),['sub ecx, 0x3c68','jmp 0x10001200'])
 def test_factory_constructor_and_destructor(self):
  sprite=self.asm(0x1920,158);self.assertIn('mov eax, dword ptr [edi + 0x308]',sprite);self.assertIn('push 0x3c74',sprite);self.assertIn('call 0x10001110',sprite)
  self.assertEqual([self.word(0x19c0+4*i)for i in range(5)],[0x1000193e,0x10001963,0x10001963,0x10001963,0x10001984])
  self.assertEqual(self.text(self.word(0x5144)-BASE),b'Sprite_Flte_X1');self.assertEqual({self.text(self.word(0x5144+4*i)-BASE)for i in range(1,5)},{b'XDownload'})
  ctor=self.asm(0x1110,238)
  for line in['mov dword ptr [esi + 0x130], 0x100037b4','mov dword ptr [esi + 0x3434], 0x100037ac','lea eax, [esi + 0x3c68]','mov dword ptr [esi], 0x100034c0','mov dword ptr [esi + 0x3430], 0x1000348c','mov dword ptr [esi + 0x364c], 0x1000347c','mov dword ptr [ecx + esi + 0x130], 0x1000346c',
              'mov byte ptr [esi + 0x3669], bl','mov byte ptr [esi + 0x365d], bl','mov byte ptr [esi + 0x365c], 0','mov byte ptr [esi + 0x365e], 0','mov byte ptr [esi + 0x3660], 0','mov byte ptr [esi + 0x366a], bl','mov byte ptr [esi + 0x3667], bl','mov dword ptr [esi + 0x366c], 4']:self.assertIn(line,ctor)
  self.assertLess(ctor.index('mov edx, dword ptr [0x10003354]'),ctor.index('mov edx, dword ptr [0x10003350]'));self.assertLess(ctor.index('call dword ptr [0x1000334c]'),ctor.index('mov dword ptr [esi], 0x100034c0'))
  self.assertEqual([self.imports[BASE+a]for a in(0x334c,0x3350,0x3354,0x3348,0x335c,0x3358)],[0x4eb7d0,0x5a76d0,0x5a76ac,0x4058d0,0x4a6bf0,0x463fe0])
  self.assertEqual(sum(1 for line in ctor if line.startswith('mov dword ptr [esi + 0x3c')or line.startswith('mov byte ptr [esi + 0x3c')),0) #no module tail beyond the head
  dtor=self.asm(0x1230,148);self.assertEqual([self.imports[BASE+a]for a in(0x336c,0x3368,0x3364,0x3360)],list(TOY_TABLES));self.assertIn('mov ecx, dword ptr [esi + 0x3c60]',dtor);self.assertIn('call dword ptr [0x1000335c]',dtor)
  self.assertEqual(self.asm(0x1200,43)[1:4],['mov esi, ecx','call 0x10001230','lea ecx, [esi + 0x3c68]'])
 def test_shared_toy_module_bodies(self):
  # The deleting destructor and destructor are the Wild West finds' inline ToySprite
  # bodies; the constructor differs only in its flag stores; the exports match the
  # Snake Basket's. Module-local addresses are normalized.
  tail=pefile.PE(str(self.game/'Resource/Toyz/Rattlesnake Tail.toy'))
  def norm(pe,a,n,stop=True):
   out=[]
   for i in self.md.disasm(pe.get_data(a,n),BASE+a):
    out.append(re.sub(r'0x1000[0-9a-f]{4}','M',f'{i.mnemonic} {i.op_str}'.strip()))
    if stop and i.mnemonic.startswith('ret'):break
   return out
  deleting=self.word(0x2490,tail)-BASE;inner=next(int(i.op_str,16)for i in self.md.disasm(tail.get_data(deleting,43),BASE+deleting)if i.mnemonic=='call')-BASE
  self.assertEqual(norm(self.pe,0x1200,43),norm(tail,deleting,43));self.assertEqual(norm(self.pe,0x1230,148),norm(tail,inner,148))
  flute,find=norm(self.pe,0x1110,238),norm(tail,0x1110,0x100);strip=lambda x:[l for l in x if not re.match(r'(mov byte ptr \[esi \+ 0x36[0-9a-f]{2}\]|mov dword ptr \[esi \+ 0x366c\]|push ebx|pop ebx|mov ebx, 1|mov dword ptr \[esp \+ |mov ecx, dword ptr \[esp \+ )',l)]
  self.assertEqual(strip(flute),strip(find))
  exports=lambda pe:{e.name.decode():e.address for e in pe.DIRECTORY_ENTRY_EXPORT.symbols}
  for name in('GetLoadInfo','GetFilmstrip','GetDLLVersion'):self.assertEqual(norm(self.pe,exports(self.pe)[name],0x40),norm(self.snake,exports(self.snake)[name],0x40),name)
 def test_properties(self):
  body=self.asm(0x12d0,155);pairs=re.findall(r'push (0x[0-9a-f]+|\d+)\npush (0x[0-9a-f]+|\d+)\n(?:mov ecx, esi\n)?call dword ptr \[(?:eax|edx) \+ 0x190\]','\n'.join(body))
  self.assertEqual([(int(b,0),int(a,0))for a,b in pairs],[(2,67),(6,4),(7,13),(8,100),(33,50)])
  self.assertEqual(body.count('call dword ptr [ebx + 0x190]'),2);self.assertEqual(body.count('mov ebx, dword ptr [esi]'),2) #root table captured before each draw
  self.assertLess(body.index('mov ecx, 0xb'),body.index('push 9'));self.assertLess(body.index('push 9'),body.index('mov ecx, 5'));self.assertLess(body.index('mov ecx, 5'),body.index('push 0xa'))
  self.assertEqual(body.count('add edx, 0x32'),2);self.assertEqual(self.imports[0x10003014],'rand');self.assertEqual(body[-1],'ret 8')
 def test_grabbed_body(self):
  b=self.asm(0x1370,509)
  self.assertEqual(self.imports[0x10003394],0x4ebad0);self.assertLess(b.index('call dword ptr [0x10003394]'),b.index('mov esi, dword ptr [ebp]'))
  self.assertLess(b.index('mov esi, dword ptr [ebp]'),b.index('call dword ptr [0x10003014]'));self.assertIn('and eax, 0x80000003',b);self.assertIn('call dword ptr [esi + 0x2a4]',b)
  self.assertEqual(self.text(0x5570),b'Playing');self.assertEqual([self.imports[BASE+a]for a in(0x3390,0x338c,0x3388,0x3384,0x3380,0x337c,0x3378,0x3374)],[0x4351a0,0x4eace0,0x4cefd0,0x463f60,0x410400,0x5a76e0,0x66a810,0x4acbf0])
  order=['call dword ptr [esi + 0x2a4]','call dword ptr [0x10003390]','call dword ptr [0x1000338c]','push 8','call dword ptr [0x10003388]','push 0xf','call dword ptr [edx + 0x2b8]','call dword ptr [0x10003380]','mov eax, dword ptr [0x1000337c]','call 0x10001a80','call dword ptr [0x10003374]','call dword ptr [edx + 0x10]','call dword ptr [edx + 0x34]','fsqrt','fcomp dword ptr [0x100037bc]','mov byte ptr [eax + 0x3ed4], 1','call dword ptr [edx + 0x3bc]','call dword ptr [0x10003358]']
  self.assertEqual([b.index(x)for x in order],sorted(b.index(x)for x in order));self.assertEqual(struct.unpack('<f',self.pe.get_data(0x37bc,4))[0],200.0)
  self.assertIn('sub esp, 0x3c',b);self.assertIn('lea ecx, [esp + 0x44]',b);self.assertIn('lea ecx, [esp + 0x1c]',b);self.assertIn('mov dword ptr [esp + 0x28], ebx',b);self.assertIn('mov dword ptr [esp + 0x2c], eax',b)
  self.assertIn('je 0x10001559',b) #a lost roll skips the whole pet query
 def test_snake_basket_search_body(self):
  b=self.asm(0x1570,797)
  self.assertEqual(self.imports[0x1000339c],0x40d1b0);self.assertEqual(self.eexe(0x40d1b0,0x18),['mov eax, ecx','mov ecx, dword ptr [esp + 4]','mov dword ptr [eax + 8], eax','mov dword ptr [eax + 4], eax','mov dword ptr [eax], 0x5a79b8','mov dword ptr [eax + 0xc], ecx','ret 4'])
  self.assertEqual(self.text(0x5518+8),b'.?AVAlpoSprite@@');self.assertEqual(self.text(0x5578+8),b'.?AVCSnakeBasket@@');self.assertEqual(self.imports[0x10003010],'__RTDynamicCast')
  order=['call dword ptr [eax + 0x28]','call dword ptr [0x1000339c]','call 0x10001a80','call dword ptr [0x10003348]','cmp ebp, esi','call dword ptr [edx + 0x20]','push 0x10005578','push 0x10005518','call 0x10001d58','call dword ptr [eax + 0x28]','cmp eax, dword ptr [esp + 0x4c]','cmp ecx, dword ptr [esp + 0x50]','cmp edx, dword ptr [esp + 0x44]','cmp ebp, dword ptr [esp + 0x48]','call dword ptr [edx]','call dword ptr [eax + 4]','mov edi, dword ptr [esi]','call dword ptr [edi + 0x2a4]','push 0x10005570','push 8','push 0x1e','call dword ptr [edx + 0x2b8]','mov eax, dword ptr [0x1000337c]','fcomp dword ptr [0x100037bc]','mov byte ptr [eax + 0x3ed4], 1','call dword ptr [edx + 0x3bc]']
  pos=0
  for o in order:pos=b.index(o,pos);pos+=1
  self.assertIn('jge 0x1000184b',b);self.assertIn('jle 0x1000184b',b);self.assertIn('sub esp, 0x68',b);self.assertIn('lea ecx, [esp + 0x74]',b)
  self.assertEqual(b.count('call dword ptr [eax + 4]'),1);self.assertNotIn('test al, al\nje',' '.join(b[b.index('call dword ptr [eax + 4]'):b.index('call dword ptr [eax + 4]')+2])) #the interface's +4 result is ignored
  self.assertEqual(self.asm(0x1d58,6),['jmp dword ptr [0x10003010]'])
 def test_host_update(self):
  b=self.asm(0x1890,90);self.assertEqual(self.imports[0x100033a0],0x4a7670)
  self.assertEqual(b[:4],['push esi','push edi','mov esi, ecx','call dword ptr [0x100033a0]'])
  for line in['mov eax, dword ptr [esi + 0x7f4]','mov eax, dword ptr [eax + 0x114]','mov ecx, dword ptr [eax + 0x90]','mov edx, dword ptr [eax + 0x98]','jg 0x100018d5','lea edi, [esi - 0x3430]','call dword ptr [edx + 0x21c]','call 0x10001570','call dword ptr [eax + 0x1f8]']:self.assertIn(line,b)
  self.assertEqual(self.eword(TOY_TABLES[0]+0x21c),0x420960);self.assertEqual(self.eexe(0x420960,7),['mov eax, dword ptr [ecx + 0x3c38]','ret'])
 def test_alpo_list_is_the_executable_template(self):
  # The module's RealGetAlpoList and pfvector helpers are the EXE 41b6b0 instance
  # apart from import-thunk allocator calls and padding.
  def norm(lines):return[re.sub(r'0x[0-9a-f]{5,}','A','call' if x.startswith('call') else x)for x in lines if not x.startswith('mov edi, dword ptr [0x1000')and x!='nop']
  self.assertEqual(norm(self.asm(0x1a80,361)),norm(self.eexe(0x41b6b0,359)))
  for module,exe,n in[(0x1c90,0x49f220,40),(0x1bf0,0x48ad00,31),(0x1cc0,0x42e0b0,55),(0x1c10,0x4efa00,88),(0x1c70,0x481f90,17)]:self.assertEqual(norm(self.asm(module,n)),norm(self.eexe(exe,n+2))[:len(norm(self.asm(module,n)))])
  self.assertEqual(self.imports[0x100033bc],0x4c0c90)
 def test_pets_reached_by_the_charm(self):
  # Every breed root keeps PetSprite IsPet, GetDrawPoint, EyesClosed and HandleCatnipped.
  src=(Path(__file__).parents[2]/'web/petz/native-breed-startup-values.js').read_text(encoding='utf8');rows=[json.loads(m)for m in re.findall(r'\{"name":"[^}]*\}',src)];self.assertEqual(len(rows),32)
  expected=[self.eword(PET_ROOT+o)for o in(0x10,0x34,0x3bc,0x510)];self.assertEqual(expected,[0x4cfdb0,0x48d490,0x4b7510,0x51f0d0])
  for row in rows:
   pe=pefile.PE(str(self.game/'Resource'/('Catz'if row['name'].endswith('.cat')else'Dogz')/row['name']),fast_load=False);imp={i.address:self.exports.get(i.ordinal)for m in pe.DIRECTORY_ENTRY_IMPORT for i in m.imports if i.ordinal}
   got=[]
   for o in(0x10,0x34,0x3bc,0x510):
    t=struct.unpack('<I',pe.get_data(row['vtableRva']+o,4))[0];c=pe.get_data(t-pe.OPTIONAL_HEADER.ImageBase,6);got.append(imp[struct.unpack('<I',c[2:])[0]]if c[:2]==b'\xff\x25'else t)
   self.assertEqual(got,expected,row['name'])
  self.assertEqual(self.eexe(0x4b7510,0x1f)[-1],'ret');self.assertEqual(self.eexe(0x4cfdb0,3),['mov al, 1','ret'])
  # PetSprite::RunUpdate (host receiver, pet+3430): the pending byte pet+3ed4 calls +510(false) once.
  self.assertEqual(self.eexe(0x4d2f46,0x1d),['mov al, byte ptr [edi + 0xaa4]','test al, al','je 0x4d2f63','mov byte ptr [edi + 0xaa4], 0','mov edx, dword ptr [esi]','push 0','mov ecx, esi','call dword ptr [edx + 0x510]'])
 def test_snake_basket_interface_bodies(self):
  sw=lambda r:struct.unpack('<I',self.snake.get_data(r,4))[0]
  self.assertEqual([sw(0x245c),sw(0x245c+4)],[0x10001220,0x10001380]);self.assertEqual(self.asm(0x1220,3,self.snake),['mov al, 1','ret'])
  arm=self.asm(0x1380,0x56,self.snake);self.assertEqual(hashlib.sha256(self.snake.get_data(0x1380,0x56)).hexdigest(),'290fb68439c4f23185cdfb3d254cb126b563c7e81af99d670467e005dc27775e')
  for line in['mov eax, dword ptr [esi - 0x44]','mov eax, dword ptr [eax + 0x114]','jg 0x100013c9','and eax, 0x80000001','jne 0x100013c9','mov ecx, 0xa','add edx, 0x18','mov dword ptr [esi + 4], edx','setg al','ret']:self.assertIn(line,arm)
  col=sw(0x245c-4)-BASE;self.assertEqual(struct.unpack('<I',self.snake.get_data(col+4,4))[0],0x3c68)
  # CSnakeBasket exists only in these two modules; the cast fails for every other class.
  found=sorted(p.name for p in(self.game/'Resource').rglob('*')if p.suffix.lower()in('.toy','.env','.cat','.dog','.clo','.dll','.ptz')and b'.?AVCSnakeBasket@@'in p.read_bytes())
  self.assertEqual(found,['Flute.toy','Snake Basket.toy']);self.assertNotIn(b'.?AVCSnakeBasket@@',self.exe.__data__)
 def test_resources(self):
  rows=[]
  for t in self.pe.DIRECTORY_ENTRY_RESOURCE.entries:
   for n in t.directory.entries:
    for l in n.directory.entries:
     d=l.data.struct;o=self.pe.get_offset_from_rva(d.OffsetToData);rows.append((str(t.name)if t.name else str(t.id),str(n.name)if n.name else str(n.id),o,d.Size,hashlib.sha256(self.raw[o:o+d.Size]).hexdigest()))
  self.assertEqual(rows,RESOURCES)
  self.assertEqual(self.raw[96904:96904+102].split(b'\r\n'),[b'Sounds root path=Art\\Sprites\\Toyz\\Flte_X1\\sounds',b'flute01.wav',b'flute02.wav',b'flute03.wav',b'flute04.wav',b''])
  spr=self.raw[25568:25568+69899];self.assertEqual(re.findall(rb'[\x07\x08](RestingA|GrabbedA|DroppedA|Playing)\x00',spr),[b'RestingA',b'GrabbedA',b'DroppedA',b'Playing'])
  info=self.raw[25440:25440+76];self.assertEqual(info[4:4+15],b'Sprite_Flte_X1\0');self.assertIn(b'Flute\0',info);self.assertEqual(struct.unpack('<2I',info[-8:]),(10145,3))
if __name__=='__main__':unittest.main()
