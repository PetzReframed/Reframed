import hashlib,os,struct,unittest
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original modules required')
class InvestigatePlanEvidence(unittest.TestCase):
 def test_complete_body_descriptor_switch_and_exception_frame(self):
  from tests.petz.test_native_breed_startup_values import NativeBreedStartupValuesTests
  NativeBreedStartupValuesTests.setUpClass();p=NativeBreedStartupValuesTests.exe
  read=lambda a,n:p.get_data(a-0x400000,n)
  self.assertEqual(hashlib.sha256(read(0x55d6f0,0x79f)).hexdigest(),'374d28ce342fa7c097564030b3d79d704a2c3747b4421b19b9f2e4fc1e5c00f4')
  self.assertEqual(hashlib.sha256(read(0x55de90,123)).hexdigest(),'a029c82a4c1eb05a5cdcf1271c1304248367bb1ae97d2a01f376bc84934b6afd')
  self.assertEqual(struct.unpack('<I',read(0x5bece8+4,4))[0],0x55d6f0)
  table=struct.unpack('<22I',read(0x55de90,88));indices=read(0x55dee8,35)
  self.assertEqual([table[i] for i in indices],[0x55d7a7,0x55d9e7,0x55d852,0x55d7e5,0x55d86f,0x55d93c,0x55d973,0x55d7e5,0x55d9c1,0x55d9e7,0x55da1a,0x55d7e5,0x55da51,0x55d7e5,0x55d7e5,0x55da97,0x55daaa,0x55dacb,0x55d7e5,0x55d7e5,0x55daf4,0x55d7e5,0x55d7e5,0x55d7e5,0x55dbdd,0x55d7e5,0x55dc50,0x55d7e5,0x55dc73,0x55dcf8,0x55d7e5,0x55dd35,0x55dd54,0x55dda7,0x55ddf3])
  self.assertEqual(read(0x55d705,3),bytes.fromhex('83ec2c'))
  self.assertEqual(read(0x5a3a10,5),bytes.fromhex('b828845e00'))

  self.assertEqual(struct.unpack('<4I',read(0x5e8448,16)),(0xffffffff,0x5a3a00,0xffffffff,0x5a3a08))
 def test_look_at_sprite_helper_and_all_breed_imports(self):
  from tests.petz.test_native_breed_startup_values import NativeBreedStartupValuesTests
  NativeBreedStartupValuesTests.setUpClass();audit=NativeBreedStartupValuesTests();p=audit.exe
  self.assertEqual(hashlib.sha256(p.get_data(0xf4270,27)).hexdigest(),'c667a5e059ec266e52250ea202f8fc8f5c15bb6d345ead0bf33191bfb78f27fc')
  for table in [0x5b7e28,0x5b88c0,0x5b92d8]:self.assertEqual(struct.unpack('<I',p.get_data(table+0x68c-0x400000,4))[0],0x4f4270)
  for row,module,_ in audit.modules():
   imports={s.address:s.ordinal for d in module.DIRECTORY_ENTRY_IMPORT for s in d.imports}
   address=struct.unpack('<I',module.get_data(row['vtableRva']+0x68c,4))[0];code=module.get_data(address-0x10000000,6)
   self.assertEqual(code[:2],b'\xff\x25');self.assertEqual(audit.exports[imports[struct.unpack('<I',code[2:])[0]]][1],0x4f4270)
