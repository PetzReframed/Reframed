import os,unittest,hashlib,struct,re
from pathlib import Path
import pefile
from capstone import Cs,CS_ARCH_X86,CS_MODE_32
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'requires original game')
class AdoptionPetInsertionEvidence(unittest.TestCase):
 def test_complete_body_calls_and_original_failure_strings(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));body=p.get_data(0xddfe0,0x2c2)
  self.assertEqual(hashlib.sha256(body).hexdigest(),'f0b9bbfaeb4de5842e3bb174d55ac236f445ef0287b9dda747ece9f5fd350139')
  code={i.address:(i.mnemonic,i.op_str) for i in Cs(CS_ARCH_X86,CS_MODE_32).disasm(body,0x4ddfe0)}
  for address,pair in [(0x4ddfe0,('sub','esp, 0x530')),(0x4ddffe,('call','dword ptr [eax + 0x4c]')),(0x4de099,('rep movsd','dword ptr es:[edi], dword ptr [esi]')),(0x4de09b,('call','0x4ac930')),(0x4de0aa,('mov','word ptr [esp + 0xc], ax')),(0x4de0af,('call','0x46cfa0')),(0x4de0e9,('push','0x6477a0')),(0x4de0ee,('push','0x63bf48')),(0x4de100,('call','0x463600')),(0x4de109,('call','0x59430c')),(0x4de191,('call','dword ptr [edx + 0x468]')),(0x4de1af,('or','ch, 2')),(0x4de1c3,('push','2')),(0x4de1cb,('push','1')),(0x4de1d0,('push','0x265')),(0x4de1da,('call','dword ptr [eax + 0x8c8]')),(0x4de283,('call','0x401430'))]:self.assertEqual(code[address],pair)
  for address,pair in [(0x4de076,('push','0xbb8')),(0x4de0a3,('lea','ecx, [esp + 0x32c]')),(0x4de0e0,('mov','ecx, dword ptr [esp + 0x314]')),(0x4de0e7,('push','0')),(0x4de0f3,('push','0')),(0x4de0f5,('lea','edx, [esp + 0x21e]')),(0x4de0fc,('push','ecx')),(0x4de0fd,('push','edx')),(0x4de0fe,('push','0')),(0x4de108,('push','eax')),(0x4de188,('sete','al')),(0x4de18b,('push','eax')),(0x4de18c,('lea','eax, [esp + 0x10]')),(0x4de190,('push','eax')),(0x4de038,('mov','esi, dword ptr [0x5a71ec]')),(0x4de03e,('mov','dword ptr [eax + 0x36c], edx'))]:self.assertEqual(code[address],pair)
  imports={s.address:s.name for d in p.DIRECTORY_ENTRY_IMPORT for s in d.imports}
  self.assertEqual(imports[0x5a71ec],b'ResetEvent');self.assertEqual(imports[0x5a71f0],b'SetEvent')
  for address,text in [(0x64a514,b'%s%s or %sX%s'),(0x6492a4,b'.dog'),(0x64929c,b'.cat')]:self.assertEqual(p.get_string_at_rva(address-0x400000),text)
  self.assertEqual(struct.unpack('<I',p.get_data(0x1b9e98+0x4c,4))[0],0x4a7d00)
  self.assertEqual(p.get_data(0xd1ab7,7),bytes.fromhex('8a842498010000'))
  self.assertEqual(p.get_data(0xd1ac5,6),bytes.fromhex('88860e490000'))
 def test_all32_breed_468_forwards_argument_low_byte_to_real_initializer_and_8c8_target(self):
  from tests.petz.test_native_breed_startup_values import NativeBreedStartupValuesTests
  NativeBreedStartupValuesTests.setUpClass();audit=NativeBreedStartupValuesTests();total=0
  for row,p,_ in audit.modules():
   total+=1;imports={s.address:s.ordinal for d in p.DIRECTORY_ENTRY_IMPORT for s in d.imports};pointer=struct.unpack('<I',p.get_data(row['vtableRva']+0x468,4))[0]
   depth=0;registers={};stack={};found=False
   for i in audit.dis.disasm(p.get_data(pointer-0x10000000,256),pointer):
    if i.mnemonic=='push':
     depth+=4;stack[-depth]=registers.get(i.op_str,('literal',i.op_str))
    elif i.mnemonic=='sub' and i.op_str.startswith('esp, '):depth+=int(i.op_str.split(', ')[1],0)
    elif i.mnemonic=='mov':
     parts=i.op_str.split(', ',1)
     if len(parts)==2 and parts[0] in ['eax','ebx','ecx','edx','esi','edi','ebp']:
      reg,source=parts;match=re.fullmatch(r'dword ptr \[esp \+ (0x[0-9a-f]+|[0-9]+)\]',source)
      if match:
       offset=int(match.group(1),0)-depth;registers[reg]=stack.get(offset,('argument',offset))
      else:registers[reg]=registers.get(source,('other',source))
    elif i.mnemonic=='call':
     match=re.fullmatch(r'dword ptr \[(0x[0-9a-f]+)\]',i.op_str)
     self.assertIsNotNone(match,row['name']);target=audit.exports[imports[int(match.group(1),16)]][1]
     self.assertEqual(target,0x4d1a50,row['name']);self.assertEqual(stack[-depth],('argument',4),row['name']);self.assertEqual(stack[-depth+20],('argument',8),row['name']);found=True;break
   self.assertTrue(found,row['name'])
   pointer=struct.unpack('<I',p.get_data(row['vtableRva']+0x8c8,4))[0];code=p.get_data(pointer-0x10000000,6);self.assertEqual(code[:2],b'\xff\x25');self.assertEqual(audit.exports[imports[struct.unpack('<I',code[2:])[0]]][1],0x57d5a0)
  self.assertEqual(total,32)
 def test_environment_adoption4c_forwards_original_import(self):
  root=Path(os.environ['PETZ_GAME_DIR']);exe=pefile.PE(str(root/'Petz 5.exe'));exports={s.ordinal:s.address+0x400000 for s in exe.DIRECTORY_ENTRY_EXPORT.symbols};p=pefile.PE(str(root/'Resource/Area/Adoption Center.env'));imports={s.address:s.ordinal for d in p.DIRECTORY_ENTRY_IMPORT for s in d.imports}
  pointer=struct.unpack('<I',p.get_data(0x5e34+0x4c,4))[0];code=p.get_data(pointer-0x10000000,6);self.assertEqual(code[:2],b'\xff\x25');self.assertEqual(exports[imports[struct.unpack('<I',code[2:])[0]]],0x4a7d00)
