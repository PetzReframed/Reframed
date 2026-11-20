import os,struct,unittest
from hashlib import sha256

@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'requires original game')
class PetLocomotionVirtualEvidence(unittest.TestCase):
 def test_followup_entry_switch_and_all32_breed_getters(self):
  from tests.petz.test_native_breed_startup_values import NativeBreedStartupValuesTests
  NativeBreedStartupValuesTests.setUpClass();audit=NativeBreedStartupValuesTests();e=audit.exe
  self.assertEqual(sha256(e.get_data(0x529840-0x400000,173)).hexdigest(),'ac33984b43a14bfaae6e62d1621a36f389a265b0a09ada40625495f0c7735b2e')
  self.assertEqual(struct.unpack('<5I',e.get_data(0x5298f0-0x400000,20)),(0x529881,0x52989c,0x5298b7,0x5298d2,0x5298e2))
  self.assertEqual(e.get_data(0x529904-0x400000,10),bytes([0,4,4,1,4,4,2,4,4,3]))
  self.assertEqual(e.get_data(0x494610-0x400000,3),bytes.fromhex('33c0c3'))
  expected103={'B+W Shorthair.cat','Bunny.cat','Bulldog.dog','German Shepherd.dog','Papillon.dog','Pug.dog'}
  for row,p,original in audit.modules():
   with self.subTest(module=row['name']):
    self.assertEqual(sha256(original).hexdigest(),row['sha256'])
    imports={s.address:s.ordinal for d in p.DIRECTORY_ENTRY_IMPORT for s in d.imports}
    for slot in (0x564,0x570):
     target=struct.unpack('<I',p.get_data(row['vtableRva']+slot,4))[0];body=p.get_data(target-0x10000000,6)
     expected=103 if row['name'] in expected103 else 106 if row['name'] in {'Siamese.cat','Poodle.dog'} else 0
     if body[:2]==b'\xff\x25':
      self.assertEqual(audit.exports[imports[struct.unpack('<I',body[2:])[0]]][1],0x529840 if slot==0x564 else 0x494610)
      if slot==0x570:self.assertEqual(expected,0)
     else:
      self.assertEqual(slot,0x570)
      if expected:self.assertEqual(body,b'\xb8'+struct.pack('<I',expected)+b'\xc3')
      else:self.assertEqual(body[:3],bytes.fromhex('33c0c3'))
 def test_complete_helpers_and_all32_inherited_slots(self):
  from tests.petz.test_native_breed_startup_values import NativeBreedStartupValuesTests
  NativeBreedStartupValuesTests.setUpClass();audit=NativeBreedStartupValuesTests();e=audit.exe
  for a,n,h in [(0x528b20,265,'fc159eb76a3d319843afd09cb86c7da55b7c648ba33b2a3048cca0c26d9461cc'),(0x5299e0,287,'df48f17536d6d1d44696a98ef52e7add4c43e8987a60667a6ecee91bba0c7707')]:self.assertEqual(sha256(e.get_data(a-0x400000,n)).hexdigest(),h)
  for a,n,h in [(0x4b60e0,253,'3d4eaed0b93a56ad2c9d7fffb1ee3e14e55b495b33ce90ceef006dcb7d71e43d'),(0x57d6a0,42,'ac08cb91cad4c855dd7075b4a585bb0d4113c33c1397c9ce0fe9c08c25c3a649'),(0x4b4f50,23,'249d1c9905dc7ad412039a80f3b23c3f8045a41a11abf8ba18d6dd7badee24f2'),(0x653ebc,232,'68490ec324f2a44c1c582189ab9eec74da61bc4cde888ffc40f1e706b16d6c30'),(0x4206c0,14,'d99aba3b2612b35f58f6079ca1e58d1bac78b51e27ab50a65a3acace9ad1d9b9')]:self.assertEqual(sha256(e.get_data(a-0x400000,n)).hexdigest(),h)
  self.assertEqual(struct.unpack('<d',e.get_data(0x1b63a8,8))[0],6.283185307179586)
  self.assertEqual(e.get_data(0xa5b50,5),bytes.fromhex('33c0c20400'))
  for table in [0x5b590c,0x5b7c54]:self.assertEqual(struct.unpack('<I',e.get_data(table+0xbc-0x400000,4))[0],0x4a5b50)
  for a,n,h in [(0x529910,174,'92370f94e68289ce259fd48720a9ac038cbfcfa544c91b87fd4f9d359470a52e'),(0x5299c0,30,'94f25ebf49659bd517f9ae4871c23db13fb6b30f6e9aeb59e1558412c965631a')]:self.assertEqual(sha256(e.get_data(a-0x400000,n)).hexdigest(),h)
  for a,n,h in [(0x4b5260,82,'389446a252adb437fa71dc002fc75631753d72bf2a518ac87a0ddcbf2f2600a5'),(0x4b5e80,66,'3183927ce286937b2b4243338198535e3030f135d9366f83d58c9d6fec2d5b18'),(0x4b5ed0,35,'32d9c642575454538c57286b3bd86a950c4ddd298f64264e0a20e7321c1d0453'),(0x4b6050,65,'d2feb20a3e45d58dd7b496e10e2e6f143ff2516488459a87be77fa94bffe9361'),(0x4f5c70,60,'6273f6cd5e4320d057e758c7bbeac9be006957eba914236c8c6452d5a105a161'),(0x4db1e0,36,'c32655aa81cbf3d22f5e76205ce15b049b507c79af811659491e4bed177b140f'),(0x4cfe00,11,'d1e8e4363c5db8a16e87affbb0b3eac2058c542989433d90e340643d943d65e9'),(0x420b10,21,'ffeadab149bdd6ae3264b014404542eb40bd2f3be7486e199c528ef0978bf5da'),(0x420b30,21,'67c74784afc3c34102e7ee7c3465ce7b4f2862a0778ce87df8b67a80d758929a')]:self.assertEqual(sha256(e.get_data(a-0x400000,n)).hexdigest(),h)
  for row,p,_ in audit.modules():
   imports={s.address:s.ordinal for d in p.DIRECTORY_ENTRY_IMPORT for s in d.imports}
   for slot,target in [(0x53c,0x528b20),(0x56c,0x5299e0),(0x568,0x529910),(0x414,0x4b8ca0),(0x318,0x4b5130),(0x31c,0x4b5260),(0x3ac,0x4b7480),(0x37c,0x4b60e0),(0x8b4,0x57d6a0),(0x18c,0x4206c0),(0x364,0x4b5e80),(0x368,0x4b5ed0),(0x374,0x4b6050),(0x480,0x4cfe00),(0x72c,0x4f5c70),(0x26c,0x420b10),(0x270,0x420b30),(0x1c,0x4b2670)]:
    address=struct.unpack('<I',p.get_data(row['vtableRva']+slot,4))[0];code=p.get_data(address-0x10000000,6);self.assertEqual(code[:2],b'\xff\x25');self.assertEqual(audit.exports[imports[struct.unpack('<I',code[2:])[0]]][1],target)
