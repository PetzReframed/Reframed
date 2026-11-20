import hashlib,os,unittest
from tests.petz import test_native_breed_startup_values as evidence
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR')
class HostChildrenEvidence(unittest.TestCase):
 def test_complete_member_body_and_shared_called_helpers(self):
  evidence.NativeBreedStartupValuesTests.setUpClass();exe=evidence.NativeBreedStartupValuesTests.exe
  self.assertEqual(hashlib.sha256(exe.get_data(0xc11d0,509)).hexdigest(),'ead551da9530cc958d1c356eaa6aa415de620d32b4eb796f088a9d0696b10bcf')
  for address,target in [(0x4c1258,0x4c0c90),(0x4c12ac,0x4b9460),(0x4c12d2,0x481e80),(0x4c12e7,0x4b9b60),(0x4c1330,0x481e80),(0x4c1341,0x4b9ba0),(0x4c135b,0x4b9460),(0x4c1367,0x481e80)]:
   code=exe.get_data(address-0x400000,5);self.assertEqual(code[0],0xe8);self.assertEqual(address+5+int.from_bytes(code[1:],'little',signed=True),target)

