import unittest,os,hashlib
from pathlib import Path
import pefile,capstone
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'requires original EXE')
class NativeLiveSaveEvidence(unittest.TestCase):
 def test_filename_coordinator_body_format_and_counter_import(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  self.assertEqual(hashlib.sha256(p.get_data(0xd9d20,472)).hexdigest(),'f07279f6e319c0ead954ad5e419f69fa6d3a7cdbc65f4a1486d983a8e009b94d')
  self.assertEqual(p.get_data(0x24a188,23),b'\\Adopted Petz\\%s.pet\0\0\0')
  self.assertEqual(p.get_data(0x2587d0,1),b'\0')
  imports={i.address:i.name for e in p.DIRECTORY_ENTRY_IMPORT for i in e.imports};self.assertEqual(imports[0x5a7150],b'QueryPerformanceCounter');self.assertEqual(imports[0x5a7324],b'sprintf')
 def test_materialized_modifier_descriptor_writer(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  for a,n,d in [(0x42a000,196,'7ec80bbe67099fbc9c001fda57da8829876f0d2d7568b17699dacb471628e325'),(0x42de60,134,'7ec494800c2b79b22d4da5eaaaf215d2cce5238a71af665952ee6297cd90f2d6')]:self.assertEqual(hashlib.sha256(p.get_data(a-0x400000,n)).hexdigest(),d)
  self.assertEqual(p.get_data(0x6d940,3),bytes.fromhex('8b01c3'))
  self.assertEqual(hashlib.sha256(p.get_data(0x6d910,35)).hexdigest(),'9fc848752fc68343f4f89270c9ed93c1147073014b61441e646819bd540f0654')
 def test_door_host_admission_moves_instead_of_adding(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  for address in [0x5bad18+0x10,0x5ba5c8+0x10,0x5b5510+0x14]:self.assertEqual(p.get_data(address-0x400000,4),bytes.fromhex('70264b00'))
  self.assertEqual(p.get_data(0xb2670,3),bytes.fromhex('32c0c3'))
  self.assertEqual(p.get_data(0x2ee73,3),bytes.fromhex('396e28')) # Mixer compares retained address, no dereference.
  self.assertEqual(p.get_data(0x1bace4+0x14,4),bytes.fromhex('e0794e00'))
  self.assertEqual(hashlib.sha256(p.get_data(0xe79e0,33)).hexdigest(),'00ec726ec6ce1cea409da221583050aaefc899348bf562cc1e0e7d6b9df01cc0')
  self.assertEqual(hashlib.sha256(p.get_data(0xc1c60,23)).hexdigest(),'5a71509cd4ca79f9dfe5adc04f68bf227d612a85a636c47d3ca4f32564215a3f')
 def test_synchronization_appearance_bitmap_and_file_framing_bodies(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));c=capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32)
  for a,n,digest in [(0x459040,246,'db5401342712bf5de0408d52e032555223b2bc0664e80f9e621a290f6ea3d678'),(0x57f840,316,'f44d4d844095232c00329c5ea486cdff04436b6708baebab0737a8c160a2fa15'),(0x4577a0,194,'6c01cc372c5da3cb6d65d07f061820509fd1b06854d486fb4e4d72b5518fe0ae'),(0x45f830,155,'0a7cae7a9098191a3146f86fc744edfaf96c15079f6647e94d9125c95ec029d6'),(0x4d8aa0,1035,'79e9f66d1fd37fa6afc000057681569de8d88944965cfee19d8e12862c41c516')]:
   self.assertEqual(hashlib.sha256(p.get_data(a-0x400000,n)).hexdigest(),digest)
  text=[(i.mnemonic,i.op_str) for i in c.disasm(p.get_data(0x17f840,316),0x57f840)]
  self.assertIn(('test','ah, 2'),text)
  self.assertEqual(p.get_data(0x1b9d4c,15),b'PFMAGICPETZIII\0')
  imports={i.address:i.name for e in p.DIRECTORY_ENTRY_IMPORT for i in e.imports}
  self.assertEqual(imports[0x5a7260],b'?setmode@filebuf@@QAEHH@Z');self.assertEqual(imports[0x5a7264],b'?flush@ostream@@QAEAAV1@XZ')


 def test_writable_family_library_and_menu_command_gates(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));family=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Resource/Area/Family Room.env'))
  self.assertEqual(family.get_data(0x73e0+0xa8,4),bytes.fromhex('e6540010'))
  self.assertEqual(family.get_data(0x54e6,6),bytes.fromhex('ff25a4640010'))
  self.assertEqual(next(i.ordinal for e in family.DIRECTORY_ENTRY_IMPORT for i in e.imports if i.address==0x100064a4),7066)
  self.assertEqual(next(i.address for i in p.DIRECTORY_ENTRY_EXPORT.symbols if i.ordinal==7066),0xafe80)
  self.assertEqual(p.get_data(0xafe80,7),bytes.fromhex('8b81ec0a0000c3'))
  self.assertEqual(p.get_data(0xe34f0,5),bytes.fromhex('685ca86600'))
  self.assertEqual(p.get_data(0x1ba5c8+0x1ac,4),bytes.fromhex('c0264e00'))
  c=capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32)
  text=[(i.mnemonic,i.op_str) for i in c.disasm(p.get_data(0x15900,117),0x415900)]
  self.assertIn(('call','0x4db3b0'),text);self.assertEqual(text[-1],('ret',''));self.assertIn(('jne','0x415975'),text)
