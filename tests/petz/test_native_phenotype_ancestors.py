import hashlib, os, struct, unittest
from tests.petz import test_native_breed_startup_values as evidence

@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'original executable required')
class PhenotypeAncestorEvidence(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  evidence.NativeBreedStartupValuesTests.setUpClass();cls.pe=evidence.NativeBreedStartupValuesTests.exe;cls.dis=evidence.NativeBreedStartupValuesTests.dis
 def read(self,a,n):return self.pe.get_data(a-0x400000,n)
 def test_complete_owners_and_reference_bodies(self):
  for a,n,digest in [
   (0x48a3c0,95,'5e562a63451a05c38c00559802e752b273d3fbfeb290ad90accf30efee2b024c'),
   (0x48a420,30,'7c325c08ff9b838bb4364f33b1b1adc90cd07ca073ec8079ce4f2d6fb2f93b28'),
   (0x48a440,175,'cd23d4d15f27cd670c765e776f61944931782deb818b0e107ac30ac9a94d2cdd'),
   (0x48a9a0,96,'7dd833a2adcd4470d748e16701f4df3f98a094d4a4836011f3a30681a2b970d3'),
   (0x48aa00,22,'aa18d8168372bff7be35de39f5e876cbc2c0d604b7a99ce417e81c3cad4fb20a'),
   (0x48aa20,159,'f065232e93be2e9a9ec35f7e11ad77f20865b5cb195af90e5fef9411249475eb'),
   (0x48ace0,22,'426604ec9db3bc80e24b54cf1b73b49e74100df7a8620a62b473aa5c250af398'),
   (0x453530,111,'39d0ca0189e8e1f1c44e2906adffe1734f899218af37d8ba43941547cb046e3a')]:
   raw=self.read(a,n);self.assertEqual(hashlib.sha256(raw).hexdigest(),digest);ins=list(self.dis.disasm(raw,a));self.assertEqual(ins[-1].address+ins[-1].size,a+n);self.assertEqual(ins[-1].mnemonic,'ret')
 def test_concrete_tables_and_native_unwind_ownership(self):
  for table,slots in [(0x5aaa44,(0x406470,0x403300,0x48acc0,0x4098f0)),(0x5aaa68,(0x406470,0x403300,0x4929b0,0x4098f0)),(0x5aaa58,(0x4032e0,0x403300,0x48a420))]:self.assertEqual(struct.unpack('<'+'I'*len(slots),self.read(table,4*len(slots))),slots)
  for header,handlers in [(0x5dab50,(0xffffffff,0x597120)),(0x5dab78,(0xffffffff,0x597140,0xffffffff,0x597148)),(0x5dacc0,(0xffffffff,0x597280))]:
   values=struct.unpack('<8I',self.read(header,32));self.assertEqual(values[:2],(0x19930520,len(handlers)//2));self.assertEqual(struct.unpack('<'+'I'*len(handlers),self.read(values[2],len(handlers)*4)),handlers)
  for a,n,digest in [(0x597120,18,'d6205e3e3b74b4441e7c042788edae9e407c96806b580d6927de671e4c279e22'),(0x597140,26,'8b2a12e8142160a94a9837d6a8b81ff994c8535f1ea6f015babc524b0e434549'),(0x597280,18,'46b19f35e2312a5f131bb6973448e8753e31f224c57dc53785584ce4a1a29a18')]:self.assertEqual(hashlib.sha256(self.read(a,n)).hexdigest(),digest)
  code={i.address:(i.mnemonic,i.op_str)for i in self.dis.disasm(self.read(0x48a9a0,96),0x48a9a0)}
  for a,want in {0x48a9a1:('mov','esi, dword ptr [ecx + 0xc]'),0x48a9d7:('mov','dword ptr [ecx + 0xc], edi'),0x48a9df:('call','dword ptr [eax + 4]'),0x48a9e2:('inc','dword ptr [edi + 0xc]'),0x48a9e9:('mov','eax, dword ptr [esi + 0xc]')}.items():self.assertEqual(code[a],want)
