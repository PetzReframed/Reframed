from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest
from server.petz.assets import PeFile


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR for original evidence')
class NativePetStateExitDoorTests(unittest.TestCase):
    def test_complete_execute_helpers_and_eh_map(self):
        pe = PeFile(Path(os.environ['PETZ_GAME_DIR']) / 'Petz 5.exe')
        self.assertEqual(sha256(pe.data).hexdigest(),
                         '908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab')

        def read(address, size):
            offset = pe.rva_offset(address - 0x400000, size)
            return pe.data[offset:offset + size]

        for address, size, digest in [
            (0x5060a0, 2703, '1300cb422d1daa1068507906490e869ca30d93ac4c78db9b1bed156f87c41779'),
            (0x439320, 43, 'a796d959e5b60c9c8803132aef4aea77eee528da9309e88c240c3242b64ce2d2'),
            (0x490a00, 38, 'ddcb005b8e33534416629e51f528fb6a37b3e9fe99ec04c32727a2511698d80a'),
            (0x4b3c80, 6, '511e2d8096f122f25ca3a7d02c0a996319395d0d0f965ce61d53c51dfa6f0bf2'),
            (0x5e1aa0, 28, 'dfd89be3255efb96043823cd28d0a146b3d2a416c1c6989b7c0db811af770666'),
        ]:
            self.assertEqual(sha256(read(address, size)).hexdigest(), digest, hex(address))
        self.assertEqual(read(0x5be13c, 4), struct.pack('<I', 0x5060a0))
        # Seven cleanup states: initial vector, predicate, three peer references,
        # reference vector and the completion's nested peer reference.
        self.assertEqual(struct.unpack('<III', read(0x5e1aa0, 12)),
                         (0x19930520, 7, 0x5e1ac0))
        self.assertEqual(read(0x5060b5, 3), bytes.fromhex('83ec48'))
        self.assertEqual(read(0x506b2c, 3), bytes.fromhex('c20c00'))
