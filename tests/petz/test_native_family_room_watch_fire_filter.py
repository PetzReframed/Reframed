import unittest,os,hashlib,struct
from pathlib import Path
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original modules required')
class WatchFireEvidence(unittest.TestCase):
 def test_full_body_and_imports(self):
  import pefile
  root=Path(os.environ['PETZ_GAME_DIR']);p=pefile.PE(str(root/'Resource'/'Area'/'Family Room.env'));exe=pefile.PE(str(root/'Petz 5.exe'))
  self.assertEqual(hashlib.sha256(p.get_data(0x1f80,0x847)).hexdigest(),'1ddfefa564c5e1cfa8258a3ed98e4fdd698459ac071cb697ac288ad0147864c0')
  self.assertEqual(struct.unpack('<I',p.get_data(0x6d10,4))[0],0x10001f80)
  self.assertEqual(struct.unpack('<I',p.get_data(0x6a14+0x1e4,4))[0],0x10001710)
  self.assertEqual(hashlib.sha256(p.get_data(0x1710,7)).hexdigest(),'36d1558369b97acdd8133cd023cbec2d4e207faf82a7a96a068f4a949e202430')
  self.assertEqual(p.get_data(0x9698,5),b'Fire\0')
  exports={x.ordinal:x.address+0x400000 for x in exe.DIRECTORY_ENTRY_EXPORT.symbols};imports={x.address:exports.get(x.ordinal) for d in p.DIRECTORY_ENTRY_IMPORT for x in d.imports}
  for address,target in [(0x10006374,0x4783f0),(0x100063c8,0x4eace0),(0x100063fc,0x530a80),(0x10006404,0x530b00),(0x10006408,0x4be0f0),(0x10006410,0x4b6510)]:self.assertEqual(imports[address],target)
  self.assertIn(b'.?AVCharacterSprite@@',p.get_data(0x9750,32));self.assertIn(b'.?AVPetSprite@@',p.get_data(0x9770,32))
  # The early RET is followed by material selection, scoring and both returns.
  self.assertEqual(p.get_data(0x2739,6),bytes.fromhex('ff90ec020000'))
  self.assertEqual(p.get_data(0x27c2,5),bytes.fromhex('e955fbffff'))

 def test_execute_body_plans_and_actions(self):
  import pefile
  root=Path(os.environ['PETZ_GAME_DIR']);p=pefile.PE(str(root/'Resource'/'Area'/'Family Room.env'))
  # vtable 6d04 +4 Execute 100027d0..10002941 (ret 8), then padding.
  self.assertEqual(struct.unpack('<I',p.get_data(0x6d08,4))[0],0x100027d0)
  self.assertEqual(hashlib.sha256(p.get_data(0x27d0,0x172)).hexdigest(),'458b2847db65c906b191b2b525f8bcd6a2974273916f051d94cd63be7aeb4628')
  self.assertEqual(p.get_data(0x293f,8),bytes.fromhex('c208009090909090'))
  imports={x.address:x.name for d in p.DIRECTORY_ENTRY_IMPORT for x in d.imports}
  self.assertEqual(imports[0x1000601c],b'rand');self.assertEqual(imports[0x1000600c],b'__RTDynamicCast');self.assertEqual(p.get_data(0x4c6e,6),bytes.fromhex('ff250c600010'))
  # Plan 34 with -4; plan 53 with actions 489 (fire put out) and 457/456 (watching).
  self.assertEqual(p.get_data(0x28db,7),bytes.fromhex('c7464422000000'));self.assertEqual(p.get_data(0x2928,7),bytes.fromhex('c74668fcffffff'))
  self.assertEqual(p.get_data(0x2873,14),bytes.fromhex('c7464435000000c74668e9010000'))
  self.assertEqual(p.get_data(0x28b9,5),bytes.fromhex('b8c9010000'));self.assertEqual(p.get_data(0x28c3,5),bytes.fromhex('b8c8010000'))

 def test_goal_name_buffer_and_all32_imports(self):
  import pefile,json,re
  root=Path(os.environ['PETZ_GAME_DIR']);exe=pefile.PE(str(root/'Petz 5.exe'))
  self.assertEqual(hashlib.sha256(exe.get_data(0x151f70,32)).hexdigest(),'c8a78db73777a5e41db71af88fc9a7cbb45b2acd889e5a0e0a7b141d90cd8e3a')
  self.assertEqual(exe.get_data(0x23a7a0,3),b'%d\0')
  self.assertEqual(exe.get_data(0x151ebc,4),struct.pack('<I',0x66b408))
  section=next(s for s in exe.sections if s.VirtualAddress<=0x26b3e8<s.VirtualAddress+s.Misc_VirtualSize)
  self.assertGreaterEqual(0x26b3e8,section.VirtualAddress+section.SizeOfRawData)
  exports={x.ordinal:x.address+0x400000 for x in exe.DIRECTORY_ENTRY_EXPORT.symbols}
  rows=[json.loads(x) for x in re.findall(r'\{"name"[^\n]+\}',(Path(__file__).parents[2]/'web/petz/native-breed-startup-values.js').read_text())];self.assertEqual(len(rows),32)
  for row in rows:
   module=pefile.PE(str(root/'Resource'/('Catz' if row['name'].endswith('.cat') else 'Dogz')/row['name']));a=struct.unpack('<I',module.get_data(row['vtableRva']+0x300,4))[0];code=module.get_data(a-0x10000000,6);self.assertEqual(code[:2],b'\xff\x25');imports={x.address:x for d in module.DIRECTORY_ENTRY_IMPORT for x in d.imports};self.assertEqual(exports[imports[struct.unpack('<I',code[2:])[0]].ordinal],0x551f70)
