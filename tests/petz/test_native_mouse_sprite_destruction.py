import os,unittest,hashlib,struct
from pathlib import Path
import pefile
PINS=[(5025504, 41, 'db7b4403705e0732eab284af76709e55d8b3fe0903f4081fb804b91a6723b629'), (5025552, 505, '0d0cd026568b062e75e9a6d72c5f6293fca03f31b8040eb084d8e365df61f179'), (5031568, 39, 'd4005c7f32a948d4d1e43e80b7a5d124ed668a97fcb8a36f1fadb6c2c3e3148e'), (5031104, 59, '1791f875a0374dd6573ba01d5cc7c8167c4cee1e9718b17be4f53cbe582e72b0'), (4568368, 32, 'b8bc44bdf20636d3f69135378442212dacc3b30b6fff492f0bfd0d6b74f5e7fd'), (5874480, 151, '32cd84ada95407d6d1228f25033d6a4b7a14800fbcd17aaabdc7023f6521c813'), (6153400, 104, '3e3be4cbdb7ce23fc56f559f51125e18c454d3079835c716b51d3bf6b60a95cc'), (5098352, 120, 'f8577163cfe41ba4a95b3fb8690da5efe5857bc6abe4c34e67152dfd706df883'), (5027296, 30, '2a23e9356766cecff2ce6a21c116dbc6bfa907352168435768184d70d8001f80'), (5027328, 5, '19e55eaada47b324aa1219032b3f2b0d9c5573f60934bea06fa64270a48db302'), (4643792, 30, '02fa77f55ca8db7a14b9b2fb7032b9b10ad464009f0ada2632355558fdd1dccf')]
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'requires original game')
class MouseSpriteDestructionEvidence(unittest.TestCase):
 def setUp(self):self.p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
 def read(self,address,size):return self.p.get_data(address-0x400000,size)
 def test_complete_mouse_trait_slider_and_owned_scalar_bodies(self):
  for address,size,digest in PINS:self.assertEqual(hashlib.sha256(self.read(address,size)).hexdigest(),digest,hex(address))
 def test_nine_unwind_states_and_canonical_owned_deleting_slots(self):
  self.assertEqual(struct.unpack('<3I',self.read(0x5de4b8,12)),(0x19930520,9,0x5de4d8))
  entries=struct.unpack('<18I',self.read(0x5de4d8,72));self.assertEqual(list(entries[::2]),[0xffffffff,0,1,2,3,4,5,6,0xffffffff]);self.assertEqual(entries[1],0x59a330);self.assertEqual(entries[-1],0x59a3b5)
  for table,target in [(0x5b7124,0x4caee0),(0x5b7a94,0x4cb5e0),(0x5aa4a0,0x46dbd0),(0x5a95bc,0x45b530)]:self.assertEqual(struct.unpack('<I',self.read(table,4))[0],target)
 def test_slider_uses_iconic_state_placement_and_actual_window_destruction_imports(self):
  imports={s.address:s.name for d in self.p.DIRECTORY_ENTRY_IMPORT for s in d.imports}
  self.assertEqual(imports[0x5a754c],b'IsIconic');self.assertEqual(imports[0x5a75e8],b'GetWindowPlacement');self.assertEqual(imports[0x5a7574],b'DestroyWindow')
