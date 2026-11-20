import os,unittest,struct
from pathlib import Path
from hashlib import sha256
import pefile
from server.petz.native_family_room_toy_inventory import INVENTORY

# The garden toys: Sprite_SBox/Sprite_Seed (Daisy and Tulip Seeds), Sprite_WCan (the
# Watering Can), Flowers.toy's Sprite_Bowl_F1 and Sprite_BFly_X1, the pet's Watering Can
# reaction (Pet+7dc 503b40) and the Back Yard's butterfly load.
EXE_BODIES={
 0x4a1cd0:(0x142,'597a058f5c93527453e2dae5d47680199a95b6200c2104bd4b60cb992a5e2719'), #Sprite_Seed ctor
 0x4a1f00:(0x89,'fc6aaf8dc1350fe89ecaf6e797363caa02e17c057db42bed55ca75a9e3d1bdfb'), #Seed InitToyExtraCode
 0x4a1f90:(0x327,'b11d0ab8ecbed999d93deeac10e812182b96983636008a876d23b87308b84818'), #Seed RunAlways
 0x4a22c0:(0x35,'424c48d505ae2c3a505a7ea09e6ab48c5f9ce7fd62ed6c18143ad628c26f997b'), #Seed RunClicksGrabbed
 0x4a2300:(0x54,'b1397e119418be79ee0f9b3e6775368e7fa2b27c40b22ce20b3224121f3c984c'), #Seed RunClicksDropped
 0x4a2360:(0x85,'0a9625638abf06219d53323a94eed41ff9f67fdcee0ba4058dddc15c2a446c34'), #Seed SetUsed
 0x4a23f0:(0xc6,'efb5371fec5e12cb2be41e898ca6506aff33028f3723f99ccfe8031d774f2a53'), #Seed SetRush
 0x4a24c0:(0x57,'da45c174e608aaa963331ac8398b6832f0374fc6afd4de3ec86a404615cebea0'), #Seed SetLive
 0x4a2520:(0x16,'28e7ad32c4edba5bdcebfbb53c2ca43990a33682c07cdd99ee2d8dfe4286bb26'), #Seed SetDead
 0x4a2540:(0xe9,'391727bf9521c4c22ddc664243a36f70e3bca5eae3e06e30f36213375479b6ac'), #Seed Eat
 0x4a26a0:(0x5a,'1fe6b037471ae27bcbc5efcd49cf999e06736e31debd8a331ede8b0dba5fe28b'), #Seed RemInHostExtraCode
 0x4a2700:(0xe8,'4e12907ab737edf41cb8c125c1e67b55f58fc9d302261b803cf915b783d94c6a'), #Sprite_SBox ctor
 0x4a28d0:(0xdc,'8bccd8b76e84c2722a051f30e53c5980e01c7224237f220cd42e4f1794439a72'), #SBox GetDropTest
 0x4a29b0:(0x8e,'9a05cc1d0b39b1a42a2151f19ccffe4d11b0d0973bc6391c569db983f28b6c32'), #SBox MoveAlpoInside
 0x4a2a40:(0x1e4,'ae041f8a6b159a7fc29e2d621bdc020ba025fe397b6903dffff16993479f33b0'), #SBox FixRects
 0x4a5d30:(0xd6,'db345807e77afdc87c4471dfe90d04cbdcfbd4c9e2c3fae8be18c0bd8ef40d51'), #Sprite_WCan ctor
 0x4a5ed0:(0x61d,'5e57d34a6e547ef82c68a2bbdcbd862635b05487c100c74f05a875307c3c450a'), #WCan RunUpdate
 0x4a64f0:(0x4d,'79b7f5c8511c0e0ca948f64fd30a46cfcb16f06f1fa9f9cf0cdf40d44479de2f'), #WCan AddInHostExtraCode
 0x503b40:(0x44f,'832de591a17a6dd0071f39afe0977b3a5d420bfdaff1bf727cc20d23026d8e81'), #Pet EventWateringCan
 0x535640:(0x214,'2ada848dd5964bd784abacbd0379706977b213a339cc7f4899cf6540e8207b52'), #Pet EmotionAnger (emotion 4)
 0x5026e0:(0x197,'24e921cb40914808a13b487b14dbdd28228bc507c6371b8956d50e799ed6e6d1'), #Pet EventOverDisciplined (event 23)
}
SEED_BODIES={
 0x10001110:(0x10a,'74a7d30703c91bd26bbbbd2fc304f4d5f5cd440b2089bc86ae356da96ca6ac8b'), #seed +2e0
 0x10001240:(0x101,'af47648f9823879fdf28bc781c7dc9c06984abe4669a439d741450b57c184f4a'), #seed +2e4
 0x10001350:(0xf2,'32a12357b10f1a7c23b93759d8641751fbb4362cee6c12be0e2770397c7aab1f'), #box +2e4
 0x10001450:(0xa7,'ecc0851cbc6b52e173a75bbb4ad6f63fdd94d3c00bef8960503c8b2a557266f6'), #box +2a8
 0x100016d0:(0x2a,'e075c962cd7a2c9a7c39a9e1026046c0c058be9d49bd227969056b724aa55939'), #box +2f0
 0x10001530:(0x18a,'581b174b32129f5cc769e23d8281651a8125f960d863ed6677e185e998a8b0fa'), #GetSprite
}
CAN_BODIES={
 0x10001110:(0xa8,'fb81a7fd86a1bf65a90b003e7e2e2b5a22cff8e7411dfcc511ae9c1ce752ce43'), #+2e4
 0x100011c0:(0x110,'c89ac0a6ae8f2c84c18e390417405faa59d5b177290e795d9c9c3fe3ebe3ad34'), #+2a8 and jump table
 0x10001300:(0x105,'a1f6c494053283fef8ef857e43afc34b208a14a2e4e41f4f34f9243f2438c6cd'), #GetSprite
}
FLOWER_BODIES={
 0x10001110:(0x194,'8f96d0ac439cda031fe7acc8a63048bdfca8140bc280462f05b1ebfe56e4358a'), #BFly ctor
 0x100012b0:(0x70,'bbde544fe4a9f423c2ed374151511c156a002bca943442dbff8afc54f1abde5a'), #BFly +27c/+274/+2ec
 0x10001440:(0xd0,'7fed3098cd35edce701cd260310e7896a5c87b3b9d1f1eb8ae47c73d757ed36d'), #BFly +2e0
 0x10001530:(0x32e,'bf54b3724e4ff8b90dbac247409b15a834c0f9e284c8e71d613511ad1105e3b3'), #BFly +2e4
 0x10001860:(0x9be,'88d9009c907ce208fa5d6f1742c6172efe56adbfdfe89eab18f71389ebe1e371'), #BFly RunUpdate
 0x10002220:(0x180,'83cb5cc5cbc09b94636b5fe07a45cce27d4d64cf48561b2bec809ccbf7223ef5'), #BFly Flutter
 0x100023a0:(0x72,'af4c603eefa7d3d5a9d9181759159c8adc959bcb24d108e7d14dbfeb7b127012'), #BFly LiftOff
 0x10002420:(0x21,'f0d51ebc8931c5f0d5dfefba4e5610c08d71509fb56bb0ed50713994b5e60fc5'), #BFly +2a8
 0x10002450:(0x119,'e4ae251b0eea457fc87046758555af0d55ba4e85ba9c803397aab0cea5961311'), #F1 ctor
 0x10002670:(0xb8,'c3e9648070b7e2bfee5883a6ab432bc398eb1005daa615de5f717477102ceccd'), #F1 +2e4
 0x10002730:(0x201,'644390ca0fa445a2cad90febf2a2aa3600f86718cda2d29e1b061fd5aa4a5e2b'), #F1 RunAlways
 0x10002940:(0x328,'a721b7837ebe9185840f36b610c42eda2c072920d4065c9a8baa505a0f077805'), #F1 RunUpdate
 0x10002c70:(0x7c,'2874aac38814765b44df8266aa1c487ac78bc78fee2346bf965f5ff90859520c'), #F1 +258
 0x10002cf0:(0x3e,'aa56b6f3172cc701d9351b3a4ffbb6c90424e2ea6f684a8da59cc86d38a4ca23'), #F1 +2cc
 0x10002d60:(0xbd,'d236cb62f0a95a4cb76959757cc31149788bcb0c2a8b84fabd81208ed7361b26'), #GetSprite
}

