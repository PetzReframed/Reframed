import os,unittest,hashlib,struct
from pathlib import Path
import pefile
from capstone import Cs,CS_ARCH_X86,CS_MODE_32
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR for original evidence')
class ScreenSurfaceEvidence(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  raw=(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe').read_bytes();assert hashlib.sha256(raw).hexdigest()=='908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab';cls.pe=pefile.PE(data=raw)
 def read(self,a,n):return self.pe.get_data(a-0x400000,n)
 def test_complete_bodies(self):
  for a,n,h in [(0x464790,219,'6bd5bd07d031f78af5a99ffdc7a9ec854299e5f673ac22f42eee7adbe3315ec4'),(0x464870,806,'9f87342fe83d48a9f788837bab163f668a5431fcc51803cdd0c91b7afb9a0182'),(0x469880,192,'ad1ecccd7c5d32bbbdd15fe88477d21b03bed0594c8094b569b1c1eba3280b09'),(0x469730,200,'bb2211291910512d6e76b5670b66b00582da8ab6c6fb2deac751e0ddb055d68a'),(0x464ba0,21,'7d9447b81866e34b7fb8562a3bba977601cabd5442d3c60ca4dd4465a1153dda'),(0x464bc0,62,'9b82e1e16a2231c58cc1a224921df65e8544be7d8409f9b2d0634d6f686d27ac'),(0x464190,27,'2299d6a893fc8a232e7815e8688d864e58c630b91e8b974e3bd8f1e985398709'),(0x464270,26,'dc9ce4a6ae2f304a7a0e9a8eb6ccce164e4d4bbaf3a417a5d1c6d1b18eb944a3')]:self.assertEqual(hashlib.sha256(self.read(a,n)).hexdigest(),h)
 def test_imports_stride_and_initialization_order(self):
  imports={i.address:i.name for entry in self.pe.DIRECTORY_ENTRY_IMPORT for i in entry.imports}
  self.assertEqual(imports[0x5a7400],b'floor');self.assertEqual(imports[0x5a73a8],b'rand')
  self.assertEqual(struct.unpack('<I',self.read(0x5aa35c,4))[0],0x45b520);self.assertEqual(self.read(0x45b520,4),bytes.fromhex('8b411cc3'))
  self.assertEqual(self.read(0x4098f0,1),b'\xc3')
  instructions={i.address:(i.mnemonic,i.op_str) for i in Cs(CS_ARCH_X86,CS_MODE_32).disasm(self.read(0x464790,219),0x464790)}
  self.assertEqual(instructions[0x4647a2],('call','0x464870'));self.assertEqual(instructions[0x4647a7],('mov','byte ptr [0x66561c], 1'))
  self.assertEqual(instructions[0x464813],('movsx','bx, byte ptr [ebx + esi]'))
  self.assertEqual(instructions[0x46482c],('movsx','bx, byte ptr [ebx + esi - 1]'))
if __name__=='__main__':unittest.main()
