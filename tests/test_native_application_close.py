import hashlib,os,unittest
from pathlib import Path
import pefile
from capstone import Cs,CS_ARCH_X86,CS_MODE_32
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class ApplicationCloseEvidence(unittest.TestCase):
 def test_complete_close_body_and_original_platform_imports(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  body=p.get_data(0x5240,0xf8)
  self.assertEqual(hashlib.sha256(body).hexdigest(),'b74191919360767b3b7ec4995c1bb562cacaa393c75289686b49088bab022f5e')
  imports={i.address:i.name for d in p.DIRECTORY_ENTRY_IMPORT for i in d.imports}
  for address,name in [(0x5a7520,b'MessageBoxA'),(0x5a75e4,b'ShowWindow'),(0x5a7598,b'UpdateWindow'),(0x5a761c,b'PostQuitMessage'),(0x5a7574,b'DestroyWindow')]:self.assertEqual(imports[address],name)
  code={i.address:(i.mnemonic,i.op_str) for i in Cs(CS_ARCH_X86,CS_MODE_32).disasm(body,0x405240)}
  for address,pair in [(0x405267,('push','0x20b7')),(0x405280,('push','0x24')),(0x405282,('push','0x658824')),(0x40529a,('cmp','eax, 6')),(0x4052bd,('shr','ecx, 5')),(0x4052e6,('jne','0x405318')),(0x4052fa,('mov','byte ptr [edi + 0x11], 1')),(0x405328,('dec','ecx'))]:self.assertEqual(code[address],pair)

 def test_original_input_gate_requires_zero_modal_counter(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  code=list(Cs(CS_ARCH_X86,CS_MODE_32).disasm(p.get_data(0x3cea,20),0x403cea))
  self.assertEqual([(i.mnemonic,i.op_str) for i in code[:3]],[('mov','ecx, dword ptr [eax + 0x550]'),('test','ecx, ecx'),('jne','0x403e5b')])

 def test_complete_cleanup_body_and_imported_stop_operations(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  self.assertEqual(hashlib.sha256(p.get_data(0x2b60,0x308)).hexdigest(),'ad43bf7857e7518fd87cbe09eb4e28bee2b0486b8a1184f7c0158a503c2ce4a2')
  imports={i.address:i.name for d in p.DIRECTORY_ENTRY_IMPORT for i in d.imports}
  for address,name in [(0x5a756c,b'IsWindow'),(0x5a7570,b'KillTimer'),(0x5a71ec,b'ResetEvent'),(0x5a71f0,b'SetEvent'),(0x5a71f4,b'GetTickCount'),(0x5a7580,b'UnregisterClassA')]:self.assertEqual(imports[address],name)
  self.assertEqual(p.get_data(0x5ce0,1),b'\xc3')

 def test_legacy_surface_global_is_loader_zero_pointer(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  section=next(s for s in p.sections if s.VirtualAddress<=0x262260<s.VirtualAddress+s.Misc_VirtualSize)
  self.assertEqual(section.Name.rstrip(b'\0'),b'.data')
  self.assertEqual((section.VirtualAddress,section.SizeOfRawData,section.Misc_VirtualSize),(0x238000,0x21000,0x3416c))
  self.assertGreaterEqual(0x262260,section.VirtualAddress+section.SizeOfRawData)
  self.assertLessEqual(0x262264,section.VirtualAddress+section.Misc_VirtualSize)

 def test_graphics_and_cursor_destruction_source(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  from struct import unpack
  self.assertEqual(unpack('<I',p.get_data(0x1aa2c4,4))[0],0x45e9c0)
  for address,size in [(0x45e9c0,0x36),(0x4f1f90,0x4f)]:
   body=p.get_data(address-0x400000,size)
   expected={0x45e9c0:'8e982c1edf32498161dd07873407f982dcc7209e954645168e8b5feca2674eb6',0x4f1f90:'170e3719314f7d39ba6bcb688b7e395b39235db6e36eb3be69b3dbeb739cd5c1'}[address]
   self.assertEqual(hashlib.sha256(body).hexdigest(),expected)


 def test_renderer_destructor_complete_body_and_exception_map(self):
  import struct
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  self.assertEqual(hashlib.sha256(p.get_data(0x8dc30,0x102)).hexdigest(),'14a58bdcd7a3725a00f7671c7f380f2d764a9b46a99eeaea70f5be22241ee04e')
  self.assertEqual(struct.unpack('<III',p.get_data(0x1daf78,12)),(0x19930520,6,0x5daf98))
  self.assertEqual(list(struct.iter_unpack('<iI',p.get_data(0x1daf98,48))),[(-1,0x597440),(0,0x59744b),(1,0x597456),(1,0x597461),(0,0x597469),(-1,0x597471)])

 def test_pet_input_history_reads_exact_shell_bytes(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  for address,offset in [(0x4d290d,0x2db),(0x4d2931,0x2d1)]:
   instruction=next(Cs(CS_ARCH_X86,CS_MODE_32).disasm(p.get_data(address-0x400000,6),address))
   self.assertEqual((instruction.mnemonic,instruction.op_str),('mov',f'cl, byte ptr [eax + {hex(offset)}]'))
