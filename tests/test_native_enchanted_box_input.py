import os,hashlib,struct,unittest
from pathlib import Path
import pefile,capstone
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original installation required')
class EnchantedBoxInputEvidence(unittest.TestCase):
 def test_full_host_input_and_inherited_calls(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Resource/Toyz/Enchanted Box.toy'))
  raw=p.get_data(0x1d40,249)
  self.assertEqual(hashlib.sha256(raw).hexdigest(),'18010de99ff1c7b2c47dedb45caafb3c5a9f9f9ea88dfae1312340c169911689')
  rows=list(capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32).disasm(raw,0x10001d40));self.assertEqual(rows[-1].address+rows[-1].size,0x10001e39);self.assertEqual(rows[-1].mnemonic,'ret')
  self.assertEqual(struct.unpack('<I',p.get_data(0x6574,4))[0],0x10001d40)
  self.assertEqual(p.get_string_at_rva(0x8798),b'.?AVArea@@')
  e=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));exports={s.ordinal:s.address+0x400000 for s in e.DIRECTORY_ENTRY_EXPORT.symbols}
  imports={s.address:exports[s.ordinal] for entry in p.DIRECTORY_ENTRY_IMPORT for s in entry.imports if s.ordinal in exports}
  self.assertEqual(imports[0x100063e4],0x4a7070);self.assertEqual(imports[0x10006390],0x4783f0)
  target=struct.unpack('<I',p.get_data(0x65a8+0x21c,4))[0];thunk=list(capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32).disasm(p.get_data(target-0x10000000,6),target))[0]
  self.assertEqual(thunk.mnemonic,'jmp');iat=int(thunk.op_str.split('[')[1].split(']')[0],16);self.assertEqual(imports[iat],0x420960)

  for address,length,digest,slot in [(4328464, 7, 'c8a4788bfca38d1628a6eb7f4fe5ed37089cee8eeb300fa5e6c5627a5beba34f', 40), (4327792, 43, 'a998e7ca9c7d2bb9f47e08173bce618432d258e8a1e31fad38abd1ec60d8804c', 552), (4327184, 36, 'cfa86692134dbd10232bffa8896ebb0c06f3c336f67dd77ce83ba9246476e411', 464), (4327232, 36, '503ca6d80b9e0a70131fce53ab3229ee2a3948b72ad17f58f5b08eddc1af5544', 468), (4327776, 7, 'ccc9b9e13959f102fbdb05334998bec6492b80c7b4d386a395350a6303c6ab3b', 540)]:
   self.assertEqual(hashlib.sha256(e.get_data(address-0x400000,length)).hexdigest(),digest)
   thunkAddress=struct.unpack('<I',p.get_data(0x65a8+slot,4))[0]
   thunk=list(capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32).disasm(p.get_data(thunkAddress-0x10000000,6),thunkAddress))[0]
   self.assertEqual(thunk.mnemonic,'jmp');self.assertEqual(imports[int(thunk.op_str.split('[')[1].split(']')[0],16)],address)
