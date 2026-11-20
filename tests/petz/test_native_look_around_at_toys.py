import os,unittest,struct,hashlib,json,re
from pathlib import Path
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable and breeds required')
class LookAroundEvidence(unittest.TestCase):
 def test_complete_random_gaze_body(self):
  import pefile
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  self.assertEqual(hashlib.sha256(p.get_data(0x4b7330-0x400000,235)).hexdigest(),'4ccc7f94bd9ba0a479a21680b49ad91ba3caf48684550feb84d61c1d0e5750f8')
 def test_complete_reached_goal37_body_and_descriptor(self):
  import pefile
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  self.assertEqual(hashlib.sha256(p.get_data(0x53f860-0x400000,123)).hexdigest(),'8cc5b65318b38da2420b6baf25c7ea72497da850551307eb814bdb81584c941c')
  self.assertEqual(struct.unpack('<I',p.get_data(0x5be4c4-0x400000,4))[0],0x53f860)
 def test_complete_state35_body_and_descriptor(self):
  import pefile
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  self.assertEqual(hashlib.sha256(p.get_data(0x50b1f0-0x400000,879)).hexdigest(),'ce2209bc3d02a7fc72da1b19126340eb77904f94136b02b4d8b76cb1bb915de7')
  self.assertEqual(struct.unpack('<I',p.get_data(0x5be1ac-0x400000,4))[0],0x50b1f0)
 def test_full_goal_plan_and_entry_bodies_and_all32_targets(self):
  import pefile
  root=Path(os.environ['PETZ_GAME_DIR']);p=pefile.PE(str(root/'Petz 5.exe'));exports={x.ordinal:x.address+0x400000 for x in p.DIRECTORY_ENTRY_EXPORT.symbols}
  for a,n,d in [(0x5423c0,55,'d5de46e336583a37a41656a3230939642b83842365e0b8a49d4b67f9e07e8463'),(0x55eb10,204,'04953ba3aabbd9433804f23c05515b55ba6fa6220b1b6cb69a971996cb6fa3ea'),(0x4f4a00,38,'01c5254e2c908174ed1d80a55ad178f8e8fe869b27926107703d7218077a800d')]:self.assertEqual(hashlib.sha256(p.get_data(a-0x400000,n)).hexdigest(),d)
  for table,target in [(0x5be5d8,0x5423c0),(0x5bed38,0x55eb10)]:self.assertEqual(struct.unpack('<I',p.get_data(table+4-0x400000,4))[0],target)
  rows=[json.loads(x) for x in re.findall(r'\{"name"[^\n]+\}',(Path(__file__).parents[2]/'web/petz/native-breed-startup-values.js').read_text())];self.assertEqual(len(rows),32)
  for row in rows:
   m=pefile.PE(str(root/'Resource'/('Catz' if row['name'].endswith('.cat') else 'Dogz')/row['name']));imports={x.address:x.ordinal for d in m.DIRECTORY_ENTRY_IMPORT for x in d.imports}
   for slot,target in [(0x6bc,0x4f4a00),(0x3a8,0x4b7330)]:
    address=struct.unpack('<I',m.get_data(row['vtableRva']+slot,4))[0];code=m.get_data(address-0x10000000,6);self.assertEqual(code[:2],b'\xff\x25');self.assertEqual(exports[imports[struct.unpack('<I',code[2:])[0]]],target)
