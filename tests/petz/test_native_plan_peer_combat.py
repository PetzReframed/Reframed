import hashlib,json,os,re,struct,unittest
from pathlib import Path
import capstone,pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class PeerCombatPlanEvidence(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  raw=(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe').read_bytes()
  assert hashlib.sha256(raw).hexdigest()=='908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab'
  cls.pe=pefile.PE(data=raw)
 def read(self,a,n):return self.pe.get_data(a-0x400000,n)
 def instructions(self,a,n):return {i.address:(i.mnemonic,i.op_str) for i in capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32).disasm(self.read(a,n),a)}
 def test_complete_bodies_and_all45_phase_entries(self):
  for a,n,table,jump,mapping,h,targets in [(0x5558b0,509,0x5beb78,0x555ab0,0x555ac0,'1a64372c1847161e2d9d0d3333136d5b5cb49ece5bf8ca463ae1e8bcddc750af',(0x555926,0x555a60,0x555a2d,0x55599b)),(0x56d9f0,516,0x5bf0a0,0x56dbf4,0x56dc04,'9f22696c28bae62341ccb6ef7b6624304035f687f2017ad787e19f8fb3467946',(0x56da66,0x56dba7,0x56db6d,0x56dadb))]:
   self.assertEqual(hashlib.sha256(self.read(a,n)).hexdigest(),h);self.assertEqual(struct.unpack('<I',self.read(table+4,4))[0],a);self.assertEqual(struct.unpack('<4I',self.read(jump,16)),targets);self.assertEqual(list(self.read(mapping,45)),[{0:0,4:1,40:2,44:1}.get(i,3)for i in range(45)])
 def test_peer_capture_and_wrestling_only_responder_reset(self):
  c=self.instructions(0x5558b0,509)
  for a,w in {0x555926:('mov','edx, dword ptr [esi]'),0x555928:('mov','ebx, dword ptr [esi + 0x302c]'),0x555973:('mov','ebp, dword ptr [edi + 0x24]'),0x555977:('mov','ebx, dword ptr [ebp]'),0x55597a:('call','0x4eace0'),0x555984:('call','dword ptr [ebx + 0x790]'),0x555994:('call','dword ptr [eax + 0x664]'),0x555a55:('call','dword ptr [eax + 0x664]')}.items():self.assertEqual(c[a],w)
  c=self.instructions(0x56d9f0,516);self.assertEqual(c[0x56db8b],('mov','dword ptr [edi + 0x4c], 0x28'));self.assertEqual(c[0x56db9c],('call','dword ptr [eax + 0x724]'))
 def test_complete_entry_wrappers_retention_reset_and_byte_selection(self):
  for a,slot,end,h in [(0x4f3ed0,0x664,83,'e9d9ce718b2a85d2fc5283f91b49daa1e08547d50d623f7a571ffd6def748929'),(0x4f59f0,0x724,74,'447d11cad8b542605deee02bfc1516638542372220da33f5d70cefb2c98054b0')]:
   self.assertEqual(hashlib.sha256(self.read(a,126)).hexdigest(),h)
   for table in [0x5b7e28,0x5b88c0,0x5b92d8]:self.assertEqual(struct.unpack('<I',self.read(table+slot,4))[0],a)
   c=self.instructions(a,126)
   for delta,w in {0x51:('mov','edx, dword ptr [esi]'),0x59:('mov','byte ptr [esi + 0x4b6c], 0'),0x60:('call','dword ptr [edx + 0x84]'),0x66:('mov','al, byte ptr [esp + 0x10]'),0x6c:('neg','al'),0x6e:('sbb','eax, eax'),0x70:('add',f'eax, {hex(end)}'),0x74:('call','0x4d32f0')}.items():self.assertEqual(c[a+delta],w)
 def test_all32_breed_wrapper_bindings(self):
  root=Path(os.environ['PETZ_GAME_DIR']);exports={e.ordinal:e.address+self.pe.OPTIONAL_HEADER.ImageBase for e in self.pe.DIRECTORY_ENTRY_EXPORT.symbols};source=(Path(__file__).parents[2]/'web/petz/native-breed-startup-values.js').read_text(encoding='utf-8');rows=[json.loads(row)for row in re.findall(r'\{"name"[^\n]+\}',source)];self.assertEqual(len(rows),32)
  for row in rows:
   module=pefile.PE(str(root/'Resource'/('Catz'if row['name'].endswith('.cat')else'Dogz')/row['name']));imports={e.address:e.ordinal for library in module.DIRECTORY_ENTRY_IMPORT for e in library.imports}
   for slot,expected in [(0x664,0x4f3ed0),(0x724,0x4f59f0)]:
    target=struct.unpack('<I',module.get_data(row['vtableRva']+slot,4))[0];thunk=module.get_data(target-module.OPTIONAL_HEADER.ImageBase,6);self.assertEqual(thunk[:2],bytes.fromhex('ff25'));self.assertEqual(exports[imports[struct.unpack('<I',thunk[2:])[0]]],expected)
