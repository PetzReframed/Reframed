import os,struct,unittest
from pathlib import Path
from hashlib import sha256
import pefile
from capstone import Cs,CS_ARCH_X86,CS_MODE_32
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'requires original binaries')
class ApplicationConstructionEvidence(unittest.TestCase):
 def test_complete_constructor_destructor_and_crt_registration(self):
  pe=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));read=lambda a,n:pe.get_data(a-0x400000,n)
  for a,n,h in [(0x402190,22,'b8f786193932021e0290f65d3ec0ca90b8f2a78b8d9550f3781f77aff9611963'),(0x4021b0,10,'8fef63352776daf1221e2ba2d660c7f0598025089cd3de5bdc31ed317bdd69ad'),(0x402430,145,'6a04df72ccece6172375e98664e61cee4c8ffe0deb8f1b388a35e1d2be87ca9d'),(0x4024d0,153,'daec22a816914c54c9d1a22590c9ac41aa7e4460acf59efeedaa0738d8fb23b4')]:self.assertEqual(sha256(read(a,n)).hexdigest(),h)
  self.assertEqual(struct.unpack('<I',read(0x63803c,4))[0],0x402190)
  self.assertEqual(read(0x6587c0,0x48),bytes(0x48))
  self.assertEqual(struct.unpack('<iI',read(0x5d79e8,8)),(-1,0x5946e0))
  self.assertEqual(struct.unpack('<iIiI',read(0x5d7a10,16)),(-1,0x594700,0,0x594708))
  # The next independent global starts at658808, beyond the application's44 flag/padding.
  self.assertEqual(read(0x4020fb,5),bytes.fromhex('a308886500'))
 def test_application_controller_is_not_shell_and_world_update_fetches_shell(self):
  pe=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));read=lambda a,n:pe.get_data(a-0x400000,n)
  instructions=list(Cs(CS_ARCH_X86,CS_MODE_32).disasm(read(0x402913,0x34),0x402913))
  self.assertEqual([(i.mnemonic,i.op_str)for i in instructions if i.address in [0x402913,0x40292e,0x402944]], [('push','4'),('call','0x4f1fe0'),('mov','dword ptr [esi + 0x1c], eax')])
  self.assertEqual(read(0x4f1fee,7),bytes.fromhex('c74500b4dc5b00'))
  instruction=next(Cs(CS_ARCH_X86,CS_MODE_32).disasm(read(0x4f3578,5),0x4f3578));self.assertEqual((instruction.mnemonic,instruction.op_str),('call','0x4783f0'))
  self.assertEqual(read(0x4f357d,2),bytes.fromhex('8bf0'))
  imports={s.address:s.name for d in pe.DIRECTORY_ENTRY_IMPORT for s in d.imports};self.assertEqual(imports[0x5a71f8],b'GetCurrentThreadId')

if __name__=='__main__':unittest.main()
