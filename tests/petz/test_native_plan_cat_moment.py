import os,unittest,hashlib,struct
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR for original evidence')
class NativePlanCatMomentTests(unittest.TestCase):
 def test_original_full_plan_start_and_manager_completion_bodies(self):
  raw=(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe').read_bytes();self.assertEqual(hashlib.sha256(raw).hexdigest(),'908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab');pe=pefile.PE(data=raw);read=lambda a,n:pe.get_data(a-0x400000,n)
  self.assertEqual(hashlib.sha256(read(0x555b30,202)).hexdigest(),'c50a7735d5c277443c964aa8ade38d6f2f140fe280635d636486e03b3b609ab7')
  self.assertEqual(hashlib.sha256(read(0x4f3f50,26)).hexdigest(),'881972dc9c0fefe4ca86b8c1f5ec54efa5cee2ec50a28ba0451e98f4f8e6d10b')
  self.assertEqual(hashlib.sha256(read(0x51bb50,33)).hexdigest(),'1eac461ff1e175df2a65a240fa667351ca6940a9abb5a57917b097bbf67cc01b')
  self.assertEqual(hashlib.sha256(read(0x51bb80,33)).hexdigest(),'7ffac4bb80c42044ac21c75498894515e9e4b6015d9268a8ca8e8a0bdab6ca1a')
  self.assertEqual(struct.unpack('<I',read(0x5beb68+4,4))[0],0x555b30)
  for root in [0x5b7e28,0x5b88c0,0x5b92d8]:self.assertEqual(struct.unpack('<I',read(root+0x668,4))[0],0x4f3f50)
  self.assertEqual(read(6607752,10),b'catMoment\0')
 def test_all32_original_breed_slots668(self):
  from tests.petz import test_native_breed_startup_values as evidence
  evidence.NativeBreedStartupValuesTests.setUpClass();audit=evidence.NativeBreedStartupValuesTests();count=0
  for row,pe,_ in audit.modules():
   imports={x.address:x.ordinal for lib in pe.DIRECTORY_ENTRY_IMPORT for x in lib.imports};address=struct.unpack('<I',pe.get_data(row['vtableRva']+0x668,4))[0];thunk=pe.get_data(address-0x10000000,6)
   self.assertEqual(thunk[:2],b'\xff\x25');self.assertEqual(audit.exports[imports[struct.unpack('<I',thunk[2:])[0]]][1],0x4f3f50,row['name']);count+=1
  self.assertEqual(count,32)

 def test_goal_manager_set_plan_status_complete_body_and_slot(self):
  pe=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));read=lambda a,n:pe.get_data(a-0x400000,n)
  self.assertEqual(struct.unpack('<I',read(0x5bf1ec+0x5c,4))[0],0x51bb30)
  self.assertEqual(hashlib.sha256(read(0x51bb30,18)).hexdigest(),'8beb5a325094020ee0107eb0218522928b8ac8e052894f4f87bc92715b5daab8')
