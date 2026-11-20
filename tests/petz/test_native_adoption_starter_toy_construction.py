import os
import unittest
import struct
from pathlib import Path
import pefile
from hashlib import sha256
from tests.petz import test_native_breed_startup_values as evidence

@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'requires original executable')
class StarterToyConstructionEvidence(unittest.TestCase):
    def test_complete_edible_milk_and_bone_bodies(self):
        evidence.NativeBreedStartupValuesTests.setUpClass()
        exe=evidence.NativeBreedStartupValuesTests.exe
        for address,length,digest in [
            (0x4ebf50,342,'503e9171c613085b4e6651d063ad569048174456900d4d0d443a6ba5cb79fd26'),
            (0x49d0d0,228,'b627c51db3d5575b97412f6dc91601871985e56dbb72c05c5c347e4951051307'),
            (0x494530,216,'e285e8ea0b4edfbe2eabdd7c79a2e692edc86d717aee9bb8ff05aa331f35deb6')]:
            self.assertEqual(sha256(exe.get_data(address-0x400000,length)).hexdigest(),digest)
    def test_original_module_owners_and_displaced_head_tables(self):
        for name,digest,vb,hostvb in [
            ('Milk Bottle','82d67511974b7fc800da6090d969c97929a4fd4e904e17573ee047875b30c278',0x281c,0x2814),
            ('Bone','559076922e909179faf98434b84f7654dc2540aff2dbbb007fe006ba614d4c53',0x2808,0x2800)]:
            path=Path(os.environ['PETZ_GAME_DIR'])/'Resource/Toyz'/f'{name}.toy'
            self.assertEqual(sha256(path.read_bytes()).hexdigest(),digest)
            module=pefile.PE(str(path))
            self.assertEqual(struct.unpack('<ii',module.get_data(vb,8)),(-0x130,0x3b78))
            self.assertEqual(struct.unpack('<ii',module.get_data(hostvb,8)),(-4,0x874))
