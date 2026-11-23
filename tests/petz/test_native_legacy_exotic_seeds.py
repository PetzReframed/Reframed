"""Original P4 Exotic Seeds I/II evidence and their explicit compatible P5 seed owners."""
import difflib,hashlib,json,os,re,struct,unittest
from pathlib import Path
import pefile
from capstone import Cs,CS_ARCH_X86,CS_MODE_32
from tools.petz.assets.source import game_file
ROOT=Path(__file__).resolve().parents[2]
TOYZ=game_file('Resource/Toyz')
MODULES={'Exotic Seeds I.toy':('e38477c704ea428e6870988d4dce154ce6cae74f38efec9f560dbfdb4640e361','E1',959242959),'Exotic Seeds II.toy':('1163d97f3cd13855fd19b2ac1387842dfb2870bbaf2ad303c0c3fcb3220e7b57','E2',959242960)}
# Every module-local body up to its final RET; both modules carry identical bytes.
BODIES=[(4320, 194, 'f7438d2286daa2449d34ba7757ac20709a75f68e5fb01c7ae88213fad7f27671'), (4528, 7, 'c1d495695cce58a24fe42a6c5d67b94a8b6c3bd7ded7cf4387324c71419d1884'), (4544, 7, '0043fb867836b262120388020a072ae5696f460923e59c648cc6f26a5cc4319b'), (4560, 7, '4a2ad876915df0599cff81e73cca06851726f73c36b70fd5547908a596a70541'), (4576, 43, 'eaec2fbf92bcb0b73b3fd6d006776520b63cad202a9213058a2acae53919d58a'), (4624, 260, '55d8856e52e2eb662a3d57743ec9da4bb19f941e185479761d200580110cd51b'), (4896, 32, '92b91ff68b32a2b6c59775bf6855b7d85e47a35988f083764350c499d729704b'), (4928, 370, '4ac89aaa9ead3bbd229d9ae0002bbd7283349a3991eeb76d575bc33afb3a9e0d'), (5312, 310, 'c6efef349991b437ba6362ca7838a739124bdce344e09f6d52367ae5c1c87ee5'), (5632, 874, 'd8117c53f75bc70aea6e00b18b34ec5b9e6db5c034d5d3882954b169956d2005'), (6512, 55, '03ab615b26f0bfac362a8bf6fb70d1ec68fc9540fe787c38d80c042dff3f01f4'), (6576, 86, 'dfbe3ab831419c78ecb49f5d10d2dbe40eedb34aae9c8da35ee7739a7f9b8313'), (6672, 129, 'e9120cac36ab0fca4c1ea3b3272e11231ff0f3d74bf37bd89743db5cff7bd0f5'), (6816, 195, '6f6f0e22e909c83f624e0389681103eb92d3928eebf1934a22758f504b396a9a'), (7024, 81, 'c0029ed7792952067566f9e97afaca5a284409795f25e70a7cd9438567b03aaf'), (7120, 22, 'eabe3cbce6ee224b1d56628d93f2b379e92b88352db4b61d5849fa77ae4a462d'), (7152, 230, '15f0bb321f82fec210b141f2c5f45281e60e460cc4e04157395b4bc1218c86b3'), (7392, 86, '7b97f1b40d8504e9b8accc7c2b6f22edc264ce498ce12d3d4e519dd1c94f43af'), (7488, 7, 'c1d495695cce58a24fe42a6c5d67b94a8b6c3bd7ded7cf4387324c71419d1884'), (7504, 90, '5f764983846cf059363cc28f8dc09d43e33f377bfec2cc0c6dbcc4b937cf85e8'), (7600, 442, 'ce300ce92cc16c9461dad4e9764cf1f33f97941c761fe1cdc0204e1cac9f1518'), (8048, 242, '5ebeda7de3385e6391345ecafdde4d60020c2754299894e6edd7fa89a25eeccb'), (8304, 167, 'c99143096673bf8cd7596d6fcf007c5469b664fc7a796fceaaa077a66f2c6703'), (8480, 44, '163340f99e50ac5349bc1ed0cc9e306979056cf659573db0666fa5abfd983e51'), (8528, 362, '3ebe82de310c685cea47d0c57b2316b45d176a66174035f36f7a8d0fd4dbbd80'), (8848, 42, '9884e3f413f7b5820315998868dc3c1c16c6cf0c114a782c641fe3fa899fe33e'), (8896, 32, '2c52c8db909b9a1e1f145d97c0d0a3d0754059c81d9817bd2f2538e65a96c02b'), (8928, 43, '4c47a00ed1b31939cbb7306b310f81c9163cccf1f29647edb2a0465be865087a'), (8976, 148, '0b88478df7612851fb1079e153f1f204be432c7bd26ff0db3e288a5d337aac1d'), (9136, 33, '4cadfe23efbdb7152f0f2717bf808983d196e2ea02f756216ede7d655479a8f8'), (9184, 13, '68a709cf885d88aef2e682917e6a8543d181cbf62b2a5d939e8b4e01bbd92263'), (9200, 6, '37712db3ef383e50607e7030be66a195de40acc91b764968e7a3e6056ea7c29f'), (9216, 48, 'ed91ef36b53c39b58ca315295759bc4883ac5a23e5a7bc4a05a64a45170574ae'), (9264, 27, 'bbb18f4baa33db09a416ee8f3c3ad883124162f5597b910ccfe8c914283e1440')]
P4_EXE=Path(os.environ.get('PETZ4_GAME_DIR',''))/'Petz 4.exe'
P5_EXE=Path(os.environ.get('PETZ_GAME_DIR',''))/'Petz 5.exe'
MD=Cs(CS_ARCH_X86,CS_MODE_32)
def exe(path):
 if not path.exists():raise unittest.SkipTest(f'{path.name} is not installed')
 pe=pefile.PE(str(path),fast_load=True);pe.parse_data_directories(directories=[pefile.DIRECTORY_ENTRY['IMAGE_DIRECTORY_ENTRY_EXPORT']]);return pe
