"""Read-only evidence for Sprite_Adpt Pick A Pet 4dddc0 and its sound slot."""
import hashlib,os,struct,unittest
from pathlib import Path
import pefile,capstone
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR')
class AdoptionPetMenuEvidence(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  cls.exe=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'),fast_load=True)
  cls.exe.parse_data_directories([pefile.DIRECTORY_ENTRY['IMAGE_DIRECTORY_ENTRY_IMPORT']])
 def read(self,va,n):return self.exe.get_data(va-0x400000,n)
 def test_complete_body_imports_and_menu_record(self):
  body=self.read(0x4dddc0,0x21d);self.assertEqual(hashlib.sha256(body).hexdigest(),'c44e8b712ad85bfd7b4cf43cdae438e104285982c5a3acf48eeed9890ad311cc')
  imports={i.address:i.name.decode() for d in self.exe.DIRECTORY_ENTRY_IMPORT for i in d.imports if i.name}
  ins=list(capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32).disasm(body,0x4dddc0))
  indirect=[imports[int(i.op_str.split('[')[1].rstrip(']'),16)] for i in ins if i.mnemonic=='call' and i.op_str.startswith('dword ptr [0x')]
  self.assertEqual(indirect,['DestroyMenu','CreatePopupMenu','InsertMenuItemA','ClientToScreen'])
  self.assertEqual(imports[0x5a71ec],'ResetEvent')  # called through ESI for both watchers
  direct=[i.op_str for i in ins if i.mnemonic=='call' and i.op_str.startswith('0x')]
  self.assertEqual(direct,['0x4783f0','0x4783f0','0x4783f0','0x47b0a0','0x4d70a0','0x4783f0','0x4783f0','0x4783f0','0x4783f0','0x406280'])
  text=[f'{i.mnemonic} {i.op_str}' for i in ins]
  for needle in ['cmp esi, 2','sete cl','inc ecx','mov dword ptr [esp + 0x24], 0x2c','mov dword ptr [esp + 0x28], 0x1b','lea edx, [ebp + 0xbb8]','mov ecx, dword ptr [eax + 0x3d18]','mov ecx, dword ptr [eax + 0x3c68]','mov edx, dword ptr [eax + 0x3c64]','mov dword ptr [esp + 0x50], 9','mov byte ptr [eax + 0x50c], 1','mov ecx, 0x6587e0','ret 4']:
   self.assertIn(needle,text)
 def test_input_reaches_menu_and_shared_sound_body(self):
  self.assertEqual(struct.unpack('<I',self.read(0x5b9e98+0x2a4,4))[0],0x4a8c90)
  self.assertEqual(self.read(0x4dda25,5),b'\xe8'+struct.pack('<i',0x4dddc0-0x4dda2a))
 def test_menu_command_reaches_insertion_only_in_adoption_center(self):
  self.assertEqual(self.read(0x4ce4f0,6),bytes.fromhex('81feb80b0000'))
  self.assertEqual(self.read(0x4ce4fc,6),bytes.fromhex('81fe9f0f0000'))
  self.assertEqual(self.read(0x4ce508,5),bytes.fromhex('6810ac6300'))
  self.assertEqual(self.read(0x63ac10,16),b'Adoption Center\0')
  self.assertEqual(self.read(0x4ce527,5),b'\xe8'+struct.pack('<i',0x4ddfe0-0x4ce52c))
if __name__=='__main__':unittest.main()
