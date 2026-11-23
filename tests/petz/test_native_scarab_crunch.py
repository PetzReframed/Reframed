"""Original Scarab Crunch (MG_ScarabCrunchy, type 4) bodies, tables and rules."""
import hashlib,os,struct,unittest
from pathlib import Path
import pefile
from capstone import Cs,CS_ARCH_X86,CS_MODE_32
ROOT=Path(__file__).resolve().parents[2]
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR for original evidence')
class ScarabCrunchEvidence(unittest.TestCase):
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
  # Game, children, inherited Draw/GetClassID/percentChance and MiniGame::Update/Stop.
  for address,size,digest in [
   (0x592470,245,'aba3db973f167dea14402ac7c29bf84494621b7bb3fad655fcd1ce1a0a4c3d30'),
   (0x592570,41,'9f42d61a0bdd03b25793a3786a33a7547ccff9e7d9936ce44c2b025f11ed709e'),
   (0x5925a0,249,'65671f252d8377722d994cd3d12eab21c2e7ee49ef37ddad3c18f429a27252da'),
   (0x5926a0,565,'4c2bdb82d7b4bfdc737e0aa50e0055d3970cbe8eec126c2c6f51a3d0a5aa2a39'),
   (0x5928e0,243,'ccb54fd6b18c2fabfc89806779f6b4f15a3a8bef660a43cd14a9b4b5fb8c7b55'),
   (0x5929f0,7,'57308c862758eece3b3b5869a968ecd090ee96a089203b536953db222315dffa'),
   (0x592a00,47,'6a89e608dc089bcb0b6beedb4bf4d303efa086290837aaeae2475d3be5648ff7'),
   (0x592a30,11,'8820249b8e6f2f90db330db494ace829457556804ae0934b710aaa2eae9dc787'),
   (0x592a40,75,'1d51a5c0fc24680e0c9ecb91b76a501b4a4a87a5119ac87c458d9ffcaec4a1b7'),
   (0x592a90,58,'a0a4dff7884fd8b0810d29d761185222039e87acd57b60f5ee444bf7bcf9b4f7'),
   (0x592ad0,93,'ee20a0c38cbfa768e16aab1b238fd759db8d2b9758843c637e32966a2ae6f32a'),
   (0x592b30,296,'b053f7b29bc39df0e0ecb9ab884769653d88c159ab259a56da0e0258de0f01ba'),
   (0x592c60,593,'8c52b9bc4c4c8ec8c54fca976fb5a552f1b5e04d97b1fa89c4565e7017029cc4'),
   (0x592ec0,46,'a08e9398dc31090aebc9dea0843fbfa0559d63e1164a9c046bfd79b4d690a0b2'),
   (0x592ef0,104,'41ce5e47b2f74dff6b20c20e359cc966103d08a3d63010379a7edad65f953554'),
   (0x592f60,11,'9e8d42876a7a57b5aaf7be7740636caa427b6d2b36073c788bdc8d2e2c275517'),
   (0x592f70,306,'d9ed4750a86d2a8b61452c15647bccddad2ac234cd8c6a7d649659578c885a95'),
   (0x5930b0,311,'269a21dae29fa204b6a32ee84b97dffa9bc6329fe3efb71b8504988b230fca29'),
   (0x5931f0,89,'f55d93b1454516d4e478e64c4269b9a8272c11d126b38788c296a9f3f5d5a6e4'),
   (0x593250,31,'1c42403fed5fdc01eeff9094a582fc9ca6a6bea05198d828f94e70aa02f30a77'),
   (0x5870c0,212,'4d084494f5a8af1f895b0c526feb2572e37a6451654bd8a8aa618fe5aa0b4a92'),
   (0x5871a0,41,'9cc6f7be20920881fbe30354bd2b1fd079431c5f320b016474616dd9a5f49c84'),
   (0x5871d0,51,'57613d42529b83d7e8c3fd69bedbed329291dee602a8e21e5c0f2652d188e539'),
   (0x587210,231,'0393f334ceae6b77dc7c20d417ed45229e35b0e96ce7d063e66cea678710b72a'),
   (0x587300,110,'546a7d07e8ac26ec0f9b56edd4ce6942de1062b54277528eebe79e620fd29b61'),
   (0x587470,393,'054e530c1f6d222a9e54276c79e6c8c2becf74254a1aff15303827160f06b22e'),
   (0x5875d0,41,'34df4826518defc0ea1f97e8b7614cec30d088e9549940b8e2ab3c8f704e9963'),
   (0x587600,51,'29200f5a0ffeddbccd19e65cfd737c008b784e83cc83fdbf3b0155bd199e9d00'),
   (0x587640,375,'bfc92f67310d44bb5742b0322a8b66e94f42bfe68d029d1aee9eefdf0fa8c1a0'),
   (0x5877c0,170,'c767c60d10df4e218027c69997520bd02c89d5a488cd69ef4502aea4c0587c20'),
   (0x587870,187,'b5c07355c655e699608bbddc2a1c01272a98faafd9c4eed34c77f05305047eba'),
   (0x587940,1483,'28414f44dcee4f63cab6d2312032a52783de9ef07ac594064087112197d698cd'),
   (0x588000,217,'e739f8ac823debcf05d23ad158cfb371f0108b2e555c18b9115ee67e6b06b647'),
   (0x5880e0,13,'1002ae778f3f052cb33538ca6a7661558927a795ef016da743b425f1008bce78'),
   (0x5880f0,41,'ee275d3273e8908161d5619440d983a0a2c994d8c138780b57b1be399c012972'),
   (0x588120,51,'41ce9533a3d753db9ac190eebd6a593aaf213d022bb7ef079ec5bc7a48e12b4f'),
   (0x588160,333,'4582e36c9d98f91e3307fb01d7d1051940fd415989d9300be0c44378f84df282'),
   (0x5882b0,38,'f5f289ed068e178a9fde8ac374b132a6e9209a51bffb4570a284aae095f1c569'),
   (0x5882e0,207,'3f5102e22420658dc9ae1cd3813b27fb73d4ad0a9cc910f9b9347bfa90c8f154'),
   (0x5883b0,34,'aa098e11883e471f558e9fdfd47559df9fa5e6512bbbc14c0b5335df678b28ef'),
   (0x5883e0,41,'1dc0458c31ba0bb19441839ce0076de0d5bc0926aa56c00c5508ad9ade96e604'),
   (0x588410,51,'188baaa711c9381b8df3af4584866e86b2224b37e4d6b5fec270c71643de8b74'),
   (0x588450,305,'47d1c7ade7ecac0bd352932bbe50f7b2e65e1ed22c8817c134e6fb7eb6928242'),
   (0x588590,5,'379ba0e9cc2f526c9e1bde015d1038e51b5f8de77ae2c273446ba22c5b905ac1'),
   (0x5885a0,5,'264612847382881bd951a07d54c7687284c6d02d6192a824be0696ac5b8738fd'),
   (0x5885b0,206,'584c0d9af2191a4b78dac34c593c23192fd0c46d80807c821a6aa6cac4937777'),
   (0x588680,41,'7a82e97de92a061690dd67815730555a85dd3658ca3bdf40859c598f7439b03a'),
   (0x5886b0,179,'2d3d2816ca9b0151f71bad027613bc999e125e000e40f2b9e7dbd54cf233d7ce'),
   (0x588770,229,'23a9b147e630e6a7b85559bcfc63ae2a9b657879d92fc49b0188320a68ab05a2'),
   (0x588860,62,'2d8409eac901233a94ea8c3fc15c7ec5d5cc8a22a6f3d63cf069eee16c49c419'),
   (0x5888a0,131,'4e9aa02f2fd645e78c9a445ac79be3b54c832744073de5ef43326b8cfd8042d3'),
   (0x588930,42,'4d9c12e3aba40a0c5fecbcb7a5de953d0688093803de1f85542e149618aecc97'),
   (0x588ab0,209,'3a23d920efafd9e6277c62b0fa5f66f5da6ee7460d53dd534f50e7703d838ce8'),
   (0x588b90,41,'008076d7d66620cc03aa8007b6608e752d57e6de691373593d315557f6ffb76e'),
   (0x588bc0,51,'bc369c9bf807e8980ec78971b69204a326a680f5cf85127fece66afe03c7695a'),
   (0x588c00,270,'ea6d68222f0c2bdfc9e7d5846b258ff5efd260d8250695cbe830cb025fe986af'),
   (0x588d10,38,'18b6331685e430a37a0fe59e9f83f634c1e5eae27bdb6dcd49647446d4e9af24'),
   (0x588e40,218,'384be9839f34a0da798868c56478be45125bb4f840eed298cd849b243bdb63fe'),
   (0x588f20,13,'2db14e94d944b88240d318d913bc846c08da60db136644f8e4fe2ea12f46c665'),
   (0x588f30,41,'84038abf00b29c25a6740e7f7cf7a9d53d70f4980f92b5c5ec0ea3b08ee5ed03'),
   (0x588f60,51,'260cd19d25fab0fdebe16d2b9c57b244fc313a4f341fcbf7319006f5331cc041'),
   (0x588fa0,354,'f3cb7b328bf929f4852ab9e9d1db51c7ca030352841baa90ae4023deff02fa28'),
   (0x589110,134,'ba4e858f678f2b625e451324850ddc1e88834fe839d830159fec81ff4d4fd802'),
   (0x5891a0,53,'2c5dcf1621c08da463dbffcc2f8ac4dbfb56e20f4818926cdebd7da4bc88ae0f'),
   (0x5891e0,86,'c868f874f20659e3e4042924a7c3ea85b245fb20d7146e5a298d3c132c3c1e07'),
   (0x58cc20,48,'b8f8e1921754474f60ee7aadc535c2de519620a6dcb524e09f966409b4026440'),
   (0x58cb70,13,'2db14e94d944b88240d318d913bc846c08da60db136644f8e4fe2ea12f46c665'),
   (0x58c2b0,7,'b2678ed213e2cd5d817e501bc19b123c364498f7c1553504967b81ead2e77286'),
   (0x584e40,5,'5be0d3b93d5cd2fca023b5e47f8e38d0079409b178511202e714f4bbf8ee7c21'),
   (0x584210,5,'0f0d08009759d20417f735a3838cc26c59c4dcc4b8edf12c9e0275abeb03b6e3'),
   (0x49e3b0,7,'51df9a36c574be6ca49491bb9d276aed76291b592778a7220fae252b0bcec31e'),
   (0x420b90,31,'11283bf46193a66e2586befb6d8e2cb6619007f64abe88160e4837a97864b0fb'),
   (0x593c30,91,'86cf183890eb0683ec8c79d3c8700c85fc02e57db899d537543c81778448930d'),
   (0x593570,42,'05423f32a2eb4ab3cd335e0c0a84233500d6819f55720d87a23b08c22bbae070'),
  ]:
   self.assertEqual(hashlib.sha256(self.data(address,size)).hexdigest(),digest,hex(address))
 def test_factory_type_tables_and_class_slots(self):
  start=self.asm(0x593400,328)
  self.assertIn('push 0x42d4',start);self.assertIn('call 0x592470',start)
  root=0x5c8480
  slots={0:0x592570,0x188:0x584210,0x2d8:0x592ad0,0x2dc:0x592b30,0x2e0:0x592c60,0x2e4:0x592ec0,0x2e8:0x592ef0,0x2ec:0x592f60,0x2f0:0x592f70,0x2f4:0x5930b0,0x2f8:0x593250,0x2fc:0x5931f0,0x300:0x5928e0,0x318:0x592a40,0x31c:0x592a30,0x320:0x405ce0,0x324:0x592a90,0x328:0x5926a0,0x2b8:0x420b90,0x2a4:0x593cc0,0x308:0x593b70,0x30c:0x593850}
  for slot,address in slots.items():self.assertEqual(self.dwords(root+slot,1)[0],address,hex(slot))
  self.assertEqual(self.dwords(0x5c844c+8,1)[0],0x4a7670)
  self.assertEqual(self.dwords(0x5c87b4,2),(0xfffffed0,0x4198));self.assertEqual(self.dwords(0x5c87ac,2),(0xfffffffc,0xe94))
  children={'cobra':(0x5c2498,0x5c2464,{0:0x5871a0,0x74:0x58cc20,0x2d8:0x58cb70,0x2dc:0x58c2b0},{8:0x58bd00}),
   'scarab':(0x5c2800,0x5c27cc,{0:0x5875d0,0x74:0x58cc20,0x2d8:0x587870,0x2dc:0x58c2b0},{8:0x587940}),
   'button':(0x5c2b68,0x5c2b34,{0:0x5880f0,0x74:0x5882b0,0x188:0x584e40,0x2d8:0x588160,0x2dc:0x5880e0},{0:0x5885a0,8:0x58bd00}),
   'background':(0x5c2eb0,0x5c2e7c,{0:0x5883e0,0x74:0x5882b0,0x188:0x584e40,0x2d8:0x588450,0x2dc:0x5883b0},{0:0x5885a0,8:0x588590}),
   'display':(0x5c31f8,0x5c31c4,{0:0x588680,0x74:0x4ac7e0,0x188:0x584e40,0x2d8:0x588770,0x2dc:0x5888a0,0x2e0:0x588930,0x2e4:0x49e3b0},{0:0x5885a0,8:0x588860}),
   'smoke':(0x5c3568,0x5c3534,{0:0x588b90,0x74:0x4ac7e0,0x2d8:0x5880e0},{8:0x588d10}),
   'vase':(0x5c38d0,0x5c389c,{0:0x588f30,0x74:0x5891e0,0x2d8:0x588f20},{8:0x5891a0})}
  for kind,(root,host,rootSlots,hostSlots) in children.items():
   for slot,address in rootSlots.items():self.assertEqual(self.dwords(root+slot,1)[0],address,(kind,hex(slot)))
   for slot,address in hostSlots.items():self.assertEqual(self.dwords(host+slot,1)[0],address,(kind,hex(slot)))
  for vb,pair in {0x5c2780:(0xfffffed0,0x3b38),0x5c2ae8:(0xfffffed0,0x3b48),0x5c2e50:(0xfffffed0,0x3b38),0x5c3198:(0xfffffed0,0x3b38),0x5c34e8:(0xfffffed0,0x3b58),0x5c3850:(0xfffffed0,0x3b38),0x5c3bb4:(0xfffffed0,0x3b38)}.items():self.assertEqual(self.dwords(vb,2),pair,hex(vb))
  self.assertEqual(self.asm(0x5885a0,5),['jmp 0x4a7070']);self.assertEqual(self.asm(0x588590,5),['jmp 0x4a7670'])
 def test_state_dispatch_and_sound_tables(self):
  # MiniGame::Update: states 0..7 -> +2d8..+2f4, 8/9 nothing, 10 -> +2f8; Scarab +324 sends 9 to +2fc.
  self.assertEqual(self.dwords(0x593c8c,11),(0x593c42,0x593c4a,0x593c52,0x593c5a,0x593c62,0x593c6a,0x593c72,0x593c7a,0x593c8a,0x593c8a,0x593c82))
  self.assertIn('cmp dword ptr [esi + 0x3c6c], 9',self.asm(0x592a90,58))
  self.assertEqual(self.dwords(0x5929d4,6),(0x5928fa,0x59291a,0x59293a,0x592973,0x592993,0x5929b3))
  sounds=self.asm(0x5928e0,243)
  for row in['push 0x22','push 0x26','add eax, 0x24','push 0x28','push 0x23','push 2','and eax, 0x80000001']:self.assertIn(row,sounds)
 def test_strings_groups_and_positions(self):
  self.assertEqual([self.text(p) for p in self.dwords(0x655388,5)],['cobraenter','cobraexit','cobrahappy','cobraidle1','cobraidle2'])
  for a,s in[(0x655580,'scarabpop0%dstill'),(0x655aa4,'scarabpop0%danim'),(0x655ab8,r'\art\sprites\minigames\vase%d.spr'),(0x65571c,'RenderdButtn%dstill'),(0x655760,'backgroundstill'),(0x655924,'smokeanim'),(0x6553f8,r'\Art\Sprites\MiniGames\Cobra.spr'),(0x655554,r'\Art\Sprites\MiniGames\Scarab.spr'),(0x6556d4,r'\Art\Sprites\MiniGames\ScarabCrunch_UI_Button.spr'),(0x655770,r'\Art\Sprites\MiniGames\ScarabCrunch_UI_Background.spr'),(0x655930,r'\Art\Sprites\MiniGames\ScarbSmoke.spr'),(0x65541c,'Cobra'),(0x655578,'Scarab'),(0x655708,'ScarabCrunchButton'),(0x6557a8,'ScarabCrunchBackground'),(0x655958,'ScarabSmoke'),(0x655a98,'ArabiaVase')]:self.assertEqual(self.text(a),s,hex(a))
  ctor=self.asm(0x587470,393)
  for x,y in[(0x1f3,0x1bf),(0x278,0x1c2),(0x326,0x1db),(0x389,0x1dd)]:
   self.assertIn(f'mov dword ptr [esi + 0x3c68], {hex(x)}',ctor);self.assertIn(f'mov dword ptr [esi + 0x3c6c], {hex(y)}',ctor)
  # The vase art names its first two pop groups 02 then 01 (589110 maps index 0->2, 1->1).
  play=self.asm(0x589110,134);self.assertIn('cmp eax, 1',play);self.assertIn('mov eax, 2',play)
 def test_catch_miss_and_outcome_rules(self):
  update=self.asm(0x587940,1483)
  for row in['cmp dword ptr [esp + 0x14], 1','call 0x4ba5a0','add ebp, 0x2ac','call 0x592a00','call 0x5929f0','call 0x588ab0','call 0x588c00','and eax, 0x8000000f','and eax, 0x80000007']:self.assertIn(row,update)
  self.assertIn('jmp 0x587ea8',update) # a pet catch skips the cursor and screen tests
  state4=self.asm(0x592ef0,104);self.assertIn('cmp eax, 6',state4);self.assertIn('cmp dword ptr [esi + 0x42bc], 1',state4)
  win=self.asm(0x592f70,306);self.assertIn('call dword ptr [eax + 0x308]',win);self.assertIn('mov dword ptr [eax + 0x5bc64], edx',win);self.assertIn('inc dword ptr [eax + 0x5bc68]',win)
  lose=self.asm(0x5930b0,311);self.assertNotIn('call dword ptr [eax + 0x308]',lose);self.assertIn('inc dword ptr [eax + 0x5bc68]',lose)
  self.assertIn('mov dword ptr [esi + 0x3c6c], 7',self.asm(0x592c60,593))
  # Sprite_Scarab's destructor (587600) never deletes the catch smoke at +3c74.
  self.assertNotIn('0x3c74',' '.join(self.asm(0x587600,51)))
 def test_port_names_its_original_bodies(self):
  game=(ROOT/'web/petz/native-mini-game-scarab-crunch.js').read_text(encoding='utf-8');kids=(ROOT/'web/petz/native-mini-game-scarab-crunch-children.js').read_text(encoding='utf-8')
  for token in['592470','592570','5925a0','5926a0','592a00','5929f0','592a40','592a30','592a90','592ad0','592b30','592c60','592ec0','592ef0','592f60','592f70','5930b0','593250','5931f0','5928e0','593c30']:self.assertIn(token,game)
  for token in['5870c0','587210','587470','587640','588000','588160','5882e0','588450','5885b0','588770','588ab0','588c00','588e40','588fa0','587300','5877c0','587870','587940','5888a0','588930','588860','5883b0','589110','5891a0','5891e0','588d10','58cc20','5882b0']:self.assertIn(token,kids)

if __name__=='__main__':unittest.main()
