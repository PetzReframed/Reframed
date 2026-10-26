import hashlib,os,struct,unittest
from pathlib import Path
import capstone,pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class CatStalkingEvidence(unittest.TestCase):
 def test_full_body_descriptor_and_random_read_order(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));read=lambda a,n:p.get_data(a-0x400000,n);raw=read(0x4f6890,1276)
  self.assertEqual(hashlib.sha256(raw).hexdigest(),'11e4f92bf82a76519cd59dda7e94925f9a184e437202b67dcba0b240c368a55b')
  self.assertEqual(struct.unpack('<I',read(0x5bdd64,4))[0],0x4f6890)
  d=capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32);code={i.address:(i.mnemonic,i.op_str) for i in d.disasm(raw,0x4f6890)}
  pins={0x4f68e7:('call','0x480330'),0x4f6928:('mov','edx, dword ptr [ecx + 0x49cc]'),0x4f69b8:('mov','dword ptr [esp + 0x40], edi'),0x4f6a4d:('mov','edi, dword ptr [0x5a73a8]'),0x4f6aab:('mov','edi, dword ptr [0x5a73a8]'),0x4f6c29:('call','0x490a60'),0x4f6c9c:('mov','ecx, dword ptr [esi]'),0x4f6c9e:('mov','edx, dword ptr [esi + 0x4adc]'),0x4f6cc4:('movsx','eax, word ptr [edx + 0x3694]'),0x4f6d06:('cmp','eax, 2'),0x4f6d0c:('mov','dword ptr [esi + 0x4b68], ecx')}
  for at,want in pins.items():self.assertEqual(code[at],want)
 def test_percentage_draws_preserve_shared_rng_and_thresholds(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));raw=p.get_data(0x4f6890-0x400000,1276);d=capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32);code={i.address:(i.mnemonic,i.op_str) for i in d.disasm(raw,0x4f6890)}
  for at in[0x4f6a58,0x4f6b43,0x4f6b89,0x4f6bb1,0x4f6d14]:self.assertEqual(code[at],('call','edi'));self.assertEqual(code[at+2],('sar','eax, 2'))
  for at,val in[(0x4f6a65,'0x32'),(0x4f6b50,'0x19'),(0x4f6b96,'0x5a'),(0x4f6bbe,'0x50'),(0x4f6d21,'0x32')]:self.assertEqual(code[at],('cmp','edx, '+val))
