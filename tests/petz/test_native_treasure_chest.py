import os,struct,unittest,hashlib
from pathlib import Path
import pefile
BODIES = [(4368, 254, '18b66e347a931604a39c34b9b2038fd4df003a42bebab3995c2757318c53e335'), (4624, 43, '94b300a99faa2fecad9c867341bc8bf2deaec964e016b91cd0ecb662a7aa97af'), (4672, 194, '6b761072219682a63215e38024430a06846cc19f7b6df2b80343f9666689cdf2'), (4880, 137, '8fa9fe22e078c8402a4e5313b70fbb76c4d1bd9345a2d4fe1bd43e5f6880c1c7'), (5024, 359, '95d4834c35db711c2b3af2d1da523df2b6e1dcaef2273b7acb7529e031dca26d'), (5392, 32, '8bc6b5d81c377d2a539feff5a94de5696c3203226fc62876877c6d979e205baf'), (5424, 19, '185c3a43493bc03f122b8f0a737a010455c1c7c4323f01f11dfcf6cdb45900a1'), (5456, 324, '37a3cc9e79cb0297a5475ff2aa416e1e786ab63e159538c2ab539198ecb93ad6'), (5792, 124, 'ec54007577bae603bc0eb278a58fd9f12981546345dab26e5b9bf9a39f3b3303'), (5920, 105, '963a7352280a3ba9d8bee45f0da900b1fc69ddf7e3f7fc9ef4c5b72cda6ba500'), (6032, 313, 'b5252ca357e0913a305a99ea5f9b4c6c9aad5585557d53aab32aa8cd7b93c607'), (6352, 210, 'e497cbc15e6c9ee9a1611d05cb7509ff47900a53a56b7ea5228c8766d1a6ec13'), (6576, 275, 'efb957bf3f4db7cece370bfb47c55566750a27a781c466be345a55a8d8afd5f9'), (6864, 24, '58127edd0cdac5a6cfe4165c27368cc7c188023cebbc690823df5fda682591ce'), (6896, 19, '0f4ee61872e405642ca6b91b2bb9bec956b10ddf1f98db057d4ebaca78143c0d'), (6928, 384, '2c574c21c68737099f6e4d6161b1981e5c9943e050f710a699bb9a80a6cccef2'), (7312, 316, 'bf7d8970e94d529b66951903d7200e35bc80c69406d293ca109ad5e2cf8909a8'), (7680, 158, '0d9eeccb2455acd2f7d0419ec583022d2fc586e9531e6770f52e054ae0e6adf7'), (7904, 33, '01dec5bb42ff081571e8e30f40a4df993c31fa253444faaac7fbcea687f1b248')]
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original game required')
class NativeTreasureChestEvidence(unittest.TestCase):
 def setUp(self):
  root=Path(os.environ['PETZ_GAME_DIR']);self.p=pefile.PE(str(root/'Resource'/'Toyz'/'Treasure Chest.toy'));self.exe=pefile.PE(str(root/'Petz 5.exe'))
 def test_complete_module_bodies(self):
  for a,n,digest in BODIES:self.assertEqual(hashlib.sha256(self.p.get_data(a,n)).hexdigest(),digest,hex(a))
 def test_all_root_and_host_virtuals_match_inherited_or_complete_override(self):
  exports={x.ordinal:0x400000+x.address for x in self.exe.DIRECTORY_ENTRY_EXPORT.symbols};imports={x.address:exports[x.ordinal] for lib in self.p.DIRECTORY_ENTRY_IMPORT for x in lib.imports if x.ordinal is not None}
  def resolve(addr):
   b=self.p.get_data(addr-0x10000000,6)
   return imports.get(struct.unpack('<I',b[2:])[0]) if b[:2]==b'\xff\x25' else addr
  custom={0:0x1210,0x74:0x1b10,0x1a4:0x19b0,0x1ac:0x1c90,0x274:0x1ad0,0x2e0:0x13a0,0x2e4:0x1310,0x2e8:0x1530}
  for off in range(0,0x2ec,4):
   actual=resolve(struct.unpack('<I',self.p.get_data(0x3500+off,4))[0]);expected=0x10000000+custom[off] if off in custom else struct.unpack('<I',self.exe.get_data(0x5ab954-0x400000+off,4))[0]
   self.assertEqual(actual,expected,hex(off))
  for off,rva in [(0,0x1790),(8,0x1550),(0x14,0x1af0)]:self.assertEqual(struct.unpack('<I',self.p.get_data(0x34cc+off,4))[0],0x10000000+rva)
  for off in [0x28,0x2c]:self.assertEqual(resolve(struct.unpack('<I',self.p.get_data(0x34cc+off,4))[0]),0x4a7e00)
 def test_export_identity_layout_and_semantic_strings(self):
  self.assertIn(b'Sprite_Tcst_X1',bytes(self.p.__data__))
  self.assertEqual(self.p.get_data(0x1e1e,5),bytes.fromhex('688c3c0000'))
  self.assertEqual(struct.unpack('<ii',self.p.get_data(0x37f4,8)),(-0x130,0x3b50))
  self.assertEqual(struct.unpack('<ii',self.p.get_data(0x37ec,8)),(-4,0x84c))
  for address,text in [(0x5220,b'LatchLoc'),(0x522c,b'CloseA'),(0x5234,b'OpenA'),(0x523c,b'ContainArea'),(0x5248,b'FrontA')]:self.assertEqual(self.p.get_data(address,len(text)+1),text+b'\0')
 def test_captures_limits_and_late_reads(self):
  for a,b in [(0x1353,'8b3d103000108b1effd7'),(0x15e6,'8b3d9c330010'),(0x17fa,'8b1db0330010'),(0x18f2,'8b3e'),(0x194a,'8bbe243c0000'),(0x1966,'8b3e'),(0x1a69,'83f804'),(0x1aab,'83f864'),(0x1d7c,'8b4c2428'),(0x1bd1,'8b442414')]:self.assertEqual(self.p.get_data(a,len(bytes.fromhex(b))),bytes.fromhex(b),hex(a))

 def test_draw_move_and_count_complete_native_unwind_states(self):
  for address,states,pointer,rows in [(0x3b60,2,0x10003b80,[(-1,0x100027d0),(0,0x100027d8)]),(0x3b90,3,0x10003bb0,[(-1,0x100027f0),(0,0x100027f8),(0,0x10002801)])]:
   self.assertEqual(struct.unpack('<8I',self.p.get_data(address,32)),(0x19930520,states,pointer,0,0,0,0,0))
   self.assertEqual([struct.unpack('<iI',self.p.get_data(pointer-0x10000000+i*8,8)) for i in range(states)],rows)
  for at,size,digest in [(0x27d0,8,'4303efb0e4e2c0fec909c8ed56250bc32bf4eb1930ae58d1e97937b8989c1d53'),(0x27d8,9,'9fb20fd2e7077504a259a4e4dcaed05e362ba315cc0a5e92c15f551801bea999'),(0x27f0,8,'5059eddf200b59df3f2cef909f57ee26e3131219e645c8425bf5582ba5f2607b'),(0x27f8,9,'9b49ad600fbd949b7a126fe8a4a8c775684ddae272d32a7ab292c2fc5b0f3e37'),(0x2801,9,'cb0cbd7cc3ed0108f1c424966bc74923e4de4df897ccecca3275268038e8e4f6')]:self.assertEqual(hashlib.sha256(self.p.get_data(at,size)).hexdigest(),digest)
  self.assertEqual(hashlib.sha256(self.exe.get_data(0x9e320,140)).hexdigest(),'d839e8af882dbd97873e064317a9dc6c64363e3fb11a9f23a3cdacbf37270eaf')
  self.assertEqual(struct.unpack('<8I',self.exe.get_data(0x1dc0c8,32)),(0x19930520,2,0x5dc0e8,0,0,0,0,0))
  self.assertEqual([struct.unpack('<iI',self.exe.get_data(0x1dc0e8+i*8,8)) for i in range(2)],[(-1,0x5982f0),(-1,0x5982f8)])

 def test_host_rtti_contains_alpo_and_host_but_no_area_base(self):
  self.assertEqual(self.exe.get_data(0x20aa0,7),bytes.fromhex('8a81cc3b0000c3'))
  u=lambda a:struct.unpack('<I',self.p.get_data(a-0x10000000,4))[0]
  col=u(0x100034c8);self.assertEqual(col,0x10003870);self.assertEqual(u(col+4),0x3430)
  hierarchy=u(col+16);self.assertEqual(u(hierarchy+8),13)
  bases=[self.p.get_string_at_rva(u(u(u(hierarchy+12)+i*4))-0x10000000+8) for i in range(13)]
  self.assertEqual(bases,[b'.?AVSprite_Tcst_X1@@',b'.?AVToySprite@@',b'.?AVAlpoSprite@@',b'.?AVScriptSprite@@',b'.?AVXSprite@@',b'.?AVXSound@@',b'.?AVXDownload@@',b'.?AVXSmartObject@@',b'.?AVXDLink@@',b'.?AVHost@@',b'.?AVXSmartObject@@',b'.?AVXDLink@@',b'.?AVBannerAble@@'])
