import hashlib,os,unittest
from pathlib import Path
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original game required')
class IntroDialogSource(unittest.TestCase):
 def setUp(self):
  import pefile
  path=Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'
  self.assertEqual(hashlib.sha256(path.read_bytes()).hexdigest(),'908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab')
  self.pe=pefile.PE(str(path))
 def data(self,a,n):return self.pe.get_data(a-0x400000,n)
 def test_complete_dialog_close_bitmap_loader_metadata_and_drawing(self):
  for start,end,digest in [(0x419240,0x419972,'8da19cd79c14f5262a8e904f0d2cb7c66810da403972e0c6ca362e78946f91b1'),(0x401ef0,0x401f9c,'f01c0357137b0dac35581f9d810475abfcf55e35f4df05f0772fb30d61c721cb'),(0x419d20,0x419f2c,'c8734897b7c2c8abf1919c67e8cce8104d86f0e4f4fbd48df7a292f5dd20dfa6'),(0x43ce10,0x43ce8b,'f47c6f0516adef62066c88dd0a5abbf21e5f6c11cfa59eff472a19323802f8a3'),(0x4600d0,0x46010f,'cd1c1eab200d488a4c62692c233b9c56851540a3107edd017a07082f0b071fc0'),(0x41a390,0x41a6ab,'56ccf9e267b59ae35550e9c3aad253261ac6bf4f142340e363288d092a706fd6')]:self.assertEqual(hashlib.sha256(self.data(start,end-start)).hexdigest(),digest)
 def test_original_globals_product_paths_and_platform_imports(self):
  rva=0x659778-0x400000
  section=next(s for s in self.pe.sections if s.VirtualAddress<=rva<s.VirtualAddress+s.Misc_VirtualSize)
  self.assertGreaterEqual(rva,section.VirtualAddress+section.SizeOfRawData)
  self.assertLessEqual(rva+48,section.VirtualAddress+section.Misc_VirtualSize)
  for address,text in [(0x63bb20,b'\\Adoption Kit\\Dogz\\Product.ID'),(0x63bafc,b'\\Adoption Kit\\Catz\\Product.ID'),(0x63bb1c,b'@\n'),(0x63ac44,b'Dogz'),(0x63ac3c,b'Catz'),(0x63b9d0,b'rt'),(0x63a7a0,b'%d')]:self.assertEqual(self.data(address,len(text)+1),text+b'\0')
  imports={s.address:s.name for d in self.pe.DIRECTORY_ENTRY_IMPORT for s in d.imports}
  for address,name in [(0x5a75b4,b'DialogBoxParamA'),(0x5a75cc,b'EndDialog'),(0x5a75c0,b'ScreenToClient'),(0x5a752c,b'BeginPaint'),(0x5a7530,b'EndPaint'),(0x5a7068,b'SelectObject'),(0x5a70b0,b'BitBlt'),(0x5a7074,b'StretchBlt')]:self.assertEqual(imports[address],name)
