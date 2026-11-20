import hashlib,os,unittest,json,struct
from pathlib import Path
from tests.petz import test_native_breed_startup_values as evidence
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR')
class PetActionMappingEvidence(unittest.TestCase):
 def test_complete_bodies_and_tables(self):
  evidence.NativeBreedStartupValuesTests.setUpClass();exe=evidence.NativeBreedStartupValuesTests.exe
  for a,n,h in [(0x57d400,91,'c2754a88076f89aa80eb0cdfa2ef9b1e7da93b08c99af78f4677f7f53d0e8c6e'),(0x57d460,86,'8a273116b6660c412a4a1b9a99625f910847b5d717d239ed44d5dd3b9895c911'),(0x6527fc,5824,'47e972958b552fae61cf6eb41739726e909d253a24a796c30bf216f0e800f948')]:self.assertEqual(hashlib.sha256(exe.get_data(a-0x400000,n)).hexdigest(),h)
  self.assertEqual(hashlib.sha256(exe.get_data(0x17d5a0,128)).hexdigest(),'5155d5bc2c190f36c58b0dbb5bb204a1ca9db525594957e535a79f23b1721858')
  tables=json.loads((Path(__file__).parents[2]/"web/petz/native-pet-action-mapping.js").read_text().split("const tables=",1)[1].split(";",1)[0])
  self.assertEqual(b"".join(struct.pack("<728i",*row) for row in tables),exe.get_data(0x2527fc,5824))
  self.assertEqual(hashlib.sha256(exe.get_data(0x17d810,150)).hexdigest(),'3e6cd2a9a7d97cb8e1f84735acf71855104eff0a6d42844d8c70ccb4c5018715')
  self.assertEqual(hashlib.sha256(exe.get_data(0x20b90,31)).hexdigest(),'11283bf46193a66e2586befb6d8e2cb6619007f64abe88160e4837a97864b0fb')
  self.assertEqual(hashlib.sha256(exe.get_data(0x5b6c0,20)).hexdigest(),'10d1b788c9f77fd13c0e29242cb4113d42bf3f9bc6590df674e14c40722d1842')
  audit=evidence.NativeBreedStartupValuesTests()
  for row,p,_ in audit.modules():
   imports={s.address:s.ordinal for d in p.DIRECTORY_ENTRY_IMPORT for s in d.imports}
   for slot,target in [(0x8b8,0x57d400),(0x8bc,0x57d460),(0x8c8,0x57d5a0),(0x8dc,0x57d810),(0xac,0x480860),(0xb8,0x480690),(0x2b8,0x420b90)]:
    address=struct.unpack('<I',p.get_data(row['vtableRva']+slot,4))[0];code=p.get_data(address-0x10000000,6);self.assertEqual(code[:2],b'\xff\x25');self.assertEqual(audit.exports[imports[struct.unpack('<I',code[2:])[0]]][1],target)
