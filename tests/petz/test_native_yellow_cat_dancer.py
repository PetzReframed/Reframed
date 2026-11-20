"""Complete original Yellow Cat Dancer module, Sprite_Danc/Sprite_PPom bodies and the wire curve."""
import hashlib,json,os,re,struct,unittest
from pathlib import Path
import pefile
from capstone import Cs,CS_ARCH_X86,CS_MODE_32
ROOT=Path(__file__).resolve().parents[2]
GAME=Path(os.environ.get('PETZ_GAME_DIR',r'D:\Others\Petz 5'))
MODULE=[ # module RVA, size through its final return, sha256
 (0x1110,186,'00b34d572a46664f0976bef035d6408c422952768f4a9f586ba345e488b58c8d'), #Pom-Pom +2e0 resources
 (0x11d0,32,'bae35baed3f0280c5fefc47a94448c42423ba38901877309c24a4c408820e12d'), #Petz5Filmstrip 34e0 deleting destructor
 (0x11f0,302,'7507997ca22a0e79dc24c49b145c203bc82a188d26726a7f38c2734157be24df'), #Pom-Pom +2e4
 (0x1320,86,'ea44e2ce3f9c287b68d3d6196f3b6e587ad1472c3e329760e2ece238c3ae7685'), #Pom-Pom +2a8
 (0x1380,279,'e3ee2e091bbc503cdbb896d447cc6b3aa04130843179173dd80ad97c47e2667e'), #Dancer +2e4
 (0x14a0,98,'4809401701e0012a1b557c8854ef9efa944f0cbbc8c2c3084f14e90b2022b55c'), #Dancer +2a8
 (0x1510,44,'413d2b10dbc82ad959563201927f7faba016340f9ca1efc305f68928be70e97e'), #GetLoadInfo
 (0x1540,394,'4732ee94e573643033acf92428fe9dc356e4cd5821716be9b2eee740d583fedf'), #GetSprite
 (0x16e0,42,'20a49c62922dd33a9d8fd62cbecffd17657c4794c364023056a6bbe9c6ecbffe'), #Dancer +2f0
 (0x1710,32,'e1928b02fba0f68b9c00203637942877c833cc18eef682d028dfcc49d5f2bc56'), #XDownload 34ec deleting destructor
 (0x1730,43,'784c547e21262b1e30b43e1c433cbdd799a2c2c066dee892f66cd329f5778ae0'), #Dancer deleting destructor
 (0x1760,43,'447c7f33b28fa85d9062c6a042328f414a09ad5997c3740a1d48c3548d632a79'), #Pom-Pom deleting destructor
 (0x1790,148,'6a648ec1a9dfbfd0d7507d6ab62063adeb055b1b702f05fc60ca2d58b36efeff'), #Dancer destructor
 (0x1830,148,'75fdd9f90f6dd0bdbe9576bb9158bff3a5954706d2fb34f8ce4b3e186823d4f1'), #Pom-Pom destructor
 (0x18d0,33,'4075ed96f5fa7eacf07280cd38486b8a01c6b43cb68615d3c414daefe8f4eaba'), #GetFilmstrip
 (0x1920,6,'4a99acf008e4030ee546f9e365e939416dacad9b784a279dbb8f3ce56511ecad'), #GetDLLVersion
 (0x1930,11,'0981b856911553379b68cd4ccb205ba209308798f71078b8d0620db84ade05c4'),(0x1940,11,'100b86511e8d150edf539025b08934c8a135b3a9410111e709b91fe2e429f377'),
 (0x1950,11,'5b962280b0f9b8da43d612cb34633cbd37f63ad851439c46321b2eef6952e2c7'),(0x1960,11,'c99a26fd722e76b82ba3d4585c9d7f47188f0ce8376b56c145a0888bf692c113'),
 (0x1970,8,'e226abbabb2b6cdc6bb4f8df43bf9501a74169ff108d73af2bd85c8b897af85e'),
]
EXE=[ # EXE address, size through its final return, sha256
 (0x498db0,23,'39de0569084e5ba20d59161c9e5b401a1d0610bd4070c382daf2ccc0c0fab2da'),(0x498df0,23,'fee2e5b6c9b30a46c77b6658272c943dbd5fda8a7f83ce1928e2041e485a11c0'), #pi, 2pi
 (0x498e90,190,'52f0d0174e78b53ed3ebb08b55bb03e2fd53d6f0f98beb9a8505b34a144f3d41'),(0x498f50,41,'5435ac2366c70da22f12d2d1fd47f8d99723854a8b8653a1e0fcee11aa7c444d'),
 (0x498f80,140,'04619a79baf7acc568c7117cb7ce8e2d3d7fbf27bc1f73b24195126cf8f678a1'),(0x499010,131,'15996ce1f2ae9a55ac1194d137dee5234c990b4a47c0b0a33f5038f7161d4e40'),
 (0x4990a0,13,'94122a02a6967e91de330bf503b41441b936ae62b721b2cb7a03e9ab87c72259'),(0x4990b0,13,'64d9d08a47b42515c84c6790dab5dcca37b4ef98cd380106bbf95aec02ea2664'),
 (0x4990c0,10,'c479f7eb571ce84c2ccf349b8c2d0c7bd747b50b383cc55800b12791fa428d8c'),(0x4990d0,360,'a9cdf78d4d8a58aa2460215e94f3df893fb730d80438e710ee928305f61c1aa2'),
 (0x499240,7,'d6df5a8adbba1d5efa83854cbad3bce0dc63648a388b6a7af53012f973fd0a76'),(0x499250,41,'871fb815fec74f7a7fc539d5fab8b33c1a281c4555aafbff3fb7d17e464f4317'),
 (0x499280,140,'aa05b7e47dcbc3c7f418335f74fd75242ea2cf605800230a4a99941f2a2d7671'),(0x499310,13,'d47fd3ca6c08f97570555107dd0f9a890e940dd96c96e1234d90a7054b9488f8'),
 (0x499320,76,'05eb82cab54b1c81a7140b03fe81b5ac9eb60beac329d60090ee5de54b89ad97'),(0x499370,1620,'e33dd33beb51a08fdfe406bbe9374d0651dbbd923205411e1aa2950aa20380a3'),
 (0x4999d0,43,'7e35452fb142e32c103acac148bdc56b10afc971edf4c6cb56d349de69874ef6'),(0x499a00,97,'2e8ecf389948c726c7f15a52d929d05bbf4eaee9d0db5826899ca6155a0fbfdc'),
 (0x499a70,226,'e72420e2e07f76d19a734b4329c2c414fa87fc2529c1625a2beed2b4367cf9b4'),(0x499b60,349,'fb7f9e27e15f3ade9aaab87dc45fb747684de5599ef1c9c3a0d3a07034fdb1c1'),
 (0x499cc0,37,'899c27cc1013f03272a03d717cc6fe4b80b2c06e34d236a73447be9ab9b46a38'),(0x499cf0,222,'14be13883c3a737a330f2e4365809fe0d0cf16d716e08ab600e6345dcd029715'),
 (0x469270,1112,'bc2cea0a2c4e7dc0100895806473bc1e6df5c5334682de96279a68d3f87116e4'), #XDrawPort::XDrawCurveHack
]
# Module slot -> module body; every other slot of the eight tables is the EXE class's.
OWN={0x38a8:{0:0x1730,0x2a8:0x14a0,0x2e4:0x1380,0x2f0:0x16e0},0x3864:{0:0x1950},0x3854:{8:0x1960},0x354c:{0:0x1760,0x2a8:0x1320,0x2e0:0x1110,0x2e4:0x11f0},0x3508:{0:0x1930},0x34f8:{8:0x1940}}
TABLES=[(0x38a8,0x5aeb0c,0x2f4),(0x3874,0x5aead8,0x30),(0x3864,0x5aeac8,0xc),(0x3854,0x5aeab8,0xc),(0x354c,0x5ae7b0,0x2f4),(0x3518,0x5ae77c,0x30),(0x3508,0x5ae76c,0xc),(0x34f8,0x5ae75c,0xc)]
# EXE class slots that differ from ToySprite (5ab954/5ab920).
DANC={0:0x499250,0x6c:0x499cc0,0x74:0x499cf0,0x198:0x4999d0,0x19c:0x499a00,0x1fc:0x499a70,0x200:0x499b60,0x2e4:0x499310,0x2e8:0x499320,0x2ec:0x499240,0x2f0:0x594306}
PPOM={0:0x498f50,0x274:0x4990c0,0x2e4:0x499310,0x2ec:0x4990a0,0x2f0:0x4990b0}
@unittest.skipUnless((GAME/'Resource/Toyz/Yellow Cat Dancer.toy').exists(),'Original Petz 5 files required')
class YellowCatDancerSource(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  raw=(GAME/'Resource/Toyz/Yellow Cat Dancer.toy').read_bytes();assert hashlib.sha256(raw).hexdigest()=='d64a1caab0a99d1b8f209ec84c6eb620bb6cae2d96b6a01955e5307ac0b328be'
  exe=(GAME/'Petz 5.exe').read_bytes();assert hashlib.sha256(exe).hexdigest()=='908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab'
  cls.raw=raw;cls.pe=pefile.PE(data=raw);cls.exe=pefile.PE(data=exe);cls.md=Cs(CS_ARCH_X86,CS_MODE_32)
  cls.exports={e.ordinal:e.address+0x400000 for e in cls.exe.DIRECTORY_ENTRY_EXPORT.symbols}
  cls.imports={i.address:cls.exports.get(i.ordinal) for m in cls.pe.DIRECTORY_ENTRY_IMPORT for i in m.imports}
 def asm(self,a,n):return[f'{i.mnemonic} {i.op_str}' for i in self.md.disasm(self.pe.get_data(a,n),0x10000000+a)]
 def easm(self,a,n):return[f'{i.mnemonic} {i.op_str}' for i in self.md.disasm(self.exe.get_data(a-0x400000,n),a)]
 def u32(self,a):return struct.unpack('<I',self.pe.get_data(a,4))[0]
 def e32(self,a):return struct.unpack('<I',self.exe.get_data(a-0x400000,4))[0]
 def ef64(self,a):return struct.unpack('<d',self.exe.get_data(a-0x400000,8))[0]
 def resolve(self,target):
  code=self.pe.get_data(target-0x10000000,6)
  return self.imports[struct.unpack('<I',code[2:])[0]] if code[:2]==b'\xff\x25' else target
 def test_complete_bodies(self):
  for address,size,digest in MODULE:
   with self.subTest(module=hex(address)):self.assertEqual(hashlib.sha256(self.pe.get_data(address,size)).hexdigest(),digest);self.assertTrue(self.asm(address,size)[-1].startswith(('ret','jmp')))
  for address,size,digest in EXE:
   with self.subTest(exe=hex(address)):self.assertEqual(hashlib.sha256(self.exe.get_data(address-0x400000,size)).hexdigest(),digest);self.assertTrue(self.easm(address,size)[-1].startswith('ret'))
 def test_every_slot_of_all_eight_tables(self):
  for table,exe,count in TABLES:
   for offset in range(0,count,4):
    with self.subTest(table=hex(table),slot=hex(offset)):
     own=OWN.get(table,{}).get(offset);self.assertEqual(self.resolve(self.u32(table+offset)),0x10000000+own if own is not None else self.e32(exe+offset))
  for table,changed in [(0x5aeb0c,DANC),(0x5ae7b0,PPOM)]:
   for offset in range(0,0x2f4,4):
    with self.subTest(exe=hex(table),slot=hex(offset)):self.assertEqual(self.e32(table+offset),changed.get(offset,self.e32(0x5ab954+offset)) if offset<0x2ec or offset in changed else changed[offset])
  host={0x5aead8:{8:0x499370,0xc:0x4098f0,0x10:0x4ad580},0x5ae77c:{8:0x499010}} #RunUpdate; the wand's LoadToyz/SaveToyz are RET/RET4
  for table,changed in host.items():
   for offset in range(0,0x30,4):
    with self.subTest(host=hex(table),slot=hex(offset)):self.assertEqual(self.e32(table+offset),changed.get(offset,self.e32(0x5ab920+offset)))
  self.assertEqual(self.easm(0x4098f0,1),['ret ']);self.assertEqual(self.easm(0x4ad580,3),['ret 4'])
 def test_factory_geometry_tables_and_selectors(self):
  get=self.asm(0x1540,394);table=struct.unpack('<5I',self.pe.get_data(0x16cc,20))
  self.assertEqual([hex(x) for x in table],['0x10001567','0x100015ec','0x1000166e','0x1000166e','0x1000168f']);self.assertIn('cmp eax, 4',get)
  for size,head,vb,hvb,ctor,root,host,member,base in [(0x3cc4,0x3cb8,0x3ba4,0x3b9c,0x4990d0,0x38a8,0x3874,0x3864,0x3854),(0x3c7c,0x3c70,0x3848,0x3840,0x498e90,0x354c,0x3518,0x3508,0x34f8)]:
   self.assertIn(f'push {hex(size)}',get);self.assertIn(f'lea eax, [esi + {hex(head)}]',get);self.assertIn(f'mov dword ptr [esi + 0x130], {hex(0x10000000+vb)}',get);self.assertIn(f'mov dword ptr [esi + 0x3434], {hex(0x10000000+hvb)}',get)
   self.assertIn(f'mov dword ptr [esi], {hex(0x10000000+root)}',get);self.assertIn(f'mov dword ptr [esi + 0x3430], {hex(0x10000000+host)}',get);self.assertIn(f'mov dword ptr [esi + 0x364c], {hex(0x10000000+member)}',get)
   self.assertEqual(struct.unpack('<2i',self.pe.get_data(vb,8)),(-0x130,head-0x130));self.assertEqual(struct.unpack('<2i',self.pe.get_data(hvb,8)),(-4,head-0x3434))
  self.assertEqual(self.imports[0x100033d8],0x4990d0);self.assertEqual(self.imports[0x100033d4],0x498e90);self.assertEqual(get.count('mov dword ptr [esi], 0x100034ec'),2);self.assertEqual(get.count('push 8'),2)
  names=[self.pe.get_data(self.u32(0x5030+4*i)-0x10000000,16).split(b'\0')[0] for i in range(5)];self.assertEqual(names,[b'Sprite_Danc_Y1',b'Sprite_PPom_Y1',b'XDownload',b'XDownload',b'XDownload'])
  self.assertEqual(self.u32(0x5044),0x44000004);self.assertIn('mov eax, dword ptr [edx*4 + 0x10005030]',self.asm(0x18d0,33))
  dispense=self.asm(0x16e0,42);self.assertEqual(self.pe.get_data(0x52d0,40).split(b'\0')[0],b'\\Resource\\Toyz\\Yellow Cat Dancer.toy');self.assertEqual(dispense[:7],['push 0','push 0x10005278','push 0x10005098','push 0','push 1','push 0x100052d0','push 2'])
  self.assertEqual(self.imports[0x100033e4],0x463600);self.assertIn('call 0x100019b8',dispense);self.assertIn('jmp dword ptr [0x10003010]',self.asm(0x19b8,6)) #XDownload::DLLNew, __RTDynamicCast
 def test_constructor_tails_and_destructors(self):
  danc=self.easm(0x4990d0,360)
  for n in ['0x365c','0x365d','0x365e','0x3660']:self.assertIn(f'mov byte ptr [esi + {n}], bl',danc)
  for n in ['0x3c68','0x3c70','0x3c78','0x3c74','0x3c7c','0x3c88','0x3c8c','0x3c98','0x3ca0','0x3c9c','0x3ca4','0x3cb0','0x3cb4']:self.assertIn(f'mov dword ptr [esi + {n}], edi',danc)
  self.assertIn('mov dword ptr [esi + 0x366c], 5',danc);self.assertIn('mov dword ptr [esi + 0x3c90], 0xcccccccd',danc);self.assertIn('mov dword ptr [esi + 0x3c94], 0x3feccccc',danc);self.assertIn('fmul qword ptr [0x5abc40]',danc);self.assertEqual(self.ef64(0x5abc40),-0.5)
  self.assertIn('mov ecx, 0x14',danc);self.assertIn('fstp qword ptr [esi + 0x3ca8]',danc);self.assertIn('call dword ptr [0x5a73a8]',danc)
  pom=self.easm(0x498e90,190);self.assertIn('mov byte ptr [esi + 0x3665], 0',pom);self.assertIn('mov byte ptr [esi + 0x3c68], 1',pom);self.assertNotIn('0x365d',' '.join(pom))
  self.assertEqual(self.ef64(0x5ae738),3.141592653589793);self.assertEqual(self.ef64(0x5ae748),6.283185307179586);self.assertIn('mov dword ptr [0x669a00], eax',self.easm(0x498db0,23));self.assertIn('mov dword ptr [0x669a10], eax',self.easm(0x498df0,23))
  for dtor,head in [(0x1730,0x3cb8),(0x1760,0x3c70)]:self.assertIn(f'lea ecx, [esi + {hex(head)}]',self.asm(dtor,43))
  for body in [0x1790,0x1830]:
   d=self.asm(body,148);self.assertLess(d.index('mov dword ptr [esi], eax'),d.index('mov eax, dword ptr [esi + 0x130]'));self.assertIn('mov ecx, dword ptr [esi + 0x3c60]',d);self.assertEqual(self.imports[0x100033f0],0x4a6bf0)
  self.assertEqual([self.imports[a] for a in [0x10003400,0x100033fc,0x100033f8,0x100033f4]],[0x5ab954,0x5ab920,0x5ab910,0x5ab900])
 def test_module_adjectives_resources_and_sounds(self):
  def rows(a,n):
   out=[];pending=[]
   for i in self.asm(a,n):
    if i.startswith('push 0x') or re.match(r'push \d+$',i):pending.append(int(i.split()[1],0))
    if i.startswith('mov ecx, 0xb') or i.startswith('mov ecx, 5'):mod=int(i.split(', ')[1],0)
    if i.startswith('add edx, '):base=int(i.split(', ')[1],0)
    if i=='push edx':pending.append(('r',base,mod))
    if 'call dword ptr [' in i and '+ 0x190]' in i:value,index=pending[-2],pending[-1];out.append([index,value] if isinstance(value,int) else [index,value[1],value[2]]);pending=[]
   return out
  self.assertEqual(rows(0x1380,279),[[2,11],[6,4],[7,8],[8,55,11],[9,45,11],[10,27,5],[19,35,11],[26,15,11],[27,90,11]])
  self.assertEqual(rows(0x11f0,302),[[2,12],[4,100],[6,5],[7,10],[8,5,11],[9,5,11],[10,29,5],[19,35,11],[23,55,11],[26,75,11],[27,90,11]])
  danc=self.asm(0x1380,279);self.assertIn('mov dword ptr [esi + 0x3cb0], 0xffffffff',danc);self.assertIn('mov dword ptr [esi + 0x3cb4], 0xfffffff1',danc);self.assertLess(danc.index('mov dword ptr [esi + 0x3cb0], 0xffffffff'),danc.index('call dword ptr [0x1000306c]'))
  self.assertEqual(self.easm(0x499310,13)[0],'mov dword ptr [ecx + 0x138], 1')
  res=self.asm(0x1110,186);self.assertIn('push 0x150',res);self.assertIn('mov dword ptr [edi], 0x100034e0',res);self.assertIn('mov dword ptr [edi + 8], 0x100034bc',res);self.assertIn('mov word ptr [ecx + 0x112], 0',res);self.assertIn('call dword ptr [edx + 8]',res)
  self.assertEqual([self.pe.get_data(a,64).split(b'\0')[0] for a in [0x5130,0x5100,0x50d0]],[b'\\Art\\Sprites\\Toyz\\Danc_Y1\\PPom_Y1.spr',b'\\Art\\Sprites\\Toyz\\Danc_Y1\\Sounds_Danc_Y1.txt',b'\\Art\\Sprites\\Toyz\\Danc_Y1\\BEvent_PPom_Y1.txt'])
  for body,size,extra in [(0x14a0,98,True),(0x1320,86,False)]:
   s=self.asm(body,size);self.assertIn('dec eax',s);self.assertIn('mov ecx, 3',s);self.assertIn('call dword ptr [edi + 0x2a4]',s);self.assertEqual('call dword ptr [edx + 0x2ac]' in s,extra);self.assertEqual('add edx, ecx' in s,extra)
   self.assertLess(s.index('mov edi, dword ptr [esi]'),s.index("call dword ptr [0x10003014]"))
 def test_load_info_and_candidate_inventory(self):
  rows=json.loads((ROOT/'tests/petz/fixtures/yellow-cat-dancer-candidate/inventory.json').read_text());self.assertEqual(len(rows),1);row=rows[0]
  self.assertEqual((row['container'],row['size'],row['sha256']),('Toyz/Yellow Cat Dancer.toy',len(self.raw),hashlib.sha256(self.raw).hexdigest()))
  self.assertEqual([(r['type'],r['name']) for r in row['resources']],[('SPR','DANC_Y1'),('SPR','DANC_Y1_AWAY'),('SPR','PPOM_Y1'),('TXT','BEVENT_DANC_Y1'),('TXT','BEVENT_PPOM_Y1'),('TXT','SOUNDS_DANC_Y1')]+[('WAV',f'TDANCER3_{c}') for c in 'ABCDEF']+[('6','1'),('6','63'),('10','1003')])
  for r in row['resources']:self.assertEqual(hashlib.sha256(self.raw[r['offset']:r['offset']+r['size']]).hexdigest(),r['sha256'])
  info=next(r for r in row['resources'] if r['type']=='10');b=self.raw[info['offset']:info['offset']+info['size']];self.assertEqual(struct.unpack('<I',b[:4])[0],2)
  entries=[(b[4+72*i:36+72*i].split(b'\0')[0],b[36+72*i:68+72*i].split(b'\0')[0],struct.unpack('<II',b[68+72*i:76+72*i])) for i in range(2)]
  self.assertEqual(entries,[(b'Sprite_Danc_Y1',b'Yellow Cat Dancer',(10028,3)),(b'Sprite_PPom_Y1',b'Pom-Pom',(10029,1))]) #only the wand has Case bit 2
  from server.petz.ui_assets import decode_ui_sprite
  groups={r['name']:{k:len(v) for k,v in decode_ui_sprite(self.raw[r['offset']:r['offset']+r['size']]).items()} for r in row['resources'] if r['type']=='SPR'}
  self.assertEqual(groups,{'DANC_Y1':{'GrabbedA':1,'DroppedA':7,'RestingA':1},'DANC_Y1_AWAY':{'AwayA':5},'PPOM_Y1':{'UsedA':8}})
 def test_host_stuff_input_and_case_events(self):
  host=self.easm(0x499320,76);self.assertEqual(host[3:6],['push 0','lea edi, [esi + 0x3430]','push 0']);self.assertIn('push 3',host);self.assertIn('call dword ptr [eax + 0x2f0]',host)
  self.assertLess(host.index('call dword ptr [edx + 0x2d8]'),host.index('call dword ptr [eax + 0x14]'));self.assertEqual(self.e32(0x5aead8+0x14),0x4c1c60)
  grab=self.easm(0x4999d0,43);self.assertIn('push 2',grab);self.assertIn('mov edx, dword ptr [esi + 0x3c68]',grab);self.assertIn('mov ecx, dword ptr [esi + 0x3c38]',grab)
  drop=self.easm(0x499a00,97);self.assertIn('fcomp qword ptr [0x5ae750]',drop);self.assertEqual(self.ef64(0x5ae750),30);self.assertIn('push 3',drop);self.assertIn('push 5',drop)
  add=self.easm(0x499a70,226);self.assertIn('push 1',add);self.assertIn('mov eax, dword ptr [esi + 0x3b64]',add);self.assertIn('push 0x85d',add);self.assertIn('push 0x84a50000',add);self.assertIn('mov dword ptr [esi + 0x353c], edi',add)
  rem=self.easm(0x499b60,349);self.assertIn('push 0x63bf30',rem);self.assertIn('push 0x63bfb0',rem);self.assertIn('cmp dword ptr [edi + 0x10c], 3',rem);self.assertIn('add eax, -0x5a',rem);self.assertIn('mov dword ptr [esi + 0x353c], 3',rem)
  dele=self.easm(0x499cc0,37);self.assertLess(dele.index('call dword ptr [eax + 0x6c]'),dele.index('call 0x4a85e0'))
  pom=self.easm(0x499010,131);self.assertIn('push 0x64510c',pom);self.assertEqual(self.exe.get_data(0x64510c-0x400000,8).split(b'\0')[0],b'UsedA');self.assertIn('mov ecx, 5',pom);self.assertIn('mov byte ptr [esi + 0x236], 0',pom)
  self.assertEqual(self.easm(0x4990a0,13)[1:3],['push -1','push 0']);self.assertEqual(self.easm(0x4990b0,13)[1:3],['push -1','push 1'])
  play=self.easm(0x545bcd,24);self.assertEqual(play,['push 2','call dword ptr [eax + 0x18c]','cmp eax, 0xb','jne 0x545c55','mov ecx, dword ptr [edi + 0xc]','mov edx, dword ptr [ecx]','call dword ptr [edx + 0x2ec]']) #playWithSprite plays with the Pom-Pom
 def test_swing_update_constants_and_order(self):
  u=self.easm(0x499370,1620)
  consts={0x5aee40:0.21,0x5aee38:60.0,0x5aa3a8:10.0,0x5aee30:120.0,0x5aee28:40.0,0x5aee20:0.75,0x5aee10:0.25,0x5a9578:0.0}
  for a,v in consts.items():self.assertEqual(self.ef64(a),v);self.assertTrue(any(hex(a) in i for i in u))
  self.assertEqual(struct.unpack('<f',self.exe.get_data(0x5aee18-0x400000,4))[0],struct.unpack('<f',struct.pack('<f',1/3))[0]);self.assertIn('fmul dword ptr [0x5aee18]',u)
  self.assertIn('call 0x463ff0',u);self.assertIn('call 0x463fe0',u);self.assertIn('call 0x4a7670',u);self.assertIn('add edx, -0x5a',u);self.assertIn('add eax, 0x5a',u)
  self.assertIn('fstp dword ptr [esp + 0x14]',u);self.assertIn('fst dword ptr [esp + 0x24]',u);self.assertEqual(u.count('fpatan '),3);self.assertEqual(u.count('fsqrt '),6)
  order=['call dword ptr [edx + 0x21c]','call dword ptr [edx + 0x1d4]','call dword ptr [eax + 0x29c]','push 0x29a','call dword ptr [edx + 0x104]','call dword ptr [edx + 0x274]','call dword ptr [eax + 0x4c]','call dword ptr [edx + 0x48]','call dword ptr [edx + 0x1f8]']
  self.assertEqual([u.index(o) for o in order],sorted(u.index(o) for o in order))
  self.assertIn('mov ebp, dword ptr [esi - 0x110]',u);self.assertIn('call dword ptr [edx + 0xc]',u);self.assertIn('call dword ptr [eax + 0x3a0]',u)
  self.assertEqual(self.e32(0x5aeb0c+0x29c),0x4a8c10);self.assertEqual(self.e32(0x5aeb0c+0x294),0x4a8a80)
 def test_draw_and_curve_hack(self):
  d=self.easm(0x499cf0,222);self.assertIn('call 0x4ac7e0',d);self.assertIn('mov edx, dword ptr [edi + 0x3cb0]',d);self.assertIn('mov esi, dword ptr [edi + 0x3cb4]',d);self.assertEqual(d.count('push 0xf4'),2);self.assertEqual(d.count('call 0x469270'),2);self.assertIn('inc esi',d);self.assertIn('call dword ptr [eax + 0x70]',d)
  c=self.easm(0x469270,1112);self.assertEqual(c[6:17],['cmp eax, 0xff','mov edi, ecx','mov dword ptr [esp + 0x20], 0','jne 0x469293','mov eax, 0xf4','jmp 0x4692b4','test eax, eax','jne 0x46929e','mov eax, 0xf5','jmp 0x4692b4','cmp eax, 8'])
  self.assertIn('mov al, byte ptr [eax + 0x663388]',c);self.assertIn('mov cl, byte ptr [eax*4 + 0x662cda]',c);self.assertIn('call dword ptr [edx + 4]',c);self.assertIn('call dword ptr [eax + 0xc]',c);self.assertIn('call dword ptr [edx + 0x10]',c);self.assertIn('call dword ptr [edx + 8]',c)
  self.assertEqual(c.count('and edx, 0x80000003')+c.count('and eax, 0x80000003'),2);self.assertEqual(c.count('cmp eax, dword ptr [esp + 0x40]'),2);self.assertEqual(c.count('mov byte ptr [ecx + eax + 5], bl'),2) #one first-byte test per 2x2 dot
  self.assertIn('lea ecx, [ebp - 1]',c);self.assertIn('dec ecx',c)
if __name__=='__main__':unittest.main()
