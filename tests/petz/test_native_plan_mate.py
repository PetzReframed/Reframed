import hashlib,json,os,re,struct,unittest
from pathlib import Path
import pefile
from tests.petz import test_native_breed_startup_values as evidence
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class MatePlanEvidence(unittest.TestCase):
 @classmethod
 def setUpClass(cls):evidence.NativeBreedStartupValuesTests.setUpClass();cls.audit=evidence.NativeBreedStartupValuesTests();cls.pe=cls.audit.exe
 def read(self,a,n):return self.pe.get_data(a-0x400000,n)
 def test_complete2528_body_all76_phases_and_descriptor(self):
  raw=self.read(0x55f9f0,2528);self.assertEqual(hashlib.sha256(raw).hexdigest(),'0f62e89f029a2dcb2cf8fd543cd4652261fe19796b388b56d4fc29018a7daa48');ins=list(self.audit.dis.disasm(raw,0x55f9f0));self.assertEqual(ins[-1].address+ins[-1].size,0x5603d0);self.assertEqual(ins[-1].op_str,'8');self.assertEqual(struct.unpack('<I',self.read(0x5bed8c,4))[0],0x55f9f0)
  self.assertEqual(hashlib.sha256(self.read(0x5603d0,204)).hexdigest(),'754d1a4e2ec7a6346afd47499f9dac40975c01f3607ba68c9c0f9406d6e82c01')
  targets=struct.unpack('<32I',self.read(0x5603d0,128));mapping=self.read(0x560450,76);phases=[0,1,4,8,9,10,12,15,16,20,21,22,24,28,30,40,41,42,44,48,52,56,57,58,60,61,64,68,72,74,75]
  self.assertEqual(list(mapping),[phases.index(i)if i in phases else 31 for i in range(76)]);self.assertEqual(targets[31],0x560161);self.assertEqual(targets[27],0x560206)
 def test_full_two_state_EH_and_conception_entry_wrapper(self):
  self.assertEqual(struct.unpack('<7I',self.read(0x5e84b8,28)),(0x19930520,2,0x5e84d8,0,0,0,0));self.assertEqual(struct.unpack('<iIiI',self.read(0x5e84d8,16)),(-1,0x5a3a60,-1,0x5a3a6b));self.assertEqual(hashlib.sha256(self.read(0x5a3a60,32)).hexdigest(),'51310149e5e3be68b6002216c9f4996d955d85906d8b690ce8fc8a0bd713187b');self.assertEqual(hashlib.sha256(self.read(0x4f3fe0,119)).hexdigest(),'5f9a6f5bd119aebd10926e533155e73149e7ef9a7eb2c3fd665f5b95396749cd')
  code={i.address:(i.mnemonic,i.op_str)for i in self.audit.dis.disasm(self.read(0x4f3fe0,119),0x4f3fe0)};self.assertEqual(code[0x4f4049],('push','0x48'));self.assertEqual(code[0x4f404d],('call','0x4d32f0'));self.assertEqual(code[0x4f4037],('mov','dword ptr [esi + 0x4b30], ecx'))
 def test_all32_breed670_and_nonconception8f4_bindings(self):
  root=Path(os.environ['PETZ_GAME_DIR']);exports={e.ordinal:e.address+self.pe.OPTIONAL_HEADER.ImageBase for e in self.pe.DIRECTORY_ENTRY_EXPORT.symbols};source=(Path(__file__).parents[2]/'web/petz/native-breed-startup-values.js').read_text(encoding='utf-8');rows=[json.loads(row)for row in re.findall(r'\{"name"[^\n]+\}',source)];self.assertEqual(len(rows),32)
  for row in rows:
   module=pefile.PE(str(root/'Resource'/('Catz'if row['name'].endswith('.cat')else'Dogz')/row['name']));imports={e.address:e.ordinal for library in module.DIRECTORY_ENTRY_IMPORT for e in library.imports}
   for slot,expected in [(0x670,0x4f3fe0),(0x8f4,0x57e050)]:
    target=struct.unpack('<I',module.get_data(row['vtableRva']+slot,4))[0];thunk=module.get_data(target-module.OPTIONAL_HEADER.ImageBase,6);self.assertEqual(thunk[:2],bytes.fromhex('ff25'));self.assertEqual(exports[imports[struct.unpack('<I',thunk[2:])[0]]],expected)
