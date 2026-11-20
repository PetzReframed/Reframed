import os,unittest,struct
from pathlib import Path
from hashlib import sha256
import pefile
from server.petz.native_family_room_toy_inventory import INVENTORY

# Sprite_HotC 49c6a0..49ca46 as built by the Hearts, Stars and Striped Mug
# modules, its SpriteDrinkable subobject at 3c68, and State 37's two casts to it.
HOTC={0:0x49c7a0,0x198:0x49c860,0x19c:0x49c880,0x1fc:0x49c9a0,0x200:0x49ca00,0x258:0x49c940,0x274:0x49c8a0}
MUGS={'Hearts Mug':('Sprite_HotC_H1',0x0a,0x1300),'Stars Mug':('Sprite_HotC_S1',5,0x12f0),'Striped Mug':('Sprite_HotC_S2',3,0x12f0)}

@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'requires original binaries')
class SpriteHotCEvidence(unittest.TestCase):
 def setUp(self):
  self.root=Path(os.environ['PETZ_GAME_DIR']);self.exe=pefile.PE(str(self.root/'Petz 5.exe'))
  self.slot=lambda table,offset:struct.unpack('<I',self.exe.get_data(table-0x400000+offset,4))[0]
  self.code=lambda va,n:self.exe.get_data(va-0x400000,n).hex()
  self.text=lambda va:self.exe.get_data(va-0x400000,40).split(b'\0')[0].decode()
 def test_exe_tables_override_toysprite_only_where_recovered(self):
  for offset in range(0,0x2ec,4):self.assertEqual(self.slot(0x5b073c,offset),HOTC.get(offset,self.slot(0x5ab954,offset)),hex(offset))
  # The Host table keeps ToySprite's RunUpdate (58bd00); the drinkable table is DoDrink, IsMoreToDrink.
  for offset in range(0,0x30,4):self.assertEqual(self.slot(0x5b0708,offset),self.slot(0x5ab920,offset),hex(offset))
  self.assertEqual([self.slot(0x5b06ec,0),self.slot(0x5b06ec,4)],[0x49c900,0x49c930])
  # Both tables' locators name Sprite_HotC: the drinkable one is its SpriteDrinkable subobject.
  for table in (0x5b073c,0x5b06ec):self.assertEqual(self.exe.get_data(self.slot(self.slot(table,-4),12)-0x400000+8,24).split(b'\0')[0],b'.?AVSprite_HotC@@')
 def test_constructor_tail_and_drink_bodies(self):
  # 49c710: SpriteDrinkable 5b0a2c, Sprite_HotC tables, 3c68 = 5b06ec, four flags, 366c = 5, 3c6c = 0.
  self.assertEqual(self.code(0x49c710,0x74),'c786683c00002c0a5b008b8630010000c7063c075b00c7863034000008075b00c7864c360000f8065b00c786683c0000ec065b008b48048bc6c7843130010000dc065b008b4c2410889e5c360000889e5d360000889e5e360000889e60360000c7866c36000005000000c7866c3c000000000000')
  # DoDrink: while this+4 (3c6c) is 0, push DrinkA on this-44 (3c24) and set it; IsMoreToDrink: this+4 == 0.
  self.assertEqual(self.code(0x49c900,0x20),'568bf18b460485c075148b4ebc6898626400e88988f9ffc74604010000005ec2')
  self.assertEqual(self.code(0x49c930,0xb),'8b510433c085d20f94c0c3');self.assertEqual(self.text(0x646298),'DrinkA')
  # Group pairs indexed by 3c6c: A full, E drunk.
  self.assertEqual([self.text(self.slot(0x646250,4*i)) for i in range(10)],['GrabbedA','GrabbedE','DroppedA','DroppedE','RestingA','RestingE','DrinkA','DrinkE','AnimateA','AnimateE'])
  self.assertEqual(self.code(0x49c860,0x16),'8b816c3c00008b14855062640052e85df20400c20400')
  self.assertEqual(self.code(0x49c880,0x1f),'8b816c3c0000c1e0028b90606264008b80586264005250e8b4f20400c20800')
  self.assertEqual(self.code(0x49ca00,0x24),'8b816c3c0000c1e0028b90606264008b8050626400528b5424085052e8eff30400c20c00')
  # GetEatOffset clamps the facing to +-20 (Sprite_Bowl's 4a2630 uses 50).
  self.assertEqual(self.code(0x49c940,0x55),'518b4c240cb814000000894424003bc88d44240c7c048d4424008b00c7442400ecffffff8944240c83f8ec8d44240c7f048d4424008b008b4c24089983e20303c2bafbffffffc1f802f7d889018951048bc159c208')
  # AddInHostExtraCode: Host->AlpoSprite cast; adjective 0 of 4 or 5 refills (3c6c = 0), then ToySprite 4ebdb0.
  self.assertEqual(self.code(0x49c9a0,0x5e),'538b5c240856576a0068b0bf63006830bf63006a008bf953e84f790f008bf083c41485f6742c8b066a008bceff908c01000083f80474118b166a008bceff928c01000083f805750ac7876c3c000000000000538bcfe8b6f304005f5e5bc2')
  # SetUsed: once the sequence ends, Animate then Resting; foley (1,-1) always.
  self.assertEqual(self.code(0x49c8a0,0x5f),'568bf1578b8e243c00008b81140100008b90900000008bb8980000003bd77f2c8b866c3c00008b14857062640052e8cd88f9ff8b866c3c00008b0c8560626400518b8e243c0000e8b488f9ff8b166aff6a018bceff92a80200005f5ec20400')
 def test_state37_casts_to_spritedrinkable_and_calls_its_two_slots(self):
  self.assertEqual(self.exe.get_data(0x6462e8+8-0x400000,24).split(b'\0')[0],b'.?AVSpriteDrinkable@@')
  self.assertEqual(self.code(0x4fe039,0x18),'8b861c4b00005368e862640068b0bf63005350e8bb620900')
  # 4fe2e7: cast, then [0](pet) and [4](); a false IsMoreToDrink resets with (0, 5).
  self.assertEqual(self.code(0x4fe2e7,0x40),'8b861c4b00005368e862640068b0bf63005350e80d6009008bf883c4143bfb741f8b07568bcfff108b178bcfff520484c0750d8b066a05538bceff9084000000')
 def test_mug_modules_tables_names_and_overrides(self):
  exports={s.ordinal:0x400000+s.address for s in self.exe.DIRECTORY_ENTRY_EXPORT.symbols}
  for name,(info,six,get) in MUGS.items():
   path=self.root/f'Resource/Toyz/{name}.toy';data=path.read_bytes();pe=pefile.PE(str(path))
   row=next(r for r in INVENTORY if r['container']==f'Toyz/{name}.toy');self.assertEqual((len(data),sha256(data).hexdigest()),(row['size'],row['sha256']))
   imports={i.address:i.ordinal for d in pe.DIRECTORY_ENTRY_IMPORT for i in d.imports}
   def target(va):
    raw=pe.get_data(va-0x10000000,6)
    return exports[imports[struct.unpack('<I',raw[2:])[0]]] if raw[:2]==b'\xff\x25' else va
   slot=lambda table,offset:target(struct.unpack('<I',pe.get_data(table+offset,4))[0])
   names=struct.unpack('<5I',pe.get_data(0x3030,20))
   self.assertEqual([pe.get_data(x-0x10000000,40).split(b'\0')[0].decode() for x in names],[info]+['XDownload']*4)
   self.assertEqual([o for o in range(0,0x2ec,4) if slot(0x24c0,o)>=0x10000000],[0,0x2a8,0x2e4])
   for offset,expected in HOTC.items():
    if offset:self.assertEqual(slot(0x24c0,offset),expected,hex(offset))
   self.assertEqual([slot(0x2470,0),slot(0x2470,4)],[0x49c900,0x49c930])
   # GetSprite: 0x3c84 bytes, head 3c78, module tables and the module drinkable table at 3c68.
   body=pe.get_data(get,0xe0).hex()
   for needle in ('68843c0000','8d86783c0000','c706c0240010','c786303400008c240010','c7864c3600007c240010','c786683c000070240010','c784313001000060240010','c78630010000b4270010','c78634340000ac270010','c70654240010'):self.assertIn(needle,body)
   # +2e4: 2 = 5, 6 = module value, 7 = 4, then seven rand rows (8, 9, 10, 11, 12, 13, 26).
   self.assertEqual(pe.get_data(0x1110,0x40).hex(),f'8a4424045684c08bf10f84fc0000008b0653576a056a02ff90900100008b166a{six:02x}6a068bceff92900100008b066a046a078bceff90900100008b3d082000108b')
   # +2a8: drops and slides on a type3 cell or above speed 10.0; Hearts draws rand % 2, the others sound 0.
   self.assertEqual(struct.unpack('<d',pe.get_data(0x2448,8))[0],10.0)
   foley=pe.get_data(0x1220,0xb0)
   self.assertEqual(b'\xff\x15\x08\x20\x00\x10' in foley[0x70:],name=='Hearts Mug')

if __name__=='__main__':unittest.main()