def exports(pe):
 base=pe.OPTIONAL_HEADER.ImageBase;names={};addresses={}
 for s in pe.DIRECTORY_ENTRY_EXPORT.symbols:
  if s.name:n=s.name.decode();names[s.ordinal]=n;addresses.setdefault(base+s.address,[]).append(n)
 return names,addresses,{n:base+s.address for s in pe.DIRECTORY_ENTRY_EXPORT.symbols if s.name for n in[s.name.decode()]}
def table_names(pe,addresses,va,count):return [addresses.get(pe.get_dword_at_rva(va-0x400000+4*k),[]) for k in range(count)]
def body(pe,va,size):return list(MD.disasm(pe.get_data(va-pe.OPTIONAL_HEADER.ImageBase,size),va))
# Explicit P4 -> P5 layout: tail fields from 3c70 and Host-relative 840.. move -8,
# parent/depth 3b68/3b70 -4 (Host 738/740), film 3c2c/3c68 -8, Filmstrip stack
# +14 -> Petz5Filmstrip +114, root slots from +198 -4; addresses are opaque.
def normalized(ins,legacy=False,film=False):
 out=[]
 for i in ins:
  o=i.op_str
  if legacy:
   def field(m):
    reg,v=m.group(1),int(m.group(2),16)
    if 0x3c70<=v<=0x3c98 or 0x840<=v<=0x860 or v in(0x3c2c,0x3c68,0x7fc):v-=8
    elif v in(0x3b68,0x3b70,0x738,0x740):v-=4
    elif film and v==0x14 and reg=='ecx':v=0x114
    return f'[{reg} + {hex(v)}]'
   o=re.sub(r'\[(\w+) \+ 0x([0-9a-f]+)\]',field,o)
   if i.mnemonic=='call':o=re.sub(r'\[(\w+) \+ 0x([0-9a-f]+)\]',lambda m:f'[{m.group(1)} + {hex(int(m.group(2),16)-4 if int(m.group(2),16)>=0x198 else int(m.group(2),16))}]',o)
  o=re.sub(r'0x[0-9a-f]{5,8}','ADDR',o).replace('dword ptr [ADDR]','ADDR') if i.mnemonic=='call' else re.sub(r'0x[0-9a-f]{5,8}','ADDR',o)
  out.append((i.mnemonic+' '+o).strip())
 return out
