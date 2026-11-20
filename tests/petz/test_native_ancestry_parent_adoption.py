import hashlib,os,struct,unittest
from pathlib import Path
import capstone,pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class AncestryParentAdoptionEvidence(unittest.TestCase):
 def test_complete_bodies_exports_and_unsigned_generation_order(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));r=lambda a,n:p.get_data(a-0x400000,n);exports={e.name:e.address+0x400000 for e in p.DIRECTORY_ENTRY_EXPORT.symbols}
  for name,a,n,digest in [('Mother',0x4ef0b0,133,'82806b3122232be1482c310b3d4e43b4708f37fe0a96050bfa641f439acaf782'),('Father',0x4ef140,135,'08be199e2ed7d2cd629faf2d058250a026e570eb890d7248b186891d8792799e')]:
   self.assertEqual(exports[f'?Adopt{name}@AncestryInfo@@QAEXPAV1@@Z'.encode()],a);self.assertEqual(hashlib.sha256(r(a,n)).hexdigest(),digest)
  code={i.address:(i.mnemonic,i.op_str)for i in capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32).disasm(r(0x4ef0b0,0x117),0x4ef0b0)}
  for a,w in {0x4ef101:('mov','eax, dword ptr [esi + 4]'),0x4ef10a:('mov','dword ptr [esi], ecx'),0x4ef10e:('mov','eax, dword ptr [eax + 0x2c]'),0x4ef116:('jbe','0x4ef129'),0x4ef193:('mov','eax, dword ptr [esi]'),0x4ef19b:('mov','dword ptr [esi + 4], ecx'),0x4ef1a0:('mov','ecx, dword ptr [ecx + 0x2c]'),0x4ef1a8:('ja','0x4ef1bb')}.items():self.assertEqual(code[a],w)
