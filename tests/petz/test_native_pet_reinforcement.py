from tests.petz.test_native_pet_goal_notification import NativePetGoalNotificationTests
import hashlib,struct
class NativePetReinforcementTests(NativePetGoalNotificationTests):
 def test_reinforcement_bodies(self):
  for address,length,digest in [(5747456, 632, '936c7541160b663469917df7bd3f264be5952a5707e0ad8f3fb989d416c937e9'), (5440864, 774, 'b34b8b74bc6df402f3248bd5b66095c72d68f547b3f472b866865e5c7dc3d6e0'), (5351232, 310, '3b9e1e5bca18ca1af9e4546ebec1aae0e7150ed4343f07688b24bc45d1da84c0'), (5348448, 586, '26a0c9bcd86eab697d3ee5831762bd0aa6f8a095cca670d3270ee285edec1af8'), (5239104, 247, '9d33db3eb3d361bfef50e9fccd320173dc3c3dc51137a8779f0c47f8fd9df0e1'), (5346080, 260, '429cc17285b8256842dee0f76494c93e0723666018e11486cdef6cc7095eaa62'), (5443824, 795, '4e6026d1d307c2acfd56af549a515109a2f819accc4886af56ad32f75e9fa9a4')]:
   self.assertEqual(hashlib.sha256(self.read(address,length)).hexdigest(),digest)
 def test_reinforcement_slots(self):
  for table in [0x5b7e28,0x5b88c0,0x5b92d8]:
   self.assertEqual(struct.unpack('<I',self.read(table+0x8b0,4))[0],0x57b300)
   self.assertEqual(struct.unpack('<I',self.read(table+0x418,4))[0],0x4b8d20)
   self.assertEqual(struct.unpack('<I',self.read(table+0x100,4))[0],0x420d10)
  self.assertEqual(struct.unpack('<I',self.read(0x5b5a40,4))[0],0x403300)
  self.assertEqual(self.read(0x49289f,6),bytes.fromhex('8b0156ff5004'))
  self.assertEqual(struct.unpack('<I',self.read(0x5b60a0+0x28,4))[0],0x420c10)
  self.assertEqual(struct.unpack('<I',self.read(0x5b60a0+0x4c,4))[0],0x4a7d00)
  self.assertEqual(self.read(0x4b8d20,3),bytes.fromhex('c20c00'))

 def test_banner_drawing_and_scene_slots(self):
  for slot,address in [(0x10,0x4b2670),(0x50,0x47e770),(0x68,0x420c90),(0x74,0x4b4c50),(0x120,0x47e700)]:
   self.assertEqual(struct.unpack('<I',self.read(0x5b60a0+slot,4))[0],address)
  self.assertEqual(hashlib.sha256(self.read(0x4b4c50,0x262)).hexdigest(),'d04c56b105e19ebf41b9a029911efbeefe687443df8f1e1a49a8912d4abab14d')

 def test_banner_history_and_eligibility(self):
  for address,size,digest in [(0x4b4310,0x346,'9e6c24d2094f56d3a5f30e76368f7971fa4523112f29d68d7bba533934718dd2'),(0x4b47f0,0xea,'a99ca6877b18cde84bfd2867974707d4ec433fbd2d2a16ef62f842c6e9bf7d9a')]:
   self.assertEqual(hashlib.sha256(self.read(address,size)).hexdigest(),digest)
  self.assertEqual(struct.unpack('<III',self.read(0x5b606c,12)),(0x4a7070,0x4b4310,0x4b4660))

 def test_banner_bitmap_body(self):
  self.assertEqual(hashlib.sha256(self.read(0x4b4ae0,0x168)).hexdigest(),'76e8371a682fd90d99db7dd051b42facea0feaa3d32be46f5623a73d9866fb41')

 def test_banner_physics_slots(self):
  for slot,address in [(0x1bc,0x4a7bb0),(0x1a4,0x4a7890),(0x28,0x420c10),(0x18c,0x4206c0),(0x30,0x420c20),(0x27c,0x420b50),(0x2c0,0x4a9ac0),(0x2bc,0x4a9400),(0x2c,0x4a8040),(0x1b4,0x4a7940)]:
   self.assertEqual(struct.unpack('<I',self.read(0x5b60a0+slot,4))[0],address)

 def test_cursor_social_species_slot(self):
  self.assertEqual(struct.unpack('<I',self.read(0x5b64c8+0x14,4))[0],0x4b2670)
  self.assertEqual(self.read(0x4b2670,3),bytes.fromhex('32c0c3'))

 def test_pouncing_state_bodies(self):
  for address,size,digest in [(0x4f6e30,0x4ca,'fe9f230730d2a37d357e2331d3ef13fd79bf529a1f9f3fa3327cc177de195c6e'),(0x4f7a10,0x5a,'7ec169575b8f50c0c160c5891f1761574a41dd8808e7a01b3e366568b3fe5b5b'),(0x47e620,0x1e,'2090f1acd56526d1b0fe6c40080f010090552ebc15cb1a3a45be014bc090371f')]:
   self.assertEqual(hashlib.sha256(self.read(address,size)).hexdigest(),digest)
  self.assertEqual(struct.unpack('<I',self.read(0x5bdd70+4,4))[0],0x4f6e30)
  self.assertEqual(struct.unpack('<I',self.read(0x652800,4))[0],210)

 def test_banner_class_id(self):
  self.assertEqual(struct.unpack('<I',self.read(0x5b60a0+0x188,4))[0],0x4b3ec0)
  self.assertEqual(self.read(0x4b3ec0,5),bytes.fromhex('66b86500c3'))

 def test_pouncing_stored_action_body(self):
  self.assertEqual(hashlib.sha256(self.read(0x57d4c0,0x63)).hexdigest(),'dbb5afbeb69346933e09eeead03834160c23c2ab12ba1896680c30148129b166')

 def test_stalk_attack_plan_body_and_phase_tables(self):
  for address,size,digest in [(0x56ac20,0x73b,'f493716117d00215e44943be112dc364764de2ab25186807851876e7fe04852f'),(0x56b35c,0x93,'9f58441a39d6f18e6e885ffcb9c66937364d32ac81cdf2bbda6c7876e6cc8229'),(0x490a30,0x2b,'777084bdcff0c4f7fcca95c3120847885d8756f434f9ebf1db5b00e06074c7d9'),(0x490bc0,0x29,'5e9b6a82e28637af7d06d22205b9c6c88baf07bd98567ddcaa1fb1e5a7d8b20c')]:
   self.assertEqual(hashlib.sha256(self.read(address,size)).hexdigest(),digest)
  self.assertEqual(struct.unpack('<I',self.read(0x5bf008+4,4))[0],0x56ac20)
  self.assertEqual(self.read(0x4ba5a0,6),bytes.fromhex('a138a36600c3'))

 def test_world_admission_prelude(self):
  self.assertEqual(hashlib.sha256(self.read(0x4f2d29,0x112)).hexdigest(),'ec5ac72aec0ef50ee1a8a01c800a676639da484adaf9b9a0e28afc050b12db9f')
  self.assertEqual(struct.unpack('<I',self.read(0x5b63c8+12,4))[0],0x4c9350)
  self.assertEqual(struct.unpack('<I',self.read(0x5b63c8+20,4))[0],0x4b7cc0)
  self.assertEqual(self.read(0x63ac10,16),b'Adoption Center\0')
  self.assertEqual(self.read(0x63b2b0,8),b'Nursery\0')
