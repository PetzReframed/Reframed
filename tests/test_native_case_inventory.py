import hashlib,os,struct,unittest
from pathlib import Path
import pefile

EXE_SHA256='908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab'
# Built toy modules and their root vtable RVAs (starter, ball and Family Room classes).
MODULES={'Jingle Ball':0x249c,'Tennis Ball':0x249c,'Rubber Star Ball':0x249c,'Yarn Ball':0x34a0,'Chewy Sneaker':0x249c,'Green Flying Disk':0x24ac,'Beach Ball':0x34a0,
 'Bone':0x24cc,'Stick':0x24e4,'Milk Bottle':0x24dc,'Tug Toy':0x24dc,'Red Cat Food Bowl':0x24b4,'White Pillow':0x24fc,'Beef Treat Box':0x3870,'Cuckoo Clock':0x24a0}
# EXE bodies every built toy module imports for the slots the Case drag-out/drag-in path reaches.
SHARED={0x10:0x4b2670,0x20:0x4cfdb0,0x2c:0x4a8040,0x34:0x48d490,0x40:0x4a82b0,0x6c:0x4a85e0,0x144:0x4205b0,0x180:0x4206a0,0x18c:0x4206c0,0x190:0x4206d0,0x194:0x405ce0,
 0x1a0:0x4a7780,0x1c4:0x4206f0,0x1c8:0x420700,0x208:0x4a83a0,0x210:0x4a8620,0x220:0x4a86e0,0x27c:0x420b50,0x298:0x4a89e0,0x2a4:0x4a8c90,0x2ac:0x4a9320,0x2cc:0x4ebbe0,0x2d0:0x4ebc20}

