import hashlib
import os
from pathlib import Path
import struct
import unittest
import pefile


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR for original evidence')
class AdoptionGeometryEvidence(unittest.TestCase):
    def test_complete_geometry_bounds_helpers_tables_and_names(self):
        raw = (Path(os.environ['PETZ_GAME_DIR']) / 'Petz 5.exe').read_bytes()
        self.assertEqual(hashlib.sha256(raw).hexdigest(), '908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab')
        pe = pefile.PE(data=raw)
        def read(address, size):
            return pe.get_data(address - 0x400000, size)
        for address, size, digest in [
            (0x4ddbb0, 445, 'e77656ec564c37ed3b00827c93047d5edd85fc328736a300cef892fc8d288926'),
            (0x439490, 236, '61ea29007ca3669d4a74346001ff0f5907d6a37aada9b896964208f065632dfc'),
            (0x42ae80, 32, 'ef850fe747d4988a9c25ce9696cb42512d3d49e3649534ac3881a170065cbe00'),
            (0x42c510, 51, '80ccfdb20087dd68fcedfb0cb0737bd8a8f0692e414d779296c6aa7f41ba9c87'),
            (0x420aa0, 7, '8baf5b8c13282e6db444fc6ea7be5fd1947e5aa8d43caef4487975a88352cd00'),
            (0x420ab0, 13, 'c4f84999c9c3737c7c9ffec243b3f7e9e9f4224850a9ccfad3d76f4bc7256a08'),
        ]:
            self.assertEqual(hashlib.sha256(read(address, size)).hexdigest(), digest)
        self.assertEqual(struct.unpack('<ii', read(0x64a3e0, 8)), (5, 5))
        for i, name in enumerate([b'ButtA', b'ButtB', b'ButtC', b'ButtD', b'IconA', b'IconB']):
            pointer, = struct.unpack('<I', read(0x64a3f0 + i * 4, 4))
            self.assertEqual(read(pointer, len(name) + 1), name + b'\0')
        for address, target in [(0x5a8a54 + 12, 0x439490), (0x5b9e98 + 0x238, 0x420aa0), (0x5b9e98 + 0x23c, 0x420ab0)]:
            self.assertEqual(struct.unpack('<I', read(address, 4))[0], target)
