import hashlib,os,struct,unittest
from tests.petz import test_native_breed_startup_values as evidence
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class ChildRestorationEvidence(unittest.TestCase):
 @classmethod
 def setUpClass(cls):evidence.NativeBreedStartupValuesTests.setUpClass();cls.audit=evidence.NativeBreedStartupValuesTests();cls.pe=cls.audit.exe
 def read(self,a,n):return self.pe.get_data(a-0x400000,n)
 def test_complete_restore_vector_and_unwind(self):
  for a,n,h in [(0x4d1590,1202,'ac3893fcfbf4dc2d23212350978bfe32ce564994bba15639238c4f81c492117a'),(0x59acc0,42,'b519f7de66705fa871d0b88a0b5cb125f21fd5c66e065f9b5b5dec2bd88165a5'),(0x48fae0,159,'c44acf12fc1d299945d3a7cd7bfe13d1d2001a3fa4ae1524e30590575474a130'),(0x45b580,4,'f7e0208f5e988ae39c7a45dfddbd12921d02f9c3deb5695d4c534c8ab0ccdb0f'),(0x4db210,6,'a4ae91e3264ef3ed675d42b018652c5382b55000de1b6d7266981449c4f2d0d6')]:self.assertEqual(hashlib.sha256(self.read(a,n)).hexdigest(),h)
  instructions=list(self.audit.dis.disasm(self.read(0x4d1590,1202),0x4d1590));self.assertEqual(instructions[-1].address+instructions[-1].size,0x4d1a42);self.assertEqual(instructions[-1].mnemonic,'ret')
  h=struct.unpack('<8I',self.read(0x5ded30,32));self.assertEqual(h[:2],(0x19930520,6));self.assertEqual([struct.unpack('<2I',self.read(h[2]+i*8,8))for i in range(6)],[(0xffffffff,0x59acc0),(0,0),(1,0x59acc8),(1,0x59acd0),(0,0),(0,0x59acd8)])
  self.assertEqual(h[3],1);t=struct.unpack('<5I',self.read(h[4],20));self.assertEqual(t[:4],(1,3,4,1));self.assertEqual(struct.unpack('<4I',self.read(t[4],16)),(0,0x63abc0,0,0x4d19a7));self.assertEqual(self.read(0x63abc8,18),b'.?AW4ErrorType@@\0\0')
 def test_cleanup_receiver_age_and_capture_pins(self):
  c={i.address:(i.mnemonic,i.op_str)for i in self.audit.dis.disasm(self.read(0x4d1590,1202),0x4d1590)}
  for a,w in {0x4d15a8:('sub','esp, 0x54'),0x4d171c:('mov','dword ptr [ebp - 0x20], esi'),0x4d1801:('mov','dword ptr [ebp - 4], 0'),0x4d1924:('mov','dword ptr [ebp - 0x20], 0'),0x4d19a7:('mov','ecx, dword ptr [ebp - 0x20]'),0x4d19b2:('call','dword ptr [eax]'),0x4d19b8:('call','0x5942c0'),0x4d1846:('call','0x4db210'),0x4d1971:('mov','ebx, dword ptr [esi]')}.items():self.assertEqual(c[a],w)
  # The dependent-child tail clears ESI but not the saved cleanup receiver.
  self.assertEqual(c[0x4d199d],('xor','esi, esi'));self.assertEqual(c[0x4d199f],('mov','dword ptr [ebp - 0x1c], ebx'))
