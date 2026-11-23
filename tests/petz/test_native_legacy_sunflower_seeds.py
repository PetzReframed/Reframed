"""Original P3 Sunflower Seeds evidence: Petz 3 ordinals and explicit compatible P5 seed owners."""
import difflib,hashlib,json,os,re,struct,unittest
from pathlib import Path
import pefile
from capstone import Cs,CS_ARCH_X86,CS_MODE_32
from tools.petz.assets.source import game_file
ROOT=Path(__file__).resolve().parents[2]
SOURCE=game_file('Resource/Toyz/Sunflower Seeds.toy')
SHA='fa160f56e8dcf935da7cfbbddca74a1c72a950427d64402e9dc3b7c2865191c2'
# Module-local bodies up to their final RET (GetSprite's entry also spans its jump table and DLLNew).
BODIES=[(4432, 258, 'b61918410eafb2e38f502c971891d87836544e99c3732bb8b6d6e0e4b639b28e'), (4704, 31, '5bf23ea590af848e10f3413d1290013272d5c4a59a5319ce2cb9c4da1730d646'), (4736, 257, 'e6410202ec114a6f18c273ce9e3a1c4188c786d4e37ffc759608557e90542ca3'), (5008, 242, 'c454306a9b7d3e0aaf1e0fe607a354a3633d09f9af3eb49501bdb111953e15fe'), (5264, 167, 'd9e9b674b040d05914b412b2a3bee7b06b9ea62710ec5754496af678395807ba'), (5440, 44, '2ce7997838d965ae827ee8f49cb67beefc8ca4a3ed05bed74cb670e918632468'), (5488, 618, 'b889a9e5363f814be6494d2259633173815123e11a1a0aec85d2dd748672a8a3'), (6064, 42, 'e36f7758a2176b842c9cfde3651dc87c192cdccecd283276eaddef44b3a576ca'), (6112, 31, '9d8c32d53dee92b88db94eb544887e82af1505116e1a8aa34ce4d93bf0bc3f05'), (6144, 42, 'c64efc7300b9843068b80e1c9ab772d527994715649b819922fb618f256ac01d'), (6192, 42, 'fd802b59fb54a0a1daeb529182a1ce7af986b7fa6470cb2c780de605d01d4cca'), (6256, 33, 'db921cff2f8ebe0ee4cb4d108563a8575f6b0ad909aa02b70261ccb7ecba32ba'), (6336, 6, '4a99acf008e4030ee546f9e365e939416dacad9b784a279dbb8f3ce56511ecad')]
P3_EXE=Path(os.environ.get('PETZ3_GAME_DIR',''))/'Petz 3.exe'
P5_EXE=Path(os.environ.get('PETZ_GAME_DIR',''))/'Petz 5.exe'
MD=Cs(CS_ARCH_X86,CS_MODE_32)
def exe(path):
 if not path.exists():raise unittest.SkipTest(f'{path.name} is not installed')
 pe=pefile.PE(str(path),fast_load=True);pe.parse_data_directories(directories=[pefile.DIRECTORY_ENTRY['IMAGE_DIRECTORY_ENTRY_EXPORT']]);return pe
def exports(pe):
 base=pe.OPTIONAL_HEADER.ImageBase;ordinals={};addresses={};named={}
 for s in pe.DIRECTORY_ENTRY_EXPORT.symbols:
  if s.name:n=s.name.decode();ordinals[s.ordinal]=n;addresses.setdefault(base+s.address,[]).append(n);named[n]=base+s.address
 return ordinals,addresses,named
