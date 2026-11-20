import os,unittest,hashlib,struct
from pathlib import Path
import pefile
from capstone import Cs,CS_ARCH_X86,CS_MODE_32
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR for original evidence')
class NativeSurfacePlatformTests(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  raw=(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe').read_bytes();assert hashlib.sha256(raw).hexdigest()=='908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab';cls.pe=pefile.PE(data=raw)
 def read(self,a,n):return self.pe.get_data(a-0x400000,n)
 def test_whole_acquisition_body_and_platform_imports(self):
  self.assertEqual(hashlib.sha256(self.read(0x43d970,580)).hexdigest(),'0135249cc81530d0719230554f84f9a34c75f233fd003965a3c2a624af6f7732')
  imports={i.address:i.name for e in self.pe.DIRECTORY_ENTRY_IMPORT for i in e.imports}
  for address,name in [(0x5a7090,b'CreateCompatibleBitmap'),(0x5a704c,b'CreateDIBSection'),(0x5a71d4,b'GetLastError')]:self.assertEqual(imports[address],name)
 def test_error_text_and_captured_dib_import(self):
  for address,text in [(0x63e4c4,b'CreateCompatibleBitmap'),(0x63e488,b'CreateDIBSection'),(0x63e46c,b'CreateDIBSection (Hi Color)')]:self.assertEqual(self.read(address,64).split(b'\0')[0],text)
  ins={i.address:(i.mnemonic,i.op_str) for i in Cs(CS_ARCH_X86,CS_MODE_32).disasm(self.read(0x43d970,580),0x43d970)}
  self.assertEqual(ins[0x43da5d],('mov','edi, dword ptr [0x5a704c]'));self.assertEqual(ins[0x43da76],('call','edi'));self.assertEqual(ins[0x43db1e],('call','edi'))
  self.assertEqual(ins[0x43db92],('mov','ax, word ptr [0x662cbe]'))
 def test_remaining_screen_companion_is_table_precomputation(self):
  self.assertEqual(hashlib.sha256(self.read(0x464790,219)).hexdigest(),'6bd5bd07d031f78af5a99ffdc7a9ec854299e5f673ac22f42eee7adbe3315ec4')
  calls=[i.op_str for i in Cs(CS_ARCH_X86,CS_MODE_32).disasm(self.read(0x464790,219),0x464790) if i.mnemonic=='call']
  self.assertIn('0x464870',calls);self.assertIn('0x469880',calls)
if __name__=='__main__':unittest.main()
