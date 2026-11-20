import hashlib,os,unittest
from pathlib import Path
import pefile
class NativeLnzMaterializedSections(unittest.TestCase):
 def test_complete_bodies_and_group_table(self):
  path=Path(os.environ.get('PETZ_GAME_DIR',r'D:\Others\Petz 5'))/'Petz 5.exe'
  if not path.exists():self.skipTest('Original executable unavailable')
  p=pefile.PE(str(path))
  for a,b,digest in [(0x48b1f0,0x48b384,'df712c6f260955192fed6d77f22963d21c6ba7c21bac2fc0015cc0d9c54490eb'),(0x474150,0x474230,'a30a1f89a91c8393f244468eeb409d877f5dd2ce32ec4743fdc6dcf38d9442c3'),(0x5aaaa0,0x5aab40,'30415d7bd2beaac6ff0be492e565ef3df02e525efa5e5e05624f5aacb48dfa48')]:self.assertEqual(hashlib.sha256(p.get_data(a-0x400000,b-a)).hexdigest(),digest)
  imports={i.address:i.name for entry in p.DIRECTORY_ENTRY_IMPORT for i in entry.imports}
  for a,name in [(0x5a7268,b'??6ostream@@QAEAAV0@H@Z'),(0x5a726c,b'??6ostream@@QAEAAV0@N@Z'),(0x5a7274,b'??6ostream@@QAEAAV0@PBD@Z'),(0x5a7278,b'?endl@@YAAAVostream@@AAV1@@Z')]:self.assertEqual(imports[a],name)
