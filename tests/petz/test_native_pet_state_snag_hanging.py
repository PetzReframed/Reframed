import hashlib,json,os,re,struct,unittest
from pathlib import Path
import capstone,pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class SnagHangingEvidence(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  raw=(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe').read_bytes()
  assert hashlib.sha256(raw).hexdigest()=='908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab'
  cls.pe=pefile.PE(data=raw)
 def read(self,a,n):return self.pe.get_data(a-0x400000,n)
 def instructions(self,a,n):return {i.address:(i.mnemonic,i.op_str) for i in capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32).disasm(self.read(a,n),a)}
 def test_complete_state_and_argument_aliases(self):
  self.assertEqual(struct.unpack('<I',self.read(0x5bdd94,4))[0],0x4f75b0)
  self.assertEqual(hashlib.sha256(self.read(0x4f75b0,870)).hexdigest(),'1d2cd9229d079cc618d2cedcd0a7985618516c9d91ad3e54d7ad4e7366146304')
  c=self.instructions(0x4f75b0,870)
  for a,w in {0x4f75e9:('movsx','eax, word ptr [edx + 0x3694]'),0x4f76d4:('mov','byte ptr [esp + 0x24], al'),0x4f76e5:('sete','byte ptr [esp + 0x20]'),0x4f773c:('mov','byte ptr [esp + 0x28], bl'),0x4f77be:('cmp','edx, 0xa'),0x4f77fc:('call','0x490bc0'),0x4f78a5:('call','dword ptr [edx + 0x394]'),0x4f78b4:('call','dword ptr [edx + 0x274]'),0x4f7913:('ret','0xc')}.items():self.assertEqual(c[a],w)
 def test_complete_geometry_and_diameter(self):
  for a,n,h in [(0x4f7920,240,'72c7a77a74a97fb391e3a2cd928cd19107835eda434eb4b3742176e00e297dcc'),(0x454910,36,'81cba446525475a5a99a222c2ac9b19430069586516c9b3e35274528b8a35c28')]:self.assertEqual(hashlib.sha256(self.read(a,n)).hexdigest(),h)
  c=self.instructions(0x4f7920,240)
  for a,w in {0x4f7976:('mov','ecx, dword ptr [esi + 0x3080]'),0x4f797c:('mov','edx, dword ptr [eax + 0xc]'),0x4f7983:('call','0x454910'),0x4f799c:('call','0x455140'),0x4f79a1:('call','0x4783f0'),0x4f79ae:('call','0x4783f0'),0x4f79f0:('mov','eax, dword ptr [esi]'),0x4f7a05:('call','dword ptr [eax + 0x2c]')}.items():self.assertEqual(c[a],w)
  self.assertAlmostEqual(struct.unpack('<f',self.read(0x5bdd48,4))[0],.8)

 def test_all32_breed_cursor_geometry_bindings(self):
  root=Path(os.environ['PETZ_GAME_DIR']);exe=pefile.PE(str(root/'Petz 5.exe'))
  exports={entry.ordinal:entry.address+exe.OPTIONAL_HEADER.ImageBase for entry in exe.DIRECTORY_ENTRY_EXPORT.symbols}
  source=(Path(__file__).parents[2]/'web/petz/native-breed-startup-values.js').read_text(encoding='utf-8')
  rows=[json.loads(row) for row in re.findall(r'\{"name"[^\n]+\}',source)];self.assertEqual(len(rows),32)
  for row in rows:
   with self.subTest(breed=row['name']):
    module=pefile.PE(str(root/'Resource'/('Catz' if row['name'].endswith('.cat') else 'Dogz')/row['name']))
    imports={entry.address:entry.ordinal for library in module.DIRECTORY_ENTRY_IMPORT for entry in library.imports}
    target=struct.unpack('<I',module.get_data(row['vtableRva']+0x4a4,4))[0]
    thunk=module.get_data(target-module.OPTIONAL_HEADER.ImageBase,6)
    self.assertEqual(thunk[:2],bytes.fromhex('ff25'))
    self.assertEqual(exports[imports[struct.unpack('<I',thunk[2:])[0]]],0x4f7920)