@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Original game files require PETZ_GAME_DIR')
class NativeCaseInventoryTests(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  cls.root=Path(os.environ['PETZ_GAME_DIR']);raw=(cls.root/'Petz 5.exe').read_bytes()
  assert hashlib.sha256(raw).hexdigest()==EXE_SHA256
  cls.exe=pefile.PE(data=raw);cls.read=lambda self,a,n:self.exe.get_data(a-0x400000,n)

 def test_inventory_press_loads_and_casts_the_row_toy(self):
  # Input4e17a0: DownloadInfo::Load(2,row+202,row+308), XDownload→ToySprite, ToySprite→Sprite_Seed.
  self.assertEqual(self.read(0x4e19f4,2),b'\x6a\x02')
  self.assertEqual(0x4e19fb+struct.unpack('<i',self.read(0x4e19f7,4))[0],0x463600)
  for call in(0x4e19ff,0x4e1a15):self.assertEqual(call+5+struct.unpack('<i',self.read(call+1,4))[0],0x59430c)
  self.assertEqual([struct.unpack('<I',self.read(a,4))[0] for a in(0x4e19ce,0x4e19d3,0x4e1a07)],[0x6450a8,0x63bf48,0x646ca8])
  # Then +2d8(1,0), +220(cursor,0), +2a8(0,-1) on the selected toy.
  self.assertEqual(self.read(0x4e1a51,4),bytes.fromhex('6a006a01'));self.assertEqual(self.read(0x4e1a5b,6),bytes.fromhex('ff92d8020000'))
  self.assertEqual(self.read(0x4e1a7f,6),bytes.fromhex('ff9620020000'));self.assertEqual(self.read(0x4e1a87,4),bytes.fromhex('6aff6a00'));self.assertEqual(self.read(0x4e1a8d,6),bytes.fromhex('ff90a8020000'))

 def test_drop_response_two_calls_host_add(self):
  # Alpo input4a7451: a +1a4 answer of 2 calls the target Host +14(toy, cursor).
  # dec/je (1: done), dec/jne (other), target+3430 Host, push cursor (4ba5a0), push toy, call [vtable+14].
  self.assertEqual(self.read(0x4a7451,0x21).hex(),'48741e48751d8b4424108b3c0781c7303400008b2fe83531010050568bcfff5514')
  self.assertEqual(0x4a746b+struct.unpack('<i',self.read(0x4a7467,4))[0],0x4ba5a0)

 def test_toy_case_placement_bodies(self):
  self.assertEqual(struct.unpack('<2I',self.read(0x5ab954+0x2cc,8)),(0x4ebbe0,0x4ebc20))
  self.assertEqual(self.exe.get_string_at_rva(0x646538-0x400000),b'AwayA')
  self.assertEqual(hashlib.sha256(self.read(0x4ebbe0,0x34)).hexdigest(),'1a328e55ccc9b031e5671c4eff0aea35793d0a5c56c590a2245d0b69bad77f22')
  self.assertEqual(hashlib.sha256(self.read(0x4ebc20,0x12c)).hexdigest(),'daac7afad77cbf9d6aa792327ec8bb30c8314517bf49a3d30848d87911fe05ce')

 def test_built_toy_modules_share_the_exe_bodies(self):
  exports={e.ordinal:0x400000+e.address for e in self.exe.DIRECTORY_ENTRY_EXPORT.symbols}
  for name,rva in MODULES.items():
   pe=pefile.PE(str(self.root/'Resource'/'Toyz'/f'{name}.toy'));base=pe.OPTIONAL_HEADER.ImageBase
   imports={i.address:i.ordinal for lib in pe.DIRECTORY_ENTRY_IMPORT for i in lib.imports}
   for slot,target in SHARED.items():
    entry=struct.unpack('<I',pe.get_data(rva+slot,4))[0];thunk=pe.get_data(entry-base,6)
    self.assertEqual(thunk[:2],b'\xff\x25',(name,hex(slot)));self.assertEqual(exports[imports[struct.unpack('<I',thunk[2:])[0]]],target,(name,hex(slot)))

 def test_built_toy_classes_are_toysprites_not_seeds(self):
  def hierarchy(pe,vtable):
   base=pe.OPTIONAL_HEADER.ImageBase;u=lambda va:struct.unpack('<I',pe.get_data(va-base,4))[0];name=lambda td:pe.get_string_at_rva(td+8-base).decode()
   col=u(vtable-4);chd=u(col+16);return[name(u(u(u(chd+12)+4*i))) for i in range(u(chd+8))]
  tables=[0x5ab600,0x5ad220,0x5b4a30,0x5ac7a8,0x5b46a4,0x5b4350,0x5b0e28,0x5ac3e8,0x5b3c18,0x5b4da8,0x5ad5ac,0x5b1d20,0x5b2098,0x5acb30]
  classes=[hierarchy(self.exe,t) for t in tables]+[hierarchy(pefile.PE(str(self.root/'Resource'/'Toyz'/f'{n}.toy')),0x10000000+MODULES[n]) for n in('Jingle Ball','Yarn Ball','Beach Ball')]
  for bases in classes:
   self.assertIn('.?AVToySprite@@',bases);self.assertIn('.?AVXDownload@@',bases);self.assertNotIn('.?AVSprite_Seed@@',bases)


 def test_a_toy_without_an_away_strip_faults_when_it_leaves_the_case(self):
  # Report RF-B39B78D8, an original-game crash. Pressing a row adds the new toy to the
  # Case Host (Oberon::MoveAlpoToHost 4cdf00, the cell index), then to the room (4cdec0).
  self.assertEqual(self.read(0x4e1a93,0x2a),bytes.fromhex('8b7424188d85d0cbfffff7d81bc05623c5b910a866005053e850c4feff6aff53b910a86600e803c4feff'))
  # ToySprite::Added 4ebdb0 runs +1f8, AlpoSprite 4a7f70 casts the Host to AlpoSprite
  # and calls its +1ac(1): the Case FixRects 4e26c0, which asks each Case child +2cc.
  self.assertEqual(self.read(0x4ebe01,6),bytes.fromhex('ff90f8010000'))
  self.assertEqual(self.read(0x4a801b,10),bytes.fromhex('6a018bc8ff92ac010000'))
  self.assertEqual(self.read(0x4e2a0d,6),bytes.fromhex('ff93cc020000'))
  # +2cc 4ebbe0 passes +3c60 to GetCommentIndex 435010, which reads [this+148] unguarded.
  self.assertEqual(self.read(0x4ebbf0,16),bytes.fromhex('8b8e603c00006838656400e81094f4ff'))
  self.assertEqual(self.read(0x435010,14),bytes.fromhex('538b5c24085556578bb948010000'))
  # The ToySprite constructor stores 0 at +3c60; ToySprite::InitToyResources 4eb900 loads
  # the "%s%s\%s_Away.spr" strip (640b18) there, Sprite_Crab's 497730 does not.
  self.assertEqual(self.read(0x4eb872,10),bytes.fromhex('c786603c000000000000'))
  self.assertEqual(self.read(0x640b18,17),b'%s%s\%s_Away.spr\0')
  away=struct.pack('<I',0x640b18)
  self.assertIn(b'\x68'+away,self.read(0x4eb900,462));self.assertNotIn(away,self.read(0x497730,338));self.assertNotIn(bytes.fromhex('603c0000'),self.read(0x497730,338))
  word=lambda a:struct.unpack('<I',self.read(a,4))[0]
  self.assertEqual([word(0x5ae078+o) for o in(0x2cc,0x2e0)],[0x4ebbe0,0x497730])
  # Hermit Crab.toy (Sprite_Crab_H1) imports both, and its LoadInfo flags (3) carry bit 2,
  # which Case Host +14 (4e2560) requires to take a toy.
  raw=(self.root/'Resource'/'Toyz/Hermit Crab.toy').read_bytes();self.assertEqual(hashlib.sha256(raw).hexdigest(),'208c85066e37a744b97ef75ae6a62f3f402fe0558e0c2181ebf1e7633e4994e6')
  pe=pefile.PE(data=raw);image=pe.OPTIONAL_HEADER.ImageBase;r=lambda a:struct.unpack('<I',pe.get_data(a,4))[0]
  col=r(0x249c-4)-image;self.assertEqual(pe.get_data(r(col+12)-image+8,20),b'.?AVSprite_Crab_H1@@')
  exports={e.ordinal:0x400000+e.address for e in self.exe.DIRECTORY_ENTRY_EXPORT.symbols};imports={i.address:i.ordinal for d in pe.DIRECTORY_ENTRY_IMPORT for i in d.imports}
  def target(slot):
   code=pe.get_data(r(0x249c+slot)-image,6);self.assertEqual(code[:2],b'\xff\x25');return exports[imports[struct.unpack('<I',code[2:])[0]]]
  self.assertEqual([target(0x2cc),target(0x2e0)],[0x4ebbe0,0x497730])
  self.assertNotIn(b'_Away',raw)
  rc=pe.DIRECTORY_ENTRY_RESOURCE;data=None
  for kind in rc.entries:
   if kind.id==10:
    for entry in kind.directory.entries:
     if entry.id==1003:leaf=entry.directory.entries[0].data.struct;data=pe.get_data(leaf.OffsetToData,leaf.Size)
  self.assertEqual(struct.unpack_from('<i',data,0)[0],1);self.assertEqual(struct.unpack_from('<i',data,0x48)[0],3)

if __name__=='__main__':unittest.main()
