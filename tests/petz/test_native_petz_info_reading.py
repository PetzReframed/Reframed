import hashlib,os,unittest
from tests.petz import test_native_breed_startup_values as evidence
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR')
class PetzInfoReadEvidence(unittest.TestCase):
 def test_complete_base_trait_and_appearance_readers(self):
  evidence.NativeBreedStartupValuesTests.setUpClass();exe=evidence.NativeBreedStartupValuesTests.exe
  cases=[(5096352, 287, 'eddd7a5f4a45c02f29c5ebcd00aad8e323ad19cad615402be3910f016869474f'), (4569392, 19, '73642a38e24cc9e73d45ef968e0227a9d1d09174a6ea92cd460e8909c0972705'), (4553392, 213, 'a4696d1dc78132e3bcf96bdf819c36b134c2b098b50e6b0662aff0e4c8be0da9')]
  for address,size,digest in cases:self.assertEqual(hashlib.sha256(exe.get_data(address-0x400000,size)).hexdigest(),digest)
  from capstone import Cs,CS_ARCH_X86,CS_MODE_32
  ins={i.address:(i.mnemonic,i.op_str) for i in Cs(CS_ARCH_X86,CS_MODE_32).disasm(exe.get_data(0xdc3a0,0x11f),0x4dc3a0)}
  self.assertEqual(ins[0x4dc48e],('call','dword ptr [eax + 0x3c]'))
  self.assertEqual(ins[0x4dc4b0],('call','0x457ab0'))
  self.assertEqual(int.from_bytes(exe.get_data(0x1a95f8,4),'little'),0x45b930)

 def test_complete_saved_load_info_reader(self):
  evidence.NativeBreedStartupValuesTests.setUpClass();exe=evidence.NativeBreedStartupValuesTests.exe
  self.assertEqual(hashlib.sha256(exe.get_data(0xc91d0,0x92)).hexdigest(),'6060fd9dedee031671edcba637d2825b9baed185a6c54ae7aa42b86af7e7aa2d')

 def test_complete_breed_display_lookup_and_exact_byte_predicate(self):
  evidence.NativeBreedStartupValuesTests.setUpClass();exe=evidence.NativeBreedStartupValuesTests.exe
  self.assertEqual(hashlib.sha256(exe.get_data(0xbb9b0,0x164)).hexdigest(),'9bf287d6f717e95fcaf80380f1df4904d55db5be9628991abd1dcac926720fbd')
  self.assertEqual(hashlib.sha256(exe.get_data(0xbbb20,0x54)).hexdigest(),'4ba911c7bcae6cb1ae8534b17ff3e9dd4b14a2eeb24c9244aa497855c5e25de7')

 def test_complete_lnz_saved_text_ownership_and_read(self):
  evidence.NativeBreedStartupValuesTests.setUpClass();exe=evidence.NativeBreedStartupValuesTests.exe
  self.assertEqual(hashlib.sha256(exe.get_data(0x6f230,0xd0)).hexdigest(),'c78a8a44d110d151a021eb16a476d81f7f90cf7433b88111c1c779a0fd36ce8e')
  self.assertEqual(hashlib.sha256(exe.get_data(0x6f330,0x135)).hexdigest(),'cd24e96756b7ad29715a1cd3ebea14c9294ec555c13d0040d14c4c5c70c293c8')

 def test_installed_crt_stream_growth_freeze_and_delimited_read(self):
  from pathlib import Path
  import pefile
  dll=pefile.PE(str(Path(os.environ.get("WINDIR",r"C:\Windows"))/"SysWOW64"/"msvcirt.dll"))
  self.assertEqual(hashlib.sha256(dll.__data__).hexdigest(),"12a36542e49ee41867396f66a7eae0b67971e3b133d1fbd1e95747dce7765423")
  self.assertEqual(hashlib.sha256(dll.get_data(0x93c0,0x7a)).hexdigest(),'3dac5cfeda371d07cd1d79e4b755db2435592961bef606caf22a1de8f10133a3')
  self.assertEqual(hashlib.sha256(dll.get_data(0x9810,0x115)).hexdigest(),'fc29b6c3e953c70d237749976b6fed7a226e6efac31a7fde65b1ee62d397f661')
  self.assertEqual(hashlib.sha256(dll.get_data(0x9930,0x1a)).hexdigest(),'ad347e70f04c75da29cca747ae256bf63c4bd4c617534b0130a6486ad2cbf348')
  self.assertEqual(hashlib.sha256(dll.get_data(0x9ac0,0x15)).hexdigest(),'a25c34d7163e32c6427f276e3227f651650be798d311938a194051eb43e243d2')
  self.assertEqual(hashlib.sha256(dll.get_data(0x9ae0,0x8)).hexdigest(),'31ea66cebeea84ebfd7eb2a25b91fdcd0aa3b2c6894ec96488f54efdd193adba')
  self.assertEqual(hashlib.sha256(dll.get_data(0x6470,0x85)).hexdigest(),'953d511b60735779a4b23ffec125c29d55603d759007702a07ab5061e67efff6')

 def test_complete_aggregate_and_owned_section_reading(self):
  evidence.NativeBreedStartupValuesTests.setUpClass();exe=evidence.NativeBreedStartupValuesTests.exe
  self.assertEqual(hashlib.sha256(exe.get_data(0xc7320,0x121)).hexdigest(),'1177f1ad449a361889f35f8785da563dd9b7f61994b13f8e7877301fc3741175')
  self.assertEqual(hashlib.sha256(exe.get_data(0xc8d30,0x96)).hexdigest(),'f3f0516537185f02a62b1032209982609ad3ae8a6f9323711e12c8524f56b7df')
  self.assertEqual(hashlib.sha256(exe.get_data(0xc8ca0,0x8a)).hexdigest(),'d1fb0a7e1489757ea4820d6b6ae54ed91af61f023e189d504e14f3e713f325e6')
  self.assertEqual(hashlib.sha256(exe.get_data(0xc8830,0x1c)).hexdigest(),'5107a3d9ee0e879c8b54ea0b6baa77ba0e4fc279c1a64570f66f9e2dd6a46e1e')
  self.assertEqual(hashlib.sha256(exe.get_data(0x91240,0x63)).hexdigest(),'475a6a750efcc277e063076c508f0fa5066d45fae5ece9182e891124c0baf7bd')
  self.assertEqual(hashlib.sha256(exe.get_data(0x912b0,0x63)).hexdigest(),'dcde5c2bb579e2ca956387ac68140de40b791c34b2b95d37a33973c03f3fa4a9')

 def test_petz_info_prefix_and_marker_literal(self):
  evidence.NativeBreedStartupValuesTests.setUpClass();exe=evidence.NativeBreedStartupValuesTests.exe
  self.assertEqual(hashlib.sha256(exe.get_data(0xdb7d0,0xd3)).hexdigest(),'c885764aa0381e0c125cfb1409c766a8fd23684fec2cb74e4119559b59bc2491')
  self.assertEqual(hashlib.sha256(exe.get_data(0xdc203,0x5b)).hexdigest(),'6abfacdedc95c365bcf0c6c70548f5b637e6e044a93fe75a9ec0b707b5c3e215')
  self.assertEqual(exe.get_data(0x1b9d38,17),b'p.f.magicpetzIII\x00')

 def test_complete_history_readers_and_timestamp_vector_lifetimes(self):
  evidence.NativeBreedStartupValuesTests.setUpClass();exe=evidence.NativeBreedStartupValuesTests.exe
  self.assertEqual(hashlib.sha256(exe.get_data(0xeeba0,0x1d3)).hexdigest(),'317692f09350341da0b6fa42db9466d02c0989f5f1ff556ecb2afb5ef8d9bec1')
  self.assertEqual(hashlib.sha256(exe.get_data(0xee9f0,0x11b)).hexdigest(),'5f46f16db63e069d5feb514a27593a62bdee67c45856cf5093bf4dc97f095b77')
  self.assertEqual(hashlib.sha256(exe.get_data(0xef960,0x3c)).hexdigest(),'9e82cd7823c0719af2c853f546205c8830027123d4a1c04e6545a54ac6720e77')
  self.assertEqual(hashlib.sha256(exe.get_data(0xef9a0,0x59)).hexdigest(),'2fc9276c06c77e20fd5e7b863e159250c7e45914ae92cadce13c8620f6bed641')
  self.assertEqual(hashlib.sha256(exe.get_data(0xefa00,0x56)).hexdigest(),'9ff2b825a8bbdc93eccca15c4832166a680fe9e3730a312a362feacb1429a75c')
  self.assertEqual(hashlib.sha256(exe.get_data(0xcf360,0x2b)).hexdigest(),'66c1c42bc36bd47e678bb9db5e2af8db26c74ffd987e93d75c1b9affe311c320')

 def test_complete_genome_readers_and_allele_resize(self):
  evidence.NativeBreedStartupValuesTests.setUpClass();exe=evidence.NativeBreedStartupValuesTests.exe
  self.assertEqual(hashlib.sha256(exe.get_data(0xbcfd0,0x333)).hexdigest(),'41c8e9b18067ebd5de465fadcb6dde06a3792228bdbca8e6bfcf72a21d63f8b2')
  self.assertEqual(hashlib.sha256(exe.get_data(0xbda30,0xda)).hexdigest(),'4cacf2750e117b64f59da046ff5c42f27cb8d1b07210c1fec309c4c0e644c417')
  self.assertEqual(hashlib.sha256(exe.get_data(0xbe040,0x47)).hexdigest(),'dff7d1a29a9e2836b5915e6a350b861a639538143b2e3bb878667f1b82c1c80a')
  self.assertEqual(hashlib.sha256(exe.get_data(0xc0070,0x113)).hexdigest(),'72cfeb29ef1aa3195c4a789a2fd76470a917009430d4110d5a1b44b752cb4ecb')
  self.assertEqual(hashlib.sha256(exe.get_data(0xc0190,0x61)).hexdigest(),'f3f2a49513413025ee3efcf4604b205b722cc0b71b7fd3899db6f9a0613f73b5')
  self.assertEqual(hashlib.sha256(exe.get_data(0xc0200,0xaf)).hexdigest(),'15422219c23258dcb6f0117c309fa6b380b5a37884356e237129ad2136b48ab8')

 def test_complete_attitude_constructors_reader_and_data_value_reading(self):
  evidence.NativeBreedStartupValuesTests.setUpClass();exe=evidence.NativeBreedStartupValuesTests.exe
  self.assertEqual(hashlib.sha256(exe.get_data(0x1324f0,0x12f)).hexdigest(),'4856ceccda4faf7a098928ec8948d3b7338cd6efed076f4debba68f1def54b43')
  self.assertEqual(hashlib.sha256(exe.get_data(0x132a90,0x12f)).hexdigest(),'38593b29aee9fa149d594b8a0e84a780cba34559e3d99506c4c9beab88cca8c1')
  self.assertEqual(hashlib.sha256(exe.get_data(0x1338a0,0x17a)).hexdigest(),'b98e82ff707d1602ae91ed4d2308d2292ab7187df197ba5b9e2df43c6962b19e')
  self.assertEqual(hashlib.sha256(exe.get_data(0x135180,0x8a)).hexdigest(),'fddc5d8b362f1c764c2aa884169fc4c26a3087c4cc56d944d8b1fbde9b138974')
  self.assertEqual(hashlib.sha256(exe.get_data(0xbe490,0x5b)).hexdigest(),'1f71fe74877f08033a9102358a7a5a9890a6114a4509fd2f6f74eff0ff8829dd')

 def test_complete_relationship_reading_and_plain_tail_ownership(self):
  evidence.NativeBreedStartupValuesTests.setUpClass();exe=evidence.NativeBreedStartupValuesTests.exe
  self.assertEqual(hashlib.sha256(exe.get_data(0x130c80,0xba)).hexdigest(),'f509db69d4fd360e91669bd731719af0fb87f047d1c997ec401d071284832912')
  self.assertEqual(hashlib.sha256(exe.get_data(0x133fe0,0x2df)).hexdigest(),'5b47b712ea2d3c6547dcb4f61bb2fae95b02cec2cbdbebb0643e8af10b7d1c0e')
  self.assertEqual(hashlib.sha256(exe.get_data(0x133a70,0xb1)).hexdigest(),'d41eda5686d68ec257b67a6381d64c176ff88849978c432f8e9c05d27c2f2856')
  self.assertEqual(hashlib.sha256(exe.get_data(0x135050,0x6b)).hexdigest(),'350f2a5095d7e149a72775f230efab6032f10809a8b5c4becad8177b2992db78')
  self.assertEqual(hashlib.sha256(exe.get_data(0x133240,0x45)).hexdigest(),'d162e52fcca10b9327234dc5b3f2f32b7a822dd0241a08546cd27febbb5303e8')

 def test_complete_recursive_ancestry_and_owned_text_readers(self):
  evidence.NativeBreedStartupValuesTests.setUpClass();exe=evidence.NativeBreedStartupValuesTests.exe
  self.assertEqual(hashlib.sha256(exe.get_data(0xeed80,0x38)).hexdigest(),'73a267e6fe30fccb69750ff2374cb8f1704eeb89ea72b4d241a7d4928f4e60a5')
  self.assertEqual(hashlib.sha256(exe.get_data(0xef490,0x1d2)).hexdigest(),'ab54bcb4e83a97480d13037abf2215d94a6e3ec5705590acce79ec495bd77e08')
  self.assertEqual(hashlib.sha256(exe.get_data(0xba040,0x45)).hexdigest(),'5d42522b24899f32115ecb2eb6b3b7f413e0db68c33201f1f184a5d7f6b54a34')
  self.assertEqual(hashlib.sha256(exe.get_data(0xba380,0x57)).hexdigest(),'c545961fce93d30be50fe5daf9b42edc58744db44511423587efb15a9227dfb8')

 def test_complete_petz_info_versioned_tail_and_timed_record_storage(self):
  evidence.NativeBreedStartupValuesTests.setUpClass();exe=evidence.NativeBreedStartupValuesTests.exe
  self.assertEqual(hashlib.sha256(exe.get_data(0xdbe86,0x36a)).hexdigest(),'7a74719d6b2d089e668a5d3a0fbdfa323e6107828ed583c075e84addc6707981')
  self.assertEqual(hashlib.sha256(exe.get_data(0xdc5a0,0x21)).hexdigest(),'25d52ecdcb1e4eec204325cd8f31c7484c071b5fb20b6ed5c857ec49966098e9')
  self.assertEqual(hashlib.sha256(exe.get_data(0xdc6a0,0x71)).hexdigest(),'ada1b228e80f847138bb73d835a24857e5b974a886743a251d007d7f684a0502')
  self.assertEqual(hashlib.sha256(exe.get_data(0xdc720,0x5b)).hexdigest(),'d670062262646e2f8f42d0b6ff17a01b0c9eb6dd6acc9cca9cc9813079647858')
