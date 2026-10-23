import hashlib,os,unittest
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR')
class OptionWritingEvidence(unittest.TestCase):
 def test_complete_version_writer_filename_helpers_and_literals(self):
  pe=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  for address,size,digest in [(0x479250,196,'5a27c19fb7bad5cf79fc7133d01e6d8bf3c4923f368905a031e535d23bf78ecc'),(0x477ab0,900,'a3106fcfcf17073cb37199ffb9a2c0dcbef062262717cff3bd864977faf1b54b'),(0x441840,103,'9aeb6a515fe22ea3a6f91e22da89ef970646aa511f982e342eba30f9b0383431'),(0x490540,37,'b5bf4504af66c1c5d4c9e53573d7b89447e17896b386f264c7d3039803e7277e')]:self.assertEqual(hashlib.sha256(pe.get_data(address-0x400000,size)).hexdigest(),digest,hex(address))
  for address,text in [(0x6414b8,'%d.%02d.%02d'),(0x6414b4,' %d'),(0x641478,r'\Resource\Keys'),(0x641460,'.lkv'),(0x63e2a0,'wb'),(0x641410,r'SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\Petz 5.exe'),(0x641408,'Path'),(0x6413fc,r'\Petz 5.exe'),(0x5a8b98,'\\/:*?<>|"')]:self.assertEqual(pe.get_data(address-0x400000,len(text)+1),text.encode()+b'\0')
