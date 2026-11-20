import hashlib,os,struct,unittest
from pathlib import Path
import pefile,capstone
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR for original evidence')
class NativePetTargetRemovalTests(unittest.TestCase):
 def test_full_bodies_manager_slots_and_unused_second_argument(self):
  raw=(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe').read_bytes();self.assertEqual(hashlib.sha256(raw).hexdigest(),'908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab');pe=pefile.PE(data=raw);read=lambda a,n:pe.get_data(a-0x400000,n)
  for a,n,digest in [(0x51f000,203,'ddb11a8082aa73fd22e7e6da913df6279d1549ae7e1cc40c6ef2e5792c2d256b'),(0x51bf60,127,'27f73803e1c44816e368bc59b59e108427ea1e1535dacfcb072924e139cfab3a')]:self.assertEqual(hashlib.sha256(read(a,n)).hexdigest(),digest)
  for table,slot,target in [(0x5b7e28,0x508,0x51f000),(0x5b88c0,0x508,0x51f000),(0x5b92d8,0x508,0x51f000),(0x5bf1ec,0x30,0x51bf60),(0x5be078,0x24,0x4ff7f0)]:self.assertEqual(struct.unpack('<I',read(table+slot,4))[0],target)
  rows=list(capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32).disasm(read(0x51f000,203),0x51f000));stack=[i.op_str for i in rows if '[esp' in i.op_str];self.assertEqual(stack,['edi, dword ptr [esp + 0xc]']);self.assertEqual(rows[-1].mnemonic,'ret');self.assertEqual(rows[-1].op_str,'8')
 def test_all32_pet_reaction_slots(self):
  from tests.petz import test_native_breed_startup_values as evidence
  evidence.NativeBreedStartupValuesTests.setUpClass();audit=evidence.NativeBreedStartupValuesTests();count=0
  for row,pe,_ in audit.modules():
   imports={x.address:x.ordinal for lib in pe.DIRECTORY_ENTRY_IMPORT for x in lib.imports};a=struct.unpack('<I',pe.get_data(row['vtableRva']+0x508,4))[0];thunk=pe.get_data(a-0x10000000,6);self.assertEqual(thunk[:2],b'\xff\x25');self.assertEqual(audit.exports[imports[struct.unpack('<I',thunk[2:])[0]]][1],0x51f000,row['name']);count+=1
  self.assertEqual(count,32)
