import os,unittest,struct
from pathlib import Path
from hashlib import sha256
import pefile
from server.petz.native_family_room_toy_inventory import INVENTORY

# Sprite_Food 49b1a0..49b383 and Sprite_Crum 49afd0..49b19c as built by the
# Cheese module, and GetNewCrum's one caller (the Mouse's state 4).
# Sprite_Food appends GetNewCrum +2ec and a pure +2f0 to ToySprite's table;
# Sprite_Crum overrides only the grab and drop groups.
FOOD={0:0x49b270,0x2ec:0x49b330,0x2f0:0x594306}
CRUM={0:0x49b0a0,0x198:0x49b160,0x19c:0x49b180}

@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'requires original binaries')
class SpriteFoodEvidence(unittest.TestCase):
 def setUp(self):
  self.root=Path(os.environ['PETZ_GAME_DIR']);self.exe=pefile.PE(str(self.root/'Petz 5.exe'))
  self.slot=lambda table,offset:struct.unpack('<I',self.exe.get_data(table-0x400000+offset,4))[0]
  self.code=lambda va,n:self.exe.get_data(va-0x400000,n).hex()
 def test_exe_tables_override_toysprite_only_where_recovered(self):
  for offset in range(0,0x2f4,4):
   self.assertEqual(self.slot(0x5af94c,offset),FOOD.get(offset,self.slot(0x5ab954,offset) if offset<0x2ec else None),hex(offset))
   if offset<0x2ec:self.assertEqual(self.slot(0x5af5f8,offset),CRUM.get(offset,self.slot(0x5ab954,offset)),hex(offset))
  # Both Host tables keep ToySprite's, so Sprite_Food never refills like Sprite_TBox.
  for offset in range(0,0x30,4):self.assertEqual([self.slot(0x5af918,offset),self.slot(0x5af5c4,offset)],[self.slot(0x5ab920,offset)]*2,hex(offset))
  # Constructor tails: food 365c/365d/365e/3660, crumb 365e/3661/3662 and 366a=0.
  self.assertEqual(self.code(0x49b23d,0x18),'889e5c360000889e5d360000889e5e360000889e60360000')
  self.assertEqual(self.code(0x49b06d,0x19),'889e5e360000889e61360000889e62360000c6866a36000000')
 def test_get_new_crum_and_crumb_groups(self):
  # GetNewCrum: +2f0, InitToy(1, 0) through +2d8, then the crumb's captured +38 at this +34.
  self.assertEqual(self.code(0x49b330,0x40),'83ec1056578bf98b07ff90f00200008bf085f674378b16536a006a018bceff92d80200008b078b1e8d4c240c518bcfff50348b50048d4c2414528b0050518bce')
  # Crum +198 and +19c play GrabbedA.., DroppedA.. and RestingA.. by the variant at 3c68.
  self.assertEqual(self.code(0x49b160,0x13),'8b81683c00008b14850c5f640052e85d090500')
  self.assertEqual(self.code(0x49b180,0x1f),'8b81683c0000c1e0028b903c5f64008b80245f64005250e8b4090500c20800')
  names=lambda table:[self.exe.get_data(self.slot(table,4*i)-0x400000,12).split(b'\0')[0].decode() for i in range(2)]
  self.assertEqual([names(0x645f0c),names(0x645f24),names(0x645f3c)],[['GrabbedA','GrabbedB'],['DroppedA','DroppedB'],['RestingA','RestingB']])
  # The Mouse's state 4 (52c570, table 5b759c) asks food (adjective 2 = 14) for a crumb once adjective 8 is over 10.
  self.assertEqual(self.slot(0x5b759c,0),0x52c570)
  self.assertEqual(self.code(0x52c6b2,0x40),'8b8e7c3d00006a088b11ff928c01000083f80a0f8e8a0000008b8e7c3d00006a028b01ff908c01000083f80e0f85340100008b8e7c3d00008b11ff92ec020000')
 def test_cheese_module_tables_names_and_overrides(self):
  exports={s.ordinal:0x400000+s.address for s in self.exe.DIRECTORY_ENTRY_EXPORT.symbols}
  path=self.root/'Resource/Toyz/Cheese.toy';data=path.read_bytes();pe=pefile.PE(str(path))
  row=next(r for r in INVENTORY if r['container']=='Toyz/Cheese.toy');self.assertEqual((len(data),sha256(data).hexdigest()),(row['size'],row['sha256']))
  imports={i.address:i.ordinal for d in pe.DIRECTORY_ENTRY_IMPORT for i in d.imports}
  def target(va):
   raw=pe.get_data(va-0x10000000,6)
   return exports[imports[struct.unpack('<I',raw[2:])[0]]] if raw[:2]==b'\xff\x25' else va
  slot=lambda table,offset:target(struct.unpack('<I',pe.get_data(table+offset,4))[0])
  names=struct.unpack('<5I',pe.get_data(0x5030,20))
  self.assertEqual([pe.get_data(x-0x10000000,40).split(b'\0')[0].decode() for x in names],['Sprite_Food_C1','Sprite_Crum_C1']+['XDownload']*3)
  local=lambda table,offset:slot(table,offset)>=0x10000000
  self.assertEqual([o for o in range(0,0x2f4,4) if local(0x3860,o)],[0,0x2e4,0x2f0])
  self.assertEqual([o for o in range(0,0x2ec,4) if local(0x350c,o)],[0,0x2e0,0x2e4])
  for offset,expected in FOOD.items():
   if offset not in (0,0x2f0):self.assertEqual(slot(0x3860,offset),expected)
  for offset,expected in CRUM.items():
   if offset:self.assertEqual(slot(0x350c,offset),expected)
  # GetSprite: food 0x3c74 (head 3c68), crumb 0x3c7c (head 3c70).
  get=next(s.address for s in pe.DIRECTORY_ENTRY_EXPORT.symbols if s.name==b'GetSprite');body=pe.get_data(get,0x110)
  for needle in ('68743c0000','8d86683c0000','687c3c0000','8d86703c0000'):self.assertIn(bytes.fromhex(needle),body)
  # +2f0 10001650: DLLNew(2, own path, 1) cast from XDownload to ToySprite.
  self.assertEqual(pe.get_data(0x1650,0x1d).hex(),'6a00684852001068985000106a006a0168a05200106a02ff15ac330010')
  self.assertEqual(pe.get_data(0x52a0,26),b'\\Resource\\Toyz\\Cheese.toy\0')
  self.assertEqual([pe.get_data(a,48).split(b'\0')[0].decode() for a in (0x5100,0x50d0)],['\\Art\\Sprites\\Toyz\\Food_C1\\Crum_C1.spr','\\Art\\Sprites\\Toyz\\Food_C1\\BEvent_Crum_C1.txt'])

if __name__=='__main__':unittest.main()
