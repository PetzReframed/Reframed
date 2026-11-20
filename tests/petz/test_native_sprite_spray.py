import os,unittest,struct
from pathlib import Path
from hashlib import sha256
import pefile
from server.petz.native_family_room_toy_inventory import INVENTORY

# Sprite_Spra 4a3890..4a3b64 and Sprite_Mist 4a3050..4a37f2 as built by the
# Water Spray Bottle module, and the pet's spray reaction: Pet+7b4 501de0,
# Pet+8ac 57aa70 and Pet+79c 5009e0.
SPRA={0:0x4a3970,0x6c:0x499cc0,0x19c:0x4a3a80,0x2dc:0x4cfdb0,0x2e8:0x4a3a30,0x2ec:0x594306}
MIST={0:0x4a3130}
BODIES={
 0x4a3a30:(0x44,'5c6eb24f13d79f2b72f21755879cb20776072982ffc6abcc1fc0f6ed56e0a2d2'), #InitToyHostStuff
 0x4a3a80:(0xe7,'e3adf64d08f49ae2b2699987d90d5e0945fc18b8f15bf48eaecde65a646593b3'), #RunClicksDropped
 0x4a31f0:(0x603,'a5dc4dc224f2344ad036139b155c44e383ced71a36a8ed1f72b215d1f6b25a59'), #Sprite_Mist Host::RunUpdate
 0x501de0:(0x16d,'dd39dfdb1ac93dd9f8b8ee1e216541301ca584441b56466f7e4545ab4b63a342'), #EventDisciplineToy
 0x57aa70:(0x881,'c75821136970567b947fbf94ce90f8cebfef24e703b2770b775ae1eb33fbfa1c'), #HandleDisciplined
 0x5009e0:(0x6b,'5f71bebfe4fe26e18e10ee128c01c7250a41d425a483fa451b7fd11cdcfb7775'), #HandleOnLedge
}
MODULE_BODIES={
 0x100011d0:(0xf7,'c0bf0a2bf3d6bd872f0608117c234719d25c1af2deb231e22b7727d49d55c5b7'), #mist +2e4
 0x100012d0:(0xe1,'8eb484d235e78e93dd1bc60c25eefeb8ba235b001fb812a8bf6200e21b7a6a5e'), #bottle +2e4
 0x10001110:(0x92,'8c01727c730832de32b8228ce5bac603522253f6bf1cd172ae70b276651f4ba0'), #mist +2e0
 0x100013c0:(0x4e,'e74194789e186974189d34325f44ea93eb9c8b2b5f64e894c12f01931ce37a9e'), #bottle +2a8
 0x100015e0:(0x2a,'b5a8033eaa394c53f90c51f601a464cb8329ca471fd70675cb9117eaeaa3879b'), #bottle +2ec
}

