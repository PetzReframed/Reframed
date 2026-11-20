import hashlib,os,struct,unittest
from pathlib import Path
import pefile,capstone
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR for original evidence')
class NativePetChewSelectionTests(unittest.TestCase):
 def test_full_body_branches_and_owned_cleanup(self):
  raw=(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe').read_bytes();self.assertEqual(hashlib.sha256(raw).hexdigest(),'908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab');pe=pefile.PE(data=raw);body=pe.get_data(0x1723a0,463);self.assertEqual(hashlib.sha256(body).hexdigest(),'46b4681948822089097161c8a8e91c42d29ce81d8e5c2ab32497c47096925a4b')
  rows={i.address:(i.mnemonic,i.op_str) for i in capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32).disasm(body,0x5723a0)}
  for a,value in [(0x572440,'dword ptr [eax], edi'),(0x572456,'dword ptr [eax], 6'),(0x572496,'ecx, [esp + 0x28]'),(0x57249a,'dword ptr [eax], 0x13'),(0x5724ae,'dword ptr [eax], 1'),(0x5724ce,'dword ptr [eax], 8'),(0x5724d9,'dword ptr [eax], 2')]:self.assertEqual(rows[a][1],value)
  self.assertEqual(rows[0x5724f8],('call','dword ptr [edx + 0x83c]'))
  for a in [0x572516,0x57252e,0x572546]:self.assertEqual(rows[a],('call','0x48ad00'))
  self.assertEqual(rows[0x572557],('call','0x4058d0'))
 def test_all32_original848_slots(self):
  from tests.petz import test_native_breed_startup_values as evidence
  evidence.NativeBreedStartupValuesTests.setUpClass();audit=evidence.NativeBreedStartupValuesTests();count=0
  for row,pe,_ in audit.modules():
   imports={x.address:x.ordinal for lib in pe.DIRECTORY_ENTRY_IMPORT for x in lib.imports};a=struct.unpack('<I',pe.get_data(row['vtableRva']+0x848,4))[0];thunk=pe.get_data(a-0x10000000,6);self.assertEqual(thunk[:2],b'\xff\x25');self.assertEqual(audit.exports[imports[struct.unpack('<I',thunk[2:])[0]]][1],0x5723a0,row['name']);count+=1
  self.assertEqual(count,32)
