"""Original Snow Globe owner, shake-history, art, and saved-this stack alias."""
import hashlib,os,unittest
from pathlib import Path
import pefile
from capstone import Cs,CS_ARCH_X86,CS_MODE_32
from tools.petz.assets.source import game_file
PETZ4_EXE=os.path.join(os.environ.get('PETZ4_GAME_DIR',''),'Petz 4.exe');PETZ5_EXE=os.path.join(os.environ.get('PETZ_GAME_DIR',''),'Petz 5.exe')
ORIGINALS=os.path.exists(PETZ4_EXE) and os.path.exists(PETZ5_EXE),'Set PETZ4_GAME_DIR and PETZ_GAME_DIR for original evidence'
BODIES=[(0x1fa0,527,'fefdb8b7e8415e0de58e6983b1bfb10453466c5299ace3364a7649922a8bdd1c'),(0x2800,260,'ea720455eae8e09256032b68f7dce45582afa5cd6dec9a60938ff74f2cde2f7e'),(0x2cf0,361,'ae3a70802f2a323ea156e5dea87685357d3f471fddef29fcc44c8193dc8e8bb5'),(6400, 392, '5b45b54019be3a6f1efb75c01abbde741b82ac03cb7d1e97c6c15d93b96fac93'), (7040, 18, 'ace28ebf1150ed0aaa9bb2338b702e59b561983f51477273e0d6cb644c35d902'), (7072, 396, '0f7f63b9547080f7329ecdefa3bd74cc8ca5ad5f26f739d609788b315643002f'), (7472, 19, 'dc64435ccbf5edf471f925f674dc6dfe3cd63274e511b540a64b7c0b3a65a435'), (8624, 741, '8caea9cd676c4fda6def85952a343e49ad27fe8e42d0f010f032d1e7cbae6c9d'), (9968, 257, '07b55b9ce37c2313552f3b8f111419cb53c2c94d9e4dc9ca1879219394601a04')]
class LegacySnowGlobeSource(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  cls.path=game_file('Resource/Toyz/Snow Globe.toy');cls.pe=pefile.PE(data=cls.path.read_bytes());cls.md=Cs(CS_ARCH_X86,CS_MODE_32)
 def test_named_rand2_import_has_identical_inclusive_crt_semantics_in_both_engines(self):
  imported=[i for d in self.pe.DIRECTORY_ENTRY_IMPORT for i in d.imports if i.address==0x10004340]
  self.assertEqual([(i.name,i.ordinal) for i in imported],[(None,6832)])
  for path,rva,iat in [(PETZ4_EXE,0x8c360,0x58b400),(PETZ5_EXE,0x90bc0,0x5a73a8)]:
   if not Path(path).exists():self.skipTest('Original Petz 4/5 executable unavailable')
   p=pefile.PE(path);symbol=next(e for e in p.DIRECTORY_ENTRY_EXPORT.symbols if e.name==b'?rand2@@YAHHH@Z');self.assertEqual(symbol.address,rva)
   if rva==0x8c360:self.assertEqual(symbol.ordinal,6832)
   self.assertEqual(p.get_data(rva,41),bytes.fromhex('568b74240c578b7c240c2bf785f67f058bc75f5ec3ff15')+iat.to_bytes(4,'little')+bytes.fromhex('c1f8029946f7fe8bc203c75f5ec3'))
   self.assertEqual(next(i.name for d in p.DIRECTORY_ENTRY_IMPORT for i in d.imports if i.address==iat),b'rand')
 @unittest.skipUnless(*ORIGINALS)
 def test_named_legacy_grabbed_geometry_slots_map_to_existing_p5_bodies(self):
  old=pefile.PE(PETZ4_EXE);new=pefile.PE(PETZ5_EXE);imports={i.address:i for d in self.pe.DIRECTORY_ENTRY_IMPORT for i in d.imports};exports={e.ordinal:e for e in old.DIRECTORY_ENTRY_EXPORT.symbols};current={e.name:e for e in new.DIRECTORY_ENTRY_EXPORT.symbols}
  for slot,thunk,iat,name,target in [(0x70,0x3560,0x100042c8,b'?DrawStacked@XSprite@@UAEXPAVXDrawPort@@W4EStackDraw@@@Z',0x48d230),(0x74,0x355a,0x100042c4,b'?Draw@AlpoSprite@@UAEXPAU?$XTRect@HJ@@0PAVXDrawPort@@W4EStackDraw@@@Z',0x4ac7e0),(0x34,0x35ba,0x10004304,b'?GetDrawPoint@XSprite@@UBE?AU?$XTPoint@H@@XZ',0x48d490),(0x38,0x35b4,0x10004300,b'?SetDrawPoint@AlpoSprite@@UAE?AU?$XTPoint@H@@U2@@Z',0x4a80a0),(0x40,0x35a8,0x100042f8,b'?SetHoldPoint@AlpoSprite@@UAE?AU?$XTPoint@H@@U2@@Z',0x4a82b0),(0x1a4,0x3398,0x10004198,b'?RunUpdateGrabbed@AlpoSprite@@UAEXXZ',0x4a7780)]:
   self.assertEqual(self.pe.get_dword_at_rva(0x4874+slot),0x10000000+thunk);self.assertEqual(self.pe.get_data(thunk,6),b'\xff\x25'+iat.to_bytes(4,'little'));self.assertEqual(exports[imports[iat].ordinal].name,name);self.assertEqual(current[name].address+0x400000,target)
 def test_original_complete_constructor_shake_and_properties(self):
  self.assertEqual(hashlib.sha256(self.path.read_bytes()).hexdigest(),'a1237fc2ce9ff472d21d91585208c2011d2a4ae966a547ac5b0dc0f645de6284')
  for r,n,h in BODIES:
   with self.subTest(rva=hex(r)):
    code=self.pe.get_data(r,n);self.assertEqual(hashlib.sha256(code).hexdigest(),h);last=list(self.md.disasm(code,0x10000000+r))[-1];self.assertEqual(last.mnemonic,'ret');self.assertEqual(last.address+last.size,0x10000000+r+n)
 def test_original_owners_and_virtuals(self):
  p=self.pe
  self.assertEqual(p.get_data(0x297e,5),bytes.fromhex('68043d0000'))
  self.assertEqual(p.get_data(0x1e3c,5),bytes.fromhex('689c3c0000'))
  for root,rows in [(0x4874,[(0,0x1d50),(0x19c,0x2550),(0x1a0,0x24a0),(0x1b0,0x1ec0),(0x1b4,0x1f60),(0x200,0x1f10),(0x204,0x25e0),(0x208,0x1d30),(0x2ac,0x2800),(0x2e8,0x26f0),(0x2f0,0x21b0),(0x2f4,0x1ba0),(0x2f8,0x1b80)]),(0x44f0,[(0,0x1210),(0x1b4,0x14c0)])]:
   for slot,body in rows:self.assertEqual(p.get_dword_at_rva(root+slot),0x10000000+body)
  for host,always,update in [(0x4840,0x1fa0,0x1ed0),(0x44bc,0x14d0,0x12e0)]:self.assertEqual([p.get_dword_at_rva(host+i)for i in[4,8]],[0x10000000+always,0x10000000+update])
 def test_weather_activation_uses_saved_globe_not_candidate_vector(self):
  p=self.pe;asm={i.address:(i.mnemonic,i.op_str)for i in self.md.disasm(p.get_data(0x21b0,0x2e5),0x100021b0)}
  self.assertEqual(asm[0x100021d8],('mov','dword ptr [esp + 0x18], ebx'))
  self.assertEqual(asm[0x10002302],('mov','dword ptr [esp + 0x1c], eax'))
  self.assertEqual(asm[0x10002397],('push','0x1000668c'))
  self.assertEqual(asm[0x1000239c],('call','0x10001f00'));self.assertEqual(p.get_data(0x1f00,1),b'\xc3')
  self.assertEqual(asm[0x100023a1],('mov','eax, dword ptr [esp + 0x1c]'))
  self.assertEqual(asm[0x100023a5],('add','esp, 4'))
  self.assertEqual(asm[0x100023a8],('mov','byte ptr [eax + 0x3cd8], 1'))
  self.assertEqual(asm[0x100023af],('mov','dword ptr [eax + 0x3ce0], ebp'))
  # The cdecl argument remains pushed during the load: -4+1c = saved-this18.
  self.assertEqual(-4+0x1c,0x18);self.assertNotEqual(-4+0x1c,0x1c)
 def test_all_original_group_counts_and_particles_decode(self):
  from server.petz.import_assets import load_project_assets
  from server.petz.legacy_filmstrip import legacy_filmstrip_sprite
  from server.petz.ui_assets import decode_ui_sprite
  a=load_project_assets();p=a.pe(a.resource_root/'Toyz/Snow Globe.toy')
  expected={'SNOW_GLOBE_X1':{'DroppedA':66,'GrabbedA':1,'RestingA':1,'HoldToShake':30,'ShakeCycle':14,'ShakeToHold':22},'SNOW_GLOBE_X1_AWAY':{'AwayA':5}}
  for i,n in enumerate([8,7,7,7,5,6],1):expected['SNOWFLAKE_X'+str(i)]={'Dropping':60,'Melting':n}
  for name,groups in expected.items():self.assertEqual({k:len(v)for k,v in decode_ui_sprite(legacy_filmstrip_sprite(p.get('FLH',name),p.get('FLM',name))).items()},groups)

 def test_weather_tick_abi_and_sound_switch_preserve_original_variants(self):
  p4path=Path(PETZ4_EXE);p5path=Path(PETZ5_EXE)
  if not p4path.exists() or not p5path.exists():self.skipTest('Original Petz4 and Petz5 executables required')
  for path,rva,store,expected in [(p4path,0x746f0,0x7484a,'899d60030000'),(p5path,0x789e0,0x78bcc,'899d68030000')]:
   pe=pefile.PE(str(path));exports={x.name:x.address for x in pe.DIRECTORY_ENTRY_EXPORT.symbols}
   self.assertEqual(exports[b'??0CShlGlobals@@QAE@PAUHINSTANCE__@@@Z'],rva)
   self.assertEqual(pe.get_data(store,6),bytes.fromhex(expected))
  self.assertEqual(self.pe.get_data(0x201e,6),bytes.fromhex('8b8160030000'))
  self.assertEqual([self.pe.get_dword_at_rva(0x2904+4*i) for i in range(8)],[0x1000281b,0x1000281b,0x100028ee,0x100028ee,0x1000281b,0x1000288e,0x100028ee,0x1000285d])
  # P4 Area+3c is GetIsIndoor; P5 moves this semantic query to +cc.
  self.assertEqual(self.pe.get_data(0x2223,3),bytes.fromhex('ff523c'))

 @unittest.skipUnless(*ORIGINALS)
 def test_original_named_area_indoor_and_floor_abi(self):
  root=Path(PETZ4_EXE).parent;p4path=root/'Petz 4.exe'
  if not p4path.exists():self.skipTest('Original Petz4 executable unavailable')
  pe=pefile.PE(str(p4path),fast_load=True);pe.parse_data_directories(directories=[0]);names={x.ordinal:x.name for x in pe.DIRECTORY_ENTRY_EXPORT.symbols}
  for leaf,table,thunk,iat in [('Kitchen.env',0x4d44,0x3d54,0x100044bc),('Family Room.env',0x6070,0x4752,0x10005530)]:
   path=root/'Resource/Area'/leaf
   if not path.exists():self.skipTest('Original Petz4 scene unavailable')
   module=pefile.PE(str(path),fast_load=True);module.parse_data_directories(directories=[1])
   imports={x.address:(x.name or names[x.ordinal])for row in module.DIRECTORY_ENTRY_IMPORT for x in row.imports}
   self.assertEqual(module.get_dword_at_rva(table+0x3c),0x10000000+thunk)
   self.assertEqual(module.get_data(thunk,6),b'\xff\x25'+iat.to_bytes(4,'little'))
   self.assertEqual(imports[iat],b'?GetIsIndoor@Area@@UBE_NXZ')
  p5=pefile.PE(PETZ5_EXE,fast_load=True);p5.parse_data_directories(directories=[0]);exports={x.name:0x400000+x.address for x in p5.DIRECTORY_ENTRY_EXPORT.symbols}
  self.assertEqual(p5.get_dword_at_rva(0x1b590c+0xcc),exports[b'?GetIsIndoor@Area@@UBE_NXZ'])
  self.assertEqual(self.pe.get_data(0x1360,3),bytes.fromhex('ff526c'))
  self.assertEqual(pe.get_dword_at_rva(0x19953c+0x6c),0x4ed210)
  self.assertEqual(p5.get_dword_at_rva(0x1b590c+0xbc),0x4a5b50)

 @unittest.skipUnless(*ORIGINALS)
 def test_complete_click_scene_spawn_and_retirement_bodies(self):
  for r,n,digest in [(7504, 43, 'f930e40f7eef9122e1caa0c2f83c31e09dd38925ddc94020f5000679ec49c262'), (7552, 148, 'fa61a4026453db66008bc19c37699c88c85955004146c714a0c95c7d03f32012'), (7712, 150, 'b3803ce4221ba2958d6fcf965ec7a34c8760741bb08c26d300c0dd6d278fe4ca'), (7888, 41, 'f4dde893decc5fcfb0e7b2e24a26fd642ea727249ffbe9894058fc00e519366c'), (7952, 74, 'ed8556d88ce19728b9e3bfa288f2c4c57dc72284a2eea1f7796f390e9a01591a'), (8032, 49, '824156099d3f4fd96900d2d8677ae2283e4d3eec58180f017dd6b2594767bf87'), (9376, 147, '224976f0927529e390de97c998b364be565c44423f8a2ce658f90c375440a324'), (9552, 142, 'bc0028e3f4a7dafedeaf7a9203460bc1e248cf48aa8dc851469497c63eaeca57'), (9696, 268, '941a64ec9514192c716c0315c0acb8cb04beebfb5e873b271697ea6a13258ced')]:
   with self.subTest(rva=hex(r)):
    code=self.pe.get_data(r,n);self.assertEqual(hashlib.sha256(code).hexdigest(),digest);last=list(self.md.disasm(code,0x10000000+r))[-1];self.assertEqual(last.mnemonic,"ret");self.assertEqual(last.address+last.size,0x10000000+r+n)
  # Added reads the imported global smart owner directly; no temporary ctor.
  self.assertEqual(self.pe.get_data(0x1f20,5),bytes.fromhex('a110440010'))
  self.assertEqual(self.pe.get_data(0x1f31,3),bytes.fromhex('8b680c'))
  p4=pefile.PE(PETZ4_EXE);names={x.ordinal:x.name for x in p4.DIRECTORY_ENTRY_EXPORT.symbols}
  imported={x.address:(x.name or names[x.ordinal])for d in self.pe.DIRECTORY_ENTRY_IMPORT for x in d.imports}
  self.assertEqual(imported[0x10004410],b'?g_Case@@3V?$XTSmartPtr@PAVSprite_Case@@@@A')

 def test_constructor_three_unwind_states_and_displaced_head(self):
  import struct
  p=self.pe;info=struct.unpack('<7I',p.get_data(0x53e0,28));self.assertEqual(info[:3],(0x19930520,3,0x10005400))
  self.assertEqual(struct.unpack('<iIiIiI',p.get_data(0x5400,24)),(-1,0x10003700,0,0,0,0x1000371e))
  self.assertEqual(p.get_data(0x3711,6),bytes.fromhex('81c1f83c0000'))
  self.assertEqual(p.get_data(0x371e,3),bytes.fromhex('8b4df0'))
  self.assertEqual(struct.unpack('<iiii',p.get_data(0x4ec4,16)),(-4,0x8c4,-0x130,0x3bc8))
  self.assertEqual(p.get_data(0x1a5c,6),bytes.fromhex('8b88ac020000'))
