import unittest,os,hashlib,struct
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original modules required')
class CursorInteractionEvidence(unittest.TestCase):
 def test_complete_bodies_and_all32_slots(self):
  from tests.petz.test_native_breed_startup_values import NativeBreedStartupValuesTests
  NativeBreedStartupValuesTests.setUpClass();audit=NativeBreedStartupValuesTests();e=audit.exe
  for address,size,digest in [(5375536, 182, '057509c3a510b13b61c7e3031a73fb31ece21a791a52eaafdfe04b683a89edfa'), (4568768, 20, '10d1b788c9f77fd13c0e29242cb4113d42bf3f9bc6590df674e14c40722d1842')]:self.assertEqual(hashlib.sha256(e.get_data(address-0x400000,size)).hexdigest(),digest)
  self.assertEqual(struct.unpack('<d',e.get_data(0x5b9db0-0x400000,8))[0],1/86400)
  self.assertEqual(struct.unpack('<I',e.get_data(0x5a95bc-0x400000+24,4))[0],0x45b6c0)
  for row,p,_ in audit.modules():
   imports={s.address:s.ordinal for d in p.DIRECTORY_ENTRY_IMPORT for s in d.imports};address=struct.unpack('<I',p.get_data(row['vtableRva']+0x7ec,4))[0];code=p.get_data(address-0x10000000,6);self.assertEqual(code[:2],b'\xff\x25');self.assertEqual(audit.exports[imports[struct.unpack('<I',code[2:])[0]]][1],0x520630)
