"""Original Mr Bonez (MG_MrBonez, type 3, the Haunted Mansion's Simon game) bodies, tables and rules."""
import hashlib,os,struct,unittest
from pathlib import Path
import pefile
from capstone import Cs,CS_ARCH_X86,CS_MODE_32
ROOT=Path(__file__).resolve().parents[2]
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR for original evidence')
class MrBonezEvidence(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  raw=(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe').read_bytes()
  assert hashlib.sha256(raw).hexdigest()=='908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab'
  cls.pe=pefile.PE(data=raw);cls.md=Cs(CS_ARCH_X86,CS_MODE_32)
 def data(self,a,n):return self.pe.get_data(a-0x400000,n)
 def asm(self,a,n):return [f'{i.mnemonic} {i.op_str}'for i in self.md.disasm(self.data(a,n),a)]
 def dwords(self,a,n):return struct.unpack(f'<{n}I',self.data(a,n*4))
 def text(self,a):return self.data(a,64).split(b'\0')[0].decode('ascii')
 def test_complete_bodies(self):
  # Game (with its jump tables), Sprite_MrBonez, Sprite_SimonTile, Sprite_MusicNote, the
  # folded stop, the DWORD vector helpers, the predicate constructors and inherited bodies.
  for address,size,digest in [
   (0x58d820,362,'4609f6a980059d41f55b0b64ea06e8e8da27b0cbee70b40a7ec19ccb52d774f8'),
   (0x58d990,41,'0abaaf571244355478a8f35c1b703994edfeffb89d5e05d183fc9d32b4a3665a'),
   (0x58d9c0,280,'ce7642bd0781031dbbd7193356c7565ae546fc23fdf03e42906c5185764b86d1'),
   (0x58dae0,352,'69aa8b118b5d3f0fe6cdbbe9755cef946c19c7ed5b3f5b018daa8030f81885e6'),
   (0x58dc40,192,'ff0525c12c0c68efedc1b2e239e9d382386579856d60b38f5cfe107facbd115d'),
   (0x58dd00,37,'534ced05e4c09766c31c886764d5a34ac09fafd0b4d62c86d8ecae670c4fb91b'),
   (0x58dd30,136,'817443167e8508bb8b4714ae9d2f57c70969eb0d356ebbf379685353300568b1'),
   (0x58ddc0,305,'82f07ac2b4b7f5ce0199cf530dbc7f91369485912a1327c06620828afc2a2fc2'),
   (0x58df00,256,'8fa0d54f504b5dfd2ef05f6b98f695658139b996e762c7d9bfad952f16cfac1b'),
   (0x58e000,904,'d73a59cf2ec21917fc83a20e9a2a587394e5d9cdea6bdcfc97cc2f102da288fa'),
   (0x58e390,220,'99cac2feceb5bac3f7437d298cd23a854e2ced0b6fef9bc698e93c98143a19a1'),
   (0x58e470,64,'117771ef5d34966cc1a63e0578cb742db24d749a04c569f08da3044aa82ad156'),
   (0x58e4b0,321,'75fa4be77e834a592657a26a7595aa64fc94b4ce67393b8c7fc3e5a0d119378e'),
   (0x58e600,326,'cbe8772634a688ba4bfeb023a6e35118a9929f905f509b43a536ecded57a5980'),
   (0x58e750,89,'6e41eb93e71ddd756af513baf7eb0ac58797c50bc7b362795ca5fee535f09e06'),
   (0x58e7b0,132,'7bbf95c700065d0197751953b5e7f054349cdf138d958ca80e7b6a866f9b82d2'),
   (0x589340,195,'5c2c0396f4243474ee7dd8a90180412ca10096b81257a46e7fc56bb19fa558f3'),
   (0x589410,41,'fe81d867db6453b919c48b964251a8dcc61a41b5e30decd80b89b98adda43020'),
   (0x589440,51,'62050907070af04ff15d779d3e071af4ad98f0d5577c31cc5f0e73e9bb9df00b'),
   (0x589480,308,'6ab7ba3705ee4228732cebd48d4ff5ad69c678406d5f474d75749cce48a4bfe8'),
   (0x5895c0,83,'10542a23750ed0bb6f1ed0b93eaaa355863907c36de439087b59f3a71f5c88af'),
   (0x589620,83,'c9a8b47024817e92dce87affe25f8f13b3b77fb138ceee2bc32e735fa9aec6f3'),
   (0x589780,242,'ed351c04f6176541f629b6b218f94e7ac08a0cf2a2348a8c56986fb4813be8fc'),
   (0x589880,41,'9cec74da1292cc11d1c91d7c70e7761963cd17b4ac50fe9e97795b0fc0b762d0'),
   (0x5898b0,51,'a8886998ace877aca20c7c79dff16ec6ce1d9aac70396f75ca3aa8f6729d8574'),
   (0x5898f0,668,'2c37087eb896d70df9a06cfad08ae085fb208ae38fb6b15befbb969ebbd3fecc'),
   (0x584b20,30,'cc5df3dc94af149b937b5c973c114c1cb969d7741efec3f231702131d72730f6'),
   (0x588590,5,'379ba0e9cc2f526c9e1bde015d1038e51b5f8de77ae2c273446ba22c5b905ac1'),
   (0x5885a0,5,'264612847382881bd951a07d54c7687284c6d02d6192a824be0696ac5b8738fd'),
   (0x5891e0,86,'c868f874f20659e3e4042924a7c3ea85b245fb20d7146e5a298d3c132c3c1e07'),
   (0x588d10,38,'18b6331685e430a37a0fe59e9f83f634c1e5eae27bdb6dcd49647446d4e9af24'),
   (0x4e9250,219,'b34a8084c7fc66eee6a2835ce50417156b3e6e89fc99504328020a379b6359cc'),
   (0x4e9330,41,'8108e20d55e242effcc63e73d4b41c88f9a4e732d4047401a8c935b2fecdee17'),
   (0x4e9360,51,'1f9c8fb338de95036173afeed86a4f7fc5e2c77ccd924da75684fecdc3df297c'),
   (0x4e93a0,231,'74be27ecb54df485bf3cb9fc00b6f7804c93256634a51200dfb6c31c5702df4c'),
   (0x4e9490,292,'1cfe05eb7953724cfaa7f31aec374b31d1afed5d037c6f654a51cd658db5d367'),
   (0x4e95c0,232,'3d4801005b2af5ce088bfedb6b75c32357ed1aff29d20f46ca7b0e38412e9382'),
   (0x5910d0,45,'d2269e59ed7c987e0ab5b6d847d2ac911a045afebfb2b3d11b1024ae5d3bb2b9'),
   (0x593570,42,'05423f32a2eb4ab3cd335e0c0a84233500d6819f55720d87a23b08c22bbae070'),
   (0x48fae0,159,'c44acf12fc1d299945d3a7cd7bfe13d1d2001a3fa4ae1524e30590575474a130'),
   (0x49f220,40,'e05fe99679e52adbed26a486997a389c82cff1ee10e45e5147f66cd78bd8cf72'),
   (0x48ad00,30,'091ed9c8065fd0edceed3f65b440a4b468dfbc90429259642f4c276ffe9f07f2'),
   (0x406510,28,'4ab70c4a36d09cb336842ba1e0dc224e48f6f30fbaf665abb7294f580f883569'),
   (0x519180,3,'1d10894625976bca9d8906f3ecf1e766b94e9219ec3bf1c30e02feea5e18e45a'),
   (0x40d1b0,24,'6d8b90526ff4967ec290044a6f3045543814a14a76922aa54f997305919f1db5'),
   (0x410400,15,'d121555b87159e39f2e3967c22f5e8504cefc669167ef0d99c923421a1541e8b'),
   (0x439490,236,'61ea29007ca3669d4a74346001ff0f5907d6a37aada9b896964208f065632dfc'),
   (0x4098f0,1,'ae3f4619b0413d70d3004b9131c3752153074e45725be13b9a148978895e359e'),
   (0x405ce0,1,'ae3f4619b0413d70d3004b9131c3752153074e45725be13b9a148978895e359e'),
   (0x584210,5,'0f0d08009759d20417f735a3838cc26c59c4dcc4b8edf12c9e0275abeb03b6e3'),
  ]:
   self.assertEqual(hashlib.sha256(self.data(address,size)).hexdigest(),digest,hex(address))
 def test_factory_and_class_slots(self):
  start=self.asm(0x593400,328)
  self.assertIn('push 0x42ec',start);self.assertIn('call 0x58d820',start)
  root=0x5c75c0
  slots={0:0x58d990,0x48:0x4207b0,0x74:0x4ac7e0,0x188:0x584210,0x2d8:0x58dd30,0x2dc:0x58ddc0,0x2e0:0x58df00,0x2e4:0x58e000,0x2e8:0x58e390,0x2ec:0x58e470,0x2f0:0x58e4b0,0x2f4:0x58e600,0x2f8:0x4098f0,0x2fc:0x58e750,0x300:0x58dc40,0x2a4:0x593cc0,0x304:0x593b50,0x308:0x593b70,0x30c:0x58dae0,0x318:0x58dd00,0x31c:0x5910d0,0x320:0x405ce0,0x324:0x58e7b0}
  for slot,address in slots.items():self.assertEqual(self.dwords(root+slot,1)[0],address,hex(slot))
  self.assertFalse(0x401000<=self.dwords(root+0x328,1)[0]<0x5a0000) # 202 slots: no +328
  self.assertEqual(self.dwords(0x5c758c,1)[0],0x4a7070);self.assertEqual(self.dwords(0x5c758c+8,1)[0],0x4a7670)
  self.assertEqual(self.dwords(0x5c78f0,2),(0xfffffed0,0x41b0));self.assertEqual(self.dwords(0x5c78e8,2),(0xfffffffc,0xeac))
  children={'bonez':(0x5c3c38,0x5c3c04,{0:0x589410,0x74:0x4ac7e0,0x188:0x584210,0x2d8:0x589480},{0:0x5885a0,8:0x584b20},(0x5c3f1c,0x3b30),(0x5c3f14,0x82c)),
   'tile':(0x5c3fa0,0x5c3f6c,{0:0x589880,0x74:0x5891e0,0x188:0x584210},{0:0x5885a0,8:0x588590},(0x5c4280,0x3b48),(0x5c4278,0x844)),
   'note':(0x5bb738,0x5bb704,{0:0x4e9330,0x74:0x4e95c0,0x188:0x584210},{0:0x5885a0,8:0x588d10},(0x5bba18,0x3b38),(0x5bba10,0x834))}
  for kind,(root,host,rootSlots,hostSlots,vb,hostVb) in children.items():
   for slot,address in rootSlots.items():self.assertEqual(self.dwords(root+slot,1)[0],address,(kind,hex(slot)))
   for slot,address in hostSlots.items():self.assertEqual(self.dwords(host+slot,1)[0],address,(kind,hex(slot)))
   self.assertEqual(self.dwords(vb[0],2),(0xfffffed0,vb[1]));self.assertEqual(self.dwords(hostVb[0],2),(0xfffffffc,hostVb[1]))
  # Tiles and notes end before +2d8: no Init slot of their own.
  for root in(0x5c3fa0,0x5bb738):self.assertFalse(0x401000<=self.dwords(root+0x2d8,1)[0]<0x5a0000)
  # Mr Bonez's Host update: +1f8 first, then AlpoSprite::RunUpdate.
  self.assertEqual(self.asm(0x584b20,30)[4:7],['call dword ptr [eax + 0x1f8]','mov ecx, esi','call 0x4a7670'])
 def test_state_dispatch_and_sound_tables(self):
  # +324: states 0..7 -> +2d8..+2f4, 8 nothing, 9 -> +2fc.
  self.assertEqual(self.dwords(0x58e80c,10),(0x58e7c2,0x58e7ca,0x58e7d2,0x58e7da,0x58e7e2,0x58e7ea,0x58e7f2,0x58e7fa,0x58e80a,0x58e802))
  self.assertEqual(self.asm(0x58e80a,1),['ret '])
  # +300 events 0,2,3,4,5 -> 0x17 HM_jinglestart, 0xa popout, 0x18 HM_jinglewin, 0x28 GenS_awelose, 2 Buzz1; 1 nothing.
  self.assertEqual(self.dwords(0x58dce8,6),(0x58dc57,0x58dce2,0x58dc74,0x58dc91,0x58dcae,0x58dccb))
  sounds=self.asm(0x58dc40,168)
  for row in['push 0x17','push 0xa','push 0x18','push 0x28','push 2','push 0x64']:self.assertIn(row,sounds)
  # State 3 by tile: the sound (58e358) and the music note (58e370).
  self.assertEqual(self.dwords(0x58e358,6),(0x58e1a8,0x58e1ba,0x58e1cc,0x58e1e1,0x58e1f3,0x58e205))
  self.assertEqual([self.asm(a,12)[5] for a in self.dwords(0x58e358,6)],['push 0x19','push 0x1d','push 0x1c','push 0x1e','push 0x1a','push 0x1b'])
  self.assertEqual([self.asm(a,5)[0] for a in self.dwords(0x58e370,6)],['xor eax, eax','mov eax, 2','mov eax, 4','mov eax, 5','mov eax, 1','mov eax, 3'])
  start=self.asm(0x58dd00,37);self.assertIn('mov dword ptr [esi + 0x3c6c], 0',start);self.assertIn('call dword ptr [eax + 0x30c]',start);self.assertIn('call dword ptr [edx + 0x300]',start)
 def test_strings_tiles_and_notes(self):
  for a,s in[(0x655c24,r'\Art\Sprites\MiniGames\MrBonez.spr'),(0x655c48,'MrBonez'),(0x655c10,'MrBonesWakeUpanim'),(0x655c50,'MrBonesFallAsleepanim'),(0x655c68,'MrBonesFrownanim'),(0x655c7c,'MrBonesSmileanim'),(0x655dc8,r'\Art\Sprites\MiniGames\MrBonez_Tiles.spr'),(0x655df4,'SimonSprite'),(0x655e00,'%sTilestill'),(0x64aea8,r'\Art\Sprites\MiniGames\MrBonez_Notes.spr'),(0x64aed4,'SimonMusicNote'),(0x64aee4,'MusNote%sAnim')]:self.assertEqual(self.text(a),s,hex(a))
  # Tile Init 5898f0 (589b74): colour name and hit RECT by tile index.
  tiles=[('Blue',[356,400,454,442]),('Orange',[590,645,766,745]),('Red',[275,645,424,745]),('Purple',[60,500,172,560]),('Green',[563,400,680,442]),('Yellow',[836,500,980,560])]
  for case,(name,rect) in zip(self.dwords(0x589b74,6),tiles):
   body=self.asm(case,60)[:5];self.assertEqual(self.text(int(body[0].split(', ')[1],16)),name)
   self.assertEqual([int(row.split(', ')[1],16) for row in body[1:5]],rect)
  # Note PlayAnim 4e9490 (4e959c) and Draw 4e95c0 (4e9690): colour and point by note index.
  notes=[('Blue',400,425),('Green',615,425),('Orange',675,700),('Yel',900,525),('Red',350,700),('Vio',115,525)]
  for case,(name,x,y) in zip(self.dwords(0x4e959c,6),notes):
   body=self.asm(case,20)[:3];self.assertEqual(self.text(int(body[0].split(', ')[1],16)),name);self.assertEqual((int(body[1].split(', ')[1],16),int(body[2].split(', ')[1],16)),(x,y))
  for case,(name,x,y) in zip(self.dwords(0x4e9690,6),notes):
   body=self.asm(case,12)[:2];self.assertEqual((int(body[0].split(', ')[1],16),int(body[1].split(', ')[1],16)),(x,y))
  # Layers: tiles -50000, Mr Bonez -40000, the note +20000; the note starts visible with index 6.
  self.assertIn('mov dword ptr [esi + 0x3b6c], 0xffff3cb0',self.asm(0x5898f0,668));self.assertIn('mov dword ptr [esi + 0x3b6c], 0xffff63c0',self.asm(0x589480,308));self.assertIn('mov dword ptr [esi + 0x3b6c], 0x4e20',self.asm(0x4e93a0,231))
  note=self.asm(0x4e9250,219);self.assertIn('mov byte ptr [esi + 0x3c60], 1',note);self.assertIn('mov dword ptr [esi + 0x3c64], 6',note)
 def test_sequence_entry_and_outcome_rules(self):
  ctor=self.asm(0x58d820,362);self.assertIn('mov dword ptr [esi + 0x4284], 2',ctor)
  # 58ddc0: round+1 colours (rand>>2)%5 (never Yellow, tile 5), redrawn while equal to the last.
  build=self.asm(0x58ddc0,305);self.assertIn('mov ecx, 5',build);self.assertIn('call edi',build);self.assertIn('je 0x58de10',build);self.assertIn('mov dword ptr [ebx + 0x3c6c], 2',build)
  # 58df00: a tile stays lit until the local clock's wSecond reaches +4284 seconds later.
  show=self.asm(0x58df00,256);self.assertIn('call dword ptr [0x5a7194]',show);self.assertIn('and edx, 0xffff',show);self.assertIn('cmp eax, 0x3c',show);self.assertIn('mov dword ptr [esi + 0x3c6c], 3',show)
  # 58e000: exactly one pet, its +34 centre in a tile RECT; the same colour twice is ignored.
  entry=self.asm(0x58e000,853)
  for row in['cmp dword ptr [esp + 0x14], 1','call dword ptr [edx + 0x34]','add eax, 0x3c68','call 0x48fae0','call 0x4e9490','mov dword ptr [esi + 0x3c6c], 9','mov dword ptr [esi + 0x3c6c], 4','cmp ebx, 6']:self.assertIn(row,entry)
  self.assertNotIn('0x5bc4c',' '.join(entry));self.assertNotIn('0x5bc50',' '.join(entry))
  compare=self.asm(0x58e390,220);self.assertIn('mov dword ptr [esi + 0x3c6c], 5',compare);self.assertIn('mov dword ptr [esi + 0x3c6c], 7',compare)
  self.assertIn('cmp dword ptr [edx + 0x4288], 3',self.asm(0x58e470,64))
  win=self.asm(0x58e4b0,321);self.assertIn('call dword ptr [edx + 0x308]',win);self.assertIn('call 0x589620',win);self.assertIn('mov dword ptr [eax + 0x5bc4c], edx',win);self.assertIn('inc dword ptr [eax + 0x5bc50]',win)
  lose=self.asm(0x58e600,326);self.assertNotIn('call dword ptr [edx + 0x308]',lose);self.assertIn('call 0x5895c0',lose);self.assertIn('inc dword ptr [eax + 0x5bc50]',lose)
  stop=self.asm(0x5910d0,45);self.assertIn('mov ecx, dword ptr [eax + 0x21c]',stop);self.assertIn('call dword ptr [edx + 0x2d8]',stop);self.assertIn('call 0x593570',stop)
 def test_yellow_tile_fix_changes_only_the_draw_modulus(self):
  # Original bug: 58ddc0 draws both the colour and its no-repeat redraw with rand, sar 2, idiv 5,
  # so tile 5 (Yellow) is never shown, though tiles, entry (58e000, both tables bounded by 5),
  # tile Init (5898f0) and the note (4e9490, 4e95c0) all take 0..5.
  for call,divisor in[(0x58ddef,0x58ddf5),(0x58de10,0x58de16)]:
   self.assertEqual(self.asm(call,2),['call edi']);self.assertEqual(self.asm(call+2,3),['sar eax, 2']);self.assertEqual(self.asm(call+5,1),['cdq '])
   self.assertEqual(self.data(divisor,7),bytes.fromhex('b905000000f7f9'))
  for address,bound in[(0x58e198,'cmp ebx, 5'),(0x58e299,'cmp ebx, 5'),(0x589915,'cmp eax, 5'),(0x4e9603,'cmp eax, 5')]:self.assertEqual(self.asm(address,3),[bound],hex(address))
  # The port fixes it: both draws are %6, the same one rand call per draw.
  game=(ROOT/'web/petz/native-mini-game-mr-bonez.js').read_text(encoding='utf-8');case=game[game.index('case 1:'):game.index('case 2:')]
  self.assertEqual(case.count('(random()>>2)%6'),2);self.assertEqual(case.count('random()'),2);self.assertNotIn('%5',case);self.assertIn('58ddc0',case)
 def test_port_names_its_original_bodies(self):
  game=(ROOT/'web/petz/native-mini-game-mr-bonez.js').read_text(encoding='utf-8');kids=(ROOT/'web/petz/native-mini-game-mr-bonez-children.js').read_text(encoding='utf-8')
  for token in['58d820','58d990','58d9c0','58dae0','58dc40','58dd00','58dd30','58ddc0','58df00','58e000','58e390','58e470','58e4b0','58e600','58e750','58e7b0','5910d0','48fae0','439490']:self.assertIn(token,game)
  for token in['589340','589410','589440','589480','5895c0','589620','584b20','589780','589880','5898b0','5898f0','588590','5891e0','4e9250','4e9330','4e9360','4e93a0','4e9490','4e95c0','588d10']:self.assertIn(token,kids)

if __name__=='__main__':unittest.main()
