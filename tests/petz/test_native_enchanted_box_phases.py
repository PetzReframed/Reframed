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
 def test_jingle_owner_word_and_stop(self):
  # Original defect behind "a shut Enchanted Box keeps playing": the looping jingle starts with owner 0 and is stopped only by
  # XSoundStopMine, while the cache hit (42f520) compares that owner word and never the mixer of the row (pinned in
  # test_native_music_box). The port passes the box's own mixer as the owner word.
  root=Path(os.environ['PETZ_GAME_DIR']);p=pefile.PE(str(root/'Resource/Toyz/Enchanted Box.toy'));e=pefile.PE(str(root/'Petz 5.exe'),fast_load=True);e.parse_data_directories([pefile.DIRECTORY_ENTRY['IMAGE_DIRECTORY_ENTRY_EXPORT']])
  exports={s.ordinal:s.address+0x400000 for s in e.DIRECTORY_ENTRY_EXPORT.symbols};iat={s.address:exports[s.ordinal] for entry in p.DIRECTORY_ENTRY_IMPORT for s in entry.imports if s.name is None and s.ordinal in exports}
  rows={i.address:(i.mnemonic,i.op_str) for i in capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32).disasm(p.get_data(0x1e60,559),0x10001e60)}
  self.assertEqual([rows[a] for a in (0x10001ff2,0x10001fff,0x10002005,0x10002007,0x1000200c,0x1000200d,0x10002010)],[('mov','byte ptr [ebx + 0x8ac], 1'),('lea','ecx, [ebx + 0x8a0]'),('push','0'),('push','ecx'),('push','edx'),('push','eax'),('call','dword ptr [0x100063f0]')])
  self.assertEqual(rows[0x10001ff9],('mov','edx, dword ptr [ebx + 0x8b0]'));self.assertEqual(rows[0x10001fa6],('call','dword ptr [0x10006360]'))
  self.assertEqual((iat[0x100063f0],iat[0x10006360]),(0x48c680,0x48c930))
 def test_full_update_and_named_sound_children(self):
  root=Path(os.environ['PETZ_GAME_DIR']);p=pefile.PE(str(root/'Resource/Toyz/Enchanted Box.toy'));e=pefile.PE(str(root/'Petz 5.exe'))
  self.assertEqual(hashlib.sha256(p.get_data(0x1e60,559)).hexdigest(),'a1bbd8656554d0d7bd8c82d7bdcb6d4d98baf6e1ffd76ea9c2de9c5d2f937648');self.assertEqual(struct.unpack('<I',p.get_data(0x6574+8,4))[0],0x10001e60)
  for a,n,digest in [(0x48c680,333,'62251347d7f4c25087854fce5e2ae278d774b64a4070c00f923c139b99f71a47'),(0x42f3e0,307,'e40b53d3a14143babc2a84dd3c13ed35fe5a17a5facebd153112d586b23050b5')]:self.assertEqual(hashlib.sha256(e.get_data(a-0x400000,n)).hexdigest(),digest)
