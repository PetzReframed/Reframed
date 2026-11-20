import hashlib,os,unittest,struct
from pathlib import Path
import pefile
from capstone import Cs,CS_ARCH_X86,CS_MODE_32
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR for original evidence')
class NativeBallzMorphologyTests(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  raw=(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe').read_bytes()
  assert hashlib.sha256(raw).hexdigest()=='908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab'
  cls.pe=pefile.PE(data=raw)
 def read(self,a,n):return self.pe.get_data(a-0x400000,n)
 def test_whole_body_and_only_real_rounding_children(self):
  body=self.read(0x4545e0,807)
  self.assertEqual(hashlib.sha256(body).hexdigest(),'dc2d52fb2f94f2c7a6c3747adc5ccb9a11f2422934a604a9b74ea652295ca5de')
  ins=list(Cs(CS_ARCH_X86,CS_MODE_32).disasm(body,0x4545e0))
  self.assertEqual([i.op_str for i in ins if i.mnemonic=='call'],['0x45b320']*3+['0x594300']*2)
  self.assertEqual(ins[-1].mnemonic,'ret');self.assertEqual(ins[-1].op_str,'0xc')
 def test_scale_head_categories_and_captured_coordinate_order(self):
  self.assertEqual(self.read(0x454613,10).hex(),'33ff89442420897c2424')
  self.assertEqual(self.read(0x454624,4).hex(),'df6c2420')
  self.assertEqual(struct.unpack('<d',self.read(0x5a89e8,8))[0],.01)
  self.assertEqual(list(self.read(0x5aaa9c,21*8)[::8]),[0,0,0,0,0,0,0,0,1,0,0,1,1,0,1,1,1,1,1,0,1])
  self.assertEqual(self.read(0x4546f3,6).hex(),'db43fc8943f8')
  self.assertEqual(self.read(0x454710,5).hex(),'db038943fc')
  self.assertEqual(self.read(0x454796,2).hex(),'8b09')
if __name__=='__main__':unittest.main()
