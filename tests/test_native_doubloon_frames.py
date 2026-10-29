import os,struct,hashlib,unittest
from pathlib import Path
import pefile
from petz.assets import PeFile

@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original installation required')
class DoubloonFrameEvidence(unittest.TestCase):
 def setUp(self):self.root=Path(os.environ['PETZ_GAME_DIR']);self.exe=pefile.PE(str(self.root/'Petz 5.exe'))
 def test_original_groups_and_all_frame_dimensions(self):
  for name,suffix,counts,digest in [('DoubloonA','C1',[1,26,19,5],'d25004ad0a870c5fd5a7cce11f47b023bd32336f54764362d8062e72ae649b02'),('DoubloonB','C2',[1,25,19,6],'0d51397315af972ab86f41dcd601c4052c69456d93bdbca911de4ae23518129f'),('DoubloonC','C3',[1,26,19,5],'a6d3d3565a055f69101610e0529c8a7aead04a9ae13491c9fcd482c9f20e34da')]:
   b=PeFile(self.root/'Resource'/'Toyz'/(name+'.toy')).get('SPR','SHEL_'+suffix);self.assertEqual(hashlib.sha256(b).hexdigest(),digest);n=struct.unpack_from('<I',b)[0];self.assertEqual(n,4);base=4+n*4;names=[];actual=[]
   for i in range(n):
    at=base+struct.unpack_from('<I',b,4+i*4)[0];length=b[at];names.append(b[at+1:at+1+length].decode());start=at+length+2;count=struct.unpack_from('<I',b,start+4)[0];actual.append(count)
    for j in range(count):
     width,height=struct.unpack_from('<HH',b,start+8+j*24+8);self.assertGreater(width,0);self.assertGreater(height,0)
   self.assertEqual(names,['GrabbedA','DroppedA','DroppedB','DroppedC']);self.assertEqual(actual,counts)
 def test_complete_native_missing_group_and_unheld_removal_paths(self):
  for a,n,digest in [(0x4351a0,300,'155e6475d3e06d1395189adefab225c8f1964ff0b814ef7917cb2222e084ff57'),(0x435da0,786,'df7b88197c518452ec2f0af6f36954707b75fba1ca444c06f145cc2e30823d71'),(0x4ebe10,257,'8cd622dad415844752953a9833f56cee70971827a1881ba74593c441b1e7ad6d'),(0x58bd00,28,'1c3be6035ea542b94032eacc6a1a009dd041d1869a0d2b0e59e3214d8a2bb74b')]:self.assertEqual(hashlib.sha256(self.exe.get_data(a-0x400000,n)).hexdigest(),digest)
  self.assertEqual(self.exe.get_data(0x6453f4-0x400000,9),b'RestingA\0');self.assertEqual(self.exe.get_data(0x4351f3-0x400000,8),bytes.fromhex('5f5e5d5b59c20400'))
 def test_doubloon_tables_use_inherited_removal_resource_initialization_and_refresh(self):
  exports={e.ordinal:0x400000+e.address for e in self.exe.DIRECTORY_ENTRY_EXPORT.symbols}
  for name in ['DoubloonA','DoubloonB','DoubloonC']:
   p=pefile.PE(str(self.root/'Resource'/'Toyz'/(name+'.toy')));imports={i.address:exports[i.ordinal] for lib in p.DIRECTORY_ENTRY_IMPORT for i in lib.imports if i.ordinal is not None}
   for table,slot,expected in [(0x249c,0x200,0x4ebe10),(0x249c,0x2e0,0x4eb900),(0x249c,0x1f8,0x4a7f70),(0x2468,8,0x58bd00)]:
    target=struct.unpack('<I',p.get_data(table+slot,4))[0];code=p.get_data(target-0x10000000,6);self.assertEqual(code[:2],b'\xff\x25');self.assertEqual(imports[struct.unpack('<I',code[2:])[0]],expected)
