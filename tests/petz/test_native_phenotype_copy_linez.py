import hashlib,os,struct,unittest
from tests.petz import test_native_breed_startup_values as evidence
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class CopyLinezEvidence(unittest.TestCase):
 @classmethod
 def setUpClass(cls):evidence.NativeBreedStartupValuesTests.setUpClass();cls.audit=evidence.NativeBreedStartupValuesTests();cls.pe=cls.audit.exe
 def read(self,a,n):return self.pe.get_data(a-0x400000,n)
 def test_complete_body_including_out_of_line_branch_and_pair_constructor(self):
  self.assertEqual(hashlib.sha256(self.read(0x487180,568)).hexdigest(),'3cab23c739fd75a180d29bc487bad3a330eac3b9d7d0f47937fb8e25791d862e')
  self.assertEqual(hashlib.sha256(self.read(0x48ae00,74)).hexdigest(),'56aae88e015592af8854ebbdcf2c197753fd3e22f1658d225212a5813c75e4ac')
  self.assertEqual(struct.unpack('<I',self.read(0x5aa99c+0x2c,4))[0],0x487180)
 def test_aliases_forward_copy_and_failure_prefix_pins(self):
  c={i.address:(i.mnemonic,i.op_str)for i in self.audit.dis.disasm(self.read(0x487180,568),0x487180)}
  for a,p in {0x4871be:('mov','byte ptr [esp + 0x2c], al'),0x4871d0:('mov','byte ptr [esp + 0x13], al'),0x4871ff:('rep movsd','dword ptr es:[edi], dword ptr [esi]'),0x487268:('je','0x4873a9'),0x4873b1:('mov','esi, dword ptr [esi]'),0x4873b3:('jmp','0x487275'),0x4872aa:('mov','dword ptr [ebp + 0x37d0], esi'),0x487300:('mov','dword ptr [esi + 8], eax'),0x48730b:('call','0x463ff0'),0x487310:('mov','edx, dword ptr [esi + 4]'),0x487318:('mov','dword ptr [esi], eax'),0x48734a:('mov','eax, dword ptr [esp + 0x24]'),0x487365:('mov','dword ptr [esi + 4], edx'),0x48736f:('call','0x48ae00')}.items():self.assertEqual(c[a],p)
