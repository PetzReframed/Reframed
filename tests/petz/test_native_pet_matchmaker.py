"""Original Matchmaker predicate bodies, constants, and imported UUID contract."""
from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest
import pefile

@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR for original evidence')
class NativePetMatchmakerTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        path=Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'
        assert sha256(path.read_bytes()).hexdigest()=='908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab'
        cls.pe=pefile.PE(str(path))
    def read(self,address,size):return self.pe.get_data(address-0x400000,size)
    def test_complete_matchmaker_mating_fertility_age_and_trait_bodies(self):
        for address,size,digest in (
            (0x52ab70,213,'303bb4035b2f8f78427354028f26fbc06f6bc92a10973b81953afabac8446fe8'),
            (0x52a000,193,'fe259965ffa7ed752131ad30210497e1fff96e38f3893e040950aad9d0dcdc4f'),
            (0x52a0d0,64,'1dd02b0c0af37cbc45b3461d38da9a1728cc310bc21bec95b60a1534639ccf49'),
            (0x4db340,28,'50b0c7feef24db718194c14db16a7b6eafd6f9ee0b62273c437687e1246e017b'),
            (0x4b8ca0,128,'7eb59b3f35568a734bf9b668ff640a43df96716585475f8fae35d50ed98f8b70'),
        ):
            with self.subTest(address=hex(address)):
                self.assertEqual(sha256(self.read(address,size)).hexdigest(),digest)
    def test_actual_actor_slots_uuid_exclusion_and_day_constant(self):
        for table in (0x5b7e28,0x5b88c0,0x5b92d8):
            for offset,body in ((0x5a0,0x52ab70),(0x574,0x52a000),(0x578,0x52a0d0),(0x48c,0x4cfe40),(0x414,0x4b8ca0)):
                self.assertEqual(struct.unpack('<I',self.read(table+offset,4))[0],body)
        imports={x.address:x.name for lib in self.pe.DIRECTORY_ENTRY_IMPORT for x in lib.imports}
        self.assertEqual(imports[0x5a743c],b'UuidEqual')
        self.assertEqual(self.read(0x52a070,5),bytes.fromhex('85c05f740a'))
        self.assertEqual(struct.unpack('<d',self.read(0x5b9db0,8))[0],1/86400)
