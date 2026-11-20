import hashlib,os,struct,unittest
from tests.petz import test_native_breed_startup_values as evidence
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class PhenotypeMixFurEvidence(unittest.TestCase):
 @classmethod
 def setUpClass(cls):evidence.NativeBreedStartupValuesTests.setUpClass();cls.audit=evidence.NativeBreedStartupValuesTests();cls.pe=cls.audit.exe
 def read(self,a,n):return self.pe.get_data(a-0x400000,n)
 def test_complete_core_bodies_and_bindings(self):
  for a,n,digest,slot in [(0x488470,498,'add7c5ae7cb9603b3f15575659fb0735a8cbd8b8641118dda809e5ce16abc69d',0x54),(0x488670,473,'ce44389edcc71f5364ab97f1bb8a02ff26ea235f1b538cebd22f3fbbdf895bf8',0x6c),(0x488a60,295,'bda426581d3b2fb7e0f50f228236eaf32b18c6e78a93b478284d2fcd93ead2c3',0x70)]:
   raw=self.read(a,n);self.assertEqual(hashlib.sha256(raw).hexdigest(),digest);instructions=list(self.audit.dis.disasm(raw,a));self.assertEqual(instructions[-1].mnemonic,'ret');self.assertEqual(instructions[-1].address+instructions[-1].size,a+n);self.assertEqual(struct.unpack('<I',self.read(0x5aa99c+slot,4))[0],a);self.assertFalse(any('fs:'in i.op_str for i in instructions))
 def test_core_children_and_no_random_calls(self):
  instructions=list(self.audit.dis.disasm(self.read(0x488670,473),0x488670));self.assertEqual([i.op_str for i in instructions if i.mnemonic=='call'],['dword ptr [eax + 0x54]','dword ptr [edx + 0x54]','dword ptr [edx + 0x20]','dword ptr [edx + 0x20]','dword ptr [eax + 0x70]','0x46e870','dword ptr [edx + 0x78]','dword ptr [eax + 0x7c]'])
  for a,n,digest in [(0x46b940,19,'1df5e3ddc6db51b22dd7db0c0ecd9139bc7bffe19f68b41f3e62ad80f65092ec'),(0x46b960,15,'4b41820fdd4cacc31fdafc95f007d1a62cfae85cf94274ba197705bfe07ad46b')]:
   self.assertEqual(hashlib.sha256(self.read(a,n)).hexdigest(),digest);instructions=list(self.audit.dis.disasm(self.read(a,n),a));self.assertFalse(any(i.mnemonic=='call'for i in instructions));self.assertEqual(instructions[-1].address+instructions[-1].size,a+n)
if __name__=='__main__':unittest.main()
