import hashlib,os,unittest
from tests.petz import test_native_breed_startup_values as evidence
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR')
class SavedDeserializationEvidence(unittest.TestCase):
 def test_legacy_catalog_conversion_ancestry_and_optional_thumbnail_branch(self):
  import capstone,struct
  evidence.NativeBreedStartupValuesTests.setUpClass();exe=evidence.NativeBreedStartupValuesTests.exe
  ins={i.address:(i.mnemonic,i.op_str) for i in capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32).disasm(exe.get_data(0xd8150,0x82f),0x4d8150)}
  expected={
   0x4d8368:('call','0x4c28f0'),0x4d8385:('call','0x4bb790'),
   0x4d839c:('mov','byte ptr [ecx], 1'),0x4d83a4:('lea','edi, [edx + 0x202]'),
   0x4d83cd:('mov','ecx, dword ptr [edx + 0x308]'),0x4d83d9:('mov','eax, dword ptr [edx + 0x30c]'),
   0x4d83eb:('and','eax, 0xc00'),0x4d83f0:('mov','dword ptr [ebp + 0x314], eax'),
   0x4d83f6:('mov','ecx, dword ptr [edx + 0x314]'),0x4d8419:('call','0x4daa10'),
   0x4d842b:('push','0x34'),0x4d843b:('mov','dword ptr [esp + 0x2dc], 4'),
   0x4d8451:('mov','cl, byte ptr [edx + 0x5bbb0]'),0x4d845a:('call','0x4eedc0'),
   0x4d8465:('lea','edx, [ebp + 0x320]'),0x4d846e:('mov','dword ptr [esp + 0x2dc], 0xffffffff'),
   0x4d8495:('call','0x4ef1d0'),0x4d84a3:('call','0x4ef240'),
   0x4d84a8:('call','0x4783f0'),0x4d84ad:('add','eax, 0x240'),0x4d84b5:('call','0x4ef2b0'),
   0x4d84c1:('mov','dword ptr [ecx + 0x5bbb4], esi'),0x4d84d7:('call','dword ptr [0x5a740c]'),
   0x4d8536:('mov','eax, dword ptr [edi + 0x5bc84]'),0x4d853e:('jne','0x4d854f'),
   0x4d8544:('push','0xf'),0x4d879e:('call','0x45f720'),
   0x4d87cd:('mov','dword ptr [edi + 0x1404], 0'),0x4d87dd:('cmp','eax, 0x4d3'),0x4d87e4:('mov','bl, 1'),
  }
  for address,instruction in expected.items():self.assertEqual(ins[address],instruction,hex(address))
  self.assertEqual(struct.unpack('<7I',exe.get_data(0x1df3d0,28)),(0x19930520,16,0x5df3f0,0,0,0,0))
  self.assertEqual(struct.unpack('<2i',exe.get_data(0x1df3f0+4*8,8)),(-1,0x59b334))
  cleanup=[(i.mnemonic,i.op_str) for i in capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32).disasm(exe.get_data(0x19b334,14),0x59b334)]
  self.assertEqual(cleanup,[('mov','eax, dword ptr [ebp - 0x2d0]'),('push','eax'),('call','0x463fe0'),('pop','ecx'),('ret','')])
 def test_complete_outer_loader_and_elapsed_history_bodies(self):
  evidence.NativeBreedStartupValuesTests.setUpClass();exe=evidence.NativeBreedStartupValuesTests.exe
  self.assertEqual(hashlib.sha256(exe.get_data(0xd8150,0x82f)).hexdigest(),'3e05538c8b99960685c941b2ecd32b58a406342f35a2c8f3c8a1e3755ca17128')
  self.assertEqual(hashlib.sha256(exe.get_data(0xee8e0,0x43)).hexdigest(),'f2d94916e1bc63f76ad576102022fa6f93cb6e3c9d90aea71532d45b7fa0cf19')
  import struct
  self.assertEqual(struct.unpack('<d',exe.get_data(0x1b9db0,8))[0],1/86400)
 def test_enclosing_file_loader_and_original_open_protection(self):
  evidence.NativeBreedStartupValuesTests.setUpClass();exe=evidence.NativeBreedStartupValuesTests.exe
  self.assertEqual(hashlib.sha256(exe.get_data(0xd8eb0,0x2d8)).hexdigest(),'02ec5f16bd3ffc0fd4773704154e64daef95aee30adcb9a259b278b37b19cbcf')
  import pefile,struct
  crt=pefile.PE(r'C:\Windows\SysWOW64\msvcirt.dll')
  symbol=next(x for x in crt.DIRECTORY_ENTRY_EXPORT.symbols if x.name==b'?openprot@filebuf@@2HB')
  self.assertEqual(struct.unpack('<i',crt.get_data(symbol.address,4))[0],420)

 def test_version2_uses_current_native_writer_after_old_layout_reads(self):
  import capstone,struct
  evidence.NativeBreedStartupValuesTests.setUpClass();exe=evidence.NativeBreedStartupValuesTests.exe
  md=capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32)
  ins={i.address:(i.mnemonic,i.op_str) for start,size in [(0x4d8150,0x82f),(0x4db7d0,2723),(0x4c7320,287)] for i in md.disasm(exe.get_data(start-0x400000,size),start)}
  expected={
   0x4d857e:('cmp','eax, 0xacb0002'),0x4d8586:('jne','0x4d868a'),
   0x4d858c:('call','dword ptr [edx + 8]'),0x4d8612:('call','dword ptr [edx + 4]'),
   0x4d868a:('call','dword ptr [edx + 8]'),0x4d8710:('call','dword ptr [edx + 4]'),
   0x4db94c:('cmp','dword ptr [0x66aa28], 0xacb0002'),0x4db966:('mov','dword ptr [esi], 1'),
   0x4db96e:('mov','dword ptr [ebp + 0x5bb8c], 0'),0x4db983:('push','4'),
   0x4dbe86:('cmp','dword ptr [0x66aa28], 0xacb0003'),0x4dbeba:('mov','ecx, 0xa'),
   0x4dbec7:('rep stosd','dword ptr es:[edi], eax'),0x4dbec9:('mov','ecx, 6'),
   0x4c7363:('cmp','eax, 0xacb0003'),0x4c736a:('push','0xd04'),0x4c7371:('push','0xdc8'),
  }
  for address,instruction in expected.items():self.assertEqual(ins[address],instruction,hex(address))
  self.assertEqual(struct.unpack('<I',exe.get_data(0x1b9d90+4,4))[0],0x4db450)
  self.assertEqual(hashlib.sha256(exe.get_data(0xdb450,885)).hexdigest(),'50b947645ec75f33168ae94d0d863d82c8e2c782d8e7b0d1e99d58718247e1ef')

 def test_missing_breed_quarantine_buffers_ssv_gates_and_warning_order(self):
  import capstone
  evidence.NativeBreedStartupValuesTests.setUpClass();exe=evidence.NativeBreedStartupValuesTests.exe
  ins={i.address:(i.mnemonic,i.op_str) for i in capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32).disasm(exe.get_data(0xd8eb0,728),0x4d8eb0)}
  expected={
   0x4d8ec5:('sub','esp, 0x390'),0x4d8f19:('call','0x478400'),
   0x4d8f89:('call','dword ptr [0x5a72bc]'),0x4d8f8f:('lea','edx, [esp + 0x29c]'),
   0x4d8f98:('call','0x479330'),0x4d8fa5:('push','0x63be74'),0x4d8faa:('call','0x479330'),
   0x4d8fb2:('lea','ecx, [esp + 0x94]'),0x4d8fbc:('call','dword ptr [0x5a7198]'),
   0x4d8fc2:('lea','edx, [esp + 0x198]'),0x4d8fcb:('call','0x490480'),
   0x4d9036:('call','0x441770'),0x4d904a:('call','dword ptr [0x5a71c8]'),
   0x4d9060:('call','dword ptr [0x5a719c]'),0x4d9066:('call','0x478400'),
   0x4d907a:('call','0x478410'),0x4d907f:('add','eax, 0x173'),
   0x4d9085:('push','0x15b2'),0x4d908a:('push','0x1588'),0x4d908f:('push','0x44'),
   0x4d9091:('call','0x401b40'),0x4d909b:('call','0x478400'),0x4d90c3:('call','0x401380'),
   0x4d90d6:('call','dword ptr [0x5a72d0]'),0x4d90e0:('call','dword ptr [0x5a72cc]'),
  }
  for address,instruction in expected.items():self.assertEqual(ins[address],instruction,hex(address))
  self.assertEqual(exe.get_data(0x23be74,32).split(bytes([0]))[0],b'\\Petz Missing Breedz')
  accessor=[(i.mnemonic,i.op_str) for i in capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32).disasm(exe.get_data(0x78400,6),0x478400)]
  self.assertEqual(accessor,[('mov','eax, dword ptr [0x668a84]'),('ret','')])
