import os,unittest,hashlib,struct
from pathlib import Path
import pefile
from capstone import Cs,CS_ARCH_X86,CS_MODE_32
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR for original evidence')
class NativeWorldCursorTests(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  raw=(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe').read_bytes();assert hashlib.sha256(raw).hexdigest()=='908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab';cls.pe=pefile.PE(data=raw)
 def read(self,a,n):return self.pe.get_data(a-0x400000,n)
 def test_complete_constructor_init_and_position_bodies(self):
  for a,n,h in [(0x45e970,71,'0202e13f21ae9c07b44d990141e679b520182fd950fa82eedf2128cababa8164'),(0x45ea00,227,'b92a4b82eb1dddc941a523cda11fb9d92c613b6f3fc39d925abd458c94abdd46'),(0x4ba950,27,'2efdf66310e218828f2a74c35181e2a80aefe0c9e8012cab93fdc65d3c4d8afd')]:self.assertEqual(hashlib.sha256(self.read(a,n)).hexdigest(),h)
  calls=[i.op_str for i in Cs(CS_ARCH_X86,CS_MODE_32).disasm(self.read(0x45ea00,227),0x45ea00) if i.mnemonic=='call']
  self.assertEqual(calls,['0x463ff0','0x48d4d0','0x48d650'])
  position=list(Cs(CS_ARCH_X86,CS_MODE_32).disasm(self.read(0x4ba950,27),0x4ba950))
  self.assertEqual([i.op_str for i in position if i.mnemonic=='call'],['0x4a80a0'])
  self.assertEqual([(i.mnemonic,i.op_str) for i in position[-3:]],[('mov','eax, esi'),('pop','esi'),('ret','0xc')])
 def test_input_queue_reset_complete_body(self):
  self.assertEqual(hashlib.sha256(self.read(0x45f0f0,82)).hexdigest(),'d897aacd7bc053b94cf5f4117da4ee31946c4d241df074d9d61b260e7736e280')
 def test_all_command_rows_have_bounded_terminators_and_expected_endpoints(self):
  rows=[struct.unpack('<30i',self.read(0x63fea0+i*120,120)) for i in range(23)]
  self.assertEqual([r.index(-1) for r in rows],[7,5,5,5,7,7,8,5,6,6,15,21,6,6,9,17,12,17,22,25,20,8,8])
  self.assertEqual([(r[0],r[r.index(-1)-1]) for r in rows],[(0,5),(5,0),(0,4),(4,0),(0,6),(6,0),(0,1),(1,0),(0,2),(2,0),(2,2),(2,2),(2,3),(3,2),(3,3),(0,0),(0,0),(4,4),(4,4),(4,4),(4,4),(0,7),(7,0)])
if __name__=='__main__':unittest.main()

