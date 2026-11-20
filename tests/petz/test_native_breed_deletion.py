"""All shipped scalar deletion wrappers, including displaced/owned-tail exceptions."""
import os,struct,hashlib,unittest

@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'requires original game')
class BreedDeletionEvidence(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  from tests.petz.test_native_breed_startup_values import NativeBreedStartupValuesTests
  NativeBreedStartupValuesTests.setUpClass();cls.audit=NativeBreedStartupValuesTests()
 def test_all32_complete_wrappers_and_29_unchanged_pet_deletions(self):
  ordinary=[];exceptions={}
  for row,p,original in self.audit.modules():
   with self.subTest(module=row['name']):
    self.assertEqual(hashlib.sha256(original).hexdigest(),row['sha256'])
    imports={x.address:x.ordinal for lib in p.DIRECTORY_ENTRY_IMPORT for x in lib.imports}
    address=struct.unpack('<I',p.get_data(row['vtableRva'],4))[0]
    raw=p.get_data(address-0x10000000,43)
    code=[(i.mnemonic,i.op_str) for i in self.audit.dis.disasm(raw,address)]
    head={'Bunny.cat':0x4bf0,'Pig.dog':0x4c08,'Sheepdog.dog':0x4be0}.get(row['name'],0x4bd8)
    head_import=struct.unpack_from('<I',raw,16)[0];free_import=struct.unpack_from('<I',raw,30)[0]
    self.assertEqual(self.audit.exports[imports[head_import]],(b'??1XSmartObject@@UAE@XZ',0x4058d0))
    self.assertEqual(self.audit.exports[imports[free_import]],(b'?PetzDelete@@YAXPAX@Z',0x463fe0))
    self.assertEqual(code,[('push','esi'),('mov','esi, ecx'),('call',hex(address+48)),('lea',f'ecx, [esi + {hex(head)}]'),('call',f'dword ptr [{hex(head_import)}]'),('test','byte ptr [esp + 8], 1'),('je',hex(address+37)),('push','esi'),('call',f'dword ptr [{hex(free_import)}]'),('add','esp, 4'),('mov','eax, esi'),('pop','esi'),('ret','4')])
    body=p.get_data(address+48-0x10000000,6)
    if row['name'] not in ('Bunny.cat','Pig.dog'):
     self.assertEqual(body[:2],b'\xff\x25')
     self.assertEqual(self.audit.exports[imports[struct.unpack_from('<I',body,2)[0]]],(b'??1PetSprite@@UAE@XZ',0x4d0220))
    if head==0x4bd8:ordinary.append(row['name'])
    else:exceptions[row['name']]=head
  self.assertEqual(len(ordinary),29)
  self.assertEqual(exceptions,{'Bunny.cat':0x4bf0,'Pig.dog':0x4c08,'Sheepdog.dog':0x4be0})
 def test_complete_bunny_and_pig_owned_tail_bodies(self):
  expected={'Bunny.cat':(0x1240,0x4bdc,'4d2a2cffa580a5f582dfdfd4a64c792d19161ce0f538e2af1e05ca60a8aacf9c'),'Pig.dog':(0x1f90,0x4bf4,'fea8051fda082f99b65242deb452e89e7028667c6cec7bd853abcdc9483e1dc3')}
  for row,p,_ in self.audit.modules():
   if row['name'] not in expected:continue
   start,first,digest=expected[row['name']];body=p.get_data(start,213)
   self.assertEqual(hashlib.sha256(body).hexdigest(),digest)
   code={i.address-(start+0x10000000):(i.mnemonic,i.op_str) for i in self.audit.dis.disasm(body,start+0x10000000)}
   for load,call,clear,index,reg in [(0x56,0x6a,0x6c,0,'edx'),(0x72,0x80,0x82,1,'eax'),(0x88,0x96,0x98,2,'edx'),(0x9e,0xac,0xae,3,'eax')]:
    field=hex(first+4*index)
    self.assertEqual(code[load],('mov',f'ecx, dword ptr [esi + {field}]'))
    self.assertEqual(code[call-2],('push','1'));self.assertEqual(code[call],('call',f'dword ptr [{reg}]'))
    self.assertEqual(code[clear],('mov',f'dword ptr [esi + {field}], edi'))
   self.assertEqual(code[0xb4],('mov','ecx, esi'));self.assertEqual(code[0xb6],('mov','dword ptr [esp + 0x14], 0xffffffff'))
   imports={x.address:x.ordinal for lib in p.DIRECTORY_ENTRY_IMPORT for x in lib.imports}
   target=struct.unpack_from('<I',body,0xc0)[0]
   self.assertEqual(self.audit.exports[imports[target]][1],0x4d0220)
   self.assertEqual(code[0xd4],('ret',''))

 def test_special_single_state_unwind_calls_pet_body_even_bunny_cat_tail(self):
  for row,p,_ in self.audit.modules():
   if row['name'] not in ('Bunny.cat','Pig.dog'):continue
   bunny=row['name']=='Bunny.cat';info,map_rva,thunk,iat=(0x59d0,0x59f0,0x3260,0x100049f8) if bunny else (0xa168,0xa188,0x7090,0x10008a4c)
   self.assertEqual(struct.unpack('<3I',p.get_data(info,12)),(0x19930520,1,0x10000000+map_rva))
   self.assertEqual(struct.unpack('<2I',p.get_data(map_rva,8)),(0xffffffff,0x10000000+thunk))
   code=[(i.mnemonic,i.op_str) for i in self.audit.dis.disasm(p.get_data(thunk,9),0x10000000+thunk)]
   self.assertEqual(code,[('mov','ecx, dword ptr [ebp - 0x10]'),('jmp',f'dword ptr [{hex(iat)}]')])
   imports={x.address:x.ordinal for lib in p.DIRECTORY_ENTRY_IMPORT for x in lib.imports}
   self.assertEqual(self.audit.exports[imports[iat]][1],0x4d3e20 if bunny else 0x4d0220)
  self.assertEqual(self.audit.exe.get_data(0xd3e20,5),bytes.fromhex('e9fbc3ffff'))
