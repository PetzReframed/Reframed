import hashlib,struct,unittest
import pefile
from server.petz.import_assets import load_project_assets
from server.petz.native_case_toy_inventory import INVENTORY
from server.petz.native_case_toy_resources import native_case_toy_resource_packet
EVIDENCE = [{'prefixes': ['Sprite_Ball_A1',
               'XDownload',
               'XDownload',
               'XDownload',
               'XDownload'],
  'exports': {'GetDLLVersion': 10784,
              'GetFilmstrip': 10704,
              'GetLoadInfo': 10432,
              'GetSprite': 10480},
  'filmstripHash': 'a6e2a07a063a6e5695f3ba8c2182ee92453fa919e30c3b869a0623918f220950',
  'loadInfoHash': '99a6c9887429b26584e3ea6f238dd3d90dfdeea90aed7d7e99da512543c5413d',
  'tableRva': 24900},
 {'prefixes': ['Sprite_SBox_D1',
               'Sprite_Seed_D1',
               'XDownload',
               'XDownload',
               'XDownload'],
  'exports': {'GetDLLVersion': 6416,
              'GetFilmstrip': 6336,
              'GetLoadInfo': 5376,
              'GetSprite': 5424},
  'filmstripHash': '1a92447bf2b2baa9628fd356c534c1806b53f928d2ddac8cd32a00d9212bfc26',
  'loadInfoHash': 'aa69b47803fd800d8cf8e95f9fa96394d2c54860ec0b98201526d846d552fe56',
  'tableRva': 20528},
 {'prefixes': ['Sprite_Ball_J1',
               'XDownload',
               'XDownload',
               'XDownload',
               'XDownload'],
  'exports': {'GetDLLVersion': 5504,
              'GetFilmstrip': 5424,
              'GetLoadInfo': 4848,
              'GetSprite': 4896},
  'filmstripHash': 'bc73dd7f06892f9b95b86d1fdf5e6d166604a8fb155471278f857896f9394280',
  'loadInfoHash': 'e557f786684c2a2f7b82e2cbe0c6c7115482f1f9bd1cd15248b68265c78cbaba',
  'tableRva': 12336},
 {'prefixes': ['Sprite_MBox_H1',
               'XDownload',
               'XDownload',
               'XDownload',
               'XDownload'],
  'exports': {'GetDLLVersion': 16800,
              'GetFilmstrip': 16720,
              'GetLoadInfo': 16448,
              'GetSprite': 16496},
  'filmstripHash': 'aeb86c751a0862b8e69c8fee05f283479971600f318b7125bb6b0b6b10ce0bb7',
  'loadInfoHash': 'e9661dfc8b21c00b494556f3684fb57f7b8a845996691d7bb4897711b9d32f0d',
  'tableRva': 33096},
 {'prefixes': ['Sprite_SBox_T1',
               'Sprite_Seed_T1',
               'XDownload',
               'XDownload',
               'XDownload'],
  'exports': {'GetDLLVersion': 6416,
              'GetFilmstrip': 6336,
              'GetLoadInfo': 5376,
              'GetSprite': 5424},
  'filmstripHash': '1a92447bf2b2baa9628fd356c534c1806b53f928d2ddac8cd32a00d9212bfc26',
  'loadInfoHash': 'aa69b47803fd800d8cf8e95f9fa96394d2c54860ec0b98201526d846d552fe56',
  'tableRva': 20528},
 {'prefixes': ['Sprite_Spra_W1',
               'Sprite_Mist_W1',
               'XDownload',
               'XDownload',
               'XDownload'],
  'exports': {'GetDLLVersion': 6176,
              'GetFilmstrip': 6096,
              'GetLoadInfo': 5136,
              'GetSprite': 5184},
  'filmstripHash': '18d5a60b066362115af6943aeb35233f254c14caa462a4fc7003a9ef24c66184',
  'loadInfoHash': 'eea9e995e1c5a203a3d2ec42719f4efd03cf5be05185a7cd512f0ddf38d8f440',
  'tableRva': 20528},
 {'prefixes': ['Sprite_Food_C1',
               'Sprite_Crum_C1',
               'XDownload',
               'XDownload',
               'XDownload'],
  'exports': {'GetDLLVersion': 6288,
              'GetFilmstrip': 6208,
              'GetLoadInfo': 5248,
              'GetSprite': 5296},
  'filmstripHash': 'c39bc53f3c57f993ea0de22705b2866f116c2919b8d50ffe2904525b4d99e877',
  'loadInfoHash': '22a1cdd06c91dd9b010d6a734358901475dd6735f43807da1ef5934c71fc6cca',
  'tableRva': 20528},
 {'prefixes': ['Sprite_Ball_T1',
               'XDownload',
               'XDownload',
               'XDownload',
               'XDownload'],
  'exports': {'GetDLLVersion': 5488,
              'GetFilmstrip': 5408,
              'GetLoadInfo': 4832,
              'GetSprite': 4880},
  'filmstripHash': 'bc73dd7f06892f9b95b86d1fdf5e6d166604a8fb155471278f857896f9394280',
  'loadInfoHash': 'e557f786684c2a2f7b82e2cbe0c6c7115482f1f9bd1cd15248b68265c78cbaba',
  'tableRva': 12336}]
class NativeCaseToyResourcesTests(unittest.TestCase):
 def test_exact_original_packet_and_export_bodies(self):
  assets=load_project_assets();packet=native_case_toy_resource_packet(assets)
  self.assertEqual(len(packet['modules']),8);self.assertEqual(sum(len(m['resources']) for m in packet['modules']),34)
  self.assertEqual(sum(r['size'] for m in packet['modules'] for r in m['resources']),51707)
  for module,evidence in zip(INVENTORY,EVIDENCE):
   raw=(assets.resource_root/module['container']).read_bytes();self.assertEqual(hashlib.sha256(raw).hexdigest(),module['sha256']);p=pefile.PE(data=raw)
   exports={x.name.decode():x.address for x in p.DIRECTORY_ENTRY_EXPORT.symbols};self.assertEqual(exports,evidence['exports'])
   code=p.get_data(exports['GetFilmstrip'],33);self.assertEqual(hashlib.sha256(code).hexdigest(),evidence['filmstripHash'])
   self.assertEqual(hashlib.sha256(p.get_data(exports['GetLoadInfo'],44)).hexdigest(),evidence['loadInfoHash'])
   self.assertEqual(struct.unpack('<I',code[18:22])[0]-p.OPTIONAL_HEADER.ImageBase,evidence['tableRva'])
   pointers=struct.unpack('<5I',p.get_data(evidence['tableRva'],20));self.assertEqual([p.get_string_at_rva(v-p.OPTIONAL_HEADER.ImageBase).decode() for v in pointers],evidence['prefixes'])
   imports={i.address:i.ordinal for d in p.DIRECTORY_ENTRY_IMPORT for i in d.imports}
   self.assertEqual(imports[struct.unpack('<I',code[25:29])[0]],4369)
   for row in module['resources']:self.assertTrue(row['type'] in ('6','10') or row['type']=='SPR' and row['name'].endswith('_AWAY'))

   version=p.get_data(exports['GetDLLVersion'],6);self.assertEqual(version[0],0xa1);self.assertEqual(version[5],0xc3);self.assertEqual(struct.unpack('<I',p.get_data(struct.unpack('<I',version[1:5])[0]-p.OPTIONAL_HEADER.ImageBase,4))[0],1140850692)
