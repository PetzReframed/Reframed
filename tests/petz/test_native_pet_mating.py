import hashlib,os,struct,unittest
from pathlib import Path
import capstone,pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class PetMatingEvidence(unittest.TestCase):
 def test_complete_body_export_and_save_rollback_order(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));r=lambda a,n:p.get_data(a-0x400000,n)
  self.assertEqual(hashlib.sha256(r(0x57f1b0,1471)).hexdigest(),'953eece04799af0630a8f95a78db772f317b7d7229ff8ab61400be7342ebb469')
  exports={e.name:e.address+0x400000 for e in p.DIRECTORY_ENTRY_EXPORT.symbols};self.assertEqual(exports[b'?Mate@PetSprite@@SA_NABV1@AAV1@@Z'],0x57f1b0)
  code={i.address:(i.mnemonic,i.op_str)for i in capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32).disasm(r(0x57f1b0,1471),0x57f1b0)}
  for a,w in {0x57f1c8:('sub','esp, 0x40'),0x57f2c7:('cmp','word ptr [esi + 0x4900], -1'),0x57f306:('call','0x4bd3e0'),0x57f358:('call','0x4bca20'),0x57f482:('call','0x4c7a30'),0x57f57c:('call','dword ptr [edx + 0x914]'),0x57f584:('mov','byte ptr [ebp - 0x11], al'),0x57f5b3:('mov','dword ptr [ebp + 8], 0'),0x57f5e0:('mov','ecx, dword ptr [ebp + 8]'),0x57f695:('call','0x477ab0')}.items():self.assertEqual(code[a],w)
 def test_full_eh_map_uses_two_vector_buffers_name_and_pending_allocation(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));r=lambda a,n:p.get_data(a-0x400000,n)
  self.assertEqual(hashlib.sha256(r(0x5a4ba0,57)).hexdigest(),'edb2d91cddac0aa6280f08d0fd60cd047a38214aed8c21cbe0f19720bf38e0a7')
  entries=[struct.unpack('<iI',r(0x5e9800+8*i,8))for i in range(8)]
  self.assertEqual(entries,[(-1,0),(0,0x5a4ba0),(1,0x5a4ba8),(2,0x5a4bb0),(2,0x5a4bbb),(2,0x5a4bc6),(5,0x5a4bce),(-1,0)])

 def test_all32_save_virtuals_bind_existing_live_save(self):
  from tests.petz.test_native_breed_startup_values import NativeBreedStartupValuesTests as Audit
  Audit.setUpClass();audit=Audit();read=lambda a,n:audit.exe.get_data(a-0x400000,n)
  for table in [0x5b7e28,0x5b88c0,0x5b92d8]:self.assertEqual(struct.unpack('<I',read(table+0x914,4))[0],0x57f770)
  count=0
  for row,p,_ in audit.modules():
   imports={s.address:s.ordinal for lib in p.DIRECTORY_ENTRY_IMPORT for s in lib.imports};target=struct.unpack('<I',p.get_data(row['vtableRva']+0x914,4))[0];thunk=p.get_data(target-p.OPTIONAL_HEADER.ImageBase,6)
   self.assertEqual(thunk[:2],b'\xff\x25');self.assertEqual(audit.exports[imports[struct.unpack('<I',thunk[2:])[0]]][1],0x57f770);count+=1
  self.assertEqual(count,32)
