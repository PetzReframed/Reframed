import os,unittest,hashlib,struct,json,re
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'requires original game')
class GoToPlanEvidence(unittest.TestCase):
 def test_complete_body_phase_table_and_children(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  for a,n,d in [(0x55bcc0,1298,'664aaa1365b21909f5a0bca990716f0ad6f3b143667ddbc38ba3efd2f3a9b2fc'),(0x4f3e30,38,'f5c1580cdeec363c93609ed0054b0ab36943614a36d97ce409f59bd2626bbb3a'),(0x490a00,38,'ddcb005b8e33534416629e51f528fb6a37b3e9fe99ec04c32727a2511698d80a'),(0x490bc0,41,'5e9b6a82e28637af7d06d22205b9c6c88baf07bd98567ddcaa1fb1e5a7d8b20c')]:self.assertEqual(hashlib.sha256(p.get_data(a-0x400000,n)).hexdigest(),d)
  self.assertEqual(struct.unpack('<I',p.get_data(0x1bec6c,4))[0],0x55bcc0)
  self.assertEqual(p.get_data(0x15be0a,6),bytes.fromhex('8b88ac020000'))
  self.assertEqual(p.get_data(0x15be15,6),bytes.fromhex('898f90000000'))
  self.assertEqual(struct.unpack('<7I',p.get_data(0x15c1d4,28)),(0x55be51,0x55beab,0x55bf0c,0x55c17b,0x55bfd7,0x55c0aa,0x55bfee))
  self.assertEqual(list(p.get_data(0x15c1f0,15)),[0,1,2,6,3,6,6,6,4,6,3,6,5,6,3])
 def test_all32_inherit_rotation_and_screen_gate(self):
  root=Path(os.environ['PETZ_GAME_DIR']);p=pefile.PE(str(root/'Petz 5.exe'));exports={x.ordinal:x.address+0x400000 for x in p.DIRECTORY_ENTRY_EXPORT.symbols}
  rows=[json.loads(x) for x in re.findall(r'\{"name"[^\n]+\}',(Path(__file__).parents[2]/'web/petz/native-breed-startup-values.js').read_text())];self.assertEqual(len(rows),32)
  for row in rows:
   module=pefile.PE(str(root/'Resource'/('Catz' if row['name'].endswith('.cat') else 'Dogz')/row['name']));imports={x.address:x for d in module.DIRECTORY_ENTRY_IMPORT for x in d.imports}
   for slot,target in[(0x65c,0x4f3e30),(0x930,0x4cfe90)]:
    a=struct.unpack('<I',module.get_data(row['vtableRva']+slot,4))[0];code=module.get_data(a-0x10000000,6);self.assertEqual(code[:2],b'\xff\x25');self.assertEqual(exports[imports[struct.unpack('<I',code[2:])[0]].ordinal],target)
