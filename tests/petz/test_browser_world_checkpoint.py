"""Original contracts used by the additional browser refresh checkpoint."""
import os
from pathlib import Path
import struct
import unittest
import pefile


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'original installation required')
class BrowserWorldCheckpointEvidence(unittest.TestCase):
    def test_special_registered_areas_inherit_host_save_and_zero_offset_area(self):
        pe = pefile.PE(str(Path(os.environ['PETZ_GAME_DIR']) / 'Petz 5.exe'))
        read = lambda address, size: pe.get_data(address - 0x400000, size)
        word = lambda address: struct.unpack('<I', read(address, 4))[0]
        for table, name in [(0x5b5d84, b'.?AVArea_ScreenSaver@@'),
                            (0x5b7b10, b'.?AVArea_Fullscreen@@')]:
            self.assertEqual(word(table + 0x10), 0x4c18d0)
            locator = word(table - 4)
            self.assertEqual(word(locator + 4), 0)
            self.assertEqual(read(word(locator + 12) + 8, len(name) + 1), name + b'\0')
            hierarchy = word(locator + 16)
            count, array = struct.unpack('<II', read(hierarchy + 8, 8))
            bases = {}
            for i in range(count):
                descriptor = word(array + i * 4)
                bases[read(word(descriptor) + 8, 64).split(b'\0')[0]] = struct.unpack('<iii', read(descriptor + 8, 12))
            self.assertEqual(bases[b'.?AVArea@@'], (0, -1, 0))
            self.assertEqual(bases[b'.?AVHost@@'], (0, -1, 0))
