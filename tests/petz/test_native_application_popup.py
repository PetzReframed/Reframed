import hashlib,os,unittest
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'requires original EXE')
class NativeApplicationPopupEvidence(unittest.TestCase):
 def test_full_dispatch_and_custom_selection_bodies(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  for a,n,d in [(0x405b70,364,'8f8a0411cb90bb4343b3ecfec52158b8560a533553a6bc87e7d3e873c4edf4bf'),(0x407cc0,539,'e3a6d22f6f6a87d2b4b3dddaeb5c56e527303300dfd89681ef31bf11451fcc39'),(0x407ee0,234,'78ea8882dbdfc342dbc682510bd8a7f77573cd83e0906619786922c0dc4d593c')]:self.assertEqual(hashlib.sha256(p.get_data(a-0x400000,n)).hexdigest(),d)
  imports={i.address:i.name for e in p.DIRECTORY_ENTRY_IMPORT for i in e.imports}
  for a,n in [(0x5a750c,b'TrackPopupMenu'),(0x5a7590,b'GetSubMenu'),(0x5a7568,b'SendMessageA'),(0x5a7544,b'ReleaseCapture'),(0x5a7514,b'GetCapture')]:self.assertEqual(imports[a],n)
 # WinMenu::EndMenu 407ee0 ends with SendMessageA(owner,WM_COMMAND row) or (861,84a50000) and returns;
 # its callers (406686, 408664, 40877a, 408c80) return 0 at once, and 406710 tail-calls 408510. The
 # browser popup's sendFinalMessage relies on nothing following that SendMessageA.
 def test_end_menu_send_message_is_the_last_action(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));read=lambda a,n:p.get_data(a-0x400000,n)
  self.assertEqual(read(0x407fa6,11),bytes.fromhex('ff1568755a005e5bc20400'))
  self.assertEqual(read(0x407fbf,11),bytes.fromhex('ff1568755a005e5bc20400'))
  self.assertEqual(read(0x40668b,6),bytes.fromhex('33c05ec20c00'))
  for a in (0x408669,0x40877f):self.assertEqual(read(a,12),bytes.fromhex('5f5e5d33c05b83c45cc21000'))
  self.assertEqual(read(0x408c85,6),bytes.fromhex('33c05ec20c00'))
  self.assertEqual(read(0x40672a,8),bytes.fromhex('e8e11d0000c21000'))
