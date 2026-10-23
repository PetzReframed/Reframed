import unittest,os,hashlib,struct
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR')
class PetGiftTargetEvidence(unittest.TestCase):
 def test_complete_bodies_and_slots(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  for slot,address,size,digest in[(0x850,0x572770,885,'2881d39d00e49352f3669d415fea5707786cc84bd2fd872fe4bd329854a0e032'),(0x854,0x572af0,743,'c696ffe59b5e67c52586869fdf3a8a605c5febbc8977608aa9fdfaf2931f98a8'),(0x858,0x572de0,793,'fcdda8e543fd84c7afb3357a023d65cbd0781914b053981c8753ea8bbfa77ccd'),(0x860,0x5733f0,720,'eaf4234c6e37d05ee9df2f326080bfd1d9773250b18f6d8f19220d6ca43fcccc')]:
   self.assertEqual(hashlib.sha256(p.get_data(address-0x400000,size)).hexdigest(),digest)
   for table in[0x5b88c0,0x5b92d8]:self.assertEqual(struct.unpack('<I',p.get_data(table+slot-0x400000,4))[0],address)
