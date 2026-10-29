import os, struct, unittest
from pathlib import Path
import pefile

@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'original installation required')
class NativeSecondaryToyHostRtti(unittest.TestCase):
 def test_original_secondary_hosts_are_embedded_alpo_owners_not_primary_sprites_or_areas(self):
  rows=[('Cheese',0x34d8,b'.?AVSprite_Crum_C1@@'),('Flea Spray Bottle',0x34e8,b'.?AVSprite_Mist_F1@@'),('Daisy Seeds',0x3528,b'.?AVSprite_Seed_D1@@'),('Flowers',0x554c,b'.?AVSprite_BFly_X1@@'),('Bone Treat Box',0x34e8,b'.?AVSprite_Trea_O1@@')]
  for name,host,expected in rows:
   with self.subTest(name=name):
    pe=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Resource/Toyz'/(name+'.toy')));base=pe.OPTIONAL_HEADER.ImageBase
    def words(address,count):return struct.unpack('<'+'I'*count,pe.get_data(address-base,count*4))
    def typename(address):return pe.get_data(address-base+8,100).split(bytes([0]))[0]
    locator=words(base+host-4,1)[0];signature,offset,ctor_offset,descriptor,hierarchy=words(locator,5)
    self.assertEqual((signature,offset,ctor_offset),(0,0x3430,0));self.assertEqual(typename(descriptor),expected)
    signature,attributes,count,array=words(hierarchy,4);self.assertEqual(signature,0)
    bases={}
    for entry in words(array,count):
     descriptor,contained,member,virtual_base,virtual_disp,flags=words(entry,6)
     bases[typename(descriptor)]=(member,virtual_base,virtual_disp,flags)
    for kind,offset in [(b'.?AVHost@@',0x3430),(b'.?AVAlpoSprite@@',0),(b'.?AVToySprite@@',0)]:self.assertEqual(bases[kind],(offset,0xffffffff,0,0))
    self.assertNotIn(b'.?AVArea@@',bases)
