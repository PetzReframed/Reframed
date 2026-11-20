import os, unittest, struct, hashlib, json, re
from pathlib import Path
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'original executable and breeds required')
class RecursiveResetEvidence(unittest.TestCase):
 def test_complete_bodies_recursive_slot_and_all32_breed_targets(self):
  import pefile
  root=Path(os.environ['PETZ_GAME_DIR']);p=pefile.PE(str(root/'Petz 5.exe'))
  for address,size,digest in [(0x47e820,1302,'a949b2da1c90754f9b0e7c802ce10494892d7f51fcd96376c0a7c961ed0633e2'),(0x57f980,35,'db507a479ce486e64969eda8376e215f9a4e2ca86f57d3f1c6b2f92968d7452b')]:self.assertEqual(hashlib.sha256(p.get_data(address-0x400000,size)).hexdigest(),digest)
  self.assertEqual(p.get_data(0x47e895-0x400000,13),bytes.fromhex('8b066a05538bceff9084000000'))
  exports={x.ordinal:x.address+0x400000 for x in p.DIRECTORY_ENTRY_EXPORT.symbols}
  rows=[json.loads(x) for x in re.findall(r'\{"name"[^\n]+\}',(Path(__file__).parents[2]/'web/petz/native-breed-startup-values.js').read_text())];self.assertEqual(len(rows),32)
  for row in rows:
   m=pefile.PE(str(root/'Resource'/('Catz' if row['name'].endswith('.cat') else 'Dogz')/row['name']));imports={x.address:x.ordinal for d in m.DIRECTORY_ENTRY_IMPORT for x in d.imports};address=struct.unpack('<I',m.get_data(row['vtableRva']+0x84,4))[0];code=m.get_data(address-0x10000000,6);self.assertEqual(code[:2],b'\xff\x25');self.assertEqual(exports[imports[struct.unpack('<I',code[2:])[0]]],0x57f980)
