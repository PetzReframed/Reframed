import os,unittest,hashlib,struct
from pathlib import Path
import pefile
from capstone import Cs,CS_ARCH_X86,CS_MODE_32
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR for original evidence')
class NativeWorldSceneChangesTests(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  raw=(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe').read_bytes();assert hashlib.sha256(raw).hexdigest()=='908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab';cls.pe=pefile.PE(data=raw)
 def read(self,a,n):return self.pe.get_data(a-0x400000,n)
 def test_complete_collector_append_and_reference_constructor(self):
  for a,n,h in [(0x4ce070,556,'44dcdb7823a295824118f2a4f6ccc0e2f4d786cb4984e72dac970ede8236ab0c'),(0x4b9330,296,'6d014545c8561a51b1f89c9e33766c5281f08bc85ecbf04b693b24e76ee64fc7'),(0x4b9460,77,'737a423303cf51a20c55a5a06c92761663e49810ea8dc47f3994a59c6116a7ba')]:self.assertEqual(hashlib.sha256(self.read(a,n)).hexdigest(),h)
 def test_native_unwind_owns_vector_and_both_temporary_stages(self):
  self.assertEqual(struct.unpack('<10I',self.read(0x5de800,40)),(0xffffffff,0x59a670,0,0x59a678,0,0x59a680,0,0x59a688,0,0x59a690))
  for a,target in [(0x59a670,'0x4e99e0'),(0x59a678,'0x4acbf0'),(0x59a680,'0x4acbf0'),(0x59a688,'0x4acbf0'),(0x59a690,'0x4acbf0')]:
   ins=list(Cs(CS_ARCH_X86,CS_MODE_32).disasm(self.read(a,8),a));self.assertEqual((ins[-1].mnemonic,ins[-1].op_str),('jmp',target))
 def test_canonical_predicates_and_module_flush_order(self):
  for table in [0x5b7e28,0x5b88c0,0x5b92d8,0x5b5510,0x5bbe20,0x5b64c8,0x5b7648]:
   self.assertEqual(struct.unpack('<I',self.read(table+0x68,4))[0],0x420c90)
   self.assertEqual(struct.unpack('<I',self.read(table+0x10,4))[0],0x4cfdb0 if table in [0x5b7e28,0x5b88c0,0x5b92d8] else 0x4b2670)
  ins={i.address:(i.mnemonic,i.op_str) for i in Cs(CS_ARCH_X86,CS_MODE_32).disasm(self.read(0x4ce070,556),0x4ce070)}
  self.assertEqual(ins[0x4ce225],('call','dword ptr [edx]'))
  self.assertEqual(ins[0x4ce233],('cmp','dword ptr [0x6656e4], ebx'))
  self.assertEqual(ins[0x4ce23b],('call','0x46d170'))
 def test_family_room_and_case_original_screening_slots(self):
  for table in [0x5ba5c8,0x5b0ac0]:
   for slot,target in [(0x10,0x4b2670),(0x68,0x420c90)]:self.assertEqual(struct.unpack('<I',self.read(table+slot,4))[0],target)
  exports={symbol.ordinal:symbol.address+0x400000 for symbol in self.pe.DIRECTORY_ENTRY_EXPORT.symbols}
  root=Path(os.environ['PETZ_GAME_DIR'])/'Resource'
  modules=[('Area/Family Room.env',[0x6a14,0x6d80,0x66a0,0x70c4,0x7544]),('Toyz/Cuckoo Clock.toy',[0x24a0]),('Toyz/Yellow Picture Frame.toy',[0x249c]),('Toyz/White Pillow.toy',[0x24fc]),('Toyz/Blue Pillow.toy',[0x24fc]),('Toyz/Wool Scratching Post.toy',[0x249c]),('Toyz/Blue Dog Brush.toy',[0x249c])]
  for name,tables in modules:
   module=pefile.PE(str(root/name));imports={symbol.address:symbol.ordinal for descriptor in module.DIRECTORY_ENTRY_IMPORT for symbol in descriptor.imports}
   for table in tables:
    for slot,target in [(0x10,0x4b2670),(0x68,0x420c90)]:
     address=struct.unpack('<I',module.get_data(table+slot,4))[0];code=module.get_data(address-module.OPTIONAL_HEADER.ImageBase,6);self.assertEqual(code[:2],bytes.fromhex('ff25'));self.assertEqual(exports[imports[struct.unpack('<I',code[2:])[0]]],target)
if __name__=='__main__':unittest.main()
