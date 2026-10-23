import hashlib,os,struct,unittest
from tests import test_native_breed_startup_values as evidence
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR')
class AreaActivationEvidence(unittest.TestCase):
 def test_complete_entry_exit_download_bitmaps_and_unwind_bodies(self):
  evidence.NativeBreedStartupValuesTests.setUpClass();a=evidence.NativeBreedStartupValuesTests()
  for address,size,digest in [(0x4af9b0,295,'a69e2e7bf2d3ed72af4c424ba0f319e0120039702be6a8871a5a1936c75a996b'),(0x4c9720,509,'4116c7013a0b727d8fda7f002f25911721698cc34410bd5eebd6096d6e6757e0'),(0x40d360,12,'a03df48badbf9c8c95681f54f370b0c652c1f7b32d1e438ba88dd87b18675f5a'),(0x4b0bb0,203,'36dec8c79db78dd04c685533b7a210a5662814ec47ab1f4b07be2a1761ad98fa'),(0x4b0c80,79,'71481abcd7709f54a717ec48ca3d418e8d398be8d0db99d29dc27a2581210adb'),(0x4ce3a0,262,'b676733685f6cbdc440d4f4bf9073f75505375804559290d095ac1d55b673862'),(0x4aefd0,986,'c0bf619b219b40754a67dc510a06a8ec909a7ca9ff3ac3699ff437681487f2e8'),(0x4af3c0,556,'d476ba1697e0a7d164491eca0923465b327916d1928b22d1a71f69d76173b3f7'),(0x4b0390,322,'ee3ed8b9fb11a5a7de2445d3fed828bc0ce2a458c327ead29cf9ae334e914ccc'),(0x5933b0,30,'c4e2ac20479c5884bb28e74ba6e74a133b972200807bc58164d91308bd7490b2'),(0x5933d0,38,'2c896bfa56d3f519c2b4ffc72562002754e318046eaf56cddc73ea3fd2ce14f2'),(0x598f60,33,'3e1eac4b9f3e90e97005d517ba0a67dce90456c9a8e393afd9efd746eca185db'),(0x598f90,16,'29d7e7e2c711ad4bfe00eebaaead0136f19ebd886f2d87198f701bc380a6d141')]:self.assertEqual(hashlib.sha256(a.exe.get_data(address-0x400000,size)).hexdigest(),digest)
 def test_canonical_actor_finalization_tables(self):
  evidence.NativeBreedStartupValuesTests.setUpClass();a=evidence.NativeBreedStartupValuesTests()
  for table in [0x5b5510,0x5b7e28,0x5b88c0,0x5b92d8,0x5b9e98,0x5bad18,0x5b64c8,0x5ba5c8]:
   with self.subTest(table=hex(table)):self.assertEqual(struct.unpack('<I',a.exe.get_data(table+0x208-0x400000,4))[0],0x4a83a0)
if __name__=='__main__':unittest.main()
