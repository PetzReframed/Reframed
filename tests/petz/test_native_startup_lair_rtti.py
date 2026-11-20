import os,struct,unittest
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'requires original EXE')
class NativeStartupLairRtti(unittest.TestCase):
 def test_lair_embedded_host_has_no_area_in_actual_rtti_hierarchy(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  def words(address,count):return struct.unpack('<'+'I'*count,p.get_data(address-0x400000,count*4))
  def name(address):return p.get_string_at_rva(address-0x400000+8)
  self.assertEqual(words(0x5b0a88,1),(0x5cbaf0,))
  signature,offset,cd,kind,hierarchy=words(0x5cbaf0,5)
  self.assertEqual((signature,offset,cd,kind,hierarchy),(0,0x3430,0,0x646308,0x5cbb58))
  self.assertEqual(name(kind),b'.?AVSprite_Lair@@')
  self.assertEqual(words(hierarchy,4),(0,3,12,0x5cbb20))
  bases=[words(a,6) for a in words(0x5cbb20,12)]
  self.assertEqual([name(b[0]) for b in bases],[b'.?AVSprite_Lair@@',b'.?AVAlpoSprite@@',b'.?AVScriptSprite@@',b'.?AVXSprite@@',b'.?AVXSound@@',b'.?AVXDownload@@',b'.?AVXSmartObject@@',b'.?AVXDLink@@',b'.?AVHost@@',b'.?AVXSmartObject@@',b'.?AVXDLink@@',b'.?AVBannerAble@@'])
  self.assertEqual(bases[8],(0x63bf30,2,0x3430,0xffffffff,0,0))
