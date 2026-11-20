"""Original LoadBiorhythms bodies and virtual targets, independent of JS fixtures."""
from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest
from server.petz.assets import PeFile


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR for original evidence')
class NativePetBiorhythmsTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pe = PeFile(Path(os.environ['PETZ_GAME_DIR']) / 'Petz 5.exe')
        assert sha256(cls.pe.data).hexdigest() == '908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab'

    def read(self, address, size):
        offset = self.pe.rva_offset(address - 0x400000, size)
        return self.pe.data[offset:offset + size]

    def test_complete_loader_and_reached_trait_bodies(self):
        for address, size, digest in (
            (0x57db10, 1052, '8db552440c9d7ed4f1ed92fbdc37e998fc328b666f50d09b48293343e0381087'),
            (0x45b560, 17, '37d9139b0099299f0a568296c15454f182296f238415ee394baca4c75b0050e2'),
            (0x45b580, 4, 'f7e0208f5e988ae39c7a45dfddbd12921d02f9c3deb5695d4c534c8ab0ccdb0f'),
            (0x45b590, 271, '14e6baafcb2f82c5d25574fedb80b29b55093d19738e2fac8bcee063b89b5d8a'),
            (0x45b710, 30, '736ed85cf3bad55d1b0810a29067e5ed165bb6d9dc71c1aa2f2e0f65e9134693'),
            (0x45b730, 10, 'f707ae2ccd6108f77a22f32dd3a544e8d9c1831da5491cfc20acc261d3e27db4'),
            (0x4cfe90, 7, '6118cbbb36e4355acfbf5a31186e9ab4c9caf410b98fa289be1c83d2ec9859d9'),
        ):
            with self.subTest(address=hex(address)):
                self.assertEqual(sha256(self.read(address, size)).hexdigest(), digest)

    def test_dispatch_age_constants_and_elapsed_reset_gate(self):
        for table in (0x5b7e28, 0x5b88c0, 0x5b92d8):
            for offset, target in ((0x8e8, 0x57db10), (0x930, 0x4cfe90), (0x2b8, 0x420b90)):
                self.assertEqual(struct.unpack('<I', self.read(table + offset, 4))[0], target)
        for offset, target in ((4, 0x45b560), (12, 0x45b580), (16, 0x45b590), (40, 0x45b710), (44, 0x45b730)):
            self.assertEqual(struct.unpack('<I', self.read(0x5a95bc + offset, 4))[0], target)
        self.assertEqual(self.read(0x4db210, 6), bytes.fromhex('b80c000000c3'))
        self.assertEqual(self.read(0x4db2b0, 6), bytes.fromhex('b81e000000c3'))
        self.assertEqual(struct.unpack('<d', self.read(0x5ad8b8, 8))[0], 1 / 60)
        self.assertEqual(self.read(0x57ddff, 9), bytes.fromhex('83f81e0f8e18010000'))
