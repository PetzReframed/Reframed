import os,unittest,hashlib,struct
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR for original evidence')
class NativePetRestoredAdmissionTests(unittest.TestCase):
 def test_full_restore_haul_floor_and_range(self):
  raw=(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe').read_bytes();self.assertEqual(hashlib.sha256(raw).hexdigest(),'908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab');pe=pefile.PE(data=raw);read=lambda a,n:pe.get_data(a-0x400000,n)
  for a,n,digest in [(0x57e710,190,'992ad0a94580b4fe38ebae12ab5dd1bcb67263d5c02206f34a1d5b396fa0f446'),(0x580430,135,'7ed6c074d044d23b6b5db1494433c78d4e3a579491b96efb13c98bd3216f99fe'),(0x4afd20,122,'3af3b7f1e720c8ce0bbf76e1bd11d55f9a54a9ac31dd366fadc7a2a7ad97e5c5'),(0x490bc0,41,'5e9b6a82e28637af7d06d22205b9c6c88baf07bd98567ddcaa1fb1e5a7d8b20c')]:self.assertEqual(hashlib.sha256(read(a,n)).hexdigest(),digest)
  for table in [0x5b590c,0x5b7c54]:self.assertEqual(struct.unpack('<I',read(table+0xbc,4))[0],0x4a5b50)
  self.assertEqual(read(0x4a5b50,5),bytes.fromhex('33c0c20400'));self.assertEqual(struct.unpack('<I',read(0x5b5a7c+0xbc,4))[0],0x4afd20)
  envraw=(Path(os.environ['PETZ_GAME_DIR'])/'Resource'/'Area'/'Adoption Center.env').read_bytes();self.assertEqual(hashlib.sha256(envraw).hexdigest(),'45470f0ea8ee6fce089dea9f974d9d0c94667debed0165b18df5728168b7d1e6');env=pefile.PE(data=envraw);address=struct.unpack('<I',env.get_data(0x5cc0+0xbc,4))[0];thunk=env.get_data(address-0x10000000,6);self.assertEqual(thunk[:2],b'\xff\x25');imports={x.address:x.ordinal for lib in env.DIRECTORY_ENTRY_IMPORT for x in lib.imports};ordinal=imports[struct.unpack('<I',thunk[2:])[0]];self.assertEqual(ordinal,4462);self.assertEqual(next(x.address+0x400000 for x in pe.DIRECTORY_ENTRY_EXPORT.symbols if x.ordinal==ordinal),0x4afd20)
 def test_all32_original_restore_haul_and_drawpoint_slots(self):
  from tests.petz import test_native_breed_startup_values as evidence
  evidence.NativeBreedStartupValuesTests.setUpClass();audit=evidence.NativeBreedStartupValuesTests();count=0
  for row,pe,_ in audit.modules():
   imports={x.address:x.ordinal for lib in pe.DIRECTORY_ENTRY_IMPORT for x in lib.imports}
   for slot,target in [(0x91c,0x57e710),(0x948,0x580430),(0x38,0x4a80a0)]:
    address=struct.unpack('<I',pe.get_data(row['vtableRva']+slot,4))[0];thunk=pe.get_data(address-0x10000000,6);self.assertEqual(thunk[:2],b'\xff\x25');self.assertEqual(audit.exports[imports[struct.unpack('<I',thunk[2:])[0]]][1],target,row['name'])
   count+=1
  self.assertEqual(count,32)
 def test_family_room_floor_slot_inherits_download_area(self):
  from tests.petz import test_native_breed_startup_values as evidence
  evidence.NativeBreedStartupValuesTests.setUpClass();audit=evidence.NativeBreedStartupValuesTests();module=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Resource/Area/Family Room.env'));address=struct.unpack('<I',module.get_data(0x73e0+0xbc,4))[0];thunk=module.get_data(address-module.OPTIONAL_HEADER.ImageBase,6);self.assertEqual(thunk[:2],b'\xff\x25');imports={x.address:x.ordinal for lib in module.DIRECTORY_ENTRY_IMPORT for x in lib.imports};self.assertEqual(audit.exports[imports[struct.unpack('<I',thunk[2:])[0]]][1],0x4afd20)
