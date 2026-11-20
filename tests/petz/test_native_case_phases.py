import hashlib,os,struct,unittest
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Original EXE requires PETZ_GAME_DIR')
class NativeCasePhasesTests(unittest.TestCase):
 def test_full_bodies_table_and_jump_table(self):
  raw=(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe').read_bytes();self.assertEqual(hashlib.sha256(raw).hexdigest(),'908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab');p=pefile.PE(data=raw);read=lambda a,n:p.get_data(a-0x400000,n)
  for a,n,h in [(0x4e17a0,2121,'e7a102cfbf01cfc254226d8d1d54566d09257528ba38e5ee551da4f2c093eda0'),(0x4e4e80,322,'497735fc4388359ef07080b8261dab369d26c4e45359b8ad73d396b211dae9a6'),(0x4e2020,99,'cf306aaa1d27db5570c57fdeb4856a718ccbc4d5dcf6c3921c6d45cb91e5fdc7'),(0x42c660,49,'d8383026480eb17ede73b726ac9c6e72c85ceec2c60a06bfed07a242e7388a1d'),(0x4e4880,353,'f4b68ec2fb634e483b9129e592869dba119cac63978ac7c9082bccdc6817dbd3'),(0x4a89e0,158,'4bb55ad799aca88686f120bae4f2271a2049f091cd4afed46eeafb134440ad6c')]:self.assertEqual(hashlib.sha256(read(a,n)).hexdigest(),h)
  self.assertEqual(struct.unpack('<3I',read(0x5ba594,12)),(0x4e17a0,0x4e4e80,0x4e2020))
  self.assertEqual(struct.unpack('<10I',read(0x4e1fec,40)),(0x4e1c91,0x4e1c91,0x4e1d96,0x4e1da8,0x4e1ef2,0x4e1de9,0x4e1ea9,0x4e1f74,0x4e1f30,0x4e1f4e))
  for slot,target in [(0x28,0x420c10),(0x48,0x4207b0),(0x4c,0x4a7d00),(0x1d0,0x420710),(0x1d4,0x420740),(0x21c,0x420960),(0x228,0x420970),(0x220,0x4a86e0),(0x298,0x4a89e0),(0x194,0x405ce0),(0x180,0x4206a0),(0x18c,0x4206c0),(0x2a4,0x4a8c90)]:self.assertEqual(struct.unpack('<I',read(0x5ba5c8+slot,4))[0],target)
  self.assertEqual(0x434ad4+struct.unpack('<i',read(0x434ad0,4))[0],0x43a830)
  self.assertEqual(struct.unpack('<I',read(0x5ab464,4))[0],0x48d520)
  self.assertEqual(p.get_string_at_rva(0x63e230-0x400000),b'ToyzA')
  self.assertEqual(read(0x519180,3),bytes.fromhex('c20800'))
  self.assertEqual([p.get_string_at_rva(a-0x400000+8) for a in [0x63bf48,0x6450a8,0x646ca8]],[b'.?AVXDownload@@',b'.?AVToySprite@@',b'.?AVSprite_Seed@@'])

 def test_retained_pet_getter_all32(self):
  from tests.petz import test_native_breed_startup_values as evidence
  evidence.NativeBreedStartupValuesTests.setUpClass();audit=evidence.NativeBreedStartupValuesTests();count=0
  for row,pe,_ in audit.modules():
   imports={x.address:x.ordinal for lib in pe.DIRECTORY_ENTRY_IMPORT for x in lib.imports};a=struct.unpack('<I',pe.get_data(row['vtableRva']+0x13c,4))[0];thunk=pe.get_data(a-0x10000000,6);self.assertEqual(thunk[:2],b'\xff\x25');self.assertEqual(audit.exports[imports[struct.unpack('<I',thunk[2:])[0]]][1],0x4cfe50,row['name']);count+=1
  self.assertEqual(count,32)
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));self.assertEqual(p.get_data(0xcfe50,7),bytes.fromhex('8a810c3e0000c3'))

 def test_complete_used_body_and_virtual(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  self.assertEqual(struct.unpack('<I',p.get_data(0x1ba5c8+0x274,4))[0],0x4e2de0)
  self.assertEqual(hashlib.sha256(p.get_data(0xe2de0,395)).hexdigest(),'4d5543f769ca0f4b07c375b58b9c27c8aba633fed8fd29f1c5503900177deabb')

 def test_slider_drag_released_by_pet_in_front(self):
  # A held slider knob (button 7, +3d30) stays pressed only while no other sprite owns UserStop (66a0a4).
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));read=lambda a,b:p.get_data(a-0x400000,b-a).hex()
  # 4e17a0 after AlpoSprite::RunClicks: 66a094 set, or 66a0a4 neither 0 nor this Case (ebp-3430), jumps to 4e1f80.
  self.assertEqual(read(0x4e17f3,0x4e1817),'a194a0660085c00f8580070000'+'a1a4a0660085c0740e'+'8d8dd0cbffff3bc10f8569070000')
  # 4e1f80: for each of the 10 buttons, state 1 (+3d14+i*4) becomes 0 and the button is dirtied (+48).
  self.assertEqual(read(0x4e1f80,0x4e1fd0),'33f68d9d440800008dbd0c090000837fd8017530c747d8000000008a842e3409000084c0740ac6842e3409000000eb02ff0f8b85d0cbffff8d8dd0cbffff6a0153ff50484683c70483c31083fe0a7cbe')
  # Host::RunClicks 4c0b50 visits children from +114-1 down to 0, so a sprite later in the Host list runs first.
  self.assertEqual(read(0x4c0b7b,0x4c0bab),'8bbe140100004f78278b86100100008b04b885c074178b90303400008d8830340000ff1283be0c0100000174034f79d9')
  # PetSprite::RunClicks 4d2860: with 66a094 and 66a0a4 still clear, a ball hit (4d29f8) on a pet in an Area
  # (Host->Area cast 59430c) sets UserStop to the pet through 481e80 on 66a098; no button state is needed.
  self.assertEqual(read(0x4d28df,0x4d28f9),'a194a0660085c00f8568040000a1a4a0660085c00f855b040000')
  self.assertEqual(read(0x4d29f6,0x4d2a30),'8be885ed0f8c540300008b86643b000085c074266a0068983c64006830bf63006a0050e8ee180c0083c41485c0740b56b998a06600e850f4faff')
  self.assertEqual(read(0x481ea8,0x481ead),'85f689710c') # 66a098+c = 66a0a4

 def test_case_drag_overrides_and_inherited_geometry(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));read=lambda a,n:p.get_data(a-0x400000,n)
  for slot,target in [(0x198,0x4e2090),(0x19c,0x4e20b0),(0x1a0,0x4a7780),(0x34,0x48d490),(0x38,0x4a80a0),(0x3c,0x4a8180),(0x40,0x4a82b0),(0x204,0x420920),(0x144,0x4205b0),(0x210,0x4a8620)]:self.assertEqual(struct.unpack('<I',read(0x5ba5c8+slot,4))[0],target)
  for address,size,digest in [(0x4e2090,23,'ed19213574921f75e5eebe178cfcf5ca77ef71aa1524b017394dab79956bc034'),(0x4e20b0,63,'5226e9af54c00243b0304a82a84fe5b4fe9d7f49dad39f70b0bf0df7d21055be')]:self.assertEqual(hashlib.sha256(read(address,size)).hexdigest(),digest)
  self.assertEqual(struct.unpack('<d',read(0x5ba538,8))[0],30)
  self.assertEqual(read(0x420920,22).hex(),'8b442404b980000000ba5a0000008908895004c20400')

 def test_tree_rejection_inherited_case_slots(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));read=lambda a,n:p.get_data(a-0x400000,n)
  for slot,target in [(0x20,0x4b2670),(0x280,0x420b60),(0x288,0x420b80),(0x2c0,0x4a9ac0)]:self.assertEqual(struct.unpack('<I',read(0x5ba5c8+slot,4))[0],target)
  self.assertEqual(read(0x4b2670,3).hex(),'32c0c3') # IsToy false, no actor reads.
  self.assertEqual(read(0x420b60,13).hex(),'dd442404dd91d03b0000c20800')
  self.assertEqual(read(0x420b80,13).hex(),'dd442404dd91d83b0000c20800')
