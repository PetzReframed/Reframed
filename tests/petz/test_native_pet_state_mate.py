import hashlib,os,struct,unittest
from tests.petz import test_native_breed_startup_values as evidence
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class MateStateEvidence(unittest.TestCase):
 @classmethod
 def setUpClass(cls):evidence.NativeBreedStartupValuesTests.setUpClass();cls.audit=evidence.NativeBreedStartupValuesTests();cls.pe=cls.audit.exe
 def read(self,a,n):return self.pe.get_data(a-0x400000,n)
 def test_full880_body_descriptor_and_live_argument_ABI(self):
  raw=self.read(0x529c90,880);self.assertEqual(hashlib.sha256(raw).hexdigest(),'6fcb338c7480ad830fd27573ce731e89337a41e0a558e8bff5ead58ade9288da');ins=list(self.audit.dis.disasm(raw,0x529c90));code={i.address:(i.mnemonic,i.op_str)for i in ins};self.assertEqual(ins[-1].address+ins[-1].size,0x52a000);self.assertEqual(code[0x529ffd],('ret','0xc'));self.assertEqual(struct.unpack('<I',self.read(0x5bf388,4))[0],0x529c90)
  for address,expected in [(0x529c94,('sub','esp, 0x31c')),(0x529cb3,('mov','al, byte ptr [esp + 0x340]')),(0x529f23,('mov','al, byte ptr [esp + 0x330]')),(0x529d02,('call','0x57f1b0')),(0x529f17,('call','0x4e8490')),(0x529f1e,('call','0x4e8c00'))]:self.assertEqual(code[address],expected)
 def test_sound_POINT_names_species_and_postsave_phase_order(self):
  code={i.address:(i.mnemonic,i.op_str)for i in self.audit.dis.disasm(self.read(0x529c90,880),0x529c90)}
  for address,expected in [(0x529d73,('lea','ecx, [esp + 0x28]')),(0x529d91,('lea','edx, [esp + 0x12c]')),(0x529dca,('lea','edx, [esp + 0x22c]')),(0x529df8,('lea','edx, [esp + 0x2c]')),(0x529e24,('lea','eax, [esp + 0x14]')),(0x529e3e,('lea','eax, [esp + 0x1c]')),(0x529f5c,('cmp','dword ptr [ebp + 0x3e20], 0xa')),(0x529fe5,('call','dword ptr [edx + 0x5c]'))]:self.assertEqual(code[address],expected)
  self.assertEqual(self.read(0x65026c,6),b'puppy\0');self.assertEqual(self.read(0x650264,7),b'kitten\0')
