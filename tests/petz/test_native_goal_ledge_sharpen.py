import os, unittest, hashlib, struct
from pathlib import Path
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class LedgeSharpenEvidence(unittest.TestCase):
 def test_complete_goal_bodies_and_descriptor_targets(self):
  import pefile
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  for address,size,digest,table in [(0x537800,245,'bb1b5f93c6e8f4e10c2b35ecb04ac9582f3190465a74605c1a6a70b90624eb5e',0x5be3e4),(0x54a410,55,'67bc45124fdc44fa6718ceac5e86bd6bd48a7c29427e6353898cee530f8db632',0x5be858)]:
   self.assertEqual(hashlib.sha256(p.get_data(address-0x400000,size)).hexdigest(),digest)
   self.assertEqual(struct.unpack('<I',p.get_data(table+4-0x400000,4))[0],address)

 def test_sharpen_coordinator_and_approach_full_bodies(self):
  import pefile
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  for address,size,digest in [(0x567440,1594,'5b16032a654cbf381a24fa45d1af9569785dd36b2ffa4768000d4626751613c0'),(0x4f5e80,760,'76cea628a61f731ab085b129713c34372e8f06aaa9d96b22af177798b1cf260e')]:
   self.assertEqual(hashlib.sha256(p.get_data(address-0x400000,size)).hexdigest(),digest)
  self.assertEqual(struct.unpack('<8I',p.get_data(0x4f6178-0x400000,32)),(0x4f5e9e,0x4f5eef,0x4f616a,0x4f616a,0x4f5f40,0x4f616a,0x4f616a,0x4f5ff2))
  self.assertEqual(struct.unpack('<6I',p.get_data(0x567a7c-0x400000,24)),(0x5674b4,0x56773a,0x5678e3,0x567911,0x56792f,0x5676c1))
  self.assertEqual(p.get_data(0x567a94-0x400000,13),bytes([0,5,5,5,1,5,5,2,3,5,5,5,4]))

 def test_ledge_complete_body(self):
  import pefile
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  self.assertEqual(hashlib.sha256(p.get_data(0x5537e0-0x400000,1784)).hexdigest(),'b6652296f8767bc53708a551ad9810a035859d950225e0ee8d8f21e2e000753d')
  self.assertEqual(struct.unpack('<I',p.get_data(0x5bebdc-0x400000,4))[0],0x5537e0)
  self.assertEqual(struct.unpack('<13I',p.get_data(0x553ed8-0x400000,52)),(0x553878,0x553c23,0x553bbe,0x553bbe,0x553c85,0x553d24,0x553d8e,0x553bbe,0x553dce,0x553bbe,0x553bbe,0x553bbe,0x553e14))

 def test_ledge_entry_exit_and_utility_bodies(self):
  import pefile
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  for address,end,digest in [(0x4b9330,0x4b9458,'6d014545c8561a51b1f89c9e33766c5281f08bc85ecbf04b693b24e76ee64fc7'),(0x4b9460,0x4b94ad,'737a423303cf51a20c55a5a06c92761663e49810ea8dc47f3994a59c6116a7ba'),(0x4f3990,0x4f3ace,'ff7c8e6d4a36e3f45c3602286b93531166877855bdc7834324cb375f294528d2'),(0x4f4560,0x4f46bf,'f91435c12b404cba19e2d4006561fb0583524154767bf3e1062969532a8fbabf'),(0x4f46c0,0x4f48af,'9fdf5eb55469f3ac7de870ed853dc6beb333fbde819cef98ffc21e93e10a093c'),(0x4f52b0,0x4f5410,'c495a680eb8ea596ab59c6c6a08fa95f103ff961abf7ac6414222e378def3feb'),(0x524690,0x524774,'a33dfc3cb8c959577c0d062769e3109f32e058af14704120cec14a0f1262d0e4')]:
   self.assertEqual(hashlib.sha256(p.get_data(address-0x400000,end-address)).hexdigest(),digest)
  self.assertEqual(struct.unpack('<7I',p.get_data(0x524774-0x400000,28)),(0x5246bd,0x5246ca,0x524753,0x524753,0x5246d9,0x5246fd,0x524729))

 def test_all32_ledge_virtual_targets(self):
  import pefile,json,re
  root=Path(os.environ['PETZ_GAME_DIR']);p=pefile.PE(str(root/'Petz 5.exe'));exports={x.ordinal:x.address+0x400000 for x in p.DIRECTORY_ENTRY_EXPORT.symbols}
  rows=[json.loads(x) for x in re.findall(r'\{"name"[^\n]+\}',(Path(__file__).parents[2]/'web/petz/native-breed-startup-values.js').read_text())];self.assertEqual(len(rows),32)
  for row in rows:
   m=pefile.PE(str(root/'Resource'/('Catz' if row['name'].endswith('.cat') else 'Dogz')/row['name']));imports={x.address:x.ordinal for d in m.DIRECTORY_ENTRY_IMPORT for x in d.imports}
   for slot,target in [(0x3ac,0x4b7480),(0x51c,0x523e50),(0x3d4,0x4b7650),(0x8c4,0x57d530),(0x528,0x524460),(0x8c0,0x57d4c0),(0x74c,0x4f5e80),(0x52c,0x524690),(0x640,0x4f3990),(0x6a8,0x4f4560),(0x6ac,0x4f46c0),(0x6f8,0x4f52b0)]:
    address=struct.unpack('<I',m.get_data(row['vtableRva']+slot,4))[0];code=m.get_data(address-0x10000000,6);self.assertEqual(code[:2],b'\xff\x25',(row['name'],hex(slot),hex(address)));self.assertEqual(exports[imports[struct.unpack('<I',code[2:])[0]]],target)

 def test_ledge_entry_state_and_bounds_complete_bodies(self):
  import pefile
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  for address,end,digest in [(0x5215e0,0x521791,'4cfbcc55d7ff05c4ba9007b22349b1dd0a5727d6d39637f91f8bf50b50020235'),(0x524460,0x52454e,'80ca88477e85caa367a51c4d19eb351b0504dab7b2182869580d199485fb9438'),(0x57d4c0,0x57d523,'dbb5afbeb69346933e09eeead03834160c23c2ab12ba1896680c30148129b166')]:
   self.assertEqual(hashlib.sha256(p.get_data(address-0x400000,end-address)).hexdigest(),digest)
  self.assertEqual(struct.unpack('<I',p.get_data(0x5bf2c8-0x400000,4))[0],0x5215e0)
  self.assertEqual(struct.unpack('<I',p.get_data(0x652800-0x400000,4))[0],210)
  self.assertEqual(struct.unpack('<7I',p.get_data(0x524550-0x400000,28)),(0x5244a2,0x5244cd,0x52454b,0x52454b,0x524477,0x5244f8,0x524523))

 def test_ledge_jump_and_frame_alignment_bodies(self):
  import pefile
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  for address,end,digest in [(0x5224a0,0x5227cf,'38ce29fda4483c5750d102120a5f21a95f176c5fe9eb205643e936ca703ec6b9'),(0x4b7650,0x4b7775,'0f6de66e226122d458ec24966fc9a0bef6c9767f57800955ca0fa61410be4227'),(0x57d530,0x57d594,'3d3a0b7493db86d33a7160479ea9d3ef6fa6e70615c95dcafa9a10f442b701df')]:
   self.assertEqual(hashlib.sha256(p.get_data(address-0x400000,end-address)).hexdigest(),digest)
  self.assertEqual(struct.unpack('<I',p.get_data(0x5bf308-0x400000,4))[0],0x5224a0)
  self.assertEqual(struct.unpack('<I',p.get_data(0x653360-0x400000,4))[0],305)

 def test_wall_jump_complete_body(self):
  import pefile
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  self.assertEqual(hashlib.sha256(p.get_data(0x521840-0x400000,514)).hexdigest(),'60a554540429686beb1b3975b24807e0d82dfcfea8615a5ddb4a2d1e37e5216d')
  self.assertEqual(struct.unpack('<I',p.get_data(0x5bf2d8-0x400000,4))[0],0x521840)

 def test_on_ledge_and_fall_point_complete_bodies(self):
  import pefile
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  for address,size,digest in [(0x4b7480,65,'1af2d94fca3c1d09c99868af7af3007c88381011869d578b7318ef7c3872640e'),(0x4b74d0,57,'6e24fcd7ff367aea05437b994f7a4cfdc8e39e4f3322ea838ca9ed2ad4934464'),(0x5228b0,5510,'72510bf9502adba3f1efcec9d0f09c2ba3ae7f5ad6647f4c459ec0717ccc1c77'),(0x523e50,144,'5d8823cb6df4f6a066e03f2e34ab60f62eeba82aa8bde1b4f2bc2719b80b5b10')]:
   self.assertEqual(hashlib.sha256(p.get_data(address-0x400000,size)).hexdigest(),digest)
  self.assertEqual(struct.unpack('<I',p.get_data(0x5bf318-0x400000,4))[0],0x5228b0)
  self.assertEqual(struct.unpack('<4I',p.get_data(0x523e38-0x400000,16)),(0x5230cb,0x52312b,0x523155,0x523197))
  for table in [0x5b7e28,0x5b88c0,0x5b92d8]:
   for slot,target in [(0x3ac,0x4b7480),(0x3b8,0x4b74d0),(0x51c,0x523e50)]:
    self.assertEqual(struct.unpack('<I',p.get_data(table+slot-0x400000,4))[0],target)
  self.assertEqual(p.get_data(0x64ff78-0x400000,5),b'Sink\x00')
  self.assertEqual(struct.unpack('<d',p.get_data(0x5ae378-0x400000,8))[0],1.5)

 def test_reached_family_foreground_water_query(self):
  import pefile
  path=Path(os.environ['PETZ_GAME_DIR'])/'Resource'/'Area'/'Family Room.env'
  self.assertEqual(hashlib.sha256(path.read_bytes()).hexdigest(),'aa780ca840e5b7834451639e9aad0c655eb1e113fc49b4de0933074569bd58cb')
  p=pefile.PE(str(path));self.assertEqual(struct.unpack('<I',p.get_data(0x6d80+0x1e4,4))[0],0x10002a40)
  self.assertEqual(hashlib.sha256(p.get_data(0x2a40,7)).hexdigest(),'b803a63196143941133bc5e7b6e88b31b18d58e065b1283881b4884c5981cb59')
