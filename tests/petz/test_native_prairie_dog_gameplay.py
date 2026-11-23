"""Original Prairie Dog game rules, state dispatch and borrowed-pet query evidence."""
import hashlib,os,struct,unittest
from pathlib import Path
import pefile
from capstone import Cs,CS_ARCH_X86,CS_MODE_32
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR for original evidence')
class PrairieDogGameplayEvidence(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  raw=(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe').read_bytes()
  assert hashlib.sha256(raw).hexdigest()=='908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab'
  cls.pe=pefile.PE(data=raw);cls.md=Cs(CS_ARCH_X86,CS_MODE_32)
 def data(self,a,n):return self.pe.get_data(a-0x400000,n)
 def asm(self,a,n):return [f'{i.mnemonic} {i.op_str}'for i in self.md.disasm(self.data(a,n),a)]
 def test_complete_bodies_including_explicit_dispatch_tables(self):
  for address,size,digest in [(5836720, 224, 'f6c374c9521ce18a9fab492adcecfcd0979b0083fbd24837f0d36f0508d08f3a'), (5837008, 45, 'd2269e59ed7c987e0ab5b6d847d2ac911a045afebfb2b3d11b1024ae5d3bb2b9'), (5837056, 78, 'addd8846c0630bec9519973797d5e60847a9fde7d4656ca1b6fa3849084f9200'), (5837136, 67, 'f205a65e32b8a80f9d9edfdd79d6483de0e05b0681be6d24fe45ec5fd23ad7cb'), (5837216, 636, '61bacfbb6e6866a60d045b8e40c1ee1c85a1d4e61126677dce6541c5b86948d6'), (5837856, 153, 'bb788493993b70d25fa51e0ddc748bb72bc5f06e4f44a2fcdcda9b41cc5336bb'), (5838016, 332, 'a0a2d3e744e57f5f2111b5f2cd1569829fef03c07af78a728d2e2322a1414f22'), (5838352, 551, '5f21bb2efdf3b7e6760decbbfb6429dca6c573a9b888a6de980344bafd81e84b'), (5838912, 209, '6973d0ef9234fe2c9c87f307386622374b88b1fc25d56d0b0858d5cfd68121b9'), (5839136, 589, 'c969d7e22d03cfa15eeca0ec180ed658da71c73d24ec1e5707ae30a42d96e17c'), (5839728, 589, '4853c07c8a00e8237bbbf72ba0f67b481ff121a80270f20bacb7bd41a55f49c0'), (5840320, 585, '52377bea27d8396b82c48a456c3a527e31309dc51bdc1fb97a346ba983c72124'), (5840912, 276, '4a28a1eedc65bc90ba7c793fcbc3ac44aa896a765153a72ceb9b06619b3b0971'), (5841200, 286, '2f9557679061f566ae5934bf2d7acfebb56f4e182c6d81e44ce0dddaaf0d5771'), (5841488, 62, 'af71dee562055992ada9c929cfa4801b5b3bbe4f6e41220cbd88d6e6a566b78e'), (5841552, 53, '87c82ca78bd8426d03a2d3b727044abeb79f90ff98b64bd61f2755cf59100e43'), (5841616, 157, 'f1ef968ea4199c454792a50eb521c968da91dae07f1a1d72abe049ed9081e86c')]:
   self.assertEqual(hashlib.sha256(self.data(address,size)).hexdigest(),digest,hex(address))
 def test_exact_state_dispatch_preserves_unused_native_states(self):
  self.assertEqual(struct.unpack('<15I',self.data(0x5913e0,60)),(0x5911bc,0x5911cb,0x5913d9,0x59122a,0x59130f,0x5913d9,0x59138b,0x591397,0x5913a3,0x5913d9,0x5913d9,0x591250,0x591303,0x59131b,0x5913af))

 def test_computer_candidate_priority_and_raw_random_opening(self):
  code=self.asm(0x591250,0xb3)
  self.assertIn('sar eax, 2',code);self.assertIn('cmp edx, 5',code)
  calls=[x for x in code if x.startswith('call 0x')]
  self.assertEqual(calls,['call 0x592010','call 0x592130','call 0x592250','call 0x592290','call 0x5922d0'])
  opening=self.asm(0x59133b,0x50)
  self.assertIn('and eax, 0x80000001',opening);self.assertNotIn('sar eax, 2',opening)
 def test_native_board_encoding_and_weight_ties(self):
  code=self.asm(0x592250,62)
  self.assertIn('mov eax, 1',code);self.assertIn('mov eax, 2',code)
  self.assertIn('mov dword ptr [edx + 0x4350], 5',code)
  self.assertIn('jle 0x5922f9',self.asm(0x5922d0,157))
  self.assertIn('mov dword ptr [ebp], 0',self.asm(0x592010,276))
  self.assertIn('mov dword ptr [ebp], 1',self.asm(0x592130,286))
 def test_input_uses_single_real_pet_pickup_release_and_half_open_grid(self):
  code=self.asm(0x591610,551)
  for row in ['call 0x41b990','cmp eax, 1','call dword ptr [eax + 0x21c]','call 0x4ba5a0','call dword ptr [edx + 0x34]','cmp ecx, 9','mov dword ptr [eax], 1','mov dword ptr [esi + 0x3c6c], 0xe']:
   self.assertIn(row,code)
 def test_player_win_rewards_once_and_preserves_borrowed_pet_lifetime(self):
  win=self.asm(0x591dc0,585)
  self.assertIn('call dword ptr [edx + 0x308]',win)
  self.assertIn('mov dword ptr [eax + 0x5bc5c], edx',win)
  self.assertIn('inc dword ptr [eax + 0x5bc60]',win)
  for address in [0x591920,0x591b70]:
   code=self.asm(address,589);self.assertNotIn('call dword ptr [edx + 0x308]',code);self.assertIn('inc dword ptr [eax + 0x5bc60]',code)

 def test_query_unwind_clears_vector_after_free_and_keeps_predicate_before_vector(self):
  for descriptor,table,vector,predicate in [(0x5eaf58,0x5eaf78,0x5a6210,0x5a6218),(0x5eaf88,0x5eafa8,0x5a6230,0x5a6238),(0x5eafb8,0x5eafd8,0x5a6250,0x5a6258),(0x5eafe8,0x5eb008,0x5a6270,0x5a6278)]:
   self.assertEqual(struct.unpack('<3I',self.data(descriptor,12)),(0x19930520,2,table))
   self.assertEqual(struct.unpack('<4I',self.data(table,16)),(0xffffffff,vector,0,predicate))
   self.assertIn('jmp 0x482160',self.asm(vector,8));self.assertIn('jmp 0x405830',self.asm(predicate,8))
  cleanup=self.asm(0x482160,26)
  self.assertLess(cleanup.index('call 0x463fe0'),cleanup.index('mov dword ptr [esi], 0'))
  self.assertIn('call 0x406510',self.asm(0x591610,551))
  self.assertIn('call 0x463fe0',self.asm(0x591dc0,585))

if __name__=='__main__':unittest.main()
