import hashlib,os,unittest
from pathlib import Path
import capstone,pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class PetNoticeEvidence(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  cls.pe=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));cls.dis=capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32)
 def read(self,a,n):return self.pe.get_data(a-0x400000,n)
 def test_complete_delivery_and_update_bodies(self):
  for a,n,digest in [(0x4d1390,504,'18ec8e3087aae4485838ff36d993441743202599c70c85c60fb1534abf04cb71'),(0x4d2d90,1284,'5da35d57ed58df97f2a9e4e50d22f9a40c8f8215375b4d5e0fe8c66ba32e12c8'),(0x4d19c4,86,'4c7ba05cc4cef7afdb95e293108a598f5f255bcc9ae9601d907c256bee7aaad4')]:self.assertEqual(hashlib.sha256(self.read(a,n)).hexdigest(),digest)
 def test_actual_frames_notice_slots_and_imports(self):
  def instruction(a,n=15):return next(self.dis.disasm(self.read(a,n),a))
  for a,op in [(0x4d1390,'esp, 0x24'),(0x4d2da5,'esp, 0x15c'),(0x4d14a5,'edx, [esp + 0x20]'),(0x4d153e,'eax, [esp + 0x20]'),(0x4d2ecc,'ecx, [esp + 0x18]'),(0x4d19d8,'ecx, [ebp - 0x60]')]:self.assertEqual(instruction(a).op_str,op)
  for a in [0x4d1525,0x4d19c4]:self.assertEqual(instruction(a).op_str,'al, byte ptr [0x6587d0]')
  for a in [0x4d1550,0x4d2ee2,0x4d19eb]:self.assertEqual(instruction(a).op_str,'0x406280')
  for a in [0x4d157a,0x4d2f0c,0x4d1a14]:self.assertEqual(instruction(a).op_str,'dword ptr [0x5a755c]')
  self.assertEqual(0x6587c0+0x10,0x6587d0)
