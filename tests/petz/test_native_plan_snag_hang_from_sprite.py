import hashlib,json,os,re,struct,unittest
from pathlib import Path
import capstone,pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class SnagPlanEvidence(unittest.TestCase):
 def test_complete_body_descriptor_tables_and_capture_order(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));r=lambda a,n:p.get_data(a-0x400000,n)
  self.assertEqual(struct.unpack('<I',r(0x5bef7c,4))[0],0x568a50)
  raw=r(0x568a50,469);self.assertEqual(hashlib.sha256(raw).hexdigest(),'6541ad216aa2a67a8332e412ab95ac4fc04acc5d5d0e716af390bd12e3827153')
  self.assertEqual(struct.unpack('<6I',r(0x568c28,24)),(0x568a9c,0x568b97,0x568b5f,0x568bbe,0x568bd8,0x568afa));self.assertEqual(list(r(0x568c40,13)),[0,1,5,5,2,1,5,5,3,5,5,5,4])
  c={i.address:(i.mnemonic,i.op_str) for i in capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32).disasm(raw,0x568a50)}
  for a,w in {0x568aac:('mov','edx, dword ptr [esi]'),0x568ab4:('mov','dword ptr [esi + 0x3d5c], eax'),0x568ae0:('mov','eax, dword ptr [esi]'),0x568ae8:('mov','byte ptr [esi + 0x3d70], dl'),0x568b84:('mov','eax, dword ptr [edi + 0x14]'),0x568bcd:('call','dword ptr [edx + 0x700]'),0x568be3:('mov','edi, dword ptr [eax + 0x14]'),0x568be6:('mov','ebx, dword ptr [esi]'),0x568bef:('call','0x4eace0'),0x568bf8:('call','dword ptr [ebx + 0x8a8]')}.items():self.assertEqual(c[a],w)
 def test_snag_entry_retains_before_reset_and_state33(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));r=lambda a,n:p.get_data(a-0x400000,n)
  for t in [0x5b7e28,0x5b88c0,0x5b92d8]:self.assertEqual(struct.unpack('<I',r(t+0x700,4))[0],0x4f5490)
  c={i.address:(i.mnemonic,i.op_str) for i in capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32).disasm(r(0x4f5490,109),0x4f5490)}
  for a,w in {0x4f54c6:('mov','dword ptr [ecx + 0xc], eax'),0x4f54de:('call','dword ptr [edx + 4]'),0x4f54e1:('mov','edx, dword ptr [esi]'),0x4f54e9:('call','dword ptr [edx + 0x84]'),0x4f54ef:('push','0x21'),0x4f54f3:('call','0x4d32f0'),0x4f54fa:('ret','4')}.items():self.assertEqual(c[a],w)

 def test_all32_breed_snag_entry_bindings(self):
  root=Path(os.environ['PETZ_GAME_DIR']);exe=pefile.PE(str(root/'Petz 5.exe'))
  exports={entry.ordinal:entry.address+exe.OPTIONAL_HEADER.ImageBase for entry in exe.DIRECTORY_ENTRY_EXPORT.symbols}
  source=(Path(__file__).parents[2]/'web/petz/native-breed-startup-values.js').read_text(encoding='utf-8')
  rows=[json.loads(row) for row in re.findall(r'\{"name"[^\n]+\}',source)];self.assertEqual(len(rows),32)
  for row in rows:
   with self.subTest(breed=row['name']):
    module=pefile.PE(str(root/'Resource'/('Catz' if row['name'].endswith('.cat') else 'Dogz')/row['name']))
    imports={entry.address:entry.ordinal for library in module.DIRECTORY_ENTRY_IMPORT for entry in library.imports}
    target=struct.unpack('<I',module.get_data(row['vtableRva']+0x700,4))[0]
    thunk=module.get_data(target-module.OPTIONAL_HEADER.ImageBase,6)
    self.assertEqual(thunk[:2],bytes.fromhex('ff25'))
    self.assertEqual(exports[imports[struct.unpack('<I',thunk[2:])[0]]],0x4f5490)
