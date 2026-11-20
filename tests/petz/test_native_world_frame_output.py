import os
import unittest
from hashlib import sha256
from tests.petz import test_native_breed_startup_values as evidence


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'requires original executable')
class WorldFrameOutputEvidence(unittest.TestCase):
    def test_complete_collection_and_reached_flags0_enumeration_predicate(self):
        evidence.NativeBreedStartupValuesTests.setUpClass()
        exe = evidence.NativeBreedStartupValuesTests.exe
        for start, end, digest in [
            (0x4cf460, 0x4cf5fd, 'd93dc44c5c22fcb1435d86cd55585d1466039c66f6f6865d758fdef2596b0a5a'),
            (0x4c0c90, 0x4c0d41, '5d9919e54a654a5f0ff09320a8c008b672f005c0c94176abf3f39fcca0b92512'),
            (0x4c1039, 0x4c1048, '68bf6a8f078c1ff7f7b18d1187ef570c310f7ee3a127973db0d320c7cbdc860e'),
            (0x4c10bb, 0x4c11cc, 'a14f8dbaac49b0dd5b9ff69f3711cfe2c4f5a074ccc59b2fb840ed581674baff'),
            (0x4c9350, 0x4c93a0, '012544cc77422ab9d58e7fc85fead5f4595ec9ec10c817c9f37b567e9f9269e8'),
            (0x40d1b0, 0x40d1c8, '6d8b90526ff4967ec290044a6f3045543814a14a76922aa54f997305919f1db5'),
            (0x4058d0, 0x40593f, 'f9c83992319f5c3406a50b0a2d953744ca4ccf95e1fca13a301c5a1e7346d947'),
            (0x4b9240, 0x4b92ed, 'a604addc72fbf69131c0a55b90d46f5583c54a474b8e5559e03196c5f6847716'),
        ]:
            self.assertEqual(sha256(exe.get_data(start - 0x400000, end - start)).hexdigest(), digest)
        self.assertEqual(exe.get_data(0x1a79b8 + 0xc, 4), (0x4c9350).to_bytes(4, 'little'))
        self.assertEqual(exe.get_data(0x1a79b8 + 0x14, 4), (0x40d200).to_bytes(4, 'little'))
        self.assertEqual(exe.get_data(0xd200, 5), bytes.fromhex('b001c20800'))
