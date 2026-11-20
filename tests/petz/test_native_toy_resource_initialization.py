import os,unittest,struct
from pathlib import Path
from hashlib import sha256
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'requires original executable')
class ToyResourceInitializationEvidence(unittest.TestCase):
 def test_full_body_and_family_toy_virtual_imports(self):
  root=Path(os.environ['PETZ_GAME_DIR']);exe=pefile.PE(str(root/'Petz 5.exe'));exports={x.ordinal:x.address+0x400000 for x in exe.DIRECTORY_ENTRY_EXPORT.symbols}
  self.assertEqual(sha256(exe.get_data(0xeb900,462)).hexdigest(),'6a781b37175416625160b1678f988414b8e868c33559474faf7753b0936e8b1a')
  for name,table in [('Wool Scratching Post',0x249c),('Blue Dog Brush',0x249c)]:
   pe=pefile.PE(str(root/'Resource/Toyz'/f'{name}.toy'));imports={x.address:x.ordinal for d in pe.DIRECTORY_ENTRY_IMPORT for x in d.imports};address=struct.unpack('<I',pe.get_data(table+0x2e0,4))[0];code=pe.get_data(address-0x10000000,6);self.assertEqual(code[:2],b'\xff\x25');self.assertEqual(exports[imports[struct.unpack('<I',code[2:])[0]]],0x4eb900)

 def test_pillow_overrides_and_banner_virtuals(self):
  root=Path(os.environ['PETZ_GAME_DIR']);exe=pefile.PE(str(root/'Petz 5.exe'));exports={x.ordinal:x.address+0x400000 for x in exe.DIRECTORY_ENTRY_EXPORT.symbols}
  for name,member,prefix in [('White Pillow',0x24b8,'Pill_W1'),('Blue Pillow',0x24b8,'Pill_B1'),('Wool Scratching Post',0x2458,None),('Blue Dog Brush',0x2458,None),('Yellow Picture Frame',0x2458,None)]:
   pe=pefile.PE(str(root/'Resource/Toyz'/f'{name}.toy'));imports={x.address:x.ordinal for d in pe.DIRECTORY_ENTRY_IMPORT for x in d.imports}
   for slot,target in [(4,0x420910),(8,0x4b3af0)]:
    address=struct.unpack('<I',pe.get_data(member+slot,4))[0];code=pe.get_data(address-0x10000000,6);self.assertEqual(exports[imports[struct.unpack('<I',code[2:])[0]]],target)
   if prefix:
    self.assertEqual(sha256(pe.get_data(0x1110,406)).hexdigest(),'07b5fa349db905c7d3f1c85be65ad8a879b2775fccde154c84ce83bc30b80fb0');self.assertEqual(pe.get_data(0x40c0,80).split(b'\0')[0],f'\\Art\\Sprites\\Toyz\\{prefix}\\BEvent_{prefix}.txt'.encode())
