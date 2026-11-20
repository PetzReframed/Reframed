import os,hashlib,struct,unittest,json,re
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR')
class PetIconEvidence(unittest.TestCase):
 def test_full_bodies_and_all32_module_icon_and_species_slots(self):
  root=Path(os.environ['PETZ_GAME_DIR']);p=pefile.PE(str(root/'Petz 5.exe'))
  self.assertEqual(hashlib.sha256(p.get_data(0x17ead0,86)).hexdigest(),'e2a27281617dfa9e030ac79be77165822dea7c5fc610b4d75065dddc254f7045')
  text=(Path(__file__).resolve().parents[2]/'web/petz/native-breed-startup-values.js').read_text();rows=[json.loads(x) for x in re.findall(r'\{"name"[^\n]+\}',text)];self.assertEqual(len(rows),32)
  exports={x.ordinal:x.address+0x400000 for x in p.DIRECTORY_ENTRY_EXPORT.symbols}
  for row in rows:
   m=pefile.PE(str(root/'Resource'/('Catz' if row['name'].endswith('.cat') else 'Dogz')/row['name']));imports={x.address:x for d in m.DIRECTORY_ENTRY_IMPORT for x in d.imports};target=struct.unpack('<I',m.get_data(row['vtableRva']+0x478,4))[0]-0x10000000
   if row['kind'] in ['bunny','pig']:
    self.assertEqual(target,0x19c0 if row['kind']=='bunny' else 0x2070)
    expected=bytes.fromhex('8b81644b00008a90b0bb050084d274078b81e44b0000c38b81e84b0000c3') if row['kind']=='bunny' else bytes.fromhex('8b81644b00008a90b0bb050084d274078b81fc4b0000c38b81004c0000c3')
    self.assertEqual(m.get_data(target,30),expected)
   else:
    self.assertEqual(m.get_data(target,2),bytes.fromhex('ff25'));self.assertEqual(exports[imports[struct.unpack('<I',m.get_data(target+2,4))[0]].ordinal],0x57ead0)

   species=struct.unpack('<I',m.get_data(row['vtableRva']+0x14,4))[0]-0x10000000
   if row['kind'] in ['bunny','pig']:
    self.assertEqual(m.get_data(species,3),bytes.fromhex('32c0c3'))
   else:
    self.assertEqual(m.get_data(species,2),bytes.fromhex('ff25'))
    self.assertEqual(exports[imports[struct.unpack('<I',m.get_data(species+2,4))[0]].ordinal],0x4fa790 if row['name'].endswith('.cat') else 0x4b9230)
