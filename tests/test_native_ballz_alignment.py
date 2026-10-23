"""Complete GetAlignment and PopScript captured receiver evidence."""
import hashlib,os,unittest
from pathlib import Path
import pefile
from capstone import Cs,CS_ARCH_X86,CS_MODE_32
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR for original evidence')
class NativeBallzAlignmentTests(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  raw=(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe').read_bytes()
  assert hashlib.sha256(raw).hexdigest()=='908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab'
  cls.pe=pefile.PE(data=raw)
 def read(self,address,size):return self.pe.get_data(address-0x400000,size)
 def test_whole_body_and_release_calls(self):
  body=self.read(0x452750,381)
  self.assertEqual(hashlib.sha256(body).hexdigest(),'358c18ed5109db58f78d339321d48cd36da24a5e19a65e1a0dcf5b25a660c63b')
  instructions=list(Cs(CS_ARCH_X86,CS_MODE_32).disasm(body,0x452750))
  calls=[i.op_str for i in instructions if i.mnemonic=='call']
  self.assertEqual(calls,['dword ptr [0x5a7324]','0x4098f0','0x5942c0','0x451f80','dword ptr [0x5a7324]','0x4098f0','0x5942c0','0x452580','0x4426b0','0x442700','0x442700'])
  self.assertEqual(self.read(0x4528a9,14).hex(),'8b9f580100008b97440100002bf3')
 def test_pop_script_uses_captured_ballz_without_source_adjustment(self):
  self.assertEqual(self.read(0x485173,6).hex(),'8b8e80300000')
  self.assertEqual(self.read(0x485185,6).hex(),'52e8c5d5fcff')
if __name__=='__main__':unittest.main()
