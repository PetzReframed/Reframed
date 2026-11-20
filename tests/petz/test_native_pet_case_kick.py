import unittest,os,hashlib,struct
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR')
class PetCaseKickEvidence(unittest.TestCase):
 @classmethod
 def setUpClass(cls):cls.pe=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
 def data(self,a,n):return self.pe.get_data(a-0x400000,n)
 def test_full_kick_and_reached_selection(self):
  for a,n,digest in [(0x580560,851,'ca537aca90e334ea0bc51e5d9df2f2366a58b8b5615f279e810ef6fe3ba910eb'),(0x52684f,367,'40e63c9b5f60b73771c0c7b8f9a9e9feb43ecd67e26d2bb17b0a80cff8d16325')]:self.assertEqual(hashlib.sha256(self.data(a,n)).hexdigest(),digest)
  for table in [0x5b7e28,0x5b88c0,0x5b92d8]:self.assertEqual(struct.unpack('<I',self.data(table+0x950,4))[0],0x580560)
  self.assertEqual(self.data(0x580575,3),bytes.fromhex('83ec54'))
  self.assertEqual(self.data(0x5268ce,6),bytes.fromhex('ff97e8000000'))
  self.assertEqual(self.data(0x5268dc,6),bytes.fromhex('ff97f8000000'))
  self.assertEqual(self.data(0x5268fa,4),bytes.fromhex('8b4c2448')) #original vertical edges, not computed inset
  self.assertEqual(self.data(0x526906,4),bytes.fromhex('3b442450'))
 def test_four_owned_states_and_exception_only_vector_pointer_clear(self):
  self.assertEqual(struct.unpack('<7I',self.data(0x5e9940,28)),(0x19930520,4,0x5e9960,0,0,0,0))
  self.assertEqual(struct.unpack('<8i',self.data(0x5e9960,32)),(-1,0x5a4cb0,-1,0x5a4cb8,-1,0x5a4cc0,2,0x5a4cc8))
  self.assertEqual(self.data(0x5a4cc0,8),bytes.fromhex('8d4db4e9184df4ff'))
  self.assertEqual(self.data(0x4e9a13,6),bytes.fromhex('c70700000000'))
  self.assertEqual(self.data(0x580668,2),bytes.fromhex('8b17'))
  self.assertEqual(self.data(0x580677,6),bytes.fromhex('ff15a8735a00'))
  self.assertEqual(self.data(0x58089b,5),bytes.fromhex('e84037eeff'))
 def test_complete_dog_case_goal_branch_and_typed_unwind(self):
  self.assertEqual(hashlib.sha256(self.data(0x526a2d,951)).hexdigest(),'a5259983c380a9269fa550a9d8d5fb07b40df1b3c101b4c4cd2250d188006c5f')
  self.assertEqual(self.data(0x526a99,2),bytes.fromhex('6a0a'))
  self.assertEqual(self.data(0x526aa7,6),bytes.fromhex('ff92f8000000'))
  self.assertEqual(self.data(0x526b75,3),bytes.fromhex('83fa3c'))
  self.assertEqual(self.data(0x526b7e,9),bytes.fromhex('6a006a0068d0010000'))
  self.assertEqual(self.data(0x526bde,4),bytes.fromhex('6a636a39'))
  self.assertEqual(self.data(0x529b00,4),bytes.fromhex('8b410cc3'))
  #State9 owns the Case geometry reference;10 the by-value Empty reference;
  #11 nests the Case reference;12 is the same Case after the constructor consumed arguments.
  rows=struct.unpack('<38i',self.data(0x5e5a70,152))
  self.assertEqual(rows[18:28],(-1,0x5a0ff3,-1,0x5a0ffe,10,0x5a1009,-1,0x5a1009,12,0x5a1014))
  self.assertEqual(self.data(0x5a1014,11),bytes.fromhex('8d8dacfeffffe97116f3ff'))
