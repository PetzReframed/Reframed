"""Exact original simple-clock layout, callbacks and complete inherited branches."""
from pathlib import Path
from hashlib import sha256
import json, os, struct, unittest
import pefile
from server.petz.assets import PeFile
from server.petz.ui_assets import decode_ui_sprite
from tools.petz.assets.source import game_file
ROOT=Path(__file__).resolve().parents[2]
GAME=Path(os.environ.get('PETZ_GAME_DIR',r'D:\Others\Petz 5'))
BODIES={'Art Deco Clock': {'0x1110': [190, '29d19f3219701f9cfb2bbd9ffff5b8463ca4e801f04429b72f50c0c69b7a3cea'], '0x11d0': [43, 'd3f5cddcab86b02758bfd1dd7bb2c5c247fde47f385163a3830ef145b6682dc6'], '0x1200': [6, 'da86140ee5ec2b405bfdd2a909b41e2db65b3a28a6595173805a8c6e5e9f9239'], '0x1210': [186, '4f7f8247490a3d5d5d5a94c525e31b6e3c6e92d9edaae6c0270827dab2878b99'], '0x12d0': [138, 'f08f282af28337c46b93c539b27d7002d5507bc5ad9203fd7e0a8d229829d8dc'], '0x1360': [86, '05080c6276f0b72621c1095604b222caf504997f16321ddbb60057b7cbcd0639'], '0x13c0': [44, 'b738bc838047f8ae53708431e413b2edac3f307a4834d96e296127a0407bfeb3'], '0x13f0': [271, '730ce1576cda9318089b23a7f648f7c6245de9fe187e66388ba392908945c9b2'], '0x1540': [33, 'bc73dd7f06892f9b95b86d1fdf5e6d166604a8fb155471278f857896f9394280']}, 'School Clock': {'0x1110': [190, '29d19f3219701f9cfb2bbd9ffff5b8463ca4e801f04429b72f50c0c69b7a3cea'], '0x11d0': [43, 'd3f5cddcab86b02758bfd1dd7bb2c5c247fde47f385163a3830ef145b6682dc6'], '0x1200': [6, 'da86140ee5ec2b405bfdd2a909b41e2db65b3a28a6595173805a8c6e5e9f9239'], '0x1210': [186, 'c1420432c60cd158cce82f5c1fe60704d243bbabc5044301bec7968738316499'], '0x12d0': [138, 'f08f282af28337c46b93c539b27d7002d5507bc5ad9203fd7e0a8d229829d8dc'], '0x1360': [86, '05080c6276f0b72621c1095604b222caf504997f16321ddbb60057b7cbcd0639'], '0x13c0': [44, 'b738bc838047f8ae53708431e413b2edac3f307a4834d96e296127a0407bfeb3'], '0x13f0': [271, '730ce1576cda9318089b23a7f648f7c6245de9fe187e66388ba392908945c9b2'], '0x1540': [33, 'bc73dd7f06892f9b95b86d1fdf5e6d166604a8fb155471278f857896f9394280']}}
BASE={'0x495be0': [239, '601afa95e131ae63f0ee3ce4dc60ce2ccd5fca2c4fd85effc40e49b95a0414c8'], '0x495d00': [390, 'fcb1e94110cf96a75b1e188f5a6fd42f459a09db1820968787410ac2cbfd44ba'], '0x495e90': [121, 'da30ba0a973f66e16ef2345fa5d90323f489925e10e242ef42b43568d6c7169c'], '0x495f10': [48, '002b46bb496c3c1a3477e2bd51bd67f178ecf924f08df3034c61678e80cb4add'], '0x495f40': [645, 'e79c4ddfc696edb5103e07b6ac52843900d082f690855534807c388f152970c4'], '0x4961d0': [255, 'bc915358ffe148c9d3cf7bd3b1294ef611fedfc6159ab47c08d44decf7607319'], '0x496660': [47, '1e86c1a9a41271326ac9254f54608bdce44eec6b691cba500f64b51527aa24c1'], '0x496320': [821, '8f4d3824945164de83cd69a5b3a069eca02029f3c5fd77c17bcaf0148eccfeb3']}