@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'requires original binaries')
class SpriteSprayEvidence(unittest.TestCase):
 def setUp(self):
  self.root=Path(os.environ['PETZ_GAME_DIR']);self.exe=pefile.PE(str(self.root/'Petz 5.exe'),fast_load=True)
  self.slot=lambda table,offset:struct.unpack('<I',self.exe.get_data(table-0x400000+offset,4))[0]
  self.code=lambda va,n:self.exe.get_data(va-0x400000,n)
 def test_exe_tables_override_toysprite_only_where_recovered(self):
  for offset in range(0,0x2ec,4):
   self.assertEqual(self.slot(0x5b389c,offset),SPRA.get(offset,self.slot(0x5ab954,offset)),hex(offset))
   self.assertEqual(self.slot(0x5b3548,offset),MIST.get(offset,self.slot(0x5ab954,offset)),hex(offset))
  self.assertEqual(self.slot(0x5b389c,0x2ec),0x594306)
  # The bottle keeps ToySprite's Host table; the mist replaces only Host::RunUpdate.
  for offset in range(0,0x30,4):
   self.assertEqual(self.slot(0x5b3868,offset),self.slot(0x5ab920,offset),hex(offset))
   self.assertEqual(self.slot(0x5b3514,offset),0x4a31f0 if offset==8 else self.slot(0x5ab920,offset),hex(offset))
  # Constructor tails: bottle 365c/365d/365e/3660, 366c=5, 3c68=0; mist clears 3665/3667/3669/366a and 3c68..3c74.
  self.assertEqual(self.code(0x4a3934,0x28).hex(),'889e5c360000889e5d360000889e5e360000889e60360000c7866c36000005000000c786683c0000')
  self.assertEqual(self.code(0x4a30ec,0x30).hex(),'889e65360000889e67360000889e69360000889e6a360000899e683c0000899e6c3c0000899e703c0000899e743c0000')
 def test_recovered_bodies(self):
  for address,(size,digest) in BODIES.items():
   with self.subTest(address=hex(address)):self.assertEqual(sha256(self.code(address,size)).hexdigest(),digest)
  # SetShouldIBeDeleted 499cc0: the mist's +6c first, then AlpoSprite 4a85e0, both with the same flag.
  self.assertEqual(self.code(0x499cc0,0x20).hex(),'568bf1578b7c240c8b8e683c000085c974068b0157ff506c578bcee800e90000')
  # RunClicksDropped: foley (1,-1) only when GetSpeed >= 30 (5b34e8); UsedA (64510c) and offsets 3c70/3c74.
  self.assertEqual(struct.unpack('<d',self.code(0x5b34e8,8))[0],30.0)
  self.assertEqual(self.code(0x64510c,6),b'UsedA\0')
  # Mist update: frame word 2, contact right edge minus 30, Event 14 hit / 13 otherwise through Pet +790.
  self.assertEqual(self.code(0x4a3285,0xb).hex(),'668b8012010000663d0200')
  self.assertEqual(self.code(0x4a32b4,3).hex(),'83eb1e')
  self.assertEqual(self.code(0x4a34af,8).hex(),'83ff327d0d83f932')
  self.assertEqual(self.code(0x4a3519,9).hex(),'50 6a0e ff9290070000'.replace(' ',''))
  self.assertEqual(self.code(0x4a3545,9).hex(),'50 6a0d ff9290070000'.replace(' ',''))
  self.assertEqual(self.code(0x646f44,5),b'Crib\0')
 def test_pet_reaction_goal_banner_and_punishment_constants(self):
  # 501de0: GoalToken(92, 100, first, second, 0x1d9, 1, -1), then banner row 15 (+21c0) to 647d28.
  self.assertEqual(self.code(0x501e46,9).hex(),'6aff6a0168d9010000')
  self.assertEqual(self.code(0x501e7e,4).hex(),'6a646a5c')
  self.assertEqual(self.code(0x501f1c,0x16).hex(),'8bb050360000b99000000081c6c0210000bf287d6400')
  # 57aa70: VeterinaryHistory 'DISC', biorhythms 4 (-20) and 6 (-50), Event 0x2c to every pet, the log at 3e4c.
  self.assertEqual(self.code(0x57abeb,5).hex(),'6843534944')
  self.assertEqual(self.code(0x57ac0a,2).hex(),'6a14');self.assertEqual(self.code(0x57ac27,2).hex(),'6a32')
  self.assertEqual(self.code(0x57b06c,2).hex(),'6a2c')
  self.assertEqual(self.code(0x57b0af,6).hex(),'81f958020000');self.assertEqual(self.code(0x57b159,6).hex(),'81f9100e0000')
  self.assertEqual(struct.unpack('<d',self.code(0x5b9db0,8))[0],1/86400)
  # 5009e0: five seconds since +3ecc, then state 48 (+728) keeps the event at +3ea4.
  self.assertEqual(self.code(0x500a04,3).hex(),'83f805');self.assertEqual(self.code(0x500a1b,3).hex(),'83f830')
 def test_water_spray_bottle_module_tables_and_bodies(self):
  exports={s.ordinal:0x400000+s.address for s in pefile.PE(str(self.root/'Petz 5.exe')).DIRECTORY_ENTRY_EXPORT.symbols}
  path=self.root/'Resource/Toyz/Water Spray Bottle.toy';data=path.read_bytes();pe=pefile.PE(str(path))
  row=next(r for r in INVENTORY if r['container']=='Toyz/Water Spray Bottle.toy');self.assertEqual((len(data),sha256(data).hexdigest()),(row['size'],row['sha256']))
  imports={i.address:i.ordinal for d in pe.DIRECTORY_ENTRY_IMPORT for i in d.imports}
  def target(va):
   raw=pe.get_data(va-0x10000000,6)
   return exports[imports[struct.unpack('<I',raw[2:])[0]]] if raw[:2]==b'\xff\x25' else va
  slot=lambda table,offset:target(struct.unpack('<I',pe.get_data(table+offset,4))[0])
  names=struct.unpack('<5I',pe.get_data(0x5030,20))
  self.assertEqual([pe.get_data(x-0x10000000,40).split(b'\0')[0].decode() for x in names],['Sprite_Spra_W1','Sprite_Mist_W1']+['XDownload']*3)
  local=lambda table,offset:slot(table,offset)>=0x10000000
  self.assertEqual([o for o in range(0,0x2f0,4) if local(0x3870,o)],[0,0x2a8,0x2e4,0x2ec])
  self.assertEqual([o for o in range(0,0x2ec,4) if local(0x351c,o)],[0,0x2e0,0x2e4])
  for offset,expected in SPRA.items():
   if offset not in (0,0x2ec):self.assertEqual(slot(0x3870,offset),expected,hex(offset))
  for table,host in ((0x3870,0x383c),(0x351c,0x34e8)):
   for offset in range(0,0x30,4):self.assertEqual(slot(host,offset),self.slot(0x5b3868 if table==0x3870 else 0x5b3514,offset))
  for address,(size,digest) in MODULE_BODIES.items():
   with self.subTest(address=hex(address)):self.assertEqual(sha256(pe.get_data(address-0x10000000,size)).hexdigest(),digest)
  # GetSprite: bottle 0x3c7c (head 3c70), mist 0x3c84 (head 3c78); the mist's art and the factory's own path, selector 1.
  get=next(s.address for s in pe.DIRECTORY_ENTRY_EXPORT.symbols if s.name==b'GetSprite');body=pe.get_data(get,0x190)
  for needle in ('687c3c0000','8d86703c0000','68843c0000','8d86783c0000'):self.assertIn(bytes.fromhex(needle),body)
  self.assertEqual(pe.get_data(0x50d0,38),b'\\Art\\Sprites\\Toyz\\Spra_W1\\Mist_W1.spr\0')
  self.assertEqual(pe.get_data(0x5270,38),b'\\Resource\\Toyz\\Water Spray Bottle.toy\0')
  self.assertEqual(pe.get_data(0x15ee,7).hex(),'6a016870520010')
 def test_any_release_restarts_the_mist_with_the_releaser_as_thrower(self):
  # AlpoSprite::RunClicks 4a7070: last holder +3c3c <- holder +3c38, then <- pending +3c58 (cleared) when set.
  self.assertEqual(self.code(0x4a70b3,0x45).hex(),'8b83080800008db30c080000508bcee8b9adfdff8b83280800003bc57427508bcee8a7adfdff8b83280800008db31c0800003bc5740f39760474078bcee8ebc1f5ff896e0c')
  # Later in 4a7070: GetDropped (+1d4) with a host whose +10c is 3 calls RunClicksDropped +19c(0,0).
  self.assertEqual(self.code(0x4a74aa,0x29).hex(),'ff92d401000084c0741f8b86643b00003bc5741583b80c01000003750c8b0655558bceff909c010000')
  # GetDropped 420740: no holder (+21c) now, and a last holder +3c48.
  self.assertEqual(self.code(0x420740,0x24).hex(),'568bf18b06ff901c02000085c075118b86483c000085c07407b8010000005ec333c05ec3')
  self.assertEqual(self.slot(0x5b389c,0x1d4),0x420740);self.assertEqual(self.slot(0x5b389c,0x19c),0x4a3a80)
  # A pet lets go through +220(0, pet): SetUsed 4a88f0 (State 1 event 8's +274) passes its source as pending.
  self.assertEqual(self.code(0x4a895c,0xb).hex(),'506a008bceff9220020000')
  # RunClicksDropped 4a3a80 hands the last holder to the mist as its thrower (+3c6c).
  self.assertEqual(self.code(0x4a3aca,6).hex(),'8b8e483c0000');self.assertEqual(self.code(0x4a3b59,6).hex(),'898e6c3c0000')


