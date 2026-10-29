"""Short Stool's complete original bodies, imported dispatch and ownership."""
import hashlib
import json
import os
from pathlib import Path
import struct
import unittest
import pefile
from capstone import Cs, CS_ARCH_X86, CS_MODE_32

EXE_BODIES={
0x4a3fa0:(231,'9e20c79d0e3d124fe5ffb2bc56189fb08bc764da2dfb3bee25f739baa019f15c'),
0x4a4150:(275,'6930ef18c97ea4266bf812fd005c1624c9fe53befc38fd72641c8b51aa3bc814'),
0x4a4270:(146,'2a7e07178e41962bbda72f843928e9e0c3de6804e102f4777ae5b37ed231ec4b'),
0x4a4310:(270,'83a28e234fc1a41a0901a9332f4630f338436b6b617abcf41660aa78e9de89a2'),
0x4a4420:(393,'b63ff511af77e7e80849fb69a1b9225ec0a821542ac6c6fc925c8d8f231a5c5a'),
0x4a45b0:(440,'54cc0eedf8b0b821556dbc250c931701e4e2df307d1b31f66cccc227751c6e96')}
MODULE_BODIES={
0x1110:(179,'79cf7ae15cd5328263fec431f94e1db286b51411a79aaf03b3fc202dd624e328'),
0x11d0:(43,'d920dba5505022e4edaab2886f7eaf13a4c8e556ccb4d1db298ae00bd886ba06'),
0x1200:(148,'6d131da0f08278963091d777a4fe2a15e4746cbb41672e0b9b63a5ec30f7d9c6'),
0x12a0:(137,'ebbc51d6a2190b367ad885312912e18a539a85a487adfde3308f75c902c2874c'),
0x1330:(47,'701ff8f1db444e7345e434f2602961ff21569e954ce48a7bc0238dee605c018c'),
0x1390:(260,'c8cedc42b5babd7365c4b044b5f9fccd931687a50f2b9cbddf8744245149c619')}
class StoolSource(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  root=Path(os.environ.get('PETZ_GAME_DIR',r'D:\Others\Petz 5'))
  cls.path=root/'Resource/Toyz/Short Stool.toy'
  if not cls.path.is_file():raise unittest.SkipTest('Original Short Stool required')
  cls.pe=pefile.PE(str(cls.path));cls.exe=pefile.PE(str(root/'Petz 5.exe'));cls.md=Cs(CS_ARCH_X86,CS_MODE_32)
 def asm(self,address,n,module=False):
  pe=self.pe if module else self.exe;base=pe.OPTIONAL_HEADER.ImageBase
  return [f'{i.mnemonic} {i.op_str}' for i in self.md.disasm(pe.get_data(address-base,n),address)]
 def test_complete_bodies_and_module_identity(self):
  self.assertEqual(hashlib.sha256(self.path.read_bytes()).hexdigest(),'42ddefd7e7d736447ebe5ab978de5139a42c91c5a2db2098b2746a0c0e045065')
  for pe,base,bodies in [(self.exe,0x400000,EXE_BODIES),(self.pe,0,MODULE_BODIES)]:
   for address,(n,digest) in bodies.items():
    with self.subTest(address=hex(address)):self.assertEqual(hashlib.sha256(pe.get_data(address-base,n)).hexdigest(),digest)
 def test_exact_module_overrides_and_imported_stool_base(self):
  exports={e.ordinal:0x400000+e.address for e in self.exe.DIRECTORY_ENTRY_EXPORT.symbols}
  imports={i.address:exports.get(i.ordinal) for d in self.pe.DIRECTORY_ENTRY_IMPORT for i in d.imports}
  for table,slot,target in [(0x2490,0,0x100011d0),(0x2490,0x1fc,0x4a4150),(0x2490,0x200,0x4a4270),(0x2490,0x2e4,0x100012a0),(0x2490,0x2ec,0x10001330),(0x245c,8,0x4a45b0)]:
   ptr=self.pe.get_dword_at_rva(table+slot)
   if target<0x10000000:
    self.assertEqual(self.pe.get_data(ptr-0x10000000,2),b'\xff\x25');ptr=imports[self.pe.get_dword_at_rva(ptr-0x10000000+2)]
   self.assertEqual(ptr,target)
  self.assertEqual(struct.unpack('<ii',self.pe.get_data(0x2788,8)),(-0x130,0x3b48))
 def test_properties_capture_and_short_ledge_geometry(self):
  body=self.asm(0x100012a0,137,True)
  self.assertEqual(body.count('call edi'),2);self.assertEqual(body.count('mov ebx, dword ptr [esi]'),2)
  self.assertLess(body.index('mov edi, dword ptr [0x10002010]'),body.index('call edi'))
  geometry=self.asm(0x10001330,47,True)
  for text in ['add esi, 5','sub edi, 5','lea edx, [ecx + 0xc]','ret 0x14']:self.assertIn(text,geometry)
  ctor=self.asm(0x4a3fa0,231)
  for text in ['mov byte ptr [esi + 0x365d], 1','mov byte ptr [esi + 0x366a], 1','mov dword ptr [esi + 0x366c], 5','mov dword ptr [esi + 0x3c68], ebx','mov dword ptr [esi + 0x3c6c], ebx']:
   self.assertIn(text,ctor)
 def test_exact_exception_tables_and_query_cleanup(self):
  for handler,info,count,table,rows in [(0x5988b6,0x5dc750,2,0x5dc770,[(-1,0x5988a0),(-1,0x5988ab)]),(0x5988d8,0x5dc780,3,0x5dc7a0,[(-1,0x5988c0),(0,0x5988c8),(0,0x5988d0)]),(0x598900,0x5dc7b8,2,0x5dc7d8,[(-1,0x5988f0),(0,0x5988f8)])]:
   self.assertEqual(self.exe.get_dword_at_rva(handler+1-0x400000),info)
   self.assertEqual(struct.unpack('<III',self.exe.get_data(info-0x400000,12)),(0x19930520,count,table))
   self.assertEqual(list(struct.iter_unpack('<iI',self.exe.get_data(table-0x400000,count*8))),rows)
  self.assertEqual(self.asm(0x5988c0,8),['lea ecx, [ebp - 0x28]','jmp 0x482160'])
  self.assertEqual(self.asm(0x5988f0,8),['lea ecx, [ebp - 0x28]','jmp 0x482160'])
 def test_tracked_candidate_inventory_matches_every_original_resource(self):
  row=json.loads((Path(__file__).parent/'fixtures/stool-candidate/stool-resource-row.json').read_text())
  self.assertEqual(row['container'],'Toyz/Short Stool.toy');self.assertEqual(row['size'],len(self.path.read_bytes()))
  self.assertEqual(row['sha256'],hashlib.sha256(self.path.read_bytes()).hexdigest())
  actual={}
  for t in self.pe.DIRECTORY_ENTRY_RESOURCE.entries:
   for n in t.directory.entries:
    for lang in n.directory.entries:
     d=lang.data.struct;key=(str(t.name if t.name is not None else t.id),str(n.name if n.name is not None else n.id),str(lang.id))
     actual[key]=(self.pe.get_offset_from_rva(d.OffsetToData),d.Size,hashlib.sha256(self.pe.get_data(d.OffsetToData,d.Size)).hexdigest())
  expected={(r['type'],r['name'],r['language']):(r['offset'],r['size'],r['sha256']) for r in row['resources']}
  self.assertEqual(expected,actual);self.assertEqual(len(actual),7);self.assertEqual(sum(v[1] for v in actual.values()),122253)
 def test_case_permission_and_resource_identity(self):
  resources={(str(t.name if t.name is not None else t.id),str(n.name if n.name is not None else n.id)):self.pe.get_data(lang.data.struct.OffsetToData,lang.data.struct.Size) for t in self.pe.DIRECTORY_ENTRY_RESOURCE.entries for n in t.directory.entries for lang in n.directory.entries}
  info=resources['10','1003'];self.assertEqual(info[4:36].split(b'\0')[0],b'Sprite_Stol_S1');self.assertEqual(info[36:68].split(b'\0')[0],b'Short Stool');self.assertEqual(struct.unpack('<II',info[68:76]),(10125,3))
  self.assertIn(('SPR','STOL_S1'),resources)
if __name__=='__main__':unittest.main()
