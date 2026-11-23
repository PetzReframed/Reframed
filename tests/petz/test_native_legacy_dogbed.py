"""Original P4 Dogbed actor/descriptor ownership and explicit P5 compatibility."""
import hashlib,json,os,struct,unittest
from pathlib import Path
import pefile
from server.petz.assets import PeFile
from server.petz.legacy_filmstrip import decode_legacy_filmstrip,legacy_filmstrip_sprite
from tools.petz.assets.source import game_file
ROOT=Path(__file__).resolve().parents[2]
P4=Path(os.environ.get('PETZ4_GAME_DIR',''))/'Petz 4.exe'
P5=Path(os.environ.get('PETZ_GAME_DIR',''))/'Petz 5.exe'
ORIGINALS=P4.exists() and P5.exists(),'Set PETZ4_GAME_DIR and PETZ_GAME_DIR for original evidence'
SHA='1dbd4854e90debee9b8e0b899f2334ea66e94ab73f0476503538552b179e1ecc'
BODIES={'0x10e0': [224, '7f0ac371c7d7d8dea92e71ba1e7747c66d91ce0fac16690cc2ecaa92bee1ec67'], '0x11c0': [16, 'de60060aa74fcf963d903c2121463e0efed2ea7f5b8ee5bcf7a7493ed8a63f8a'], '0x11e0': [43, '548ed9d28e9dc3352708186f9430132a5b6b083a3a11d11582932bad6215d918'], '0x1210': [148, 'c589e99f58eda84ec07e3fc569c584219a911bad222b46ea293dc35a0804b4fd'], '0x12b0': [55, '0e34442c1883d5cb43c6f3c80d58331a56d688e8ac874b7a1c01ef074cd75a2c'], '0x12f0': [150, '1de124807f4729b9accc074b888cd055a06e345bf103239c5e3d995d29099592'], '0x1390': [461, '71b07a3569f543f0fdeb25c45052bad1a734abc2285f950d75e44cb4409bd1ae'], '0x1560': [163, 'f0ec31b2c419dcdfc46c4e029b13bb970b200c18f8f6b6a8c95a520f8d3cb441'], '0x1610': [583, 'f984f5d6a64f79aa1ca014517845cfb199c334bafa5d13e08bbc63c1b12ef544'], '0x1860': [12, '2a740f55cf48cd448aa8d185a77caa475e9ae9f8cdfa0cb8bc97c0594bb3f1d0'], '0x1870': [87, '8aadfccf043499a5431533cf0ce5729c345b07a9d953d1acf3f3e2fbb06391bc'], '0x18d0': [31, '00b3e7f6b218c664e224fc9a1ca1034db6e9444a6b586558cd2a0784906c0892'], '0x18f0': [12, '8cb4ce235c2e0b26af2ea90a5f2949382701a54d5dc3e15acde059906f2c2889'], '0x1900': [87, '7acbb9544d65bbafae2a93b3c044fd28f14297f48ec97200f9aa7444356efa71'], '0x1960': [31, '00b3e7f6b218c664e224fc9a1ca1034db6e9444a6b586558cd2a0784906c0892'], '0x1980': [46, 'cb506808f024650a36d83895dcc680994f36326f95e450e478678b35384a5a3d'], '0x19b0': [87, '8fb6848acf64ef264a94d9895d87a5dfe4099801e5c8ce0096a81921714480b6'], '0x1a10': [31, 'd0cd310cc1c34f8b64a4785405fedffeb720223e5645ab81ff1c116707fda55f'], '0x1a30': [64, '20348a071f7923b856c32c3eec01a54ff8c76c4a65d6a0d4a27de8a2036647ea'], '0x1a70': [456, '1cf1974cc83e98f1a12116402740bf4e6619ce58a703b5b1e39aafe3d4abacd4'], '0x2a10': [44, '2200f7e4531ed7b05f2ccce6763c174ed0d192f05c075cb735456ac5d6ac320c'], '0x2a40': [179, 'affb35665110f4d704fe405671c1799d620227ee492e6640802de16fd3972d4e'], '0x2b00': [32, '065766b1a04b7b396d9b24c41caad6be899b69bc1ba41db19f36ad473a0879ca'], '0x2b20': [33, 'c9fa36d3d1582884361f2da87a0795ba9dea21e08ebb93117e4c9a4a4aaffa87'], '0x2b60': [6, '4baff71a76436641f443b6fc286cf087f605cceeadd6344347c42a0e36e4f19f'], '0x2b70': [27, 'c41444094aa53c3bbca294b95a87dbc0843e775039a7b7ff7fd0ce352418740f'], '0x2c70': [361, 'f467ac2102c94b3f1b9149150fe13ce57c2d1f7210d3e887921278067d3abd6d'], '0x2de0': [28, '2271e8272b1e2aff800435e6c32881b039dafe0b734728970508290d03947874'], '0x2e00': [88, '879534d0225cc4db0ccaa85322005f6887f9e2f564b6ff398c9ae4f9db6cc942'], '0x2e60': [17, '4210be50542a465e077636554709b37a123ee63ab35e682091aa0b4270354d4c'], '0x2e80': [40, 'e05fe99679e52adbed26a486997a389c82cff1ee10e45e5147f66cd78bd8cf72'], '0x2eb0': [55, 'c12e675e11a3c53f5188939762f1554dfbf615dddfc100a96a14364ef868b2d0']}
EH={'0x4cd8': [[429065504, 1, 268455160], [4294967295, 268449264]], '0x4d00': [[429065504, 1, 268455200], [4294967295, 268449296]], '0x4d28': [[429065504, 1, 268455240], [4294967295, 268449328]], '0x4d50': [[429065504, 3, 268455280], [4294967295, 268449360, 0, 268449368, 0, 268449377]], '0x4e00': [[429065504, 1, 268455456], [4294967295, 268449552]], '0x4c20': [[429065504, 1, 268454976], [4294967295, 268449104]], '0x4c48': [[429065504, 1, 268455016], [4294967295, 268449152]], '0x4c70': [[429065504, 2, 268455056], [4294967295, 268449184, 0, 268449192]], '0x4ca0': [[429065504, 3, 268455104], [4294967295, 268449216, 4294967295, 268449224, 4294967295, 268449232]]}

