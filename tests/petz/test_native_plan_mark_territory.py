import hashlib
import os
from pathlib import Path
import struct
import unittest

from server.petz.assets import PeFile


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'original EXE required')
class MarkTerritoryEvidence(unittest.TestCase):
    def test_complete_execute_body_descriptor_and_every_phase_mapping(self):
        exe = PeFile(Path(os.environ['PETZ_GAME_DIR']) / 'Petz 5.exe')
        def data(address, size):
            offset = exe.rva_offset(address - 0x400000, size)
            return exe.data[offset:offset + size]
        self.assertEqual(hashlib.sha256(data(0x55f680, 765)).hexdigest(), '8c3b345b58e2408aecdf618d7c66bbb343ef06dcdeaabde7988515d2e6b581cc')
        self.assertEqual(struct.unpack('<I', data(0x5bed7c, 4))[0], 0x55f680)
        jumps = struct.unpack('<6I', data(0x55f980, 24))
        self.assertEqual(jumps, (0x55f7db, 0x55f872, 0x55f8c4, 0x55f8e9, 0x55f92a, 0x55f82f))
        phases = data(0x55f998, 13)
        self.assertEqual(list(phases), [0, 5, 5, 5, 1, 2, 5, 5, 3, 5, 5, 5, 4])
        self.assertEqual({i: jumps[x] for i, x in enumerate(phases) if x != 5}, {0: 0x55f7db, 4: 0x55f872, 5: 0x55f8c4, 8: 0x55f8e9, 12: 0x55f92a})
