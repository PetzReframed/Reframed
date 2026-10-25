import hashlib
import os
import struct
import unittest
from pathlib import Path
import pefile

@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR')
class DoorUpdateEvidence(unittest.TestCase):
    def test_complete_original_input_and_run_bodies(self):
        exe = pefile.PE(str(Path(os.environ['PETZ_GAME_DIR']) / 'Petz 5.exe'))
        for address, size, digest in [(0x4e7510, 481, '5f0470bc7adae7a4bb48148b40b8f23dd760110420eecbf1db074db6f09fb733'), (0x4e7700, 722, '3d7d2be1260e2d17f5061696f81126b69da53f6b60f1d9e53c5213e21711baad')]:
            self.assertEqual(hashlib.sha256(exe.get_data(address - 0x400000, size)).hexdigest(), digest)
        self.assertEqual(exe.get_data(0x4e785b - 0x400000, 12).hex(), '8a8e360800008b8658080000')  # flag before index
        self.assertEqual(exe.get_data(0x4e7977 - 0x400000, 17).hex(), '8b87643b000085c0740983b80c01000003')  # one captured Host for null/type
        self.assertEqual(struct.unpack('<III', exe.get_data(0x1bace4, 12)), (0x4e7510, 0x4a7500, 0x4e7700))
        for address, name in [(0x64aca0, b'ShutForwA'), (0x64ac94, b'ShutBackA'), (0x64a6ac, b'DoorA')]:
            self.assertEqual(exe.get_data(address - 0x400000, len(name) + 1), name + b'\0')
    def test_complete_open_body_and_sound_dispatch(self):
        exe=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
        self.assertEqual(hashlib.sha256(exe.get_data(0xe7ce0,0x127)).hexdigest(),'ec6b93bdc7a9c949c45b04f31eb357454a374e102354e0f62bc5650b423474f1')
        self.assertEqual(struct.unpack('<I',exe.get_data(0x1bad18+0x2a4,4))[0],0x4a8c90)
        self.assertEqual([exe.get_data(a-0x400000,20).split(bytes([0]))[0] for a in [0x64acc0,0x64acb4,0x64a6f0,0x64acac]],[b'OpenForwA',b'OpenBackA',b'OpenA',b'BackA'])
