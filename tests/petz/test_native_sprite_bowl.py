import os,unittest,struct
from pathlib import Path
from hashlib import sha256
import pefile
from server.petz.native_family_room_toy_inventory import INVENTORY

# Sprite_Bowl 4947f0..49505f and the seven bowl modules that reuse it.
MODULES=[('Blue Dog Food Bowl','Sprite_Bowl_D2'),('Gray Dog Food Bowl','Sprite_Bowl_D1'),('Green Cat Food Bowl','Sprite_Bowl_C2'),('Red Cat Food Bowl','Sprite_Bowl_C1'),('Plate of Leftovers','Sprite_Bowl_T1'),('Brown Water Bowl','Sprite_Bowl_W2'),('White Water Bowl','Sprite_Bowl_W1')]
INIT={'Blue Dog Food Bowl':'777636b148fcf1f558557d4c40dc49c659d7b8e0b63c84fd5fe8bb4bae2c1207','Gray Dog Food Bowl':'02a2706d98f0ef6dcd43e2c7f5e6372e9211737c95ede22b4577b79f9019514b','Green Cat Food Bowl':'2e6f13ae6066e284cb47c7b10d3d7f2e687db7d504c6ad33641460bf46c3cfdb','Red Cat Food Bowl':'dc4918c24c42c71ae9de7eb37be12e48a6483269be6cb8ef364c3744d0c49590','Plate of Leftovers':'dc4918c24c42c71ae9de7eb37be12e48a6483269be6cb8ef364c3744d0c49590','Brown Water Bowl':'468a778a282427dc6f02a757ab75b9b36c7674cfca12e0986ec7033fcc18702e','White Water Bowl':'c79c72aa06f2bdfdbefe323d198ad744fc3a2aa7202219e947b78febca28d0ee'}
ROOT=[(0x18c,0x4206c0),(0x190,0x4206d0),(0x74,0x494f60),(0x198,0x494c40),(0x19c,0x494c60),(0x1a4,0x4a7890),(0x1fc,0x494e90),(0x200,0x494f30),(0x250,0x494910),(0x254,0x494db0),(0x258,0x4a2630),(0x25c,0x494960),(0x274,0x494c80),(0x2ec,0x494920),(0x2f0,0x494ce0),(0x2f4,0x494970),(0x2f8,0x494980),(0x2a4,0x4a8c90),(0x2e0,0x4eb900),(0x34,0x48d490),(0x21c,0x420960),(0x27c,0x420b50)]

@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'requires original binaries')
class SpriteBowlEvidence(unittest.TestCase):
 def test_exe_class_bodies_tables_and_group_names(self):
  exe=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  self.assertEqual(sha256(exe.get_data(0x947f0,0x870)).hexdigest(),'b353cee38169efe82f12ef7eaa0016c41f93057fcc0e8631fde11d1b503cc8eb')
  self.assertEqual(sha256(exe.get_data(0xa2630,0x56)).hexdigest(),'7b97f1b40d8504e9b8accc7c2b6f22edc264ce498ce12d3d4e519dd1c94f43af')
  slot=lambda table,offset:struct.unpack('<I',exe.get_data(table-0x400000+offset,4))[0]
  for offset,target in ROOT:self.assertEqual(slot(0x5ac7a8,offset),target)
  self.assertEqual([slot(0x5ac774,4),slot(0x5ac774,8)],[0x494a50,0x494bb0])
  text=lambda va:exe.get_data(va-0x400000,32).split(b'\0')[0].decode()
  for table,prefix in [(0x645588,'Grabbed'),(0x6455a0,'Dropped'),(0x6455b8,'Resting'),(0x6455d0,'Used')]:
   self.assertEqual([text(slot(table,4*i)) for i in range(6)],[prefix+x for x in 'ABCDEF'])
  self.assertEqual([text(0x64570c),text(0x6453f4)],['FrontA','RestingA'])
  self.assertEqual([text(0x6456f0+8),text(0x6462e8+8)],['.?AVSprite_Bowl@@','.?AVSpriteDrinkable@@'])

 def test_seven_modules_reuse_sprite_bowl_with_three_local_overrides(self):
  root=Path(os.environ['PETZ_GAME_DIR']);exe=pefile.PE(str(root/'Petz 5.exe'));exports={s.ordinal:0x400000+s.address for s in exe.DIRECTORY_ENTRY_EXPORT.symbols}
  for name,prefix in MODULES:
   path=root/'Resource/Toyz'/f'{name}.toy';data=path.read_bytes();pe=pefile.PE(str(path));water='Water' in name
   imports={i.address:i.ordinal for d in pe.DIRECTORY_ENTRY_IMPORT for i in d.imports}
   row=next(r for r in INVENTORY if r['container']==f'Toyz/{name}.toy');self.assertEqual((len(data),sha256(data).hexdigest()),(row['size'],row['sha256']))
   def target(va):
    raw=pe.get_data(va-0x10000000,6)
    return exports[imports[struct.unpack('<I',raw[2:])[0]]] if raw[:2]==b'\xff\x25' else va
   slot=lambda table,offset:target(struct.unpack('<I',pe.get_data(table+offset,4))[0])
   code=pe.get_data(0x1320 if water else 0x1330,0x105)
   self.assertEqual(sha256(code).hexdigest(),'f18f9425b572378e4d6a8dfaf76c132d92499fdac3720059053d197ff874e675' if water else '0f0c80cde4debc890438659a0eaab9e6dfc16f06ace8e7fa2d7089f19f1177ba')
   for value in [0x3c94,0x100027b8,0x100027b0,0x3c88,0x100024b4,0x10002480,0x10002470,0x10002460,0x10002454]:self.assertIn(struct.pack('<I',value),code)
   f=next(s.address for s in pe.DIRECTORY_ENTRY_EXPORT.symbols if s.name==b'GetFilmstrip');table=struct.unpack_from('<I',pe.get_data(f,33),18)[0]-0x10000000
   self.assertEqual([pe.get_data(x-0x10000000,40).split(b'\0')[0].decode() for x in struct.unpack('<5I',pe.get_data(table,20))],[prefix]+['XDownload']*4)
   for offset,expected in ROOT:self.assertEqual(slot(0x24b4,offset),expected,hex(offset))
   self.assertEqual([slot(0x2480,4),slot(0x2480,8)],[0x494a50,0x494bb0])
   self.assertEqual([slot(0x24b4,0),slot(0x24b4,0x2a8),slot(0x24b4,0x2e4)],[0x10001460,0x10001240,0x10001110] if water else [0x10001470,0x10001260,0x10001110])
   self.assertEqual(sha256(pe.get_data(0x1110,(0x123c if water else 0x1254)-0x1110)).hexdigest(),INIT[name])
   self.assertEqual(sha256(pe.get_data(0x1240,0xa5) if water else pe.get_data(0x1260,0x92)).hexdigest(),'d65e1ead5f3858f2608a5f5ce0610d67f303a529ca18695ff31fec9610c30ba8' if water else '863322abf338243fb9f0ee1f65796ff9b0a20878dfe7c6b6d62150e93fea3dab')
   self.assertEqual(sha256(pe.get_data(0x1460 if water else 0x1470,0x29)).hexdigest(),'9eacfc8c3b8e99d4ed2eb2b9e61d2f6d74e678ac4a4758970167a62465bd1a35')
   self.assertEqual(struct.unpack('<d',pe.get_data(0x2448,8))[0],10.0)

if __name__=='__main__':unittest.main()
