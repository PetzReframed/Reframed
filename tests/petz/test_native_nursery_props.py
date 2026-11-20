import os,hashlib,struct,unittest
from pathlib import Path
import pefile,capstone
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original installation required')
class NurseryPropsEvidence(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  root=Path(os.environ['PETZ_GAME_DIR']);cls.path=root/'Resource/Area/Nursery.env';cls.pe=pefile.PE(str(cls.path));cls.exe=pefile.PE(str(root/'Petz 5.exe'));cls.dis=capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32)
 def test_full_prop_bodies(self):
  self.assertEqual(hashlib.sha256(self.path.read_bytes()).hexdigest(),'20619f5e170eed6e904ce025948c3c3c7dc4dab5e6a7f4afceb98751e90f0bcd')
  for a,n,digest in [(0x14d0,32,'5fbde49501066c0fa83f10feea277692c56f0372f4e06a32b6ddbda3a9831230'),(0x1110,218,'b521b4501d09f4bce3e31f9d1a8572ea3d9e35bb98c10ecdd1108e052b73c2fc'),(0x17a0,212,'a82550b8dce05e19f0b61cfe8e45d1f4d6f506b3b30caf2f3c96afd077e3865a'),(0x1310,442,'4818a3c424c4ce5f4d58b0ceb581ee8d04698be2709a626f404cf9dc5e5715b7'),(0x18d0,350,'4060b109fae65339b42813746eb59a4091b04513724c2819e2f435c18a778f5d'),(0x2780,427,'10619db1dfdc74895b80af85d4d6543af78dd7a643465c0c5f8d79400d7771ce'),(0x2930,57,'c18033154824f924a749e34b130d2223e1a9216d292f6612ca6da7cf7a9b207f'),(0x1210,43,'dbdcc5cdf3f37dc0338903c463ccddc3916a042fdbe101cc4d57c0838dee3031'),(0x1240,194,'4694b334589242712be2534a4697a9f30aba85c60f67e76354014796e7065194'),(0x1890,43,'dbdcc5cdf3f37dc0338903c463ccddc3916a042fdbe101cc4d57c0838dee3031'),(0x18c0,6,'caf8175e88862ded0f55352e438c6e30066f3a8fd8b0607a35d95167a63f2c68')]:
   raw=self.pe.get_data(a,n);self.assertEqual(hashlib.sha256(raw).hexdigest(),digest);rows=list(self.dis.disasm(raw,0x10000000+a));self.assertEqual(rows[-1].address+rows[-1].size,0x10000000+a+n);self.assertIn(rows[-1].mnemonic,['ret','jmp'])
 def test_frame_children_and_bindings(self):
  for a,n,digest in [(0x435d00,57,'8b16ee2baf489afb241e4440ea02fd80f8a827d0133af1984d41d99326ab94dd'),(0x439490,236,'61ea29007ca3669d4a74346001ff0f5907d6a37aada9b896964208f065632dfc'),(0x4063a0,31,'6cec5c626adc3d1d8f6614cf97bafa32a67aa30037a0815b8ddbe76b55e9485b')]:self.assertEqual(hashlib.sha256(self.exe.get_data(a-0x400000,n)).hexdigest(),digest)
  for off,target in [(0x5024+0x8c,0x10002780),(0x5024+0x90,0x10002930),(0x4650+0x2d8,0x10001310),(0x4650,0x10001210),(0x49c4,0x10001890)]:self.assertEqual(struct.unpack('<I',self.pe.get_data(off,4))[0],target)
  for off,expected in [(0x4934,(-0x130,0x3b38)),(0x492c,(-4,0x834)),(0x4ca4,(-0x130,0x3b38)),(0x4c9c,(-4,0x834))]:self.assertEqual(struct.unpack('<ii',self.pe.get_data(off,8)),expected)
 def test_complete_update_draw_bodies_and_native_bindings(self):
  for address,size,digest in [(0x14f0,332,'1c5dd7fb78a6c4aab5133cba9ef1cb733d33282440db14944bbfe71007711bfb'),(0x1ba0,169,'fb7960ea060ad082991b8340133b350ae74b2469463ed9b359b02107f3714050'),(0x1640,311,'ee80c1eec66d29f244ba4c9104fc8535ba2974257d8aa5a448ed2ecc93e8890c'),(0x1a50,323,'f5eeaba90e3f2a655ef20af9710d8ab5f289fa545635968706f305b08ef10d17'),(0x1780,29,'d1d70fae3cf694ac6c85d77a738f51cad3173f9ae64dba1a4599bc3c099446ca')]:
   body=self.pe.get_data(address,size);self.assertEqual(hashlib.sha256(body).hexdigest(),digest);rows=list(self.dis.disasm(body,address+0x10000000));self.assertEqual(rows[-1].address+rows[-1].size,0x10000000+address+size);self.assertEqual(rows[-1].mnemonic,'ret')
  self.assertEqual(struct.unpack('<I',self.pe.get_data(0x461c+8,4))[0],0x10001640);self.assertEqual(struct.unpack('<I',self.pe.get_data(0x4990+8,4))[0],0x10001a50)
  self.assertEqual(self.pe.get_data(0x7820,20),bytes(20))
  self.assertEqual(struct.unpack('<I',self.pe.get_data(0x461c,4))[0],0x100014f0);self.assertEqual(struct.unpack('<I',self.pe.get_data(0x4990,4))[0],0x10001ba0)
 def test_shared_prop_virtual_bindings(self):
  exports={row.ordinal:row.address+0x400000 for row in self.exe.DIRECTORY_ENTRY_EXPORT.symbols}
  imports={row.address:exports.get(row.ordinal) for group in self.pe.DIRECTORY_ENTRY_IMPORT for row in group.imports}
  expected={0xc:0x4b2670,0x1c:0x4b2670,0x50:0x47e770,0x120:0x47e700,0x2a4:0x4a8c90,0x10:0x4b2670,0x28:0x420c10,0x2c:0x4a8040,0x68:0x420c90,0x1ac:0x4ad580,0x1f4:0x4a6e00,0x1f8:0x4a7f70,0x1fc:0x4a7e70,0x200:0x4a7ef0}
  for table in (0x461c,0x4990):
   for slot,target in [(4,0x4a7500),(0x1c,0x519180)]:
    pointer=struct.unpack('<I',self.pe.get_data(table+slot,4))[0];thunk=self.pe.get_data(pointer-0x10000000,6);self.assertEqual(thunk[:2],b'\xff\x25');self.assertEqual(imports[struct.unpack('<I',thunk[2:])[0]],target)
  self.assertEqual(self.exe.get_data(0x519180-0x400000,3),b'\xc2\x08\x00')
  self.assertEqual(imports[0x100043c4],0x4ac7e0);self.assertEqual(imports[0x100043a4],0x434a70)
  pointer=struct.unpack('<I',self.pe.get_data(0x49c4+0x74,4))[0];thunk=self.pe.get_data(pointer-0x10000000,6);self.assertEqual(imports[struct.unpack('<I',thunk[2:])[0]],0x4ac7e0)
  for table in (0x4650,0x49c4):
   for slot,target in expected.items():
    pointer=struct.unpack('<I',self.pe.get_data(table+slot,4))[0];thunk=self.pe.get_data(pointer-0x10000000,6)
    self.assertEqual(thunk[:2],b'\xff\x25');self.assertEqual(imports[struct.unpack('<I',thunk[2:])[0]],target)
   pointer=struct.unpack('<I',self.pe.get_data(table+0x188,4))[0]
   self.assertEqual(self.pe.get_data(pointer-0x10000000,5),b'\x66\xb8\xd1\x00\xc3')
 def test_constructor_initializer_and_destructor_native_unwind_maps(self):
  for header,handler in [(0x57f0,0x10003cb0),(0x5818,0x10003ce0),(0x5840,0x10003d00),(0x5868,0x10003d20),(0x5890,0x10003d50)]:
   magic,count,pointer=struct.unpack('<III',self.pe.get_data(header,12));self.assertEqual((magic,count),(0x19930520,1));self.assertEqual(struct.unpack('<iI',self.pe.get_data(pointer-0x10000000,8)),(-1,handler))
 def test_inline_mobile_unwind_chain(self):
  magic,count,pointer=struct.unpack('<III',self.pe.get_data(0x5998,12));self.assertEqual((magic,count),(0x19930520,3))
  self.assertEqual([struct.unpack('<iI',self.pe.get_data(pointer-0x10000000+i*8,8)) for i in range(count)],[(-1,0x10003e30),(-1,0x10003e3b),(1,0x10003e46)])
  rows=[(r.mnemonic,r.op_str) for r in self.dis.disasm(self.pe.get_data(0x3e46,30),0x10003e46)]
  self.assertIn(('mov','eax, dword ptr [ebp - 0x14]'),rows);self.assertIn(('mov','ecx, dword ptr [ebp - 0x10]'),rows)
if __name__=='__main__':unittest.main()
