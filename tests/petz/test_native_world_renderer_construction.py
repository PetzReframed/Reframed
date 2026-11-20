import os,unittest,hashlib,struct
from pathlib import Path
import pefile
from capstone import Cs,CS_ARCH_X86,CS_MODE_32
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR for original evidence')
class NativeWorldRendererConstructionTests(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  raw=(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe').read_bytes();assert hashlib.sha256(raw).hexdigest()=='908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab';cls.pe=pefile.PE(data=raw)
 def read(self,a,n):return self.pe.get_data(a-0x400000,n)
 def test_complete_constructor_and_vector_children(self):
  for a,n,h in [(0x48daa0,367,'54e4a4ef4ed33124147e1df0f50879c76ab90224b73e3e0b736352bb7539288b'),(0x48d270,43,'5bccead4b5616385932eed417dbc23018146ff1b01d547088fd0cca79c2c13c0'),(0x4cf360,43,'66c1c42bc36bd47e678bb9db5e2af8db26c74ffd987e93d75c1b9affe311c320')]:self.assertEqual(hashlib.sha256(self.read(a,n)).hexdigest(),h)
 def test_petznew_is_calloc_and_native_failure(self):
  self.assertEqual(hashlib.sha256(self.read(0x463ff0,132)).hexdigest(),'7531abfbe328f58773fc49c1b808ca8ba3fac829c8f28e4a0b5f728bf50563d8')
  imports={i.address:i.name for e in self.pe.DIRECTORY_ENTRY_IMPORT for i in e.imports};self.assertEqual(imports[0x5a73fc],b'calloc')
 def test_six_stage_unwind_and_actual_global_publication(self):
  self.assertEqual(struct.unpack('<12I',self.read(0x5daf48,48)),(0xffffffff,0x5973f0,0xffffffff,0x5973f8,1,0x597403,1,0x59740b,3,0x597416,3,0x59741e))
  for a,n,target in [(0x5973f0,8,'0x482160'),(0x5973f8,11,'0x47c210'),(0x597403,8,'0x482160'),(0x59740b,11,'0x47c210'),(0x597416,8,'0x482160'),(0x59741e,11,'0x47c210')]:
   ins=list(Cs(CS_ARCH_X86,CS_MODE_32).disasm(self.read(a,n),a));self.assertEqual((ins[-1].mnemonic,ins[-1].op_str),('jmp',target))
  ins={i.address:(i.mnemonic,i.op_str) for i in Cs(CS_ARCH_X86,CS_MODE_32).disasm(self.read(0x4f1f0f,105),0x4f1f0f)}
  self.assertEqual(ins[0x4f1f0f],('push','0xbc'));self.assertEqual(ins[0x4f1f3b],('call','0x48daa0'));self.assertEqual(ins[0x4f1f52],('mov','dword ptr [0x668e30], eax'));self.assertEqual(ins[0x4f1f72],('call','0x48dd40'))
if __name__=='__main__':unittest.main()
