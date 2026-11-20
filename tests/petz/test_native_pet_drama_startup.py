"""Read-only executable evidence for Drama startup and its owned vectors."""
from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest
from server.petz.assets import PeFile

@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR for original evidence')
class NativePetDramaStartupTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pe=PeFile(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe')
        assert sha256(cls.pe.data).hexdigest()=='908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab'
    def read(self,address,size):
        offset=self.pe.rva_offset(address-0x400000,size)
        return self.pe.data[offset:offset+size]
    def test_complete_initializer_growth_construction_copy_and_destructor(self):
        for address,size,digest in (
            (0x4bc160,302,'a25b131243c58633d8974d79507fcbe45482948f8101e272194df162f97f0069'),
            (0x4bc290,351,'93e6e207bf42a0e03c99f54e05454382d476c5900a89dbde0613d765b318a7cb'),
            (0x4bc3f0,174,'d552225204d29b30616edd6e866448b09a9f14136ae153b1b67521fcc50a4d86'),
            (0x4bc130,34,'c07ecea2b167e1c5eadddcba95b0220e7f4e75a8c523ae3f0b7365a6409fc750'),
            (0x434100,131,'4576495b6a024fe1d76d854878b20eb67fc16c1f72cd3a4a2c0d003f52756b69'),
        ):
            with self.subTest(address=hex(address)):
                self.assertEqual(sha256(self.read(address,size)).hexdigest(),digest)
    def test_actor_and_entry_virtuals_and_unwind_target(self):
        for table in (0x5b7e28,0x5b88c0,0x5b92d8):
            self.assertEqual(struct.unpack('<I',self.read(table+0x4d0,4))[0],0x4bc160)
        self.assertEqual(struct.unpack('<I',self.read(0x5b6824,4))[0],0x4bc110)
        self.assertEqual(self.read(0x599958,3),bytes.fromhex('8d4dd4'))
        self.assertEqual(0x599960+struct.unpack('<i',self.read(0x59995c,4))[0],0x4bc130)
