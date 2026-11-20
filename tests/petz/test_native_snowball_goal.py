"""Complete original Snowball goal, reaction, script patch and snapshot evidence."""
import hashlib
import os
from pathlib import Path
import struct
import unittest
import pefile
from capstone import Cs, CS_ARCH_X86, CS_MODE_32

SHA='863621e0c685e8fb0d4e3a6f0f1a430aa2791dcf9d1a75b01b8826695b4f0063'
BODIES={
 0x1480:(12,'5cad71552b82dd187f8421dd8acab12b1a9606e280a3aab576c4da21efa5fc91'),
 0x1490:(87,'41051dc4542e1155f2c61bc2cd3f8cd14286389f56a61c64383a1298a15239aa'),
 0x14f0:(31,'b9899a661caf181aac2aeceaaed2773dcdb5996847db84931087b43ba2ff00f6'),
 0x21b0:(497,'fba51c1f8d19695ce6fa73efbd8b16565f5cec6d83232f7e5fb6b8276c4c4ca1'),
 0x23b0:(456,'b7e1e20471bd2a0d531499c3fe4b64034c7415023157d0e3a898904c837ac8c0'),
 0x2580:(50,'5238dd295f8169224573ec08ea718bf40269234e81e2ae161a974329f3ed7fc7'),
 0x25c0:(26,'ab688a5dd4cf3ded98b7f6c23cd32f2efa2465a948fb533546602001c06e25dc'),
 0x25e0:(5,'da7ebd12e9ab7d16927dce56ffa7104307477925d4350ce4d29d5f0b23399cb9'),
 0x25f0:(241,'9a87b65c736e3f797a46f80d1d42098c4a8590e2da92517de554ed2beeaa9206'),
 0x2a40:(361,'66a7fd93ba9bd1ce949007634dd0619842dc9de572ba0db1c9eb2f0cb004de0f'),
}
class SnowballGoalSource(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  game=Path(os.environ.get('PETZ_GAME_DIR',r'D:\Others\Petz 5'));cls.path=game/'Resource/Toyz/Snowballz.toy'
  if not cls.path.is_file():raise unittest.SkipTest('Original Snowballz.toy required')
  cls.pe=pefile.PE(str(cls.path));exe=pefile.PE(str(game/'Petz 5.exe'));exports={x.ordinal:x.name for x in exe.DIRECTORY_ENTRY_EXPORT.symbols};cls.imports={x.address:x.name or exports[x.ordinal] for lib in cls.pe.DIRECTORY_ENTRY_IMPORT for x in lib.imports};cls.md=Cs(CS_ARCH_X86,CS_MODE_32)
 def asm(self,a,b):return [f'{x.mnemonic} {x.op_str}' for x in self.md.disasm(self.pe.get_data(a,b-a),0x10000000+a)]
 def test_complete_bodies_identity_and_actual_goal_table(self):
  self.assertEqual(hashlib.sha256(self.path.read_bytes()).hexdigest(),SHA)
  for rva,(length,digest) in BODIES.items():
   with self.subTest(rva=hex(rva)):self.assertEqual(hashlib.sha256(self.pe.get_data(rva,length)).hexdigest(),digest)
  self.assertEqual(struct.unpack('<4I',self.pe.get_data(0x4824,16)),(0x100014f0,0x100025f0,0x10001490,0x100025e0))
  self.assertEqual(self.pe.get_data(0x6144,2),struct.pack('<H',20126))
  self.assertEqual(self.pe.get_data(0x6180,len(b'snowball_hitBySnowball\0')),b'snowball_hitBySnowball\0')
 def test_reaction_token_frame_exact_gates_and_captured_empty_getter(self):
  a=self.asm(0x21b0,0x23a1)
  self.assertIn('sub esp, 0x148',a);self.assertIn('cmp byte ptr [eax + 0x20], 1',a)
  self.assertIn('call dword ptr [edx + 0x47c]',a);self.assertEqual(a.count('call esi'),2)
  self.assertLess(a.index('mov esi, dword ptr [0x100043f8]'),a.index('mov eax, dword ptr [ebp + 0x3c68]'))
  self.assertIn('call dword ptr [edx + 0x10]',a)
  self.assertEqual(self.imports[0x100043f4],b'??0GoalToken@@QAE@HHV?$XTSmartPtr@PAVAlpoSprite@@@@0HHH@Z')
 def test_patch_snapshot_last_index_unsigned_cooldown_and_live_library(self):
  a=self.asm(0x23b0,0x2578)
  self.assertIn('sub esp, 0x1c',a);self.assertIn('call 0x10002a40',a)
  self.assertIn('mov ebp, dword ptr [0x10004424]',a);self.assertEqual(a.count('call ebp'),2)
  self.assertEqual(self.imports[0x10004424],b'timeGetTime')
  self.assertEqual(self.imports[0x10004400],b'?LoadDownloadedScripts@ScriptSprite@@QAE_NPBD_NPBVXLibraryList@@@Z')
  self.assertIn('mov dword ptr [edi + 0x3c8c], ebx',a);self.assertIn('mov dword ptr [edi + 0x3c90], esi',a)
  q=self.asm(0x2a40,0x2ba9);self.assertIn('sub esp, 0x10',q);self.assertIn('mov edi, dword ptr [0x10004370]',q);self.assertEqual(q.count('call edi'),2)
 def test_native_eh_tables_own_token_and_vectors_without_invented_catches(self):
  for address,count,table,expected in[
   (0x4da8,7,0x4dc8,'ffffffffb0350010ffffffffbb350010ffffffffc735001002000000d335001003000000df35001004000000ed35001002000000fe350010'),
   (0x4e00,3,0x4e20,'ffffffff2036001000000000283600100000000031360010'),
   (0x4e60,1,0x4e80,'ffffffff70360010')]:
   self.assertEqual(struct.unpack('<8I',self.pe.get_data(address,32)),(0x19930520,count,0x10000000+table,0,0,0,0,0));self.assertEqual(self.pe.get_data(table,count*8).hex(),expected)
  self.assertEqual(self.asm(0x3620,0x3628),['lea ecx, [ebp - 0x28]','jmp 0x10002860'])
  self.assertEqual(self.asm(0x3670,0x3678),['lea ecx, [ebp - 0x18]','jmp 0x10002860'])
 def test_execute_has_original_single_draw_and_retry_manager_reload(self):
  a=self.asm(0x25f0,0x26e1);self.assertEqual(a.count('call dword ptr [0x10004008]'),1)
  self.assertIn('cmp edx, 0x4b',a);self.assertIn('mov dword ptr [esi + 0x68], 0x1d9',a);self.assertIn('mov dword ptr [esi + 0x68], 0x1ca',a)
  self.assertEqual(a.count('mov ecx, dword ptr [edi + 0x3d50]'),2)
  self.assertIn('call dword ptr [edx + 0xc]',a);self.assertIn('call dword ptr [eax + 0x14]',a)

if __name__=='__main__':unittest.main()