def changed(a,b):return [l for l in difflib.unified_diff(a,b,n=0,lineterm='') if not l.startswith(('---','+++','@@'))]

class LegacyExoticSeedsSource(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  cls.pe={n:pefile.PE(data=(TOYZ/n).read_bytes())for n in MODULES};cls.p=cls.pe['Exotic Seeds I.toy']
  cls.asm={i.address:f'{i.mnemonic} {i.op_str}'.strip() for i in MD.disasm(cls.p.get_data(0x1000,0x1bf3),0x10001000)}
 def word(self,rva,p=None):return (p or self.p).get_dword_at_rva(rva)
 def ins(self,va):return self.asm[va]
 def test_exact_modules_share_complete_code_and_tables(self):
  for name,(sha,code,stamp)in MODULES.items():
   with self.subTest(name=name):
    p=self.pe[name];self.assertEqual(hashlib.sha256((TOYZ/name).read_bytes()).hexdigest(),sha);self.assertEqual(p.FILE_HEADER.TimeDateStamp,stamp)
    self.assertEqual({x.name.decode():x.address for x in p.DIRECTORY_ENTRY_EXPORT.symbols},{'GetDLLVersion':0x23f0,'GetFilmstrip':0x23b0,'GetLoadInfo':0x2120,'GetSprite':0x2150})
    self.assertEqual(self.word(0x517c,p),0x44000004);self.assertEqual(p.get_data(0x1000,0x1bf3),self.p.get_data(0x1000,0x1bf3))
    self.assertEqual(p.get_data(0x3008,0x1500),self.p.get_data(0x3008,0x1500))  # IAT, vtables, vb tables, EH data
    for r,n,h in BODIES:
     data=p.get_data(r,n);self.assertEqual(hashlib.sha256(data).hexdigest(),h,hex(r));last=list(MD.disasm(data,0x10000000+r))[-1];self.assertEqual(last.mnemonic,'ret');self.assertEqual(last.address+last.size,0x10000000+r+n)
    self.assertEqual([p.get_string_at_rva(self.word(0x5168+4*k,p)-0x10000000)for k in range(5)],[f'Sprite_FlowerBox_{code}'.encode(),f'Sprite_Flower_{code}'.encode(),b'XDownload',b'XDownload',b'XDownload'])
    self.assertEqual(p.get_string_at_rva(0x56b0),f'\\Art\\Sprites\\Toyz\\FlowerBox_{code}\\Flower_{code}.flm'.encode());self.assertEqual(p.get_string_at_rva(0x567c),f'\\Art\\Sprites\\Toyz\\FlowerBox_{code}\\Flower_{code}_Away.flm'.encode());self.assertEqual(p.get_string_at_rva(0x5648),f'\\Art\\Sprites\\Toyz\\FlowerBox_{code}\\BEvent_Flower_{code}.txt'.encode())
    self.assertEqual(p.get_string_at_rva(0x5784),f'\\Resource\\Toyz\\{name}'.encode())
 def test_factory_original_allocations_and_compatible_heads(self):
  self.assertEqual(struct.unpack('<5I',self.p.get_data(0x227c,20)),(0x10002177,0x100021f9,0x1000221e,0x1000221e,0x1000223f))
  self.assertEqual(self.ins(0x10002161),'mov eax, dword ptr [edi + 0x308]');self.assertEqual(self.ins(0x10002177),'push 0x3c8c');self.assertEqual(self.ins(0x100021f9),'push 0x3ca4');self.assertEqual(self.ins(0x1000220f),'call 0x100014c0')
  self.assertEqual(self.ins(0x1000218f),'mov dword ptr [esi + 0x130], 0x10003b38');self.assertEqual(self.ins(0x100021a9),'lea eax, [esi + 0x3c80]');self.assertEqual(self.ins(0x1000150e),'lea eax, [esi + 0x3c98]')
  for va,table in[(0x100021cf,0x3838),(0x100021d5,0x3804),(0x100021df,0x37f4),(0x10001535+6,0x3498)]:self.assertIn(hex(0x10000000+table),self.ins(va))
  self.assertEqual(struct.unpack('<2i',self.p.get_data(0x3b38,8)),(-0x130,0x3c80-0x130));self.assertEqual(struct.unpack('<2i',self.p.get_data(0x3b30,8)),(-4,0x3c80-0x3434))
  self.assertEqual(struct.unpack('<2i',self.p.get_data(0x37cc,8)),(-0x130,0x3c98-0x130));self.assertEqual(struct.unpack('<2i',self.p.get_data(0x37c4,8)),(-4,0x3c98-0x3434))
  self.assertEqual(self.word(0x37d8),0x100022c0);self.assertEqual(self.word(0x37bc),0x10001320);self.assertEqual(self.word(0x379c),0x10002470)
 def test_original_constructor_tail_and_one_additional_draw(self):
  expected={0x1000152f:'call dword ptr [0x1000336c]',0x10001568:'mov byte ptr [esi + 0x365e], bl',0x1000156e:'mov byte ptr [esi + 0x3661], bl',0x10001574:'mov byte ptr [esi + 0x3662], bl',0x1000157a:'mov byte ptr [esi + 0x365c], bl',0x10001580:'mov byte ptr [esi + 0x366a], 0',0x10001587:'mov dword ptr [esi + 0x366c], 4',0x10001591:'mov dword ptr [esi + 0x3c74], edi',0x10001597:'mov byte ptr [esi + 0x3c70], bl',0x1000159d:'mov byte ptr [esi + 0x3c78], 0',0x100015a4:'mov dword ptr [esi + 0x3c7c], eax',0x100015aa:'mov dword ptr [esi + 0x3c80], eax',0x100015b0:'mov dword ptr [esi + 0x3c84], ebx',0x100015b6:'mov dword ptr [esi + 0x3c88], edi',0x100015bc:'call dword ptr [0x10003014]',0x100015c6:'mov ecx, 0x380',0x100015cb:'mov dword ptr [esi + 0x3c90], 0xa',0x100015de:'add edx, 0x70',0x100015e1:'mov dword ptr [esi + 0x3c8c], edx'}
  for va,text in expected.items():self.assertEqual(self.ins(va),text,hex(va))
  self.assertEqual(self.ins(0x100014df),'xor edi, edi');self.assertEqual(self.ins(0x100014ed),'mov ebx, 1');self.assertEqual(self.ins(0x10001558),'mov eax, 2')
  calls=[i for i in MD.disasm(self.p.get_data(0x14c0,310),0x100014c0)if i.mnemonic=='call'];self.assertEqual([i.op_str for i in calls],['dword ptr [0x1000336c]','dword ptr [0x10003014]'])
 def test_module_tables_name_existing_groups_in_both_original_films(self):
  from server.petz.assets import PeFile
  from server.petz.legacy_filmstrip import legacy_filmstrip_sprite
  from server.petz.ui_assets import decode_ui_sprite
  strings=lambda start:[self.p.get_string_at_rva(self.word(start+4*k)-0x10000000).decode()for k in range(3)]
  tables={'used':strings(0x5144),'bloom':strings(0x5150),'planted':strings(0x515c)}
  self.assertEqual(tables,{'used':['UsedAA','UsedAB','UsedAC'],'bloom':['BloomAA','UsedAB','UsedAC'],'planted':['PlantedAA','PlantedAB','PlantedAC']})
  for va,table in[(0x10001a4e,0x5144),(0x10001a69,0x515c),(0x10001ad9,0x5144),(0x10001cbf,0x5144),(0x10001804,0x5150),(0x10001904,0x5150),(0x1000149f,0x5150),(0x10001d7e,0x515c)]:self.assertIn(hex(0x10000000+table),self.ins(va))
  for name,(_,code,_)in MODULES.items():
   pe=PeFile(TOYZ/name);flower=decode_ui_sprite(legacy_filmstrip_sprite(pe.get('FLH',f'FLOWER_{code}'),pe.get('FLM',f'FLOWER_{code}')));box=decode_ui_sprite(legacy_filmstrip_sprite(pe.get('FLH',f'FLOWERBOX_{code}'),pe.get('FLM',f'FLOWERBOX_{code}')))
   for group in{*tables['used'],*tables['bloom'],*tables['planted'],'GrabbedA','GrabbedB','DroppedA','DroppedB','RestingA','RestingB'}:self.assertIn(group,flower,(name,group))
   self.assertEqual(set(box),{'GrabbedA','DroppedA','RestingA'});self.assertEqual(len(flower['BloomAA']),26);self.assertEqual(len(flower['PlantedAA']),1)
 def test_flower_rooting_growth_and_parent_pot(self):
  expected={0x10001609:'call dword ptr [0x1000337c]',0x1000160f:'mov eax, dword ptr [esi + 0x738]',0x10001622:'push 0x10005598',0x10001627:'push 0x100054e0',0x10001649:'call dword ptr [eax + 0x20]',0x10001656:'call dword ptr [edx + 0x18c]',0x1000165c:'cmp eax, 0x51',0x1000166d:'cmp eax, 0x52',0x1000167c:'mov al, byte ptr [esi + 0x840]',0x10001695:'push 0x100056e0',0x100016bd:'call dword ptr [edx + 0x220]',0x100016cb:'mov eax, dword ptr [esi + 0x85c]',0x100016f4:'mov ecx, dword ptr [0x10003378]',0x10001700:'mov edi, dword ptr [ecx + 0x10]',0x10001706:'call dword ptr [edx + 0x34]',0x1000170d:'push 2',0x10001715:'call dword ptr [edx + 0x48]',0x10001794:'call dword ptr [edx + 0x2f4]',0x100017da:'mov ecx, 0x70',0x100017e1:'add edx, 0x380',0x100018aa:'mov ecx, 0x38',0x100018b1:'add edx, 0xe0',0x100018bf:'mov ecx, 0x70',0x100018c6:'add edx, 0x380',0x10001930:'call dword ptr [eax + 0x21c]',0x10001942:'call dword ptr [eax + 0x220]',0x10001956:'and ecx, 0xffffd8f0',0x1000195c:'mov dword ptr [esi + 0x740], ecx'}
  for va,text in expected.items():self.assertEqual(self.ins(va),text,hex(va))
  # A failed region test, missing custom test or bounds miss falls back to the pot byte; success skips it.
  for va,text in{0x1000172b:'test al, al',0x1000172d:'jne 0x10001788',0x1000172f:'mov al, byte ptr [esp + 0x13]',0x10001735:'je 0x10001814',0x1000173b:'jmp 0x10001788',0x100016ad:'mov al, byte ptr [esp + 0x13]',0x100016b3:'je 0x10001814'}.items():self.assertEqual(self.ins(va),text,hex(va))
  self.assertEqual([self.p.get_string_at_rva(x).decode()for x in(0x55a0,0x54e8,0x56e8)],['.?AVAlpoSprite@@','.?AVHost@@','.?AVArea@@'])
  for va,text in{0x10001441:'mov dword ptr [esi + 0x3c80], 1',0x1000144b:'mov dword ptr [esi + 0x3c88], 0',0x10001435:'call dword ptr [eax + 0x2f4]',0x10001475:'mov ecx, 0x70',0x1000148e:'add edx, 0x380'}.items():self.assertEqual(self.ins(va),text,hex(va))
  for va,text in{0x10001b15:'mov ecx, 0x38',0x10001b1c:'add edx, 0xe0',0x10001b2e:'mov ecx, 0x70',0x10001b35:'add edx, 0x380',0x10001a86:'call dword ptr [edx + 0x2ac]'}.items():self.assertEqual(self.ins(va),text,hex(va))
  # SetLive 1b70 writes every P5 4a24c0 byte except 3669.
  setlive=[f'{i.mnemonic} {i.op_str}'for i in MD.disasm(self.p.get_data(0x1b70,81),0x10001b70)];self.assertFalse(any('0x3669'in x for x in setlive));self.assertEqual(sum('ecx + 0x36'in x for x in setlive),10)
 def test_no_stock_module_or_executable_assigns_pot_types(self):
  modules=[*TOYZ.glob('*.toy')];game=P5_EXE.parent/'Resource/Toyz'
  if game.exists():modules+=[*game.glob('*.toy')]
  for path in modules+[P5_EXE]if P5_EXE.exists()else modules:
   data=path.read_bytes()
   for pattern in(b'\x6a\x51\x6a\x02',b'\x6a\x52\x6a\x02'):self.assertNotIn(pattern,data,path.name)
 def test_seed_box_module_bodies(self):
  props=[f'{i.mnemonic} {i.op_str}'for i in MD.disasm(self.p.get_data(0x1f70,242),0x10001f70)]
  pushes=[x for x in props if x.startswith('push 0x')or x.startswith('push ')and x[5:].isdigit()]
  self.assertEqual(props.count('call edi'),6);self.assertIn('add edx, 0x37',props);self.assertIn('mov ecx, 5',props)
  for value in['push 0x1e','push 9','push 0x1b','push 0x13','push 0x1a']:self.assertIn(value,pushes)
  # FixRects 1db0: P4 Sprite_SBox 49e520 with only the outside height 20 -> 36.
  self.assertEqual(self.ins(0x10001eaf),'add edx, 0xf');self.assertEqual(self.ins(0x10001ec0),'add eax, 0x24');self.assertEqual(self.ins(0x10001e9e),'mov ecx, dword ptr [0x10003390]');self.assertEqual(self.ins(0x10001ea4),'cmp eax, dword ptr [ecx + 0xc]')
  for va,text in{0x100020a4:'call dword ptr [edx + 0x2b0]',0x100020bd:'and eax, 0x80000003',0x100020f2:'and eax, 0x80000001',0x100020fe:'add eax, 4',0x10002109:'call dword ptr [edi + 0x2a8]',0x1000229c:'push 0',0x1000229e:'push 1',0x100022a5:'push 2',0x100022a7:'call dword ptr [0x100033e4]'}.items():self.assertEqual(self.ins(va),text,hex(va))
 def test_p4_ordinals_and_explicit_slot_translation(self):
  p4=exe(P4_EXE);p5=exe(P5_EXE);names,addresses,named=exports(p4);_,addresses5,named5=exports(p5)
  imports={i.address:names[i.ordinal]for d in self.p.DIRECTORY_ENTRY_IMPORT if d.dll not in(b'MSVCRT.dll',b'KERNEL32.dll')for i in d.imports}
  self.assertEqual(len(imports),243)
  for iat,name in{0x1000336c:'??0Sprite_Seed@@QAE@XZ',0x100033e0:'??0Sprite_SBox@@QAE@XZ',0x1000337c:'?RunAlways@AlpoSprite@@UAEXXZ',0x10003368:'?PushGroup@Filmstrip@@QAEXPBD@Z',0x10003378:'?g_Oberon@@3VOberon@@A',0x10003390:'?g_Case@@3V?$XTSmartPtr@PAVSprite_Case@@@@A',0x100033e4:'?DLLNew@XDownload@@SAPAV1@W4ELoadType@@PBDH@Z',0x10003380:'?RunClicksGrabbed@ToySprite@@UAEXPBD@Z',0x10003384:'?RunClicksDropped@ToySprite@@UAEXPBD0@Z',0x10003388:'?RemInHostExtraCode@ToySprite@@UAEXAAVHost@@PBD1@Z'}.items():self.assertEqual(imports[iat],name)
  thunk=lambda va:imports[struct.unpack('<I',self.p.get_data(va-0x10000000,6)[2:])[0]]if self.p.get_data(va-0x10000000,2)==b'\xff\x25'else None
  root=lambda t,n:[self.word(t+4*k)for k in range(n)]
  seed4=table_names(p4,addresses,named['??_7Sprite_Seed@@6BXSound@@@'],192);seed5=table_names(p5,addresses5,named5['??_7Sprite_Seed@@6BXSound@@@'],191)
  local=[k*4 for k,v in enumerate(root(0x3498,192))if thunk(v)is None]
  self.assertEqual(local,[0,0x19c,0x1a0,0x204,0x254,0x258,0x25c,0x260,0x264,0x278,0x2e4,0x2e8,0x2f0,0x2f4,0x2f8,0x2fc])
  for slot in local[1:]:
   own=[n for n in seed4[slot//4]if '@Sprite_Seed@@'in n]or[n for n in seed4[slot//4]if '@ToySprite@@'in n]
   self.assertTrue(own,hex(slot));self.assertTrue(set(own)&set(seed5[slot//4-1]),(hex(slot),own,seed5[slot//4-1]))
  self.assertIn('?GetWordConceptIndex@AlpoSprite@@UBE?BW4WordConceptIndex@@XZ',seed4[0x194//4])
  for slot in range(0,0x194,4):
   value=self.word(0x3498+slot)
   if slot and thunk(value):self.assertIn(thunk(value),addresses.get(p4.get_dword_at_rva(named['??_7Sprite_Seed@@6BXSound@@@']-0x400000+slot),[]),hex(slot))
  self.assertEqual(self.word(0x3464+4),0x10001600);self.assertIn('?RunUpdate@ToySprite@@UAEXXZ',[thunk(self.word(0x3464+8))])
  box=[k*4 for k,v in enumerate(root(0x3838,190))if thunk(v)is None];self.assertEqual(box,[0,0x1b0,0x2ac,0x2e8,0x2f4])
  for slot,name in{0x1a8:'?GetDropTest@Sprite_SBox@@UBE?AW4EDrop@@ABVAlpoSprite@@@Z',0x1ac:'?GetMoreRoom@Sprite_SBox@@UBE_NXZ',0x2ec:'?InitToyHostStuff@Sprite_SBox@@UAEXXZ',0x2f0:'?GetNewSeed@Sprite_SBox@@UAEXXZ',0x2e4:'?InitToyResources@ToySprite@@UAEXXZ'}.items():self.assertEqual(thunk(self.word(0x3838+slot)),name)
  for slot,name in{0x14:'?MoveAlpoInside@Sprite_SBox@@UAE_NAAVAlpoSprite@@PAV2@@Z',0x2c:'?RemAlpoExtraCode@Sprite_SBox@@UAEXAAVAlpoSprite@@@Z'}.items():self.assertEqual(thunk(self.word(0x3804+slot)),name)
  area4=table_names(p4,addresses,named['??_7Area@@6BHost@@@'],0x50);area5=table_names(p5,addresses5,named5['??_7Area@@6BHost@@@'],0x40)
  self.assertEqual(area4[0x48//4],['?GetAdjRegion@Area@@UBEABVXRegion@@W4EAreaAdj@@@Z']);self.assertEqual(area5[0xb0//4],['?GetAdjRegion@Area@@UBEABVXRegion@@W4EAreaAdj@@@Z'])
 def test_p4_seed_box_and_seed_constructor_equal_p5_under_layout(self):
  p4=exe(P4_EXE);p5=exe(P5_EXE)
  for a,b,n,m,allowed in[(0x49e1d0,0x4a2700,0xe8,0xe8,[]),(0x49e460,0x4a29b0,0x8e,0x8e,[]),(0x4a0990,0x4a2c30,0x35,0x35,[]),(0x49e4f0,0x4a4d20,0x30,0x30,[]),(0x4a0640,0x4a28b0,0x20,0x20,[]),
    (0x49e380,0x4a28d0,0xdb,0xdc,['-mov ecx, dword ptr [ADDR]','+call ADDR','+mov ecx, dword ptr [eax + 0x2f8]','-mov eax, dword ptr [ecx + 0x2f8]','-cmp eax, edx','+add eax, 0x2f8','+cmp ecx, edx','-cmp eax, dword ptr [esi + 0x3c70]','+cmp ecx, dword ptr [esi + 0x3c70]','-mov eax, dword ptr [ecx + 0x2fc]','+mov eax, dword ptr [eax + 4]']),
    (0x49d800,0x4a1cd0,0x13f,0x142,['-mov ecx, 0x380','+mov ecx, 0x500','-add edx, 0x70','+add edx, 0xa0'])]:
   with self.subTest(p4=hex(a)):
    x=normalized(body(p4,a,n),True);y=normalized(body(p5,b,m));self.assertEqual(changed(x,y),allowed)
 def test_module_flower_bodies_equal_p5_seed_except_profile_constants(self):
  p5=exe(P5_EXE);timers=lambda xs:[{'mov ecx, 0xa0':'mov ecx, 0x70','add edx, 0x500':'add edx, 0x380','mov ecx, 0x50':'mov ecx, 0x38','add edx, 0x140':'add edx, 0xe0','lea eax, [edx + eax*2]':'add eax, edx'}.get(x,x)for x in xs] #profile timers and row stride 3
  for mod,n,exe_va,size in[(0x10001970,55,0x4a22c0,0x35),(0x100019b0,86,0x4a2300,0x54),(0x10001bd0,22,0x4a2520,0x16),(0x10001bf0,230,0x4a2540,0xe9),(0x10001d40,7,0x4a2690,7),(0x10001ce0,86,0x4a2630,0x56)]:
   with self.subTest(module=hex(mod)):
    x=normalized(MD.disasm(self.p.get_data(mod-0x10000000,n),mod),True,True);y=timers(normalized(body(p5,exe_va,size)))
    self.assertEqual(changed(x,y),[])
 def test_candidate_preserves_original_rows_and_derives_exact_sprites(self):
  path=ROOT/'tests/petz/fixtures/legacy-exotic-seeds-candidate/inventory.json'
  if not path.exists():self.skipTest('Exotic Seeds candidate inventory has not been prepared')
  from server.petz.assets import PeFile
  from server.petz.legacy_filmstrip import legacy_filmstrip_sprite
  rows={r['container']:r for r in json.loads(path.read_text())};self.assertEqual(set(rows),{'Toyz/'+n for n in MODULES})
  for name,(sha,code,_)in MODULES.items():
   row=rows['Toyz/'+name];pe=PeFile(TOYZ/name);self.assertEqual(row['sha256'],sha);self.assertEqual(row['size'],(TOYZ/name).stat().st_size)
   originals=[x for x in row['resources']if 'conversion'not in x];self.assertEqual(len(originals),len(pe.resources))
   self.assertEqual(sorted(x['name']for x in row['resources']if 'conversion'in x),sorted([f'FLOWERBOX_{code}',f'FLOWERBOX_{code}_AWAY',f'FLOWER_{code}',f'FLOWER_{code}_AWAY']))
   for item in row['resources']:
    with self.subTest(module=name,type=item['type'],name=item['name']):
     if 'conversion'in item:
      self.assertEqual((item['conversion'],item['type']),('flh101-flm-to-spr-v1','SPR'));data=legacy_filmstrip_sprite(pe.get('FLH',item['name']),pe.get('FLM',item['name']));source=next(x for x in pe.resources if x.kind=='FLH'and str(x.name)==str(item['name']))
     else:data=pe.get(item['type'],item['name']);source=next(x for x in pe.resources if str(x.kind)==str(item['type'])and str(x.name)==str(item['name']))
     self.assertEqual(item['offset'],source.offset);self.assertEqual(len(data),item['size']);self.assertEqual(hashlib.sha256(data).hexdigest(),item['sha256'])
if __name__=='__main__':unittest.main()
