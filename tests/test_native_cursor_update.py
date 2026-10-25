import os,hashlib,struct,unittest
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR')
class CursorUpdateEvidence(unittest.TestCase):
 def test_original_cursor_phases_and_initialization(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  self.assertEqual(hashlib.sha256(p.get_data(763760,327)).hexdigest(),'81f4bc9afd05e4fdd1d37defa8c73868fb1f503d101ece8bed5fc7dba47907c9')
  self.assertEqual(hashlib.sha256(p.get_data(764416,1350)).hexdigest(),'814a6fe0f932b70b3a56b78af2bc6879e8b6cd820a2dfc09af196efd33021924')
  self.assertEqual(hashlib.sha256(p.get_data(763600,152)).hexdigest(),'70e078ffaeb8fb28b6655c9ac9710582b26bbac6030258b5544a01b4774d7021')
  self.assertEqual(hashlib.sha256(p.get_data(389296,61)).hexdigest(),'549584246b6d4b919447e506a552f90ec03e3542f13e4a8315e6a31a643ab546')
  self.assertEqual(hashlib.sha256(p.get_data(390320,30)).hexdigest(),'905d9ddb73752fddc4d884c9c6b5d4c62edc3a36c7f10a426e48f6946d7b76ae')
  self.assertEqual(hashlib.sha256(p.get_data(765792,18)).hexdigest(),'fb88e66e003ae8ea0a8bcd22a2dabaa72fc6b7608dd019c9d430aa0284deb425')
  self.assertEqual(struct.unpack('<III',p.get_data(0x1b6494,12)),(0x4a7070,0x4a7500,0x4ba770))
  self.assertEqual(p.get_data(0x24862c,44).split(b'\0')[0],b'\\Art\\Sprites\\Toyz\\Curs\\Sounds_Cursor.txt')
  self.assertEqual(struct.unpack('<I',p.get_data(0x1b64c8+0x68,4))[0],0x420c90)

 def test_counter_initialization_and_mating_read_same_signed_dword(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  self.assertEqual(p.get_data(0x4ba718-0x400000,46),bytes.fromhex('89be603c000089beb43c000089beb83c000089bebc3c0000c786c03c0000ffffffff89bec43c0000ff92e4020000'))
  self.assertEqual(p.get_data(0x5430a1-0x400000,21),bytes.fromhex('e8fa74f7ff81b8bc3c0000e02e00000f8fe3000000'))

 def test_notification_uses_empty_accessor_and_four_original_arguments(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  self.assertEqual(p.get_data(0xeace0,6),bytes.fromhex('a1f8ac6600c3'))
  for address,target in [(0x4ba832,0x4eace0),(0x4ba83a,0x4cefd0),(0x4bae9a,0x4eace0),(0x4baea2,0x4cefd0)]:
   raw=p.get_data(address-0x400000,5);self.assertEqual(raw[0],0xe8);self.assertEqual(address+5+struct.unpack('<i',raw[1:])[0],target)
  self.assertEqual(p.get_data(0xba829,9),bytes.fromhex('8b1538a366006a0052'))
  self.assertEqual(p.get_data(0xba837,3),bytes.fromhex('506a2f'))
  self.assertEqual(p.get_data(0xbae92,8),bytes.fromhex('528b1538a3660052'))
  self.assertEqual(p.get_data(0xbae9f,3),bytes.fromhex('506a31'))
  for address in [0x4ba83f,0x4baea7]:self.assertEqual(p.get_data(address-0x400000,3),bytes.fromhex('83c410'))

 def test_mouse_inherits_actual_grabbed_and_hold_children(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  for slot,target in [(0x1a0,0x4a7780),(0x34,0x48d490),(0x38,0x4a80a0),(0x3c,0x4a8180),(0x40,0x4a82b0),(0x18c,0x4206c0),(0x204,0x420920),(0x208,0x4a83a0),(0x4c,0x4a7d00),(0x10,0x4b2670)]:
   self.assertEqual(struct.unpack('<I',p.get_data(0x1b7124+slot,4))[0],target)
