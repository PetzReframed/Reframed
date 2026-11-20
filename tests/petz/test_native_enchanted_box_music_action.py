import os,hashlib,struct,unittest
from pathlib import Path
import pefile,capstone
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original installation required')
class MusicBoxActionEvidence(unittest.TestCase):
 def test_complete_body_local_children_and_all_unwind_states(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Resource/Toyz/Enchanted Box.toy'))
  for address,length,digest in [(11344, 2038, 'f5cd8b1bf0b33dbc2dc7bea08ff1c75f2c43be79a540d5ef40beb7b150c41b86'), (13392, 144, '537f5391261b3549e7ae490bb213293c8b35239da7c4dbd7dcae7140ab544f92'), (16784, 109, '72fa2b598e56567f297f886c5821384d6d53ba699b952d18b87f9a269224807b'), (16896, 106, '656f8e3555367f23d1efd1af9580dd92499d42a0a4b9858327878d76d75e9ddd'), (17008, 42, 'f2e7d09536823855fe4e71aab6a8acdccf85b08a98bc139bb482b146de757a4d'), (17120, 42, 'f3f7b96aabcee16cc34b8bc38da28144786019cf5186ff00c21ddf814173d97a'), (20704, 477, 'ee459eb67126036e85e56243106ce05f15347db1808baa8e6acc04baaed7f9c4'), (28656, 32, '72ede52dcb0d99ffa29a0d13b2a3e3298a3aef9b9b6ea260cc0764ee66d5c2b7'), (28688, 304, '8be2908481892a2e1688b63a071e40965671fc71f1ce96cacf631e773b9a6e24')]:self.assertEqual(hashlib.sha256(p.get_data(address,length)).hexdigest(),digest)
  d=capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32);rows=list(d.disasm(p.get_data(0x2c50,2038),0x10002c50));self.assertEqual(rows[-1].address+rows[-1].size,0x10003446);self.assertEqual(rows[-1].op_str,'0x18')
  self.assertEqual(struct.unpack('<I',p.get_data(0x68dc+0x14,4))[0],0x10002c50)
  magic,count,mapping=struct.unpack('<III',p.get_data(0x6ff0,12));self.assertEqual((magic,count,mapping),(0x19930520,38,0x10007010))
  parents=[struct.unpack('<iI',p.get_data(0x7010+i*8,8))[0] for i in range(38)]
  self.assertEqual(parents,[-1,0,0,0,3,0,0,0,7,0,0,0,11,0,0,0,15,0,0,0,19,20,21,0,0,0,25,26,27,0,0,0,0,32,33,34,32,0])
  for i in range(38):
   previous,target=struct.unpack('<iI',p.get_data(0x7010+i*8,8));self.assertTrue(0x100050e0<=target<0x100052b2)
  e=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));exports={s.ordinal:s.address+0x400000 for s in e.DIRECTORY_ENTRY_EXPORT.symbols};imports={s.address:exports[s.ordinal] for entry in p.DIRECTORY_ENTRY_IMPORT for s in entry.imports if s.ordinal in exports}
  self.assertEqual(imports[0x10006464],0x51a460);self.assertEqual(imports[0x10006458],0x51aaf0);self.assertEqual(imports[0x10006448],0x4d2690)
