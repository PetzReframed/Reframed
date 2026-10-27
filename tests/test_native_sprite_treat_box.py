import os,unittest,struct
from pathlib import Path
from hashlib import sha256
import pefile
from petz.native_family_room_toy_inventory import INVENTORY

# Sprite_TBox 4a28b0..4a4f50, Sprite_Trea 4a4870..4a49fb and the nine treat box
# modules that reuse them (Bacon Treat Box and Spider Snacks Box are not built).
MODULES={'Beef Treat Box':('B1',0x3870,0x351c),'Bone Treat Box':('O1',0x3870,0x351c),'Candy Hearts':('H1',0x3870,0x351c),'Chicken Treat Box':('C1',0x3870,0x351c),
 'Cotton Candy Treat Box':('C2',0x3880,0x352c),'Fish Treat Box':('F1',0x3870,0x351c),'Healthy Treat Box':('L1',0x3870,0x351c),'Olive Treat Dish':('O2',0x3888,0x3534),'Popcorn Treat Box':('P1',0x3880,0x352c)}
# Sprite_TBox overrides of ToySprite: dtor, GetDropTest, GetMoreRoom, FixRects, InitToyHostStuff, GetNewTrea, pure +2f0.
TBOX={0x1a4:0x4a4bb0,0x1a8:0x4cfdb0,0x1ac:0x4a4d50,0x2e8:0x4a28b0,0x2ec:0x4a2c30,0x2f0:0x594306}
HOST={0x14:0x4a4c90,0x2c:0x4a4d20}

@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'requires original binaries')
class SpriteTreatBoxEvidence(unittest.TestCase):
 def setUp(self):
  self.root=Path(os.environ['PETZ_GAME_DIR']);self.exe=pefile.PE(str(self.root/'Petz 5.exe'))
  self.slot=lambda table,offset:struct.unpack('<I',self.exe.get_data(table-0x400000+offset,4))[0]
 def test_exe_tables_override_toysprite_only_where_recovered(self):
  # ToySprite's table ends at +2e4; Sprite_TBox appends +2e8..+2f0.
  for offset in range(0,0x2f4,4):
   expected=TBOX.get(offset,0x4a4af0 if offset==0 else self.slot(0x5ab954,offset))
   self.assertEqual(self.slot(0x5b46a4,offset),expected,hex(offset))
   if offset<=0x2e4:self.assertEqual(self.slot(0x5b4350,offset),0x4a4940 if offset==0 else self.slot(0x5ab954,offset),hex(offset))
  for offset,target in HOST.items():self.assertEqual(self.slot(0x5b4670,offset),target)
  self.assertEqual(self.exe.get_data(0x420610-0x400000,7),bytes.fromhex('8a8162360000c3')) #GetTBoxable: flag3662
  self.assertEqual(self.exe.get_data(0x4cfdb0-0x400000,3),bytes.fromhex('b001c3')) #GetMoreRoom: true
  text=lambda va:self.exe.get_data(va+8-0x400000,24).split(b'\0')[0].decode()
  self.assertEqual([text(0x63bf30),text(0x63bfb0),text(0x643c98)],['.?AVHost@@','.?AVAlpoSprite@@','.?AVArea@@'])
 def test_modules_tables_names_and_overrides(self):
  exports={s.ordinal:0x400000+s.address for s in self.exe.DIRECTORY_ENTRY_EXPORT.symbols}
  for name,(code,box,treat) in MODULES.items():
   path=self.root/'Resource/Toyz'/f'{name}.toy';data=path.read_bytes();pe=pefile.PE(str(path))
   row=next(r for r in INVENTORY if r['container']==f'Toyz/{name}.toy');self.assertEqual((len(data),sha256(data).hexdigest()),(row['size'],row['sha256']))
   imports={i.address:i.ordinal for d in pe.DIRECTORY_ENTRY_IMPORT for i in d.imports}
   def target(va):
    raw=pe.get_data(va-0x10000000,6)
    return exports[imports[struct.unpack('<I',raw[2:])[0]]] if raw[:2]==b'\xff\x25' else va
   slot=lambda table,offset:target(struct.unpack('<I',pe.get_data(table+offset,4))[0])
   f=next(s.address for s in pe.DIRECTORY_ENTRY_EXPORT.symbols if s.name==b'GetFilmstrip');code_bytes=pe.get_data(f,40);table=struct.unpack_from('<I',code_bytes,code_bytes.index(b'\x8b\x04\x95')+3)[0]-0x10000000
   self.assertEqual([pe.get_data(x-0x10000000,40).split(b'\0')[0].decode() for x in struct.unpack('<5I',pe.get_data(table,20))],[f'Sprite_TBox_{code}',f'Sprite_Trea_{code}']+['XDownload']*3)
   local=lambda table,offset:slot(table,offset)>=0x10000000
   box_local=sorted(o for o in range(0,0x2f4,4) if local(box,o));treat_local=sorted(o for o in range(0,0x2e8,4) if local(treat,o))
   self.assertEqual(box_local,[0,0x1ac,0x2a8,0x2e4,0x2f0] if name in ('Cotton Candy Treat Box','Olive Treat Dish','Popcorn Treat Box') else [0,0x2a8,0x2e4,0x2f0],name)
   self.assertEqual(treat_local,[0,0x2e0,0x2e4],name)
   for offset,expected in TBOX.items():
    if offset not in box_local:self.assertEqual(slot(box,offset),expected)

if __name__=='__main__':unittest.main()