# The other three bottles. Flea and Perfume share the Water Spray Bottle's
# layout; the Love Potion module has its own table addresses and a local mist
# Host::RunUpdate. (bottle root, host, member, head), (mist root, host, member,
# head), the selector 2/3 table, the name table and the bodies (size, sha256).
OTHER_MODULES={
 'Flea Spray Bottle':dict(bottle=(0x3870,0x383c,0x382c,0x381c),mist=(0x351c,0x34e8,0x34d8,0x34c8),aux=0x34bc,names=0x5030,suffix='F1',
  film=b'\\Art\\Sprites\\Toyz\\Spra_F1\\Mist_F1.spr',bodies={
  0x10001110:(0x92,'2bda3efbae7ae79c1359a43247119924212249e676a56074e7a86958f95d7be9'), #mist +2e0
  0x100011d0:(0x112,'a105b85cbe0c3bd491f8381b0ffb52deb74ec2011130573c6c348b6390d67846'), #mist +2e4
  0x100012f0:(0xe1,'7a70290922630cccd4f10bc14ff958a653486aab7aef55b7b35186b2e73f71e3'), #bottle +2e4
  0x100013e0:(0x4e,'e74194789e186974189d34325f44ea93eb9c8b2b5f64e894c12f01931ce37a9e'), #bottle +2a8, the Water Spray Bottle's bytes
  0x10001600:(0x2a,'b5a8033eaa394c53f90c51f601a464cb8329ca471fd70675cb9117eaeaa3879b')}), #bottle +2ec
 'Perfume Spray Bottle':dict(bottle=(0x3870,0x383c,0x382c,0x381c),mist=(0x351c,0x34e8,0x34d8,0x34c8),aux=0x34bc,names=0x5030,suffix='P1',
  film=b'\\Art\\Sprites\\Toyz\\Spra_P1\\Mist_P1.spr',bodies={
  0x10001110:(0x92,'19b8e79a04785b2f520ba875a526672e8a204fd54962f39ece6e70b6a8357115'), #mist +2e0
  0x100011d0:(0x106,'6e74bea53743dfc260eb64a1e96edfc9bfd228570cb183feb72294cef30ac054'), #mist +2e4
  0x100012e0:(0xc5,'ca32b30f24115a67eee65e5986bd8a11c473f99e7fa90694ae93b9a57741cf13'), #bottle +2e4
  0x100013b0:(0x64,'c2e4b679c612e82da4f767ce8fc43ec9dd007b31e9e425c5b2bdb1f9d4f6b148'), #bottle +2a8
  0x100015f0:(0x2a,'b5a8033eaa394c53f90c51f601a464cb8329ca471fd70675cb9117eaeaa3879b')}), #bottle +2ec
 'Love Potion Bottle':dict(bottle=(0x38b4,0x3880,0x3870,0x3860),mist=(0x3560,0x352c,0x351c,0x350c),aux=0x3500,names=0x5144,suffix='L1',
  film=b'\\Art\\NewDownloads\\Toyz\\Spra_L1\\Mist_L1.spr',bodies={
  0x10001110:(0x92,'06adce85d86b10d7e1fd60590b8e1c949375f6d147d31645c4a681bdf00f9dad'), #mist +2e0
  0x100011d0:(0x115,'bf0295c92ce2e8e3e13909dde227aa362413c7f644e9bcc8393745b5437a4174'), #mist +2e4
  0x100012f0:(0x7d2,'e2567665c2bf6ee1a48ff69626d9a5952f2c4fb7e25e4b2d31931db5c6f3036c'), #mist Host::RunUpdate
  0x10001ad0:(0xd4,'9ba2687231f7d453bbab0d5cb0a2f62dac92f9ac204f6d0c8d90c3cb9f3517a5'), #bottle +2e4
  0x10001bb0:(0x64,'31d40798069ce6d946dc72ae103908e49b4bb0f06fee9b7d3ce0db8d8226f7b9'), #bottle +2a8
  0x10001df0:(0x2a,'2938ca3df8d14b9367150436d8459d1f0833e5b79c685c01e204c5be3df58fa4')}), #bottle +2ec
}
# Pet+7c4 (adjective 16 = 100) and Pet+7a0 (adjective 17 set), called from the
# event dispatch at 5002bc and 5002d7.
REACTIONS={0x502430:(0x2a3,'ec0f15830b5b0a2e7cadaf10e6c6e869e2b87757a3545bce6d95cca0741bc8cc'),0x500a50:(0x43d,'cb25e5e8cf416e2eee08f6f3c5a677fc849be7a0580d116771155e2413bb493d')}

