from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest
from petz.assets import PeFile


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR for original evidence')
class NativePetStateEnterDoorTests(unittest.TestCase):
    def test_complete_state_and_goal_enable_bodies(self):
        pe = PeFile(Path(os.environ['PETZ_GAME_DIR']) / 'Petz 5.exe')
        self.assertEqual(sha256(pe.data).hexdigest(),
                         '908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab')

        def read(address, length):
            at = pe.rva_offset(address - 0x400000, length)
            return pe.data[at:at + length]

        for address, size, digest in [
            (0x506bd0, 2347, 'f966e7e95d83fa65b96d2315b3c0bc3bdffa6705629134170d769819fac6f172'),
            (0x51bf10, 73, '3053cd699de3da24396e5e7824479790debccceb9d6f81bb166dc2acbb611a54'),
            (0x51bb30, 18, '8beb5a325094020ee0107eb0218522928b8ac8e052894f4f87bc92715b5daab8'),
            (0x4eace0, 6, 'fd2b2f2f2304fe80589cbc3c1e9a7745d4199df5a33275488afb604b7c83a022'),
        ]:
            self.assertEqual(sha256(read(address, size)).hexdigest(), digest, hex(address))
        for table, slot, target in [(0x5be148, 4, 0x506bd0), (0x5bf1ec, 0x2c, 0x51bf10),
                                     (0x5bf1ec, 0x5c, 0x51bb30), (0x5b88c0, 0xfc, 0x47f200)]:
            self.assertEqual(read(table + slot, 4), struct.pack('<I', target))
        self.assertEqual(read(0x64ca10, len(b'.?AVStateEnterPetDoor@@')), b'.?AVStateEnterPetDoor@@')
