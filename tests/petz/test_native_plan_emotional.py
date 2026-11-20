import unittest,os,hashlib,struct
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class EmotionalPlanEvidence(unittest.TestCase):
 def test_complete_body_switch_descriptor_and_eye_child(self):
  from tests.petz.test_native_breed_startup_values import NativeBreedStartupValuesTests as T
  T.setUpClass();e=T.exe
  read=lambda a,n:e.get_data(a-0x400000,n)
  self.assertEqual(hashlib.sha256(read(0x559410,0x315)).hexdigest(),'d80a015af38001f0008c5e435a4357d085df1e8b63cd02949ae8f5a28d83cffe')
  self.assertEqual(struct.unpack('<I',read(0x5bea98+4,4))[0],0x559410)
  self.assertEqual(struct.unpack('<9I',read(0x559728,36)),(0x55947f,0x5594ff,0x5594ff,0x55954f,0x559570,0x5594ff,0x5594ff,0x5594ff,0x5596d6))
  self.assertEqual(struct.unpack('<I',read(0x5b7e28+0x3c8,4))[0],0x4b7590)
  self.assertEqual(read(0x4b7590,0x39).hex(),'568bf16a1e8d8ee8060000e84026fbff6a1e8d8e30060000e83326fbff6ad88d8e58080000e82626fbff6ad88d8ea0070000e81926fbff5ec3')
  # Both diagnostic calls are the original effect-free RET body.
  self.assertEqual(read(0x4098f0,1),b'\xc3')

  a=T()
  for row,p,_ in a.modules():
   imports={symbol.address:symbol.ordinal for d in p.DIRECTORY_ENTRY_IMPORT for symbol in d.imports}
   address=struct.unpack('<I',p.get_data(row['vtableRva']+0x3c8,4))[0];code=p.get_data(address-0x10000000,6)
   self.assertEqual(code[:2],b'\xff\x25',row['name']);self.assertEqual(a.exports[imports[struct.unpack('<I',code[2:])[0]]][1],0x4b7590,row['name'])
