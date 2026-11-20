import hashlib,os,struct,unittest
from tests.petz import test_native_breed_startup_values as evidence
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class GoalMateEvidence(unittest.TestCase):
 def test_complete_body_descriptor_capture_and_plan_selection(self):
  evidence.NativeBreedStartupValuesTests.setUpClass();audit=evidence.NativeBreedStartupValuesTests();r=lambda a,n:audit.exe.get_data(a-0x400000,n);raw=r(0x5431b0,107)
  self.assertEqual(hashlib.sha256(raw).hexdigest(),'60bf61e04d95e482422c081badd086fb69e6de811cc45bf8cf8dd940c65ec9c4');self.assertEqual(struct.unpack('<I',r(0x5be640,4))[0],0x5431b0)
  instructions=list(audit.dis.disasm(raw,0x5431b0));self.assertEqual(instructions[-1].address+instructions[-1].size,0x54321b);self.assertEqual([i.op_str for i in instructions if i.mnemonic=='call'],['dword ptr [edx + 0xc]']);c={i.address:(i.mnemonic,i.op_str)for i in instructions}
  for a,w in {0x5431b5:('mov','eax, dword ptr [esi + 0x34]'),0x5431b8:('mov','byte ptr [esi + 0x139], 0'),0x5431d8:('mov','byte ptr [esi + 0x138], 0'),0x5431df:('mov','dword ptr [esi + 0x44], 0x34'),0x5431f4:('cmp','dword ptr [eax + 4], 0x38'),0x5431fa:('mov','eax, dword ptr [eax + 0x28]'),0x5431fd:('mov','ecx, dword ptr [esi + 0x28]'),0x543206:('sete','al'),0x543211:('mov','ecx, dword ptr [esi + 0x28]')}.items():self.assertEqual(c[a],w)
if __name__=='__main__':unittest.main()
