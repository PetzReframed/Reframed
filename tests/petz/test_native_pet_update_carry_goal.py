import os,struct,unittest
from hashlib import sha256
from pathlib import Path
import pefile
from capstone import Cs,CS_ARCH_X86,CS_MODE_32

# RunUpdate's carry goal 4d3060..4d315b (web/petz/native-pet-update.js
# queueNativePetUpdateCarryGoalTask), its callees, CarryBaby's attachment slots
# and the carried Sprite_Dirt's +2f0 (tests/petz/native-pet-update-carry-goal.test.mjs).
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'requires original executable')
class RunUpdateCarryGoalEvidence(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  cls.pe=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
 def data(self,address,size):return self.pe.get_data(address-0x400000,size)
 def dword(self,address):return struct.unpack('<I',self.data(address,4))[0]
 def code(self,start,end):return [(i.address,i.mnemonic,i.op_str) for i in Cs(CS_ARCH_X86,CS_MODE_32).disasm(self.data(start,end-start),start)]
 def test_bytes(self):
  for address,size,digest in [
   (0x4d3034,0x127,'c087f1c3df1b81281382a09898e955240ce773d3a91891e150f215782bf395b8'), #countdown, CarryBaby and the carry goal
   (0x4d32a0,8,'e12a96788dcdeae07a4fab5845ed2c86215687046f109c12980902985efb2a77'), #GetDependentID
   (0x4d32b0,0x3c,'c56a1a8dd76284be46bd3bdb5b0fa7f6d06ef90b269f0540d1bd4af6c34e48c3'), #roster lookup
   (0x4d3f80,0x6a,'d44d3209d890e0295ca3ba913295f3e5ecaf7d63dab4831ebd9b878666dbd668'), #reference from a sprite
   (0x4eace0,6,'fd2b2f2f2304fe80589cbc3c1e9a7745d4199df5a33275488afb604b7c83a022'), #Get_EmptySprite
   (0x4d31f4,0x87,'c621fd26dac8affcf0d05b59196420b15550b50ebe3355799fb99e34bb8ee11d')]: #carried sprite +2f0
   self.assertEqual(sha256(self.data(address,size)).hexdigest(),digest,hex(address))
 def test_carry_goal_order(self):
  d={a:(m,o) for a,m,o in self.code(0x4d3034,0x4d315b)}
  for address,instruction in [
   (0x4d3034,('mov','eax, dword ptr [edi + 0x14f8]')), #+4928 (edi is the +3430 receiver)
   (0x4d3053,('call','0x580f50')), #CarryBaby
   (0x4d3060,('push','ebx')),(0x4d3061,('push','ebx')),(0x4d3062,('push','1')), #+30 -1, +2c -1, +28 1
   (0x4d3066,('call','0x4d32a0')),(0x4d306c,('call','0x4d32b0')), #GetDependentID, roster lookup
   (0x4d307b,('call','0x4d3f80')), #second reference (the dependent) first
   (0x4d308b,('call','0x4eace0')),(0x4d309a,('call','0x4d3f80')), #then Empty
   (0x4d309f,('push','0x63')),(0x4d30a1,('push','0xa')), #priority 99, goal 10
   (0x4d30a3,('lea','ecx, [esp + 0x60]')),(0x4d30ae,('call','0x51a460')), #GoalToken at frame +1c
   (0x4d30b3,('mov','ecx, dword ptr [edi + 0x920]')),(0x4d30c7,('call','dword ptr [edx + 0x10]')), #GoalManager +3d50, AddGoal
   (0x4d3133,('call','0x51aaf0')),(0x4d3156,('jmp','0x4d327b'))]: #inline destruction, then return
   self.assertEqual(d[address],instruction,hex(address))
  # ebx is -1 on both paths into 4d302a.
  self.assertEqual(self.data(0x4d2fb8,3),bytes.fromhex('83cbff'));self.assertEqual(self.data(0x4d3027,3),bytes.fromhex('83cbff'))
  # Frame +1c: sub esp,15c, four pushes, then 0x34 bytes of arguments at 4d30a3: [esp+0x60] is frame +0x1c.
  self.assertEqual(self.data(0x4d2da5,6),bytes.fromhex('81ec5c010000'))
  # GoalToken RET 34 consumes both by-value references; AddGoal is GoalManager +10.
  self.assertIn((0x51a5c2,'ret','0x34'),self.code(0x51a460,0x51a5c5))
  self.assertEqual(self.dword(0x5bf1ec+0x10),0x51b7c0)
 def test_callees(self):
  self.assertEqual(self.code(0x4d32a0,0x4d32a8),[(0x4d32a0,'mov','ax, word ptr [ecx + 0x4900]'),(0x4d32a7,'ret','')])
  d={a:(m,o) for a,m,o in self.code(0x4d32b0,0x4d32ec)}
  self.assertEqual(d[0x4d32b0],('mov','edx, dword ptr [0x66a860]'));self.assertEqual(d[0x4d32bf],('mov','edi, dword ptr [0x66a85c]'))
  self.assertEqual(d[0x4d32ce],('cmp','word ptr [ebx + 0x3694], si'));self.assertEqual(d[0x4d32e1],('xor','eax, eax')) #absent: null
  self.assertEqual(self.code(0x4eace0,0x4eace6),[(0x4eace0,'mov','eax, dword ptr [0x66acf8]'),(0x4eace5,'ret','')])
  d={a:(m,o) for a,m,o in self.code(0x4d3f80,0x4d3fea)}
  self.assertEqual(d[0x4d3fb2],('mov','dword ptr [esi], 0x5b57ec'));self.assertEqual(d[0x4d3fb8],('je','0x4d3fd6'));self.assertEqual(d[0x4d3fe7],('ret','4'))
 def test_carry_baby_attachment_slots(self):
  # Every pet table holds IsSafeToAttachSprite, AttachSprite and SetPetIAmCarrying
  # (the breed modules import them: tests/petz/test_native_pet_state_pickup.py).
  for table in (0x5b7e28,0x5b88c0,0x5b92d8):
   self.assertEqual([self.dword(table+s) for s in (0x38c,0x394,0x738)],[0x4b6b10,0x4b6c90,0x4f5d20])
 def test_carried_dirt(self):
  # Sprite_Dirt 5aeec0: +2f0 AlignToPet 4ecc30 like the starter toys, +318 Init3D 4ec320,
  # Init 499fc0 passes type 6 to InitAlpoSprite (+1f4, which sets adjective 0) and
  # Init3D sets adjective 5 to 100.
  self.assertEqual([self.dword(0x5aeec0+s) for s in (0x2f0,0x318,0x1f4,0x334)],[0x4ecc30,0x4ec320,0x4a6e00,0x499fc0])
  for table in (0x5ac3e8,0x5b0e28,0x5b3c18,0x5b4da8):self.assertEqual(self.dword(table+0x2f0),0x4ecc30)
  self.assertEqual(self.data(0x499fca,2),bytes.fromhex('6a06'));self.assertEqual(self.data(0x499fe4,6),bytes.fromhex('ff97f4010000'))
  self.assertEqual(self.data(0x4a6e13,11),bytes.fromhex('506a008bceff9290010000'))
  self.assertEqual(self.data(0x4ec391,12),bytes.fromhex('6a646a058bceff9090010000'))
  d={a:(m,o) for a,m,o in self.code(0x4d31f4,0x4d327b)}
  self.assertEqual(d[0x4d320b],('cmp','eax, 6'));self.assertEqual(d[0x4d321d],('cmp','eax, 0x64'));self.assertEqual(d[0x4d326e],('call','dword ptr [edx + 0x2f0]'))
if __name__=='__main__':unittest.main()
