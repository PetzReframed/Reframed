import hashlib,os,struct,unittest
from tests.petz import test_native_breed_startup_values as evidence
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class GenomeCopyEvidence(unittest.TestCase):
 @classmethod
 def setUpClass(cls):evidence.NativeBreedStartupValuesTests.setUpClass();cls.audit=evidence.NativeBreedStartupValuesTests();cls.pe=cls.audit.exe
 def read(self,a,n):return self.pe.get_data(a-0x400000,n)
 def test_complete_constructor_clones_and_unwind(self):
  for a,n,h in [(0x4bcc00,448,'f2f4693bfc54866780971a96bb92b34e69282e689bf6986a8c990fb995af720a'),(0x4be5d0,300,'307d4c9031058b3d9329bf9e1058a955190368577f685ec022b3032d41664938'),(0x4bc7b0,300,'67f342c06f1f76f4ccfa83bb6cdee48db0163a6bb49b752a77a20ea2458c1a40'),(0x4bc8f0,300,'deaeeb68df5bb04b3967a52bf771ddef689d57ed84534e44f513516749d628eb')]:
   raw=self.read(a,n);self.assertEqual(hashlib.sha256(raw).hexdigest(),h);ins=list(self.audit.dis.disasm(raw,a));self.assertEqual(ins[-1].address+ins[-1].size,a+n);self.assertEqual(ins[-1].mnemonic,'ret')
  for table,clone in [(0x5b68b8,0x4be5d0),(0x5b6870,0x4bc7b0),(0x5b6864,0x4bc8f0)]:self.assertEqual(struct.unpack('<I',self.read(table+4,4))[0],clone)
  for a,n,h in [(0x599a50,19,'1ea87df6aacb8e160e93b48e1a5924cf7a60c23afff01b46d36e9efb4f55c8a2'),(0x5999f0,11,'a3935f1cb99c532c5940796be2d1905b6807d5b7dcc742e894404be639b9b143'),(0x599a10,11,'24972d8c8ecbdcd1e9049dd4af2e35f829c5acafe6ee4661dd64cdcf0c1640b3'),(0x599b80,11,'585eb27e9102aceec805f48ad28089befa2694b36e195e49d5658b837b8a3fc6')]:self.assertEqual(hashlib.sha256(self.read(a,n)).hexdigest(),h)
  for descriptor,handlers in [(0x5ddad8,[(0xffffffff,0x599a50),(0,0x599a58)]),(0x5dda58,[(0xffffffff,0x5999f0)]),(0x5dda80,[(0xffffffff,0x599a10)]),(0x5ddc50,[(0xffffffff,0x599b80)])]:
   header=struct.unpack('<8I',self.read(descriptor,32));self.assertEqual(header[:2],(0x19930520,len(handlers)));self.assertEqual([struct.unpack('<2I',self.read(header[2]+i*8,8))for i in range(len(handlers))],handlers)
 def test_source_pointer_and_count_capture_pins(self):
  c={i.address:(i.mnemonic,i.op_str)for i in self.audit.dis.disasm(self.read(0x4be5d0,300),0x4be5d0)}
  for a,w in {0x4be611:('mov','eax, dword ptr [esi + 8]'),0x4be617:('mov','eax, dword ptr [esi + 8]'),0x4be62b:('mov','esi, dword ptr [ebp + 8]'),0x4be68a:('mov','eax, dword ptr [ebp + 8]'),0x4be696:('mov','esi, dword ptr [ecx + 4]')}.items():self.assertEqual(c[a],w)
  c={i.address:(i.mnemonic,i.op_str)for i in self.audit.dis.disasm(self.read(0x4bcc00,448),0x4bcc00)}
  for a,w in {0x4bccb9:('mov','ebp, dword ptr [esi]'),0x4bccbd:('mov','edx, dword ptr [ebx]'),0x4bccdb:('mov','ecx, dword ptr [ebx + 0xc]'),0x4bccde:('mov','ebp, dword ptr [edi]')}.items():self.assertEqual(c[a],w)
