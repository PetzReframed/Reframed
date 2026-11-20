import hashlib,os,struct,unittest
from tests.petz import test_native_breed_startup_values as breed_evidence
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR for original evidence')
class NativePetGoalDispatchTests(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  breed_evidence.NativeBreedStartupValuesTests.setUpClass()
  cls.audit=breed_evidence.NativeBreedStartupValuesTests()
 def test_all32_breed_and_exe_virtual_slots(self):
  slots={0x2f4:0x551f90,0x2f8:0x56dd40,0x454:0x551fc0,0x458:0x551fc0,0x740:0x4f5a70,0x6b4:0x4f4920,0x84:0x57f980,0x3b0:0x4b7420,0x410:0x4b8b40}
  for table in [0x5b7e28,0x5b88c0,0x5b92d8]:
   for slot,target in slots.items():self.assertEqual(struct.unpack('<I',self.audit.exe.get_data(table+slot-0x400000,4))[0],target)
  count=0
  for row,pe,_ in self.audit.modules():
   imports={x.address:x.ordinal for lib in pe.DIRECTORY_ENTRY_IMPORT for x in lib.imports}
   for slot,target in slots.items():
    with self.subTest(module=row['name'],slot=hex(slot)):
     address=struct.unpack('<I',pe.get_data(row['vtableRva']+slot,4))[0]
     thunk=pe.get_data(address-0x10000000,6)
     self.assertEqual(thunk[:2],b'\xff\x25')
     ordinal=imports[struct.unpack('<I',thunk[2:])[0]]
     self.assertEqual(self.audit.exports[ordinal][1],target)
   count+=1
  self.assertEqual(count,32)
 def test_exact_recovered_bodies(self):
  for start,end,digest in [
   (0x50c130,0x50c151,'8b403fd340ed8676de6551236d08dbb6903ef9176739493e70e2d207625c9bf1'),
   (0x50c160,0x50c18d,'707a8fdaba00d72bc478c143d6980ae3763ce6c6b298fe84e35a1f8cd47bc241'),
   (0x54d510,0x54d540,'07bc63a3ee6e75ec5bcb70f21c2ac53f1aae9e9c4f7db77d7391134318d89836'),
   (0x54dc30,0x54dc60,'8a89fbdd258de3b4b72a85233dac9ad61b1c172c7c8ed6bf440a64a80bc03407'),
   (0x56a9e0,0x56abad,'980952c7b689a2f9acc63b2128c42eed3bff5e7914c6e0e85ca41e99c5da5d6d'),
   (0x4f4920,0x4f4982,'b1b7d4aa7a2a7937ba4adcfcd2b436688bf6784d62319fecc7e5c4cb4d5c992d'),
  ]:
   self.assertEqual(hashlib.sha256(self.audit.exe.get_data(start-0x400000,end-start)).hexdigest(),digest)
 def test_executor_tables_switch_and_global_accessor(self):
  read=lambda address,size:self.audit.exe.get_data(address-0x400000,size)
  self.assertEqual(struct.unpack('<3I',read(0x5be948,12)),(0x511630,0x54d510,0x5115d0))
  self.assertEqual(struct.unpack('<3I',read(0x5be95c,12)),(0x5116c0,0x54dc30,0x511660))
  self.assertEqual(struct.unpack('<I',read(0x5beffc,4))[0],0x56a9e0)
  self.assertEqual(struct.unpack('<9I',read(0x56abb0,36)),(0x56aa30,0x56ab23,0x56aadd,0x56aadd,0x56ab2f,0x56aadd,0x56aadd,0x56aadd,0x56ab59))
  self.assertEqual(read(0x4eace0,6).hex(),'a1f8ac6600c3')

 def test_complete_idle_goal_body_and_descriptor(self):
  read=lambda address,size:self.audit.exe.get_data(address-0x400000,size)
  self.assertEqual(hashlib.sha256(read(0x540ca0,270)).hexdigest(),'d35a631030c76851922e95654f5597a17061db4ec04e2f7553e5214127d2f407')
  self.assertEqual(struct.unpack('<I',read(0x5be538+4,4))[0],0x540ca0)

 def test_complete_mark_territory_goal_body_and_descriptor(self):
  read=lambda address,size:self.audit.exe.get_data(address-0x400000,size)
  self.assertEqual(hashlib.sha256(read(0x542f90,48)).hexdigest(),'d1b325ca43023fccc16f4a2007f860b670fbadda39ff80642cfc4baf2664eb34')
  self.assertEqual(struct.unpack('<I',read(0x5be628+4,4))[0],0x542f90)

 def test_complete_ss_bring_prop_goal_body_and_descriptor(self):
  read=lambda address,size:self.audit.exe.get_data(address-0x400000,size)
  self.assertEqual(hashlib.sha256(read(0x54d350,365)).hexdigest(),'e286eafd90ba544cc6b0cd7de452805cb79e4d5420c00933954c14ab56f9f33b')
  self.assertEqual(struct.unpack('<I',read(0x5be934+4,4))[0],0x54d350)

 def test_goal_manager_plan_jump_body_and_slot(self):
  read=lambda address,size:self.audit.exe.get_data(address-0x400000,size)
  self.assertEqual(hashlib.sha256(read(0x51cd50,79)).hexdigest(),'608a8a4df26bc0f138fca0aacca80212319ef218b6f3acec020f9c15525d65ae')
  self.assertEqual(struct.unpack('<I',read(0x5bf1ec+0x68,4))[0],0x51cd50)

 def test_complete_greet_user_goal_body_and_descriptor(self):
  read=lambda address,size:self.audit.exe.get_data(address-0x400000,size)
  self.assertEqual(hashlib.sha256(read(0x53f420,0x12c)).hexdigest(),'07e4c58883ae084fed17e176f3ded465d0f952b35f5bc37455ba157115e67bcb')
  self.assertEqual(struct.unpack('<I',read(0x5be4ac+4,4))[0],0x53f420)
  self.assertEqual(read(0x4ba5a0,6),bytes.fromhex('a138a36600c3'))
  self.assertEqual(read(0x53f4c9,4),bytes.fromhex('f7d91bc9'))
  self.assertEqual(read(0x53f4d0,3),bytes.fromhex('80e136'))
  self.assertEqual(read(0x53f4d4,6),bytes.fromhex('81c158020000'))
  for mode,result in [(0,600),(1,398),(0xffffffff,398)]:
   ecx=-int(mode!=0)&0xffffffff
   ecx=(ecx&0xffffff00)|((ecx&255)&0x36)
   self.assertEqual((ecx+0x258)&0xffffffff,result)

 def test_complete_investigate_sprite_execution_and_descriptor(self):
  read=lambda address,size:self.audit.exe.get_data(address-0x400000,size)
  self.assertEqual(hashlib.sha256(read(0x541a40,0xf3)).hexdigest(),'3f1088deaa16d6b7b49d311f02d8969c264ed06bd5d57912d1acfcbbcf64a5c1')
  self.assertEqual(struct.unpack('<4I',read(0x5be588,16)),(0x50fb30,0x541a40,0x50fad0,0x53ccf0))

 def test_complete_lonely_execution_and_descriptor(self):
  read=lambda address,size:self.audit.exe.get_data(address-0x400000,size)
  self.assertEqual(hashlib.sha256(read(0x5422c0,0xb0)).hexdigest(),'a638ddbcc7b46efaaf6da09143550ca5fc18de78c5388818319eb7457ae3b3e1')
  self.assertEqual(struct.unpack('<I',read(0x5be5c4+4,4))[0],0x5422c0)

if __name__=='__main__':unittest.main()
