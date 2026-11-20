import os,unittest,hashlib,struct
from pathlib import Path
import pefile
from capstone import Cs,CS_ARCH_X86,CS_MODE_32
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR for original evidence')
class NativeApplicationUpdateTests(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  raw=(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe').read_bytes();assert hashlib.sha256(raw).hexdigest()=='908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab';cls.pe=pefile.PE(data=raw)
 def read(self,a,n):return self.pe.get_data(a-0x400000,n)
 def test_complete_bodies(self):
  for address,size,digest in [(0x402f30,114,'be1b4428dd5fed6d7204045778d5c6f5b2ff9ecbf0a80bebbb9eff54c1d23cf4'),(0x403370,534,'ea95e2a21251063e86d18ff3f1c9f0d89e38f6499a46dd6f69b2aea614fe47de'),(0x43e220,369,'9e4cb853bb81fb5b9c840fd720e533ab2df4eab2730f72dd3d68ed14ca664ec9'),(0x43e3a0,106,'1c17e5d4d94dfd1172e908d60c89520f9dc75ecb77cc7b0097bcd69eabdc6d5a')]:self.assertEqual(hashlib.sha256(self.read(address,size)).hexdigest(),digest)
 def test_wrapper_calls_and_typed_error_cleanup(self):
  instructions=list(Cs(CS_ARCH_X86,CS_MODE_32).disasm(self.read(0x402f30,114),0x402f30))
  self.assertEqual([i.op_str for i in instructions if i.mnemonic=='call'],['0x403370','0x43e220','0x4f3550','0x43e3a0','0x5942c0'])
  self.assertEqual(struct.unpack('<5I',self.read(0x5d7ab8,20)),(0,0,1,1,0x5d7ad0))
  self.assertEqual(struct.unpack('<4I',self.read(0x5d7ad0,16)),(0,0x63abc0,0,0x402f93))
  self.assertEqual(self.read(0x63abc8,32).split(b'\0')[0],b'.?AW4ErrorType@@')
 def test_platform_boundaries_are_original_win32_imports(self):
  imports={i.address:i.name for e in self.pe.DIRECTORY_ENTRY_IMPORT for i in e.imports}
  for address,name in [(0x5a7550,b'GetCursorPos'),(0x5a7554,b'ClientToScreen'),(0x5a75f4,b'GetClientRect'),(0x5a7558,b'OffsetRect'),(0x5a756c,b'IsWindow'),(0x5a75f8,b'GetDC'),(0x5a7600,b'ReleaseDC')]:self.assertEqual(imports[address],name)
if __name__=='__main__':unittest.main()
