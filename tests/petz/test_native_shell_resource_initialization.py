import hashlib,os,unittest
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR')
class ShellResourceInitializationEvidence(unittest.TestCase):
 def test_full_coordinator_vector_helpers_and_original_names(self):
  pe=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  for address,size,digest in [(0x479b90,830,'cb8c3f1c63c0bc179d973a1115166cfcededaef3b40acc44aeac2f641f76b48c'),(0x4efa00,86,'9ff2b825a8bbdc93eccca15c4832166a680fe9e3730a312a362feacb1429a75c'),(0x42e0b0,55,'c12e675e11a3c53f5188939762f1554dfbf615dddfc100a96a14364ef868b2d0'),(0x481f90,17,'4210be50542a465e077636554709b37a123ee63ab35e682091aa0b4270354d4c'),(0x48ad00,30,'091ed9c8065fd0edceed3f65b440a4b468dfbc90429259642f4c276ffe9f07f2'),(0x49f220,40,'e05fe99679e52adbed26a486997a389c82cff1ee10e45e5147f66cd78bd8cf72'),(0x463ff0,132,'7531abfbe328f58773fc49c1b808ca8ba3fac829c8f28e4a0b5f728bf50563d8')]:
   self.assertEqual(hashlib.sha256(pe.get_data(address-0x400000,size)).hexdigest(),digest,hex(address))
  self.assertEqual(pe.get_data(0x47963e-0x400000,5),bytes.fromhex('e84d050000'))  #4795c0 caller after config; not shell constructor
  for address,name in [(0x641840,r'\Resource\Petz 5 Rez.dll'),(0x63ba14,r'\Resource\Dogz 5 Rez.dll'),(0x63ba30,r'\Resource\Catz 5 Rez.dll'),(0x641824,r'\Resource\Petz 5 Snd.dll'),(0x641808,r'\Resource\Dogz 5 Snd.dll'),(0x6417ec,r'\Resource\Catz 5 Snd.dll'),(0x6417e0,'logo'),(0x6417e8,'bmp'),(0x63b240,'%ld')]:
   self.assertEqual(pe.get_data(address-0x400000,len(name)+1),name.encode()+b'\0')
