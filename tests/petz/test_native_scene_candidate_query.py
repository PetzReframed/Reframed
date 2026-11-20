import os,unittest,hashlib,struct
from pathlib import Path
import pefile
from capstone import Cs,CS_ARCH_X86,CS_MODE_32
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR for original evidence')
class NativeSceneCandidateQueryTests(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  raw=(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe').read_bytes();assert hashlib.sha256(raw).hexdigest()=='908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab';cls.pe=pefile.PE(data=raw)
 def read(self,a,n):return self.pe.get_data(a-0x400000,n)
 def test_complete_query_traversal_predicate(self):
  for a,n,h in [(4306608, 359, '419edf4bd2a93a98e2834330f32b38b4b7cd54b048c7859b0098c5bcb099733b'), (4983952, 1340, '17e5d4361550116e63c54e1a2dd20d85026c9f2afd9fa6661722f74430f4d5e8'), (5018448, 80, '012544cc77422ab9d58e7fc85fead5f4595ec9ec10c817c9f37b567e9f9269e8'), (4217152, 12, '39e4b35568e6fb8cdee33b85e69d03584d26655b528887ac347d1e2104675c05')]:self.assertEqual(hashlib.sha256(self.read(a,n)).hexdigest(),h)
 def test_predicate_table_and_live_mode_before_virtual(self):
  self.assertEqual(struct.unpack('<6I',self.read(0x5a76e0,24)),(0x4032e0,0x403300,0x405810,0x4c9350,0x4057e0,0x405940))
  ins={i.address:(i.mnemonic,i.op_str) for i in Cs(CS_ARCH_X86,CS_MODE_32).disasm(self.read(0x4c9350,80),0x4c9350)}
  self.assertEqual(ins[0x4c9367],('cmp','dword ptr [edi + 0xc], 2'));self.assertEqual(ins[0x4c9374],('call','dword ptr [edx + 0x14]'))
 def test_social_call_flags_zero_and_last_child_null_search_direction(self):
  ins={i.address:(i.mnemonic,i.op_str) for i in Cs(CS_ARCH_X86,CS_MODE_32).disasm(self.read(0x576e7b,48),0x576e7b)}
  self.assertEqual(ins[0x576e83],('mov','dword ptr [esp + 0x6c], ebp'));self.assertEqual(ins[0x576ea1],('call','0x41b6b0'))
  self.assertEqual(self.read(0x4c0e18,1),b'\x40')
 def test_hart_weather_predicate_slots(self):
  for table in [0x5bb3d8,0x5bcc40,0x5bcf94,0x5bd990,0x5bd63c]:
   for slot,target in [(0x10,0x4b2670),(0x1c,0x4b2670),(0x68,0x420c90)]:
    self.assertEqual(struct.unpack('<I',self.read(table+slot,4))[0],target)
  self.assertEqual(self.read(0x4b2670,3),bytes.fromhex('32c0c3'))
  self.assertEqual(self.read(0x420c90,7),bytes.fromhex('8a81c8010000c3'))
 def test_kind_predicate_and_all_original_actor_targets(self):
  self.assertEqual(struct.unpack('<I',self.read(0x5a799c+12,4))[0],0x4c9350)
  self.assertEqual(struct.unpack('<I',self.read(0x5a799c+20,4))[0],0x40d360)
  self.assertEqual(self.read(0x40d360,12),bytes.fromhex('8b4c24048b01ff501cc20800')[:12])
  for table in [0x5b7e28,0x5b88c0,0x5b92d8,0x5b5510,0x5b7648,0x5bbe20,0x5b64c8,0x5b9e98,0x5bad18,0x5ba5c8,0x5b0ac0]:
   for slot,target in [(0x68,0x420c90),(0x1c,0x4b2670)]:self.assertEqual(struct.unpack('<I',self.read(table+slot,4))[0],target)
  from tests.petz.test_native_breed_startup_values import NativeBreedStartupValuesTests
  NativeBreedStartupValuesTests.setUpClass(); audit=NativeBreedStartupValuesTests()
  modules=[(pe,row['vtableRva']) for row,pe,_ in audit.modules()]
  root=Path(os.environ['PETZ_GAME_DIR'])/'Resource'
  for path,tables in [('Area/Adoption Center.env',[0x5e34,0x5638,0x59a8]),('Area/Family Room.env',[0x6a14,0x6d80,0x66a0,0x70c4,0x7544]),('Toyz/Cuckoo Clock.toy',[0x24a0]),('Toyz/Yellow Picture Frame.toy',[0x249c]),('Toyz/White Pillow.toy',[0x24fc]),('Toyz/Blue Pillow.toy',[0x24fc]),('Toyz/Wool Scratching Post.toy',[0x249c]),('Toyz/Blue Dog Brush.toy',[0x249c]),('Toyz/Milk Bottle.toy',[0x24dc]),('Toyz/Bone.toy',[0x24cc]),('Toyz/Rubber Star Ball.toy',[0x249c]),('Toyz/Yarn Ball.toy',[0x34a0])]:
   pe=pefile.PE(str(root/path));modules.extend((pe,table) for table in tables)
  for pe,table in modules:
   imports={x.address:x.ordinal for lib in pe.DIRECTORY_ENTRY_IMPORT for x in lib.imports}
   for slot,target in [(0x68,0x420c90),(0x1c,0x4b2670)]:
    address=struct.unpack('<I',pe.get_data(table+slot,4))[0];thunk=pe.get_data(address-0x10000000,6)
    self.assertEqual(thunk[:2],b'\xff\x25');self.assertEqual(audit.exports[imports[struct.unpack('<I',thunk[2:])[0]]][1],target)
if __name__=='__main__':unittest.main()
