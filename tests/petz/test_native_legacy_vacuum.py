"""Untouched legacy Vacuum complete bodies, art, routed slots and its mouse branch."""
import hashlib,os,struct,unittest
from pathlib import Path
import pefile
from capstone import Cs,CS_ARCH_X86,CS_MODE_32
from tools.petz.assets.source import game_file
PETZ4_EXE=os.path.join(os.environ.get('PETZ4_GAME_DIR',''),'Petz 4.exe');PETZ5_EXE=os.path.join(os.environ.get('PETZ_GAME_DIR',''),'Petz 5.exe')
BODIES=[[4320, 232, 'f6e89622968741b872fc66976f0acdc6fec4b6c87ba0af244221e5ff8869b508'], [4560, 19, 'dc64435ccbf5edf471f925f674dc6dfe3cd63274e511b540a64b7c0b3a65a435'], [4592, 43, '4bb595f58feb2ce867af66854c77a10ea20cbac9f309c37a195d329ebe6ddd13'], [4640, 148, '9786d5753a43e842ecd6c6a41d8e7526e41de5fed241c7f651bb4cc7d312eee9'], [4800, 26, '630f73053c01c001d12594105980e0a6f08da3d9554bfe4b6a96baa24ca88e3f'], [4832, 372, 'caee93ca9e8b984508628cb0f46d9ca297403b129fb634f6cf7878f34f264412'], [5216, 32, '2bec0b28833246d789df7dff7435f0a7c06bb838b1caac1529ee898bbb059973'], [5248, 31, '3cb046ca7271f00e28e4cc6d9adc47ed723cc1fccddb7517f6feb293c922658e'], [5280, 64, '93b9321bf06021d556d86f77958f1f531fc32de3da1c244161a5455a95a61822'], [5344, 711, 'd086e0ba10a1c2bfb2e050ab8ce4a741ef3d1979a67f080b2f70a46418858c39'], [6064, 183, 'c4fb3af3aa1a04481e9e4e1f56d2b41951c80c465bdc646462bf4da0bf047c70'], [6256, 124, '6372bed2e0d007f23e6da7707066b2424c64424d8447045263dcb3d48fbbd0c6'], [6384, 44, '808b705aa262d026a13b49c09caafe957b604239861591058fca9dd716579c01'], [6432, 158, '4a10336118d594ec3f260686f918ce11d0e7de65ff011dd1f8f1856c7a0f2250'], [6736, 27, '3a151855efcd2ce820d12533e61929b13f0054eccd20ec7841d51d393c1c35f8'], [6768, 361, '18f7f9e275ffd33f6db1b190c44c411c2af245ee06552501a7dfe685ef8ad826']]
class LegacyVacuumSource(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  cls.path=game_file('Resource/Toyz/Vacuum.toy');cls.pe=pefile.PE(data=cls.path.read_bytes());cls.md=Cs(CS_ARCH_X86,CS_MODE_32)
 def test_original_hash_and_full_bodies(self):
  self.assertEqual(hashlib.sha256(self.path.read_bytes()).hexdigest(),'fb20c86c07901e1b927cf3512465e19516c98f6e2e2e0cebf2f50873921ad91e')
  for r,n,h in BODIES:
   with self.subTest(rva=hex(r)):
    code=self.pe.get_data(r,n);self.assertEqual(hashlib.sha256(code).hexdigest(),h);last=list(self.md.disasm(code,0x10000000+r))[-1];self.assertEqual(last.mnemonic,'ret');self.assertEqual(last.address+last.size,0x10000000+r+n)
 def test_original_tables_layout_and_compatibility_member_differences(self):
  p=self.pe
  for slot,target in [(0,0x11f0),(0x19c,0x1460),(0x1a0,0x1480),(0x1b0,0x14a0),(0x200,0x12c0),(0x208,0x11d0),(0x2ac,0x1870),(0x2e8,0x17b0)]:self.assertEqual(p.get_dword_at_rva(0x3450+slot),0x10000000+target)
  self.assertEqual(p.get_dword_at_rva(0x341c+4),0x100014e0);self.assertEqual(p.get_dword_at_rva(0x341c+8),0x100012e0)
  self.assertEqual(p.get_data(0x193e,5),bytes.fromhex('68943c0000'))
  asm={i.address:(i.mnemonic,i.op_str)for i in self.md.disasm(p.get_data(0x10e0,0xe8),0x100010e0)}
  self.assertTrue(any('0x3c88' in args for _,args in asm.values()))
  self.assertEqual(p.get_string_at_rva(0x44e0),b'Cleaning');self.assertEqual(p.get_string_at_rva(0x44ec),b'GrabbedA')
 def test_native_exception_vectors_and_capture_frames(self):
  p=self.pe
  for info,count,unwind,handlers in [(0x3990,1,0x39b0,[(-1,0x2340)]),(0x39b8,1,0x39d8,[(-1,0x2370)]),(0x39e0,2,0x3a00,[(-1,0x2390),(0,0x2398)]),(0x3a10,2,0x3a30,[(-1,0x23b0),(0,0x23bb)]),(0x3a40,1,0x3a60,[(-1,0x23e0)])]:
   self.assertEqual(struct.unpack('<8I',p.get_data(info,32)),(0x19930520,count,0x10000000+unwind,0,0,0,0,0))
   for i,(state,target) in enumerate(handlers):self.assertEqual(struct.unpack('<iI',p.get_data(unwind+i*8,8)),(state,0x10000000+target))
  self.assertEqual(p.get_data(0x12f5,3),bytes.fromhex('83ec2c'));self.assertEqual(p.get_data(0x14f5,6),bytes.fromhex('81eca0000000'))
  self.assertEqual(p.get_data(0x1a63,6),bytes.fromhex('c70600000000'))
 def test_actual_original_main_and_away_animation_groups(self):
  from server.petz.import_assets import load_project_assets
  from server.petz.legacy_filmstrip import legacy_filmstrip_sprite
  from server.petz.ui_assets import decode_ui_sprite
  a=load_project_assets();p=a.pe(a.resource_root/'Toyz/Vacuum.toy')
  expected={'VACUUM_X1':{'DroppedA':10,'GrabbedA':10,'RestingA':1,'Cleaning':20},'VACUUM_X1_AWAY':{'AwayA':5}}
  for name,groups in expected.items():self.assertEqual({k:len(v)for k,v in decode_ui_sprite(legacy_filmstrip_sprite(p.get('FLH',name),p.get('FLM',name))).items()},groups)
 def test_overlapped_candidates_are_mice_and_the_branch_ends_with_brain_one_set_val(self):
  # 13a8 tests each scene actor's +1c; the module's own +1c thunk imports GetIsMice@XSprite (ordinal 4563).
  p=self.pe;imports={i.address:i for d in p.DIRECTORY_ENTRY_IMPORT for i in d.imports};thunk=p.get_dword_at_rva(0x3450+0x1c)-0x10000000;code=p.get_data(thunk,6)
  self.assertEqual(code[:2],b'\xff\x25');self.assertEqual(imports[struct.unpack('<I',code[2:])[0]].ordinal,4563);self.assertEqual(p.get_data(0x13a8,5),bytes.fromhex('8b11ff521c'))
  # 13e4..1419: +3d08 slot8, then +3a4(-1,666), then mov esi,[esi+3d54]; ecx=esi+2c; slot+10(100).
  self.assertEqual(p.get_data(0x13e4,0x36),bytes.fromhex('8b96083d00008d8e083d0000ff520883f80174228b06689a0200006aff8bceff90a40300008bb6543d00006a648b562c8d4e2cff5210'))
 def test_mouse_3d54_is_the_xbrain_biorhythm_vector_and_slot10_is_set_val(self):
  # Earlier premise (Pet+3d54 GoalManager) is for pets; GetIsMice admits only MouseSprite.
  for path,mouse,bio,state,brains,detach in [(PETZ4_EXE,0x19aefc,'8d81543d0000c3',0x19ae94,0x18d114,0x3a4),(PETZ5_EXE,0x1b7124,'8d814c3d0000c3',0x1b70bc,0x1a95bc,0x3a0)]:
   if not Path(path).exists():self.skipTest('Original Petz 4/5 executable unavailable')
   with self.subTest(path=path):
    e=pefile.PE(path);x={s.name:s.address+0x400000 for s in e.DIRECTORY_ENTRY_EXPORT.symbols if s.name};o={s.name:s.ordinal for s in e.DIRECTORY_ENTRY_EXPORT.symbols if s.name}
    self.assertEqual((o[b'?GetIsMice@MouseSprite@@UBE_NXZ'],o[b'?GetIsMice@XSprite@@UBE_NXZ']),(4562,4563));self.assertEqual([n for n in x if n.startswith(b'?GetIsMice@')],[b'?GetIsMice@MouseSprite@@UBE_NXZ',b'?GetIsMice@XSprite@@UBE_NXZ'])
    self.assertEqual(e.get_dword_at_rva(mouse+0x1c),x[b'?GetIsMice@MouseSprite@@UBE_NXZ']);self.assertEqual(e.get_dword_at_rva(mouse+detach),x[b'?DetachSprites@CharacterSprite@@UAEXHH@Z'])
    self.assertEqual(e.get_dword_at_rva(state+8),x[b'?GetCurState@StateMachine@@UAEHXZ']);self.assertEqual(e.get_data(x[b'?GetCurState@StateMachine@@UAEHXZ']-0x400000,4),bytes.fromhex('8b4104c3'))
    self.assertEqual(e.get_data(x[b'?GetBiorhythms@MouseSprite@@UAEAAV?$pfvector@VXBrain@@PBD@@XZ']-0x400000,7),bytes.fromhex(bio))
    self.assertEqual(e.get_dword_at_rva(brains+0x10),x[b'?SetVal@XBrain@@UAEXH@Z']);self.assertEqual(x[b'??_7XBrain@@6B@'],brains+0x400000)
  # Installed P4 MouseSprite ctor: StateMachine +3d08, four 2c-byte XBrains (b0 bytes) at +3d54, root 59aefc.
  e=pefile.PE(PETZ4_EXE)
  self.assertEqual(e.get_data(0xc6dbb,6),bytes.fromhex('8d8e083d0000'));self.assertEqual(e.get_data(0xc6dce,11),bytes.fromhex('8dbe543d000068b0000000'));self.assertEqual(e.get_data(0xc6e85,6),bytes.fromhex('c706fcae5900'))
  x={s.name:s.address+0x400000 for s in e.DIRECTORY_ENTRY_EXPORT.symbols if s.name};self.assertEqual(e.get_data(0xc873a,8),bytes.fromhex('e801a8f8ff83c62c'));self.assertEqual(0x4c873f+struct.unpack('<i',e.get_data(0xc873b,4))[0],x[b'??0XBrain@@QAE@XZ'])
 def test_every_inherited_slot_is_the_same_named_p5_toysprite_body(self):
  # Factory/scene/input/drawing routes treat non-module slots as plain P5 ToySprite.
  paths=[Path(PETZ4_EXE),Path(PETZ5_EXE)]
  if not all(p.exists() for p in paths):self.skipTest('Original Petz 4/5 executables required')
  p4,p5=(pefile.PE(str(p)) for p in paths);o4={s.ordinal:s.name for s in p4.DIRECTORY_ENTRY_EXPORT.symbols};n5={s.name:s.address+0x400000 for s in p5.DIRECTORY_ENTRY_EXPORT.symbols if s.name}
  imports={i.address:o4[i.ordinal] for d in self.pe.DIRECTORY_ENTRY_IMPORT for i in d.imports if i.ordinal}
  for table,size,toy,owned,removed in [(0x3450,0x2f0,0x1ab954,{0:0x11f0,0x19c:0x1460,0x1a0:0x1480,0x1b0:0x14a0,0x200:0x12c0,0x208:0x11d0,0x2ac:0x1870,0x2e8:0x17b0},0x194),(0x341c,0x30,0x1ab920,{4:0x14e0,8:0x12e0},None)]:
   for slot in range(0,size,4):
    with self.subTest(table=hex(table),slot=hex(slot)):
     target=self.pe.get_dword_at_rva(table+slot)-0x10000000
     if slot in owned:self.assertEqual(target,owned[slot]);continue
     code=self.pe.get_data(target,6);self.assertEqual(code[:2],b'\xff\x25');name=imports[struct.unpack('<I',code[2:])[0]]
     if slot==removed:self.assertEqual(name,b'?GetWordConceptIndex@AlpoSprite@@UBE?BW4WordConceptIndex@@XZ');self.assertNotIn(name,n5);continue
     p5slot=slot if removed is None or slot<removed else slot-4;self.assertEqual(p5.get_dword_at_rva(toy+p5slot),n5[name],name)
  # Area exit P5 +1b0 is P4 +1b4 AlpoSprite::FixSound, a bare RET in both engines.
  self.assertEqual(p4.get_data(0x8530,1),b'\xc3');self.assertEqual(p5.get_data(0x98f0,1),b'\xc3');self.assertEqual(n5[b'?FixSound@AlpoSprite@@UAEXXZ'],0x4098f0)
  # XSoundStopAll reaches the mixer only through a non-null XSound +28 (P4 488250, P5 48c920).
  for pe,rva,mixer in [(p4,0x88250,0x4306a0),(p5,0x8c920,0x431690)]:self.assertEqual(pe.get_data(rva,8),bytes.fromhex('8b492885c97405e9'));self.assertEqual(rva+0x400000+12+struct.unpack('<i',pe.get_data(rva+8,4))[0],mixer)
 def test_module_call_sites_name_their_inherited_bases(self):
  p=self.pe
  # Added 12c0, dropped 1480, update 12e0, always 14e0, grabbed 1460 (P4 IAT words).
  for rva,iat in [(0x12c8,0x10003354),(0x12d0,0x10003350),(0x1483,0x10003350),(0x1495,0x10003374),(0x12fe,0x1000336c),(0x14fe,0x10003384),(0x1468,0x10003370)]:self.assertEqual(p.get_data(rva,6),b'\xff\x15'+iat.to_bytes(4,'little'))
  # Hold 11d0 returns (300,300); GetSprite: selector0 constructs, 1..4 XDownload table3754, >4 null.
  self.assertEqual(p.get_data(0x11d4,5),bytes.fromhex('b92c010000'));self.assertEqual(struct.unpack('<5I',p.get_data(0x19c0,20)),(0x1000193e,0x10001963,0x10001963,0x10001963,0x10001984));self.assertEqual(p.get_data(0x197c,6),bytes.fromhex('c70654370010'))
