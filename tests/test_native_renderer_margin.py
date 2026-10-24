import os, unittest
from pathlib import Path
from hashlib import sha256
import pefile

@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'original EXE required')
class RendererMarginEvidence(unittest.TestCase):
 def test_complete_crt_initializer_and_constant(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  self.assertEqual(sha256(p.get_data(0x8da90,16)).hexdigest(),'69a00368fbc9f341f0e1038ed98552b84b88055f3e05c99b3acf018c058db1c1')
  self.assertEqual(p.get_data(0x1ab488,4),bytes.fromhex('80000000'))

 def test_mouse_reference_vector_crt_constructor_and_exit(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  for address,size,digest in [(0x4caa10,48,'24a0921b17d498a5bfdeec528e82bd0146840c5e5fd31fef8f2f42871e1f6487'),(0x4caa40,70,'75df5cf7f11bc07cd23dc1a98fb6ff5c46705987d87b53fe90ab8c915b288a0c')]:
   self.assertEqual(sha256(p.get_data(address-0x400000,size)).hexdigest(),digest)

 def test_banner_static_bytes_and_crt_bodies(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  for address,size,digest in [(0x647d28,576,'831c8f4322be9ab8b2e3c3f2d0f92c30c0bb2334d25ce45d2b585253889a8b10'),(0x4b3ca0,42,'8750cc066faa9ec490237e3dfd2bce0240e5c84d54dae2a331f4ecf57e7c4d3f'),(0x4b3cd0,51,'3011dc0ff8502fe42dc26d9332b6b2e5ffe99e9f80c27a1c9d4e3f09af5ce0f4')]:
   self.assertEqual(sha256(p.get_data(address-0x400000,size)).hexdigest(),digest)

 def test_cursor_identity_and_host_dispatch(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  self.assertEqual(p.get_data(0x1b64c8+0x10,4),bytes.fromhex('70264b00'))
  self.assertEqual(p.get_data(0x1b64c8+0x188,4),bytes.fromhex('90a64b00'))
  self.assertEqual(sha256(p.get_data(0xba690,5)).hexdigest(),'71e5ad607aebe2f405284448f22f0691ec12911a2d24605a3a6e91e24a6e0f8d')
  self.assertEqual(p.get_data(0x1b6494+0x1c,4),bytes.fromhex('80915100'))
  self.assertEqual(p.get_data(0x119180,3),bytes.fromhex('c20800'))

 def test_complete_pending_registry_refresh(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  self.assertEqual(sha256(p.get_data(0xdaf00,566)).hexdigest(),'d5c1dc53c7c87df614cdbec09478b34e9bb3025412dac143e93cae0faca31e73')

 def test_base_area_show_window_and_canonical_tables(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  self.assertEqual(sha256(p.get_data(0xae970,54)).hexdigest(),'cbf6644cde51bbd36a994f840677cee121c6cf3447a51404e1105f78a9cb1c5a')
  self.assertEqual(p.get_data(0x2587fc,4),bytes(4))
  for table in [0x5b590c,0x5b7c54,0x5b5d84,0x5b5ec0,0x5b7b10]:
   self.assertEqual(p.get_data(table-0x400000+0x108,4),bytes.fromhex('70e94a00'))

 def test_download_and_environment_host_once_only_targets(self):
  import struct
  root=Path(os.environ['PETZ_GAME_DIR']);p=pefile.PE(str(root/'Petz 5.exe'))
  self.assertEqual(p.get_data(0x1b5a7c+28,4),bytes.fromhex('80915100'))
  for name,table,target in [('Family Room.env',0x73e0,0x10003af0),('Adoption Center.env',0x5cc0,0x10002d10)]:
   module=pefile.PE(str(root/'Resource'/'Area'/name))
   self.assertEqual(struct.unpack('<I',module.get_data(table+28,4))[0],target)

 def test_download_rectangle_is_twenty_bytes_of_original_bss(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  section=p.get_section_by_rva(0x26a0c8)
  self.assertGreaterEqual(0x26a0c8,section.VirtualAddress+section.SizeOfRawData)
  self.assertLessEqual(0x26a0c8+20,section.VirtualAddress+section.Misc_VirtualSize)

 def test_texture_cache_crt_and_exit(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  for address,size,digest in [(0x491720,42,'8693e0fd18b79265d68f46d40fb33493a1e5ca4ab070d3795046eb268b347226'),(0x491750,90,'f1914b29f2f776ed26c240783f50b15cb2197055370d798b067067ffc947dbc1')]:
   self.assertEqual(sha256(p.get_data(address-0x400000,size)).hexdigest(),digest)
