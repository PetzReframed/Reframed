import os,struct,hashlib,unittest
from pathlib import Path
import pefile
from capstone import Cs,CS_ARCH_X86,CS_MODE_32
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'requires original game')
class AdoptionSpriteDestructionEvidence(unittest.TestCase):
 def test_complete_executable_body_wrapper_and_two_stage_unwind(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  self.assertEqual(hashlib.sha256(p.__data__).hexdigest(),'908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab')
  for start,end,digest in [(0x4dd290,0x4dd2b9,'a953e3c19dcb478439f5c0c224d7f69985a72679b6aa5317a653c8e1157f7ace'),(0x4dd2c0,0x4dd3f9,'4fe50f709b67e603c913adf28fa853dfdd1fb66dd9abd2c421f2802c1abfce11'),(0x59b810,0x59b83a,'c0e572a5c08494c5380877cb0ee033fc29826e213c268b40c2314c9594c93add'),(0x5df810,0x5df840,'d28d9e2566162108d50102ef300be6f3556813f25bd5f011f67532a8094bfa8a')]:self.assertEqual(hashlib.sha256(p.get_data(start-0x400000,end-start)).hexdigest(),digest)
  code={i.address:(i.mnemonic,i.op_str) for i in Cs(CS_ARCH_X86,CS_MODE_32).disasm(p.get_data(0xdd2c0,313),0x4dd2c0)}
  for a,v in [(0x4dd320,('mov','eax, dword ptr [0x66a59c]')),(0x4dd32d,('mov','ebp, dword ptr [0x5a70bc]')),(0x4dd333,('mov','edx, dword ptr [esi + 0x3d18]')),(0x4dd343,('mov','eax, dword ptr [0x66a59c]')),(0x4dd34e,('mov','eax, dword ptr [esi + 0x3d18]')),(0x4dd3c0,('push','0x4acbf0')),(0x4dd3c5,('push','2')),(0x4dd3cd,('push','0x10')),(0x4dd3d4,('call','0x594394')),(0x4dd3e3,('call','0x4a6bf0'))]:self.assertEqual(code[a],v)
  imports={x.address:x.name for lib in p.DIRECTORY_ENTRY_IMPORT for x in lib.imports};self.assertEqual(imports[0x5a70bc],b'DeleteObject')
  self.assertEqual(struct.unpack('<4I',p.get_data(0x1df830,16)),(0xffffffff,0x59b810,0,0x59b818))
 def test_environment_wrapper_calls_identical_body_head_and_allocator(self):
  root=Path(os.environ['PETZ_GAME_DIR']);p=pefile.PE(str(root/'Resource/Area/Adoption Center.env'));exe=pefile.PE(str(root/'Petz 5.exe'))
  self.assertEqual(hashlib.sha256(p.__data__).hexdigest(),'45470f0ea8ee6fce089dea9f974d9d0c94667debed0165b18df5728168b7d1e6')
  self.assertEqual(hashlib.sha256(p.get_data(0x2a80,44)).hexdigest(),'652edcde5866054efe4833cd0a578039d9c152c1f3f23bc33daa24d7bb277ab1')
  imports={x.address:x.ordinal for lib in p.DIRECTORY_ENTRY_IMPORT for x in lib.imports};exports={x.ordinal:x.address+0x400000 for x in exe.DIRECTORY_ENTRY_EXPORT.symbols}
  for slot,target in [(0x100054e4,0x4dd2c0),(0x10005340,0x4058d0),(0x10005354,0x463fe0)]:self.assertEqual(exports[imports[slot]],target)
  self.assertEqual(struct.unpack('<I',p.get_data(0x5e34,4))[0],0x10002a80)
