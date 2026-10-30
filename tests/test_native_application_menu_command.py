import os, unittest
from pathlib import Path
from hashlib import sha256
import pefile
from capstone import Cs,CS_ARCH_X86,CS_MODE_32
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'original EXE required')
class ApplicationMenuCommandEvidence(unittest.TestCase):
 def test_command_body_exit_branch_and_import(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  self.assertEqual(sha256(p.get_data(0x46b0,0x73e)).hexdigest(),'1cd9ea695ce04c0b975130ba1235f4963fab9685acdeddb4b68ecf2d91a158f4')
  self.assertEqual(p.get_data(0x49ae,8),bytes.fromhex('6a006a006a10e837'))
  names={i.address:i.name for d in p.DIRECTORY_ENTRY_IMPORT for i in d.imports}
  self.assertEqual(names[0x5a755c],b'PostMessageA')
  self.assertEqual(p.get_data(0x477a,6),bytes.fromhex('81fe234e0000'))
 def test_paint_selection_and_ten_shade_owner_draw(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  for start,end,digest in [(0x404733,0x40477a,'438afa84afb3bfa376b4180c28ded7cd2d33d7ecdc3c6e6d64c218ef2d3e2b50'),(0x406db0,0x407534,'8f40c7ffbed65a36fdb26a6713c62fabbadfe6aa775f39cb53b911e6597458f7')]:
   self.assertEqual(sha256(p.get_data(start-0x400000,end-start)).hexdigest(),digest)
  md=Cs(CS_ARCH_X86,CS_MODE_32)
  def asm(a,b):return {i.address:f'{i.mnemonic} {i.op_str}'.strip()for i in md.disasm(p.get_data(a-0x400000,b-a),a)}
  command=asm(0x404733,0x40477a)
  for address,text in {0x404733:'cmp esi, 0x64',0x404738:'cmp esi, 0x72',0x404742:'mov eax, dword ptr [eax + 0x510]',0x404748:'add esi, -0x64',0x40474e:'mov edx, dword ptr [eax]',0x404750:'call dword ptr [edx + 0x2f0]',0x404756:'call 0x4783f0',0x40475b:'mov dword ptr [eax + 0x510], 0'}.items():self.assertEqual(command[address],text)
  draw=asm(0x4073a4,0x40750d)
  # band0 begins at global palette662cd8+40; EBP addresses its green byte.
  # Each next four-byte palette entry is painted into one tenth of the row.
  for address,text in {0x4073b6:'lea ebx, [eax - 0x64]',0x407408:'lea ecx, [ebx + ebx*4]',0x40740d:'lea ebp, [ecx*8 + 0x662d01]',0x407414:'mov dl, byte ptr [ebp + 1]',0x407417:'mov cl, byte ptr [ebp - 1]',0x40741a:'mov al, byte ptr [ebp]',0x407501:'add ebp, 4',0x407504:'cmp edi, 0xa',0x407507:'jl 0x407414'}.items():self.assertEqual(draw[address],text)
