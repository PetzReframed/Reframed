import os,hashlib,struct,unittest
from pathlib import Path
import pefile,capstone
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original installation required')
class EnchantedBoxPhasesEvidence(unittest.TestCase):
 def test_complete_membership_bodies_and_bindings(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Resource/Toyz/Enchanted Box.toy'));d=capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32)
  for a,n,digest,slot in [(0x2310,94,'98777693f97b90bf0920ea4ce917377a66ed839d41d2384bd4fbeb5d7dc46bf1',0x1fc),(0x1e40,24,'5600baa19604510bbe8b3efb8129f1205b697d2cda192d9a75bbc7e9cf6f59ff',0x200)]:
   raw=p.get_data(a,n);self.assertEqual(hashlib.sha256(raw).hexdigest(),digest);rows=list(d.disasm(raw,0x10000000+a));self.assertEqual(rows[-1].address+rows[-1].size,0x10000000+a+n);self.assertEqual(rows[-1].mnemonic,'ret');self.assertEqual(struct.unpack('<I',p.get_data(0x65a8+slot,4))[0],0x10000000+a)
  self.assertEqual(p.get_data(0x87ac,6),b'OpenA\0')
  self.assertEqual(p.get_data(0x8538,18),b'.?AVAlpoSprite@@\0\0')
 def test_full_update_and_named_sound_children(self):
  root=Path(os.environ['PETZ_GAME_DIR']);p=pefile.PE(str(root/'Resource/Toyz/Enchanted Box.toy'));e=pefile.PE(str(root/'Petz 5.exe'))
  self.assertEqual(hashlib.sha256(p.get_data(0x1e60,559)).hexdigest(),'a1bbd8656554d0d7bd8c82d7bdcb6d4d98baf6e1ffd76ea9c2de9c5d2f937648');self.assertEqual(struct.unpack('<I',p.get_data(0x6574+8,4))[0],0x10001e60)
  for a,n,digest in [(0x48c680,333,'62251347d7f4c25087854fce5e2ae278d774b64a4070c00f923c139b99f71a47'),(0x42f3e0,307,'e40b53d3a14143babc2a84dd3c13ed35fe5a17a5facebd153112d586b23050b5')]:self.assertEqual(hashlib.sha256(e.get_data(a-0x400000,n)).hexdigest(),digest)
