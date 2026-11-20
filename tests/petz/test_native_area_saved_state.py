import os,struct,unittest
from pathlib import Path
from hashlib import sha256
import pefile
from capstone import Cs,CS_ARCH_X86,CS_MODE_32

@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'requires original game')
class AreaSavedStateEvidence(unittest.TestCase):
 def test_full_static_initializers_guarded_destructors_and_crt_registration(self):
  e=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  for a,n,h in [(0x4acd20,51,'a1c1da98fe72d4f0d1b196b42fc4e76317a6ac2837b834f8b436ab3126b9975c'),(0x4acd60,90,'b9310792b110a107a775177935b64b953da8b60e681e85c250b50bd7d4818bd8'),(0x4acdc0,51,'874cfbaf5decf333460a97c62da8d57da4f8efd7ae3c3b8cb75d2e8787d46a36'),(0x4ace00,90,'47158f0847ef21e86e0dabc6e81a0f64dfc06cf535891f401832a37fa6fb9f0a')]:self.assertEqual(sha256(e.get_data(a-0x400000,n)).hexdigest(),h)
  self.assertEqual(e.get_memory_mapped_image()[0x26a0dc:0x26a11c],bytes(0x40))
  self.assertEqual(struct.unpack('<II',e.get_data(0x239a64,8)),(0x4acd20,0x4acdc0))
  self.assertEqual(struct.unpack('<I',e.get_data(0x1b57ec+8,4))[0],0x4929b0)
  ins={i.address:(i.mnemonic,i.op_str)for i in Cs(CS_ARCH_X86,CS_MODE_32).disasm(e.get_data(0xacd60,90),0x4acd60)}
  for a,expected in [(0x4acd6d,('mov','esi, dword ptr [0x66a0e8]')),(0x4acd75,('mov','eax, dword ptr [0x66a0ec]')),(0x4acd7a,('mov','byte ptr [0x66a0dc], cl')),(0x4acd91,('call','dword ptr [edx + 8]')),(0x4acd9a,('mov','esi, dword ptr [0x66a0e8]')),(0x4acdae,('mov','dword ptr [0x66a0e8], 0'))]:self.assertEqual(ins[a],expected)
