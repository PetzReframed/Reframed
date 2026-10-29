"""Original WatchSnowman bodies, including the two incompatible stable tests."""
import hashlib
import os
from pathlib import Path
import struct
import unittest
import pefile
from capstone import Cs,CS_ARCH_X86,CS_MODE_32
class WatchSnowmanSource(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  path=Path(os.environ.get('PETZ_GAME_DIR',r'D:\Others\Petz 5'))/'Resource/Area/Snow Scene.env'
  if not path.is_file():raise unittest.SkipTest('Original Snow Scene.env required')
  cls.pe=pefile.PE(str(path));cls.md=Cs(CS_ARCH_X86,CS_MODE_32)
 def asm(self,a,b):return[f'{i.mnemonic} {i.op_str}' for i in self.md.disasm(self.pe.get_data(a,b-a),0x10000000+a)]
 def test_complete_filter_execute_and_descriptor_slots(self):
  for a,n,d in[(0x4620,571,'7b8e0cf3f43a3fa2c76290096b4eefd6eba47801d44ff4d1b00b9921e476a390'),(0x4860,298,'67ab54532ab0d5a04fad057194e8bdef0eebef616ef93a9203f6d23b9cd24399')]:self.assertEqual(hashlib.sha256(self.pe.get_data(a,n)).hexdigest(),d)
  self.assertEqual(struct.unpack('<4I',self.pe.get_data(0x88c0,16)),(0x10003470,0x10004860,0x10003410,0x10004620))
 def test_filter_preserves_two_calls_same_argument_different_required_values(self):
  a=self.asm(0x473a,0x4764)
  self.assertEqual(a,['mov edx, dword ptr [esi]','push 2','mov ecx, esi','call dword ptr [edx + 0x18c]','cmp eax, 0x2e','jne 0x10004844','mov eax, dword ptr [esi]','push 2','mov ecx, esi','call dword ptr [eax + 0x18c]','cmp eax, 0x2f','jne 0x10004844'])
  allasm=self.asm(0x4620,0x485b);self.assertIn('sub esp, 0x10',allasm);self.assertEqual(allasm.count('call esi'),3);self.assertEqual(allasm.count('call ebp'),2)
  self.assertEqual(struct.unpack('<8I',self.pe.get_data(0xa2d0,32)),(0x19930520,2,0x1000a2f0,0,0,0,0,0));self.assertEqual(self.pe.get_data(0xa2f0,16).hex(),'ffffffff206d0010ffffffff296d0010')
 def test_execute_first_row_retry_and_original_one_draw_after_alert(self):
  a=self.asm(0x4860,0x498a);self.assertIn('mov edx, dword ptr [ecx + 0x14]',a);self.assertIn('mov dword ptr [edx + 0x34], ebp',a)
  self.assertEqual(a.count('call dword ptr [0x10007014]'),1);self.assertLess(a.index('call dword ptr [edx + 0x6c0]'),a.index('call dword ptr [0x10007014]'))
  self.assertIn('mov dword ptr [esi + 0x68], 0xfffffffc',a);self.assertIn('mov dword ptr [esi + 0x68], 0x1cd',a)
if __name__=='__main__':unittest.main()
