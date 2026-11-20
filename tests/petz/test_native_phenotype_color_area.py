import hashlib,os,struct,unittest
from tests.petz import test_native_breed_startup_values as evidence
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class PhenotypeColorAreaEvidence(unittest.TestCase):
 @classmethod
 def setUpClass(cls):evidence.NativeBreedStartupValuesTests.setUpClass();cls.audit=evidence.NativeBreedStartupValuesTests();cls.pe=cls.audit.exe
 def read(self,a,n):return self.pe.get_data(a-0x400000,n)
 def test_complete_wrapper_preservation_and_binding(self):
  for a,n,digest in [(0x488de0,73,'27b8dbb80940f3bd549c4da95cf3f1e0c275e12ffcd3b25b3c22fe8171a92302'),(0x46b970,257,'72400916ca2c65d7b551d5f4e3d5b5fc181a32e382139ec3a7c419a6e9af3b5d')]:
   raw=self.read(a,n);self.assertEqual(hashlib.sha256(raw).hexdigest(),digest);instructions=list(self.audit.dis.disasm(raw,a));self.assertEqual(instructions[-1].mnemonic,'ret');self.assertEqual(instructions[-1].address+instructions[-1].size,a+n);self.assertFalse(any('fs:'in i.op_str for i in instructions))
  self.assertEqual(struct.unpack('<I',self.read(0x5aa99c+0x5c,4))[0],0x488de0)
  body=list(self.audit.dis.disasm(self.read(0x46b970,257),0x46b970));self.assertEqual([i.op_str for i in body if i.mnemonic=='call'],['0x463ff0','0x46c830','0x463fe0','0x46c830'])
 def test_pair_constructor_fullbody(self):
  self.assertEqual(hashlib.sha256(self.read(0x46c830,70)).hexdigest(),'63a7784c45644e4f233736eb0ad14a518642f547e732f2801eb5698e5ad78272')
  raw=self.read(0x46c830,70);instructions=list(self.audit.dis.disasm(raw,0x46c830));self.assertEqual(instructions[-1].address+instructions[-1].size,0x46c876);self.assertFalse(any(i.mnemonic=='call'for i in instructions));self.assertEqual(raw[:4],bytes.fromhex('8b542404'));self.assertEqual(raw[-3:],bytes.fromhex('c20800'))
if __name__=='__main__':unittest.main()
