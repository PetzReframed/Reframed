import hashlib,os,unittest
from tests.petz import test_native_breed_startup_values as evidence
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class FurWritingEvidence(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  evidence.NativeBreedStartupValuesTests.setUpClass();cls.audit=evidence.NativeBreedStartupValuesTests();cls.pe=cls.audit.exe
 def read(self,a,n):return self.pe.get_data(a-0x400000,n)
 def test_complete_body_imports_and_no_unwind(self):
  raw=self.read(0x46b680,411);self.assertEqual(hashlib.sha256(raw).hexdigest(),'72879e680fed966c5077851e36d988ff5e24c6c85da454e32465d9ebd6dcea01')
  rows=list(self.audit.dis.disasm(raw,0x46b680));self.assertEqual(rows[-1].address+rows[-1].size,0x46b81b);self.assertEqual((rows[-1].mnemonic,rows[-1].op_str),('ret','4'));self.assertFalse(any('fs:'in i.op_str for i in rows))
  self.assertEqual(set(i.op_str for i in rows if i.mnemonic=='call'),{'esi','ebp','dword ptr [0x5a7278]'})
  self.assertEqual(rows[0].op_str,'esp, 0xc')
 def test_original_section_and_delimiter_bytes(self):
  for address,value in [(0x5aa3c8,b'[Fur Color Areas]'),(0x5aa3dc,b'[Fur Pattern Balls]'),(0x5aa424,b'rampbase:'),(0x5aa430,b'addballs:'),(0x63b064,b' '),(0x640ba8,b' -')]:self.assertEqual(self.read(address,len(value)+1),value+b'\0')
if __name__=='__main__':unittest.main()
