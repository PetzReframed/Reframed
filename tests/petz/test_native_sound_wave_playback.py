import hashlib,os,unittest
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR')
class NativeSoundWavePlaybackEvidence(unittest.TestCase):
 def test_complete_wrapper_wave_constructor_load_parser_and_destructor(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  for address,size,digest in [(4388688, 226, '83eea7e2f0b2f2f99305fa7d85737e88c50e8bf2550771974e649442f9425b58'), (4438224, 59, '118c6293cf1c2ebe5f45e0afdcc9a900434fb6600324035ce75881fefcad8442'), (4439296, 261, '61ba11745a46f0f06aaf55d09d1e9fe0048887b3177c6b51508c83f3078bcaf8'), (4440288, 84, 'f8a954e8831da3bedf163fd10d8dbd35f92203524c88e21a16c5b4e58fe93511'), (4440640, 568, 'd07200dd4a6cd32cb286aeaedfae857b741d3b9aabbf459c75718be535a85a1c')]:
   self.assertEqual(hashlib.sha256(p.get_data(address-0x400000,size)).hexdigest(),digest)
  self.assertEqual(p.get_data(0x2f7dc,5),bytes.fromhex('e85f000000'))
  self.assertEqual(p.get_data(0x3c42a,3),bytes.fromhex('f77104'))

 def test_assignment_and_complete_acm_coordinator_imports(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  self.assertEqual(hashlib.sha256(p.get_data(0x3bae0,480)).hexdigest(),'b1902d56e5994eb0b0984cf428192236c6cec79ca1154216ec306db26e009546')
  self.assertEqual(hashlib.sha256(p.get_data(0x3c480,1015)).hexdigest(),'9e4c5b23514a05ab3e1b6af0bad09f571de0c1b38c81efefeb7084f1b7ce8606')
  import struct
  imports={symbol.address:symbol.name for entry in p.DIRECTORY_ENTRY_IMPORT for symbol in entry.imports}
  for address,name in [(0x5946ac,b'acmMetrics'),(0x5946a6,b'acmFormatSuggest'),(0x5946a0,b'acmStreamOpen'),(0x59469a,b'acmStreamSize'),(0x594694,b'acmStreamPrepareHeader'),(0x59468e,b'acmStreamConvert'),(0x594688,b'acmStreamUnprepareHeader'),(0x594682,b'acmStreamClose')]:
   thunk=p.get_data(address-0x400000,6);self.assertEqual(thunk[:2],b'\xff\x25');self.assertEqual(imports[struct.unpack('<I',thunk[2:])[0]],name)
