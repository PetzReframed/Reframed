import hashlib,os,struct,unittest
from pathlib import Path
import capstone,pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class TripAndSkidEvidence(unittest.TestCase):
 def test_complete_body_descriptor_and_captured_random(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));read=lambda a,n:p.get_data(a-0x400000,n);raw=read(0x527960,264)
  self.assertEqual(hashlib.sha256(raw).hexdigest(),'7cb62930579dd9bb8c98cc48ee45fa2d8a5d87609570bf9ae609ffcbe1259643')
  self.assertEqual(struct.unpack('<I',read(0x5bf140+4,4))[0],0x527960)
  d=capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32);code={i.address:(i.mnemonic,i.op_str) for i in d.disasm(raw,0x527960)}
  for a,want in {0x527988:('push','0x16'),0x5279de:('mov','ebp, dword ptr [0x5a73a8]'),0x5279f1:('cmp','edx, 0xf'),0x527a15:('call','ebp'),0x527a26:('sub','eax, 4'),0x527a5b:('push','4')}.items():self.assertEqual(code[a],want)
