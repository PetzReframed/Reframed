import os,unittest
from pathlib import Path
from hashlib import sha256
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'requires original binary')
class NativeDownloadFilmstripEvidence(unittest.TestCase):
 def test_complete_coordinator_and_library_release(self):
  pe=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  self.assertEqual(sha256(pe.get_data(0x63e00,0x154)).hexdigest(),'454b1e03fd28686f316052f9122154d11bc1a9312207a206ca34086f8395ff52')
  self.assertEqual(sha256(pe.get_data(0x8e020,0x19)).hexdigest(),'ae92f532f47c3b2591a12436dc5df2f492ac96979cfab6655e452b8af23566c6')
  section=next(s for s in pe.sections if s.VirtualAddress<=0x262140<s.VirtualAddress+s.Misc_VirtualSize)
  self.assertGreaterEqual(0x262140,section.VirtualAddress+section.SizeOfRawData)
  self.assertEqual(pe.get_data(0x240b18,32).split(b'\0')[0],b'%s%s\\%s_Away.spr')
if __name__=='__main__':unittest.main()
