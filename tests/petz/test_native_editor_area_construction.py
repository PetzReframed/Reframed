import hashlib,os,struct,unittest
from pathlib import Path
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original game required')
class EditorConstructionSource(unittest.TestCase):
 def setUp(self):
  import pefile
  root=Path(os.environ['PETZ_GAME_DIR']);path=root/'Resource'/'Area'/'Editor.env'
  self.assertEqual(hashlib.sha256(path.read_bytes()).hexdigest(),'7b0584743d79996b72d035d32c6709caa25522cc533efd23267b2387a0c7c7ba')
  self.pe=pefile.PE(str(path));self.exe=pefile.PE(str(root/'Petz 5.exe'))
 def test_complete_constructor_and_all_56_unwind_states(self):
  for start,end,digest in [(0xa440,0xb40a,'637a3150e76f08ca18052e777d85a6d83d61cee3334a0b7208abe9b6abb569f6'),(0x1b210,0x1b5b9,'e41b0b6d0431be2597a7751a1e1b27d8e0cce7672ff0637921f6ee3aa58b5afd'),(0x21e70,0x22050,'1a045a1639227e36a69b8c5c05ba2772c831d9c5e27c87b917b276b1a6655bc0')]:
   self.assertEqual(hashlib.sha256(self.pe.get_data(start,end-start)).hexdigest(),digest)
  self.assertEqual(struct.unpack('<II',self.pe.get_data(0x21e74,8)),(56,0x10021e90))
  self.assertEqual(self.pe.get_data(0x20420,8),struct.pack('<ii',-4,0x101c))
 def test_full_vector_string_and_partial_array_helpers(self):
  for start,end,digest in [(0x189a0,0x18a7b,'b94d157f98a91c8d8f409a4d0d5ab3fc6469c6e482216349232189315bceef7d'),(0x18a80,0x18b76,'19371d4c3a10da80d6a4fd0b474a4fb2d266d668fbab02359f9135c4db64c89b'),(0x18c40,0x18cb8,'26e03499019f2f0b9f5b7d51f150fc43a33e9bfb2c1233249922c7595c10999f'),(0x18660,0x18701,'1732686a416253443264364b62739cc71a53fb9f210c60b5be99653d8be2282c'),(0x44e0,0x45f2,'9648192ad54368a813cbc70c2f08827343ca70f43aa047ba41df082e58370b2d'),(0x4490,0x44da,'9c5d190d86249b670427047948b4597c22b3c47b0766438c112816bb52805284'),(0x19dbc,0x19e3e,'7b58f957dc5af9560b489a870dadfc8b73407a00b08e4e2f4844eb443362e1e1')]:
   self.assertEqual(hashlib.sha256(self.pe.get_data(start,end-start)).hexdigest(),digest)
  for start in [0x18970,0x18d90,0x18dc0,0x18df0,0x18e20,0x18f00,0x18f30,0x18f80,0x18380,0x17e40]:self.assertEqual(hashlib.sha256(self.pe.get_data(start,44)).hexdigest(),'69536bddd0cd2a0d0d2bfe04a7e85c0f4479dca37bb2846c982bd9df19ea8973')
 def test_actual_imports_and_static_option_key(self):
  for start,end,digest in [(0x4d6780,0x4d6796,'00489223ce72910031020e237f1d466304a4710a539c0a6c6f4a8ed8a19d85ca'),(0x491410,0x4914b8,'8a92396b6e23ac6f65e2493b1e47e9ca248e0b8f950d3fd90fa95cbb977f188e')]:self.assertEqual(hashlib.sha256(self.exe.get_data(start-0x400000,end-start)).hexdigest(),digest)
  imports={s.address:s.ordinal for d in self.pe.DIRECTORY_ENTRY_IMPORT for s in d.imports};exports={s.ordinal:s.address+0x400000 for s in self.exe.DIRECTORY_ENTRY_EXPORT.symbols}
  for address,target in [(0x1001d6d4,0x4afae0),(0x1001d6b8,0x4afee0),(0x1001d594,0x441980),(0x1001d6cc,0x4d6780),(0x1001d510,0x490ef0),(0x1001d50c,0x491240),(0x1001d6c8,0x491410),(0x1001d6bc,0x4911d0),(0x1001d6c4,0x6658d0)]:self.assertEqual(exports[imports[address]],target)
  self.assertEqual(struct.unpack('<I',self.pe.get_data(0x24154,4))[0],0x100243b0)
  self.assertEqual(self.pe.get_data(0x243b0,26),b'Playscene Editor Advanced\0')


 def test_editor_host_rtti_excludes_alpo_and_bounds_extend_native_top(self):
  read=lambda va,n:self.pe.get_data(va-0x10000000,n)
  word=lambda va:struct.unpack('<I',read(va,4))[0]
  col=word(0x100202dc-4);hierarchy=word(col+16);count,array=struct.unpack('<II',read(hierarchy+8,8))
  self.assertEqual(count,13)
  names=[read(word(word(array+i*4))+8,100).split(b'\0')[0] for i in range(count)]
  self.assertEqual(names,[b'.?AVArea_Editor@@',b'.?AVDownloadArea@@',b'.?AVArea@@',b'.?AVHost@@',b'.?AVXSmartObject@@',b'.?AVXDLink@@',b'.?AVXSound@@',b'.?AVXDownload@@',b'.?AVBannerAble@@',b'.?AVXPolyRegionQuerry@@',b'.?AVAboveSurfaceDesc@@',b'.?AVBelowSurfaceDesc@@',b'.?AVArea_Editor_Header@@'])
  self.assertEqual(word(0x100202dc+0xf0),0x1000f010)
  self.assertEqual(read(0x1000f010,27),bytes.fromhex('568b74240856ff157cd101108b46040518fcffff8946045ec20400'))
  imports={x.address:x.ordinal for d in self.pe.DIRECTORY_ENTRY_IMPORT for x in d.imports};exports={x.ordinal:x.address+0x400000 for x in self.exe.DIRECTORY_ENTRY_EXPORT.symbols}
  self.assertEqual(exports[imports[0x1001d17c]],0x4aeab0)