@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'requires original binaries')
class OtherSprayBottlesEvidence(unittest.TestCase):
 def setUp(self):
  self.root=Path(os.environ['PETZ_GAME_DIR']);self.exe=pefile.PE(str(self.root/'Petz 5.exe'))
  self.exports={s.ordinal:0x400000+s.address for s in self.exe.DIRECTORY_ENTRY_EXPORT.symbols}
  self.eslot=lambda table,offset:struct.unpack('<I',self.exe.get_data(table-0x400000+offset,4))[0]
  self.code=lambda va,n:self.exe.get_data(va-0x400000,n)
 def test_modules_tables_names_and_bodies(self):
  for name,m in OTHER_MODULES.items():
   with self.subTest(module=name):
    path=self.root/f'Resource/Toyz/{name}.toy';data=path.read_bytes();pe=pefile.PE(str(path))
    row=next(r for r in INVENTORY if r['container']==f'Toyz/{name}.toy');self.assertEqual((len(data),sha256(data).hexdigest()),(row['size'],row['sha256']))
    imports={i.address:i.ordinal for d in pe.DIRECTORY_ENTRY_IMPORT for i in d.imports}
    def target(va):
     raw=pe.get_data(va-0x10000000,6)
     return self.exports[imports[struct.unpack('<I',raw[2:])[0]]] if raw[:2]==b'\xff\x25' else va
    slot=lambda table,offset:target(struct.unpack('<I',pe.get_data(table+offset,4))[0])
    names=struct.unpack('<5I',pe.get_data(m['names'],20))
    self.assertEqual([pe.get_data(x-0x10000000,40).split(b'\0')[0].decode() for x in names],[f"Sprite_Spra_{m['suffix']}",f"Sprite_Mist_{m['suffix']}"]+['XDownload']*3)
    local=lambda table,offset:slot(table,offset)>=0x10000000
    self.assertEqual([o for o in range(0,0x2f0,4) if local(m['bottle'][0],o)],[0,0x2a8,0x2e4,0x2ec])
    self.assertEqual([o for o in range(0,0x2ec,4) if local(m['mist'][0],o)],[0,0x2e0,0x2e4])
    for offset in range(4,0x2ec,4):
     if offset not in (0x2a8,0x2e4):self.assertEqual(slot(m['bottle'][0],offset),self.eslot(0x5b389c,offset),hex(offset))
     if offset not in (0x2e0,0x2e4):self.assertEqual(slot(m['mist'][0],offset),self.eslot(0x5b3548,offset),hex(offset))
    # The mist's +2b8 is AlpoSprite::percentChance (420b90), which the Love Potion's update rolls.
    self.assertEqual(slot(m['mist'][0],0x2b8),0x420b90)
    love=name=='Love Potion Bottle'
    for offset in range(0,0x30,4):
     self.assertEqual(slot(m['bottle'][1],offset),self.eslot(0x5b3868,offset))
     self.assertEqual(slot(m['mist'][1],offset),0x100012f0 if love and offset==8 else self.eslot(0x5b3514,offset),hex(offset))
    for address,(size,digest) in m['bodies'].items():
     self.assertEqual(sha256(pe.get_data(address-0x10000000,size)).hexdigest(),digest,hex(address))
    get=next(s.address for s in pe.DIRECTORY_ENTRY_EXPORT.symbols if s.name==b'GetSprite');body=pe.get_data(get,0x190)
    for value in (*m['bottle'],*m['mist'],m['aux']):self.assertIn(struct.pack('<I',0x10000000+value),body,hex(value))
    for needle in ('687c3c0000','8d86703c0000','68843c0000','8d86783c0000'):self.assertIn(bytes.fromhex(needle),body)
    strings=pe.get_data(0x5000,0x744)
    self.assertIn(m['film']+b'\0',strings);self.assertIn(f'\\Resource\\Toyz\\{name}.toy'.encode()+b'\0',strings)
 def test_love_potion_mist_update_romance_step(self):
  pe=pefile.PE(str(self.root/'Resource/Toyz/Love Potion Bottle.toy'))
  code=lambda va,n:pe.get_data(va-0x10000000,n).hex()
  # After Event 14 (+790): Pet+420(list, -1), whose low byte is the loop count; mist +2b8(40);
  # Knows (+2ec, then 5300d0) -> +764; pair 533170/530870 on the peer's +39b4 GUID -> +764;
  # mist +2b8(35) -> Pet+59c(peer, 1).
  self.assertEqual(code(0x10001629,8),'6a0eff9290070000')
  self.assertEqual(code(0x1000165e,0xb),'ff922004000025ff000000')
  self.assertEqual(code(0x10001677,2),'6a28');self.assertEqual(code(0x10001752,5),'05b4390000')
  self.assertEqual(code(0x10001725,6),'ff9264070000')
  self.assertEqual(code(0x10001783,2),'6a23');self.assertEqual(code(0x100017a1,2),'6a01')
  self.assertEqual(code(0x100017aa,6),'ff929c050000')
  # Bowls: adjective 2 = 5 goes straight to the mist's adjective 7 test (no target adjective 7 = 4 gate).
  self.assertEqual(code(0x10001975,0xb),'83f805756d8b87d0cbffff')
 def test_flea_and_scent_reactions(self):
  for address,(size,digest) in REACTIONS.items():
   with self.subTest(address=hex(address)):self.assertEqual(sha256(self.code(address,size)).hexdigest(),digest)
  for table in (0x5b7e28,0x5b88c0,0x5b92d8):
   self.assertEqual(self.eslot(table,0x7c4),0x502430);self.assertEqual(self.eslot(table,0x7a0),0x500a50)
  # Dispatch: adjective 16 = 100 -> +7c4; adjective 17 neither 0 nor -1 -> +7a0.
  self.assertEqual(self.code(0x50029c,2).hex(),'6a10');self.assertEqual(self.code(0x5002a6,3).hex(),'83f864')
  self.assertEqual(self.code(0x5002bc,6).hex(),'ff90c4070000');self.assertEqual(self.code(0x5002d7,6).hex(),'ff92a0070000')
  # 502430: event 14; bottle adjective 7 = 26: MFLE with biorhythm 5, +730(5, 0), biorhythm 3 +20 (XBrain +14),
  # goal 92 when biorhythm 3 > 80, then +3a0(-1, 666) and goal 24 at 99 with 0x198. Adjective 7 = 25: MSCK, +730(3, 0).
  self.assertEqual(self.code(0x502457,4).hex(),'837f040e');self.assertEqual(self.code(0x50246e,3).hex(),'83f81a')
  self.assertEqual(self.code(0x50247f,4).hex(),'6a3c6a05');self.assertEqual(self.code(0x502493,5).hex(),'68454c464d')
  self.assertEqual(self.code(0x50249f,4).hex(),'6a006a05');self.assertEqual(self.code(0x5024b2,2).hex(),'6a14')
  self.assertEqual(self.code(0x5024ba,6).hex(),'8b9084000000');self.assertEqual(self.code(0x5024d9,3).hex(),'83f850')
  self.assertEqual(self.code(0x502519,4).hex(),'6a646a5c');self.assertEqual(self.code(0x5025ab,9).hex(),'6a006a006898010000')
  self.assertEqual(self.code(0x5025e7,4).hex(),'6a636a18');self.assertEqual(self.code(0x50267f,3).hex(),'83f819')
  self.assertEqual(self.code(0x5026a0,5).hex(),'684b43534d')
  # 500a50: adjective 17 first; event 17 (mature): biorhythm 6 = min(value + 20, 50) and +820(1); event 14 on a
  # mature pet with +4900 = -1: biorhythm 6 = max(value, adjective), +3a0(50, 666), +79c, +84(2, 5) and goal 24
  # with 0x199; below -1: +730(6, 0), +8ac and goal 92; other pets: goal 24 with 0x198.
  self.assertEqual(self.code(0x500a78,2).hex(),'6a11');self.assertEqual(self.code(0x500a93,3).hex(),'83f811')
  self.assertEqual(self.code(0x500ab5,8).hex(),'c744241c32000000');self.assertEqual(self.code(0x500ac3,3).hex(),'83c014')
  self.assertEqual(self.code(0x500ae9,2).hex(),'6a01');self.assertEqual(self.code(0x500aed,6).hex(),'ff9220080000')
  self.assertEqual(self.code(0x500b0d,7).hex(),'6639ae00490000')
  self.assertEqual(self.code(0x500b75,4).hex(),'6a056a02');self.assertEqual(self.code(0x500b85,5).hex(),'6899010000')
  self.assertEqual(self.code(0x500c74,6).hex(),'ff92ac080000');self.assertEqual(self.code(0x500dc7,5).hex(),'6898010000')

if __name__=='__main__':unittest.main()
