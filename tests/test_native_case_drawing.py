import os,struct,unittest
from pathlib import Path
from hashlib import sha256
import pefile

@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'requires original binaries')
class CaseDrawingEvidence(unittest.TestCase):
 def test_complete_body_jump_table_and_original_ansi_labels(self):
  pe=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  read=lambda a,n:pe.get_data(a-0x400000,n)
  self.assertEqual(sha256(read(0x4e40e0,1905)).hexdigest(),'8f6af14b88ba6a05218cc6faf5b5bb692f78b27d94e0cbc04dd724756a866c99')
  self.assertEqual(read(0x4e484e,3),b'\xc2\x10\x00')
  self.assertEqual(struct.unpack('<10I',read(0x4e4854,40)),(0x4e4179,0x4e4179,0x4e43ee,0x4e44dd,0x4e44dd,0x4e43ee,0x4e43ee,0x4e440f,0x4e43ee,0x4e43ee))
  for address,name in [(0x64a544,b'Pick A Pet'),(0x64a530,b'Go To'),(0x63e230,b'ToyzA'),(0x646538,b'AwayA')]:self.assertEqual(read(address,len(name)+1),name+b'\0')
  for slot,target in [(0x74,0x4e40e0),(0x50,0x47e770),(0x120,0x47e700)]:self.assertEqual(struct.unpack('<I',read(0x5ba5c8+slot,4))[0],target)
 def test_exception_cleanup_owns_live_vector_but_normal_exit_uses_saved_allocation(self):
  pe=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));read=lambda a,n:pe.get_data(a-0x400000,n)
  self.assertEqual(read(0x4e4112,8),bytes.fromhex('8944244889442454'))
  self.assertEqual(read(0x4e481c,4),bytes.fromhex('8b442448'))
  self.assertEqual(struct.unpack('<iI',read(0x5dfd98,8)),(-1,0x59bd30))
  self.assertEqual(read(0x59bd30,6),bytes.fromhex('8d8d70feffff'))
  self.assertEqual(0x59bd3b+struct.unpack('<i',read(0x59bd37,4))[0],0x482160)
  self.assertEqual(read(0x482172,6),bytes.fromhex('c70600000000'))

if __name__=='__main__':unittest.main()
