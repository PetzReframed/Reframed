import unittest,os,hashlib,struct
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR')
class TargetConfigEvidence(unittest.TestCase):
 def test_full_body_and_slot(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  self.assertEqual(hashlib.sha256(p.get_data(0x151d70,226)).hexdigest(),'3f771eeda92b64678bb096b4c6dbeb362a0454cd7377597dadd28d12140077d0')
  self.assertEqual(struct.unpack('<I',p.get_data(0x1b88c0+0x814,4))[0],0x551d70)
 def test_operands_name_the_range_words(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  # 551d70 keeps no frame pointer. Its arguments start at entry+4 (the target reference); RelationshipRange word n is
  # at entry+8+4n and the BYTE flag follows at entry+0x2c. After sub esp,0x20 and push ebx, [esp+0x34] is entry+0x10:
  # the minimum type that EBX holds is word 2. With ESI and EDI pushed too, [esp+0x40] is word 3 (minimum level),
  # [esp+0x4c] word 6 (maximum type), [esp+0x50] word 7 (maximum level) and [esp+0x58] the flag.
  for rva,code in {0x151d70:'83ec20',0x151d73:'53',0x151d74:'8b5c2434',0x151de2:'8b4c244c',0x151dff:'8b542440',0x151e07:'8b4c2450',0x151e26:'8a442458'}.items():
   self.assertEqual(p.get_data(rva,len(code)//2).hex(),code,hex(rva))
  # The caller, MCIFilter 551850, has an EBP frame: the flag is its event [ebp+0x14] against the wanted event
  # [ebp+0x54], and the nine words are copied in order from [ebp+0x30], its eleventh argument: RelationshipRange word 0.
  for rva,code in {0x151ac8:'8b4554',0x151acb:'8b4d14',0x151ad9:'83ec24',0x151adc:'b909000000',0x151ae1:'8d7530',0x151ae4:'8bfc',0x151ae6:'f3a5'}.items():
   self.assertEqual(p.get_data(rva,len(code)//2).hex(),code,hex(rva))
