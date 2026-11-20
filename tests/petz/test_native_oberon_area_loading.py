import hashlib,os,struct,unittest
from pathlib import Path
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original game required')
class OberonAreaCatalogSource(unittest.TestCase):
 def test_complete_catalog_filename_copy_and_unwind(self):
  import pefile
  path=Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'
  self.assertEqual(hashlib.sha256(path.read_bytes()).hexdigest(),'908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab')
  pe=pefile.PE(str(path));data=lambda a,n:pe.get_data(a-0x400000,n)
  for start,end,digest in [(0x4ce860,0x4ceb08,'3f9a0e80d8ad02d75d25f6cfdd80b4c748d45900e0a0118446837b95040b5752'),(0x4bb460,0x4bb4c5,'cc64d2f77d8161f8e4af9e79b45e66cc4060685ba43f88a5d17f13f179e932f4'),(0x478610,0x478647,'e886f27de0b3f91470adb942b06f856b5e831e7336d8a8fc6c9005d5556dea97'),(0x490ef0,0x490f38,'4db527a8e5e654ff0f34e4f2ed71c7241c475d421fb72ec864c4d5ab5bdba5e0')]:
   self.assertEqual(hashlib.sha256(data(start,end-start)).hexdigest(),digest)
  self.assertEqual(data(0x5de8a8,8),struct.pack('<II',0xffffffff,0x59a700))
  self.assertEqual(hashlib.sha256(data(0x482160,26)).hexdigest(),'de71b7856041bdaab81596c11532506815fc3000ea762bcafe04344dcfc18b36')
  self.assertEqual(hashlib.sha256(data(0x59a700,11)).hexdigest(),'58a7d106a3fb58625329af133eae2c9f9b6d8528f039e76f7abead5b2e044926')

