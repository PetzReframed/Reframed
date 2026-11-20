import hashlib,os,unittest
from tests.petz import test_native_breed_startup_values as evidence
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR')
class ScriptSpriteSelectionEvidence(unittest.TestCase):
 def test_complete_original_selector_and_peer_bodies(self):
  evidence.NativeBreedStartupValuesTests.setUpClass();exe=evidence.NativeBreedStartupValuesTests.exe
  self.assertEqual(hashlib.sha256(exe.get_data(747856,425)).hexdigest(),'f075091ad436e852b2c1ba26f0a08e2ef625e942603d8c81253c8d32aff027ee')
  self.assertEqual(hashlib.sha256(exe.get_data(757040,577)).hexdigest(),'f1b0213221fc1fb2b6e448233a73c70b48bc882b768b2cdb4147ac431bbbc33e')
  self.assertEqual(hashlib.sha256(exe.get_data(757632,612)).hexdigest(),'843cfa21203240861f184e9cb6d092a45297261e13195e08e2be29f45858978c')
  self.assertEqual(hashlib.sha256(exe.get_data(510432,11)).hexdigest(),'441dc2e8a7f495ef1d78e42cd5fdbd5d86787f1145f007df109bf35af567bb0c')
  self.assertEqual(hashlib.sha256(exe.get_data(1794996,16)).hexdigest(),'41c8557d792c01a4d555bc66ca2170b32b503834fd7b782f40a3e5ec88c19542')

 def test_all32_original_breed_peer_dispatch_targets(self):
  import struct
  evidence.NativeBreedStartupValuesTests.setUpClass();audit=evidence.NativeBreedStartupValuesTests();count=0
  for row,pe,_data in audit.modules():
   imports={x.address:x.ordinal for library in pe.DIRECTORY_ENTRY_IMPORT for x in library.imports}
   for slot,target in [(0x118,0x4b6950),(0x420,0x4b8d30),(0x424,0x4b8f80),(0x138,0x4cfe10),(0xa0,0x47ee80)]:
    with self.subTest(module=row['name'],slot=hex(slot)):
     address=struct.unpack('<I',pe.get_data(row['vtableRva']+slot,4))[0];thunk=pe.get_data(address-0x10000000,6)
     self.assertEqual(thunk[:2],b'\xff\x25');ordinal=imports[struct.unpack('<I',thunk[2:])[0]];self.assertEqual(audit.exports[ordinal][1],target)
   count+=1
  self.assertEqual(count,32)

 def test_session_registry_is_world_manager_interior(self):
  from capstone import Cs,CS_ARCH_X86,CS_MODE_32
  evidence.NativeBreedStartupValuesTests.setUpClass();exe=evidence.NativeBreedStartupValuesTests.exe
  instructions={i.address:(i.mnemonic,i.op_str)for i in Cs(CS_ARCH_X86,CS_MODE_32).disasm(exe.get_data(0xb699b,66),0x4b699b)}
  self.assertEqual(0x66a810+0x4c,0x66a85c);self.assertEqual(0x66a810+0x50,0x66a860)
  self.assertEqual(instructions[0x4b699b],('mov','edx, dword ptr [0x66a860]'))
  self.assertEqual(instructions[0x4b69a8],('mov','edi, dword ptr [0x66a85c]'))
  self.assertEqual(instructions[0x4b69d9],('mov','eax, dword ptr [edi + eax*4]'))