class LegacyDogbedSource(unittest.TestCase):
 def pe(self):return pefile.PE(data=game_file('Resource/Toyz/Dogbed.toy').read_bytes())
 def test_original_identity_complete_actor_clones_query_factory_bodies(self):
  p=self.pe();self.assertEqual(hashlib.sha256(game_file('Resource/Toyz/Dogbed.toy').read_bytes()).hexdigest(),SHA)
  for address,(size,sha)in BODIES.items():
   with self.subTest(body=address):self.assertEqual(hashlib.sha256(p.get_data(int(address,16),size)).hexdigest(),sha)
 def test_constructor_properties_predicate_query_and_clone_unwind_maps(self):
  p=self.pe()
  for address,(info,rows)in EH.items():
   self.assertEqual(list(struct.unpack('<3I',p.get_data(int(address,16),12))),info)
   self.assertEqual(list(struct.unpack('<'+'I'*len(rows),p.get_data(info[2]-0x10000000,len(rows)*4))),rows)
  self.assertEqual(p.get_data(0x2b83,6),bytes.fromhex('c70600000000'))
 @unittest.skipUnless(*ORIGINALS)
 def test_original_layout_custom_slots_and_compatible_inherited_virtuals(self):
  p=self.pe();u=lambda r:struct.unpack('<I',p.get_data(r,4))[0]
  self.assertEqual(struct.unpack('<2i',p.get_data(0x47b8,8)),(-0x130,0x3ca0-0x130));self.assertEqual(p.get_data(0x2a5e,5),bytes.fromhex('68ac3c0000'))
  for slot,rva in {0:0x11e0,0x1a0:0x12f0,0x1b0:0x12b0,0x1f0:0x1a70,0x208:0x11c0,0x2ac:0x1560,0x2e8:0x1610}.items():self.assertEqual(u(0x44c0+slot),0x10000000+rva)
  self.assertEqual(u(0x448c+4),0x10001390);self.assertEqual(u(0x448c+8),0x10001a30)
  p4=pefile.PE(str(P4));p5=pefile.PE(str(P5));names={x.ordinal:x.name for x in p4.DIRECTORY_ENTRY_EXPORT.symbols if x.name};exports={x.name:0x400000+x.address for x in p5.DIRECTORY_ENTRY_EXPORT.symbols if x.name};imports={x.address:(x.name or names[x.ordinal])for d in p.DIRECTORY_ENTRY_IMPORT for x in d.imports if x.name or d.dll==b'*invalid*'}
  for old,new in [(0x28,0x28),(0x40,0x40),(0x170,0x170),(0x174,0x174),(0x178,0x178),(0x18c,0x18c),(0x190,0x190),(0x1fc,0x1f8),(0x21c,0x218),(0x220,0x21c),(0x2a8,0x2a4),(0x2b0,0x2ac),(0x2dc,0x2d8),(0x2e4,0x2e0)]:
   thunk=p.get_data(u(0x44c0+old)-0x10000000,6);self.assertEqual(thunk[:2],b'\xff\x25');native=imports[struct.unpack('<I',thunk[2:])[0]];self.assertEqual(struct.unpack('<I',p5.get_data(0x5ab954-0x400000+new,4))[0],exports[native])
 @unittest.skipUnless(*ORIGINALS)
 def test_descriptor_names_tables_and_same_named_p4_p5_field_copy_layout(self):
  p=self.pe();self.assertEqual(p.get_data(0x6144,4),struct.pack('<HH',0x4e9f,0x6202))
  for a,name in [(0x61a0,b'dogbed_rideOnDogbed'),(0x6188,b'dogbed_runAndSlidePlan')]:self.assertEqual(p.get_data(a,len(name)+1),name+b'\0')
  for a,values in [(0x47e8,[0x18d0,0x21c0,0x1870,0x1c40]),(0x47d4,[0x1960,0x22a0,0x1900,0x2500]),(0x47c4,[0x1a10,0x2580,0x19b0])]:self.assertEqual(list(struct.unpack('<'+'I'*len(values),p.get_data(a,len(values)*4))),[x+0x10000000 for x in values])
  p4=pefile.PE(str(P4));p5=pefile.PE(str(P5))
  # Both versions copy identical non-table bytes/fields around the library retain.
  for a,b,n in [(0x114e91,0x11aee1,92),(0x115001,0x11b051,24),(0x11e421,0x124a91,20)]:self.assertEqual(p4.get_data(a,n),p5.get_data(b,n))
 def test_all_original_resources_retained_and_derived_frames_are_exact(self):
  row=json.loads((ROOT/'tests/petz/fixtures/legacy-dogbed-candidate/inventory.json').read_text())[0];p=PeFile(game_file('Resource')/row['container']);self.assertEqual(row['sha256'],SHA);self.assertEqual(len(row['resources']),16);self.assertEqual(sum(r['size']for r in row['resources']),1521197)
  self.assertEqual(len([r for r in row['resources']if 'conversion'not in r]),len(p.resources))
  for r in row['resources']:
   data=legacy_filmstrip_sprite(p.get('FLH',r['name']),p.get('FLM',r['name']))if 'conversion'in r else p.data[r['offset']:r['offset']+r['size']]
   self.assertEqual(len(data),r['size']);self.assertEqual(hashlib.sha256(data).hexdigest(),r['sha256'])
  main=decode_legacy_filmstrip(p.get('FLH','DOGBED_X1'),p.get('FLM','DOGBED_X1'));away=decode_legacy_filmstrip(p.get('FLH','DOGBED_X1_AWAY'),p.get('FLM','DOGBED_X1_AWAY'));self.assertEqual([len(main['frames']),len(away['frames'])],[37,5])
if __name__=='__main__':unittest.main()
