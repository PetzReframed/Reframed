import hashlib,os,struct,unittest
from tests.petz import test_native_breed_startup_values as evidence
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class ChildFactoryEvidence(unittest.TestCase):
 @classmethod
 def setUpClass(cls):evidence.NativeBreedStartupValuesTests.setUpClass();cls.audit=evidence.NativeBreedStartupValuesTests();cls.pe=cls.audit.exe
 def read(self,a,n):return self.pe.get_data(a-0x400000,n)
 def test_full_factory_predicate_and_unwind(self):
  for a,n,h in [(0x57eb70,1558,'e82d9ff2d8e5a9b8097b161bc344c2acb7a1a39c0e0349ea6015f01629b78c76'),(0x57f190,18,'0d71489bd48009e810f94d091c8c91174cb600b5723e719a403346220eb224bd'),(0x4bbb20,80,'150925de326d22764da3b49870eefa83631f7bc127543eaa7d15f46678d0650f'),(0x5a4b60,50,'95a56f12ed2fc89d40bee820515bfa2dff03d7a6ea3631dd9bb496214d42c280')]:self.assertEqual(hashlib.sha256(self.read(a,n)).hexdigest(),h)
  body=list(self.audit.dis.disasm(self.read(0x57eb70,1558),0x57eb70));self.assertEqual(body[-1].address+body[-1].size,0x57f186);self.assertEqual(body[-1].mnemonic,'ret')
  self.assertEqual(struct.unpack('<I',self.read(0x5b67f8,4))[0],0x4bbb20)
  h=struct.unpack('<8I',self.read(0x5e97a0,32));self.assertEqual(h[:2],(0x19930520,4));self.assertEqual([struct.unpack('<2I',self.read(h[2]+i*8,8))for i in range(4)],[(0xffffffff,a)for a in [0x5a4b60,0x5a4b6e,0x5a4b7c,0x5a4b87]])
 def test_original_discarded_shallow_owner_and_guid_stack_bias(self):
  c={i.address:(i.mnemonic,i.op_str)for i in self.audit.dis.disasm(self.read(0x57eb70,1558),0x57eb70)}
  for a,w in {0x57eca9:('call','0x463ff0'),0x57ecd3:('call','0x4eee00'),0x57ecd8:('mov','eax, dword ptr [ebx + 0x4b64]'),0x57ecde:('mov','dword ptr [esp + 0x66c], esi'),0x57ece5:('mov','edx, dword ptr [eax + 0x5bb94]'),0x57ecee:('call','0x4eefa0'),0x57ed9e:('push','0xbb8'),0x57edae:('mov','dword ptr [esp + 0x558], eax'),0x57edd8:('mov','word ptr [esp + 0x238], ax')}.items():self.assertEqual(c[a],w)
  # The shallow result is overwritten immediately, without publication/free;
  # the independent recursive result is the owner ultimately published.
  self.assertEqual(c[0x57ed29],('mov','dword ptr [eax + 0x5bbb4], edi'))
  self.assertEqual(0x558-4-0x234,0x320)
 def test_original_second_gender_draw_leaves_ancestry_until_restoration(self):
  c={i.address:(i.mnemonic,i.op_str)for i in self.audit.dis.disasm(self.read(0x57eb70,1558),0x57eb70)}
  for a,w in {0x57ed13:('mov','byte ptr [esi + 0x5bbb0], al'),0x57ed20:('mov','byte ptr [edi + 0x31], al'),0x57efe7:('push','0x32'),0x57efeb:('call','dword ptr [eax + 0x44c]')}.items():self.assertEqual(c[a],w)
  # NewInfo's second chance draw overwrites PetzInfo sex, without synchronizing
  # the ancestry already published by the factory. Restoration does that later.
  n={i.address:(i.mnemonic,i.op_str)for i in self.audit.dis.disasm(self.read(0x57e7d0,0x260),0x57e7d0)}
  self.assertEqual(n[0x57e980],('call','dword ptr [edx + 0x2b8]'))
  self.assertEqual(n[0x57e986],('mov','byte ptr [edi + 0x5bbb0], al'))
  r={i.address:(i.mnemonic,i.op_str)for i in self.audit.dis.disasm(self.read(0x4d1590,1202),0x4d1590)}
  self.assertEqual(r[0x4d17cf],('mov','dl, byte ptr [eax + 0x5bbb0]'))
  self.assertEqual(r[0x4d17d5],('mov','byte ptr [ecx + 0x31], dl'))
