import unittest,os,hashlib,struct,json,re
from pathlib import Path
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original modules required')
class PickUpPlanEvidence(unittest.TestCase):
 def test_complete_execute_and_phase_tables(self):
  import pefile
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  for address,size,digest in [(0x562960,2755,'9b3cc6a3a5fb3bbf233a9f149124a4eb94f1a39d6a80dfa7c5785129837c3684'),(0x563424,92,'8121248c0743528e63f60565c0b5b753e9424ce45b250fb0a43f15c3891dfb68'),(0x563480,49,'88c7780d559b32eade3591628c3be15912fb085cd9948ea462580a9d61c83d76'),(0x4db210,6,'a4ae91e3264ef3ed675d42b018652c5382b55000de1b6d7266981449c4f2d0d6')]:self.assertEqual(hashlib.sha256(p.get_data(address-0x400000,size)).hexdigest(),digest)
  self.assertEqual(struct.unpack('<I',p.get_data(0x5bee48+4-0x400000,4))[0],0x562960)
  table=struct.unpack('<23I',p.get_data(0x163424,92));mapping=p.get_data(0x163480,49)
  expected={0:0x5629d1,1:0x562c7e,2:0x562cb4,4:0x562d50,6:0x562d77,7:0x562dba,8:0x562d8a,11:0x562db6,12:0x562dce,14:0x562ab4,16:0x562f5f,19:0x562f7f,20:0x562f97,22:0x562ab4,24:0x563177,25:0x563196,26:0x56322a,28:0x562c47,36:0x56323d,40:0x563300,43:0x563341,44:0x563360,48:0x56337d}
  for phase in range(49):self.assertEqual(table[mapping[phase]],expected.get(phase,0x562bea))
 def test_all32_inherit_reset_and_plan_dependencies(self):
  import pefile
  root=Path(os.environ['PETZ_GAME_DIR']);p=pefile.PE(str(root/'Petz 5.exe'));exports={x.ordinal:x.address+0x400000 for x in p.DIRECTORY_ENTRY_EXPORT.symbols}
  rows=[json.loads(x) for x in re.findall(r'\{"name"[^\n]+\}',(Path(__file__).parents[1]/'web/native-breed-startup-values.js').read_text())];self.assertEqual(len(rows),32)
  for row in rows:
   module=pefile.PE(str(root/'Resource'/('Catz' if row['name'].endswith('.cat') else 'Dogz')/row['name']));imports={x.address:x for d in module.DIRECTORY_ENTRY_IMPORT for x in d.imports}
   for slot,target in [(0x744,0x4f5ba0),(0x748,0x4f5c40),(0x6b8,0x4f4990),(0x310,0x57e4c0),(0x350,0x4b5910)]:
    a=struct.unpack('<I',module.get_data(row['vtableRva']+slot,4))[0];code=module.get_data(a-0x10000000,6);self.assertEqual(code[:2],b'\xff\x25');self.assertEqual(exports[imports[struct.unpack('<I',code[2:])[0]].ordinal],target)
