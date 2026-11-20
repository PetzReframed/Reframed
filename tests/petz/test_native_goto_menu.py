import hashlib,os,struct,unittest
from pathlib import Path
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original game required')
class NativeGotoMenuSource(unittest.TestCase):
 def test_complete_bodies_and_dispatch(self):
  import pefile
  path=Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'
  self.assertEqual(hashlib.sha256(path.read_bytes()).hexdigest(),'908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab')
  pe=pefile.PE(str(path));data=lambda a,n:pe.get_data(a-0x400000,n)
  for start,end,digest in [
   (0x408c90,0x408dac,'3d67ba735ccfb268de32dfdbb96db718964b75ba641cfbfeda5d841ce0afeea2'),
   (0x408db0,0x4098eb,'b448fbced1a20d1c1d284b5f251ac2e73c722a899532e0cad1fe923994594f71'),
   (0x4911d0,0x491231,'c30bbb8225c4753c01d29fc4f145d64a2bb04fef61a216ded187cf57c6e91574'),
   (0x491240,0x4912a3,'475a6a750efcc277e063076c508f0fa5066d45fae5ece9182e891124c0baf7bd'),
   (0x409c20,0x409cef,'efd9b4ee311f8b1ab3dca57b46985e17046afc4b0e289dfcf550b4393c17058c'),
   (0x409cf0,0x409d65,'45feec95d0849564a480d09469011a7ecb4ad441dcd894c884bde7fff63ca282'),
   (0x409d70,0x409e07,'fe36836c0166834516c91b7583a9a76e9b06d49e98d913ec7dcdff188877894d'),
   (0x4ce6c0,0x4ce85d,'801763f1ca955cbad859207ac77fdc2448d98a7308821e2ed8a1b55495b2761b'),
   (0x4aed60,0x4aee3c,'be793efe570c2369b0e8dd11864c5fb2bff0d016680692da9489a78c4af64296'),
   (0x4b0900,0x4b09a7,'e858f613fbd3bcfb84724748c86e0609dadd4133869f05edc28c55a7cb6a8031'),
   (0x4afc40,0x4afc4d,'1c69af4bda2bf633609ed85204f6dbe2291f8ddff89a768cfc57620a9f003275'),
   (0x4cfdb0,0x4cfdb3,'e18aacce29affcdddaa5f641ac1ec12552e0fe9d066e6408941b1792818b8619')]:
   self.assertEqual(hashlib.sha256(data(start,end-start)).hexdigest(),digest,hex(start))
  for table,bitmap,predicate in [(0x5b590c,0x4aed60,0x4cfdb0),(0x5b7c54,0x4aed60,0x4cfdb0),(0x5b5a7c,0x4b0900,0x4afc40)]:
   for slot,body in [(0x38,bitmap),(0xc8,predicate)]:self.assertEqual(struct.unpack('<I',data(table+slot,4))[0],body)
  for address,string in [(0x646f44,b'Crib'),(0x647638,b'\\Art\\Sprites\\Area\\Icon_%s.bmp'),(0x647754,b'\\Art\\Sprites\\Area\\%s\\Icon_%s.bmp'),(0x63aebc,b'Family Room'),(0x63b2b0,b'Nursery'),(0x63b2a0,b'Home Scenes...'),(0x63b278,b'Travel Scenes...'),(0x63b254,b'Custom Scenes...')]:self.assertEqual(data(address,len(string)+1),string+b'\0')
  self.assertEqual(data(0x4098f0,1),b'\xc3')
 def test_original_menu122(self):
  path=Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'
  self.assertEqual(hashlib.sha256(path.read_bytes()[8341472:8341710]).hexdigest(),'a4cd6750623b025b04372eb968ec32a30526d5fae38af933ccc0a14529e5bb32')
 def test_editor_icon_header_unwind_and_imported_children(self):
  import pefile
  root=Path(os.environ['PETZ_GAME_DIR']);pe=pefile.PE(str(root/'Resource/Area/Editor.env'));exe=pefile.PE(str(root/'Petz 5.exe'))
  self.assertEqual(hashlib.sha256((root/'Resource/Area/Editor.env').read_bytes()).hexdigest(),'7b0584743d79996b72d035d32c6709caa25522cc533efd23267b2387a0c7c7ba')
  for start,end,digest in [(0x11fa0,0x122b8,'fab70e8ef92bdf4d77f9d7b66eee0b50de8e738d92e2c87a2a653ab19ec99c5e'),(0xd830,0xd903,'9667f91e51a849656f24b77bf46fc41199dcf8323831c296af0bf077df11ea8f'),(0x19980,0x1999d,'6445c16c6b2d9fb562259feba3f49209abe3aabd010c1f82aac143b42763fdca'),(0x22928,0x229e0,'7171f4c11f08bd5a266eaab002630489a79114344c0b8fe15c097f283bcb3d72'),(0x1be10,0x1be88,'c0bb78b2b8d5968fce3d04ea0ce16cbfd33aa027a3d7b201b19b00def1c28bd4')]:self.assertEqual(hashlib.sha256(pe.get_data(start,end-start)).hexdigest(),digest)
  for start,end,digest in [(0x491130,0x4911c9,'648c9381d5a413ef591f42230eb22936886923dcb6c03dd20d8632644b13e90f'),(0x4428d0,0x4429b4,'3c4cb2f5a1351e12e60472d317b71c9f719a40fda41551b4cd1e5a4199999f93'),(0x4bb4d0,0x4bb5df,'ac702c695d15d1ef60b4004ad148fbda8da0c3265a637dfaeacd5bc452ebe4dc')]:self.assertEqual(hashlib.sha256(exe.get_data(start-0x400000,end-start)).hexdigest(),digest)
  exports={entry.ordinal:entry.address+0x400000 for entry in exe.DIRECTORY_ENTRY_EXPORT.symbols}
  for name,rva,slots in [('Family Room',0x73e0,[(0x38,0x4b0900),(0xc8,0x4afc40)]),('Adoption Center',0x5cc0,[(0x38,0x4b0900),(0xc8,0x4afc40)]),('Editor',0x202dc,[(0xc8,0x4afc40)])]:
   source=pefile.PE(str(root/'Resource/Area'/(name+'.env')));imports={entry.address:entry for group in source.DIRECTORY_ENTRY_IMPORT for entry in group.imports}
   for slot,body in slots:
    target=struct.unpack('<I',source.get_data(rva+slot,4))[0];thunk=source.get_data(target-source.OPTIONAL_HEADER.ImageBase,6)
    self.assertEqual(thunk[:2],b'\xff\x25');self.assertEqual(exports[imports[struct.unpack('<I',thunk[2:])[0]].ordinal],body)
  self.assertEqual(struct.unpack('<I',pe.get_data(0x202dc+0x38,4))[0],0x10011fa0)

 def test_original_quota_and_overflow_icon_ownership_gaps(self):
  import pefile,capstone
  pe=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  data=lambda a,n:pe.get_data(a-0x400000,n)
  instructions={i.address:(i.mnemonic,i.op_str) for i in capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32).disasm(data(0x408db0,0xb3b),0x408db0)}
  # Fresh bitmap allocation precedes BOTH zero-quota skips, which lose +44.
  self.assertEqual(instructions[0x4093a3],('call','0x4ce6c0'))
  self.assertEqual(instructions[0x4093d5],('je','0x409444'))
  self.assertEqual(instructions[0x409414],('je','0x409444'))
  # Home/travel/custom read type+itemdata only, then overwrite bitmap owners.
  for mask,allocation,replacement in [(0x409488,0x4094fc,0x40951d),(0x409540,0x4095b4,0x4095d5),(0x40976b,0x4097e5,0x409806)]:
   self.assertEqual(instructions[mask],('mov','dword ptr [esp + 0x40], 0x22'))
   self.assertEqual(instructions[allocation],('call','0x4ce6c0'))
   self.assertEqual(instructions[replacement],('call','dword ptr [0x5a747c]'))
  self.assertFalse(any('0x5a70bc' in operands for _,operands in instructions.values()))
  # DownloadArea's fresh bitmap path and CreateDIBitmap import.
  self.assertEqual(data(0x4b0984,5),bytes.fromhex('e887f7faff'))
  self.assertEqual(data(0x4601a8,6),bytes.fromhex('ff1560705a00'))

 def test_original_clear_destroys_parent_before_custom_bitmap_enumeration(self):
  import pefile,capstone
  pe=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  instructions={i.address:(i.mnemonic,i.op_str) for i in capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32).disasm(pe.get_data(0x8c90,0x11c),0x408c90)}
  for address,expected in [(0x408c9d,('mov','eax, dword ptr [edi + 0x5c]')),(0x408ca0,('mov','ecx, dword ptr [edi + 0x64]')),(0x408caa,('mov','eax, dword ptr [edi + 0x70]')),(0x408d35,('call','dword ptr [0x5a70bc]')),(0x408d44,('call','dword ptr [0x5a70bc]')),(0x408d67,('call','dword ptr [0x5a757c]')),(0x408d79,('add','ecx, 4')),(0x408d85,('jne','0x408cf3'))]:
   self.assertEqual(instructions[address],expected)
  # Builder assigns custom submenu +64 into MENUITEMINFO.hSubMenu.
  self.assertEqual(pe.get_data(0x9004,9),bytes.fromhex('8b55640c0489542440'))
