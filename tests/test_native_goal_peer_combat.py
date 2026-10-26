import hashlib,os,struct,unittest
from pathlib import Path
import capstone,pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class PeerCombatEvidence(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  raw=(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe').read_bytes()
  assert hashlib.sha256(raw).hexdigest()=='908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab'
  cls.pe=pefile.PE(data=raw)
 def read(self,a,n):return self.pe.get_data(a-0x400000,n)
 def instructions(self,a,n):return {i.address:(i.mnemonic,i.op_str) for i in capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32).disasm(self.read(a,n),a)}
 def test_cat_fight_full_body_descriptor_and_capture_order(self):
  self.assertEqual(struct.unpack('<I',self.read(0x5be370,4))[0],0x538800)
  self.assertEqual(hashlib.sha256(self.read(0x538800,330)).hexdigest(),'4c3b9f4e0f59c15b8e64f7feaa0e13240976a03f93a0589eae3ff094fbcfbb7b')
  c=self.instructions(0x538800,330)
  for a,w in {0x538825:('mov','eax, dword ptr [esi + 0x34]'),0x538859:('mov','dword ptr [esi + 0x3c], eax'),0x538864:('call','dword ptr [edx + 0xc]'),0x53887b:('mov','ecx, dword ptr [esi + 0x28]'),0x53887e:('mov','byte ptr [esi + 0x138], 1'),0x5388b1:('call','dword ptr [edx + 0x34]'),0x5388b4:('mov','dword ptr [esi + 0x38], 0x62'),0x5388dc:('mov','dword ptr [esi + 0x44], 0xb'),0x5388ec:('mov','dword ptr [esi + 0x44], 3'),0x53890c:('call','0x4eace0'),0x538924:('cmp','dword ptr [eax + 4], 0xb')}.items():self.assertEqual(c[a],w)
 def test_wrestle_full_body_descriptor_and_distinct_retry_order(self):
  self.assertEqual(struct.unpack('<I',self.read(0x5bea28,4))[0],0x551520)
  self.assertEqual(hashlib.sha256(self.read(0x551520,278)).hexdigest(),'1e38b247b6a8bcb349638af3205ddc0619f26915ae3d687ff121ba4fe3b1fc33')
  c=self.instructions(0x551520,278)
  for a,w in {0x55157c:('call','dword ptr [edx + 0xc]'),0x55157f:('mov','dword ptr [eax + 0x34], 0'),0x551586:('mov','dword ptr [esi + 0x3c], 1'),0x55159d:('mov','ecx, dword ptr [esi + 0x28]'),0x5515cb:('mov','dword ptr [esi + 0x44], 0x6d'),0x5515fa:('cmp','eax, edi'),0x55160d:('test','eax, eax'),0x551611:('cmp','dword ptr [eax + 4], 0x6a')}.items():self.assertEqual(c[a],w)
