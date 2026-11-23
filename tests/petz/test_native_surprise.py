"""Complete original Surprise module: classes, every table slot, factory, bodies, data and resources."""
import hashlib,os,struct,unittest
from pathlib import Path
import pefile
from capstone import Cs,CS_ARCH_X86,CS_MODE_32
SHA='f9a3097ae4f4747ca0bb1c30559f6a35ab7d679332f08921b3c918cf07d2b426'
EXE_SHA='908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab'
# Every module function (RVA, bytes to its last ret, SHA-256); GetSprite and the
# Sprite_Pres_W1 foley body stop before their jump tables.
BODIES=[
 (0x1000,23,'3e62a919d3e31add592b58904609c0b5ecf7fa09d64b5a8b484f135c1d43235b'),(0x1020,23,'639dbf69b1dd3d29006f36e83ecb8826c401ce0338ab455c99a81971e3dace3a'),
 (0x1040,23,'c41d01a801c3905d721946a32f96320f040a232ac8b62e24f5c7884d5b9f020d'),(0x1060,19,'6c5db9a74fda4364348f89fd62df46f06d6bafa21b3b351fdf4b47b325128d10'),
 (0x1080,19,'e47ef5ab3ab23eb499d173140dcc60587be71a6107d228d2a455d0f1d2234050'),(0x10a0,19,'b9054014082790cebb78b6e29a29eee5f65f49b4fd14e92b32c3efdbf18f1bfa'),
 (0x10c0,19,'b5886d28114b55a46243833df903bdf40679048f61d2b67f280fadc78ce623ec'),(0x10e0,42,'432cef6e6e896601d640d904aceea20a89b8f6cae3c7d02815479cbf21d9bd63'),
 (0x1110,275,'a2338008c61f0fa3160d7b923633b97ca99f05eeec09e9af2ea8863a57fa115a'),(0x1230,7,'cd219ce605fcd1e9ce4c71932e8197a0902920178f76c5e299f6d8ee202a5fc2'),
 (0x1240,3,'e18aacce29affcdddaa5f641ac1ec12552e0fe9d066e6408941b1792818b8619'),(0x1250,43,'a9dd4bce3a1f47cadb839bfa4fc9d253a6bfae46f4c3e7d39ced339029cdfb4b'),
 (0x1280,207,'36e32c4d342fb12ff43136968be48fd3cfd6c2dd5732b91da74482827039becd'),(0x1350,159,'cee31d8c8dd355e1375403615adb6c96d7aa2e5d98a7a9d97b285eb2878ef21c'),
 (0x13f0,32,'28cfc97322a56e64d73680e38e86050f9eebf5bdedab01d8255b8f44d1b5fca2'),(0x1410,811,'4671acea3a437bd7d3ddec0f26fca0da15452ebcc7de1101316702af7f7cc2a5'),
 (0x1740,960,'4421aafb4ec27d6ff120a3422c3ef04f0a57df89eca3a0fc8bed1e13cd9775c5'),(0x1b00,25,'ef812903b522c5cb4d06c3fe060467cd4564d31d4d459fce15a1601d860a599a'),
 (0x1b20,11,'4f6dc5324b627098d05cb54c9578a88ca45faac8608ad1e7c3a81c220f2bebe6'),(0x1b30,15,'a7a8de815e46db36e3a2a9d544cced441f70b625ae16b1391e9044994529ff65'),
 (0x1b40,117,'990d69c012ce733635c73fa584e8448a2f4f163b1acd1da7e9beb15fe0174610'),(0x1bc0,33,'8349173cd375e8e9f7c21fa887622605ac9885cfcd37e80bff9a715abd17906f'),
 (0x1bf0,207,'ef35869f41ddadd2e6996b30090ab84a3b92cefe4d244e489021096592b86971'),(0x1cc0,43,'dbdcc5cdf3f37dc0338903c463ccddc3916a042fdbe101cc4d57c0838dee3031'),
 (0x1cf0,148,'d327f21dbdf1960347606233967cbd687ba4bbf1c61c5ce785b2d7343331e1d9'),(0x1d90,283,'182dc70c8d132a1beff8f2870066c97141b6a8e4b34f2c4c8e835a6ce4f9dbcc'),
 (0x1eb0,243,'60e53cd31aaf0769df656e013fe9305911d2f5c6db1dc7406bf079999b6122dc'),(0x1fb0,385,'5ee2415b2aa9914116ff9e6dbef7ed91ae373f8785ceecf11e71d12f671fc4bb'),
 (0x2140,120,'dcb385ae575900a93302b2f6fd125c43a6da2fa70557b609d4c21f790fbe0cc2'),(0x21c0,283,'d85097d25db67024ff3018c1e116116ed79ae75d3cb8392a9b15b0d7cf23c3de'),
 (0x22e0,125,'949e7b389279cfe333fd6792312079f6c676028cab7a8dae917eeab7c8b6c386'),(0x2360,167,'c625dbda002c27f76286d5214370436c55d73e39992c3d1ab0f8f2b02c51d9f1'),
 (0x2410,111,'bf6efb0d55f732075c8dcd8e8d20487a607a8e4e207a4c1b968fddc42e37ae30'),(0x2480,155,'37cbc502158f4e99220c9585427da5c5de8ba7645205a86b262da4e1d92474ea'),
 (0x2520,309,'8868c296be0c8f16883c7ad7f37405bf91c13a961cc590437584a3faf368cb2b'),(0x2690,44,'103ac3d4c73afdaf10fcdb9700121205cf989fc7ff70885c5d179b773755236b'),
 (0x26c0,557,'a5f9e9d777753ffa7f1b28c4991758c15a208948ec944b792ed11f62d42ce305'),(0x2910,42,'c7e0301565d9740e238daa1dede7e7ded67dd100be04ff8bd20c29751e840b08'),
 (0x2940,32,'69f2eecc141a0f90531de861700204aaad81ae61723bca009a085a43faf357ed'),(0x2960,43,'8a212c31ea946795ea5f40ba36045af1c53162d7bb973c72212dea2456fec30f'),
 (0x2990,43,'36e3e32ac07e279da6eb1c543ad8cd33c6e49b2c1bfeb634c23ffc1b29383264'),(0x29c0,148,'322ed88edd54bc4198c20bca3b22013e3d6ca77c8bbbd4a9183fbc258a754d5c'),
 (0x2a60,148,'902bf74d703f68411c36dfd68bef9e9bad724f9c9e5e9e0e362df66294ab6247'),(0x2b00,33,'475ac148c3f403865bb2c28533fd2a98f6634cfb161ec8ca373cdb4a30ec1b0d'),
 (0x2b30,15,'f36050661f8b1e117a1ccabcc092bdd9ef3e4d028753502510e5460d837d19b6'),(0x2b40,13,'f09881e4bf1eee8600d3ded262eaf480175d6df4e0d783a645f5b9076c6a8e2f'),
 (0x2b50,6,'1a980ab50c9f809f246ba735d8534d2d3d7bb828c0fdaa11e30b186c618dcda0'),(0x2b60,1,'ae3f4619b0413d70d3004b9131c3752153074e45725be13b9a148978895e359e'),
 (0x2b70,47,'558a62d3bd2326bacaa1217da4350c0d49b7428bc53103eff579d988bce3245e'),(0x2ba0,75,'a704f40939c187063bebeb3e2fcb5bca50b2b0a602c61612241d23aed18b3743'),
 (0x2bf0,42,'63b48b60de800015fdff2acbc8a5f244b4313a32253e5a9ff2d2ef1ee11e6515'),(0x2c20,27,'89bdbc41202ea6e9feef5052383cc6e63e12c412df0d17118b0668bcc63bd705'),
 (0x2c40,31,'8f1d56faee60442384c3b148a8fd34771dca3e2f9e78b1e016a2c2f5899bbd1b'),(0x2c60,361,'c9cf96fa8c588396225e1a43b5f3f72a970fbe4f2959d898812799ef5f2c5b41'),
 (0x2dd0,31,'ef01bc088970f6b92ed662534c3ec1f07f95b8728a54efb5fea0a0e3cc57f387'),(0x2df0,27,'89bdbc41202ea6e9feef5052383cc6e63e12c412df0d17118b0668bcc63bd705'),
 (0x2e10,88,'8e07a000945d7560d4b5d6552f4d4c9ff08c725faa98306f9b80b50a9b8dc089'),(0x2e70,17,'4210be50542a465e077636554709b37a123ee63ab35e682091aa0b4270354d4c'),
 (0x2e90,40,'e05fe99679e52adbed26a486997a389c82cff1ee10e45e5147f66cd78bd8cf72'),(0x2ec0,55,'c12e675e11a3c53f5188939762f1554dfbf615dddfc100a96a14364ef868b2d0'),
 (0x2f00,11,None),(0x2f10,11,None),(0x2f20,11,None),(0x2f30,11,None),(0x2f40,11,None),(0x2f50,11,None),(0x2f60,11,None),(0x2f70,11,None),(0x2f80,11,None),
]
# EXE bodies the port reconstructs: Sprite_PLid 4a0960..4a0aeb, Sprite_Pres 4a0af0..4a1bac,
# GetCleanUpOrder 4cd1e0 (3) / 4932b0 (2), the shared true body 4cfdb0.
EXE_BODIES=[
 (0x4a0960,193,'bdd4acd17f666c0e4afdeca23ce081c21d315dc3df0f399a95f2c8841ef207bb'),(0x4a0a30,41,'38373f6d0926e465926da1c57ecd2c7aab8d90703c25839b711264e5426df26e'),
 (0x4a0a60,140,'b96d27faf85c8c36503ff505bf478381077df73331f08ff7c533e223c13e37be'),(0x4a0af0,212,'a8e2671436c86b4522db278366902d805cca8ea867a2d9fa83b739c251c73fec'),
 (0x4a0bd0,15,'3c612dfd8b1f061563dc9d313ccfbd35a76bd633e5d8ee1d5f3c6378b4c804b6'),(0x4a0be0,56,'549d1de08bd502e7aaab6e7609426df86155103d0c8b85062f9faf0d72a1aff4'),
 (0x4a0c20,44,'f319a509c8d558e549af6e32a9e2b69b7afa3466ca6f0649d7e0eb1a04c25f4e'),(0x4a0c50,35,'f203c75aa6db0b378fcda673b234915234f21a25c53449f9cca9181c35cf0e12'),
 (0x4a0c80,41,'798e626cba08c9e2edf10b3ec3e9b156188fff4e75570e48ef3c42af26ccbf78'),(0x4a0cb0,140,'9d5388e1ab1fd7b69f138d888187fc3f2b202d1770246b2a45925694629c956f'),
 (0x4a0d40,112,'22f901a5877caf3bdded5d3589c3091eacd9679e5737d4cdfa4e18b245312f6b'),(0x4a0db0,239,'006109cdabda90f513644824a7be4e1ae04599fd8466710cdbd563745c40748a'),
 (0x4a0ea0,124,'075d142fc59445ad3ca41c97bcaf44538a0a19130ae60cc5cf9a568f1f2ab129'),(0x4a0f20,29,'ee4c84bdc32c06fec8ea54655af12698c98da2fabb604971aec4c6262f3f003a'),
 (0x4a0f40,44,'fe7dbb3824a4f1de948bbaca392f2184c15f48dd8be69369be1550cff62ce39c'),(0x4a0f70,220,'4b5ff7d5dec27fc170e98853c17caa24a61d41bec537d11d46af0a7135018b4d'),
 (0x4a1050,132,'2d2dfcb41dcac660659cddc5b60ce7932bb252dcbca10945ee9fe58c219dc9c0'),(0x4a10e0,392,'09250c578eaa17befe936a89fabf79e44a4edd5cca7dd2156005e21022239ec7'),
 (0x4a1270,151,'ed3793a764de1f059a54cf528426e13c535fec3779b28605168fbd106e4346f0'),(0x4a1310,168,'b6d6b22eee7c108451c2fce56cbd6949a613457e741612ae52da74386baa2931'),
 (0x4a13c0,229,'634587a666b8e84b69e831aad9af099ae10cd668b1c7b62fc44b2969e15e6beb'),(0x4a14b0,629,'1db699898697881f0f25dcbbb4e7154d7ebbe5c78fff098e111db46fbb8e652f'),
 (0x4a1730,433,'eb38382dc55d408ebec6c9adfdd0ad7fe6605d66565c11aab40d907320dcb832'),(0x4a18f0,138,'7f21e2870eab2f492555452c4d188aafb6858966891dded1ec3b82c11026f03e'),
 (0x4a1980,68,'f688234d516e670302ca29fadcf7bf1345fa24d72300f57027857458a22fa8b0'),(0x4a19d0,479,'07e06d63b62a2f1906ab2d05b7b4ea973b7560fbcaa67593082d903f1b043e3b'),
 (0x4cd1e0,6,'7adb2a5467d3718ab3b55c6851599af573d4fbeadcd90dd961cfd69d4f94cc9f'),(0x4932b0,6,'7140f35dee6220b79b12aecc27acf5105bf3b77d1588e89fce345de7c16c72b7'),
]
# Module tables: (rva, slot bytes, EXE parent table or None, {slot: own module body}).
TOY=(0x5ab954,0x5ab920,0x5ab910,0x5ab900)
TABLES=[
 (0x5038,0x2f8,0x5b2768,{0:0x2960,0x2a8:0x2520,0x2e4:0x2410,0x2f4:0x2910}),(0x5004,0x30,0x5b2734,{0x1c:0x2480}),(0x4ff4,0xc,0x5b2724,{0:0x2f20}),(0x4fe4,0xc,0x5b2714,{8:0x2f30}),
 (0x4ce0,0x2f0,0x5b2410,{0:0x2990,0x2a8:0x2360,0x2e0:0x21c0,0x2e4:0x22e0}),(0x4cac,0x30,0x5b23dc,{}),(0x4c9c,0xc,0x5b23cc,{0:0x2f00}),(0x4c8c,0xc,0x5b23bc,{8:0x2f10}),
 (0x4980,0x2ec,TOY[0],{0:0x1cc0,0x2a8:0x2140,0x2e0:0x1d90,0x2e4:0x1eb0}),(0x494c,0x30,TOY[1],{8:0x1fb0}),(0x493c,0xc,TOY[2],{0:0x2f40}),(0x492c,0xc,TOY[3],{8:0x2f50}),
 (0x4598,0x2f4,TOY[0],{0:0x1250,0x274:0x1b20,0x27c:0x1230,0x2a8:0x1bc0,0x2dc:0x1240,0x2e0:0x1350,0x2e4:0x1410,0x2ec:0x1b00,0x2f0:0x1b40}),(0x4564,0x30,TOY[1],{8:0x1740}),(0x4554,0xc,TOY[2],{0:0x2f60}),(0x4544,0xc,TOY[3],{8:0x2f70}),
]
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR for original evidence')
class SurpriseSource(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  game=Path(os.environ['PETZ_GAME_DIR']);raw=(game/'Resource/Toyz/Surprise.toy').read_bytes();exe=(game/'Petz 5.exe').read_bytes()
  assert hashlib.sha256(raw).hexdigest()==SHA and hashlib.sha256(exe).hexdigest()==EXE_SHA
  cls.pe=pefile.PE(data=raw);cls.exe=pefile.PE(data=exe);cls.md=Cs(CS_ARCH_X86,CS_MODE_32)
  cls.exports={e.ordinal:e.address+0x400000 for e in cls.exe.DIRECTORY_ENTRY_EXPORT.symbols}
  cls.imports={i.address:cls.exports.get(i.ordinal) if i.ordinal else i.name.decode() for m in cls.pe.DIRECTORY_ENTRY_IMPORT for i in m.imports}
 def asm(self,a,n):return[f'{i.mnemonic} {i.op_str}' for i in self.md.disasm(self.pe.get_data(a,n),0x10000000+a)]
 def easm(self,a,n):return[f'{i.mnemonic} {i.op_str}' for i in self.md.disasm(self.exe.get_data(a-0x400000,n),a)]
 def u(self,a):return struct.unpack('<I',self.pe.get_data(a,4))[0]
 def eu(self,a):return struct.unpack('<I',self.exe.get_data(a-0x400000,4))[0]
 def d(self,a):return struct.unpack('<d',self.pe.get_data(a,8))[0]
 def text(self,a):return self.pe.get_data(a,128).split(b'\0')[0].decode()
 def adjectives(self,a,n):
  # Every SetAdjValue (+190) call as (index, value): a constant, or ('rand', modulus, base) from the
  # preceding rand()>>2 % modulus + base; the bubble's index 8 adds five times its size class.
  regs,out,last={},[],None
  for x in self.asm(a,n):
   op,_,rest=x.partition(' ');args=[y.strip()for y in rest.split(',')]
   if op=='mov'and len(args)==2 and args[1].lstrip('-').startswith(('0x','1','2','3','4','5','6','7','8','9')):regs[args[0]]=int(args[1],0)
   elif op=='mov'and len(args)==2 and args[1]in regs:regs[args[0]]=regs[args[1]]
   elif op=='idiv':regs['edx']=('rand',regs[args[0]],0)
   elif op in('add','inc')and args[0]=='edx'and isinstance(regs.get('edx'),tuple):regs['edx']=('rand',regs['edx'][1],regs['edx'][2]+(1 if op=='inc'else int(args[1],0)))
   elif x=='lea ecx, [ecx + ecx*4]':regs['ecx']='size5'
   elif x=='add ecx, edx'and regs.get('ecx')=='size5':regs['ecx']=('size5+rand',regs['edx'][1])
   elif op=='push':last=(last or[])[-1:]+[regs.get(args[0],int(args[0],0)if args[0].lstrip('-')[:1].isdigit()else args[0])]
   elif x.startswith('call dword ptr [')and x.endswith('+ 0x190]'):out.append((last[1],last[0]));last=None
  return out
 def resolve(self,target):
  code=self.pe.get_data(target-0x10000000,6)
  return self.imports[struct.unpack('<I',code[2:])[0]] if code[:2]==b'\xff\x25' else target
 def test_complete_module_and_engine_bodies(self):
  for address,size,digest in BODIES:
   with self.subTest(address=hex(address)):
    code=self.asm(address,size)
    if digest:self.assertEqual(hashlib.sha256(self.pe.get_data(address,size)).hexdigest(),digest);self.assertTrue(code[-1].startswith('ret'))
    else:self.assertTrue(code[0].startswith('sub ecx, ')and code[1].startswith('jmp 0x1000'),code) #this-adjusting deleting thunks
  for address,size,digest in EXE_BODIES:
   with self.subTest(exe=hex(address)):self.assertEqual(hashlib.sha256(self.exe.get_data(address-0x400000,size)).hexdigest(),digest);self.assertTrue(self.easm(address,size)[-1].startswith('ret'))
  self.assertEqual(self.exe.get_data(0x4cfdb0-0x400000,3),b'\xb0\x01\xc3')
 def test_every_table_slot_resolves_to_its_parent_or_a_module_body(self):
  for table,size,parent,own in TABLES:
   for offset in range(0,size,4):
    with self.subTest(table=hex(table),slot=hex(offset)):
     expected=0x10000000+own[offset] if offset in own else self.eu(parent+offset)
     self.assertEqual(self.resolve(self.u(table+offset)),expected)
   self.assertNotIn(self.u(table+size)-0x10000000,[b for b,_n,_d in BODIES]) #the next word is the following table's COL
  # Engine overrides of ToySprite these classes inherit (Sprite_Pres root/Host, Sprite_PLid root).
  pres={0:0x4a0c80,0x74:0x4a19d0,0x198:0x4a0f20,0x19c:0x4a0f40,0x1a4:0x4a0f70,0x1a8:0x4a0bd0,0x1ac:0x4a14b0,0x1cc:0x4a10e0,0x200:0x4a13c0,0x240:0x4a0be0,0x244:0x4cfdb0,0x248:0x4a0c20,0x24c:0x4a0c50,0x274:0x4a18f0,0x2cc:0x4a1980,0x2e8:0x4933e0,0x2ec:0x4932b0,0x2f0:0x4a1730}
  for offset in range(0,0x2f4,4):self.assertEqual(self.eu(0x5b2768+offset),pres.get(offset,self.eu(TOY[0]+offset)if offset<0x2ec else None),hex(offset))
  self.assertEqual(self.eu(0x5b2768+0x2f4),0x594306) #_purecall: the concrete class supplies the lid
  host={0:0x4a0db0,8:0x4a0ea0,0x14:0x4a1050,0x1c:0x4a0d40,0x28:0x4a1270,0x2c:0x4a1310}
  for offset in range(0,0x30,4):self.assertEqual(self.eu(0x5b2734+offset),host.get(offset,self.eu(TOY[1]+offset)),hex(offset))
  lid={0:0x4a0a30,0x200:0x4a07b0,0x2ec:0x4cd1e0}
  for offset in range(0,0x2f0,4):self.assertEqual(self.eu(0x5b2410+offset),lid.get(offset,self.eu(TOY[0]+offset)if offset<0x2ec else None),hex(offset))
  for offset in range(0,0x30,4):self.assertEqual(self.eu(0x5b23dc+offset),self.eu(TOY[1]+offset))
  # Module Petz5Filmstrip (48d0/48ac), XTSmartPtr<AlpoSprite*> (48dc) and XDownload (4c80) tables.
  self.assertEqual([self.resolve(self.u(0x48d0+o))for o in(0,4)],[0x100013f0,0x4635f0])
  self.assertEqual([self.resolve(self.u(0x48ac+o))for o in range(0,0x20,4)],[0x10002f80,0x439410,0x4098f0,0x439490,0x439580,0x439360,0x450820,0x439390])
  self.assertEqual([self.resolve(self.u(0x48dc+o))for o in range(0,0x10,4)],[0x10002b70,0x403300,0x10002c40,0x10002b60])
  self.assertEqual([self.resolve(self.u(0x4c80+o))for o in(0,4)],[0x10002940,0x4635f0])
 def test_rtti_classes_and_object_offsets(self):
  def col(table):
   c=self.u(table-4)-0x10000000;_sig,offset,_cd,td,chd=struct.unpack('<5I',self.pe.get_data(c,20));chd-=0x10000000;n=self.u(chd+8);arr=self.u(chd+12)-0x10000000
   return offset,self.text(td-0x10000000+8),[self.text(self.u(self.u(arr+i*4)-0x10000000)-0x10000000+8)for i in range(n)]
  for tables,name,parent,head in[((0x5038,0x5004,0x4ff4,0x4fe4),'Sprite_Pres_W1','Sprite_Pres',0x3c78),((0x4ce0,0x4cac,0x4c9c,0x4c8c),'Sprite_PLid_W1','Sprite_PLid',0x3c68),((0x4980,0x494c,0x493c,0x492c),'Sprite_Bubl_B1','ToySprite',0x3c68),((0x4598,0x4564,0x4554,0x4544),'Sprite_Bubl_B2','ToySprite',0x3c88)]:
   for table,offset in zip(tables,(0,0x3430,0x364c,head)):
    o,cls,bases=col(table);self.assertEqual((o,cls,bases[1]),(offset,f'.?AV{name}@@',f'.?AV{parent}@@'))
    self.assertEqual(bases[-4:],['.?AVHost@@','.?AVXSmartObject@@','.?AVXDLink@@','.?AVBannerAble@@'])
 def test_factory_selectors_allocation_heads_tables_and_tails(self):
  self.assertEqual([self.u(0x28f0+i*4)for i in range(5)],[0x100026e7,0x1000276c,0x100027f1,0x1000288d,0x100028b2])
  f=self.asm(0x26c0,557);self.assertIn('cmp eax, 4',f);self.assertIn('call dword ptr [0x10004450]',f) #XDownload::InitDownload(info, library) on every object
  self.assertEqual(self.imports[0x10004450],0x4635d0)
  for start,size,head,vb,ctor,tables in[(0x26e7,0x3c84,0x3c78,(0x10005338,0x10005330),'0x1000445c',(0x10005038,0x10005004,0x10004ff4,0x10004fe4)),(0x276c,0x3c74,0x3c68,(0x10004fd8,0x10004fd0),'0x10004458',(0x10004ce0,0x10004cac,0x10004c9c,0x10004c8c)),(0x27f1,0x3c74,0x3c68,(0x10004c74,0x10004c6c),'0x1000433c',(0x10004980,0x1000494c,0x1000493c,0x1000492c))]:
   code=self.asm(start,0x9c)
   with self.subTest(selector=hex(start)):
    self.assertEqual(code[0],f'push 0x{size:x}');self.assertIn(f'lea eax, [esi + 0x{head:x}]',code);self.assertIn(f'mov dword ptr [esi + 0x130], 0x{vb[0]:x}',code);self.assertIn(f'mov dword ptr [esi + 0x3434], 0x{vb[1]:x}',code)
    self.assertIn('push 0',code);self.assertIn(f'call dword ptr [{ctor}]',code);self.assertIn(f'mov dword ptr [esi], 0x{tables[0]:x}',code);self.assertIn(f'mov dword ptr [esi + 0x3430], 0x{tables[1]:x}',code);self.assertIn(f'mov dword ptr [esi + 0x364c], 0x{tables[2]:x}',code)
  self.assertEqual((self.imports[0x1000445c],self.imports[0x10004458],self.imports[0x1000433c],self.imports[0x1000438c]),(0x4a0af0,0x4a0960,0x4eb7d0,0x463f60))
  b1=self.asm(0x2866,0x27);self.assertEqual([x for x in b1 if x.startswith('mov byte')],['mov byte ptr [esi + 0x365c], al','mov byte ptr [esi + 0x365d], al','mov byte ptr [esi + 0x365e], al','mov byte ptr [esi + 0x3660], al'])
  b2=self.asm(0x288d,0x25);self.assertEqual(b2[:6],['push 0x3c94','call dword ptr [0x1000438c]','add esp, 4','test eax, eax','je 0x100028ac','push 1'])
  self.assertIn('call 0x10001110',b2)
  aux=self.asm(0x28b2,0x1f);self.assertEqual(aux[0],'push 8');self.assertIn('call dword ptr [0x10004454]',aux);self.assertIn('mov dword ptr [esi], 0x10004c80',aux);self.assertEqual(self.imports[0x10004454],0x463560)
  # GetFilmstrip names by selector, GetLoadInfo and the DLL version.
  self.assertEqual([self.text(self.u(0x7174+i*4)-0x10000000)for i in range(5)],['Sprite_Pres_W1','Sprite_PLid_W1','Sprite_Bubl_B1','Sprite_Bubl_B2','XDownload'])
  self.assertEqual(self.imports[0x10004464],0x463e00);self.assertEqual(self.imports[0x100043e4],0x463880);self.assertEqual(self.u(0x7188),0x44000004)
  # Every DLLNew asks Surprise.toy for type 2: NewNewPLid selector 1, the fill selector 2, the pump selector 3.
  for address,selector in((0x1000291c,1),(0x1000249c,2),(0x10002002,3)):
   self.assertEqual(self.pe.get_data(address-0x10000000+2,9),b'\x6a'+bytes([selector])+b'\x68'+struct.pack('<I',0x100077dc)+b'\x6a\x02')
  self.assertEqual(self.text(0x77dc),'\\Resource\\Toyz\\Surprise.toy');self.assertEqual(self.text(0x7580+8),'.?AVXDownload@@');self.assertEqual(self.text(0x7608+8),'.?AVToySprite@@')
 def test_engine_constructors_flags_and_present_fields(self):
  lid=self.easm(0x4a0960,193);self.assertIn('call 0x4eb7d0',lid);self.assertIn('mov dword ptr [esi], 0x5b2410',lid);self.assertIn('mov byte ptr [esi + 0x365d], 1',lid);self.assertIn('mov byte ptr [esi + 0x3660], 1',lid);self.assertIn('mov dword ptr [esi + 0x3670], 0x18',lid);self.assertIn('lea eax, [esi + 0x3c68]',lid)
  pres=self.easm(0x4a0af0,212);self.assertIn('mov dword ptr [esi], 0x5b2768',pres);self.assertIn('mov byte ptr [esi + 0x365d], 1',pres);self.assertIn('mov dword ptr [esi + 0x3674], 0x19',pres)
  for o in(0x3c68,0x3c6c,0x3c70,0x3c74):self.assertIn(f'mov dword ptr [esi + 0x{o:x}], edi',pres)
  self.assertIn('lea eax, [esi + 0x3c78]',pres)
  self.assertEqual(self.exe.get_data(0x4cd1e0-0x400000,6),bytes.fromhex('b803000000c3'));self.assertEqual(self.exe.get_data(0x4932b0-0x400000,6),bytes.fromhex('b802000000c3'))
 def test_bubble_constructor_count_life_and_statics(self):
  c=self.asm(0x1110,275)
  for x in('mov dword ptr [esi + 0x130], 0x10004894','mov dword ptr [esi + 0x3434], 0x1000488c','lea eax, [esi + 0x3c88]','call dword ptr [0x1000433c]','mov dword ptr [esi], 0x10004598','mov dword ptr [esi + 0x3430], 0x10004564','mov dword ptr [esi + 0x364c], 0x10004554',
           'mov byte ptr [esi + 0x366a], bl','mov byte ptr [esi + 0x3669], bl','mov byte ptr [esi + 0x3668], bl','inc edx','mov dword ptr [esi + 0x3c68], ebx','mov ecx, 0x12c','add edx, 0x64','mov dword ptr [esi + 0x3c6c], edx','mov byte ptr [esi + 0x3c70], bl'):self.assertIn(x,c)
  self.assertLess(c.index('mov dword ptr [esi + 0x3c68], ebx'),c.index('call dword ptr [0x10004008]'));self.assertEqual(self.imports[0x10004008],'rand')
  self.assertLess(c.index('mov edx, dword ptr [0x100079a8]'),c.index('call dword ptr [0x10004008]'))
  dtor=self.asm(0x1280,207);self.assertIn('dec ecx',dtor);self.assertLess(dtor.index('dec ecx'),dtor.index('mov ecx, dword ptr [esi + 0x3c60]'))
  self.assertEqual(self.asm(0x1b30,15),['mov ecx, dword ptr [0x100079a8]','xor eax, eax','cmp ecx, 0x28','setl al','ret '])
  self.assertEqual(self.asm(0x1230,7),['fld qword ptr [0x100048a0]','ret ']);self.assertEqual(self.d(0x48a0),1.0);self.assertEqual(self.asm(0x1240,3),['mov al, 1','ret '])
  # Static initializers: PI, PI/2, 2PI and the four derived scale constants; all wind statics start at zero.
  self.assertEqual([self.d(a)for a in(0x44e0,0x44e8,0x44f0,0x4520,0x4528,0x4530,0x4538)],[3.141592653589793,1.5707963267948966,6.283185307179586,180.0,1/180,256.0,1/256])
  self.assertEqual(self.pe.get_data(0x7958,0x54),bytes(0x54))
  self.assertEqual([struct.unpack('<i',self.pe.get_data(0x44f8+i*4,4))[0]for i in range(10)],[0,0,1,1,2,2,2,3,3,3])
  self.assertEqual([self.text(self.u(0x7154+i*4)-0x10000000)for i in range(8)],['UsedA','UsedB','UsedC','UsedD','PopA','PopB','PopC','PopD'])
 def test_bubble_drift_wind_pop_and_lifetime_rules(self):
  self.assertEqual([self.d(a)for a in(0x48f0,0x48f8,0x4900,0x4908,0x4910,0x4918,0x4920)],[3.0,-0.1,0.1,0.0,5.0,-0.2,0.2])
  r=self.asm(0x1740,960);self.assertEqual(r[9],'call dword ptr [0x100043b4]');self.assertEqual(self.imports[0x100043b4],0x4a7670)
  for x in('fadd qword ptr [esi + 0x848]','fadd qword ptr [esi + 0x850]','fcomp qword ptr [0x10004910]','mov dword ptr [esp + 0x14], 0x40140000','fcomp qword ptr [0x10004908]','fcomp qword ptr [0x10007968]','fsub qword ptr [0x10007978]',
           'fild dword ptr [eax + 0x368]','fcomp qword ptr [0x10007990]','fadd qword ptr [0x10007998]','fadd qword ptr [0x100079a0]','mov dword ptr [esp + 0x14], 0x40080000','fcomp qword ptr [0x100048f0]','fstp qword ptr [0x10007990]',
           'call dword ptr [eax + 0x2c8]','mov eax, dword ptr [esi + 0x83c]','add ebx, 0x2f8','call dword ptr [edx + 0x28]','push 0x4b','call dword ptr [eax + 0x2b8]','call dword ptr [edx + 0x2f0]','mov esi, dword ptr [esi - 0x110]','call dword ptr [eax + 0x104]','call dword ptr [edx + 0x6c]','call dword ptr [0x100043ac]'):self.assertIn(x,r)
  self.assertEqual([i for i,x in enumerate(r)if x=='call dword ptr [eax + 0x2c8]'].__len__(),2)
  self.assertLess(r.index('fadd qword ptr [esi + 0x848]'),r.index('fadd qword ptr [esi + 0x850]'));self.assertLess(r.index('fstp qword ptr [0x10007990]'),r.index('call dword ptr [eax + 0x2c8]'))
  pop=self.asm(0x1b40,117);self.assertEqual(pop[4:7],['push 0','mov ecx, dword ptr [esi + 0x3c24]','mov byte ptr [esi + 0x3c70], 1']);self.assertIn('call dword ptr [0x100043c0]',pop);self.assertIn('mov ecx, dword ptr [eax*4 + 0x10007164]',pop)
  self.assertIn('cmp edx, 2',pop);self.assertIn('add ecx, 6',pop);self.assertIn('call dword ptr [edi + 0x2a4]',pop);self.assertLess(pop.index('mov edi, dword ptr [esi]'),pop.index('call dword ptr [0x10004008]'))
  self.assertEqual(self.asm(0x1b00,25),['mov eax, dword ptr [ecx]','call dword ptr [eax + 0x2f0]','mov ecx, dword ptr [0x100043bc]','push 0','mov ecx, dword ptr [ecx]','call dword ptr [0x100043b8]','ret '])
  self.assertEqual((self.imports[0x100043bc],self.imports[0x100043b8]),(0x663238,0x45eb20));self.assertEqual(self.asm(0x1b20,11),['mov eax, dword ptr [ecx]','call dword ptr [eax + 0x2f0]','ret 4'])
  foley=self.asm(0x1bc0,33);self.assertEqual(foley[:7],['mov eax, dword ptr [esp + 4]','test eax, eax','jl 0x10001bd2','cmp eax, 1','jle 0x10001bde','cmp eax, 4','je 0x10001bde'])
 def test_bubble_properties_learning_and_resources(self):
  x=self.asm(0x1410,811);self.assertIn('mov dword ptr [esi + 0x3b6c], 0x4e20',x);self.assertIn('mov byte ptr [esi + 0x3b78], 1',x);self.assertIn('mov edx, dword ptr [edx*4 + 0x100044f8]',x)
  self.assertLess(x.index('call edi'),x.index('cmp byte ptr [esp + 0x3c], bl'));self.assertIn('push 0x41',x)
  self.assertIn('call 0x10002c60',x);self.assertEqual(self.imports[0x1000439c],0x530170);self.assertIn('call dword ptr [eax + 0x2ec]',x);self.assertIn('push 2',x);self.assertEqual(self.imports[0x100043a4],0x5a76e0)
  self.assertEqual(self.adjectives(0x1410,811),[(2,0x22),(0x22,('rand',11,0x5a)),(2,1),(6,0xb),(7,0xe),(8,('size5+rand',11)),(9,('rand',11,10)),(10,('rand',5,1)),(0x13,('rand',11,0x37)),(0x17,('rand',11,0xf)),(0x19,('rand',11,0x5a)),(0x1a,('rand',11,0x5a)),(0x1b,('rand',11,0xf)),(0x24,0x14)])
  r=self.asm(0x1350,159);self.assertIn('push 0x100076b0',r);self.assertIn('mov dword ptr [esi], 0x100048d0',r);self.assertIn('mov dword ptr [esi + 8], 0x100048ac',r);self.assertIn('mov word ptr [ecx + 0x112], 0',r);self.assertNotIn('mov dword ptr [esi + 0x3c60], ecx',r)
  self.assertEqual(self.text(0x76b0),'\\Art\\Sprites\\Toyz\\Pres_W1\\Bubl_B2.spr');self.assertEqual(self.text(0x7680),'\\Art\\Sprites\\Toyz\\Pres_W1\\Sounds_Bubl_B2.txt')
 def test_bubble_maker_pump_spawn_and_resources(self):
  u=self.asm(0x1fb0,385)
  order=['call dword ptr [0x100043b4]','push 0x100077f8','cmp dword ptr [0x100079a8], 0x28','call dword ptr [0x100043dc]','call 0x10002fc8','call dword ptr [eax + 0x2d8]','call dword ptr [edx + 0x34]','add edx, -0xa','add ecx, -0x12','call dword ptr [edx + 0x38]','fmul qword ptr [0x10004900]','fadd qword ptr [0x10007968]','push 0x401c0000','call dword ptr [ebp + 0x290]','call dword ptr [0x100043d8]','push 0x14','call dword ptr [eax + 0x2b8]','push 5','call dword ptr [0x100043d4]','call dword ptr [0x10004008]','add eax, 2','call dword ptr [edi + 0x2a4]','call dword ptr [edx + 0x1f8]']
  at=0
  for x in order:at=u.index(x,at)+1
  self.assertEqual(self.text(0x77f8),'UsedA')
  self.assertEqual((self.imports[0x100043d8],self.imports[0x100043d4],self.imports[0x100043dc]),(0x4cdec0,0x4cefd0,0x463600))
  rands=[i for i,x in enumerate(u)if x=='call dword ptr [0x10004008]'];self.assertEqual(len(rands),2);self.assertTrue(rands[0]<u.index('mov edi, dword ptr [ebx - 0x3430]')<rands[1]) #pump sound root captured before its draw
  self.assertEqual(self.adjectives(0x1eb0,243),[(2,-1),(6,5),(7,8),(8,('rand',11,0x23)),(9,('rand',11,0x23)),(10,('rand',5,0x15)),(0x1a,('rand',11,0x19)),(0x20,('rand',11,0x32)),(0x1b,('rand',11,0x4b))])
  r=self.asm(0x1d90,283);[self.assertIn(f'push 0x{a:x}',r)for a in(0x100077b4,0x10007788,0x10007758,0x10007728)];self.assertIn('mov dword ptr [esi + 0x3c60], ecx',r);self.assertIn('call dword ptr [eax + 8]',r)
  self.assertEqual([self.text(a)for a in(0x77b4,0x7788,0x7758,0x7728)],['\\Art\\Sprites\\Toyz\\Pres_W1\\Bubl_B1.spr','\\Art\\Sprites\\Toyz\\Pres_W1\\Bubl_B1_Away.spr','\\Art\\Sprites\\Toyz\\Pres_W1\\Sounds_Bubl_B1.txt','\\Art\\Sprites\\Toyz\\Pres_W1\\BEvent_Bubl_B1.txt'])
  f=self.asm(0x2140,120);self.assertIn('call dword ptr [edx + 0x2ac]',f);self.assertIn('push 1',f)
 def test_lid_and_present_module_bodies(self):
  r=self.asm(0x21c0,283);self.assertEqual([self.text(a)for a in(0x788c,0x7860,0x7830,0x7800)],['\\Art\\Sprites\\Toyz\\Pres_W1\\Pres_W2.spr','\\Art\\Sprites\\Toyz\\Pres_W1\\Pres_W2_Away.spr','\\Art\\Sprites\\Toyz\\Pres_W1\\Sounds_PLid_W1.txt','\\Art\\Sprites\\Toyz\\Pres_W1\\BEvent_PLid_W1.txt'])
  for a in(0x1000788c,0x10007860,0x10007830,0x10007800):self.assertIn(f'push 0x{a:x}',r)
  self.assertEqual(self.adjectives(0x22e0,125),[(2,25),(6,0),(7,12),(8,50),(9,20),(10,25),(19,20),(26,20)])
  self.assertEqual(self.adjectives(0x2410,111),[(2,24),(6,0),(7,12),(8,100),(9,40),(10,25),(19,20)])
  self.assertEqual([self.u(0x2658+i*4)for i in range(12)],[0x1000253b,0x1000256c,0x1000263f,0x1000263f,0x1000256c,0x1000263f,0x1000263f,0x1000263f,0x1000263f,0x100025ae,0x100025e6,0x1000261e])
  f=self.asm(0x2520,309);self.assertIn('cmp eax, 0xb',f);[self.assertIn(x,f)for x in('mov ecx, 3','add eax, 3','add eax, 7','add eax, 5','push 9')]
  lf=self.asm(0x2360,167);self.assertIn('add eax, 2',lf);self.assertIn('call dword ptr [edx + 0x2ac]',lf)
  fill=self.asm(0x2480,155);self.assertEqual(fill[4:7],['push edi','test bl, bl','mov edi, ecx']);self.assertIn('add ecx, -0x32',fill);self.assertIn('call dword ptr [edx + 0x14]',fill)
  self.assertLess(fill.index('call dword ptr [edx + 0x14]'),fill.index('call dword ptr [0x100043e0]'));self.assertEqual(self.imports[0x100043e0],0x4a0d40)
  self.assertEqual(self.asm(0x2910,42)[-4:],['push eax','call 0x10002fc8','add esp, 0x14','ret '])
 def test_resources_load_info_and_sound_lists(self):
  res={}
  for t in self.pe.DIRECTORY_ENTRY_RESOURCE.entries:
   for e in t.directory.entries:
    for l in e.directory.entries:res[(t.name.string.decode()if t.name else t.id,e.name.string.decode()if e.name else e.id)]=self.pe.get_data(l.data.struct.OffsetToData,l.data.struct.Size)
  self.assertEqual(sorted(n for t,n in res if t=='SPR'),['BUBL_B1','BUBL_B1_AWAY','BUBL_B2','PRES_W1','PRES_W1_AWAY','PRES_W2','PRES_W2_AWAY'])
  self.assertEqual(len([1 for t,_ in res if t=='WAV']),26)
  info=res[(10,1003)];self.assertEqual(struct.unpack('<I',info[:4])[0],4)
  rows=[(info[4+i*72:36+i*72].split(b'\0')[0].decode(),info[36+i*72:68+i*72].split(b'\0')[0].decode(),*struct.unpack('<II',info[68+i*72:76+i*72]))for i in range(4)]
  self.assertEqual(rows,[('Sprite_Pres_W1','Surprise',10045,3),('Sprite_PLid_W1','Surprise Lid',10177,1),('Sprite_Bubl_B1','Bubble Maker',10178,1),('Sprite_Bubl_B2','Bubble',10179,1)])
  sounds={n:res[('TXT',n)].decode().split('\r\n')[1:-1]for n in('SOUNDS_PRES_W1','SOUNDS_PLID_W1','SOUNDS_BUBL_B1','SOUNDS_BUBL_B2')}
  self.assertEqual(sounds['SOUNDS_PRES_W1'],['gift_boxpickup01.wav','gift_boxpickup02.wav','gift_boxpickup03.wav','gift_boxdrop01.wav','gift_boxdrop02.wav','gift_lidpickoffbox01.wav','gift_lidpickoffbox02.wav','gift_liddropontobox01.wav','gift_liddropontobox02.wav','gift_iteminsert01.wav'])
  self.assertEqual(sounds['SOUNDS_PLID_W1'],['gift_lidpickup01.wav','gift_lidpickup02.wav','gift_liddrop01.wav','gift_liddrop02.wav'])
  self.assertEqual(sounds['SOUNDS_BUBL_B1'],['bubl_pickup.wav','bubl_drop.wav','bubl_pump1.wav','bubl_pump2.wav'])
  self.assertEqual(sounds['SOUNDS_BUBL_B2'],['bubl_smallpop1.wav','bubl_smallpop2.wav','bubl_smallpop3.wav','bubl_smallpop4.wav','bubl_bigpop1.wav','bubl_bigpop2.wav','bubl_float1.wav','bubl_float2.wav'])
  self.assertEqual([res[('TXT',n)].split(b'\t')[0]for n in('BEVENT_PRES_W1','BEVENT_PLID_W1','BEVENT_BUBL_B1')],[b'320',b'319',b'318'])
 def test_present_engine_state_click_update_and_storage(self):
  self.assertEqual(self.easm(0x4a0bd0,15),['mov edx, dword ptr [ecx + 0x353c]','xor eax, eax','cmp edx, 3','sete al','ret '])
  clicks=self.easm(0x4a0db0,239);self.assertIn('mov eax, dword ptr [edi + 0x10c]',clicks);self.assertIn('cmp eax, 0x19',clicks);self.assertIn('call dword ptr [edx]',clicks);self.assertLess(clicks.index('call dword ptr [edx]'),clicks.index('call 0x4a7070'))
  upd=self.easm(0x4a0ea0,124);seq=['call 0x4a7670','mov eax, dword ptr [esi + 0x10c]','push 2','call dword ptr [eax + 0x2b8]','cmp edx, ecx','call dword ptr [eax + 0x210]','push 0x64510c','call dword ptr [edx + 0x1f8]']
  at=0
  for x in seq:at=upd.index(x,at)+1
  move=self.easm(0x4a1050,132);self.assertEqual(move[8:11],['push 1','push edi','mov ecx, esi']);self.assertIn('add eax, 9',move);self.assertLess(move.index('call dword ptr [ebp + 0x2a8]'),move.index('call 0x4c1c60'))
  add=self.easm(0x4a1270,151);self.assertIn('mov dword ptr [esi + 0x10c], 0',add);self.assertIn('push 0x6453f4',add);self.assertIn('push 0x84a50000',add)
  rem=self.easm(0x4a1310,168);self.assertIn('mov edi, 3',rem);self.assertIn('push 0x64542c',rem);self.assertIn('push 0xa',rem)
  out=self.easm(0x4a13c0,229);self.assertIn('mov eax, 0x64692c',out);self.assertIn('mov eax, 0x645258',out);self.assertIn('mov byte ptr [esi + 0x3666], 0',out);self.assertIn('call 0x4ebe10',out)
  shelf=self.easm(0x4a10e0,392);self.assertIn('mov cl, byte ptr [edi + 0x3438]',shelf);self.assertIn('cmp eax, 0x19',shelf);self.assertIn('call dword ptr [edx + 0x144]',shelf);self.assertIn('call 0x4e0950',shelf);self.assertIn('call 0x4cdec0',shelf)
  used=self.easm(0x4a18f0,138);self.assertIn('mov eax, 0x645114',used);self.assertIn('mov eax, 0x64510c',used);self.assertIn('call dword ptr [edx + 0x220]',used)
  away=self.easm(0x4a1980,68);self.assertIn('mov eax, 0x646530',away);self.assertIn('mov eax, 0x646538',away);self.assertIn('mov ecx, dword ptr [esi + 0x3c60]',away);self.assertIn('call dword ptr [edi + 0x2d0]',away)
  draw=self.easm(0x4a19d0,479);self.assertIn('call 0x4ac7e0',draw);self.assertIn('call dword ptr [eax + 0x70]',draw);self.assertIn('push 0x64692c',draw);self.assertIn('push 0xfd',draw);self.assertIn('jle 0x4a1b76',draw)
  rects=self.easm(0x4a1730,433);self.assertIn('call dword ptr [eax + 0x22c]',rects);self.assertIn('lea edx, [eax + 0xa]',rects);self.assertIn('lea edx, [ecx - 0x14]',rects);self.assertIn('lea edx, [ecx - 5]',rects);self.assertIn('lea ecx, [ebp - 0xa]',rects)
  for a,s in((0x64510c,'UsedA'),(0x645114,'UsedB'),(0x6453f4,'RestingA'),(0x64542c,'RestingB'),(0x645258,'TakeOutA'),(0x64692c,'TakeOutB'),(0x64524c,'GrabbedA'),(0x645420,'GrabbedB'),(0x645400,'DroppedA'),(0x646524,'DroppedB'),(0x646538,'AwayA'),(0x646530,'AwayB')):
   self.assertEqual(self.exe.get_data(a-0x400000,16).split(b'\0')[0].decode(),s)
if __name__=='__main__':unittest.main()
