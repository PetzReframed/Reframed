import os,hashlib,unittest
from tests.petz import test_native_breed_startup_values as evidence
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR')
class NativeWaveMixerEvidence(unittest.TestCase):
 @classmethod
 def setUpClass(cls):evidence.NativeBreedStartupValuesTests.setUpClass();cls.audit=evidence.NativeBreedStartupValuesTests()
 def test_complete_mixer_and_preparation_bodies(self):
  for va,n,digest in [(0x42f840,969,'9b32dad7b6b8915d9b379d62f3013adebb66229df92dc5442482244e854a34a1'),(0x432450,727,'abcb312a47130b6225de8e4f4cf8cacbe78bb9dfdec22ce8cd548df0f5815d31'),(0x431f40,1058,'f335a36409a4373693c8efbd46461eccf0db081f77cd13751ecd7f6c30c9473b')]:self.assertEqual(hashlib.sha256(self.audit.exe.get_data(va-0x400000,n)).hexdigest(),digest)
 def test_original_descriptor_flags_and_notification_identity(self):
  self.assertEqual(self.audit.exe.get_data(0x1c8f88,16).hex(),'830721b0cd89d011af0800a0c925cd16')
  ins={i.address:(i.mnemonic,i.op_str) for i in self.audit.dis.disasm(self.audit.exe.get_data(0x31f40,1058),0x431f40)}
  self.assertEqual(ins[0x43201c],('mov','dword ptr [ebp - 0x30], 0x181e2'))
  self.assertEqual(ins[0x43203d],('call','dword ptr [edx + 0xc]'))
  for address,slot in [(0x4320b6,0x2c),(0x432161,0x4c),(0x4321bb,0x3c),(0x432215,0x40),(0x43226f,0x44)]:self.assertEqual(ins[address],('call',f'dword ptr [edx + {hex(slot)}]'))
if __name__=='__main__':unittest.main()
