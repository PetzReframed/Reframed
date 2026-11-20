import hashlib,os,struct,unittest
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Original EXE requires PETZ_GAME_DIR')
class NativeCaseIconCacheTests(unittest.TestCase):
 def test_complete_cache_owner_rows_resolver_and_unwind_bodies(self):
  raw=(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe').read_bytes();self.assertEqual(hashlib.sha256(raw).hexdigest(),'908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab');p=pefile.PE(data=raw);read=lambda a,n:p.get_data(a-0x400000,n)
  for address,size,expected in [('0x4d6950', 426, 'b528ed341da94098287ce2376935e90d0b81918f01b17435426a2fcddf365ea5'), ('0x4d6b00', 126, 'f087a2651a07df7d5262faf898bdc27dd47871b6a26c0d4043d916cf4d58d274'), ('0x4bbb20', 78, '52896d5b7ba81048d44d1b2c4227768507c02fc5510e3e8dee6410bcf29b493a'), ('0x4d7210', 62, 'df65979f4f0c3d935a53215a0aa542319a23bcf75a537dbc20238aba6679dce5'), ('0x4d7250', 257, 'a76909130a0ae4078ee1739cdb032f00fa3a2f0eb7aac5e1bdb99352a0e9690a'), ('0x4d7360', 147, '7069d37e14cb8096d365c722e00bf41fff48db035968d8aecf620e7957a1acc6'), ('0x4d6780', 22, '00489223ce72910031020e237f1d466304a4710a539c0a6c6f4a8ed8a19d85ca'), ('0x4d6b80', 19, '826eb04bd877cf65ac21f6d7650cc42aa5c6d37f6543af1004545f01849a556d'), ('0x491240', 99, '475a6a750efcc277e063076c508f0fa5066d45fae5ece9182e891124c0baf7bd'), ('0x59b130', 11, '0512734c355c167598591e4dc1209b37c1b6d6108c0fa41b975e016d167dc0d6'), ('0x59b160', 17, '0458b13d7feea12ceb24c4e649dae004ffa0ac0dc7ae98ee0e133920afdcb7ca'), ('0x4d6820', 22, '8c4566ba89d9b6633af9efd97bdcda9f53bb795f89f7b548174f88cba6a6bda8'), ('0x4d6840', 28, '6edc82fbe16e1099bfaf00d2ae161bcaa808f7a19c8986c858c1ae2882ea9887'), ('0x4d6860', 31, '0a49b765a387bb0e7582e4c35b0839947e70c44246a5892ea48928d6cc04788e'), ('0x4d6880', 197, '3fdf5b97617bd796c33a683374e5dbcc9e6c2c754b3127b0b7a91f381bd3854f'), ('0x4d71d0', 58, 'f982ddf3f6256205c8d73be8c67ac425556e9e8cb4a48286e5b25177d90ba4ad'), ('0x59b110', 8, '3421c4ffe610745d51436ad66aa3ff094a70ad2baa5d19a66c30e50bae328793')]:self.assertEqual(hashlib.sha256(read(int(address,16),size)).hexdigest(),expected,address)
  self.assertEqual(struct.unpack('<I',read(0x5b67f8,4))[0],0x4bbb20)
  self.assertEqual(read(0x4d6a62,5),bytes.fromhex('681a040000'))
  self.assertEqual(read(0x4d6a84,6),bytes.fromhex('8d8e4c040000'))
  imports={x.address:x.name for lib in p.DIRECTORY_ENTRY_IMPORT for x in lib.imports}
  self.assertEqual(imports[0x5a7524],b'LoadStringA');self.assertEqual(imports[0x5a7118],b'FreeLibrary');self.assertEqual(imports[0x5a70bc],b'DeleteObject')
  #The ordinary row-initialization EH action is the verified RET diagnostic.
  self.assertEqual(read(0x4098f0,1),b'\xc3')

 def test_all32_original_breeds_use_missing_menu_bitmap_fallback_not_custom_thumbnail(self):
  from tests.petz.test_native_breed_startup_values import NativeBreedStartupValuesTests as Evidence
  Evidence.setUpClass();count=0
  for row,pe,raw in Evidence().modules():
   self.assertEqual(hashlib.sha256(raw).hexdigest(),row['sha256'])
   kinds={entry.id:entry for entry in pe.DIRECTORY_ENTRY_RESOURCE.entries if entry.id is not None}
   bitmap_ids={entry.id for entry in kinds[2].directory.entries} if 2 in kinds else set()
   self.assertNotIn(1050,bitmap_ids,row['name'])
   blocks={entry.id for entry in kinds[6].directory.entries} if 6 in kinds else set()
   self.assertNotIn(1100//16+1,blocks,row['name']);self.assertNotIn(1101//16+1,blocks,row['name'])
   count+=1
  self.assertEqual(count,32)
 def test_cache_crt_guard_is_loader_zero_byte_in_data_virtual_tail(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  section=next(s for s in p.sections if s.Name.rstrip(b'\0')==b'.data')
  self.assertEqual((section.VirtualAddress,section.SizeOfRawData,section.Misc_VirtualSize),(0x238000,0x21000,0x3416c))
  self.assertGreaterEqual(0x26a918,section.VirtualAddress+section.SizeOfRawData)
  self.assertLessEqual(0x26a918+1,section.VirtualAddress+section.Misc_VirtualSize)
