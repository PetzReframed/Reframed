import os,unittest,hashlib,struct
from pathlib import Path
import pefile
from capstone import Cs,CS_ARCH_X86,CS_MODE_32
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR for original evidence')
class NativeAreaMediaTransitionTests(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  raw=(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe').read_bytes();assert hashlib.sha256(raw).hexdigest()=='908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab';cls.pe=pefile.PE(data=raw)
 def read(self,a,n):return self.pe.get_data(a-0x400000,n)
 def test_whole_transition_and_media_selection(self):
  for a,n,h in [(0x4ad7c0,535,'5e10a25316f4bdedc9ea1622d7d5c836ebca4314dcd0416cd2e4dc5afdce4375'),(0x4ada10,118,'4f9898c3da28d27a51966ba87673a93acc0cd0be5826689c794e377b0675f8a9')]:self.assertEqual(hashlib.sha256(self.read(a,n)).hexdigest(),h)
  for a,targets in [(0x4ad9d8,(0x4ad7fc,0x4ad80a,0x4ad81c,0x4ad82a)),(0x4ad9e8,(0x4ad869,0x4ad877,0x4ad889,0x4ad897)),(0x4ad9f8,(0x4ad947,0x4ad955,0x4ad963,0x4ad975)),(0x4ada88,(0x4ada25,0x4ada31,0x4ada3d,0x4ada49))]:self.assertEqual(struct.unpack('<4I',self.read(a,16)),targets)
 def test_float_thresholds_renderer_store_and_unrecovered_bitmap_boundary(self):
  self.assertEqual(struct.unpack('<2f',self.read(0x5a9590,8)),(0.,1.))
  ins={i.address:(i.mnemonic,i.op_str) for i in Cs(CS_ARCH_X86,CS_MODE_32).disasm(self.read(0x4ad7c0,535),0x4ad7c0)}
  for address,pair in [(0x4ad922,('test','ah, 1')),(0x4ad9a8,('test','ah, 0x41')),(0x4ad9c3,('fld','dword ptr [esi + 0x9cc]')),(0x4ad9c9,('mov','eax, dword ptr [0x668e30]')),(0x4ad9ce,('fstp','dword ptr [eax + 0xb8]'))]:self.assertEqual(ins[address],pair)
  child={i.address:(i.mnemonic,i.op_str) for i in Cs(CS_ARCH_X86,CS_MODE_32).disasm(self.read(0x4ada10,118),0x4ada10)}
  self.assertEqual(child[0x4ada5a],('call','0x48df40'));self.assertEqual(child[0x4ada5f],('mov','eax, dword ptr [esi + 0x6a4]'))
 def test_cloud_completion_returns_before_renderer_store(self):
  ins={i.address:(i.mnemonic,i.op_str) for i in Cs(CS_ARCH_X86,CS_MODE_32).disasm(self.read(0x4ad7c0,535),0x4ad7c0)}
  for a,pair in [(0x4ad81c,('mov','dword ptr [esi + 0x9cc], ebx')),(0x4ad822,('mov','dword ptr [esi + 0x6a4], ecx')),(0x4ad83c,('mov','byte ptr [esi + 0x9c9], bl')),(0x4ad842,('call','0x4ada10')),(0x4ad847,('mov','dword ptr [esi + 0x9c4], ebx')),(0x4ad84d,('mov','dword ptr [esi + 0x9c0], ebx')),(0x4ad855,('ret','')),(0x4ad8bc,('ret','')),(0x4ad8c5,('je','0x4ad9d4'))]:self.assertEqual(ins[a],pair)
if __name__=='__main__':unittest.main()