def asm(pe,va,size):return{i.address:f'{i.mnemonic} {i.op_str}'.strip()for i in MD.disasm(pe.get_data(va-pe.OPTIONAL_HEADER.ImageBase,size),va)}
def body(pe,va,size):return list(MD.disasm(pe.get_data(va-0x400000,size),va))
# Explicit P3 -> P5 layout. Host 3420, member 363c, banner 3640 and Alpo flags
# 364c..365f move +10; parent 3a54, depth 3a5c, film 3b14 and Away 3b50 +110.
# Sprite_SBox's inner rectangle 3b58..3b64 and head 3b68 +110; Sprite_Seed packs
# seed/live bytes 3b5c/3b5d after variety 3b58, so its fields map one by one.
COMMON={0x3420:0x3430,0x3424:0x3434,0x363c:0x364c,0x3640:0x3650,0x3a54:0x3b64,0x3a5c:0x3b6c,0x3b14:0x3c24,0x3b50:0x3c60,**{a:a+0x10 for a in range(0x364c,0x3660)}}
BOX={**COMMON,0x3b58:0x3c68,0x3b5c:0x3c6c,0x3b60:0x3c70,0x3b64:0x3c74,0x3b68:0x3c78}
SEED={**COMMON,0x3b58:0x3c6c,0x3b5c:0x3c68,0x3b5d:0x3c70,0x3b60:0x3c74,0x3b64:0x3c78,0x3b68:0x3c7c,0x3b6c:0x3c80,0x3b70:0x3c84,0x3b74:0x3c88,0x3b78:0x3c90}
# Root virtual slots: P3 lacks P5 +30 (GetLevitateRect) and +278.
def slot(v):return v if v<0x30 else v+4 if v<0x274 else v+8
def normalized(ins,fields=None):
 out=[]
 for i in ins:
  o=i.op_str
  if fields is not None:
   def field(m):
    reg,v=m.group(1),int(m.group(2),16)
    if v in fields:v=fields[v]
    elif v+0x3420 in fields:v=fields[v+0x3420]-0x3430
    return f'[{reg} + {hex(v)}]'
   o=re.sub(r'\[(\w+) \+ 0x([0-9a-f]+)\]',lambda m:f'[{m.group(1)} + {hex(slot(int(m.group(2),16)))}]',o)if i.mnemonic=='call'else re.sub(r'\[(\w+) \+ 0x([0-9a-f]+)\]',field,o)
   o=o.replace('- 0x3420]','- 0x3430]')
  out.append((i.mnemonic+' '+re.sub(r'0x[0-9a-f]{5,8}','ADDR',o)).strip())
 return out
def changed(a,b):return [l for l in difflib.unified_diff(a,b,n=0,lineterm='')if not l.startswith(('---','+++','@@'))]

