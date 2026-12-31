import hashlib,json,os,struct,unittest
from pathlib import Path
import pefile,capstone
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR for original evidence')
class NativeCaseSkinLoadingTests(unittest.TestCase):
 def test_full_bodies_and_every_original_crop_argument(self):
  raw=(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe').read_bytes();self.assertEqual(hashlib.sha256(raw).hexdigest(),'908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab');pe=pefile.PE(data=raw);read=lambda a,n:pe.get_data(a-0x400000,n)
  for a,n,d in [(0x438790,2626,'345df8c2036ea5ca59cb7c3ebcd6b9e1176a3fb37fc0b119643daa1fabf9d403'),(0x438540,588,'a17d7b890b93932b2991052c5a1f7faebf424ed7a8b5c892296d604f74d4a1c7'),(0x43b210,115,'c150914d4bc9135a8e03b401ea776f869ed1158992782dcc61a7e03faba05b77'),(0x43b290,395,'2942f9b8a7deb2d90caa4482c0c4fb31748fc667650f3b2364b8718d6fb3afc3')]:self.assertEqual(hashlib.sha256(read(a,n)).hexdigest(),d)
  rows=[];args=[]
  for i in capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32).disasm(read(0x4389b9,0x439136-0x4389b9),0x4389b9):
   if i.mnemonic=='push':args.append(0 if i.op_str=='ebx' else int(i.op_str,0))
   if i.mnemonic=='call' and i.op_str=='0x438540':
    a=list(reversed(args));self.assertEqual(len(a),8);a[0]=read(a[0],50).split(b'\0')[0].decode('ascii');rows.append(a);args=[]
  source=(Path(__file__).parents[2]/'web/shared/browser-case-colors.js').read_text(encoding='utf-8');actual=[json.loads(line.strip()[14:-2]) for line in source.splitlines() if line.lstrip().startswith('Object.freeze([')]
  self.assertEqual(len(rows),47);self.assertEqual(actual,rows);self.assertEqual(read(0x63e200,6),b'Skinz\0')
