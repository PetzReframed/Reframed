import os,hashlib,struct,unittest
from pathlib import Path
import pefile,capstone
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original installation required')
class MusicBoxWillingnessEvidence(unittest.TestCase):
 def test_complete_body_descriptor_and_existing_children(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Resource/Toyz/Enchanted Box.toy'));raw=p.get_data(0x2b80,202)
  self.assertEqual(hashlib.sha256(raw).hexdigest(),'300a998d32596e711f636c768d1e34fe997444fdef64bbc5a9ac8b337713a3b8')
  rows=list(capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32).disasm(raw,0x10002b80));self.assertEqual(rows[-1].address+rows[-1].size,0x10002c4a);self.assertEqual(rows[-1].mnemonic,'ret');self.assertEqual(rows[-1].op_str,'4')
  self.assertEqual(struct.unpack('<I',p.get_data(0x68dc+0x10,4))[0],0x10002b80)
  self.assertEqual(sum(r.mnemonic=='call' and r.op_str.endswith('+ 0x414]') for r in rows),7)
  self.assertEqual(sum(r.mnemonic=='call' and r.op_str.endswith('+ 0x310]') for r in rows),1)
  imp=next(s for entry in p.DIRECTORY_ENTRY_IMPORT for s in entry.imports if s.address==0x10006010);self.assertEqual(imp.name,b'rand')