class LegacySunflowerSeedsSource(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  cls.p=pefile.PE(data=SOURCE.read_bytes());cls.asm=asm(cls.p,0x10001000,0x10fd)
 def word(self,rva):return self.p.get_dword_at_rva(rva)
 def thunk(self,ordinals,va):
  code=self.p.get_data(va-0x10000000,6)
  if code[:2]!=b'\xff\x25':return None
  return self.imports(ordinals)[struct.unpack('<I',code[2:])[0]]
 def imports(self,ordinals):return{i.address:(i.name.decode()if i.name else ordinals[i.ordinal])for d in self.p.DIRECTORY_ENTRY_IMPORT for i in d.imports}
 def test_identity_bodies_factory_and_original_layout(self):
  self.assertEqual(hashlib.sha256(SOURCE.read_bytes()).hexdigest(),SHA);self.assertEqual(self.p.FILE_HEADER.TimeDateStamp,919357017)
  self.assertEqual({x.name.decode():x.address for x in self.p.DIRECTORY_ENTRY_EXPORT.symbols},{'GetDLLVersion':0x18c0,'GetFilmstrip':0x1870,'GetLoadInfo':0x1540,'GetSprite':0x1570});self.assertEqual(self.word(0x5044),0x43000104)
  for r,n,h in BODIES:
   data=self.p.get_data(r,n);self.assertEqual(hashlib.sha256(data).hexdigest(),h,hex(r));last=list(MD.disasm(data,0x10000000+r))[-1];self.assertEqual(last.mnemonic,'ret');self.assertEqual(last.address+last.size,0x10000000+r+n)
  self.assertEqual(struct.unpack('<5I',self.p.get_data(0x1798,20)),(0x100015ac,0x10001649,0x100016e3,0x1000170f,0x1000173b))
  for va,text in{0x100015ac:'push 0x3b74',0x10001649:'push 0x3b84',0x100015e9:'lea eax, [esi + 0x3b68]',0x10001687:'lea eax, [esi + 0x3b78]',0x10001610:'call dword ptr [0x100033a8]',0x100016aa:'call dword ptr [0x100033a4]',0x1000161c:'mov dword ptr [esi], 0x10003844',0x100016b6:'mov dword ptr [esi], 0x100034e4',0x10001707:'mov dword ptr [esi], 0x1000347c'}.items():self.assertEqual(self.asm[va],text,hex(va))
  self.assertEqual([struct.unpack('<2i',self.p.get_data(t,8))for t in(0x3b38,0x3b30,0x37e0,0x37d8)],[(-0x130,0x3b68-0x130),(-4,0x3b68-0x3424),(-0x130,0x3b78-0x130),(-4,0x3b78-0x3424)])
  self.assertEqual([self.p.get_string_at_rva(self.word(0x5030+4*k)-0x10000000)for k in range(5)],[b'Sprite_SBox_S1',b'Sprite_Seed_S1',b'XDownload',b'XDownload',b'XDownload'])
  for rva,text in{0x5124:b'\\Art\\Sprites\\Toyz\\SBox_S1\\Seed_S1.flm',0x50f8:b'\\Art\\Sprites\\Toyz\\SBox_S1\\Seed_S1_Away.flm',0x50c8:b'\\Art\\Sprites\\Toyz\\SBox_S1\\BEvent_Seed_S1.txt',0x52c8:b'\\Resource\\Toyz\\Sunflower Seeds.toy'}.items():self.assertEqual(self.p.get_string_at_rva(rva),text)
  # Seed resources 1150: original P3 Filmstrip 0x124 with module tables 346c/344c, film 3b14, Away 3b50, banner 3640.
  for va,text in{0x1000116c:'push 0x124',0x10001197:'mov dword ptr [edi], 0x1000346c',0x1000119d:'mov dword ptr [edi + 8], 0x1000344c',0x100011b9:'mov dword ptr [esi + 0x3b14], ecx',0x10001214:'mov dword ptr [esi + 0x3b50], ecx',0x10001228:'add esi, 0x3640'}.items():self.assertEqual(self.asm[va],text,hex(va))
 def test_module_adjectives_foley_and_dispense(self):
  seed=[self.asm[a]for a in sorted(self.asm)if 0x10001280<=a<0x10001380];box=[self.asm[a]for a in sorted(self.asm)if 0x10001390<=a<0x10001480]
  self.assertEqual(seed.count('call edi'),5);self.assertEqual(sum(x.startswith('call dword ptr [')and x.endswith('+ 0x18c]')for x in seed),10)
  for x in['push 0x1f','push 3','push 0x1b','add edx, 0xa','add edx, 0x1c','add edx, 0x19','push 0xc','add edx, 0xf','push 0x1a','push 0x64','push 0x1c']:self.assertIn(x,seed)
  self.assertEqual(self.asm[0x10001376],'call dword ptr [0x100031f8]')  # every call, first or restored, continues into P3 InitToyExtraCode
  self.assertEqual(box.count('call edi'),6)
  for x in['push 0x1e','push 9','push 0x1b','add edx, 0x37','mov ecx, 5','add edx, 0x1c','add edx, 0xa','push 0x13','add edx, 5','push 0x1a']:self.assertIn(x,box)
  for va,text in{0x100014c4:'call dword ptr [edx + 0x2a4]',0x100014e4:'and eax, 3',0x1000151b:'and eax, 1',0x10001522:'add eax, 4',0x10001529:'call dword ptr [edi + 0x29c]',0x100017bc:'push 0',0x100017be:'push 1',0x100017c5:'push 2',0x100017c7:'call dword ptr [0x100033b4]'}.items():self.assertEqual(self.asm[va],text,hex(va))
 def test_petz3_ordinals_and_explicit_slot_translation(self):
  p3=exe(P3_EXE);p5=exe(P5_EXE);ordinals,addresses,named=exports(p3);_,addresses5,named5=exports(p5);imports=self.imports(ordinals)
  self.assertEqual(sum(1 for d in self.p.DIRECTORY_ENTRY_IMPORT for i in d.imports if not i.name),245)
  for iat,name in{0x100033a4:'??0Sprite_Seed@@QAE@XZ',0x100033a8:'??0Sprite_SBox@@QAE@XZ',0x10003030:'?RunAlways@Sprite_Seed@@UAEXXZ',0x100031f8:'?InitToyExtraCode@Sprite_Seed@@UAEX_NPAVHost@@@Z',0x100033b4:'?DLLNew@XDownload@@SAPAV1@W4ELoadType@@PBDH@Z',0x100033d8:'??0Filmstrip@@QAE@PBVXLibraryList@@@Z',0x100033d0:'?LoadFilmstrip@Filmstrip@@QAEXPBD@Z',0x100031f0:'?FixRects@Sprite_SBox@@UAEX_N@Z'}.items():self.assertEqual(imports[iat],name)
  table=lambda pe,addr,va,n:[addr.get(pe.get_dword_at_rva(va-0x400000+4*k),[])for k in range(n)]
  for module_root,exe_root,count,local in[(0x34e4,'??_7Sprite_Seed@@6BXSound@@@',189,[0,0x2d8,0x2dc]),(0x3844,'??_7Sprite_SBox@@6BXSound@@@',187,[0,0x2a0,0x2dc,0x2e8])]:
   with self.subTest(root=hex(module_root)):
    original=table(p3,addresses,named[exe_root],count)
    found=[k*4 for k in range(count)if self.thunk(ordinals,self.word(module_root+4*k))is None];self.assertEqual(found,local)
    for k in range(1,count):
     name=self.thunk(ordinals,self.word(module_root+4*k))
     if name:self.assertIn(name,original[k],hex(k*4))
  seed3=table(p3,addresses,named['??_7Sprite_Seed@@6BXSound@@@'],189);seed5=table(p5,addresses5,named5['??_7Sprite_Seed@@6BXSound@@@'],191)
  for k,names in enumerate(seed3):
   own=[n for n in names if '@Sprite_Seed@@'in n]
   if own:self.assertTrue(set(own)&set(seed5[slot(k*4)//4]),(hex(k*4),own))
  for p3slot,p5slot,name in[(0x30,0x34,'?GetDrawPoint@XSprite'),(0x18c,0x190,'?SetAdjValue@AlpoSprite'),(0x214,0x218,'?SetGrabable@AlpoSprite'),(0x218,0x21c,'?GetGrabbing@AlpoSprite'),(0x270,0x274,'?SetUsed@Sprite_Seed'),(0x29c,0x2a4,'?PlaySoundIndex@AlpoSprite'),(0x2a4,0x2ac,'?PlaySurfaceContactSound@AlpoSprite'),(0x2d8,0x2e0,'?InitToyResources@ToySprite'),(0x2dc,0x2e4,'?InitToyExtraCode@Sprite_Seed'),(0x2e8,0x2f0,'?SetLive@Sprite_Seed'),(0x2f0,0x2f8,'?SetRush@Sprite_Seed')]:
   self.assertEqual(slot(p3slot),p5slot);self.assertTrue(any(n.startswith(name)for n in seed3[p3slot//4]),name);self.assertTrue(any(n.startswith(name)for n in seed5[p5slot//4]),name)
  self.assertEqual(table(p3,addresses,named['??_7Area@@6BHost@@@'],0x12)[0x44//4],['?GetAdjRegion@Area@@UBEABVXRegion@@W4EAreaAdj@@@Z'])
  self.assertEqual(named['?g_Case@@3V?$XTSmartPtr@PAVSprite_Case@@@@A']+0xc,0x631af4);self.assertEqual(named['?g_Oberon@@3VOberon@@A']+0x10,0x6313c8)
 def test_p3_seed_and_box_bodies_equal_p5_under_explicit_layout(self):
  p3=exe(P3_EXE);p5=exe(P5_EXE)
  for name,a,n,b,m,fields,allowed in[('InitToyHostStuff',0x4fc6b0,0x20,0x4a28b0,0x20,BOX,[]),('GetNewSeed',0x4fca20,0x35,0x4a2c30,0x35,BOX,[]),('RemAlpoExtraCode',0x4fe190,0x30,0x4a4d20,0x30,BOX,[]),
    ('GetLive',0x4fb990,7,0x4a1e20,7,SEED,[]),('GetEatenSize',0x4fb9a0,7,0x49e3b0,7,SEED,[]),('GetFullyEatenSize',0x4fb9b0,7,0x4a1e30,7,SEED,[]),('SetDead',0x4fc390,0x16,0x4a2520,0x16,SEED,[]),('GetRooted',0x4fc4c0,7,0x4a2690,7,SEED,[]),('RunClicksGrabbed',0x4fc0e0,0x35,0x4a22c0,0x35,SEED,[]),('GetEatOffset',0x4e6f80,0x56,0x4a2630,0x56,SEED,[]),
    ('SetLive',0x4fc330,0x51,0x4a24c0,0x57,SEED,['+mov byte ptr [ecx + 0x3669], dl']),('RunClicksDropped',0x4fc120,0x54,0x4a2300,0x54,SEED,['-mov ecx, 0x70','+mov ecx, 0xa0','-add edx, 0x380','+add edx, 0x500'])]:
   with self.subTest(name=name):self.assertEqual(changed(normalized(body(p3,a,n),fields),normalized(body(p5,b,m))),allowed)
 def test_p3_seed_growth_constants_guarded_groups_and_region(self):
  p3=exe(P3_EXE);ctor=asm(p3,0x4fbb20,0x172);run=asm(p3,0x4fbdb0,0x365);init=asm(p3,0x4fbd00,0xa6);rush=asm(p3,0x4fc240,0xe3);eat=asm(p3,0x4fc3b0,0x108);used=asm(p3,0x4fc180,0xbf);removed=asm(p3,0x4fc4d0,0x5a)
  for table,va,text in[(ctor,0x4fbc24,'mov ecx, 3'),(ctor,0x4fbc31,'mov eax, 5'),(ctor,0x4fbc61,'mov ecx, 0x380'),(ctor,0x4fbc79,'add edx, 0x70'),(ctor,0x4fbc66,'mov dword ptr [esi + 0x3b74], 0xa'),
    (run,0x4fbdb9,'call 0x41d680'),(run,0x4fbdbe,'mov al, byte ptr [esi + 0x73c]'),(run,0x4fbdcc,'mov eax, dword ptr [esi + 0x634]'),(run,0x4fbe03,'call dword ptr [eax + 0x218]'),(run,0x4fbe3c,'mov edi, dword ptr [0x6313c8]'),(run,0x4fbe49,'call dword ptr [edx + 0x30]'),(run,0x4fbe58,'call dword ptr [edx + 0x44]'),
    (run,0x4fbe5f,'cmp eax, dword ptr [edi + 0x1c]'),(run,0x4fbe85,'mov eax, dword ptr [edi + 4]'),(run,0x4fbec7,'call dword ptr [edx + 0x2e8]'),(run,0x4fbf0b,'mov ecx, 0x70'),(run,0x4fbf12,'add edx, 0x380'),(run,0x4fbf36,'mov ebx, dword ptr [ecx*4 + 0x620030]'),(run,0x4fbf48,'jl 0x4fbf5e'),
    (run,0x4fbff2,'mov ecx, 0x38'),(run,0x4fbff9,'add edx, 0xe0'),(run,0x4fc00b,'mov ecx, 0x70'),(run,0x4fc012,'add edx, 0x380'),(run,0x4fc059,'mov ebx, dword ptr [eax*4 + 0x620030]'),(run,0x4fc069,'jl 0x4fc07b'),(run,0x4fc095,'call dword ptr [edx + 0x214]'),(run,0x4fc0bb,'and eax, 0xffffd8f0'),(run,0x4fc0c0,'mov dword ptr [esi + 0x63c], eax'),
    (init,0x4fbd12,'call dword ptr [eax + 0x2e8]'),(init,0x4fbd52,'mov ecx, 0x70'),(init,0x4fbd5f,'add edx, 0x380'),(init,0x4fbd7d,'mov edi, dword ptr [ecx*4 + 0x620030]'),(init,0x4fbd8f,'jl 0x4fbda1'),
    (rush,0x4fc283,'mov ebx, dword ptr [edx*4 + 0x61ffe8]'),(rush,0x4fc2d3,'mov ecx, 0x38'),(rush,0x4fc2da,'add edx, 0xe0'),(rush,0x4fc2ec,'mov ecx, 0x70'),(rush,0x4fc2f3,'add edx, 0x380'),
    (eat,0x4fc42c,'mov ecx, 0x38'),(eat,0x4fc433,'add edx, 0xe0'),(eat,0x4fc445,'mov ecx, 0x70'),(eat,0x4fc44c,'add edx, 0x380'),(eat,0x4fc48a,'mov esi, dword ptr [ecx*4 + 0x61ffe8]'),
    (used,0x4fc1c7,'mov ebx, dword ptr [edx*4 + 0x61ffe8]'),(used,0x4fc203,'mov edi, dword ptr [edx*4 + 0x620078]'),(used,0x4fc213,'jl 0x4fc239'),(used,0x4fc233,'call dword ptr [eax + 0x2a0]'),(removed,0x4fc4fe,'mov eax, dword ptr [eax*4 + 0x620078]')]:
   self.assertEqual(table[va],text,hex(va))
  # No +2c custom region test exists in P3: only bounds and rectangles (4fca60).
  self.assertFalse(any('+ 0x2c]'in x for x in run.values()));self.assertEqual(run[0x4fbe97],'call 0x4fca60')
  # Every film push is guarded: GetCommentIndex < 0 skips PushGroup(index).
  for t in(run,init,rush,eat,used):self.assertEqual(sum(x=='call 0x548aa0'for x in t.values()),2*sum(x=='call 0x548c60'for x in t.values()))
 def test_original_tables_name_missing_bloom_and_young_planted_groups(self):
  p3=exe(P3_EXE);p5=exe(P5_EXE)
  names=lambda pe,va:[pe.get_string_at_rva(pe.get_dword_at_rva(va-0x400000+4*k)-0x400000).decode()for k in range(18)]
  for a,b in[(0x61ffe8,0x646a4c),(0x620030,0x646a94),(0x620078,0x646adc)]:self.assertEqual(names(p3,a),names(p5,b))
  bloom=names(p3,0x620030);planted=names(p3,0x620078);self.assertEqual([bloom[0],bloom[6],bloom[12]],['BloomAA','BloomBA','BloomCA']);self.assertEqual(planted[4:6],['PlantedDE','PlantedDF'])
  from server.petz.assets import PeFile
  from server.petz.legacy_filmstrip import legacy_filmstrip_sprite
  from server.petz.ui_assets import decode_ui_sprite
  pe=PeFile(SOURCE);film=decode_ui_sprite(legacy_filmstrip_sprite(pe.get('FLH','SEED_S1'),pe.get('FLM','SEED_S1')))
  for name in['BloomAA','BloomBA','BloomCA','PlantedDE','PlantedDF']:self.assertNotIn(name,film)
  for v in'ABC':
   for s in'ABCDEF':self.assertIn('Used'+v+s,film);self.assertIn('Planted'+v+s,film)
   self.assertEqual(len(film['Planted'+v+'A']),1)
  box=decode_ui_sprite(legacy_filmstrip_sprite(pe.get('FLH','SBOX_S1'),pe.get('FLM','SBOX_S1')));self.assertEqual(set(box),{'GrabbedA','DroppedA','RestingA'})
 def test_p3_box_drop_insertion_and_fixrects_keep_p5_semantics(self):
  p3=exe(P3_EXE);drop=asm(p3,0x4fc6d0,0xf9);move=asm(p3,0x4fc7d0,0x8f);fix=asm(p3,0x4fc860,0x1b1)
  for table,va,text in[(drop,0x4fc6e4,'call dword ptr [eax + 0x30]'),(drop,0x4fc71d,'mov ecx, dword ptr [0x639220]'),(drop,0x4fc764,'call dword ptr [edx + 0x154]'),(drop,0x4fc772,'call dword ptr [eax + 0x1a4]'),(drop,0x4fc77c,'mov eax, 2'),(drop,0x4fc789,'mov esi, dword ptr [esi + 0x3a54]'),(drop,0x4fc7b2,'mov eax, 1'),
    (move,0x4fc7e3,'call dword ptr [eax + 0x188]'),(move,0x4fc7ed,'cmp eax, 0x1f'),(move,0x4fc7fc,'call dword ptr [edx + 0x68]'),(move,0x4fc83e,'call dword ptr [edx + 0x34]'),(move,0x4fc846,'call dword ptr [edx + 0x228]'),(move,0x4fc850,'call 0x472eb0'),
    (fix,0x4fc8de,'call dword ptr [edx + 0x234]'),(fix,0x4fc8f7,'call dword ptr [eax + 0x238]'),(fix,0x4fc927,'mov eax, dword ptr [esi + 0x3a54]'),(fix,0x4fc94a,'cmp eax, dword ptr [0x631af4]'),(fix,0x4fc958,'add eax, 0xf'),(fix,0x4fc969,'add ecx, 0x14'),(fix,0x4fc9b4,'call dword ptr [edx + 0x34]'),(fix,0x4fc9dd,'call dword ptr [edx + 0x228]')]:
   self.assertEqual(table[va],text,hex(va))
  self.assertEqual(p3.get_data(0x405d40-0x400000,3),b'\xb0\x01\xc3')  # GetMoreRoom: always true
 def test_candidate_preserves_original_rows_and_derives_exact_sprites(self):
  path=ROOT/'tests/petz/fixtures/legacy-sunflower-seeds-candidate/inventory.json'
  if not path.exists():self.skipTest('Sunflower Seeds candidate inventory has not been prepared')
  from server.petz.assets import PeFile
  from server.petz.legacy_filmstrip import legacy_filmstrip_sprite
  row=json.loads(path.read_text())[0];pe=PeFile(SOURCE);self.assertEqual((row['container'],row['sha256'],row['size']),('Toyz/Sunflower Seeds.toy',SHA,SOURCE.stat().st_size))
  originals=[x for x in row['resources']if 'conversion'not in x];self.assertEqual(len(originals),len(pe.resources))
  self.assertEqual(sorted(x['name']for x in row['resources']if 'conversion'in x),['SBOX_S1','SBOX_S1_AWAY','SEED_S1','SEED_S1_AWAY'])
  for item in row['resources']:
   with self.subTest(type=item['type'],name=item['name']):
    if 'conversion'in item:
     self.assertEqual((item['conversion'],item['type']),('flh101-flm-to-spr-v1','SPR'));data=legacy_filmstrip_sprite(pe.get('FLH',item['name']),pe.get('FLM',item['name']));source=next(x for x in pe.resources if x.kind=='FLH'and str(x.name)==str(item['name']))
    else:data=pe.get(item['type'],item['name']);source=next(x for x in pe.resources if str(x.kind)==str(item['type'])and str(x.name)==str(item['name']))
    self.assertEqual(item['offset'],source.offset);self.assertEqual(len(data),item['size']);self.assertEqual(hashlib.sha256(data).hexdigest(),item['sha256'])
if __name__=='__main__':unittest.main()