@unittest.skipUnless((GAME/'Resource/Toyz/Art Deco Clock.toy').exists(),'Original clock files required')
class SimpleClockSourceTests(unittest.TestCase):
 def test_complete_module_and_inherited_bodies(self):
  for name,pins in BODIES.items():
   pe=pefile.PE(str(GAME/'Resource/Toyz'/(name+'.toy')))
   for address,(size,digest) in pins.items():
    with self.subTest(module=name,address=address):self.assertEqual(sha256(pe.get_data(int(address,16),size)).hexdigest(),digest)
  pe=pefile.PE(str(GAME/'Petz 5.exe'))
  for address,(size,digest) in BASE.items():self.assertEqual(sha256(pe.get_data(int(address,16)-0x400000,size)).hexdigest(),digest)
 def test_canonical_tables_small_tail_and_captured_callbacks(self):
  exe=pefile.PE(str(GAME/'Petz 5.exe'));exports={e.ordinal:e.address+0x400000 for e in exe.DIRECTORY_ENTRY_EXPORT.symbols}
  texts=[]
  for name in BODIES:
   p=pefile.PE(str(GAME/'Resource/Toyz'/(name+'.toy')));imports={v.address:v.ordinal for dll in p.DIRECTORY_ENTRY_IMPORT for v in dll.imports}
   for table,slots in [(0x2490,{0:0x11d0,0x2a8:0x1360,0x2e4:0x1210}),(0x245c,{8:0x12d0})]:
    for slot,body in slots.items():self.assertEqual(struct.unpack('<I',p.get_data(table+slot,4))[0],body+0x10000000)
   for slot,body in {0x170:0x420660,0x174:0x420670,0x214:0x420940,0x3c:0x4a8180,0x40:0x4a82b0,0x74:0x496660,0x19c:0x495f40,0x1ac:0x4961d0,0x2ec:0x496320}.items():
    thunk=struct.unpack('<I',p.get_data(0x2490+slot,4))[0];code=p.get_data(thunk-0x10000000,6);self.assertEqual(code[:2],b'\xff\x25');self.assertEqual(exports[imports[struct.unpack('<I',code[2:])[0]]],body)
   self.assertEqual(struct.unpack('<2i',p.get_data(0x2788,8)),(-0x130,0x3b50))
   self.assertEqual(struct.unpack('<2i',p.get_data(0x2780,8)),(-4,0x84c))
   self.assertIn(bytes.fromhex('688c3c0000'),p.get_data(0x13f0,271))
   self.assertIn(bytes.fromhex('c786783c0000ffffffff'),p.get_data(0x1110,190))
   self.assertIn(bytes.fromhex('b9090000008bf08d7c241c83c408f3a5'),p.get_data(0x12d0,138))
   self.assertIn(bytes.fromhex('8b3e6a006a006a646a00ff1518200010'),p.get_data(0x1360,86))
   texts.append(next(s for s in p.sections if s.Name.startswith(b'.text')).get_data()[:3336])
  self.assertEqual([i+0x1000 for i,(a,b) in enumerate(zip(*texts)) if a!=b],[0x1231])
 def test_candidate_inventory_is_original_and_art_has_no_cuckoo_overlay(self):
  rows=json.loads((ROOT/'tests/petz/fixtures/simple-clock-candidates/inventory.json').read_text())
  self.assertEqual(len(rows),2)
  for row in rows:
   p=PeFile(game_file('Resource')/row['container']);self.assertEqual(sha256(p.data).hexdigest(),row['sha256'])
   self.assertEqual(len(row['resources']),11)
   for r in row['resources']:
    self.assertEqual(sha256(p.data[r['offset']:r['offset']+r['size']]).hexdigest(),r['sha256'])
    if r['type']=='SPR':
     groups=decode_ui_sprite(p.data[r['offset']:r['offset']+r['size']]);self.assertNotIn('TimeA',groups);self.assertNotIn('BirdA',groups)
     self.assertEqual(sum(map(len,groups.values())),5 if r['name'].endswith('_AWAY') else 28)

 def test_checkpoint_option_uses_original_signed_id_physical_byte_and_restore_group(self):
  exe=pefile.PE(str(GAME/'Petz 5.exe'))
  self.assertEqual(exe.get_data(0x5ad540-0x400000,64).split(b'\0',1)[0],b"%s %d's Physical")
  self.assertEqual(exe.get_data(0x495db2-0x400000,7),bytes.fromhex('0fbf8694360000'))
  self.assertEqual(exe.get_data(0x495de0-0x400000,10),bytes.fromhex('6a038d86693600006a01'))
  self.assertEqual(exe.get_data(0x495ebc-0x400000,6),bytes.fromhex('8dbe69360000'))
  self.assertEqual(exe.get_data(0x6458a4-0x400000,32).split(b'\0',1)[0],b'HangingA')
