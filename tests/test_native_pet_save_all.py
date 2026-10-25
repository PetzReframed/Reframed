import hashlib, os, struct, unittest
from pathlib import Path
import pefile
from capstone import Cs, CS_ARCH_X86, CS_MODE_32
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'original executable required')
class PetSaveAllEvidence(unittest.TestCase):
 def test_complete_save_preparation_and_save_all(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  for address,size,digest in [(0x4d9f00,0x1ec,'44cedf27982747c7205aa2ce28d04c272424aeb68f4592ddfc32ccc2fcc6bf0a'),(0x4da0f0,0x1ce,'bea2a6a7692c004b1980003f5ebb413be79b6494ec6bc3831e2f90fae4e04fd7')]:
   self.assertEqual(hashlib.sha256(p.get_data(address-0x400000,size)).hexdigest(),digest)
  imports={i.address:i.name for d in p.DIRECTORY_ENTRY_IMPORT for i in d.imports}
  for address,name in [(0x5a740c,b'time'),(0x5a742c,b'difftime'),(0x5a7198,b'CreateDirectoryA')]:self.assertEqual(imports[address],name)
  self.assertEqual(p.get_data(0x24906c,15),b'\\Adopted Petz\\\0')
  self.assertEqual(struct.unpack('<d',p.get_data(0x1b9db0,8))[0],1.1574074074074073e-5)
 def test_live_count_reload_and_non_synchronizing_save_arguments(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  code={i.address:(i.mnemonic,i.op_str) for i in Cs(CS_ARCH_X86,CS_MODE_32).disasm(p.get_data(0xda0f0,0x1ce),0x4da0f0)}
  for address,pair in [(0x4da139,('mov','dl, byte ptr [eax + 0x5bbb2]')),(0x4da149,('push','0')),(0x4da150,('call','0x4d9d20')),(0x4da155,('mov','ecx, dword ptr [0x66aa04]')),(0x4da1a7,('call','0x41e140')),(0x4da229,('call','0x41b3a0'))]:self.assertEqual(code[address],pair)

 def test_history_snapshot_complete_body_original_leak_and_owned_destruction(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  body=p.get_data(0xee750,0x18d)
  self.assertEqual(hashlib.sha256(body).hexdigest(),'aa7f5c933e48c111f1dbd565b83c773095e3ba0c7aa603ddea9006c638b1e51f')
  code={i.address:(i.mnemonic,i.op_str) for i in Cs(CS_ARCH_X86,CS_MODE_32).disasm(body,0x4ee750)}
  self.assertEqual(code[0x4ee7ae],('cmp','eax, 0xa'))
  self.assertEqual(code[0x4ee7cb],('call','dword ptr [0x5a7388]'))
  self.assertEqual(code[0x4ee7d4],('push','0x28'))
  self.assertFalse(any(a>=0x4ee7ab and a<0x4ee7d4 and op==('call','0x463fe0') for a,op in code.items()))
  self.assertEqual(hashlib.sha256(p.get_data(0xee490,0xdb)).hexdigest(),'9c91827e3ab90f4a6f7a24a2e49317b896b795a183e5b8cc0501d3927dff2dbb')
  destroy={i.address:(i.mnemonic,i.op_str) for i in Cs(CS_ARCH_X86,CS_MODE_32).disasm(p.get_data(0xee490,0xdb),0x4ee490)}
  self.assertEqual(destroy[0x4ee539],('call','0x463fe0'))
  self.assertEqual(hashlib.sha256(p.get_data(0x19c450,11)).hexdigest(),'215dc240d7ba68a191031bcea2a7eec6b4588b41fc43f9f41f9158ba921160a1')
