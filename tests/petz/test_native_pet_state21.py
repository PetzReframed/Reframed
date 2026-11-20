import hashlib,json,os,re,struct,unittest
from pathlib import Path
import capstone,pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class State21Evidence(unittest.TestCase):
 @classmethod
 def setUpClass(cls):cls.pe=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
 def read(self,a,n):return self.pe.get_data(a-0x400000,n)
 def test_complete_state_and_capture_order(self):
  raw=self.read(0x4fc150,733);self.assertEqual(hashlib.sha256(raw).hexdigest(),'30e9aa9bb4197a25211bd1c1ab02e2c3ddd8cc62d35e9b6ee00427ab122039cf');self.assertEqual(struct.unpack('<I',self.read(0x5bdf60,4))[0],0x4fc150)
  c={i.address:(i.mnemonic,i.op_str)for i in capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32).disasm(raw,0x4fc150)}
  for a,w in {0x4fc154:('sub','esp, 0x20'),0x4fc1cc:('mov','eax, dword ptr [esi]'),0x4fc1ce:('mov','dword ptr [esi + 0x3ca4], edx'),0x4fc26a:('call','dword ptr [edx + 0xe8]'),0x4fc270:('cmp','dword ptr [esi + 0x3c78], eax'),0x4fc2e7:('call','0x469b80'),0x4fc316:('sub','ecx, 0xe0'),0x4fc325:('add','ecx, 0x1e'),0x4fc35e:('lea','ecx, [esp + 0x2c]'),0x4fc377:('call','0x47e620'),0x4fc3f2:('mov','cl, byte ptr [esp + 0x2c]'),0x4fc422:('call','dword ptr [eax + 0x5c]')}.items():self.assertEqual(c[a],w)
 def test_complete_axis_predicate_and_all_breed_bindings(self):
  self.assertEqual(hashlib.sha256(self.read(0x4b7780,53)).hexdigest(),'047358cd340b384bc6b37b95b56b2e0e5589975fb1d0ebe54d2c077999dec8d7')
  for t in [0x5b7e28,0x5b88c0,0x5b92d8]:self.assertEqual(struct.unpack('<I',self.read(t+0x3d8,4))[0],0x4b7780)
  source=(Path(__file__).parents[2]/'web/petz/native-breed-startup-values.js').read_text(encoding='utf-8');rows=[json.loads(row)for row in re.findall(r'\{"name"[^\n]+\}',source)];self.assertEqual(len(rows),32);exports={e.ordinal:e.address+self.pe.OPTIONAL_HEADER.ImageBase for e in self.pe.DIRECTORY_ENTRY_EXPORT.symbols}
  for row in rows:
   p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Resource'/('Catz'if row['name'].endswith('.cat')else'Dogz')/row['name']));imports={e.address:e.ordinal for lib in p.DIRECTORY_ENTRY_IMPORT for e in lib.imports};a=struct.unpack('<I',p.get_data(row['vtableRva']+0x3d8,4))[0];thunk=p.get_data(a-p.OPTIONAL_HEADER.ImageBase,6);self.assertEqual(thunk[:2],b'\xff\x25');self.assertEqual(exports[imports[struct.unpack('<I',thunk[2:])[0]]],0x4b7780)
