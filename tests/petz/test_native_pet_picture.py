import hashlib,os,unittest
from pathlib import Path
import pefile,capstone
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'requires original EXE')
class PetPictureEvidence(unittest.TestCase):
 def test_complete_picture_install_geometry_and_eh(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));c=capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32)
  for a,n,d in [(0x4d3620,0x6ab,'06700b33cb0f08a8c25cd55979b82acab2bd7f6c9c8c5029d39552d9032e937e'),(0x45f6c0,0x56,'f336ec435c429d06c1713396d40901da0e3825de1c5b4ff4d340c61b9bf6c4e2'),(0x59aed0,0x23,'b7679ac2e7b438dd82f493ef7fa6e1410ba2324531a11cb21ef16126b63a0d32'),(0x5def70,48,'3f2191af10acf2d1e93400e9416ec0af7a88252ba2a83ee7dbe50efb9c48f3ad'),(0x439320,0x2b,'a796d959e5b60c9c8803132aef4aea77eee528da9309e88c240c3242b64ce2d2'),(0x42ae80,0x20,'ef850fe747d4988a9c25ce9696cb42512d3d49e3649534ac3881a170065cbe00'),(0x42c510,0x33,'80ccfdb20087dd68fcedfb0cb0737bd8a8f0692e414d779296c6aa7f41ba9c87')]:self.assertEqual(hashlib.sha256(p.get_data(a-0x400000,n)).hexdigest(),d)
  body=list(c.disasm(p.get_data(0xd3620,0x6ab),0x4d3620));calls=[i.op_str for i in body if i.mnemonic=='call']
  self.assertEqual(calls.count('0x4564b0'),4);self.assertEqual(calls.count('0x45a960'),2)
  self.assertEqual((body[-1].mnemonic,body[-1].op_str),('ret','4'))
  imports={i.address:i.name for e in p.DIRECTORY_ENTRY_IMPORT for i in e.imports}
  for a,n in [(0x5a71b4,b'GlobalLock'),(0x5a71ac,b'GlobalUnlock'),(0x5a71d0,b'GlobalFree'),(0x5a73b0,b'_ftol')]:self.assertEqual(imports[a],n)
  # Original defect: the trailing span loop repeats one pixel without advancing EAX.
  loop=list(c.disasm(p.get_data(0xd3bba,0x17),0x4d3bba));self.assertFalse(any(i.mnemonic=='inc' and i.op_str=='eax' for i in loop));self.assertEqual(loop[-1].op_str,'0x4d3bba')

 def test_original_paired_tail_bounds_and_stationary_destination(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));raw=p.get_data(0xd3b8e,0x5c)
  self.assertEqual(hashlib.sha256(raw).hexdigest(),'a46eeb159698264393b569a5cfd6615f37595b63541eb3df16ba29c49f5fb022')
  code={i.address:(i.mnemonic,i.op_str) for i in capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32).disasm(raw,0x4d3b8e)}
  self.assertEqual(code[0x4d3b90],('sub','eax, ebp'));self.assertEqual(code[0x4d3b92],('add','eax, 2'));self.assertEqual(code[0x4d3b97],('lea','ecx, [eax + eax*2]'))
  self.assertEqual(code[0x4d3bbe],('dec','ecx'));self.assertEqual(code[0x4d3bbf],('mov','byte ptr [eax], dl'));self.assertEqual(code[0x4d3bc5],('mov','byte ptr [eax + 1], dl'));self.assertEqual(code[0x4d3bcc],('mov','byte ptr [eax + 2], dl'));self.assertEqual(code[0x4d3bcf],('jne','0x4d3bba'))
  self.assertFalse(any(op.split(',')[0]=='eax' for mnemonic,op in [v for a,v in code.items() if 0x4d3bba<=a<=0x4d3bcf]))

 def test_original_padding_scan_repeats_first_column_and_skips_last(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  code={i.address:(i.mnemonic,i.op_str) for i in capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32).disasm(p.get_data(0xd3ace,0x48),0x4d3ace)}
  expected={0x4d3ace:('mov','dword ptr [esp + 0x18], esi'),0x4d3b04:('mov','ecx, dword ptr [esp + 0x18]'),0x4d3b08:('inc','ebp'),0x4d3b09:('mov','eax, ecx'),0x4d3b0b:('add','ecx, 3'),0x4d3b0e:('cmp','ebp, ebx'),0x4d3b10:('mov','dword ptr [esp + 0x18], ecx'),0x4d3b14:('jl','0x4d3ad2')}
  for address,instruction in expected.items():self.assertEqual(code[address],instruction)
  # Execute the pinned column-pointer tail, collapsing only the all-background
  # row scan. EAX is set to the OLD saved column before its successor is stored.
  def original(first_foreground,width=108):
   eax=saved=ebp=0;visited=[]
   while True:
    visited.append(eax//3)
    if eax//3==first_foreground:return ebp,visited
    ecx=saved;ebp+=1;eax=ecx;ecx+=3;saved=ecx
    if ebp>=width:return ebp,visited
  padding,visited=original(6)
  self.assertEqual(visited,[0,0,1,2,3,4,5,6]);self.assertEqual(padding,7)
  # Corrected traversal uses each actual column once; first colored6 yields6.
  self.assertEqual(next(x for x in range(108) if x==6),6)
  padding,visited=original(107)
  self.assertEqual(visited,[0]+list(range(107)));self.assertEqual(padding,108)
  self.assertNotIn(107,visited)
  self.assertEqual(next(x for x in range(108) if x==107),107)
  self.assertEqual(original(0),(0,[0]))
  self.assertEqual(original(None)[0],108)

 def test_clothing_invalidation_calls_portrait_slot_with_unused243(self):
  import struct
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  for table in [0x5b7e28,0x5b88c0,0x5b92d8]:self.assertEqual(struct.unpack('<I',p.get_data(table+0x474-0x400000,4))[0],0x4d3620)
  code={i.address:(i.mnemonic,i.op_str) for i in capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32).disasm(p.get_data(0x17d9c9,0x32),0x57d9c9)}
  self.assertEqual(code[0x57d9cd],('call','dword ptr [edx + 0x8f0]'))
  self.assertEqual(code[0x57d9d3],('test','bl, bl'));self.assertEqual(code[0x57d9da],('push','0xf3'));self.assertEqual(code[0x57d9e1],('call','dword ptr [eax + 0x474]'))

 def test_all32_original_breed_portrait_slot_imports(self):
  import struct
  from tests.petz.test_native_breed_startup_values import NativeBreedStartupValuesTests
  NativeBreedStartupValuesTests.setUpClass();a=NativeBreedStartupValuesTests();count=0
  for row,p,_ in a.modules():
   imports={s.address:s.ordinal for d in p.DIRECTORY_ENTRY_IMPORT for s in d.imports}
   address=struct.unpack('<I',p.get_data(row['vtableRva']+0x474,4))[0];code=p.get_data(address-0x10000000,6)
   self.assertEqual(code[:2],b'\xff\x25',row['name']);self.assertEqual(a.exports[imports[struct.unpack('<I',code[2:])[0]]][1],0x4d3620,row['name']);count+=1
  self.assertEqual(count,32)

 def test_snapshot_fill_colour_is_the_ideal_bitmap_colour_table(self):
  # XFillRect 43f230 (the Snapshot's index-4 background) reads its COLORREF from
  # 662cd8..662cda: the colour table of XAbstractDraw::theirIdealBitmap 662cb0
  # (a 40-byte header, then the game palette), not from a separate copy.
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  exports={e.name:p.OPTIONAL_HEADER.ImageBase+e.address for e in p.DIRECTORY_ENTRY_EXPORT.symbols if e.name}
  self.assertEqual(exports[b'?theirIdealBitmap@XAbstractDraw@@2UtagBIGBITMAPHEADER@@A']+0x28,0x662cd8)
  code={i.address:(i.mnemonic,i.op_str) for i in capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32).disasm(p.get_data(0x3f23b,0x15),0x43f23b)}
  self.assertEqual(code[0x43f23b],('mov','cl, byte ptr [eax*4 + 0x662cda]'));self.assertEqual(code[0x43f242],('mov','dl, byte ptr [eax*4 + 0x662cd9]'));self.assertEqual(code[0x43f249],('mov','al, byte ptr [eax*4 + 0x662cd8]'))
