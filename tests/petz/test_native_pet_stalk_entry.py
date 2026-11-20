import hashlib,json,os,re,struct,unittest
from pathlib import Path
import capstone,pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class StalkEntryEvidence(unittest.TestCase):
 def test_complete_wrapper_slots_and_state_transition(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));read=lambda a,n:p.get_data(a-0x400000,n);raw=read(0x4f3f70,109)
  self.assertEqual(hashlib.sha256(raw).hexdigest(),'02fe4381e2bcc599de1eeb830f48b67768c7a350cd8d51676b0553c953f0d82d')
  for table in [0x5b7e28,0x5b88c0,0x5b92d8]:self.assertEqual(struct.unpack('<I',read(table+0x66c,4))[0],0x4f3f70)
  d=capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32);code={i.address:(i.mnemonic,i.op_str) for i in d.disasm(raw,0x4f3f70)}
  for a,want in {0x4f3f7e:('lea','ecx, [esi + 0x4b10]'),0x4f3fc1:('mov','edx, dword ptr [esi]'),0x4f3fc9:('call','dword ptr [edx + 0x84]'),0x4f3fcf:('push','0x1f'),0x4f3fd3:('call','0x4d32f0')}.items():self.assertEqual(code[a],want)
 def test_all32_breeds_use_original_stalking_entry(self):
  root=Path(os.environ['PETZ_GAME_DIR']);exe=pefile.PE(str(root/'Petz 5.exe'));exports={x.ordinal:x.address+0x400000 for x in exe.DIRECTORY_ENTRY_EXPORT.symbols}
  catalog=(Path(__file__).parents[2]/'web/petz/native-breed-startup-values.js').read_text();rows=[json.loads(x) for x in re.findall(r'\{"name"[^\n]+\}',catalog)];self.assertEqual(len(rows),32)
  for row in rows:
   module=pefile.PE(str(root/'Resource'/('Catz' if row['name'].endswith('.cat') else 'Dogz')/row['name']));imports={x.address:x.ordinal for d in module.DIRECTORY_ENTRY_IMPORT for x in d.imports};pointer=struct.unpack('<I',module.get_data(row['vtableRva']+0x66c,4))[0];code=module.get_data(pointer-0x10000000,6);self.assertEqual(code[:2],b'\xff\x25');self.assertEqual(exports[imports[struct.unpack('<I',code[2:])[0]]],0x4f3f70)

 def test_complete_pre_stalk_wrapper_and_all_breed_bindings(self):
  root=Path(os.environ['PETZ_GAME_DIR']);exe=pefile.PE(str(root/'Petz 5.exe'));read=lambda a,n:exe.get_data(a-0x400000,n);raw=read(0x4f5160,109)
  self.assertEqual(hashlib.sha256(raw).hexdigest(),'f3b0ffb1a47aaf6b4192ad5ae5ad192e9c18a99a5aa1882915eb4a3a314f1d6d')
  for table in [0x5b7e28,0x5b88c0,0x5b92d8]:self.assertEqual(struct.unpack('<I',read(table+0x6ec,4))[0],0x4f5160)
  code={i.address:(i.mnemonic,i.op_str) for i in capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32).disasm(raw,0x4f5160)}
  for a,want in {0x4f516e:('lea','ecx, [esi + 0x4b10]'),0x4f51b1:('mov','edx, dword ptr [esi]'),0x4f51b9:('call','dword ptr [edx + 0x84]'),0x4f51bf:('push','0x1e'),0x4f51c3:('call','0x4d32f0'),0x4f51ca:('ret','4')}.items():self.assertEqual(code[a],want)
  exports={x.ordinal:x.address+0x400000 for x in exe.DIRECTORY_ENTRY_EXPORT.symbols};catalog=(Path(__file__).parents[2]/'web/petz/native-breed-startup-values.js').read_text();rows=[json.loads(x) for x in re.findall(r'\{"name"[^\n]+\}',catalog)];self.assertEqual(len(rows),32)
  for row in rows:
   module=pefile.PE(str(root/'Resource'/('Catz' if row['name'].endswith('.cat') else 'Dogz')/row['name']));imports={x.address:x.ordinal for d in module.DIRECTORY_ENTRY_IMPORT for x in d.imports};pointer=struct.unpack('<I',module.get_data(row['vtableRva']+0x6ec,4))[0];thunk=module.get_data(pointer-0x10000000,6);self.assertEqual(thunk[:2],bytes([255,37]));self.assertEqual(exports[imports[struct.unpack('<I',thunk[2:])[0]]],0x4f5160)
