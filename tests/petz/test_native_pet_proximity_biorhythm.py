import os,unittest,hashlib,struct
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR for original evidence')
class NativePetProximityBiorhythmTests(unittest.TestCase):
 def test_full_original_body_and_native_unwind(self):
  raw=(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe').read_bytes();self.assertEqual(hashlib.sha256(raw).hexdigest(),'908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab');pe=pefile.PE(data=raw);read=lambda a,n:pe.get_data(a-0x400000,n)
  self.assertEqual(hashlib.sha256(read(0x577840,432)).hexdigest(),'e21eab255dc47f9f9a19bc7d24f094d2bd352f2d45f7d516f689db134c043247')
  for root in [0x5b7e28,0x5b88c0,0x5b92d8]:self.assertEqual(struct.unpack('<I',read(root+0x610,4))[0],0x577840)
  self.assertEqual(read(0x5a4808,5),bytes.fromhex('b8e8935e00'))
  self.assertEqual(struct.unpack('<III',read(0x5e93e8,12)),(0x19930520,1,0x5e9408))
  self.assertEqual(struct.unpack('<II',read(0x5e9408,8)),(0xffffffff,0x5a4800))
  self.assertEqual(read(0x5a4800,8),bytes.fromhex('8d4dc4e9e883f0ff'))
  self.assertEqual(read(0x4acbf0,35),bytes.fromhex('8b4104c701ac765a003bc174158b51088950088b41088b5104895004894908894904c3'))
 def test_all32_original_breed_slots610(self):
  from tests.petz import test_native_breed_startup_values as evidence
  evidence.NativeBreedStartupValuesTests.setUpClass();audit=evidence.NativeBreedStartupValuesTests();count=0
  for row,pe,_ in audit.modules():
   imports={x.address:x.ordinal for lib in pe.DIRECTORY_ENTRY_IMPORT for x in lib.imports};address=struct.unpack('<I',pe.get_data(row['vtableRva']+0x610,4))[0];thunk=pe.get_data(address-0x10000000,6)
   self.assertEqual(thunk[:2],b'\xff\x25');self.assertEqual(audit.exports[imports[struct.unpack('<I',thunk[2:])[0]]][1],0x577840,row['name']);count+=1
  self.assertEqual(count,32)
