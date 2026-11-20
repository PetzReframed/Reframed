import hashlib,os,struct,unittest
from tests.petz import test_native_breed_startup_values as evidence
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR')
class PetDrawingEvidence(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  evidence.NativeBreedStartupValuesTests.setUpClass();cls.audit=evidence.NativeBreedStartupValuesTests()
 def test_complete_bodies(self):
  for address,size,digest in [(5059584, 54, 'abc92b6989660cefc98ccdba1397ced69fe3c7a627a8e46e0f9624e3565b0bf0'), (4725680, 31, '9caddad8dda96cabb75847ac54270f0cb68012dc3f02791c16a2037b985a88f2'), (4712304, 22, '3ba823e1e4055d417d17fb0a1cd62c1c839a6deaaa6fea3f59a078287c1d7ec0'), (4771840, 264, 'b469fdbb83c5a380ed1f17c6d6ba7f779e3d2ca239a512d3f4d4afd71db6532d'), (4772704, 196, '70ccf557365fa97587aeb5c6be6dc941ea2eac7c5a1a9dc6dc35a570c9536c2a'), (5023568, 181, 'b518e5431b271ee604a7889b923330df3421d8884685a221bab77a446afa35e0'), (4700432, 66, '8b3b5c9fb4f4f12d08728e6fc6a2474740176c2ff1cc2b5aa7dccce182bc65ac')]:self.assertEqual(hashlib.sha256(self.audit.exe.get_data(address-0x400000,size)).hexdigest(),digest)
 def test_all32_draw_and_afterdraw_slots(self):
  slots={0x70:0x48d230,0x74:0x4d3400,0x50:0x47e770,0x120:0x47e700}
  for table in [0x5b7e28,0x5b88c0,0x5b92d8]:
   for slot,target in slots.items():self.assertEqual(struct.unpack('<I',self.audit.exe.get_data(table+slot-0x400000,4))[0],target)
  count=0
  for row,pe,_ in self.audit.modules():
   imports={x.address:x.ordinal for lib in pe.DIRECTORY_ENTRY_IMPORT for x in lib.imports}
   for slot,target in slots.items():
    address=struct.unpack('<I',pe.get_data(row['vtableRva']+slot,4))[0];thunk=pe.get_data(address-0x10000000,6)
    self.assertEqual(thunk[:2],b'\xff\x25');self.assertEqual(self.audit.exports[imports[struct.unpack('<I',thunk[2:])[0]]][1],target)
   count+=1
  self.assertEqual(count,32)
if __name__=='__main__':unittest.main()
