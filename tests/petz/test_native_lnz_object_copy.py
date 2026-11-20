import hashlib,os,unittest
from pathlib import Path
import pefile
from tests.petz import test_native_breed_startup_values as evidence
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class LnzObjectCopyEvidence(unittest.TestCase):
 @classmethod
 def setUpClass(cls):evidence.NativeBreedStartupValuesTests.setUpClass();cls.audit=evidence.NativeBreedStartupValuesTests();cls.pe=cls.audit.exe
 def read(self,a,n):return self.pe.get_data(a-0x400000,n)
 def test_complete_assignment_and_owned_children(self):
  for a,n,digest in [
   (0x4c7450,296,'03f774905d68cb75da9b4e25d4a630dd0b39917d1b8791ea2430b6c02313baab'),
   (0x46f470,95,'fd7924ea34268c8ce1085c32b24b269f01871af2d4d12d7a96c145ee8e8d3d20'),
   (0x4c8d30,150,'f3f0516537185f02a62b1032209982609ad3ae8a6f9323711e12c8524f56b7df'),
   (0x4c8ca0,138,'d1fb0a7e1489757ea4820d6b6ae54ed91af61f023e189d504e14f3e713f325e6'),
   (0x4c8830,28,'5107a3d9ee0e879c8b54ea0b6baa77ba0e4fc279c1a64570f66f9e2dd6a46e1e'),
   (0x491240,99,'475a6a750efcc277e063076c508f0fa5066d45fae5ece9182e891124c0baf7bd'),
   (0x42e0b0,55,'c12e675e11a3c53f5188939762f1554dfbf615dddfc100a96a14364ef868b2d0'),
   (0x59a180,17,'4a82562d7d78605ad8418bd95d8ae584073eccccaec628bd422c48d574f0fa0e')]:
   raw=self.read(a,n);self.assertEqual(hashlib.sha256(raw).hexdigest(),digest);instructions=list(self.audit.dis.disasm(raw,a));self.assertEqual(instructions[-1].address+instructions[-1].size,a+n);self.assertEqual(instructions[-1].mnemonic,'ret')
 def test_capture_publication_and_constructor_failure_prefix(self):
  ins={i.address:(i.mnemonic,i.op_str)for i in self.audit.dis.disasm(self.read(0x4c8d30,150),0x4c8d30)}
  for a,v in {0x4c8d3b:('mov','ebp, dword ptr [esi]'),0x4c8d3d:('mov','dword ptr [esi + 8], eax'),0x4c8d4d:('mov','ecx, dword ptr [esi + 4]'),0x4c8d53:('mov','dword ptr [esi], eax'),0x4c8d93:('mov','eax, dword ptr [esi + 4]')}.items():self.assertEqual(ins[a],v)
  unwind=list(self.audit.dis.disasm(self.read(0x59a180,17),0x59a180));self.assertEqual([(i.mnemonic,i.op_str)for i in unwind if i.mnemonic=='call'],[('call','0x4098f0')]);self.assertEqual(self.read(0x4098f0,1),b'\xc3')
 def test_installed_crt_single_write_and_byte_before_overflow(self):
  path=Path(os.environ.get('WINDIR',r'C:\Windows'))/'SysWOW64'/'msvcirt.dll'
  if not path.exists():self.skipTest('installed x86 MSVCIRT required')
  crt=pefile.PE(str(path))
  if hashlib.sha256(crt.__data__).hexdigest()!='12a36542e49ee41867396f66a7eae0b67971e3b133d1fbd1e95747dce7765423':self.skipTest('version-specific CRT evidence')
  for a,n,digest in [(0x8060,82,'5a7ba28e93b6853a7e1a0547a44beafd01a49b137ce555891246fabaa49b7167'),(0x8f30,103,'47273e43661e1421b8a3f3f4ad98dd11c78ccb00dcc07eb3647c153f791f67c6')]:
   raw=crt.get_data(a,n);self.assertEqual(hashlib.sha256(raw).hexdigest(),digest);instructions=list(self.audit.dis.disasm(raw,a));self.assertEqual(instructions[-1].mnemonic,'ret');self.assertEqual(instructions[-1].address+instructions[-1].size,a+n)
  ins={i.address:(i.mnemonic,i.op_str)for i in self.audit.dis.disasm(crt.get_data(0x8f30,103),0x8f30)};self.assertEqual(ins[0x8f69],('movzx','eax, byte ptr [edx]'));self.assertEqual(ins[0x8f75],('call','esi'))
