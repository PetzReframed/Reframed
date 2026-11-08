import os,struct,unittest
from hashlib import sha256
from pathlib import Path
import pefile
# Go To: PickArea 4cec20, SetGotoMenuEnableState 409a20, SetAreaByMenuText
# 409900, WinMenu::DoHandleEvents 406920 and the 4046b0 Go To command arms.
AREAS={11000:'Adoption Center',0x2afb:'Editor',0x2b01:'Beach',0x2b02:'Back Yard',0x2b03:'Kitchen',0x2b04:'Family Room',0x2b05:'Wild West',0x2b06:'Arabia',0x2b07:'South Seas',0x2b08:'Snow Scene',0x2b09:'Circus',0x2b0b:'Fullscreen'}
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original EXE required')
class GotoEvidence(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  cls.p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
 def data(self,address,size):return self.p.get_data(address-0x400000,size)
 def text(self,address):b=self.data(address,64);return b[:b.index(0)].decode('ascii')
 def test_complete_bodies(self):
  for address,size,digest in [(0x4cec20,138,'ca8e67f73b9a5b70b1fae28aa3ad523eadbf0d3932f8f2f9a4f24fa5cbc5a3dd'),(0x409a20,428,'861bfcc44c80f4c83e72973764eddbede9362dc894863a6b6856500f361081a6'),(0x409900,275,'2026b63b37fa4c8fd761a502dcf94810cb00bcf55ee30292f726bdb368a134b2'),(0x406920,347,'48c86a019372f5d01aa0c9b1f95a2205cc763f088c4181f5b740dbf56874a9da')]:
   self.assertEqual(sha256(self.data(address,size)).hexdigest(),digest,hex(address))
  names={i.address:i.name for d in self.p.DIRECTORY_ENTRY_IMPORT for i in d.imports}
  for address,name in [(0x5a745c,b'GetMenuItemInfoA'),(0x5a747c,b'SetMenuItemInfoA'),(0x5a7554,b'ClientToScreen'),(0x5a7514,b'GetCapture'),(0x5a7544,b'ReleaseCapture'),(0x5a755c,b'PostMessageA')]:self.assertEqual(names[address],name)
 def test_pick_area_frame_and_command(self):
  b=self.data(0x4cec20,138)
  self.assertEqual(b[:3],bytes.fromhex('83ec1c'))              # 0x1c-byte frame
  self.assertIn(bytes.fromhex('c744241409000000'),b)          # command kind 9
  self.assertIn(bytes.fromhex('8b715c'),b)                    # WinMenu +5c
  self.assertIn(bytes.fromhex('c6800c05000000'),b)            # Shell +50c = 0 (standard popup)
  self.assertIn(bytes.fromhex('b9e08765008974241ce8df75f3ff'),b)  # menu at +c, CommandList 6587e0 Push 406280
  self.assertEqual(b[0x87:0x8a],bytes.fromhex('c20800'))      # ret 8: x, y by value
  # Callers push y then x: Sprite_Adpt Go To (+868,+864) and Case buttons 3/4.
  for at,x,y in [(0x4ddabc,0x868,0x864),(0x4e1da8,0x87c,0x878),(0x4e1ef2,0x88c,0x888)]:
   code=self.data(at,24);self.assertEqual(struct.unpack_from('<I',code,2)[0],y);self.assertEqual(struct.unpack_from('<I',code,8)[0],x);self.assertEqual(code[12:19],bytes.fromhex('5150b910a86600'))
 def test_enable_state_strings_and_states(self):
  b=self.data(0x409a20,428)
  for address,name in [(0x63ac30,'Fullscreen'),(0x63b2c4,'Active Background'),(0x63b2bc,'Desktop'),(0x63b2b8,'Trn')]:self.assertEqual(self.text(address),name)
  self.assertIn(bytes.fromhex('be30ac6300'),b);self.assertIn(bytes.fromhex('bec4b26300'),b);self.assertIn(bytes.fromhex('c7442414bcb26300'),b)
  self.assertIn(bytes.fromhex('c744243c23000000'),b)          # MIIM_STATE|ID|DATA
  self.assertIn(bytes.fromhex('817c2438944e0000'),b)          # empty custom row 0x4e94 stays disabled
  self.assertIn(bytes.fromhex('f7d81bc0c744242c0100000024fd'),b)  # state 3 when equal, else 0
 def test_area_by_menu_text(self):
  b=self.data(0x409900,275)
  for value in [0x2cea,0x2ede,0x36ae]:self.assertIn(b'\x3d'+struct.pack('<I',value),b)
  self.assertIn(bytes.fromhex('c744240822000000'),b)          # MIIM_ID|DATA, by command
  self.assertIn(bytes.fromhex('bfb8b26300'),b)                # "Trn" suffix
  self.assertIn(bytes.fromhex('e854530c00'),b)                # GetArea 4ced30
  self.assertIn(bytes.fromhex('88441c3c'),b)                  # truncate when no Trn Area
  self.assertIn(bytes.fromhex('e81d510c00'),b)                # SetArea 4ceb10
 def test_menu_select_arm(self):
  b=self.data(0x4069f7,0x84)
  self.assertEqual(b[:6],bytes.fromhex('81f91f010000'))
  self.assertIn(bytes.fromhex('c1e810f6c401'),b)              # MF_OWNERDRAW in the flags word
  self.assertIn(bytes.fromhex('663dffff'),b)                  # closing notification
  self.assertIn(bytes.fromhex('889854050000'),b)              # Shell +554
 def test_application_profile_command_range(self):
  # Application-owned WM_COMMAND: 28000 <= id < 29000 passes id-28000
  # (a roster index) to DoPetProfileDialog 415650 and returns handled (AL=1).
  # The profile dialog's own Family Tree command range has a different owner.
  self.assertEqual(self.data(0x4046cd,0x35),bytes.fromhex('81fe606d0000577c2c81fe487100007d2481c6a092ffff56e8660f010083c404b0015f5e8b4c245864890d0000000083c464c20c00'))
 def test_command_arms(self):
  self.assertEqual(self.data(0x404702,0x1c),bytes.fromhex('81fe5c2b00007c2981feaf3600007f218b0d6888650056e8e2510000'))
  index=self.data(0x404e14,15);table=self.data(0x404df0,0x24)
  targets={0x2af8+i:struct.unpack_from('<I',table,index[i]*4)[0] for i in range(15)}
  second={0x2b08+i:struct.unpack_from('<I',self.data(0x404e24,28),i*4)[0] for i in range(7)}
  targets.update(second);targets[0x2b07]=0x4048dc
  for command,name in AREAS.items():
   at=targets[command];code=self.data(at,15)
   self.assertEqual(code[0],0x68);self.assertEqual(self.text(struct.unpack_from('<I',code,1)[0]),name)
   self.assertEqual(code[5:10],bytes.fromhex('b910a86600'));self.assertEqual(at+15+struct.unpack_from('<i',code,11)[0],0x4ceb10)
  self.assertEqual(targets[0x2b0d],0x4049ae)                  # Go To Exit shares the WM_CLOSE arm
 def test_pets_across_area_changes(self):
  # Area vtable: +80 HidePetz 4af5f0, +84 MovePetz 4af810. RealExitArea ends with
  # +80; RealGoToArea calls +84 only when +40 answers true (Adoption Center: 0).
  for slot,target in [(0x80,0x4af5f0),(0x84,0x4af810)]:self.assertEqual(struct.unpack('<I',self.data(0x5b590c+slot,4))[0],target)
  self.assertEqual(self.data(0x4af5b7,10),bytes.fromhex('8b178bcfff9280000000'))
  self.assertEqual(self.data(0x4af24f,21),bytes.fromhex('8b068bceff504084c0740a8b168bceff9284000000'))
if __name__=='__main__':unittest.main()
