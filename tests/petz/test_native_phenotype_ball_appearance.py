import hashlib,os,struct,unittest
from tests.petz import test_native_breed_startup_values as evidence
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class PhenotypeBallAppearanceEvidence(unittest.TestCase):
 @classmethod
 def setUpClass(cls):evidence.NativeBreedStartupValuesTests.setUpClass();cls.audit=evidence.NativeBreedStartupValuesTests();cls.pe=cls.audit.exe
 def read(self,a,n):return self.pe.get_data(a-0x400000,n)
 def test_full_bodies_and_virtual_bindings(self):
  for a,n,digest,slot in [(0x486ba0,172,'241df84b60b9854af9ba4847a269444c6372ac88f47f703f0447fcde032392aa',0x18),(0x486c50,190,'98cc1ca30af10efcb24258be1840090df57aa5645c5bc7b4cffb189a93fac3d1',0x20)]:
   raw=self.read(a,n);self.assertEqual(hashlib.sha256(raw).hexdigest(),digest);instructions=list(self.audit.dis.disasm(raw,a));self.assertEqual(instructions[-1].mnemonic,'ret');self.assertEqual(instructions[-1].address+instructions[-1].size,a+n);self.assertEqual(struct.unpack('<I',self.read(0x5aa99c+slot,4))[0],a)
 def test_head_flags_tongue_child_and_argument_reload(self):
  self.assertEqual([self.read(0x5aaa9c+i*8,1)[0]for i in range(21)],[0,0,0,0,0,0,0,0,1,0,0,1,1,0,1,1,1,1,1,0,1]);self.assertEqual(struct.unpack('<I',self.read(0x5aa99c+0x1c,4))[0],0x486b70)
  instructions={i.address:(i.mnemonic,i.op_str)for i in self.audit.dis.disasm(self.read(0x486ba0,172),0x486ba0)}
  for a,value in {0x486bcb:('mov','eax, dword ptr [edi + ebx*4 + 0x74]'),0x486c22:('call','dword ptr [edx + 0x1c]'),0x486c2f:('mov','eax, dword ptr [esp + 0x18]'),0x486c35:('imul','eax, dword ptr [edi + 0x11900]'),0x486c3d:('idiv','dword ptr [edi + 0x118fc]')}.items():self.assertEqual(instructions[a],value)
if __name__=='__main__':unittest.main()
