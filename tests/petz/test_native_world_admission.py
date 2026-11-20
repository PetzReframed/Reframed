import hashlib,os,unittest
from tests.petz import test_native_breed_startup_values as evidence
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR')
class WorldAdmissionEvidence(unittest.TestCase):
 def test_complete_collection_gate_and_native_predicates(self):
  evidence.NativeBreedStartupValuesTests.setUpClass();exe=evidence.NativeBreedStartupValuesTests.exe
  self.assertEqual(hashlib.sha256(exe.get_data(992368,390)).hexdigest(),'b87fab5ddc968219ac7ab8b72449451e8308dbd34a503d3e7bf3c7b53f18e003')
  self.assertEqual(hashlib.sha256(exe.get_data(992768,362)).hexdigest(),'ec50a6627cd60f5f84f6523de2d601cb984872d5c32f63b71b7289afdcc0bbc7')
  self.assertEqual(hashlib.sha256(exe.get_data(851472,11)).hexdigest(),'f79ed56a47a1f80809e39a51b936124c469c407ed6afc26ca411184c9c587344')
  self.assertEqual(hashlib.sha256(exe.get_data(897888,7)).hexdigest(),'dc53f0760877e6653882d5d95d7a7be778e4c2b8b6cb1e65e3e291892e1d73e0')
  self.assertEqual(hashlib.sha256(exe.get_data(908688,34)).hexdigest(),'db075576ca89ef78e0280288afdf50660ff2c3c66254bb42e2e77c4d028ea339')
  self.assertEqual(hashlib.sha256(exe.get_data(930800,34)).hexdigest(),'85958d1e732eacf4ddd15fb7df2f7afdd682c4e4fa7eca279d189031a32fa9e4')
  self.assertEqual(hashlib.sha256(exe.get_data(993136,468)).hexdigest(),'106bb263b4783891cafa6c9721f7eb82638f8c7c5a7eba1198af4fc11089132d')
  self.assertEqual(hashlib.sha256(exe.get_data(897968,153)).hexdigest(),'f04496fc5608609599e53017077b9f51521d994e1515a91b987c6c63b8ce3f20')
  self.assertEqual(hashlib.sha256(exe.get_data(994272,2148)).hexdigest(),'82e7a1e73e3b2d358d2e14974e4085a63749f81e89c77e58b7ebfc19f72b0175')
  self.assertEqual(hashlib.sha256(exe.get_data(993616,210)).hexdigest(),'d7a3b56c40c9e39a3929f23a6560f334349404da9d83d224f2e9e5f2a2f93055')
  self.assertEqual(hashlib.sha256(exe.get_data(993840,420)).hexdigest(),'cf821b8b61d9f9002b4dea1807f515264d64ec3fe4535ecf4bb71a0cdd77def6')
  self.assertEqual(hashlib.sha256(exe.get_data(592832,41)).hexdigest(),'5e9b6a82e28637af7d06d22205b9c6c88baf07bd98567ddcaa1fb1e5a7d8b20c')
  self.assertEqual(hashlib.sha256(exe.get_data(1809840,8)).hexdigest(),'f048c68d5d0a9fc3f001eebb41b482c9200b1bf97d824b3eab26d6c8ea35a66a')

 def test_populated_selection_realization_and_info_reference_bodies(self):
  evidence.NativeBreedStartupValuesTests.setUpClass();exe=evidence.NativeBreedStartupValuesTests.exe
  for address,size,digest in [(5189297, 226, '84bfa8b06b2b1932ce0733cf6f2dfc9a8a0bd65e6092cf55c191e240a755be41'), (5189523, 1060, '99e980b713abaa0559bcee3fe6bf09ac70d5160f4d6f18c6a827b8c1448528a2'), (4305744, 65, 'a56a1078a3274901d01ec5038a5aa84dfe2322e93a0280630623a66d0d1fc19a'), (5023280, 53, 'bca1dea00f3701d0859249a10c64855641c033046ae09ca0d25f19c6cfd7cbb7'), (5019424, 516, '98d08fc3db42b604d958c1d73599c26f3ce81435cc8b53e8d4955bd48d3735c5')]:
   self.assertEqual(hashlib.sha256(exe.get_data(address-0x400000,size)).hexdigest(),digest)
  from capstone import Cs,CS_ARCH_X86,CS_MODE_32
  ins={i.address:(i.mnemonic,i.op_str) for i in Cs(CS_ARCH_X86,CS_MODE_32).disasm(exe.get_data(0xf2eb1,0x506),0x4f2eb1)}
  self.assertEqual(ins[0x4f2f01],('call','0x4f2770'))
  self.assertEqual(ins[0x4f2f2e],('call','0x4f2950'))
  self.assertEqual(ins[0x4f2f8e],('call','0x4f2a30'))
  self.assertEqual(ins[0x4f3127],('call','0x4cdec0'))
  self.assertEqual(ins[0x4f3130],('call','dword ptr [edx + 0x91c]'))
  self.assertEqual(ins[0x4f316c],('call','0x463600'))
  self.assertEqual(ins[0x4f31d3],('call','0x41b350'))
  self.assertEqual(ins[0x4f31e2],('call','0x41b350'))
  self.assertEqual(ins[0x4f3223],('call','dword ptr [edx + 0x468]'))
  self.assertEqual(ins[0x4f32f6],('call','0x4ddfe0'))
  self.assertEqual(ins[0x4f337c],('call','dword ptr [edx + 0x2dc]'))
