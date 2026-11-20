import os,struct,hashlib,unittest
from pathlib import Path
import pefile
from capstone import Cs,CS_ARCH_X86,CS_MODE_32
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'requires original game')
class LedgeDestructionEvidence(unittest.TestCase):
 def test_full_body_two_unwind_states_and_derived_wrapper_imports(self):
  root=Path(os.environ['PETZ_GAME_DIR']);p=pefile.PE(str(root/'Petz 5.exe'));d=Cs(CS_ARCH_X86,CS_MODE_32)
  self.assertEqual(hashlib.sha256(p.get_data(0xc6c00,173)).hexdigest(),'b14aee6137bbd026919054d0ff7dd44780670981d39961887510fb87ab25d771')
  self.assertEqual(struct.unpack('<4I',p.get_data(0x1de080,16)),(0xffffffff,0x599f00,0xffffffff,0x599f08))
  self.assertEqual([(i.mnemonic,i.op_str) for i in d.disasm(p.get_data(0x199f00,16),0x599f00)],[('mov','ecx, dword ptr [ebp - 0x10]'),('jmp','0x4058d0'),('mov','ecx, dword ptr [ebp - 0x10]'),('jmp','0x4acbf0')])
  exports={x.ordinal:x.address+0x400000 for x in p.DIRECTORY_ENTRY_EXPORT.symbols}
  for name,table,wrapper in [('Family Room.env',0x7828,0x3aa0),('Adoption Center.env',0x5e04,0x2a60)]:
   module=pefile.PE(str(root/'Resource/Area'/name));self.assertEqual(struct.unpack('<I',module.get_data(table+8,4))[0],0x10000000+wrapper)
   code=list(d.disasm(module.get_data(wrapper,32),0x10000000+wrapper));self.assertEqual([x.mnemonic for x in code],['push','mov','call','test','je','push','call','add','mov','pop','ret'])
   imports={x.address:x.ordinal for lib in module.DIRECTORY_ENTRY_IMPORT for x in lib.imports}
   for index,target in [(2,0x4c6c00),(6,0x463fe0)]:self.assertEqual(exports[imports[int(code[index].op_str[11:-1],16)]],target)

 def test_populated_sprite_rows_constructor_and_scalar_destructor_chain(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));d=Cs(CS_ARCH_X86,CS_MODE_32)
  pins=[(0x4f4827,('lea','ecx, [edi + 0x1c]')),(0x4f4832,('call','0x4b9330')),(0x4b944a,('call','0x4b9460')),(0x4b949b,('mov','dword ptr [edx], 0x5b57ec'))]
  for address,expected in pins:self.assertEqual(next((i.mnemonic,i.op_str) for i in d.disasm(p.get_data(address-0x400000,10),address)),expected)
  self.assertEqual(struct.unpack('<I',p.get_data(0x1b57ec+8,4))[0],0x4929b0)
  self.assertEqual(hashlib.sha256(p.get_data(0x929b0,30)).hexdigest(),'2ae0fc2d74c586e9f4ea2e7d22f9c17bbe008b095ba5a04736637c6051ebea65')
  self.assertEqual(hashlib.sha256(p.get_data(0xacbf0,35)).hexdigest(),'a0cd709258c2765ab5b4019bbd4d0f2f7182a5d450c4791ada2d9b63f9f94e6c')

 def test_ledge_borrower_table_uses_full_releasing_smart_reference_body(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  self.assertEqual(struct.unpack('<4I',p.get_data(0x1b5a3c,16)),(0x406470,0x403300,0x4929b0,0x4098f0))
  self.assertEqual(hashlib.sha256(p.get_data(0x6470,47)).hexdigest(),'558a62d3bd2326bacaa1217da4350c0d49b7428bc53103eff579d988bce3245e')
  self.assertEqual(p.get_data(0x98f0,1),b'\xc3')
