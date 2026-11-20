import hashlib,json,os,re,struct,unittest
from pathlib import Path
import pefile,capstone
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original game required')
class SecondaryRestartEvidence(unittest.TestCase):
 def test_complete_secondary_phase_and_both_restart_calls(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));r=lambda a,n:p.get_data(a-0x400000,n)
  raw=r(0x484d0e,1070);self.assertEqual(hashlib.sha256(raw).hexdigest(),'40e88d70846e2840d4b5b3bb092c1d1a792ce657e931b79f60950ea90412e9a9')
  c={i.address:(i.mnemonic,i.op_str)for i in capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32).disasm(raw,0x484d0e)}
  for a,w in {0x484d64:('mov','dword ptr [edi - 0x68c], 0x3e7'),0x484d7c:('push','-1'),0x484d7e:('push','ebx'),0x484d7f:('push','eax'),0x484d80:('push','-1'),0x484d82:('push','ecx'),0x484d85:('call','dword ptr [edx + 0xb8]'),0x4850ca:('mov','dword ptr [edi - 0x68c], 0x3e7'),0x4850eb:('call','dword ptr [eax + 0xb8]')}.items():self.assertEqual(c[a],w)
  self.assertEqual(hashlib.sha256(r(0x480690,392)).hexdigest(),'83b5dca0c2470dc49c2d8aaaf4a68e49e1aecebbc31df7676f460d3869ff88a6')
 def test_all32_breeds_use_the_native_layered_installer(self):
  root=Path(os.environ['PETZ_GAME_DIR']);p=pefile.PE(str(root/'Petz 5.exe'));exports={x.ordinal:x.address+0x400000 for x in p.DIRECTORY_ENTRY_EXPORT.symbols}
  rows=[json.loads(x)for x in re.findall(r'\{"name"[^\n]+\}',(Path(__file__).parents[2]/'web/petz/native-breed-startup-values.js').read_text())];self.assertEqual(len(rows),32)
  for row in rows:
   module=pefile.PE(str(root/'Resource'/('Catz'if row['name'].endswith('.cat')else'Dogz')/row['name']));imports={x.address:x for d in module.DIRECTORY_ENTRY_IMPORT for x in d.imports}
   a=struct.unpack('<I',module.get_data(row['vtableRva']+0xb8,4))[0];code=module.get_data(a-0x10000000,6);self.assertEqual(code[:2],b'\xff\x25');self.assertEqual(exports[imports[struct.unpack('<I',code[2:])[0]].ordinal],0x480690)
