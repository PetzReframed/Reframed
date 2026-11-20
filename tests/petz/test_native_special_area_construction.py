"""Original special Area constructor/initializer and inherited-slot evidence."""
import os
import struct
import unittest
from hashlib import sha256
from pathlib import Path
import pefile


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR')
class SpecialAreaConstructionEvidence(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        path = Path(os.environ['PETZ_GAME_DIR']) / 'Petz 5.exe'
        assert sha256(path.read_bytes()).hexdigest() == '908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab'
        cls.pe = pefile.PE(str(path))

    def read(self, address, size):
        return self.pe.get_data(address-0x400000, size)

    def test_complete_original_bodies(self):
        for first, last, digest in [
            (0x4b2580, 0x4b2657, '87422ad9224b18834bca93988406cd929320004516d87e35922cbd922742adb2'),
            (0x4cd270, 0x4cd312, 'b96fba4c4657c41bbf0bf6ca935eb2a10472d949b319f731aed15abdba8b5382'),
            (0x4ccef6, 0x4ccf3d, 'c956987304d1fc06c82611168cfbbf6cfe999276f1d289ab758a474dddde2858'),
            (0x4b2780, 0x4b27b8, '36d70271e279d3bd75faba90291877861325248c19a9e40d2c510f0082df3e8d'),
            (0x4b2210, 0x4b224f, '146f2d840d55910cc838ee8ae4535d093273235996c3a5ca28ed19e6a2d0381e'),
        ]:
            self.assertEqual(sha256(self.read(first,last-first)).hexdigest(),digest,hex(first))

    def test_names_layout_and_inherited_initialization(self):
        for root, init in [(0x5b5d84, 0x4b2780), (0x5b7b10, 0x4b2210)]:
            for slot, target in [(0x94,0x4ad4e0),(0x30,init),(0xf4,0x4098f0),(0xc,0x4c15d0),(0x1c,0x519180)]:
                self.assertEqual(struct.unpack('<I', self.read(root+slot,4))[0],target)
        self.assertEqual(self.read(0x4ad4e0,5),bytes.fromhex('8b01ff6030'))
        for table, displacement in [(0x5b5ffc,0xb24),(0x5b7c38,0xaf8)]:
            self.assertEqual(struct.unpack('<2i',self.read(table,8)),(-4,displacement))
        self.assertEqual(self.read(0x63ac20,13),b'Screen Saver\0')
        self.assertEqual(self.read(0x63ac30,11),b'Fullscreen\0')
        self.assertEqual(self.read(0x4098f0,1),b'\xc3')
        self.assertEqual(self.read(0x519180,3),b'\xc2\x08\x00')


if __name__ == '__main__':
    unittest.main()
