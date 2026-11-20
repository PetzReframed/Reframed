from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

from server.petz.assets import PeFile


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR for original evidence')
class NativeCharacterDestructionTests(unittest.TestCase):
    def test_complete_character_body_and_pet_parent_tail_call(self):
        pe = PeFile(Path(os.environ['PETZ_GAME_DIR']) / 'Petz 5.exe')
        self.assertEqual(sha256(pe.data).hexdigest(),
                         '908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab')

        def read(address, size):
            offset = pe.rva_offset(address - 0x400000, size)
            return pe.data[offset:offset + size]

        self.assertEqual(sha256(read(0x4cadc0, 93)).hexdigest(),
                         '0f378a0b2b7e5cde6217ac1e07e5494a6922dacbeba20fdd516c129de99b2548')
        # Captured virtual-base displacement, four Character vtable writes,
        # embedded reference unlink, then unconditional Alpo destructor tail.
        for address, value in [(0x4cadc8, 0x5b7648), (0x4cadd2, 0x5b7614),
                               (0x4caddc, 0x5b7604), (0x4cadf0, 0x5b75f4),
                               (0x4cadfb, 0x5a76ac)]:
            self.assertEqual(struct.unpack('<I', read(address, 4))[0], value)
        self.assertEqual(read(0x4cae18, 1), b'\xe9')
        self.assertEqual(0x4cae1d + struct.unpack('<i', read(0x4cae19, 4))[0], 0x4a6bf0)
        # PetSprite destroys its state machine first and then its Character base.
        self.assertEqual(read(0x4d07e0, 1), b'\xe8')
        self.assertEqual(0x4d07e5 + struct.unpack('<i', read(0x4d07e1, 4))[0], 0x4cadc0)
