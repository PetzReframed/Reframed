import os,unittest,struct
from pathlib import Path
from hashlib import sha256
import pefile
from server.petz.native_family_room_toy_inventory import INVENTORY

# Sprite_TBox 4a28b0..4a4f50, Sprite_Trea 4a4870..4a49fb and the eleven treat box
# modules that reuse them. Bacon Treat Box and Spider Snacks Box (a newer SDK)
# also override +40, +198, +19c and +200 on both classes.
MODULES={'Beef Treat Box':('B1',0x3870,0x351c),'Bone Treat Box':('O1',0x3870,0x351c),'Candy Hearts':('H1',0x3870,0x351c),'Chicken Treat Box':('C1',0x3870,0x351c),
 'Cotton Candy Treat Box':('C2',0x3880,0x352c),'Fish Treat Box':('F1',0x3870,0x351c),'Healthy Treat Box':('L1',0x3870,0x351c),'Olive Treat Dish':('O2',0x3888,0x3534),'Popcorn Treat Box':('P1',0x3880,0x352c),
 'Bacon Treat Box':('B2',0x3880,0x352c),'Spider Snacks Box':('S1',0x3880,0x352c)}
SDK=[0x40,0x198,0x19c,0x200]
# Module overrides beyond the older modules', and the exe base each +198 calls first.
NEWER={'Bacon Treat Box':([0x2cc,0x2e0],[0x2cc],0x4ebad0,0x4a76f0),'Spider Snacks Box':([],[],0x4a76f0,0x4a76f0)}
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
   extra_box,extra_treat,box_base,treat_base=NEWER.get(name,([],[],None,None))
   self.assertEqual(box_local,sorted([0,0x2a8,0x2e4,0x2f0]+([0x1ac] if name in ('Cotton Candy Treat Box','Olive Treat Dish','Popcorn Treat Box') else [])+(SDK+extra_box if name in NEWER else [])),name)
   self.assertEqual(treat_local,sorted([0,0x2e0,0x2e4]+(SDK+extra_treat if name in NEWER else [])),name)
   if name in NEWER:
    def base(table,offset):
     at=slot(table,offset)-0x10000000;code=pe.get_data(at,64);i=code.index(b'\xff\x15');return exports[imports[struct.unpack_from('<I',code,i+2)[0]]]
    self.assertEqual((base(box,0x198),base(treat,0x198)),(box_base,treat_base),name)
    for table in (box,treat):self.assertEqual([base(table,o) for o in (0x19c,0x200)],[0x4a7720,0x4a7ef0],name)
   for offset,expected in TBOX.items():
    if offset not in box_local:self.assertEqual(slot(box,offset),expected)

 def test_eat_event_reaction_releases_the_mouth_and_removes_the_food(self):
  # Pet +7b8 501f50: +3a0(-1, 666), then the event row's sprite (+14) gets +6c(1).
  self.assertEqual(self.exe.get_data(0x501f50-0x400000,0x20).hex(),'8b01689a0200006affff90a00300008b4c24046a018b49148b11ff526cc20800')
  for table in (0x5b7e28,0x5b88c0,0x5b92d8):self.assertEqual(self.slot(table,0x7b8),0x501f50)
  # Pet +7d4 5035a0: only events 0, 2, 4 and 20 reach the goal branch 50361f (cases table 5037c4/5037cc).
  for table in (0x5b7e28,0x5b88c0,0x5b92d8):self.assertEqual(self.slot(table,0x7d4),0x5035a0)
  self.assertEqual(self.exe.get_data(0x5035ee-0x400000,0x31).hex(),'8b166a10568bceff921404000083f8640f85a40100008b450483f8140f879801000033c98a88cc375000ff248dc4375000')
  self.assertEqual(self.exe.get_data(0x5037c4-0x400000,8+21),bytes.fromhex('1f365000a8375000')+bytes([0,1,0,1,0]+[1]*15+[0]))
  # Every Family Room toy class keeps Alpo's +6c 4a85e0.
  for table in (0x5acb30,0x5ac7a8,0x5ad5ac,0x5b1d20,0x5b2098,0x5b0040,0x5b46a4,0x5b4350):self.assertEqual(self.slot(table,0x6c),0x4a85e0)

 def test_fixrects_inner_heights_and_grab_rectangle_on_every_call(self):
  # FixRects: inner height (Case, elsewhere), then the unmoved branch rejoins before the last child's +22c SetGrabRect.
  from capstone import Cs,CS_ARCH_X86,CS_MODE_32
  md=Cs(CS_ARCH_X86,CS_MODE_32)
  def check(pe,va,heights):
   base=pe.OPTIONAL_HEADER.ImageBase;ins=list(md.disasm(pe.get_data(va-base,0x260),va))
   end=next(i.address for i in ins if i.mnemonic=='ret');ins=[i for i in ins if i.address<=end]
   self.assertEqual([ins[k-1].op_str.split(', ')[1] for k,i in enumerate(ins) if i.op_str.startswith('dword ptr [esi + 0x3c74], ') and ins[k-1].mnemonic=='add'],heights,hex(va))
   moved=next(k for k,i in enumerate(ins) if i.op_str=='dword ptr [edx + 0x238]' or i.op_str=='dword ptr [eax + 0x238]')
   unmoved=int(next(i for i in ins[moved:] if i.mnemonic=='je').op_str,16)
   rejoin=int(list(md.disasm(pe.get_data(unmoved-base,16),unmoved))[1].op_str,16)
   grab=next(i.address for i in ins if i.mnemonic=='call' and i.op_str=='dword ptr [edx + 0x22c]')
   loop=max(i.address for i in ins if i.mnemonic=='call' and i.op_str=='dword ptr [edx + 0x38]')
   self.assertTrue(loop<rejoin<grab,(hex(va),hex(rejoin)))
  check(self.exe,0x4a4d50,['0x14','0x19'])
  for name,table,heights in [('Olive Treat Dish',0x3888,['5','5']),('Popcorn Treat Box',0x3880,['5','0xa']),('Cotton Candy Treat Box',0x3880,['5','0xa'])]:
   pe=pefile.PE(str(self.root/'Resource/Toyz'/f'{name}.toy'));check(pe,struct.unpack('<I',pe.get_data(table+0x1ac,4))[0],heights)

if __name__=='__main__':unittest.main()