@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'requires original binaries')
class GardenToyEvidence(unittest.TestCase):
 def setUp(self):
  self.root=Path(os.environ['PETZ_GAME_DIR'])
  self.exe=pefile.PE(str(self.root/'Petz 5.exe'),fast_load=True)
  self.mods={n:pefile.PE(str(self.root/'Resource'/'Toyz'/(n+'.toy')),fast_load=True) for n in ('Daisy Seeds','Tulip Seeds','Watering Can','Flowers')}
 def code(self,va,n,pe=None):pe=pe or self.exe;return pe.get_data(va-pe.OPTIONAL_HEADER.ImageBase,n)
 def u32(self,va,pe=None):return struct.unpack('<I',self.code(va,4,pe))[0]
 def text(self,va,pe=None):pe=pe or self.exe;b=self.code(va,64,pe);return b[:b.index(0)].decode()
 def bodies(self,table,pe=None):
  for address,(size,digest) in table.items():
   with self.subTest(address=hex(address)):self.assertEqual(sha256(self.code(address,size,pe)).hexdigest(),digest)
 def test_inventory_rows_are_the_installed_modules(self):
  for name in self.mods:
   row=next(m for m in INVENTORY if m['container']=='Toyz/'+name+'.toy')
   data=(self.root/'Resource'/'Toyz'/(name+'.toy')).read_bytes()
   self.assertEqual((row['size'],row['sha256']),(len(data),sha256(data).hexdigest()))
 def test_exe_bodies(self):
  self.bodies(EXE_BODIES)
  # Sprite_Seed overrides: grab/drop/removal, the eating slots, GetRooted and its own
  # +2ec..+2f8 (GetLive, SetLive, SetDead, SetRush); Host +4 is RunAlways.
  seed={0x198:0x4a22c0,0x19c:0x4a2300,0x200:0x4a26a0,0x250:0x49e3b0,0x254:0x4a2540,0x258:0x4a2630,0x25c:0x4a1e30,0x260:0x4a2690,0x274:0x4a2360,0x2e4:0x4a1f00,0x2ec:0x4a1e20,0x2f0:0x4a24c0,0x2f4:0x4a2520,0x2f8:0x4a23f0}
  for slot,target in seed.items():self.assertEqual(self.u32(0x5b2ae8+slot),target,hex(slot))
  self.assertEqual(self.u32(0x5b2ab4+4),0x4a1f90)
  # Sprite_SBox keeps Sprite_TBox's slot layout; only GetDropTest, MoveAlpoInside and FixRects differ.
  for slot in range(4,0x2e8,4):
   expected={0x1a4:0x4a28d0,0x1ac:0x4a2a40}.get(slot,self.u32(0x5b46a4+slot))
   self.assertEqual(self.u32(0x5b2e4c+slot),expected,hex(slot))
  self.assertEqual((self.u32(0x5b2e18+0x14),self.u32(0x5b2e18+0x2c)),(0x4a29b0,0x4a4d20))
  # The three differences from Sprite_TBox: adjective 31 (seed) not 33, GetSBoxable (+158,
  # byte 3661) not GetTBoxable (+15c), and inner heights 15/20 not 20/25.
  self.assertEqual(self.code(0x4a29cc,3).hex(),'83f81f');self.assertEqual(self.code(0x4a4cac,3).hex(),'83f821')
  self.assertEqual(self.code(0x4a294b,6).hex(),'ff9258010000')
  self.assertEqual(self.code(0x420600,7).hex(),'8a8161360000c3')
  self.assertEqual((self.code(0x4a2b6d,1)[0],self.code(0x4a2b7e,1)[0]),(15,20))
  self.assertEqual((self.code(0x4a4e7d,1)[0],self.code(0x4a4e8e,1)[0]),(20,25))
  # Group tables (stage + variety * 6): variety A's planted stages 4 and 5 name PlantedDE/DF.
  rows=lambda t:[self.text(self.u32(t+4*i)) for i in range(18)]
  self.assertEqual(rows(0x646a4c),[f'Used{v}{s}' for v in 'ABC' for s in 'ABCDEF'])
  self.assertEqual(rows(0x646a94),[('Bloom' if s=='A' else 'Used')+v+s for v in 'ABC' for s in 'ABCDEF'])
  planted=rows(0x646adc);self.assertEqual(planted[:6],['PlantedAA','PlantedAB','PlantedAC','PlantedAD','PlantedDE','PlantedDF']);self.assertEqual(planted[6:],[f'Planted{v}{s}' for v in 'BC' for s in 'ABCDEF'])
  # RunAlways: region 2 through Area +b0 (4ad510); timers 1280+rand%160 and, rushed, 320+rand%80.
  self.assertEqual(self.code(0x4a2032,2).hex(),'6a02');self.assertEqual(self.code(0x4a203a,6).hex(),'ff92b0000000')
  self.assertEqual((self.u32(0x4a20ad),self.u32(0x4a20b5)),(0xa0,0x500))
  self.assertEqual((self.u32(0x4a2182),self.u32(0x4a218a)),(0x50,0x140))
  # Sprite_WCan: PourA/PourB/PourC, Event 14 to pets through +790, SetRush(3) on bowls
  # (adjective 2 = 5, +2f0) and seeds (adjective 2 = 31, +2f8).
  self.assertEqual([self.text(a) for a in (0x647274,0x64727c,0x64726c)],['PourA','PourB','PourC'])
  # The pour rectangle's width divisor: (pouring ? -2 : 0) + 4.
  self.assertEqual((self.code(0x4a5f80,3).hex(),self.code(0x4a5f85,3).hex()),('83e2fe','83c204'))
  self.assertEqual(self.code(0x4a62a2,10).hex(),'6a0e8bceff9290070000')
  self.assertEqual(self.code(0x4a63be,10).hex(),'6a038bceff92f0020000')
  self.assertEqual(self.code(0x4a63df,10).hex(),'6a038bceff92f8020000')
  self.assertEqual(self.code(0x4a63d4,3).hex(),'83f81f')
  # The pet's reaction is Pet +7dc; it adds goal 92 at 100 or goal 24 at 99.
  self.assertEqual(self.u32(0x5b7e28+0x7dc),0x503b40)
  self.assertEqual(self.code(0x503ecb,4).hex(),'6a646a5c')
  self.assertEqual(self.code(0x503d35,4).hex(),'6a636a18')
 def test_watering_can_pet_branch_keeps_the_pour_rectangle(self):
  # Ghidra's 4a5ed0 names the pour rectangle iStack_5c..iStack_50 and then writes the
  # pet-behind-Case intersection into iStack_54..iStack_48, as if the later overlap tests
  # used it. Its stack depth is 8 bytes off after the indirect +1b8 call (callee-popped
  # thiscall, two arguments). The bytes keep them apart: the pour rectangle is
  # [esp+2c..38] (written 4a5f6e..4a5fac, read again by the pet's overlap test at
  # 4a6265..4a6285), the intersection [esp+3c..48], and nothing in the pet branch
  # (4a60c5..4a62ac) stores to or takes the address of [esp+2c..3b].
  from capstone import Cs,CS_ARCH_X86,CS_MODE_32
  from capstone.x86 import X86_OP_MEM,X86_REG_ESP
  md=Cs(CS_ARCH_X86,CS_MODE_32);md.detail=True
  ins={i.address:i for i in md.disasm(self.code(0x4a5ed0,0x61d),0x4a5ed0)}
  def esp_slot(i):
   for op in i.operands:
    if op.type==X86_OP_MEM and op.mem.base==X86_REG_ESP:return op.mem.disp
  pour={0x4a5f8c:0x2c,0x4a5fac:0x30,0x4a5fa4:0x34,0x4a5f7c:0x38}
  for address,slot in pour.items():self.assertEqual((ins[address].mnemonic,esp_slot(ins[address])),('mov',slot),hex(address))
  self.assertEqual([esp_slot(ins[a]) for a in (0x4a6265,0x4a6270,0x4a627b,0x4a6285)],[0x2c,0x30,0x34,0x38])
  self.assertEqual(self.code(0x4a62ac,4).hex(),'8b5c242c')  #ebx = pour left again
  self.assertEqual(self.code(0x4a600c,4).hex(),'8b742434')  #esi = pour right, each later sprite
  depth,touched=0,[]
  for address in sorted(a for a in ins if 0x4a60c5<=a<0x4a62ac):
   i=ins[address];slot=esp_slot(i)
   if slot is not None and (i.mnemonic=='lea' or (i.mnemonic=='mov' and i.operands[0].type==X86_OP_MEM)):touched.append((address,slot-depth))
   if i.mnemonic=='push':depth+=4
   elif i.mnemonic=='add' and i.op_str.startswith('esp'):depth-=i.operands[1].imm
   elif address==0x4a60f0:depth-=8  #call [edx+1b8](case, 1), callee-popped
   elif address==0x4a62a6:depth-=12  #call [edx+790](14, can, holder), callee-popped
  self.assertEqual(depth,0)
  self.assertFalse([t for t in touched if 0x2c<=t[1]<0x3c],touched)
  self.assertEqual([s for a,s in touched if a in (0x4a614c,0x4a6153,0x4a615a,0x4a6166)],[0x3c,0x40,0x44,0x48])
 def test_port_gaps_the_garden_reached(self):
  # Pet +77c EmotionAnger and Pet +7c8 EventOverDisciplined (bodies pinned above).
  self.assertEqual((self.u32(0x5b7e28+0x77c),self.u32(0x5b7e28+0x7c8)),(0x535640,0x5026e0))
  self.assertEqual(self.code(0x5356fd,4).hex(),'6a626a18')  #GoalToken(24, 98)
  self.assertEqual(self.code(0x50272b,5).hex(),'68f7010000')  #+28 = 0x1f7
  # Rain/snow particles and the Back Yard leaves and blinds keep AlpoSprite's drop slots.
  for table in (0x5bcc40,0x5bcf94):self.assertEqual((self.u32(table+0x1a4),self.u32(table+0x1bc)),(0x4a7890,0x4a7bb0))
  area=pefile.PE(str(self.root/'Resource'/'Area'/'Back Yard.env'));exports={s.ordinal:self.exe.OPTIONAL_HEADER.ImageBase+s.address for s in pefile.PE(str(self.root/'Petz 5.exe')).DIRECTORY_ENTRY_EXPORT.symbols}
  imports={i.address:exports.get(i.ordinal) for d in area.DIRECTORY_ENTRY_IMPORT for i in d.imports}
  for table in (0x100066d8,0x1000719c):
   for slot,target in ((0x1a4,0x4a7890),(0x1bc,0x4a7bb0)):
    thunk=self.code(self.u32(table+slot,area),6,area);self.assertEqual(thunk[:2].hex(),'ff25')  #jmp [IAT]
    self.assertEqual(imports[struct.unpack('<I',thunk[2:])[0]],target)
  # Sprite_Util keeps SetSpeed/SetAngle/SetUsed; a pet's +1ac is Host::AddAlpoExtraCode (RET 4).
  self.assertEqual([self.u32(0x5bbe20+s) for s in (0x274,0x280,0x288)],[0x4a88f0,0x420b60,0x420b80])
  self.assertEqual(self.u32(0x5b7e28+0x1ac),0x4ad580);self.assertEqual(self.code(0x4ad580,3).hex(),'c20400')
 def test_seed_modules(self):
  daisy,tulip=self.mods['Daisy Seeds'],self.mods['Tulip Seeds']
  self.bodies(SEED_BODIES,daisy)
  # Tulip Seeds has Daisy's code byte for byte; only names and paths differ.
  self.assertEqual(daisy.sections[0].get_data(),tulip.sections[0].get_data())
  for pe,c in ((daisy,'D1'),(tulip,'T1')):
   folder=f'\\Art\\Sprites\\Toyz\\SBox_{c}\\'
   self.assertEqual([self.text(a,pe) for a in (0x1000512c,0x10005100,0x100050d0)],[f'{folder}Seed_{c}.spr',f'{folder}Seed_{c}_Away.spr',f'{folder}BEvent_Seed_{c}.txt'])
  # GetSprite: the box 0x3c84 bytes over Sprite_SBox, the seed 0x3c9c over Sprite_Seed.
  for slot,target in {0:0x10001720,0x2a8:0x10001450,0x2e4:0x10001350,0x2f0:0x100016d0}.items():self.assertEqual(self.u32(0x100038c0+slot,daisy),target)
  for slot,target in {0:0x10001750,0x2e0:0x10001110,0x2e4:0x10001240}.items():self.assertEqual(self.u32(0x1000355c+slot,daisy),target)
  self.assertEqual(self.text(0x100052d0,daisy),'\\Resource\\Toyz\\Daisy Seeds.toy')
  self.assertEqual(self.code(0x100016de,7,daisy).hex(),'6a0168d0520010')  #DLLNew(2, own path, 1)
 def test_watering_can_module(self):
  can=self.mods['Watering Can'];self.bodies(CAN_BODIES,can)
  self.assertEqual(self.code(0x10001327,5,can).hex(),'688c3c0000')
  for slot,target in {0:0x10001440,0x2a8:0x100011c0,0x2e4:0x10001110}.items():self.assertEqual(self.u32(0x1000249c+slot,can),target)
  self.assertEqual([self.u32(0x100012b0+4*i,can) for i in range(8)],[0x100011db,0x1000120e,0x1000129a,0x1000129a,0x1000120e,0x10001218,0x10001279,0x10001249])
  self.assertEqual(self.text(self.u32(0x10003030,can),can),'Sprite_WCan_X1')
 def test_flowers_module(self):
  fl=self.mods['Flowers'];self.bodies(FLOWER_BODIES,fl)
  d=lambda a:struct.unpack('<d',self.code(a,8,fl))[0]
  self.assertEqual([d(a) for a in (0x100058a0,0x100058d8,0x100058e8,0x100058f0,0x100058f8,0x10005900,0x10005908,0x10005910,0x10005918,0x10005920)],[1.0,0.0,4.0,15.0,0.5,3.0,-0.1,0.1,-0.2,0.2])
  self.assertEqual([d(0x100054f0),d(0x10005500)],[3.141592653589793,6.283185307179586])  #copied to 10007838/10007848 at load
  groups=lambda t,n:[self.text(self.u32(t+4*i,fl),fl) for i in range(n)]
  self.assertEqual(groups(0x1000714c,2),['FlyA','FlyB']);self.assertEqual(groups(0x10007144,2),['RestingA','RestingB'])
  self.assertEqual(groups(0x10007184,6),['GrowA','GrowB','UsedC','UsedD','UsedE','UsedF'])
  self.assertEqual(groups(0x10007154,6),['AwayB','AwayC','AwayA','AwayD','AwayE','AwayF'])
  self.assertEqual(groups(0x1000716c,6),[f'Grabbed{c}' for c in 'ABCDEF'])
  for slot,target in {0:0x10002570,0x258:0x10002c70,0x2cc:0x10002cf0,0x2e4:0x10002670}.items():self.assertEqual(self.u32(0x10005980+slot,fl),target,hex(slot))
  for slot,target in {0:0x10001340,0x264:0x10001330,0x274:0x100012c0,0x27c:0x100012b0,0x2a8:0x10002420,0x2e0:0x10001440,0x2e4:0x10001530,0x2ec:0x100012d0,0x2f0:0x10002220,0x2f4:0x100023a0}.items():self.assertEqual(self.u32(0x10005580+slot,fl),target,hex(slot))
  self.assertEqual((self.u32(0x1000594c+4,fl),self.u32(0x1000594c+8,fl),self.u32(0x1000554c+8,fl)),(0x10002730,0x10002940,0x10001860))
  # The butterfly's XTSmartPtr table 587c ends in a RET release, like the Genie Lamp's.
  self.assertEqual(self.u32(0x1000587c+12,fl),0x100031e0);self.assertEqual(self.code(0x100031e0,1,fl),b'\xc3')
  # The flower spawner: fewer than 5 butterflies, then DLLNew(2, Flowers.toy, 1).
  self.assertEqual(self.code(0x10002add,3,fl).hex(),'83f805')
  self.assertEqual(self.code(0x10002b54,7,fl).hex(),'6a0168c0770010')
  self.assertEqual(self.text(0x100077c0,fl),'\\Resource\\Toyz\\Flowers.toy')
 def test_back_yard_loads_a_butterfly(self):
  area=pefile.PE(str(self.root/'Resource'/'Area'/'Back Yard.env'),fast_load=True)
  # 100025c8..100025dd: DLLNew(2, Flowers.toy, 1); selector 1 is Sprite_BFly_X1.
  self.assertEqual(self.code(0x100025d4,9,area).hex(),'6a01682c9700106a02')
  self.assertEqual(self.text(0x1000972c,area),'\\Resource\\Toyz\\Flowers.toy')

 def test_butterfly_target_slots(self):
  # Butterfly RunUpdate 10001860 asks every candidate +27c, then compares it with the cursor
  # (import 100053e0) before +10/+20, then asks +18c(2) and +18c(7) up to twice each; a chosen
  # target is asked +3c once and +28 four times per update.
  fl=self.mods['Flowers']
  sites={0x10001dcf:'ff907c020000',0x10001ded:'ff15e0530010',0x10001dfb:'ff5210',0x10001e0b:'ff5220',
   0x10001e28:'6a02',0x10001e35:'ff908c010000',0x10001e44:'6a02',0x10001e4b:'ff928c010000',0x10001e5e:'6a07',0x10001e65:'ff928c010000',0x10001e74:'6a07',0x10001e7b:'ff928c010000',
   0x10001a8b:'ff503c',0x10001aa5:'ff5028',0x10001ab3:'ff5228',0x10001acd:'ff5228',0x10001adc:'ff5028'}
  for va,code in sites.items():self.assertEqual(self.code(va,len(code)//2,fl).hex(),code,hex(va))
  self.exe.parse_data_directories(directories=[pefile.DIRECTORY_ENTRY['IMAGE_DIRECTORY_ENTRY_EXPORT']])
  exports={e.ordinal:(e.address+0x400000,e.name) for e in self.exe.DIRECTORY_ENTRY_EXPORT.symbols}
  def imported(pe,thunk):
   pe.parse_data_directories(directories=[pefile.DIRECTORY_ENTRY['IMAGE_DIRECTORY_ENTRY_IMPORT']])
   return exports[next(i.ordinal for m in pe.DIRECTORY_ENTRY_IMPORT for i in m.imports if i.address==thunk)]
  self.assertEqual(imported(fl,0x100053e0),(0x4ba5a0,b'?Get_g_CursorSprite@@YAPAVCursorSprite@@XZ'))
  # The shared bodies: GetSpeed reads +3bd0, GetAdjValue the DWORD at +3ac4+4i, GetDrawRect is +140.
  self.assertEqual(self.code(0x420b50,7).hex(),'dd81d03b0000c3');self.assertEqual(self.code(0x4206c0,14).hex(),'8b4424048b8481c43a0000c20400');self.assertEqual(self.code(0x420c10,7).hex(),'8d8140010000c3')
  shared={0x27c:0x420b50,0x18c:0x4206c0,0x3c:0x4a8180,0x28:0x420c10,0x34:0x48d490,0x204:0x420920,0x4c:0x4a7d00,0x208:0x4a83a0}
  # CursorSprite 5b64c8 (neither pet nor toy: +10/+20 4b2670) and Sprite_Hole 5b0040 (+20 ToySprite 4cfdb0), both with Alpo +40.
  for table,toy in ((0x5b64c8,False),(0x5b0040,True)):
   for slot,target in {**shared,0x40:0x4a82b0,0x10:0x4b2670,0x20:0x4cfdb0 if toy else 0x4b2670}.items():self.assertEqual(self.u32(table+slot),target,(hex(table),hex(slot)))
  # The Enchanted Box imports the same bodies except its own +40; the Haunted Box keeps Alpo +40.
  for name,root,own40 in (('Enchanted Box',0x100065a8,0x100012a0),('Haunted Box',0x1000696c,None)):
   box=pefile.PE(str(self.root/'Resource'/'Toyz'/(name+'.toy')),fast_load=True)
   for slot,target in {**shared,0x20:0x4cfdb0,0x40:0x4a82b0}.items():
    entry=self.u32(root+slot,box)
    if slot==0x40 and own40:self.assertEqual(entry,own40);continue
    self.assertEqual(self.code(entry,2,box),b'\xff\x25',(name,hex(slot)))
    self.assertEqual(imported(box,struct.unpack('<I',self.code(entry+2,4,box))[0])[0],target,(name,hex(slot)))

if __name__=='__main__':unittest.main()
