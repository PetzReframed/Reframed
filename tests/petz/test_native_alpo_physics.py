import os,struct,unittest,json,math
from pathlib import Path
from hashlib import sha256
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'requires original executable')
class AlpoPhysicsEvidence(unittest.TestCase):
 def test_complete_physics_and_area_children(self):
  e=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  ranges=[(4889280, 11160, '9b19ae3b7a90f46badadf8bc78549010655d0bb221c82484fcc4e5d67f029c21'), (4887552, 17, '15825e95823d8792bf1441d3d989c0d3aa54db963f0e0c73dbe0f044d150591d'), (4904176, 17, 'c0391852af526b18169536fb828b1798dfd0784e8aaefd0811be90d9ebdf95b8'), (5158288, 127, '44d18d451ed660c908ea7153a31ab8d2c38779d439fb36215e0d64170f332a07'), (5157968, 268, '6aa6a83795d3a0112b14df93bbeb2c51ff89e234c5cc3c89d9c0c11f41c25e9b'), (4908064, 361, '72d73d1957ed65ff9215d3ab3e36518778e3d3f9f73a9bf73d3dde3cba2a2484'), (4922640, 77, '19596d0b39f8c108c436bf817475c485d233442a37767a7c414ce545b0c357be'), (4922752, 194, '621a1566fb2844c0c7bc951216f631cdca9b5065cbb72fdb1e04b737c201960c'), (4794480, 59, '85c34cf6af686979ab10cb210b1aadc6f598331a0c2bdead8c2476c3b8099941'), (4914592, 24, '8bbdc82f0bc4216975ad322d25ef7ab43b1dbcfb3030a67a9e212ee76d8ec623'), (4914752, 29, 'ba591baa146dff1dab452fbd1084580e9ead55a3c8f43cb02f333e5bb526a769'), (4909744, 85, '5af17e0b3c16de1050b611e90fc28cbae2091b1ce3c8026f46a9779a3f5c2af9')]
  ranges+=[(4880704, 304, 'c432ff957436edc7e3d75f504c1b8f7fd4d4d0442c66a2868ab34edb0746e184'), (4328480, 5, '330d07aeacf2d9103182d1a4304782bf56d1816731f174dffc87be14e92d0485'), (4328272, 7, '906bc61c464ecb4df5ee4011ef2e725e0f32da09a84de1d053a790ebde1a2575'), (4382896, 55, 'c12e675e11a3c53f5188939762f1554dfbf615dddfc100a96a14364ef868b2d0')]
  for a,n,h in ranges:
   with self.subTest(address=hex(a)):self.assertEqual(sha256(e.get_data(a-0x400000,n)).hexdigest(),h)
  for slot,address in [(0x2bc,0x4a9400),(0x2c0,0x4a9ac0)]:self.assertEqual(struct.unpack('<I',e.get_data(0x1b1d20+slot,4))[0],address)
  self.assertEqual(struct.unpack('<I',e.get_data(0x1ba5c8+0x34,4))[0],0x48d490)
  self.assertEqual(struct.unpack('<4I',e.get_data(0x1b5a3c,16)),(0x406470,0x403300,0x4929b0,0x4098f0))
  self.assertEqual(struct.unpack('<d',e.get_data(0x1bc130,8)),(0.005,))
  self.assertEqual(struct.unpack('<8I',e.get_data(0xeb53c,32)),(0x4eb51e,0x4eb51e,0x4eb50e,0x4eb52e,0x4eb51e,0x4eb52e,0x4eb52e,0x4eb50e))

 def test_inherited_family_collision_virtuals(self):
  e=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  for table in [0x5b9e98,0x5b1d20,0x5ad5ac,0x5b2098,0x5acb30,0x5b1998,0x5ba5c8,0x5b0ac0]:
   for slot,address in [(0x30,0x420c20),(0x27c,0x420b50),(0x2c,0x4a8040),(0x1b4,0x4a7940),(0x2bc,0x4a9400),(0x2c0,0x4a9ac0)]:self.assertEqual(struct.unpack('<I',e.get_data(table-0x400000+slot,4))[0],address)

 def test_room_collision_import_thunks(self):
  e=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Resource'/'Area'/'Family Room.env'))
  exports={v.ordinal:v.address+0x400000 for v in e.DIRECTORY_ENTRY_EXPORT.symbols}
  imports={v.address:v.ordinal for d in p.DIRECTORY_ENTRY_IMPORT for v in d.imports}
  for table in [0x6a14,0x6d80,0x66a0,0x70c4,0x7544]:
   for slot,address in [(0x28,0x420c10),(0x30,0x420c20),(0x18c,0x4206c0),(0x27c,0x420b50),(0x2c,0x4a8040),(0x1b4,0x4a7940),(0x2bc,0x4a9400),(0x2c0,0x4a9ac0)]:
    target=struct.unpack('<I',p.get_data(table+slot,4))[0];code=p.get_data(target-0x10000000,6)
    self.assertEqual(code[:2],b'\xff\x25');self.assertEqual(exports[imports[struct.unpack('<I',code[2:])[0]]],address)

 def test_all_breed_collision_import_thunks(self):
  root=Path(os.environ['PETZ_GAME_DIR']);e=pefile.PE(str(root/'Petz 5.exe'))
  exports={v.ordinal:v.address+0x400000 for v in e.DIRECTORY_ENTRY_EXPORT.symbols};count=0
  for line in (Path(__file__).resolve().parents[2]/'web'/'petz' / 'native-breed-startup-values.js').read_text().splitlines():
   if not line.strip().startswith('{"name"'):continue
   value=json.loads(line.strip().rstrip(','));p=pefile.PE(str(root/'Resource'/('Catz' if value['name'].endswith('.cat') else 'Dogz')/value['name']))
   imports={v.address:v.ordinal for d in p.DIRECTORY_ENTRY_IMPORT for v in d.imports};count+=1
   for slot,address in [(0x28,0x420c10),(0x30,0x420c20),(0x18c,0x4206c0),(0x27c,0x420b50),(0x2bc,0x405ce0),(0x2c0,0x4a9ac0),(0x2c,0x4a8040),(0x1b4,0x4a7940)]:
    target=struct.unpack('<I',p.get_data(value['vtableRva']+slot,4))[0];code=p.get_data(target-0x10000000,6)
    self.assertEqual(code[:2],b'\xff\x25');self.assertEqual(exports[imports[struct.unpack('<I',code[2:])[0]]],address)
  self.assertEqual(count,32)

 def test_adoption_toys_and_area_collision_imports(self):
  root=Path(os.environ['PETZ_GAME_DIR']);e=pefile.PE(str(root/'Petz 5.exe'))
  exports={v.ordinal:v.address+0x400000 for v in e.DIRECTORY_ENTRY_EXPORT.symbols}
  for name,table in [('Yarn Ball',0x34a0),('Rubber Star Ball',0x249c),('Milk Bottle',0x24dc),('Bone',0x24cc)]:
   p=pefile.PE(str(root/'Resource'/'Toyz'/f'{name}.toy'));imports={v.address:v.ordinal for d in p.DIRECTORY_ENTRY_IMPORT for v in d.imports}
   for slot,address in [(0x28,0x420c10),(0x30,0x420c20),(0x18c,0x4206c0),(0x27c,0x420b50),(0x2c,0x4a8040),(0x1b4,0x4a7940),(0x2bc,0x4a9400),(0x2c0,0x4a9ac0)]:
    target=struct.unpack('<I',p.get_data(table+slot,4))[0];code=p.get_data(target-0x10000000,6)
    self.assertEqual(code[:2],b'\xff\x25');self.assertEqual(exports[imports[struct.unpack('<I',code[2:])[0]]],address)
  p=pefile.PE(str(root/'Resource'/'Area'/'Adoption Center.env'));imports={v.address:v.ordinal for d in p.DIRECTORY_ENTRY_IMPORT for v in d.imports}
  for table in [0x59a8,0x5638,0x5e34]:
   for slot,address in [(0x28,0x420c10),(0x30,0x420c20),(0x18c,0x4206c0),(0x27c,0x420b50),(0x2c,0x4a8040),(0x1b4,0x4a7940),(0x2bc,0x4a9400),(0x2c0,0x4a9ac0)]:
    target=struct.unpack('<I',p.get_data(table+slot,4))[0];code=p.get_data(target-0x10000000,6)
    self.assertEqual(code[:2],b'\xff\x25');self.assertEqual(exports[imports[struct.unpack('<I',code[2:])[0]]],address)
  for slot,address in [(0xa4,0x4ad4f0),(0xac,0x4ae420),(0xc0,0x4afda0),(0xd8,0x4afe40)]:
   target=struct.unpack('<I',p.get_data(0x5cc0+slot,4))[0];code=p.get_data(target-0x10000000,6)
   self.assertEqual(code[:2],b'\xff\x25');self.assertEqual(exports[imports[struct.unpack('<I',code[2:])[0]]],address)
  self.assertEqual(struct.unpack('<I',p.get_data(0x5cc0+0xf0,4))[0],0x100031e0)
  self.assertEqual(sha256(p.get_data(0x31e0,27)).hexdigest(),'2ccecd172cc267b687c402f421ba001ecbbcdede6fe89ba0defb66062abc1f89')
  self.assertEqual(exports[imports[0x10005520]],0x4aeab0)

 def test_application_particle_and_utility_collision_slots(self):
  e=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  self.assertEqual(e.get_data(0xaa0b9,11),bytes.fromhex('c7842460010000b8795a00'))
  for table in [0x5bcf94,0x5bcc40,0x5bbe20,0x5bad18,0x5bb3d8,0x5b7124]:
   for slot,address in [(0x28,0x420c10),(0x30,0x420c20),(0x18c,0x4206c0),(0x27c,0x420b50),(0x2c,0x4a8040),(0x1b4,0x4a7940),(0x2bc,0x4cb610 if table==0x5b7124 else 0x4a9400),(0x2c0,0x4a9ac0)]:
    self.assertEqual(struct.unpack('<I',e.get_data(table-0x400000+slot,4))[0],address)

 def test_original_physics_constants(self):
  e=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  values={0x5b5470:math.pi,0x5b5480:math.pi*2,0x5b54b0:6.5,0x5b5830:70.,0x5b5838:12.,0x5b5840:2.7,0x5b5848:0.97,0x5b5850:0.05,0x5b5858:0.7,0x5b5860:13.,0x5b5868:1/700,0x5b5870:0.15,0x5b5878:-0.15,0x5b5880:2.,0x5b5888:-2.7,0x5b5890:0.006,0x5b5898:1/2.7,0x5b58a0:15.,0x5b58a8:0.6,0x5b58b0:0.001,0x5b58b8:20.}
  for address,value in values.items():self.assertEqual(struct.unpack('<d',e.get_data(address-0x400000,8))[0],value)
  self.assertEqual(struct.unpack('<f',e.get_data(0x1a9590,4))[0],0.)

 def test_still_toy_beyond_screen_is_tossed_back(self):
  # DoDefaultPhysics 4ac387..4ac595: unless +3664, a toy whose grab rectangle (+228)
  # lies beyond the screen ([esp+68] left, [esp+70] right, [esp+74] bottom, which
  # the On-screen Tips banner shortens by 35) and whose speed is exactly 0 is tossed
  # back: speed (1.0-friction)*70+2 towards a random point, and a top below the
  # screen bottom is set to it (4ac56d), in rolling mode 1. A ridden Sled that
  # stops below the screen bottom comes back up this way.
  e=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));code=e.get_data(0x4ac387-0x400000,0x4ac595-0x4ac387)
  self.assertEqual(sha256(code).hexdigest(),'dc9444720c873c8bc428244c6bcfecb447aba48055b11f32e03325e9917922fc')
  at=lambda a,n:code[a-0x4ac387:a-0x4ac387+n].hex()
  self.assertEqual(at(0x4ac387,14),'8a866436000084c00f8500020000') # +3664 skips
  self.assertEqual(at(0x4ac399,6),'ff9228020000') # GetGrabRect
  self.assertEqual(at(0x4ac3b3,24),'8b7c24683bc77e103b4c24707d0a3b5424740f8cca010000') # right<=left, left>=right, else top<bottom skips
  self.assertEqual(at(0x4ac3cb,12),'dd86d03b0000dc1d78955a00') # speed == 0.0
  self.assertEqual(at(0x4ac4fb,31),'dd0540955a00dca42414010000dc0d30585b00dc0580585b00dd96d03b0000') # (1.0-friction)*70+2
  self.assertEqual(at(0x4ac56d,22),'8b4c24188b4424743bc87e122bc103c8894c24188b4c') # top>bottom: move to bottom
  self.assertEqual(at(0x4ac58b,10),'c786103c000001000000') # +3c10 = 1
  self.assertEqual([struct.unpack('<d',e.get_data(a-0x400000,8))[0] for a in(0x5a9540,0x5a9578,0x5b5830,0x5b5880)],[1.,0.,70.,2.])
