"""Untouched legacy Vacuum complete bodies, art, and the unresolved character ABI."""
import hashlib,struct,unittest
from pathlib import Path
import pefile
from capstone import Cs,CS_ARCH_X86,CS_MODE_32
ROOT=Path(__file__).resolve().parents[1]
BODIES=[[4320, 232, 'f6e89622968741b872fc66976f0acdc6fec4b6c87ba0af244221e5ff8869b508'], [4560, 19, 'dc64435ccbf5edf471f925f674dc6dfe3cd63274e511b540a64b7c0b3a65a435'], [4592, 43, '4bb595f58feb2ce867af66854c77a10ea20cbac9f309c37a195d329ebe6ddd13'], [4640, 148, '9786d5753a43e842ecd6c6a41d8e7526e41de5fed241c7f651bb4cc7d312eee9'], [4800, 26, '630f73053c01c001d12594105980e0a6f08da3d9554bfe4b6a96baa24ca88e3f'], [4832, 372, 'caee93ca9e8b984508628cb0f46d9ca297403b129fb634f6cf7878f34f264412'], [5216, 32, '2bec0b28833246d789df7dff7435f0a7c06bb838b1caac1529ee898bbb059973'], [5248, 31, '3cb046ca7271f00e28e4cc6d9adc47ed723cc1fccddb7517f6feb293c922658e'], [5280, 64, '93b9321bf06021d556d86f77958f1f531fc32de3da1c244161a5455a95a61822'], [5344, 711, 'd086e0ba10a1c2bfb2e050ab8ce4a741ef3d1979a67f080b2f70a46418858c39'], [6064, 183, 'c4fb3af3aa1a04481e9e4e1f56d2b41951c80c465bdc646462bf4da0bf047c70'], [6256, 124, '6372bed2e0d007f23e6da7707066b2424c64424d8447045263dcb3d48fbbd0c6'], [6384, 44, '808b705aa262d026a13b49c09caafe957b604239861591058fca9dd716579c01'], [6432, 158, '4a10336118d594ec3f260686f918ce11d0e7de65ff011dd1f8f1856c7a0f2250'], [6736, 27, '3a151855efcd2ce820d12533e61929b13f0054eccd20ec7841d51d393c1c35f8'], [6768, 361, '18f7f9e275ffd33f6db1b190c44c411c2af245ee06552501a7dfe685ef8ad826']]
class LegacyVacuumSource(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  cls.path=ROOT/'assets/source/Resource/Toyz/Vacuum.toy';cls.pe=pefile.PE(str(cls.path));cls.md=Cs(CS_ARCH_X86,CS_MODE_32)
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
  from petz.import_assets import load_project_assets
  from petz.legacy_filmstrip import legacy_filmstrip_sprite
  from petz.ui_assets import decode_ui_sprite
  a=load_project_assets();p=a.pe(a.resource_root/'Toyz/Vacuum.toy')
  expected={'VACUUM_X1':{'DroppedA':10,'GrabbedA':10,'RestingA':1,'Cleaning':20},'VACUUM_X1_AWAY':{'AwayA':5}}
  for name,groups in expected.items():self.assertEqual({k:len(v)for k,v in decode_ui_sprite(legacy_filmstrip_sprite(p.get('FLH',name),p.get('FLM',name))).items()},groups)
 def test_installed_p4_cannot_supply_the_old_character_manager_call(self):
  path=Path('D:/Others/Petz 4/Petz 4.exe')
  if not path.exists():self.skipTest('Original P4 executable unavailable')
  p=pefile.PE(str(path));exports={e.name:e.address for e in p.DIRECTORY_ENTRY_EXPORT.symbols}
  self.assertEqual(exports[b'??0GoalManager@@QAE@XZ'],0x115120)
  # Native P4 SetPetManagers stores constructed GoalManager at Pet+3d54.
  self.assertEqual(p.get_data(0xcd17f,5),bytes.fromhex('e89c7f0400'))
  self.assertEqual(p.get_data(0xcd188,6),bytes.fromhex('8986543d0000'))
  # Current GoalToken at manager+24; its reference is at token+8 = manager+2c.
  self.assertEqual(p.get_data(0x115178,3),bytes.fromhex('8d7524'))
  self.assertEqual(p.get_data(0x11329a,3),bytes.fromhex('8d5008'))
  self.assertEqual(p.get_data(0x1132a8,6),bytes.fromhex('c70218945900'))
  self.assertEqual(self.pe.get_data(0x1409,6),bytes.fromhex('8bb6543d0000'))
  self.assertEqual(self.pe.get_data(0x1411,9),bytes.fromhex('8b562c8d4e2cff5210'))
  # +10 is the next RTTI locator, outside this four-slot reference table.
  self.assertEqual(struct.unpack('<5I',p.get_data(0x199418,20)),(0x4863a0,0x405160,0x48e1b0,0x408530,0x5a5d90))
  section=next(s for s in p.sections if s.VirtualAddress<=0x1a5d90<s.VirtualAddress+s.Misc_VirtualSize)
  self.assertFalse(section.Characteristics&0x20000000,'This is data, not an executable method')
