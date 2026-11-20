import hashlib,os,struct,unittest
from pathlib import Path
import pefile,capstone
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original resources required')
class OppositeCornerEvidence(unittest.TestCase):
 def test_complete_body_and_all32_breed_slot548_imports(self):
  from tests.petz.test_native_breed_startup_values import NativeBreedStartupValuesTests
  NativeBreedStartupValuesTests.setUpClass();a=NativeBreedStartupValuesTests();p=a.exe;raw=p.get_data(0x128960,0x1b4)
  self.assertEqual(hashlib.sha256(raw).hexdigest(),'0c2f044b5562ba37165dee22608239b8aba4034c61bf4cc8e16a9d654ea99f50')
  code={i.address:(i.mnemonic,i.op_str) for i in capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32).disasm(raw,0x528960)}
  for address in [0x528969,0x528976,0x528995,0x5289a2]:self.assertEqual(code[address],('call','0x4783f0'))
  for address in [0x5289ef,0x528a06]:self.assertEqual(code[address][0],'call');self.assertIn('0x318',code[address][1])
  self.assertEqual(code[0x528a03],('setl','bl'));self.assertEqual(code[0x528a0f],('setl','al'));self.assertEqual(code[0x528b11],('ret','8'))
  count=0
  for row,module,_ in a.modules():
   imports={s.address:s.ordinal for d in module.DIRECTORY_ENTRY_IMPORT for s in d.imports};address=struct.unpack('<I',module.get_data(row['vtableRva']+0x548,4))[0];thunk=module.get_data(address-0x10000000,6)
   self.assertEqual(thunk[:2],b'\xff\x25',row['name']);self.assertEqual(a.exports[imports[struct.unpack('<I',thunk[2:])[0]]][1],0x528960,row['name']);count+=1
  self.assertEqual(count,32)
